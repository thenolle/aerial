import { compose, createMat4, multiply, type Mat4, type Vec3, type Vec4 } from '../engine/math.ts'
import { box, cylinder, roundedBox, screenPatch, sphere, tube, type MeshData } from '../engine/mesh.ts'
import { createItem, type SurfaceOptions } from '../engine/surface.ts'
import type { DrawItem, GpuMesh } from '../engine/types.ts'

export interface MeshFactory {
  createMesh(data: MeshData): GpuMesh
}

export const tvShape = {
  frontWidth: 2.1,
  frontHeight: 1.5,
  frontDepth: 0.62,
  frontRadius: 0.22,
  frontZ: 0.31,
  backWidth: 1.5,
  backHeight: 1.12,
  backDepth: 0.82,
  backRadius: 0.24,
  backZ: -0.37,
  bezelWidth: 1.46,
  bezelHeight: 1.14,
  bezelDepth: 0.05,
  bezelRadius: 0.1,
  bezelZ: 0.62,
  screenWidth: 1.3,
  screenHeight: 1,
  screenRadius: 0.2,
  screenBulge: 0.05,
  screenZ: 0.65,
  screenX: -0.22,
  panelX: 0.8,
  knobRadius: 0.1,
  grilleSlats: 6,
  antennaRadius: 0.022,
  antennaBases: [
    [-0.2, 0.74, -0.1],
    [0.22, 0.74, -0.1]
  ],
  antennaPath: [
    [0, 0, 0],
    [0.1, 0.3, 0],
    [0, 0.52, 0],
    [0.2, 0.82, 0]
  ],
  neckRadius: 0.3,
  neckHeight: 0.7,
  neckY: -0.95
} as const

export const tvPalette = {
  shell: [0.55, 0.57, 0.52, 1],
  shellBack: [0.46, 0.48, 0.44, 1],
  bezel: [0.33, 0.35, 0.32, 1],
  knob: [0.62, 0.64, 0.6, 1],
  mark: [0.1, 0.12, 0.12, 1],
  grille: [0.2, 0.22, 0.21, 1],
  antenna: [0.5, 0.52, 0.5, 1],
  neck: [0.05, 0.055, 0.065, 1]
} as const satisfies Record<string, Vec4>

export interface HeadPose {
  readonly position: Vec3
  /** Pitch about X, yaw about Y and roll about Z, in radians. */
  readonly rotation: Vec3
  readonly time: number
  /** 0 is calm and 1 is agitated; scales how much the antennae twitch. */
  readonly twitch: number
  /** Screen content: 0 dark glass, 1 test card, 2 static. */
  readonly screen: number
}

export interface TvHead {
  readonly items: readonly DrawItem[]
  update(pose: HeadPose): void
}

interface Part {
  readonly item: DrawItem
  readonly local: Mat4
}

interface Antenna {
  readonly side: number
  readonly base: Mat4
  readonly tipLocal: Mat4
  readonly rod: DrawItem
  readonly tip: DrawItem
}

function localMatrix(position: Vec3, rotation: Vec3 = [0, 0, 0]): Mat4 {
  return compose(createMat4(), position, rotation, [1, 1, 1])
}

export function createTvHead(factory: MeshFactory): TvHead {
  const s = tvShape
  const c = tvPalette

  const part = (mesh: GpuMesh, options: SurfaceOptions, position: Vec3, rotation: Vec3 = [0, 0, 0]): Part => ({
    item: createItem(mesh, options),
    local: localMatrix(position, rotation)
  })

  const shell = factory.createMesh(roundedBox(s.frontWidth, s.frontHeight, s.frontDepth, s.frontRadius, 4))
  const back = factory.createMesh(roundedBox(s.backWidth, s.backHeight, s.backDepth, s.backRadius, 4))
  const bezel = factory.createMesh(roundedBox(s.bezelWidth, s.bezelHeight, s.bezelDepth, s.bezelRadius, 3))
  const glass = factory.createMesh(screenPatch(s.screenWidth, s.screenHeight, s.screenRadius, s.screenBulge, 96, 10))
  const knob = factory.createMesh(cylinder(s.knobRadius, 0.07, 24))
  const mark = factory.createMesh(box(0.02, 0.08, 0.012))
  const slat = factory.createMesh(box(0.36, 0.022, 0.03))
  const neck = factory.createMesh(cylinder(s.neckRadius, s.neckHeight, 24))
  const ball = factory.createMesh(sphere(0.045, 16, 8))

  const quarter = Math.PI / 2
  const screenPart = part(glass, { kind: 'screen', outline: 0, mode: 1 }, [s.screenX, 0, s.screenZ])
  const parts: Part[] = [
    part(shell, { color: c.shell, shine: 0.5 }, [0, 0, s.frontZ]),
    part(back, { color: c.shellBack, shine: 0.4 }, [0, 0, s.backZ]),
    part(bezel, { color: c.bezel, shine: 0.35, outline: 0.7 }, [s.screenX, 0, s.bezelZ]),
    screenPart,
    part(knob, { color: c.knob, shine: 0.7, outline: 0.7 }, [s.panelX, 0.45, 0.655], [quarter, 0, 0]),
    part(knob, { color: c.knob, shine: 0.7, outline: 0.7 }, [s.panelX, 0.18, 0.655], [quarter, 0, 0]),
    part(mark, { color: c.mark, outline: 0 }, [s.panelX, 0.45, 0.695], [0, 0, 0.6]),
    part(mark, { color: c.mark, outline: 0 }, [s.panelX, 0.18, 0.695], [0, 0, -0.9])
  ]
  for (let i = 0; i < s.grilleSlats; i += 1) {
    parts.push(part(slat, { color: c.grille, outline: 0.6 }, [s.panelX, -0.05 - i * 0.07, 0.635]))
  }
  parts.push(part(neck, { color: c.neck, outline: 0.8 }, [0, s.neckY, -0.05]))

  const antennas: Antenna[] = s.antennaBases.map((base, index) => {
    const side = index === 0 ? -1 : 1
    const path: Vec3[] = s.antennaPath.map(([x, y, z]) => [x * side, y, z])
    const end = path[path.length - 1] ?? [0, 0, 0]
    return {
      side,
      base: localMatrix(base),
      tipLocal: localMatrix(end),
      rod: createItem(factory.createMesh(tube(path, s.antennaRadius, 8, 0.8)), { color: c.antenna, shine: 0.8 }),
      tip: createItem(ball, { color: c.antenna, shine: 0.8 })
    }
  })

  const items: DrawItem[] = [...parts.map((p) => p.item), ...antennas.flatMap((a) => [a.rod, a.tip])]
  const root = createMat4()
  const sway = createMat4()
  const frame = createMat4()

  return {
    items,
    update(pose) {
      compose(root, pose.position, pose.rotation, [1, 1, 1])
      for (const p of parts) multiply(root, p.local, p.item.model)
      screenPart.item.mode = pose.screen

      antennas.forEach((antenna, index) => {
        const phase = index * 1.9
        const idle = 0.03 * Math.sin(pose.time * 1.3 + phase)
        const burst = Math.max(0, Math.sin(pose.time * 0.7 + phase))
        const twitch = pose.twitch * 0.09 * Math.sin(pose.time * 9 + phase * 3) * burst
        compose(sway, [0, 0, 0], [0, 0, (idle + twitch) * antenna.side], [1, 1, 1])
        multiply(antenna.base, sway, frame)
        multiply(root, frame, antenna.rod.model)
        multiply(antenna.rod.model, antenna.tipLocal, antenna.tip.model)
      })
    }
  }
}
