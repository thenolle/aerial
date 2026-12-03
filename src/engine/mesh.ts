import { at } from '../shared/at.ts'
import { cross, normalize, type Vec3 } from './math.ts'

/** Floats per vertex: position (3), normal (3), outline normal (3), uv (2). */
export const vertexFloats = 11
export const vertexStride = vertexFloats * 4

export interface MeshData {
  readonly vertices: Float32Array
  readonly indices: Uint32Array
}

interface Builder {
  readonly positions: number[]
  readonly normals: number[]
  readonly uvs: number[]
  readonly indices: number[]
}

function item<T>(list: readonly T[], index: number): T {
  return list[index] as T
}

function builder(): Builder {
  return { positions: [], normals: [], uvs: [], indices: [] }
}

function vertex(target: Builder, position: ArrayLike<number>, normal: ArrayLike<number>, u = 0, v = 0): number {
  const index = target.positions.length / 3
  target.positions.push(at(position, 0), at(position, 1), at(position, 2))
  target.normals.push(at(normal, 0), at(normal, 1), at(normal, 2))
  target.uvs.push(u, v)
  return index
}

function triangle(target: Builder, a: number, b: number, c: number): void {
  target.indices.push(a, b, c)
}

function key(x: number, y: number, z: number): string {
  return `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`
}

// Outline normals average the surface normals of every vertex sharing a
// position, so hard edges do not split apart when the hull is pushed outward.
function finish(source: Builder): MeshData {
  const count = source.positions.length / 3
  const sums = new Map<string, [number, number, number]>()
  for (let i = 0; i < count; i += 1) {
    const id = key(at(source.positions, i * 3), at(source.positions, i * 3 + 1), at(source.positions, i * 3 + 2))
    const sum = sums.get(id) ?? [0, 0, 0]
    sum[0] += at(source.normals, i * 3)
    sum[1] += at(source.normals, i * 3 + 1)
    sum[2] += at(source.normals, i * 3 + 2)
    sums.set(id, sum)
  }

  const vertices = new Float32Array(count * vertexFloats)
  for (let i = 0; i < count; i += 1) {
    const o = i * vertexFloats
    const px = at(source.positions, i * 3)
    const py = at(source.positions, i * 3 + 1)
    const pz = at(source.positions, i * 3 + 2)
    const nx = at(source.normals, i * 3)
    const ny = at(source.normals, i * 3 + 1)
    const nz = at(source.normals, i * 3 + 2)
    const sum = sums.get(key(px, py, pz)) ?? [nx, ny, nz]
    const length = Math.hypot(sum[0], sum[1], sum[2])
    vertices[o] = px
    vertices[o + 1] = py
    vertices[o + 2] = pz
    vertices[o + 3] = nx
    vertices[o + 4] = ny
    vertices[o + 5] = nz
    vertices[o + 6] = length === 0 ? nx : sum[0] / length
    vertices[o + 7] = length === 0 ? ny : sum[1] / length
    vertices[o + 8] = length === 0 ? nz : sum[2] / length
    vertices[o + 9] = at(source.uvs, i * 2)
    vertices[o + 10] = at(source.uvs, i * 2 + 1)
  }
  return { vertices, indices: Uint32Array.from(source.indices) }
}

export function sphere(radius = 0.5, segments = 32, rings = 16): MeshData {
  if (segments < 3 || rings < 2) throw new RangeError('A sphere needs at least 3 segments and 2 rings')
  const target = builder()
  for (let ring = 0; ring <= rings; ring += 1) {
    const theta = (ring / rings) * Math.PI
    const y = Math.cos(theta)
    const r = Math.sin(theta)
    for (let segment = 0; segment <= segments; segment += 1) {
      const phi = (segment / segments) * Math.PI * 2
      const nx = r * Math.cos(phi)
      const nz = r * Math.sin(phi)
      vertex(target, [nx * radius, y * radius, nz * radius], [nx, y, nz], segment / segments, ring / rings)
    }
  }
  const row = segments + 1
  for (let ring = 0; ring < rings; ring += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      const a = ring * row + segment
      const b = a + row
      triangle(target, a, a + 1, b)
      triangle(target, a + 1, b + 1, b)
    }
  }
  return finish(target)
}

// [normal axis, sign, u axis, v axis] with u x v = the face normal.
const faces = [
  [0, 1, 1, 2],
  [0, -1, 2, 1],
  [1, 1, 2, 0],
  [1, -1, 0, 2],
  [2, 1, 0, 1],
  [2, -1, 1, 0]
] as const

const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1]
] as const

