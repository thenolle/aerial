import { describe, expect, test } from 'bun:test'
import { cross, dot, type Vec3 } from '../src/engine/math.ts'
import { box, cylinder, loft, roundedBox, screenPatch, smoothPath, sphere, tube, vertexFloats, type MeshData } from '../src/engine/mesh.ts'
import { at } from '../src/shared/at.ts'

const meshes: readonly (readonly [string, MeshData])[] = [
  ['sphere', sphere(0.5, 24, 12)],
  ['box', box(1.8, 1.4, 1.3)],
  ['cylinder', cylinder(0.5, 1, 24)],
  ['rounded box', roundedBox(2.1, 1.5, 0.62, 0.22, 4)],
  ['screen patch', screenPatch(1.3, 1, 0.2, 0.05, 48, 6)],
  [
    'tube',
    tube(
      [
        [0, 0, 0],
        [0.1, 0.3, 0],
        [0, 0.52, 0],
        [0.2, 0.82, 0]
      ],
      0.022,
      8,
      0.8
    )
  ],
  ['loft', loft([
    { z: -0.5, width: 0.9, height: 0.6, radius: 0.15 },
    { z: 0, width: 1.6, height: 1.2, radius: 0.25 },
    { z: 0.5, width: 2, height: 1.4, radius: 0.25 }
  ], 48)],
  [
    'smoothed tube',
    tube(smoothPath([[0, 0, 0], [0.1, 0.3, 0], [0, 0.52, 0], [0.2, 0.82, 0]], 2), 0.022, 8, 0.8)
  ]
]

function read(mesh: MeshData, index: number, offset: number): Vec3 {
  const base = index * vertexFloats + offset
  return [at(mesh.vertices, base), at(mesh.vertices, base + 1), at(mesh.vertices, base + 2)]
}

for (const [name, mesh] of meshes) {
  describe(`${name} mesh`, () => {
    const count = mesh.vertices.length / vertexFloats

    test('indices form whole triangles inside the vertex range', () => {
      expect(mesh.indices.length % 3).toBe(0)
      for (const index of mesh.indices) expect(index).toBeLessThan(count)
    })

    test('normals and outline normals have unit length', () => {
      for (let i = 0; i < count; i += 1) {
        expect(Math.hypot(...read(mesh, i, 3))).toBeCloseTo(1, 4)
        expect(Math.hypot(...read(mesh, i, 6))).toBeCloseTo(1, 4)
      }
    })

    test('uv coordinates stay inside 0 to 1', () => {
      for (let i = 0; i < count; i += 1) {
        const u = at(mesh.vertices, i * vertexFloats + 9)
        const v = at(mesh.vertices, i * vertexFloats + 10)
        expect(u).toBeGreaterThanOrEqual(-1e-6)
        expect(u).toBeLessThanOrEqual(1 + 1e-6)
        expect(v).toBeGreaterThanOrEqual(-1e-6)
        expect(v).toBeLessThanOrEqual(1 + 1e-6)
      }
    })

    test('triangles wind counter-clockwise seen from outside', () => {
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const ia = at(mesh.indices, t)
        const ib = at(mesh.indices, t + 1)
        const ic = at(mesh.indices, t + 2)
        const a = read(mesh, ia, 0)
        const b = read(mesh, ib, 0)
        const c = read(mesh, ic, 0)
        const face = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]])
        if (Math.hypot(...face) < 1e-9) continue
        const na = read(mesh, ia, 3)
        const nb = read(mesh, ib, 3)
        const nc = read(mesh, ic, 3)
        expect(dot(face, [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]])).toBeGreaterThan(0)
      }
    })

    test('vertices at the same position share one outline normal', () => {
      const seen = new Map<string, string>()
      for (let i = 0; i < count; i += 1) {
        const id = read(mesh, i, 0).map((value) => Math.round(value * 1e4)).join(',')
        const outline = read(mesh, i, 6).map((value) => value.toFixed(5)).join(',')
        expect(seen.get(id) ?? outline).toBe(outline)
        seen.set(id, outline)
      }
    })
  })
}

