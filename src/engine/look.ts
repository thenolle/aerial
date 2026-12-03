import type { Vec3 } from './math.ts'

export interface Look {
  /** Direction pointing toward the light. */
  readonly lightDirection: Vec3
  readonly lightColor: Vec3
  /** Strength of the stepped specular glint, scaled by each surface's shine. */
  readonly glint: number
  /** Tint multiplied into the base color in shadow. */
  readonly shadowColor: Vec3
  /** Lambert value where shadow turns into the mid tone. */
  readonly shadowThreshold: number
  /** Lambert value where the mid tone turns into full light. */
  readonly midThreshold: number
  readonly rimColor: Vec3
  /** Fresnel value where the rim light starts. */
  readonly rimThreshold: number
  readonly outlineColor: Vec3
  /** Outline thickness in output pixels. */
  readonly outlinePixels: number
  /** 0 keeps the outline color, 1 uses a darkened copy of each surface color. */
  readonly outlineTint: number
  /** 0 is a clean cel edge, 1 is a fully dithered edge. */
  readonly ditherStrength: number
  /** Size of one dither cell in output pixels. */
  readonly ditherCell: number
}

export const defaultLook: Look = {
  lightDirection: [0.45, 0.7, 0.55],
  lightColor: [1, 0.97, 0.9],
  glint: 0.6,
  shadowColor: [0.42, 0.5, 0.68],
  shadowThreshold: 0.05,
  midThreshold: 0.45,
  rimColor: [0.25, 0.94, 0.94],
  rimThreshold: 0.72,
  outlineColor: [0.04, 0.07, 0.09],
  outlinePixels: 3,
  outlineTint: 0.75,
  ditherStrength: 0,
  ditherCell: 2
}