export function box(width = 1, height = 1, depth = 1): MeshData {
  const half = [width / 2, height / 2, depth / 2]
  const target = builder()
  for (const [axis, sign, uAxis, vAxis] of faces) {
    const normal = [0, 0, 0]
    normal[axis] = sign
    const ids = corners.map(([cu, cv]) => {
      const position = [0, 0, 0]
      position[axis] = sign * item(half, axis)
      position[uAxis] = cu * item(half, uAxis)
      position[vAxis] = cv * item(half, vAxis)
      return vertex(target, position, normal, (cu + 1) / 2, (cv + 1) / 2)
    })
    triangle(target, at(ids, 0), at(ids, 1), at(ids, 2))
    triangle(target, at(ids, 0), at(ids, 2), at(ids, 3))
  }
  return finish(target)
}

export function cylinder(radius = 0.5, height = 1, segments = 32): MeshData {
  if (segments < 3) throw new RangeError('A cylinder needs at least 3 segments')
  const target = builder()
  const h = height / 2

  for (let i = 0; i <= segments; i += 1) {
    const phi = (i / segments) * Math.PI * 2
    const c = Math.cos(phi)
    const s = Math.sin(phi)
    vertex(target, [radius * c, -h, radius * s], [c, 0, s], i / segments, 0)
    vertex(target, [radius * c, h, radius * s], [c, 0, s], i / segments, 1)
  }
  for (let i = 0; i < segments; i += 1) {
    const bottom = i * 2
    const top = bottom + 1
    triangle(target, bottom, top, bottom + 2)
    triangle(target, top, top + 2, bottom + 2)
  }

  const topCenter = vertex(target, [0, h, 0], [0, 1, 0], 0.5, 0.5)
  const bottomCenter = vertex(target, [0, -h, 0], [0, -1, 0], 0.5, 0.5)
  const topRing: number[] = []
  const bottomRing: number[] = []
  for (let i = 0; i <= segments; i += 1) {
    const phi = (i / segments) * Math.PI * 2
    const c = Math.cos(phi)
    const s = Math.sin(phi)
    topRing.push(vertex(target, [radius * c, h, radius * s], [0, 1, 0], c * 0.5 + 0.5, s * 0.5 + 0.5))
    bottomRing.push(vertex(target, [radius * c, -h, radius * s], [0, -1, 0], c * 0.5 + 0.5, s * 0.5 + 0.5))
  }
  for (let i = 0; i < segments; i += 1) {
    triangle(target, topCenter, at(topRing, i + 1), at(topRing, i))
    triangle(target, bottomCenter, at(bottomRing, i), at(bottomRing, i + 1))
  }
  return finish(target)
}

// Grid lines along one axis, spaced so the projected corner arc has even angles.
function axisCoordinates(half: number, radius: number, steps: number): number[] {
  const inner = half - radius
  const offsets: number[] = []
  for (let k = 0; k <= steps; k += 1) offsets.push(radius * Math.tan((k / steps) * (Math.PI / 4)))
  return [...offsets.map((offset) => -(inner + offset)).reverse(), ...offsets.map((offset) => inner + offset)]
}

export function roundedBox(width: number, height: number, depth: number, radius: number, steps = 4): MeshData {
  if (steps < 1) throw new RangeError('A rounded box needs at least 1 step per corner')
  const half = [width / 2, height / 2, depth / 2]
  const r = Math.min(radius, Math.min(...half) * 0.999)
  if (r <= 0) throw new RangeError('The radius of a rounded box must be positive')
  const inner = half.map((value) => value - r)
  const coordinates = half.map((value) => axisCoordinates(value, r, steps))
  const target = builder()

  for (const [axis, sign, uAxis, vAxis] of faces) {
    const us = item(coordinates, uAxis)
    const vs = item(coordinates, vAxis)
    const base = target.positions.length / 3
    for (let iu = 0; iu < us.length; iu += 1) {
      for (let iv = 0; iv < vs.length; iv += 1) {
        const p = [0, 0, 0]
        p[axis] = sign * item(half, axis)
        p[uAxis] = at(us, iu)
        p[vAxis] = at(vs, iv)
        const clamped = p.map((value, a) => Math.max(-item(inner, a), Math.min(item(inner, a), value)))
        const direction = normalize([at(p, 0) - at(clamped, 0), at(p, 1) - at(clamped, 1), at(p, 2) - at(clamped, 2)])
        vertex(
          target,
          [at(clamped, 0) + direction[0] * r, at(clamped, 1) + direction[1] * r, at(clamped, 2) + direction[2] * r],
          direction,
          iu / (us.length - 1),
          iv / (vs.length - 1)
        )
      }
    }
    const nv = vs.length
    for (let iu = 0; iu < us.length - 1; iu += 1) {
      for (let iv = 0; iv < nv - 1; iv += 1) {
        const a = base + iu * nv + iv
        triangle(target, a, a + nv, a + nv + 1)
        triangle(target, a, a + nv + 1, a + 1)
      }
    }
  }
  return finish(target)
}

