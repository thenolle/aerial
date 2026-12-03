import { staticFiles } from '@gambrel/bun'
import { createApp, json, type App, type Context } from '@gambrel/core'
import { createDocumentHandler } from '@gambrel/ssr'
import { components, hooks, routes } from '../.gambrel/manifest.server.ts'
import type { AerialConfig } from './config/schema.ts'
import { secure } from './server/headers.ts'
import { useConfig } from './server/runtime.ts'
import { meta } from './shared/meta.ts'

export interface ApplicationOptions {
  readonly development: boolean
  readonly entry: string
  readonly clientDir: string
  readonly publicDir: string
  readonly config: () => AerialConfig
}

export function createApplication(options: ApplicationOptions): App {
  useConfig(options.config)
  const documents = createDocumentHandler<Context>({ routes, components, hooks, entry: options.entry, development: options.development })
  return createApp({ development: options.development })
    .use(async (_context, next) => secure(await next()))
    .use(staticFiles({ directory: options.clientDir, prefix: '/assets' }))
    .use(staticFiles({ directory: options.publicDir, prefix: '/static' }))
    .get('/api/health', () => json({ ok: true, name: meta.name, version: meta.version }))
    .get('/api/config', () => json(options.config()))
    .notFound((context) => documents.handle(context.request, context))
}