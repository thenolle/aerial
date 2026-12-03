import { resolve } from 'node:path'

export interface Env {
  readonly development: boolean
  readonly host: string | undefined
  readonly port: number | undefined
  readonly clientDir: string
  readonly publicDir: string
}

function read(name: string): string | undefined {
  const value = process.env[name]
  return value === undefined || value === '' ? undefined : value
}

export function loadEnv(): Env {
  const development = read('NODE_ENV') === 'development'

  const rawPort = read('PORT')
  let port: number | undefined
  if (rawPort !== undefined) {
    port = Number(rawPort)
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`PORT must be an integer from 1 to 65535, received '${rawPort}'`)
    }
  }

  return {
    development,
    host: read('HOST'),
    port,
    clientDir: resolve(read('GAMBREL_CLIENT_DIR') ?? 'dist/client'),
    publicDir: resolve(read('GAMBREL_PUBLIC_DIR') ?? (development ? 'public' : 'dist/public'))
  }
}