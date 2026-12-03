export interface OneEuroOptions {
  /** Smoothing at rest, in Hz. Lower is smoother. */
  readonly minCutoff: number
  /** How quickly smoothing relaxes as the value moves. Higher means less lag. */
  readonly beta: number
  readonly derivativeCutoff?: number
}

export interface OneEuro {
  filter(value: number, timeMs: number): number
  reset(): void
}

const alpha = (cutoff: number, dt: number): number => 1 / (1 + 1 / (2 * Math.PI * cutoff) / dt)

/** The One Euro filter: strong smoothing when still, little lag when moving fast. */
export function createOneEuro(options: OneEuroOptions): OneEuro {
  const derivativeCutoff = options.derivativeCutoff ?? 1
  let previous: number | undefined
  let smoothed = 0
  let derivative = 0
  let last = 0
  return {
    filter(value, timeMs) {
      if (previous === undefined) {
        previous = value
        smoothed = value
        last = timeMs
        return value
      }
      const dt = Math.max((timeMs - last) / 1000, 1e-3)
      last = timeMs
      const rate = (value - smoothed) / dt
      derivative += alpha(derivativeCutoff, dt) * (rate - derivative)
      const cutoff = options.minCutoff + options.beta * Math.abs(derivative)
      smoothed += alpha(cutoff, dt) * (value - smoothed)
      return smoothed
    },
    reset() {
      previous = undefined
    }
  }
}
