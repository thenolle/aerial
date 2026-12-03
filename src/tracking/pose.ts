import type { Vec3 } from '../engine/math.ts'
import { at } from '../shared/at.ts'
import type { Expression } from './types.ts'

/** Euler angles (pitch X, yaw Y, roll Z) of a column-major 4x4, matching `compose` in the engine. */
export function eulerFromMatrix(m: ArrayLike<number>): Vec3 {
  const pitch = Math.asin(Math.max(-1, Math.min(1, -at(m, 9))))
  const yaw = Math.atan2(at(m, 8), at(m, 10))
  const roll = Math.atan2(at(m, 1), at(m, 5))
  return [pitch, yaw, roll]
}

export interface Category {
  readonly categoryName: string
  readonly score: number
}

export function expressionFrom(categories: readonly Category[]): Expression {
  const scores = new Map(categories.map((c) => [c.categoryName, c.score]))
  const s = (name: string): number => scores.get(name) ?? 0
  return {
    blinkLeft: s('eyeBlinkLeft'),
    blinkRight: s('eyeBlinkRight'),
    jawOpen: s('jawOpen'),
    smile: (s('mouthSmileLeft') + s('mouthSmileRight')) / 2,
    browUp: s('browInnerUp'),
    gazeX: (s('eyeLookOutRight') + s('eyeLookInLeft') - s('eyeLookOutLeft') - s('eyeLookInRight')) / 2,
    gazeY: (s('eyeLookUpLeft') + s('eyeLookUpRight') - s('eyeLookDownLeft') - s('eyeLookDownRight')) / 2
  }
}
