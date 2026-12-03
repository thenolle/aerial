import { compose, createMat4, multiply, type Mat4, type Vec3, type Vec4 } from '../engine/math.ts'
import { box, cylinder, loft, roundedBox, screenPatch, smoothPath, sphere, tube, type LoftRing, type MeshData } from '../engine/mesh.ts'
import { createItem, type SurfaceOptions } from '../engine/surface.ts'
import type { DrawItem, GpuMesh } from '../engine/types.ts'

export interface MeshFactory {
  createMesh(data: MeshData): GpuMesh
}

/** Side silhouette. Rings run from back to front; the cabinet meets the tube at z = 0.2. */
export const tvProfile = {
  cabinet: [
    { z: 0.2, width: 2.08, height: 1.48, radius: 0.28 },
    { z: 0.56, width: 2.14, height: 1.54, radius: 0.28 },
    { z: 0.615, width: 2.1, height: 1.5, radius: 0.26 },
    { z: 0.64, width: 1.98, height: 1.38, radius: 0.24 }
  ],
  tube: [
    { z: -0.98, width: 0.86, height: 0.62, radius: 0.18 },
    { z: -0.92, width: 1.04, height: 0.78, radius: 0.22 },
    { z: -0.3, width: 1.6, height: 1.16, radius: 0.28 },
    { z: 0.2, width: 2.08, height: 1.48, radius: 0.28 }
  ]
} as const satisfies Record<string, readonly LoftRing[]>

export const tvShape = {
  screenX: -0.2,
  screenY: 0.02,
  plateWidth: 1.48,
  plateHeight: 1.16,
  plateZ: 0.64,
  lipWidth: 1.32,
  lipHeight: 1.04,
  lipZ: 0.645,
  screenWidth: 1.24,
  screenHeight: 0.96,
  screenRadius: 0.2,
  screenBulge: 0.05,
  screenZ: 0.68,
  panelX: 0.77,
  knobYs: [0.3, 0.04],
  grilleSlats: 6,
  antennaRadius: 0.02,
  antennaBases: [
    [-0.18, 0.7, 0],
    [0.2, 0.7, 0]
  ],
  antennaPath: [
    [0, 0, 0],
    [0.12, 0.3, 0],
    [0, 0.52, 0],
    [0.2, 0.8, 0],
    [0.12, 1, 0]
  ],
  neckRadius: 0.3,
  neckHeight: 0.7,
  neckY: -0.95
} as const

