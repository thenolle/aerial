import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ConfigError, resolveConfig, type AerialConfig } from './schema.ts'

export const configFileName = 'aerial.config.ts'

function defaultExport(module: unknown): unknown {
  if (typeof module !== 'object' || module === null) return undefined
  return (module as { default?: unknown }).default
}

export async function loadAerialConfig(root: string, revision = 0): Promise<AerialConfig> {
  const path = join(root, configFileName)
  if (!(await Bun.file(path).exists())) return resolveConfig()
  const url = `${pathToFileURL(path).href}?revision=${revision}`
  let loaded: unknown
  try {
    loaded = await import(url)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`Could not load ${configFileName}: ${reason}`, { cause: error })
  }
  const exported = defaultExport(loaded)
  if (exported === undefined) throw new ConfigError([`${configFileName} must export a default configuration`])
  return resolveConfig(exported)
}