import { cp } from 'node:fs/promises'
import { join } from 'node:path'
import { buildApp, loadConfig } from '@gambrel/compiler'
import { buildStage } from './stage.ts'

const root = join(import.meta.dir, '..')
const result = await buildApp({ root, config: await loadConfig(root), mode: 'production' })
const stage = await buildStage({ root, outdir: join(root, 'dist', 'client'), mode: 'production' })

await cp(join(root, 'public'), join(root, 'dist', 'public'), { recursive: true })

console.log(`Built ${result.table.routes.length} routes:`)
for (const file of result.outputs) console.log(`  ${file}`)
for (const file of stage) console.log(`  ${file}`)
console.log('  dist/public (copied)')
