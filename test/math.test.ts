import { describe, expect, test } from 'bun:test'
import { at } from '../src/shared/at.ts'
import { compose, createMat4, dot, identity, lookAt, multiply, normalMatrix, perspective, transform } from '../src/engine/math.ts'

describe('matrices', () => {
  test('multiplying by the identity changes nothing', () => {
    const m = compose(createMat4(), [1, 2, 3], [0.3, 0.7, 0.1], [2, 1, 0.5])
    const product = multiply(m, identity())
    for (let i = 0; i < 16; i += 1) expect(at(product, i)).toBeCloseTo(at(m, i), 6)
  })

  test('compose applies scale then translation', () => {
    const m = compose(createMat4(), [1, 2, 3], [0, 0, 0], [2, 3, 4])
    expect(Array.from(transform(m, [1, 1, 1]))).toEqual([3, 5, 7, 1])
  })

  test('a quarter turn of yaw sends +X to -Z', () => {
    const m = compose(createMat4(), [0, 0, 0], [0, Math.PI / 2, 0], [1, 1, 1])
    const [x, y, z] = transform(m, [1, 0, 0])
    expect(x).toBeCloseTo(0, 6)
    expect(y).toBeCloseTo(0, 6)
    expect(z).toBeCloseTo(-1, 6)
  })

  test('translations add up when multiplied', () => {
    const a = compose(createMat4(), [1, 2, 3], [0, 0, 0], [1, 1, 1])
    const b = compose(createMat4(), [4, 5, 6], [0, 0, 0], [1, 1, 1])
    expect(Array.from(transform(multiply(a, b), [0, 0, 0]))).toEqual([5, 7, 9, 1])
  })

  test('perspective maps the near plane to depth 0 and the far plane to depth 1', () => {
    const p = perspective(0.8, 16 / 9, 0.1, 50)
    const near = transform(p, [0, 0, -0.1])
    const far = transform(p, [0, 0, -50])
    expect(near[2] / near[3]).toBeCloseTo(0, 5)
    expect(far[2] / far[3]).toBeCloseTo(1, 5)
  })

  test('lookAt moves the eye to the origin and the target onto -Z', () => {
    const view = lookAt([3, 2, 5], [0, 0, 0], [0, 1, 0])
    const eye = transform(view, [3, 2, 5])
    expect(Math.hypot(eye[0], eye[1], eye[2])).toBeCloseTo(0, 5)
    const target = transform(view, [0, 0, 0])
    const distance = Math.hypot(3, 2, 5)
    expect(target[0]).toBeCloseTo(0, 5)
    expect(target[1]).toBeCloseTo(0, 5)
    expect(target[2]).toBeCloseTo(-distance, 5)
  })

  test('the normal matrix keeps normals perpendicular under non-uniform scale', () => {
    const model = compose(createMat4(), [0, 0, 0], [0.3, 0.7, 0.1], [2, 1, 0.5])
    const origin = transform(model, [0, 0, 0])
    const tangentEnd = transform(model, [1, 0, 0])
    const tangent: [number, number, number] = [tangentEnd[0] - origin[0], tangentEnd[1] - origin[1], tangentEnd[2] - origin[2]]
    const normals = normalMatrix(model)
    const normal: [number, number, number] = [at(normals, 4), at(normals, 5), at(normals, 6)]
    expect(dot(tangent, normal)).toBeCloseTo(0, 5)
  })
})
