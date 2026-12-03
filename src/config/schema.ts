export type Background =
  | { readonly kind: 'transparent' }
  | { readonly kind: 'color'; readonly color: string }

export interface ServerConfig {
  readonly host: string
  readonly port: number
}

export interface OutputConfig {
  readonly width: number
  readonly height: number
  readonly fps: number
  readonly background: Background
}

export interface AerialConfig {
  readonly profile: string
  readonly server: ServerConfig
  readonly output: OutputConfig
}

export interface AerialConfigInput {
  readonly profile?: string
  readonly server?: Partial<ServerConfig>
  readonly output?: Partial<OutputConfig>
}

export const defaults: AerialConfig = {
  profile: 'default',
  server: { host: '127.0.0.1', port: 4177 },
  output: { width: 1920, height: 1080, fps: 60, background: { kind: 'transparent' } }
}

export class ConfigError extends Error {
  readonly issues: readonly string[]

  constructor(issues: readonly string[]) {
    super(`Invalid configuration:\n${issues.map((issue) => `  - ${issue}`).join('\n')}`)
    this.name = 'ConfigError'
    this.issues = issues
  }
}

type Raw = Record<string, unknown>

const colorPattern = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function section(value: unknown, path: string, allowed: readonly string[], issues: string[]): Raw {
  if (value === undefined) return {}
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`)
    return {}
  }
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) issues.push(`${path}.${key} is not a known setting`)
  }
  return value
}

function matching(value: unknown, fallback: string, path: string, pattern: RegExp, expectation: string, issues: string[]): string {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !pattern.test(value)) {
    issues.push(`${path} must be ${expectation}`)
    return fallback
  }
  return value
}

function integer(value: unknown, fallback: number, path: string, min: number, max: number, issues: string[]): number {
  if (value === undefined) return fallback
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    issues.push(`${path} must be an integer from ${min} to ${max}`)
    return fallback
  }
  return value
}

function background(value: unknown, fallback: Background, issues: string[]): Background {
  const path = 'config.output.background'
  if (value === undefined) return fallback
  if (!isRecord(value)) {
    issues.push(`${path} must be an object`)
    return fallback
  }
  const kind = value['kind']
  if (kind === 'transparent') {
    for (const key of Object.keys(value)) {
      if (key !== 'kind') issues.push(`${path}.${key} is not a known setting`)
    }
    return { kind: 'transparent' }
  }
  if (kind === 'color') {
    for (const key of Object.keys(value)) {
      if (key !== 'kind' && key !== 'color') issues.push(`${path}.${key} is not a known setting`)
    }
    const color = value['color']
    if (typeof color !== 'string' || !colorPattern.test(color)) {
      issues.push(`${path}.color must be '#rrggbb' or '#rrggbbaa'`)
      return fallback
    }
    return { kind: 'color', color: color.toLowerCase() }
  }
  issues.push(`${path}.kind must be 'transparent' or 'color'`)
  return fallback
}

export function resolveConfig(input: unknown = {}): AerialConfig {
  const issues: string[] = []
  const root = section(input, 'config', ['profile', 'server', 'output'], issues)
  const server = section(root['server'], 'config.server', ['host', 'port'], issues)
  const output = section(root['output'], 'config.output', ['width', 'height', 'fps', 'background'], issues)

  const resolved: AerialConfig = {
    profile: matching(
      root['profile'],
      defaults.profile,
      'config.profile',
      /^[a-z0-9][a-z0-9-]{0,39}$/,
      'lowercase letters, digits and dashes, up to 40 characters',
      issues
    ),
    server: {
      host: matching(server['host'], defaults.server.host, 'config.server.host', /^\S+$/, 'a host name or address without spaces', issues),
      port: integer(server['port'], defaults.server.port, 'config.server.port', 1, 65535, issues)
    },
    output: {
      width: integer(output['width'], defaults.output.width, 'config.output.width', 16, 8192, issues),
      height: integer(output['height'], defaults.output.height, 'config.output.height', 16, 8192, issues),
      fps: integer(output['fps'], defaults.output.fps, 'config.output.fps', 1, 240, issues),
      background: background(output['background'], defaults.output.background, issues)
    }
  }

  if (issues.length > 0) throw new ConfigError(issues)
  return resolved
}