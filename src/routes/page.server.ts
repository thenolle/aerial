import type { Context } from '@gambrel/core'
import type { Loader, RouteParams } from '@gambrel/router'
import { activeConfig } from '../server/runtime.ts'
import { meta } from '../shared/meta.ts'

type PageData = {
  version: string
  profile: string
  output: string
  background: string
}

export const loader: Loader<RouteParams, PageData, Context> = () => {
  const config = activeConfig()
  const { width, height, fps, background } = config.output
  return {
    version: meta.version,
    profile: config.profile,
    output: `${width} x ${height} at ${fps} fps`,
    background: background.kind === 'transparent' ? 'transparent' : background.color
  }
}