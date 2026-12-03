import type { Vec3 } from '../engine/math.ts'

export interface Expression {
  readonly blinkLeft: number
  readonly blinkRight: number
  readonly jawOpen: number
  readonly smile: number
  readonly browUp: number
  readonly gazeX: number
  readonly gazeY: number
}

export const expressionKeys = ['blinkLeft', 'blinkRight', 'jawOpen', 'smile', 'browUp', 'gazeX', 'gazeY'] as const

export interface FaceFrame {
  /** Capture time in milliseconds on the tracker's clock. */
  readonly time: number
  readonly present: boolean
  /** Pitch about X, yaw about Y and roll about Z, in radians. */
  readonly rotation: Vec3
  readonly expression: Expression
}
