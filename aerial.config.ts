import { defineConfig } from './src/config/define.ts'

export default defineConfig({
  profile: 'default',
  server: { host: '127.0.0.1', port: 4177 },
  output: {
    width: 1920,
    height: 1080,
    fps: 60,
    background: { kind: 'transparent' }
  }
})