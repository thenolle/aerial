import { join } from 'node:path'

const url = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
const target = join(import.meta.dir, '..', 'public', 'models', 'face_landmarker.task')

const response = await fetch(url)
if (!response.ok) throw new Error(`Could not download the face model (${response.status}) from ${url}`)
await Bun.write(target, response)

console.log(`Saved ${target} (${Bun.file(target).size} bytes)`)
