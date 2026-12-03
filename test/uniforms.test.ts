import { describe, expect, test } from 'bun:test'
import { defaultLook } from '../src/engine/look.ts'
import { compose, createMat4, identity } from '../src/engine/math.ts'
import { commonWgsl } from '../src/engine/shaders.ts'
import { createItem } from '../src/engine/surface.ts'
import type { GpuMesh } from '../src/engine/types.ts'
import { frameBytes, frameFloats, objectBytes, objectFloats, packFrame, packObject } from '../src/engine/uniforms.ts'
import { at } from '../src/shared/at.ts'

function structBytes(source: string, name: string): number {
  const block = new RegExp(`struct ${name} \\{([^}]*)\\}`).exec(source)
  if (block === null) throw new Error(`struct ${name} was not found`)
  let bytes = 0
  for (const member of (block[1] ?? '').split(',')) {
    if (member.includes('mat4x4f')) bytes += 64
    else if (member.includes('vec4f')) bytes += 16
  }
  return bytes
}

describe('uniform layout', () => {
  test('sizes are multiples of 16 bytes', () => {
    expect(frameBytes % 16).toBe(0)
    expect(objectBytes % 16).toBe(0)
  })

  test('the WGSL structs match the packed sizes', () => {
    expect(structBytes(commonWgsl, 'FrameData')).toBe(frameBytes)
    expect(structBytes(commonWgsl, 'MeshData')).toBe(objectBytes)
  })

  test('frame values land at their offsets', () => {
    const out = new Float32Array(frameFloats)
    packFrame(out, { viewProjection: identity(), cameraPosition: [1, 2, 3], time: 4, look: defaultLook, outlineThickness: 0.5 })
    expect(at(out, 0)).toBe(1)
    expect(Array.from(out.slice(16, 20))).toEqual([1, 2, 3, 4])
    expect(at(out, 27)).toBeCloseTo(defaultLook.glint, 6)
    expect(at(out, 31)).toBeCloseTo(defaultLook.shadowThreshold, 6)
    expect(at(out, 35)).toBeCloseTo(defaultLook.rimThreshold, 6)
    expect(at(out, 39)).toBeCloseTo(0.5, 6)
    expect(at(out, 40)).toBe(defaultLook.ditherStrength)
    expect(at(out, 41)).toBe(defaultLook.ditherCell)
    expect(at(out, 42)).toBeCloseTo(defaultLook.midThreshold, 6)
    expect(at(out, 43)).toBeCloseTo(defaultLook.outlineTint, 6)
  })

  test('object values land at their offsets', () => {
    const out = new Float32Array(objectFloats * 2)
    const item = createItem({ indexCount: 3 } as unknown as GpuMesh, { color: [0.1, 0.2, 0.3, 1], outline: 0.75, shine: 0.5, emissive: 0.25, mode: 2 })
    compose(item.model, [1, 2, 3], [0, 0, 0], [2, 2, 2])
    packObject(out, objectFloats, item)
    const base = objectFloats
    expect(at(out, base + 12)).toBe(1)
    expect(at(out, base + 16)).toBeCloseTo(0.5, 6)
    expect(at(out, base + 29)).toBeCloseTo(0.2, 6)
    expect(Array.from(out.slice(base + 32, base + 36))).toEqual([0.75, 0.5, 0.25, 2])
    expect(at(out, 0)).toBe(0)
    expect(createMat4().length).toBe(16)
  })
})
