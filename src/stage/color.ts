import type { Background } from '../config/schema.ts'
import type { ClearColor } from '../engine/types.ts'

export function clearColorOf(background: Background): ClearColor {
  if (background.kind === 'transparent') return [0, 0, 0, 0]
  const hex = background.color.slice(1)
  const channel = (index: number): number => Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16) / 255
  return [channel(0), channel(1), channel(2), hex.length === 8 ? channel(3) : 1]
}
