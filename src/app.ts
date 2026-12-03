import { staticFiles } from '@gambrel/bun'
import { createApp, json, type App, type Context } from '@gambrel/core'
import { createDocumentHandler } from '@gambrel/ssr'
import { components, hooks, routes } from '../.gambrel/manifest.server.ts'
import type { AerialConfig } from './config/schema.ts'
import { secure } from './server/headers.ts'
import { useConfig } from './server/runtime.ts'
import { stageDocument } from './server/stage.ts'
import { trackerDocument } from './server/tracker.ts'
import { meta } from './shared/meta.ts'
import { parseFrame } from './tracking/frame.ts'
import { createRelay } from './tracking/relay.ts'

export interface ApplicationOptions {
	readonly development: boolean
	readonly entry: string
	readonly clientDir: string
	readonly publicDir: string
	readonly config: () => AerialConfig
}

const html = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }

function sameOrigin(request: Request): boolean {
	const origin = request.headers.get('origin')
	return origin === null || new URL(origin).host === new URL(request.url).host
}

export function createApplication(options: ApplicationOptions): App {
	useConfig(options.config)
	const documents = createDocumentHandler<Context>({ routes, components, hooks, entry: options.entry, development: options.development })
	const relay = createRelay()
	return createApp({ development: options.development })
		.use(async (_context, next) => secure(await next()))
		.use(staticFiles({ directory: options.clientDir, prefix: '/assets' }))
		.use(staticFiles({ directory: options.publicDir, prefix: '/static' }))
		.get('/api/health', () => json({ ok: true, name: meta.name, version: meta.version }))
		.get('/api/config', () => json(options.config()))
		.post('/api/tracking', async (context) => {
			if (!sameOrigin(context.request)) return new Response(null, { status: 403 })
			let body: unknown
			try { body = await context.request.json() } catch { return new Response(null, { status: 400 }) }
			const frame = parseFrame(body)
			if (frame === undefined) return new Response(null, { status: 400 })
			relay.publish(frame)
			return new Response(null, { status: 204 })
		})
		.get('/api/tracking/stream', (context) => relay.stream(context.request.signal))
		.get('/stage', () => new Response(stageDocument(), { headers: html }))
		.get('/tracker', () => new Response(trackerDocument(), { headers: html }))
		.notFound((context) => documents.handle(context.request, context))
}
