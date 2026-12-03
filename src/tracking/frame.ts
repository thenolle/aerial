import { expressionKeys, type Expression, type FaceFrame } from './types.ts'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Validates a frame from the network and returns a clean copy, or undefined. */
export function parseFrame(value: unknown): FaceFrame | undefined {
  if (!isRecord(value)) return undefined
  const { time, present, rotation, expression } = value
  if (typeof time !== 'number' || !Number.isFinite(time) || typeof present !== 'boolean') return undefined
  if (!Array.isArray(rotation) || rotation.length !== 3 || !rotation.every((v) => typeof v === 'number' && Number.isFinite(v))) return undefined
  if (!isRecord(expression)) return undefined
  const clean: Record<string, number> = {}
  for (const key of expressionKeys) {
    const v = expression[key]
    if (typeof v !== 'number' || !Number.isFinite(v)) return undefined
    clean[key] = v
  }
  return { time, present, rotation: [rotation[0], rotation[1], rotation[2]], expression: clean as unknown as Expression }
}
