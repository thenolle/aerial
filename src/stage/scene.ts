import { createTvHead, type MeshFactory } from '../avatar/tv-head.ts'
import type { Look } from '../engine/look.ts'
import type { Camera, Scene } from '../engine/types.ts'
import type { Vec3 } from '../engine/math.ts'
import type { FaceFrame } from '../tracking/types.ts'
import { mapping } from '../tracking/mapping.ts'

export interface StageOptions {
  readonly look: Look
  readonly screen: number
  readonly twitch: number
  /** The latest fresh tracking frame, or undefined when nothing is tracked. */
  readonly tracking: () => FaceFrame | undefined
}

const camera: Camera = { eye: [0, 0.45, 7.6], target: [0, 0.5, 0], up: [0, 1, 0], fovY: 0.5, near: 0.1, far: 60 }

export function createStageScene(factory: MeshFactory, options: StageOptions): (time: number) => Scene {
  const head = createTvHead(factory)
  const scene: Scene = { camera, look: options.look, items: head.items, time: 0 }
  return (time) => {
    const tracked = options.tracking()
    const rotation: Vec3 =
      tracked === undefined
        ? [0.05 * Math.sin(time * 0.8), 0.4 * Math.sin(time * 0.5), 0.03 * Math.sin(time * 0.7)]
        : [tracked.rotation[0] * mapping.pitch, tracked.rotation[1] * mapping.yaw, tracked.rotation[2] * mapping.roll]
    head.update({ position: [0, Math.sin(time * 1.1) * 0.03, 0], rotation, time, twitch: options.twitch, screen: options.screen })
    scene.time = time
    return scene
  }
}
