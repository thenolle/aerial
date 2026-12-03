import { at } from '../shared/at.ts'

/** Floats per vertex: position (3), normal (3), outline normal (3). */
export const vertexFloats = 9
export const vertexStride = vertexFloats * 4

export interface MeshData {
  readonly vertices: Float32Array
  readonly indices: Uint32Array
}

interface Builder {
  readonly positions: number[]
  readonly normals: number[]
  readonly indices: number[]
}

function builder(): Builder {
  return { positions: [], normals: [], indices: [] }
}

function vertex(target: Builder, position: ArrayLike<number>, normal: ArrayLike<number>): number {
  const index = target.positions.length / 3
  target.positions.push(at(position, 0), at(position, 1), at(position, 2))
  target.normals.push(at(normal, 0), at(normal, 1), at(normal, 2))
  return index
}

function triangle(target: Builder, a: number, b: number, c: number): void {
  target.indices.push(a, b, c)
}

function key(x: number, y: number, z: number): string {
  return `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`
}

// Outline normals average the surface normals of every vertex that shares a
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
    const offset = i * vertexFloats
    const px = at(source.positions, i * 3)
    const py = at(source.positions, i * 3 + 1)
    const pz = at(source.positions, i * 3 + 2)
    const nx = at(source.normals, i * 3)
    const ny = at(source.normals, i * 3 + 1)
    const nz = at(source.normals, i * 3 + 2)
    const sum = sums.get(key(px, py, pz)) ?? [nx, ny, nz]
    const length = Math.hypot(sum[0], sum[1], sum[2])
    vertices[offset] = px
    vertices[offset + 1] = py
    vertices[offset + 2] = pz
    vertices[offset + 3] = nx
    vertices[offset + 4] = ny
    vertices[offset + 5] = nz
    vertices[offset + 6] = length === 0 ? nx : sum[0] / length
    vertices[offset + 7] = length === 0 ? ny : sum[1] / length
    vertices[offset + 8] = length === 0 ? nz : sum[2] / length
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
      vertex(target, [nx * radius, y * radius, nz * radius], [nx, y, nz])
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
      position[axis] = sign * (half[axis] ?? 0)
      position[uAxis] = cu * (half[uAxis] ?? 0)
      position[vAxis] = cv * (half[vAxis] ?? 0)
      return vertex(target, position, normal)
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
    vertex(target, [radius * c, -h, radius * s], [c, 0, s])
    vertex(target, [radius * c, h, radius * s], [c, 0, s])
  }
  for (let i = 0; i < segments; i += 1) {
    const bottom = i * 2
    const top = bottom + 1
    triangle(target, bottom, top, bottom + 2)
    triangle(target, top, top + 2, bottom + 2)
  }

  const topCenter = vertex(target, [0, h, 0], [0, 1, 0])
  const bottomCenter = vertex(target, [0, -h, 0], [0, -1, 0])
  const topRing: number[] = []
  const bottomRing: number[] = []
  for (let i = 0; i <= segments; i += 1) {
    const phi = (i / segments) * Math.PI * 2
    const c = Math.cos(phi)
    const s = Math.sin(phi)
    topRing.push(vertex(target, [radius * c, h, radius * s], [0, 1, 0]))
    bottomRing.push(vertex(target, [radius * c, -h, radius * s], [0, -1, 0]))
  }
  for (let i = 0; i < segments; i += 1) {
    triangle(target, topCenter, at(topRing, i + 1), at(topRing, i))
    triangle(target, bottomCenter, at(bottomRing, i), at(bottomRing, i + 1))
  }
  return finish(target)
}
