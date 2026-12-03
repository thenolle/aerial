import type { Look } from './look.ts'
import { normalMatrix, type Mat4, type Vec3, type Vec4 } from './math.ts'

export const frameFloats = 40
export const objectFloats = 36
export const frameBytes = frameFloats * 4
export const objectBytes = objectFloats * 4

export interface FrameParams {
  readonly viewProjection: Mat4
  readonly cameraPosition: Vec3
  readonly time: number
  readonly look: Look
  /** Outline offset per unit of view depth. */
  readonly outlineThickness: number
}

function put(out: Float32Array, offset: number, v: Vec3, w: number): void {
  out[offset] = v[0]
  out[offset + 1] = v[1]
  out[offset + 2] = v[2]
  out[offset + 3] = w
}

export function packFrame(out: Float32Array, params: FrameParams): void {
  const { look } = params
  out.set(params.viewProjection, 0)
  put(out, 16, params.cameraPosition, params.time)
  put(out, 20, look.lightDirection, 0)
  put(out, 24, look.lightColor, look.highlight)
  put(out, 28, look.shadowColor, look.shadowThreshold)
  put(out, 32, look.rimColor, look.rimThreshold)
  put(out, 36, look.outlineColor, params.outlineThickness)
}

const normals = new Float32Array(12)

export function packObject(out: Float32Array, offset: number, model: Mat4, color: Vec4, outline: number): void {
  out.set(model, offset)
  normalMatrix(model, normals)
  out.set(normals, offset + 16)
  out.set(color, offset + 28)
  out[offset + 32] = outline
  out[offset + 33] = 0
  out[offset + 34] = 0
  out[offset + 35] = 0
}
