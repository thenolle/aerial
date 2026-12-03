import { at } from '../shared/at.ts'

export type Vec3 = readonly [number, number, number]
export type Vec4 = readonly [number, number, number, number]
export type Mat4 = Float32Array

const scratch = new Float32Array(16)

export function createMat4(): Mat4 {
  return new Float32Array(16)
}

export function identity(out: Mat4 = createMat4()): Mat4 {
  out.fill(0)
  out[0] = 1
  out[5] = 1
  out[10] = 1
  out[15] = 1
  return out
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

export function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v[0], v[1], v[2])
  return length === 0 ? [0, 0, 0] : [v[0] / length, v[1] / length, v[2] / length]
}

/** Column-major product `a * b`. `out` may alias either input. */
export function multiply(a: Mat4, b: Mat4, out: Mat4 = createMat4()): Mat4 {
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0
      for (let k = 0; k < 4; k += 1) sum += at(a, k * 4 + row) * at(b, column * 4 + k)
      scratch[column * 4 + row] = sum
    }
  }
  out.set(scratch)
  return out
}

/** Right-handed projection looking down -Z, with clip depth in 0..1 as WebGPU expects. */
export function perspective(fovY: number, aspect: number, near: number, far: number, out: Mat4 = createMat4()): Mat4 {
  const f = 1 / Math.tan(fovY / 2)
  out.fill(0)
  out[0] = f / aspect
  out[5] = f
  out[10] = far / (near - far)
  out[11] = -1
  out[14] = (far * near) / (near - far)
  return out
}

export function lookAt(eye: Vec3, target: Vec3, up: Vec3, out: Mat4 = createMat4()): Mat4 {
  const z = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]])
  const x = normalize(cross(up, z))
  const y = cross(z, x)
  out[0] = x[0]
  out[1] = y[0]
  out[2] = z[0]
  out[3] = 0
  out[4] = x[1]
  out[5] = y[1]
  out[6] = z[1]
  out[7] = 0
  out[8] = x[2]
  out[9] = y[2]
  out[10] = z[2]
  out[11] = 0
  out[12] = -dot(x, eye)
  out[13] = -dot(y, eye)
  out[14] = -dot(z, eye)
  out[15] = 1
  return out
}

/**
 * Writes `translate * yaw * pitch * roll * scale` into `out`.
 * `rotation` is [pitch about X, yaw about Y, roll about Z] in radians.
 */
export function compose(out: Mat4, position: Vec3, rotation: Vec3, scale: Vec3): Mat4 {
  const [pitch, yaw, roll] = rotation
  const cx = Math.cos(pitch)
  const sx = Math.sin(pitch)
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const cz = Math.cos(roll)
  const sz = Math.sin(roll)

  const r00 = cy * cz + sy * sx * sz
  const r01 = -cy * sz + sy * sx * cz
  const r02 = sy * cx
  const r10 = cx * sz
  const r11 = cx * cz
  const r12 = -sx
  const r20 = -sy * cz + cy * sx * sz
  const r21 = sy * sz + cy * sx * cz
  const r22 = cy * cx

  out[0] = r00 * scale[0]
  out[1] = r10 * scale[0]
  out[2] = r20 * scale[0]
  out[3] = 0
  out[4] = r01 * scale[1]
  out[5] = r11 * scale[1]
  out[6] = r21 * scale[1]
  out[7] = 0
  out[8] = r02 * scale[2]
  out[9] = r12 * scale[2]
  out[10] = r22 * scale[2]
  out[11] = 0
  out[12] = position[0]
  out[13] = position[1]
  out[14] = position[2]
  out[15] = 1
  return out
}

/**
 * Inverse transpose of the upper 3x3 of `model`, as three padded columns
 * (12 floats). It keeps normals perpendicular under non-uniform scale.
 */
export function normalMatrix(model: Mat4, out: Float32Array = new Float32Array(12)): Float32Array {
  const a: Vec3 = [at(model, 0), at(model, 1), at(model, 2)]
  const b: Vec3 = [at(model, 4), at(model, 5), at(model, 6)]
  const c: Vec3 = [at(model, 8), at(model, 9), at(model, 10)]
  const bc = cross(b, c)
  const ca = cross(c, a)
  const ab = cross(a, b)
  const det = dot(a, bc)
  if (Math.abs(det) < 1e-12) {
    out.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
    return out
  }
  const inverse = 1 / det
  out[0] = bc[0] * inverse
  out[1] = bc[1] * inverse
  out[2] = bc[2] * inverse
  out[3] = 0
  out[4] = ca[0] * inverse
  out[5] = ca[1] * inverse
  out[6] = ca[2] * inverse
  out[7] = 0
  out[8] = ab[0] * inverse
  out[9] = ab[1] * inverse
  out[10] = ab[2] * inverse
  out[11] = 0
  return out
}

export function transform(m: Mat4, v: Vec3): Vec4 {
  const [x, y, z] = v
  return [
    at(m, 0) * x + at(m, 4) * y + at(m, 8) * z + at(m, 12),
    at(m, 1) * x + at(m, 5) * y + at(m, 9) * z + at(m, 13),
    at(m, 2) * x + at(m, 6) * y + at(m, 10) * z + at(m, 14),
    at(m, 3) * x + at(m, 7) * y + at(m, 11) * z + at(m, 15)
  ]
}
