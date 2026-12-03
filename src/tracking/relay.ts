import type { FaceFrame } from './types.ts'

export interface Relay {
  publish(frame: FaceFrame): void
  latest(): FaceFrame | undefined
  stream(signal: AbortSignal): Response
}

export function createRelay(): Relay {
  let last: FaceFrame | undefined
  const subscribers = new Set<ReadableStreamDefaultController<Uint8Array>>()
  const encoder = new TextEncoder()
  const ping = encoder.encode(': ping\n\n')

  function send(chunk: Uint8Array): void {
    for (const controller of subscribers) {
      try {
        controller.enqueue(chunk)
      } catch {
        subscribers.delete(controller)
      }
    }
  }

  const timer = setInterval(() => send(ping), 4000)
  timer.unref()

  return {
    publish(frame) {
      last = frame
      send(encoder.encode(`data: ${JSON.stringify(frame)}\n\n`))
    },
    latest: () => last,
    stream(signal) {
      let own: ReadableStreamDefaultController<Uint8Array> | undefined
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          own = controller
          subscribers.add(controller)
          controller.enqueue(encoder.encode(': connected\n\n'))
          if (last !== undefined) controller.enqueue(encoder.encode(`data: ${JSON.stringify(last)}\n\n`))
        },
        cancel() {
          if (own !== undefined) subscribers.delete(own)
        }
      })
      signal.addEventListener('abort', () => {
        if (own === undefined) return
        subscribers.delete(own)
        try {
          own.close()
        } catch {
          // The stream was already closed.
        }
      })
      return new Response(body, {
        headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' }
      })
    }
  }
}
