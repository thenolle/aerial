const styles = `
html, body { margin: 0; min-height: 100%; background: #0b1414; color: #c9f7f5; font: 14px/1.5 ui-monospace, Consolas, monospace; }
main { display: grid; gap: 12px; padding: 16px; max-width: 680px; }
video { width: 100%; border-radius: 12px; background: #000; transform: scaleX(-1); }
pre { margin: 0; padding: 8px 10px; background: rgb(0 0 0 / 0.5); border-radius: 8px; white-space: pre-wrap; }
#message { color: #ffd4dc; }
`

export function trackerDocument(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>aerial tracker</title>
<style>${styles}</style>
</head>
<body>
<main>
<video id="preview" muted playsinline></video>
<pre id="status">starting</pre>
<pre id="message" hidden></pre>
</main>
<script type="module" src="/assets/tracker.js"></script>
</body>
</html>
`
}
