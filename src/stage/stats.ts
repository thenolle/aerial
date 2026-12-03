import { at } from '../shared/at.ts'

export interface FrameStats {
  readonly fps: number
  readonly average: number
  readonly worst: number
}

export interface Stats {
  push(frameMs: number): void
  read(): FrameStats
}

export function createStats(size = 120): Stats {
  const samples = new Float64Array(size)
  let count = 0
  let cursor = 0
  return {
    push(frameMs) {
      samples[cursor] = frameMs
      cursor = (cursor + 1) % size
      if (count < size) count += 1
    },
    read() {
      if (count === 0) return { fps: 0, average: 0, worst: 0 }
      let sum = 0
      let worst = 0
      for (let i = 0; i < count; i += 1) {
        const value = at(samples, i)
        sum += value
        if (value > worst) worst = value
      }
      const average = sum / count
      return { fps: average > 0 ? 1000 / average : 0, average, worst }
    }
  }
}