describe('primitive shapes', () => {
  test('a box has 24 vertices and 12 triangles', () => {
    const mesh = box()
    expect(mesh.vertices.length / vertexFloats).toBe(24)
    expect(mesh.indices.length / 3).toBe(12)
  })

  test('a rounded box stays inside its extents and reaches them', () => {
    const mesh = roundedBox(2.1, 1.5, 0.62, 0.22, 4)
    const extent = [0, 0, 0]
    for (let i = 0; i < mesh.vertices.length / vertexFloats; i += 1) {
      const p = read(mesh, i, 0)
      for (let axis = 0; axis < 3; axis += 1) extent[axis] = Math.max(at(extent, axis), Math.abs(p[axis] as number))
    }
    expect(at(extent, 0)).toBeCloseTo(1.05, 4)
    expect(at(extent, 1)).toBeCloseTo(0.75, 4)
    expect(at(extent, 2)).toBeCloseTo(0.31, 4)
  })

  test('a screen patch bulges toward +Z and stays inside its rectangle', () => {
    const mesh = screenPatch(1.3, 1, 0.2, 0.05, 48, 6)
    let top = 0
    for (let i = 0; i < mesh.vertices.length / vertexFloats; i += 1) {
      const p = read(mesh, i, 0)
      expect(Math.abs(p[0])).toBeLessThanOrEqual(0.65 + 1e-6)
      expect(Math.abs(p[1])).toBeLessThanOrEqual(0.5 + 1e-6)
      expect(read(mesh, i, 3)[2]).toBeGreaterThan(0)
      top = Math.max(top, p[2])
    }
    expect(top).toBeCloseTo(0.05, 6)
  })

  test('degenerate shapes are rejected', () => {
    expect(() => sphere(1, 2, 8)).toThrow(RangeError)
    expect(() => cylinder(1, 1, 2)).toThrow(RangeError)
    expect(() => roundedBox(1, 1, 1, 0)).toThrow(RangeError)
    expect(() => screenPatch(1, 1, 0.9, 0.1)).toThrow(RangeError)
    expect(() => tube([[0, 0, 0]], 0.1)).toThrow(RangeError)
  })
})

describe('loft and smoothing', () => {
  test('a loft spans its rings and caps both ends', () => {
    const mesh = loft([
      { z: -0.5, width: 0.9, height: 0.6, radius: 0.15 },
      { z: 0.5, width: 2, height: 1.4, radius: 0.25 }
    ], 48)
    let minZ = Infinity
    let maxZ = -Infinity
    for (let i = 0; i < mesh.vertices.length / vertexFloats; i += 1) {
      const z = read(mesh, i, 0)[2]
      minZ = Math.min(minZ, z)
      maxZ = Math.max(maxZ, z)
    }
    expect(minZ).toBeCloseTo(-0.5, 6)
    expect(maxZ).toBeCloseTo(0.5, 6)
  })

  test('a loft rejects too few rings and corner radii that do not fit', () => {
    expect(() => loft([{ z: 0, width: 1, height: 1, radius: 0.2 }])).toThrow(RangeError)
    expect(() => loft([{ z: 0, width: 1, height: 1, radius: 0.9 }, { z: 1, width: 1, height: 1, radius: 0.2 }])).toThrow(RangeError)
  })

  test('a loft can fold back on itself to form a frame with an opening', () => {
    const mesh = loft([
      { z: 0, width: 2, height: 1.6, radius: 0.3 },
      { z: 0.3, width: 2, height: 1.6, radius: 0.3 },
      { z: 0.3, width: 1.4, height: 1, radius: 0.2, x: -0.2 }
    ].map((ring, i) => ({ ...ring, z: ring.z + i * 0.001 })), 48, false, false)
    expect(mesh.indices.length).toBeGreaterThan(0)
  })

  test('smoothing keeps the end points and adds points', () => {
    const path: [number, number, number][] = [[0, 0, 0], [1, 1, 0], [0, 2, 0]]
    const smooth = smoothPath(path, 2)
    expect(smooth.length).toBeGreaterThan(path.length)
    expect(smooth[0]).toEqual([0, 0, 0])
    expect(smooth[smooth.length - 1]).toEqual([0, 2, 0])
    for (const point of smooth) expect(point[0]).toBeLessThanOrEqual(1)
  })
})
