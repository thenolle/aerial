import { serve } from '@gambrel/bun'
import { createApplication } from './app.ts'
import { createConfigStore } from './config/store.ts'
import { loadEnv } from './server/env.ts'
import { meta } from './shared/meta.ts'

async function main(): Promise<void> {
  const env = loadEnv()
  const store = await createConfigStore(process.cwd(), { watch: true })
  const settings = store.current().server
  const app = createApplication({
    development: env.development,
    entry: '/assets/client.js',
    clientDir: env.clientDir,
    publicDir: env.publicDir,
    config: store.current
  })
  const server = serve(app, {
    port: env.port ?? settings.port,
    hostname: env.host ?? settings.host,
    development: env.development
  })

  console.log(`${meta.name} ${meta.version} listening on ${server.url.href}`)

  store.subscribe((next, previous) => {
    console.log(`[aerial] configuration reloaded (profile ${next.profile})`)
    if (next.server.host !== previous.server.host || next.server.port !== previous.server.port) {
      console.warn('[aerial] server host and port apply after a restart')
    }
  })

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
      store.close()
      void server.stop().then(() => process.exit(0))
    })
  }
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})