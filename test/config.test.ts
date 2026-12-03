import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { configFileName, loadAerialConfig } from '../src/config/load.ts'
import { ConfigError, defaults, resolveConfig } from '../src/config/schema.ts'
import { createConfigStore } from '../src/config/store.ts'

function issuesOf(input: unknown): readonly string[] {
  try {
    resolveConfig(input)
  } catch (error) {
    if (error instanceof ConfigError) return error.issues
  }
  return []
}

describe('schema', () => {
  test('an empty configuration resolves to the defaults', () => {
    expect(resolveConfig()).toEqual(defaults)
    expect(resolveConfig({})).toEqual(defaults)
  })

  test('partial settings are merged with the defaults', () => {
    const config = resolveConfig({ server: { port: 5000 }, output: { fps: 30 } })
    expect(config.server).toEqual({ host: defaults.server.host, port: 5000 })
    expect(config.output.fps).toBe(30)
    expect(config.output.width).toBe(defaults.output.width)
  })

  test('every problem is reported at once', () => {
    const issues = issuesOf({ server: { port: 70000 }, output: { fps: 0 }, extra: 1 })
    expect(issues).toContain('config.server.port must be an integer from 1 to 65535')
    expect(issues).toContain('config.output.fps must be an integer from 1 to 240')
    expect(issues).toContain('config.extra is not a known setting')
  })

  test('colors are validated and normalised', () => {
    const config = resolveConfig({ output: { background: { kind: 'color', color: '#FF00AA' } } })
    expect(config.output.background).toEqual({ kind: 'color', color: '#ff00aa' })
    expect(issuesOf({ output: { background: { kind: 'color', color: 'red' } } })).toContain(
      "config.output.background.color must be '#rrggbb' or '#rrggbbaa'"
    )
  })

  test('a non-object configuration is rejected', () => {
    expect(issuesOf(null)).toContain('config must be an object')
  })
})

describe('loader and store', () => {
  let dir = ''

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'aerial-'))
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  const write = (source: string): Promise<void> => writeFile(join(dir, configFileName), source)

  test('a missing file falls back to the defaults', async () => {
    expect(await loadAerialConfig(dir)).toEqual(defaults)
  })

  test('the repository configuration is valid', async () => {
    expect(await loadAerialConfig('.')).toEqual(defaults)
  })

  test('every load reads the current file', async () => {
    await write('export default { server: { port: 5001 } }')
    expect((await loadAerialConfig(dir)).server.port).toBe(5001)
    await write('export default { server: { port: 5002 } }')
    expect((await loadAerialConfig(dir)).server.port).toBe(5002)
  })

  test('a file without a default export is rejected', async () => {
    await write('export const nothing = 1')
    await expect(loadAerialConfig(dir)).rejects.toBeInstanceOf(ConfigError)
  })

  test('a file that cannot be parsed is reported', async () => {
    await write('export default {')
    await expect(loadAerialConfig(dir)).rejects.toThrow('Could not load')
  })

  test('the store reloads, notifies and keeps the last valid configuration', async () => {
    await write('export default { server: { port: 5001 } }')
    const errors: unknown[] = []
    const store = await createConfigStore(dir, { watch: false, onError: (error) => errors.push(error) })
    const seen: number[] = []
    store.subscribe((next) => seen.push(next.server.port))
    expect(store.current().server.port).toBe(5001)

    await write('export default { server: { port: 5002 } }')
    expect(await store.reload()).toBe(true)
    expect(store.current().server.port).toBe(5002)
    expect(seen).toEqual([5002])

    expect(await store.reload()).toBe(false)

    await write('export default { server: { port: 99999 } }')
    expect(await store.reload()).toBe(false)
    expect(store.current().server.port).toBe(5002)
    expect(errors).toHaveLength(1)
    expect(errors[0]).toBeInstanceOf(ConfigError)

    store.close()
  })
})
