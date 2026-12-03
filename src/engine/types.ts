import type { Look } from './look.ts'
import type { Mat4, Vec3, Vec4 } from './math.ts'

/** Straight (non-premultiplied) RGBA, each channel from 0 to 1. */
export type ClearColor = Vec4

export type SurfaceKind = 'toon' | 'screen'

export interface GpuMesh {
  readonly vertexBuffer: GPUBuffer
  readonly indexBuffer: GPUBuffer
  readonly indexCount: number
}

export interface Camera {
  readonly eye: Vec3
  readonly target: Vec3
  readonly up: Vec3
  readonly fovY: number
  readonly near: number
  readonly far: number
}

export interface DrawItem {
  readonly mesh: GpuMesh
  readonly kind: SurfaceKind
  readonly model: Mat4
  readonly color: Vec4
  /** Multiplier for the outline thickness. Zero draws no outline. */
  readonly outline: number
  /** Strength of the specular glint, from 0 to 1. */
  readonly shine: number
  /** How much the surface ignores lighting, from 0 to 1. */
  readonly emissive: number
  /** Screen content: 0 dark glass, 1 test card, 2 static. Ignored by toon surfaces. */
  mode: number
}

export interface Scene {
  readonly camera: Camera
  readonly look: Look
  readonly items: readonly DrawItem[]
  time: number
}
