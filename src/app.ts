import { staticFiles } from '@gambrel/bun'
import { createApp, json, type App, type Context } from '@gambrel/core'
import { createDocumentHandler } from '@gambrel/ssr'
import { components, hooks, routes } from '../.gambrel/manifest.server.ts'
import type { AerialConfig } from './config/schema.ts'
import { secure } from './server/headers.ts'
import { useConfig } from './server/runtime.ts'
import { stageDocument } from './server/stage.ts'
import { meta } from './shared/meta.ts'

export interface ApplicationOptions {
  readonly development: boolean
  readonly entry: string
  readonly clientDir: string
  readonly publicDir: string
  readonly config: () => AerialConfig
}

const html = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }

export function createApplication(options: ApplicationOptions): App {
  useConfig(options.config)
  const documents = createDocumentHandler<Context>({ routes, components, hooks, entry: options.entry, development: options.development })
  return createApp({ development: options.development })
    .use(async (_context, next) => secure(await next()))
    .use(staticFiles({ directory: options.clientDir, prefix: '/assets' }))
    .use(staticFiles({ directory: options.publicDir, prefix: '/static' }))
    .get('/api/health', () => json({ ok: true, name: meta.name, version: meta.version }))
    .get('/api/config', () => json(options.config()))
    .get('/stage', () => new Response(stageDocument(), { headers: html }))
    .notFound((context) => documents.handle(context.request, context))
}
