import { describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildStage } from '../scripts/stage.ts'
import { stageDocument } from '../src/server/stage.ts'
import { clearColorOf } from '../src/stage/color.ts'
import { createStats } from '../src/stage/stats.ts'

describe('stage page', () => {
  test('the document has a canvas, a transparent body, a debug panel and the stage script', () => {
    const html = stageDocument()
    expect(html).toContain('<canvas id="stage">')
    expect(html).toContain('background: transparent')
    expect(html).toContain('id="graph"')
    expect(html).toContain('src="/assets/stage.js"')
  })

  test('the stage and tracker scripts bundle for the browser', async () => {
    const outdir = await mkdtemp(join(tmpdir(), 'aerial-stage-'))
    try {
      const outputs = await buildStage({ root: '.', outdir, mode: 'production' })
      expect(outputs.length).toBe(2)
      expect(Bun.file(join(outdir, 'stage.js')).size).toBeGreaterThan(0)
      expect(Bun.file(join(outdir, 'tracker.js')).size).toBeGreaterThan(0)
    } finally {
      await rm(outdir, { recursive: true, force: true })
    }
  })
})

describe('clear colors', () => {
  test('transparent clears to nothing', () => {
    expect(clearColorOf({ kind: 'transparent' })).toEqual([0, 0, 0, 0])
  })

  test('hex colors are parsed with and without alpha', () => {
    expect(clearColorOf({ kind: 'color', color: '#ff8000' })).toEqual([1, 128 / 255, 0, 1])
    expect(clearColorOf({ kind: 'color', color: '#00000080' })[3]).toBeCloseTo(128 / 255, 6)
  })
})

describe('frame statistics', () => {
  test('average, worst and rate follow the samples', () => {
    const stats = createStats(4)
    expect(stats.read()).toEqual({ fps: 0, average: 0, worst: 0 })
    stats.push(10)
    stats.push(20)
    const read = stats.read()
    expect(read.average).toBe(15)
    expect(read.worst).toBe(20)
    expect(read.fps).toBeCloseTo(1000 / 15, 6)
  })

  test('old samples fall out of the window and recent is oldest first', () => {
    const stats = createStats(2)
    for (const value of [100, 10, 20]) stats.push(value)
    expect(stats.read().worst).toBe(20)
    expect(stats.recent()).toEqual([10, 20])
  })
})
