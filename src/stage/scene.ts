import { createTvHead, type MeshFactory } from '../avatar/tv-head.ts'
import type { Look } from '../engine/look.ts'
import type { Camera, Scene } from '../engine/types.ts'

export interface StageOptions {
  readonly look: Look
  readonly screen: number
  readonly twitch: number
}

const camera: Camera = { eye: [0, 0.25, 6.8], target: [0, 0.2, 0], up: [0, 1, 0], fovY: 0.5, near: 0.1, far: 60 }

/** Builds the stage scene: the TV head with a gentle idle motion. */
export function createStageScene(factory: MeshFactory, options: StageOptions): (time: number) => Scene {
  const head = createTvHead(factory)
  const scene: Scene = { camera, look: options.look, items: head.items, time: 0 }
  return (time) => {
    head.update({
      position: [0, Math.sin(time * 1.1) * 0.03, 0],
      rotation: [0.05 * Math.sin(time * 0.8), 0.4 * Math.sin(time * 0.5), 0.03 * Math.sin(time * 0.7)],
      time,
      twitch: options.twitch,
      screen: options.screen
    })
    scene.time = time
    return scene
  }
}
