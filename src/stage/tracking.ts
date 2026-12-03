import { parseFrame } from '../tracking/frame.ts'
import type { FaceFrame } from '../tracking/types.ts'

export interface TrackingFeed {
  /** The latest frame if a face is present and the frame is fresh. */
  latest(): FaceFrame | undefined
  close(): void
}

export function subscribeTracking(maxAgeMs = 500): TrackingFeed {
  let frame: FaceFrame | undefined
  let receivedAt = 0
  const source = new EventSource('/api/tracking/stream')
  source.onmessage = (event) => {
    try {
      const parsed = parseFrame(JSON.parse(String(event.data)))
      if (parsed === undefined) return
      frame = parsed
      receivedAt = performance.now()
    } catch {
      // Ignore a malformed message and keep the last frame.
    }
  }
  return {
    latest: () => (frame !== undefined && frame.present && performance.now() - receivedAt < maxAgeMs ? frame : undefined),
    close: () => source.close()
  }
}
