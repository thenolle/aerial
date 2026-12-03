import { compose, createMat4, multiply, type Mat4, type Vec3, type Vec4 } from '../engine/math.ts'
import { box, cylinder, loft, roundedBox, screenPatch, sphere, tube, type LoftRing, type MeshData } from '../engine/mesh.ts'
import { createItem, type SurfaceOptions } from '../engine/surface.ts'
import type { DrawItem, GpuMesh } from '../engine/types.ts'

export interface MeshFactory {
  createMesh(data: MeshData): GpuMesh
}

/** Set to false for the uniform frame from the plain 3D renders: no knobs or grille. */
const controls = true

export const tvShape = {
  controls,
  pivotZ: 0.45,
  frameWidth: 2,
  frameHeight: 1.6,
  frameRadius: 0.3,
  frameDepth: 0.295,
  openingWidth: controls ? 1.3 : 1.46,
  openingHeight: 1.06,
  openingX: controls ? -0.2 : 0,
  openingRadius: 0.2,
  screenWidth: controls ? 1.34 : 1.5,
  screenHeight: 1.1,
  screenBulge: 0.09,
  screenZ: 0.17,
  panelX: 0.72,
  knobYs: [0.3, 0.02],
  grilleSlats: 6,
  baseHeight: 0.06,
  neckRadius: 0.28,
  neckHeight: 0.8,
  wireRadius: 0.012,
  domeY: 0.68,
  domeZ: -0.15,
  /** Each wire is a sharp zigzag from the dome. */
  wires: [
    [
      [0, 0, 0],
      [-0.26, 0.46, 0],
      [-0.12, 0.54, 0],
      [-0.4, 0.98, 0],
      [-0.28, 1.05, 0],
      [-0.62, 1.45, 0]
    ],
    [
      [0, 0, 0],
      [0.24, 0.42, 0],
      [0.1, 0.5, 0],
      [0.44, 0.96, 0],
      [0.32, 1.03, 0],
      [0.52, 1.38, 0]
    ]
  ]
} as const

/** Back-to-front rings of the cabinet body: a short box, then a long taper to a small rear. */
export const tvBody = [
  { z: -1.24, width: 0.84, height: 0.66, radius: 0.17 },
  { z: -1.18, width: 0.96, height: 0.76, radius: 0.2 },
  { z: -0.9, width: 1.18, height: 0.95, radius: 0.24 },
  { z: -0.45, width: 1.5, height: 1.2, radius: 0.27 },
  { z: -0.3, width: 1.62, height: 1.3, radius: 0.28 },
  { z: 0.02, width: 1.66, height: 1.32, radius: 0.28 }
] as const satisfies readonly LoftRing[]

export const tvPalette = {
  frame: [0.8, 0.8, 0.77, 1],
  body: [0.52, 0.53, 0.5, 1],
  vent: [0.2, 0.21, 0.2, 1],
  base: [0.2, 0.21, 0.2, 1],
  panel: [0.7, 0.7, 0.67, 1],
  skirt: [0.46, 0.47, 0.45, 1],
  knob: [0.86, 0.86, 0.83, 1],
  mark: [0.12, 0.13, 0.12, 1],
  grille: [0.24, 0.25, 0.24, 1],
  led: [1, 0.45, 0.2, 1],
  wire: [0.62, 0.63, 0.61, 1],
  dome: [0.5, 0.51, 0.49, 1],
  neck: [0.05, 0.055, 0.065, 1]
} as const satisfies Record<string, Vec4>

/** Rings of the thick frame: along the outside, across the front, then into the opening. */
export function frameRings(): LoftRing[] {
  const s = tvShape
  const insetW = (s.frameWidth - s.openingWidth) / 2
  const insetH = (s.frameHeight - s.openingHeight) / 2
  const profile: readonly (readonly [number, number])[] = [
    [0, 0],
    [0, 0.2],
    [0.02, 0.255],
    [0.07, 0.285],
    [0.17, 0.295],
    [0.45, 0.292],
    [0.85, 0.28],
    [0.97, 0.255],
    [1, 0.2],
    [1, 0.05]
  ]
  return profile.map(([blend, z]) => {
    const width = s.frameWidth - blend * (s.frameWidth - s.openingWidth)
    const height = s.frameHeight - blend * (s.frameHeight - s.openingHeight)
    const radius = s.frameRadius + blend * (s.openingRadius - s.frameRadius)
    return { z, width, height, radius: Math.min(radius, Math.min(width, height) / 2 - 0.001), x: blend * s.openingX }
  }).filter(() => insetW > 0 && insetH > 0)
}

