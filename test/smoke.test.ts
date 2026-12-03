import { describe, expect, test } from 'bun:test'
import { createApplication } from '../src/app.ts'
import { defaults } from '../src/config/schema.ts'
import { meta } from '../src/shared/meta.ts'

const app = createApplication({
  development: false,
  entry: '/assets/client.js',
  clientDir: 'dist/client',
  publicDir: 'public',
  config: () => defaults
})
const get = (path: string): Promise<Response> => app.fetch(new Request(`http://127.0.0.1:4177${path}`))

describe('foundation', () => {
  test('health route answers json', async () => {
    const response = await get('/api/health')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, name: meta.name, version: meta.version })
  })

  test('config route returns the active configuration', async () => {
    const response = await get('/api/config')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(defaults)
  })

  test('home page is server rendered with gambrel components', async () => {
    const response = await get('/')
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(html).toContain('<html lang="en"')
    expect(html).toContain('aerial')
    expect(html).toContain('gb-stat-card')
    expect(html).toContain('gb-card')
    expect(html).toContain('<svg')
    expect(html).toContain('1920 x 1080')
    expect(html).toContain('/static/components.css')
    expect(html).toContain('/stage?debug=1')
  })

  test('the stage page is a bare document', async () => {
    const response = await get('/stage')
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/html')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(html).toContain('<canvas id="stage">')
    expect(html).not.toContain('class="shell"')
  })

  test('security headers are present', async () => {
    const response = await get('/')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('content-security-policy')).toContain("object-src 'none'")
    expect(response.headers.get('permissions-policy')).toContain('camera=(self)')
  })

  test('stylesheets are served', async () => {
    for (const path of ['/static/aerial.css', '/static/components.css']) {
      const response = await get(path)
      expect(response.status).toBe(200)
      expect((await response.text()).length).toBeGreaterThan(0)
    }
  })

  test('path traversal and hidden files are not served', async () => {
    expect((await get('/static/%2e%2e/package.json')).status).toBe(404)
    expect((await get('/.env')).status).toBe(404)
  })

  test('unknown pages answer 404', async () => {
    expect((await get('/nope')).status).toBe(404)
  })

  test('package version matches the app version', async () => {
    const pkg = (await Bun.file('package.json').json()) as { version: string }
    expect(pkg.version).toBe(meta.version)
  })
})
