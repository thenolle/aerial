import { join } from 'node:path'

export interface StageBuild {
  readonly root: string
  readonly outdir: string
  readonly mode: 'development' | 'production'
}

const entries = [
  ['stage', join('src', 'stage', 'main.ts')],
  ['tracker', join('src', 'tracker', 'main.ts')]
] as const

/** Bundles the stage and tracker page scripts into `<outdir>/stage.js` and `<outdir>/tracker.js`. */
export async function buildStage(options: StageBuild): Promise<readonly string[]> {
  const outputs: string[] = []
  for (const [name, entry] of entries) {
    const result = await Bun.build({
      entrypoints: [join(options.root, entry)],
      outdir: options.outdir,
      naming: `${name}.js`,
      target: 'browser',
      format: 'esm',
      minify: options.mode === 'production',
      sourcemap: options.mode === 'production' ? 'none' : 'inline'
    })
    if (!result.success) throw new AggregateError(result.logs, `The ${name} bundle failed to build`)
    outputs.push(...result.outputs.map((output) => output.path))
  }
  return outputs
}
