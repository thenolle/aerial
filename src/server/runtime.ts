import { defaults, type AerialConfig } from '../config/schema.ts'

let source: () => AerialConfig = () => defaults

export function useConfig(next: () => AerialConfig): void {
  source = next
}

export function activeConfig(): AerialConfig {
  return source()
}