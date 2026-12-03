import { describe, expect, test } from 'bun:test'
import { createTvHead, frameRings, tvShape, type MeshFactory } from '../src/avatar/tv-head.ts'
import { loft } from '../src/engine/mesh.ts'
import type { GpuMesh } from '../src/engine/types.ts'
import { at } from '../src/shared/at.ts'

const factory: MeshFactory = { createMesh: (data) => ({ indexCount: data.indices.length }) as unknown as GpuMesh }
const pose = { position: [0, 0, 0], rotation: [0, 0, 0], time: 3.7, twitch: 0, screen: 1 } as const

describe('tv head', () => {
  test('it has exactly one screen and finite transforms after an update', () => {
    const head = createTvHead(factory)
    head.update(pose)
    expect(head.items.filter((item) => item.kind === 'screen')).toEqual([head.screen])
    for (const item of head.items) for (const value of item.model) expect(Number.isFinite(value)).toBe(true)
  })

  test('the pose turns the head parts around the pivot', () => {
    const head = createTvHead(factory)
    head.update({ ...pose, rotation: [0, Math.PI / 2, 0] })
    expect(at(head.screen.model, 12)).toBeCloseTo(tvShape.screenZ - tvShape.pivotZ, 5)
    expect(at(head.screen.model, 14)).toBeCloseTo(-tvShape.openingX, 5)
  })

  test('the screen mode follows the pose', () => {
    const head = createTvHead(factory)
    head.update({ ...pose, screen: 4 })
    expect(head.screen.mode).toBe(4)
  })

  test('twitching moves at least one antenna tip', () => {
    const calm = createTvHead(factory)
    const agitated = createTvHead(factory)
    calm.update({ ...pose, twitch: 0 })
    agitated.update({ ...pose, twitch: 1 })
    const shifts = calm.antennaTips.map((tip, i) => Math.abs(at(tip.model, 12) - at(agitated.antennaTips[i]?.model ?? tip.model, 12)))
    expect(Math.max(...shifts)).toBeGreaterThan(1e-4)
  })

  test('the frame rings narrow from the outside into the opening and form a valid loft', () => {
    const rings = frameRings()
    expect(rings[0]?.width).toBeCloseTo(tvShape.frameWidth, 6)
    expect(rings[rings.length - 1]?.width).toBeCloseTo(tvShape.openingWidth, 6)
    expect(() => loft(rings, 48, false, false)).not.toThrow()
  })
})