export interface HeadPose {
  readonly position: Vec3
  /** Pitch about X, yaw about Y and roll about Z, in radians. */
  readonly rotation: Vec3
  readonly time: number
  /** 0 is calm and 1 is agitated; scales how much the antennae twitch. */
  readonly twitch: number
  /** Screen content: 0 off, 1 bars, 2 no signal, 3 T T, 4 ^ ^, 5 glitch. */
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

interface Wire {
  readonly side: number
  readonly local: Mat4
  readonly tipLocal: Mat4
  readonly rod: DrawItem
  readonly tip: DrawItem
}

const quarter = Math.PI / 2

function localMatrix(position: Vec3, rotation: Vec3 = [0, 0, 0], scale: Vec3 = [1, 1, 1]): Mat4 {
  return compose(createMat4(), [position[0], position[1], position[2] - tvShape.pivotZ], rotation, scale)
}

/** Width and height of the body at depth z, interpolated between rings. */
function bodyAt(z: number): { width: number; height: number } {
  for (let i = 0; i < tvBody.length - 1; i += 1) {
    const a = tvBody[i]
    const b = tvBody[i + 1]
    if (a !== undefined && b !== undefined && z >= a.z && z <= b.z) {
      const t = (z - a.z) / (b.z - a.z)
      return { width: a.width + (b.width - a.width) * t, height: a.height + (b.height - a.height) * t }
    }
  }
  const end = tvBody[tvBody.length - 1]
  return { width: end?.width ?? 1, height: end?.height ?? 1 }
}

export function createTvHead(factory: MeshFactory): TvHead {
  const s = tvShape
  const c = tvPalette
  const mesh = (data: MeshData): GpuMesh => factory.createMesh(data)

  const part = (gpu: GpuMesh, options: SurfaceOptions, position: Vec3, rotation: Vec3 = [0, 0, 0], scale: Vec3 = [1, 1, 1]): Part => ({
    item: createItem(gpu, options),
    local: localMatrix(position, rotation, scale)
  })

  const frame = mesh(loft(frameRings(), 96, false, false))
  const body = mesh(loft(tvBody, 96, false, true))
  const glass = mesh(screenPatch(s.screenWidth, s.screenHeight, s.openingRadius, s.screenBulge, 96, 10))
  const base = mesh(roundedBox(1.5, s.baseHeight, 1.1, 0.03, 3))
  const dome = mesh(sphere(0.1, 20, 10))
  const neck = mesh(cylinder(s.neckRadius, s.neckHeight, 24))

  const screenPart = part(glass, { kind: 'screen', outline: 0, mode: 1 }, [s.openingX, 0, s.screenZ])
  const parts: Part[] = [
    part(frame, { color: c.frame, shine: 0.6 }, [0, 0, 0]),
    part(body, { color: c.body, shine: 0.4 }, [0, 0, 0]),
    screenPart,
    part(base, { color: c.base, shine: 0.3, outline: 0.8 }, [0, -0.66 - s.baseHeight / 2, -0.5]),
    part(neck, { color: c.neck, outline: 0.8 }, [0, -0.7 - s.baseHeight - s.neckHeight / 2, -0.5]),
    part(dome, { color: c.dome, shine: 0.7, outline: 0.8 }, [0, s.domeY - 0.02, s.domeZ], [0, 0, 0], [1, 0.55, 1])
  ]

  if (s.controls) {
    const panel = mesh(roundedBox(0.4, 1.02, 0.03, 0.06, 3))
    const skirt = mesh(cylinder(0.115, 0.03, 24))
    const knob = mesh(cylinder(0.088, 0.06, 24))
    const mark = mesh(box(0.014, 0.07, 0.01))
    const slat = mesh(box(0.27, 0.022, 0.02))
    const led = mesh(sphere(0.022, 12, 6))
    parts.push(part(panel, { color: c.panel, shine: 0.3, outline: 0.6 }, [s.panelX, 0, 0.292]), part(led, { color: c.led, emissive: 1, outline: 0 }, [s.panelX + 0.12, 0.47, 0.316]))
    s.knobYs.forEach((y, index) => {
      parts.push(
        part(skirt, { color: c.skirt, shine: 0.4, outline: 0.6 }, [s.panelX, y, 0.322], [quarter, 0, 0]),
        part(knob, { color: c.knob, shine: 0.7, outline: 0.7 }, [s.panelX, y, 0.352], [quarter, 0, 0]),
        part(mark, { color: c.mark, outline: 0 }, [s.panelX, y + 0.03, 0.385], [0, 0, index === 0 ? 0.6 : -0.9])
      )
    })
    for (let i = 0; i < s.grilleSlats; i += 1) {
      parts.push(part(slat, { color: c.grille, outline: 0.6 }, [s.panelX, -0.2 - i * 0.065, 0.31]))
    }
  }

  // Vertical slits on both side walls of the rear body, following the taper.
  const sideSlit = mesh(box(0.014, 0.5, 0.03))
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i += 1) {
      const z = -1.0 + i * 0.075
      const { width } = bodyAt(z)
      const slope = Math.atan2(bodyAt(z + 0.05).width / 2 - bodyAt(z - 0.05).width / 2, 0.1)
      parts.push(part(sideSlit, { color: c.vent, outline: 0.4 }, [side * (width / 2 + 0.004), 0, z], [0, side * slope, 0]))
    }
  }
  // Short horizontal slits on top, near the rear.
  const topSlit = mesh(box(0.5, 0.014, 0.03))
  for (let i = 0; i < 4; i += 1) {
    const z = -1.05 + i * 0.08
    const { height } = bodyAt(z)
    const slope = Math.atan2(bodyAt(z + 0.05).height / 2 - bodyAt(z - 0.05).height / 2, 0.1)
    parts.push(part(topSlit, { color: c.vent, outline: 0.4 }, [0, height / 2 + 0.004, z], [-slope, 0, 0]))
  }

  const wires: Wire[] = s.wires.map((path, index) => {
    const points: Vec3[] = path.map(([x, y, z]) => [x, y, z])
    const end = points[points.length - 1] ?? [0, 0, 0]
    const rod = createItem(mesh(tube(points, s.wireRadius, 6, 0.85)), { color: c.wire, shine: 0.9, outline: 0.5 })
    const tip = createItem(mesh(sphere(0.001, 4, 2)), { color: c.wire, outline: 0 })
    return { side: index === 0 ? -1 : 1, local: localMatrix([0, s.domeY + 0.02, s.domeZ]), tipLocal: localMatrix(end), rod, tip }
  })

  const items: DrawItem[] = [...parts.map((p) => p.item), ...wires.flatMap((w) => [w.rod, w.tip])]
  const root = createMat4()
  const sway = createMat4()
  const frameMatrix = createMat4()

  return {
    items,
    screen: screenPart.item,
    antennaTips: wires.map((w) => w.tip),
    update(pose) {
      compose(root, pose.position, pose.rotation, [1, 1, 1])
      for (const p of parts) multiply(root, p.local, p.item.model)
      screenPart.item.mode = pose.screen

      wires.forEach((wire, index) => {
        const phase = index * 1.9
        const idle = 0.03 * Math.sin(pose.time * 1.3 + phase)
        const burst = Math.max(0, Math.sin(pose.time * 0.7 + phase))
        const twitch = pose.twitch * 0.09 * Math.sin(pose.time * 9 + phase * 3) * burst
        compose(sway, [0, 0, 0], [0, 0, (idle + twitch) * wire.side], [1, 1, 1])
        multiply(wire.local, sway, frameMatrix)
        multiply(root, frameMatrix, wire.rod.model)
        multiply(wire.rod.model, wire.tipLocal, wire.tip.model)
      })
    }
  }
}
