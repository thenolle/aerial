import type { AerialConfig } from '../config/schema.ts'
import { defaultLook } from '../engine/look.ts'
import { createRenderer } from '../engine/renderer.ts'
import { clearColorOf } from './color.ts'
import { drawGraph } from './graph.ts'
import { probeEnvironment } from './probe.ts'
import { createStageScene } from './scene.ts'
import { createStats } from './stats.ts'
import { subscribeTracking } from './tracking.ts'

const params = new URLSearchParams(location.search)
const debug = params.get('debug') === '1'
const probeCamera = params.get('probe') === 'camera'

function param(name: string, fallback: number, min: number, max: number): number {
  const raw = params.get(name)
  if (raw === null) return fallback
  const value = Number(raw)
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id)
  if (found === null) throw new Error(`Missing element #${id}`)
  return found as T
}

function showMessage(text: string): void {
  const message = document.getElementById('message')
  if (message === null) return
  message.textContent = text
  message.hidden = false
}

async function fetchConfig(): Promise<AerialConfig> {
  const response = await fetch('/api/config', { cache: 'no-store' })
  if (!response.ok) throw new Error(`The configuration request failed with status ${response.status}`)
  return (await response.json()) as AerialConfig
}

async function boot(): Promise<void> {
  const canvas = element<HTMLCanvasElement>('stage')
  if (params.get('preview') === '1') document.body.classList.add('preview')

  let config = await fetchConfig()
  const renderer = await createRenderer({
    canvas,
    width: config.output.width,
    height: config.output.height,
    clearColor: clearColorOf(config.output.background),
    onLost: (reason) => {
      showMessage(`The GPU device was lost: ${reason}\nReloading.`)
      setTimeout(() => location.reload(), 1500)
    }
  })

  const feed = subscribeTracking()
  const scene = createStageScene(renderer, {
    look: { ...defaultLook, ditherStrength: param('dither', 0, 0, 1) },
    screen: Math.round(param('screen', 1, 0, 5)),
    twitch: param('twitch', 0.35, 0, 1),
    tracking: () => feed.latest()
  })
  const stats = createStats()
  const probe = debug ? await probeEnvironment(probeCamera) : []

  let interval = 1000 / config.output.fps
  let last = performance.now()

  function frame(now: number): void {
    requestAnimationFrame(frame)
    const elapsed = now - last
    if (elapsed < interval - 1) return
    last = now
    stats.push(elapsed)
    renderer.render(scene(now / 1000))
  }
  requestAnimationFrame(frame)

  let serialized = JSON.stringify(config)
  async function refresh(): Promise<void> {
    try {
      const next = await fetchConfig()
      const text = JSON.stringify(next)
      if (text === serialized) return
      serialized = text
      config = next
      renderer.resize(next.output.width, next.output.height)
      renderer.setClearColor(clearColorOf(next.output.background))
      interval = 1000 / next.output.fps
    } catch {
      // Keep rendering with the last configuration that worked.
    }
  }
  setInterval(() => void refresh(), 2000)

  if (debug) {
    element<HTMLDivElement>('debug').style.display = 'block'
    const overlay = element<HTMLPreElement>('overlay')
    const graph = element<HTMLCanvasElement>('graph')
    const draw = (): void => {
      const read = stats.read()
      const gpu = renderer.gpuMs === undefined ? 'not supported' : `${renderer.gpuMs.toFixed(2)} ms`
      const tracked = feed.latest()
      const degrees = (radians: number): string => ((radians * 180) / Math.PI).toFixed(0)
      overlay.textContent = [
        'aerial stage',
        `gpu             ${renderer.info.summary}`,
        `msaa            ${renderer.sampleCount}x`,
        `canvas          ${renderer.width}x${renderer.height}`,
        `background      ${config.output.background.kind}`,
        `target          ${config.output.fps} fps`,
        `frame rate      ${read.fps.toFixed(1)} fps`,
        `frame time      ${read.average.toFixed(2)} ms average, ${read.worst.toFixed(2)} ms worst`,
        `gpu time        ${gpu}`,
        `tracking        ${tracked === undefined ? 'none' : `pitch ${degrees(tracked.rotation[0])} yaw ${degrees(tracked.rotation[1])} roll ${degrees(tracked.rotation[2])}`}`,
        ...probe
      ].join('\n')
      drawGraph(graph, stats.recent(), interval)
    }
    draw()
    setInterval(draw, 250)
  }
}

boot().catch((error: unknown) => {
  console.error(error)
  showMessage(error instanceof Error ? error.message : String(error))
})
