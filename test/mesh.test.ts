import { describe, expect, test } from 'bun:test'
import { cross, dot, type Vec3 } from '../src/engine/math.ts'
import { box, cylinder, sphere, vertexFloats, type MeshData } from '../src/engine/mesh.ts'
import { at } from '../src/shared/at.ts'

const meshes: readonly (readonly [string, MeshData])[] = [
  ['sphere', sphere(0.5, 24, 12)],
  ['box', box(1.8, 1.4, 1.3)],
  ['cylinder', cylinder(0.5, 1, 24)]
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
        const normal = read(mesh, i, 3)
        const outline = read(mesh, i, 6)
        expect(Math.hypot(...normal)).toBeCloseTo(1, 4)
        expect(Math.hypot(...outline)).toBeCloseTo(1, 4)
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
        const average: Vec3 = [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]]
        expect(dot(face, average)).toBeGreaterThan(0)
      }
    })

    test('vertices at the same position share one outline normal', () => {
      const seen = new Map<string, string>()
      for (let i = 0; i < count; i += 1) {
        const p = read(mesh, i, 0)
        const o = read(mesh, i, 6)
        const id = p.map((value) => Math.round(value * 1e4)).join(',')
        const outline = o.map((value) => value.toFixed(5)).join(',')
        expect(seen.get(id) ?? outline).toBe(outline)
        seen.set(id, outline)
      }
    })
  })
}

describe('primitive arguments', () => {
  test('degenerate shapes are rejected', () => {
    expect(() => sphere(1, 2, 8)).toThrow(RangeError)
    expect(() => cylinder(1, 1, 2)).toThrow(RangeError)
  })

  test('a box has 24 vertices and 12 triangles', () => {
    const mesh = box()
    expect(mesh.vertices.length / vertexFloats).toBe(24)
    expect(mesh.indices.length / 3).toBe(12)
  })
})
