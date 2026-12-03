import { describe, expect, test } from 'bun:test'
import { createTvHead, type MeshFactory } from '../src/avatar/tv-head.ts'
import type { GpuMesh } from '../src/engine/types.ts'
import { at } from '../src/shared/at.ts'

const factory: MeshFactory = { createMesh: (data) => ({ indexCount: data.indices.length }) as unknown as GpuMesh }
const pose = { position: [0, 0, 0], rotation: [0, 0, 0], time: 3.7, twitch: 0, screen: 1 } as const

describe('tv head', () => {
  test('it has exactly one screen and finite transforms after an update', () => {
    const head = createTvHead(factory)
    head.update(pose)
    expect(head.items.filter((item) => item.kind === 'screen')).toHaveLength(1)
    for (const item of head.items) for (const value of item.model) expect(Number.isFinite(value)).toBe(true)
  })

  test('the pose moves the head parts', () => {
    const head = createTvHead(factory)
    head.update({ ...pose, rotation: [0, Math.PI / 2, 0] })
    const shell = head.items[0]
    expect(at(shell?.model ?? new Float32Array(16), 12)).toBeCloseTo(0.31, 5)
  })

  test('the screen mode follows the pose', () => {
    const head = createTvHead(factory)
    head.update({ ...pose, screen: 2 })
    expect(head.items.find((item) => item.kind === 'screen')?.mode).toBe(2)
  })

  test('twitching moves the antenna tips', () => {
    const calm = createTvHead(factory)
    const agitated = createTvHead(factory)
    calm.update({ ...pose, twitch: 0 })
    agitated.update({ ...pose, twitch: 1 })
    const tip = (head: ReturnType<typeof createTvHead>): number => at(head.items[head.items.length - 1]?.model ?? new Float32Array(16), 12)
    expect(Math.abs(tip(calm) - tip(agitated))).toBeGreaterThan(1e-4)
  })
})
