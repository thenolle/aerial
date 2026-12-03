import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import { createOneEuro, type OneEuro } from './filter.ts'
import { eulerFromMatrix, expressionFrom } from './pose.ts'
import { expressionKeys, type FaceFrame } from './types.ts'

export interface TrackerOptions {
  readonly video: HTMLVideoElement
  readonly onFrame: (frame: FaceFrame) => void
  readonly onStatus: (lines: readonly string[]) => void
}

export interface Tracker {
  stop(): void
}

// A worker timer keeps ticking in a hidden tab, where main-thread timers are throttled.
const timerSource = 'setInterval(() => postMessage(0), 8)'

export async function startTracker(options: TrackerOptions): Promise<Tracker> {
  const { video } = options
  options.onStatus(['opening the camera'])
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } },
    audio: false
  })
  video.srcObject = stream
  await video.play()

  options.onStatus(['loading the face model'])
  const vision = await FilesetResolver.forVisionTasks('/static/mediapipe/wasm')
  const landmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: '/static/models/face_landmarker.task', delegate: 'GPU' },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true
  })

  const angle = (): OneEuro => createOneEuro({ minCutoff: 1.2, beta: 8 })
  const filters: OneEuro[] = [angle(), angle(), angle()]
  const channels = new Map<string, OneEuro>(expressionKeys.map((key) => [key, createOneEuro({ minCutoff: 2, beta: 20 })]))

  const timer = new Worker(URL.createObjectURL(new Blob([timerSource], { type: 'text/javascript' })))
  let lastVideoTime = -1
  let frames = 0
  let windowStart = performance.now()

  timer.onmessage = () => {
    if (video.readyState < 2 || video.currentTime === lastVideoTime) return
    lastVideoTime = video.currentTime
    const start = performance.now()
    const result = landmarker.detectForVideo(video, start)
    const inference = performance.now() - start
    frames += 1
    if (start - windowStart >= 1000) {
      const rate = (frames * 1000) / (start - windowStart)
      frames = 0
      windowStart = start
      options.onStatus([`detection rate ${rate.toFixed(1)} per second`, `inference ${inference.toFixed(1)} ms`, `page ${document.visibilityState}`])
    }

    const matrix = result.facialTransformationMatrixes?.[0]
    const categories = result.faceBlendshapes?.[0]?.categories
    if (matrix === undefined || categories === undefined) {
      options.onFrame({ time: start, present: false, rotation: [0, 0, 0], expression: expressionFrom([]) })
      return
    }
    const [pitch, yaw, roll] = eulerFromMatrix(matrix.data)
    const raw = expressionFrom(categories)
    const smooth = (key: (typeof expressionKeys)[number]): number => channels.get(key)?.filter(raw[key], start) ?? raw[key]
    options.onFrame({
      time: start,
      present: true,
      rotation: [filters[0]?.filter(pitch, start) ?? pitch, filters[1]?.filter(yaw, start) ?? yaw, filters[2]?.filter(roll, start) ?? roll],
      expression: {
        blinkLeft: smooth('blinkLeft'),
        blinkRight: smooth('blinkRight'),
        jawOpen: smooth('jawOpen'),
        smile: smooth('smile'),
        browUp: smooth('browUp'),
        gazeX: smooth('gazeX'),
        gazeY: smooth('gazeY')
      }
    })
  }

  return {
    stop() {
      timer.terminate()
      landmarker.close()
      for (const track of stream.getTracks()) track.stop()
      video.srcObject = null
    }
  }
}