function perimeter(hw: number, hh: number, r: number): number {
  return 4 * (hw - r) + 4 * (hh - r) + 2 * Math.PI * r
}

// Walks a rounded rectangle counter-clockwise, starting on the bottom edge.
function roundedRectPoint(distance: number, hw: number, hh: number, r: number): [number, number] {
  const sx = hw - r
  const sy = hh - r
  const bottom = 2 * sx
  const side = 2 * sy
  const arc = (Math.PI * r) / 2
  let d = distance
  if (d < bottom) return [-sx + d, -hh]
  d -= bottom
  if (d < arc) return [sx + r * Math.cos(-Math.PI / 2 + d / r), -sy + r * Math.sin(-Math.PI / 2 + d / r)]
  d -= arc
  if (d < side) return [hw, -sy + d]
  d -= side
  if (d < arc) return [sx + r * Math.cos(d / r), sy + r * Math.sin(d / r)]
  d -= arc
  if (d < bottom) return [sx - d, hh]
  d -= bottom
  if (d < arc) return [-sx + r * Math.cos(Math.PI / 2 + d / r), sy + r * Math.sin(Math.PI / 2 + d / r)]
  d -= arc
  if (d < side) return [-hw, sy - d]
  d -= side
  return [-sx + r * Math.cos(Math.PI + d / r), -sy + r * Math.sin(Math.PI + d / r)]
}

/** A bulging rounded-rectangle patch facing +Z, with uv (0,0) at the top left. */
export function screenPatch(width: number, height: number, radius: number, bulge: number, points = 96, rings = 10): MeshData {
  const hw = width / 2
  const hh = height / 2
  if (radius <= 0 || radius > Math.min(hw, hh)) throw new RangeError('The corner radius must fit inside the screen')
  if (points < 8 || rings < 1) throw new RangeError('A screen needs at least 8 boundary points and 1 ring')
  const target = builder()
  const total = perimeter(hw, hh, radius)
  const boundary: [number, number][] = []
  for (let i = 0; i < points; i += 1) boundary.push(roundedRectPoint((i / points) * total, hw, hh, radius))

  const place = (x: number, y: number): number => {
    const fx = 1 - (x / hw) ** 2
    const fy = 1 - (y / hh) ** 2
    const dzdx = bulge * ((-2 * x) / (hw * hw)) * fy
    const dzdy = bulge * fx * ((-2 * y) / (hh * hh))
    return vertex(target, [x, y, bulge * fx * fy], normalize([-dzdx, -dzdy, 1]), x / width + 0.5, 0.5 - y / height)
  }

  const center = place(0, 0)
  let previous: number[] = []
  for (let ring = 1; ring <= rings; ring += 1) {
    const scale = ring / rings
    const current = boundary.map(([x, y]) => place(x * scale, y * scale))
    for (let i = 0; i < points; i += 1) {
      const next = (i + 1) % points
      if (ring === 1) {
        triangle(target, center, at(current, i), at(current, next))
      } else {
        const a = at(previous, i)
        const an = at(previous, next)
        const b = at(current, i)
        const bn = at(current, next)
        triangle(target, a, b, bn)
        triangle(target, a, bn, an)
      }
    }
    previous = current
  }
  return finish(target)
}

function perpendicular(t: Vec3): Vec3 {
  const helper: Vec3 = Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]
  return normalize(cross(helper, t))
}

