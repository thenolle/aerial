import { startTracker } from '../tracking/tracker.ts'
import type { FaceFrame } from '../tracking/types.ts'

const video = document.getElementById('preview') as HTMLVideoElement
const status = document.getElementById('status') as HTMLPreElement
const message = document.getElementById('message') as HTMLPreElement

let lines: readonly string[] = ['starting']
let pose = 'no face'
let sent = 0
let sending = false

function draw(): void {
  status.textContent = [...lines, `pose ${pose}`, `frames sent ${sent}`].join('\n')
}

// Latest frame wins: a frame is skipped while the previous request is still in flight.
function send(frame: FaceFrame): void {
  if (sending) return
  sending = true
  void fetch('/api/tracking', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(frame) })
    .then(() => {
      sent += 1
    })
    .catch(() => undefined)
    .finally(() => {
      sending = false
    })
}

const degrees = (radians: number): string => ((radians * 180) / Math.PI).toFixed(0).padStart(4)

let lastDraw = 0
startTracker({
  video,
  onStatus: (next) => {
    lines = next
    draw()
  },
  onFrame: (frame) => {
    send(frame)
    const now = performance.now()
    if (now - lastDraw < 250) return
    lastDraw = now
    pose = frame.present ? `pitch ${degrees(frame.rotation[0])}  yaw ${degrees(frame.rotation[1])}  roll ${degrees(frame.rotation[2])}` : 'no face'
    draw()
  }
}).catch((error: unknown) => {
  message.hidden = false
  message.textContent = error instanceof Error ? error.message : String(error)
  console.error(error)
})
