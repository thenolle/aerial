// The app is local and private. Its own origin may use the camera and the
// microphone, and nothing is loaded from other origins.
const csp = [
  "default-src 'self'",
	"script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ')

const fixed: readonly (readonly [string, string])[] = [
  ['content-security-policy', csp],
  ['x-content-type-options', 'nosniff'],
  ['referrer-policy', 'no-referrer'],
  ['permissions-policy', 'camera=(self), microphone=(self), geolocation=()'],
  ['cross-origin-opener-policy', 'same-origin']
]

export function secure(response: Response): Response {
  const headers = new Headers(response.headers)
  for (const [name, value] of fixed) headers.set(name, value)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}