/** Sweeps a circle along a polyline. `endScale` tapers the radius toward the last point. */
export function tube(path: readonly Vec3[], radius: number, sides = 8, endScale = 1): MeshData {
  if (path.length < 2 || sides < 3) throw new RangeError('A tube needs at least 2 points and 3 sides')
  const target = builder()
  const last = path.length - 1
  let a: Vec3 = [0, 0, 0]
  path.forEach((point, i) => {
    const before = item(path, Math.max(i - 1, 0))
    const after = item(path, Math.min(i + 1, last))
    const t = normalize([after[0] - before[0], after[1] - before[1], after[2] - before[2]])
    if (i === 0) {
      a = perpendicular(t)
    } else {
      const along = a[0] * t[0] + a[1] * t[1] + a[2] * t[2]
      a = normalize([a[0] - t[0] * along, a[1] - t[1] * along, a[2] - t[2] * along])
    }
    const b = cross(t, a)
    const ringRadius = radius * (1 - (1 - endScale) * (i / last))
    for (let k = 0; k < sides; k += 1) {
      const phi = (k / sides) * Math.PI * 2
      const c = Math.cos(phi)
      const s = Math.sin(phi)
      const direction: Vec3 = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]
      vertex(
        target,
        [point[0] + direction[0] * ringRadius, point[1] + direction[1] * ringRadius, point[2] + direction[2] * ringRadius],
        direction,
        k / sides,
        i / last
      )
    }
  })
  for (let i = 0; i < last; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const kn = (k + 1) % sides
      const v00 = i * sides + k
      const v01 = i * sides + kn
      const v10 = (i + 1) * sides + k
      const v11 = (i + 1) * sides + kn
      triangle(target, v00, v01, v10)
      triangle(target, v01, v11, v10)
    }
  }
  return finish(target)
}

export interface LoftRing {
  readonly z: number
  readonly width: number
  readonly height: number
  readonly radius: number
  /** Sideways shift of the ring center. */
  readonly x?: number
}

function cap(target: Builder, ring: readonly Vec3[], direction: 1 | -1): void {
  const z = item(ring, 0)[2]
  const center = vertex(target, [0, 0, z], [0, 0, direction], 0.5, 0.5)
  const ids = ring.map((p) => vertex(target, p, [0, 0, direction], 0.5, 0.5))
  ids.forEach((id, i) => {
    const next = item(ids, (i + 1) % ids.length)
    if (direction === 1) triangle(target, center, id, next)
    else triangle(target, center, next, id)
  })
}

/**
 * Lofts rounded-rectangle rings in order. The rings may move in any direction; the surface
 * faces outward when the rings run back to front along the outside of the shape.
 */
export function loft(rings: readonly LoftRing[], points = 96, front = true, back = true): MeshData {
  if (rings.length < 2 || points < 8) throw new RangeError('A loft needs at least 2 rings and 8 points per ring')
  const target = builder()
  const grid = rings.map((ring, index) => {
    const hw = ring.width / 2
    const hh = ring.height / 2
    if (ring.radius <= 0 || ring.radius > Math.min(hw, hh)) throw new RangeError(`Ring ${index} has a corner radius that does not fit`)
    const total = perimeter(hw, hh, ring.radius)
    return Array.from({ length: points }, (_, i): Vec3 => {
      const [x, y] = roundedRectPoint((i / points) * total, hw, hh, ring.radius)
      return [x + (ring.x ?? 0), y, ring.z]
    })
  })
  const last = grid.length - 1

  grid.forEach((row, r) => {
    const above = item(grid, Math.min(r + 1, last))
    const below = item(grid, Math.max(r - 1, 0))
    row.forEach((p, i) => {
      const next = item(row, (i + 1) % points)
      const previous = item(row, (i - 1 + points) % points)
      const up = item(above, i)
      const down = item(below, i)
      const around: Vec3 = [next[0] - previous[0], next[1] - previous[1], next[2] - previous[2]]
      const along: Vec3 = [up[0] - down[0], up[1] - down[1], up[2] - down[2]]
      vertex(target, p, normalize(cross(around, along)), i / points, r / last)
    })
  })
  for (let r = 0; r < last; r += 1) {
    for (let i = 0; i < points; i += 1) {
      const next = (i + 1) % points
      const v00 = r * points + i
      const v01 = r * points + next
      const v10 = (r + 1) * points + i
      const v11 = (r + 1) * points + next
      triangle(target, v00, v01, v10)
      triangle(target, v01, v11, v10)
    }
  }
  if (front) cap(target, item(grid, last), 1)
  if (back) cap(target, item(grid, 0), -1)
  return finish(target)
}

/** Corner-cutting (Chaikin) smoothing that keeps both end points. */
export function smoothPath(path: readonly Vec3[], iterations = 2): readonly Vec3[] {
  let current = path
  for (let n = 0; n < iterations; n += 1) {
    if (current.length < 3) return current
    const next: Vec3[] = [item(current, 0)]
    for (let i = 0; i < current.length - 1; i += 1) {
      const a = item(current, i)
      const b = item(current, i + 1)
      next.push(
        [0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1], 0.75 * a[2] + 0.25 * b[2]],
        [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1], 0.25 * a[2] + 0.75 * b[2]]
      )
    }
    next.push(item(current, current.length - 1))
    current = next
  }
  return current
}
