import { defaultLook } from '../engine/look.ts'
import { compose, createMat4, multiply } from '../engine/math.ts'
import { box, cylinder, sphere } from '../engine/mesh.ts'
import type { Renderer } from '../engine/renderer.ts'
import type { Camera, DrawItem, Scene } from '../engine/types.ts'
import type { Vec3, Vec4 } from '../engine/math.ts'

const grey: Vec4 = [0.55, 0.57, 0.52, 1]
const glassColor: Vec4 = [0.08, 0.16, 0.16, 1]
const orbColor: Vec4 = [0.24, 0.88, 0.9, 1]

const camera: Camera = { eye: [0, 0.4, 5.4], target: [0, 0.25, 0], up: [0, 1, 0], fovY: 0.5, near: 0.1, far: 50 }

/** A placeholder television used to check lighting, outlines and transparency. */
export function createDemo(renderer: Renderer): (time: number) => Scene {
  const body = renderer.createMesh(box(1.8, 1.4, 1.3))
  const glass = renderer.createMesh(box(1.34, 0.98, 0.06))
  const rod = renderer.createMesh(cylinder(0.025, 1.1, 12))
  const tip = renderer.createMesh(sphere(0.07, 16, 8))
  const orb = renderer.createMesh(sphere(0.32, 32, 16))

  const parent = createMat4()
  const orbit = createMat4()

  function child(position: Vec3, rotation: Vec3): Float32Array {
    return compose(createMat4(), position, rotation, [1, 1, 1])
  }

  const rodLength = 1.1
  const antennas = [-1, 1].map((side) => {
    const roll = -side * 0.5
    const direction: Vec3 = [-Math.sin(roll), Math.cos(roll), 0]
    const base: Vec3 = [side * 0.25, 0.7, 0]
    const center: Vec3 = [base[0] + (direction[0] * rodLength) / 2, base[1] + (direction[1] * rodLength) / 2, 0]
    const end: Vec3 = [base[0] + direction[0] * rodLength, base[1] + direction[1] * rodLength, 0]
    return { rod: child(center, [0, 0, roll]), tip: child(end, [0, 0, 0]) }
  })

  const locals = [child([0, 0, 0], [0, 0, 0]), child([0, 0.02, 0.66], [0, 0, 0])]
  for (const antenna of antennas) locals.push(antenna.rod, antenna.tip)

  const items: DrawItem[] = [
    { mesh: body, model: createMat4(), color: grey, outline: 1 },
    { mesh: glass, model: createMat4(), color: glassColor, outline: 0.5 },
    ...antennas.flatMap(() => [
      { mesh: rod, model: createMat4(), color: grey, outline: 1 },
      { mesh: tip, model: createMat4(), color: grey, outline: 1 }
    ]),
    { mesh: orb, model: orbit, color: orbColor, outline: 1 }
  ]

  const scene: Scene = { camera, look: defaultLook, items, time: 0 }

  return (time) => {
    compose(parent, [0, Math.sin(time * 1.1) * 0.05, 0], [0.04 * Math.sin(time * 0.9), 0.55 * Math.sin(time * 0.6), 0], [1, 1, 1])
    for (let i = 0; i < locals.length; i += 1) {
      const local = locals[i]
      const item = items[i]
      if (local !== undefined && item !== undefined) multiply(parent, local, item.model)
    }
    compose(orbit, [Math.cos(time) * 2.1, 0.9 * Math.sin(time * 0.8), Math.sin(time) * 1.2], [0, 0, 0], [1, 1, 1])
    scene.time = time
    return scene
  }
}
