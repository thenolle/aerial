import { join } from 'node:path'

export interface StageBuild {
  readonly root: string
  readonly outdir: string
  readonly mode: 'development' | 'production'
}

/** Bundles the stage page script into `<outdir>/stage.js`. */
export async function buildStage(options: StageBuild): Promise<readonly string[]> {
  const result = await Bun.build({
    entrypoints: [join(options.root, 'src', 'stage', 'main.ts')],
    outdir: options.outdir,
    naming: 'stage.js',
    target: 'browser',
    format: 'esm',
    minify: options.mode === 'production',
    sourcemap: options.mode === 'production' ? 'none' : 'inline'
  })
  if (!result.success) throw new AggregateError(result.logs, 'The stage bundle failed to build')
  return result.outputs.map((output) => output.path)
}
