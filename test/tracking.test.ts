import { describe, expect, test } from 'bun:test'
import { createApplication } from '../src/app.ts'
import { defaults } from '../src/config/schema.ts'
import { compose, createMat4 } from '../src/engine/math.ts'
import { createOneEuro } from '../src/tracking/filter.ts'
import { parseFrame } from '../src/tracking/frame.ts'
import { eulerFromMatrix, expressionFrom } from '../src/tracking/pose.ts'
import { createRelay } from '../src/tracking/relay.ts'
import { expressionKeys, type FaceFrame } from '../src/tracking/types.ts'

const expression = Object.fromEntries(expressionKeys.map((key) => [key, 0.25])) as unknown as FaceFrame['expression']
const frame: FaceFrame = { time: 10, present: true, rotation: [0.1, -0.2, 0.05], expression }

describe('pose', () => {
  test('euler angles round-trip through a matrix', () => {
    const angles = [0.3, -0.5, 0.2] as const
    const result = eulerFromMatrix(compose(createMat4(), [0, 0, 0], angles, [1, 1, 1]))
    for (let i = 0; i < 3; i += 1) expect(result[i]).toBeCloseTo(angles[i] ?? 0, 5)
  })

  test('blendshapes become an expression', () => {
    const result = expressionFrom([
      { categoryName: 'eyeBlinkLeft', score: 0.8 },
      { categoryName: 'mouthSmileLeft', score: 0.6 },
      { categoryName: 'mouthSmileRight', score: 0.2 },
      { categoryName: 'jawOpen', score: 0.5 }
    ])
    expect(result.blinkLeft).toBe(0.8)
    expect(result.smile).toBeCloseTo(0.4, 6)
    expect(result.jawOpen).toBe(0.5)
    expect(result.blinkRight).toBe(0)
  })
})

describe('one euro filter', () => {
  test('a constant input stays constant', () => {
    const filter = createOneEuro({ minCutoff: 1, beta: 5 })
    let value = 0
    for (let t = 0; t < 20; t += 1) value = filter.filter(0.7, t * 16)
    expect(value).toBeCloseTo(0.7, 6)
  })

  test('jitter is reduced while a real move is followed', () => {
    const filter = createOneEuro({ minCutoff: 1, beta: 5 })
    let spread = 0
    for (let t = 0; t < 60; t += 1) {
      const noisy = (t % 2 === 0 ? 1 : -1) * 0.05
      spread = Math.max(spread, Math.abs(filter.filter(noisy, t * 16)))
    }
    expect(spread).toBeLessThan(0.05)
    let value = 0
    for (let t = 60; t < 200; t += 1) value = filter.filter(1, t * 16)
    expect(value).toBeGreaterThan(0.95)
  })
})

describe('frames', () => {
  test('a valid frame is accepted and copied', () => {
    expect(parseFrame(JSON.parse(JSON.stringify(frame)))).toEqual(frame)
  })

  test('malformed frames are rejected', () => {
    expect(parseFrame(null)).toBeUndefined()
    expect(parseFrame({ ...frame, rotation: [0, 0] })).toBeUndefined()
    expect(parseFrame({ ...frame, time: Number.NaN })).toBeUndefined()
    expect(parseFrame({ ...frame, expression: { blinkLeft: 1 } })).toBeUndefined()
  })
})

describe('relay', () => {
  test('a published frame reaches a connected stream and becomes the latest', async () => {
    const relay = createRelay()
    const controller = new AbortController()
    const reader = relay.stream(controller.signal).body?.getReader()
    expect(new TextDecoder().decode((await reader?.read())?.value)).toContain(': connected')
    relay.publish(frame)
    expect(new TextDecoder().decode((await reader?.read())?.value)).toContain('"present":true')
    expect(relay.latest()).toEqual(frame)
    controller.abort()
  })
})

describe('tracking routes', () => {
  const app = createApplication({ development: false, entry: '/assets/client.js', clientDir: 'dist/client', publicDir: 'public', config: () => defaults })
  const post = (body: string, headers: Record<string, string> = {}): Promise<Response> =>
    app.fetch(new Request('http://127.0.0.1:4177/api/tracking', { method: 'POST', body, headers }))

  test('a valid frame is accepted', async () => {
    expect((await post(JSON.stringify(frame))).status).toBe(204)
  })

  test('an invalid frame is rejected', async () => {
    expect((await post('{"nope":1}')).status).toBe(400)
    expect((await post('not json')).status).toBe(400)
  })

  test('a frame from another origin is rejected', async () => {
    expect((await post(JSON.stringify(frame), { origin: 'http://evil.example' })).status).toBe(403)
  })

  test('the tracker page has a preview and its script', async () => {
    const response = await app.fetch(new Request('http://127.0.0.1:4177/tracker'))
    const text = await response.text()
    expect(response.status).toBe(200)
    expect(text).toContain('<video id="preview"')
    expect(text).toContain('src="/assets/tracker.js"')
  })
})
