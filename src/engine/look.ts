import type { Vec3 } from './math.ts'

export interface Look {
  /** Direction pointing toward the light. */
  readonly lightDirection: Vec3
  readonly lightColor: Vec3
  /** Strength of the highlight band added where light hits head-on. */
  readonly highlight: number
  /** Tint multiplied into the base color in shadow. */
  readonly shadowColor: Vec3
  /** Lambert value where shadow turns into light. */
  readonly shadowThreshold: number
  readonly rimColor: Vec3
  /** Fresnel value where the rim light starts. */
  readonly rimThreshold: number
  readonly outlineColor: Vec3
  /** Outline thickness in output pixels. */
  readonly outlinePixels: number
}

export const defaultLook: Look = {
  lightDirection: [0.45, 0.7, 0.55],
  lightColor: [1, 0.97, 0.9],
  highlight: 0.12,
  shadowColor: [0.42, 0.5, 0.68],
  shadowThreshold: 0.05,
  rimColor: [0.25, 0.94, 0.94],
  rimThreshold: 0.72,
  outlineColor: [0.04, 0.07, 0.09],
  outlinePixels: 3
}
