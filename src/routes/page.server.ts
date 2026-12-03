import type { Context } from '@gambrel/core'
import type { Loader, RouteParams } from '@gambrel/router'
import { activeConfig } from '../server/runtime.ts'
import { meta } from '../shared/meta.ts'

type PageData = {
  version: string
  profile: string
  resolution: string
  fps: string
  background: string
  address: string
  stageUrl: string
}

export const loader: Loader<RouteParams, PageData, Context> = () => {
  const config = activeConfig()
  const { width, height, fps, background } = config.output
  const address = `${config.server.host}:${config.server.port}`
  return {
    version: meta.version,
    profile: config.profile,
    resolution: `${width} x ${height}`,
    fps: String(fps),
    background: background.kind === 'transparent' ? 'transparent' : background.color,
    address,
    stageUrl: `http://${address}/stage`
  }
}