export const tvPalette = {
  cabinet: [0.58, 0.6, 0.55, 1],
  tube: [0.47, 0.49, 0.45, 1],
  plate: [0.36, 0.38, 0.35, 1],
  lip: [0.16, 0.18, 0.17, 1],
  panel: [0.42, 0.44, 0.4, 1],
  skirt: [0.3, 0.32, 0.3, 1],
  knob: [0.66, 0.68, 0.64, 1],
  mark: [0.1, 0.12, 0.12, 1],
  grille: [0.2, 0.22, 0.21, 1],
  led: [1, 0.45, 0.2, 1],
  antenna: [0.5, 0.52, 0.5, 1],
  socket: [0.22, 0.24, 0.23, 1],
  vent: [0.18, 0.2, 0.19, 1],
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
  readonly screen: DrawItem
  readonly antennaTips: readonly DrawItem[]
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

const quarter = Math.PI / 2

function localMatrix(position: Vec3, rotation: Vec3 = [0, 0, 0]): Mat4 {
  return compose(createMat4(), position, rotation, [1, 1, 1])
}

export function createTvHead(factory: MeshFactory): TvHead {
  const s = tvShape
  const c = tvPalette
  const mesh = (data: MeshData): GpuMesh => factory.createMesh(data)

  const part = (gpu: GpuMesh, options: SurfaceOptions, position: Vec3, rotation: Vec3 = [0, 0, 0]): Part => ({
    item: createItem(gpu, options),
    local: localMatrix(position, rotation)
  })

  const cabinet = mesh(loft(tvProfile.cabinet, 96, true, false))
  const tubeBody = mesh(loft(tvProfile.tube, 96, false, true))
  const plate = mesh(roundedBox(s.plateWidth, s.plateHeight, 0.05, 0.14, 3))
  const lip = mesh(roundedBox(s.lipWidth, s.lipHeight, 0.05, 0.22, 3))
  const glass = mesh(screenPatch(s.screenWidth, s.screenHeight, s.screenRadius, s.screenBulge, 96, 10))
  const panel = mesh(roundedBox(0.42, 1, 0.03, 0.06, 3))
  const skirt = mesh(cylinder(0.125, 0.03, 24))
  const knob = mesh(cylinder(0.095, 0.06, 24))
  const mark = mesh(box(0.014, 0.07, 0.01))
  const slat = mesh(box(0.3, 0.022, 0.02))
  const led = mesh(sphere(0.022, 12, 6))
  const vent = mesh(box(0.5, 0.02, 0.02))
  const jack = mesh(cylinder(0.04, 0.06, 16))
  const socket = mesh(cylinder(0.07, 0.06, 16))
  const ball = mesh(sphere(0.045, 16, 8))
  const neck = mesh(cylinder(s.neckRadius, s.neckHeight, 24))

  const screenPart = part(glass, { kind: 'screen', outline: 0, mode: 1 }, [s.screenX, s.screenY, s.screenZ])
  const parts: Part[] = [
    part(cabinet, { color: c.cabinet, shine: 0.5 }, [0, 0, 0]),
    part(tubeBody, { color: c.tube, shine: 0.4 }, [0, 0, 0]),
    part(plate, { color: c.plate, shine: 0.35, outline: 0.7 }, [s.screenX, s.screenY, s.plateZ]),
    part(lip, { color: c.lip, shine: 0.25, outline: 0.5 }, [s.screenX, s.screenY, s.lipZ]),
    screenPart,
    part(panel, { color: c.panel, shine: 0.3, outline: 0.6 }, [s.panelX, 0, 0.645]),
    part(led, { color: c.led, emissive: 1, outline: 0 }, [0.9, 0.44, 0.668]),
    part(neck, { color: c.neck, outline: 0.8 }, [0, s.neckY, -0.05])
  ]

  s.knobYs.forEach((y, index) => {
    parts.push(
      part(skirt, { color: c.skirt, shine: 0.4, outline: 0.6 }, [s.panelX, y, 0.675], [quarter, 0, 0]),
      part(knob, { color: c.knob, shine: 0.7, outline: 0.7 }, [s.panelX, y, 0.705], [quarter, 0, 0]),
      part(mark, { color: c.mark, outline: 0 }, [s.panelX, y + 0.03, 0.738], [0, 0, index === 0 ? 0.6 : -0.9])
    )
  })
  for (let i = 0; i < s.grilleSlats; i += 1) {
    parts.push(part(slat, { color: c.grille, outline: 0.6 }, [s.panelX, -0.14 - i * 0.065, 0.665]))
  }
  for (let i = 0; i < 5; i += 1) {
    parts.push(part(vent, { color: c.vent, outline: 0.5 }, [0, 0.14 - i * 0.07, -0.99]))
  }
  parts.push(
    part(jack, { color: c.socket, shine: 0.5, outline: 0.6 }, [-0.2, -0.2, -1], [quarter, 0, 0]),
    part(jack, { color: c.socket, shine: 0.5, outline: 0.6 }, [0.2, -0.2, -1], [quarter, 0, 0])
  )

  const zigzag: readonly Vec3[] = s.antennaPath
  const antennas: Antenna[] = s.antennaBases.map((base, index) => {
    const side = index === 0 ? -1 : 1
    const path = smoothPath(zigzag.map(([x, y, z]): Vec3 => [x * side, y, z]), 2)
    const end = path[path.length - 1] ?? [0, 0, 0]
    parts.push(part(socket, { color: c.socket, shine: 0.5, outline: 0.7 }, [base[0], base[1] - 0.01, base[2]]))
    return {
      side,
      base: localMatrix(base),
      tipLocal: localMatrix(end),
      rod: createItem(mesh(tube(path, s.antennaRadius, 8, 0.8)), { color: c.antenna, shine: 0.8 }),
      tip: createItem(ball, { color: c.antenna, shine: 0.8 })
    }
  })

  const items: DrawItem[] = [...parts.map((p) => p.item), ...antennas.flatMap((a) => [a.rod, a.tip])]
  const root = createMat4()
  const sway = createMat4()
  const frame = createMat4()

  return {
    items,
    screen: screenPart.item,
    antennaTips: antennas.map((a) => a.tip),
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
