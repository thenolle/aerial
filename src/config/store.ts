import { watch } from 'node:fs'
import { configFileName, loadAerialConfig } from './load.ts'
import type { AerialConfig } from './schema.ts'

export type ConfigListener = (config: AerialConfig, previous: AerialConfig) => void

export interface ConfigStore {
  current(): AerialConfig
  subscribe(listener: ConfigListener): () => void
  reload(): Promise<boolean>
  close(): void
}

export interface StoreOptions {
  readonly watch: boolean
  readonly onError?: (error: unknown) => void
}

export async function createConfigStore(root: string, options: StoreOptions): Promise<ConfigStore> {
  let revision = 0
  let config = await loadAerialConfig(root, revision)
  const listeners = new Set<ConfigListener>()
  const report = options.onError ?? ((error: unknown) => console.error('[aerial] configuration not reloaded', error))
  let queue: Promise<boolean> = Promise.resolve(false)

  async function apply(): Promise<boolean> {
    revision += 1
    try {
      const next = await loadAerialConfig(root, revision)
      if (JSON.stringify(next) === JSON.stringify(config)) return false
      const previous = config
      config = next
      for (const listener of listeners) listener(next, previous)
      return true
    } catch (error) {
      report(error)
      return false
    }
  }

  function reload(): Promise<boolean> {
    queue = queue.then(apply)
    return queue
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  const watcher = options.watch
    ? watch(root, (_event, filename) => {
        if (filename !== configFileName) return
        clearTimeout(timer)
        timer = setTimeout(() => void reload(), 100)
      })
    : undefined

  return {
    current: () => config,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    reload,
    close() {
      clearTimeout(timer)
      watcher?.close()
    }
  }
}