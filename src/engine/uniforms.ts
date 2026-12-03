import type { Look } from './look.ts'
import { normalMatrix, type Mat4, type Vec3 } from './math.ts'
import type { DrawItem } from './types.ts'

export const frameFloats = 44
export const objectFloats = 36
export const frameBytes = frameFloats * 4
export const objectBytes = objectFloats * 4

export interface FrameParams {
  readonly viewProjection: Mat4
  readonly cameraPosition: Vec3
  readonly time: number
  readonly look: Look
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
  put(out, 24, look.lightColor, look.glint)
  put(out, 28, look.shadowColor, look.shadowThreshold)
  put(out, 32, look.rimColor, look.rimThreshold)
  put(out, 36, look.outlineColor, params.outlineThickness)
  out[40] = look.ditherStrength
  out[41] = look.ditherCell
  out[42] = look.midThreshold
  out[43] = look.outlineTint
}

const normals = new Float32Array(12)

export function packObject(
  out: Float32Array,
  offset: number,
  item: Pick<DrawItem, 'model' | 'color' | 'outline' | 'shine' | 'emissive' | 'mode'>
): void {
  out.set(item.model, offset)
  normalMatrix(item.model, normals)
  out.set(normals, offset + 16)
  out.set(item.color, offset + 28)
  out[offset + 32] = item.outline
  out[offset + 33] = item.shine
  out[offset + 34] = item.emissive
  out[offset + 35] = item.mode
}
