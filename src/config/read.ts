import { pathToFileURL } from 'node:url'

const target = process.argv[2]
if (target === undefined) {
  console.error('usage: bun read.ts <path to aerial.config.ts>')
  process.exit(2)
}

const loaded: unknown = await import(pathToFileURL(target).href)
const exported = typeof loaded === 'object' && loaded !== null ? (loaded as { default?: unknown }).default : undefined

process.stdout.write(`\n${JSON.stringify(exported === undefined ? { found: false } : { found: true, value: exported })}\n`)
