import { createMat4, type Vec4 } from './math.ts'
import type { DrawItem, GpuMesh, SurfaceKind } from './types.ts'

export interface SurfaceOptions {
  kind?: SurfaceKind
  color?: Vec4
  outline?: number
  shine?: number
  emissive?: number
  mode?: number
}

export function createItem(mesh: GpuMesh, options: SurfaceOptions = {}): DrawItem {
  return {
    mesh,
    kind: options.kind ?? 'toon',
    model: createMat4(),
    color: options.color ?? [1, 1, 1, 1],
    outline: options.outline ?? 1,
    shine: options.shine ?? 0,
    emissive: options.emissive ?? 0,
    mode: options.mode ?? 0
  }
}
