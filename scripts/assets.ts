import { cp } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Copies MediaPipe's WebAssembly files next to the app so nothing loads from a CDN. */
export async function copyMediapipe(root: string): Promise<void> {
  const entry = fileURLToPath(import.meta.resolve('@mediapipe/tasks-vision'))
  await cp(join(entry, '..', 'wasm'), join(root, 'public', 'mediapipe', 'wasm'), { recursive: true })
}
