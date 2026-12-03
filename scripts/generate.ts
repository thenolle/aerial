import { copyFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateRoutes } from '@gambrel/compiler'

const root = join(import.meta.dir, '..')
const result = await generateRoutes({ root })

await copyFile(fileURLToPath(import.meta.resolve('@gambrel/components/styles.css')), join(root, 'public', 'components.css'))

console.log(`Generated ${result.table.routes.length} routes (${result.written.length} files updated)`)
