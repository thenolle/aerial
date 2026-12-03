import { join } from 'node:path'
import { ConfigError, resolveConfig, type AerialConfig } from './schema.ts'

export const configFileName = 'aerial.config.ts'

interface ReadResult {
  readonly found: boolean
  readonly value?: unknown
}

async function readerPath(): Promise<string> {
  const beside = join(import.meta.dir, 'read.ts')
  if (await Bun.file(beside).exists()) return beside
  return join(process.cwd(), 'src', 'config', 'read.ts')
}

// Each load runs in a fresh Bun process, so edits always take effect: the
// module cache of a long-running process never serves a stale file.
export async function loadAerialConfig(root: string): Promise<AerialConfig> {
  const path = join(root, configFileName)
  if (!(await Bun.file(path).exists())) return resolveConfig()

  const child = Bun.spawn([process.execPath, await readerPath(), path], { cwd: root, stdout: 'pipe', stderr: 'pipe' })
  const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
  if (code !== 0) throw new Error(`Could not load ${configFileName}: ${stderr.trim().slice(0, 600)}`)

  const line = stdout.trim().split('\n').at(-1)
  if (line === undefined || line === '') throw new Error(`Could not load ${configFileName}: no output`)
  let result: ReadResult
  try {
    result = JSON.parse(line) as ReadResult
  } catch {
    throw new Error(`Could not load ${configFileName}: unexpected output`)
  }
  if (!result.found) throw new ConfigError([`${configFileName} must export a default configuration`])
  return resolveConfig(result.value)
}
