const styles = `
html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: transparent; }
canvas { display: block; width: 100%; height: 100%; }
pre { position: fixed; left: 8px; margin: 0; padding: 6px 8px; font: 12px/1.45 ui-monospace, Consolas, monospace; white-space: pre-wrap; }
#overlay { top: 8px; display: none; color: #3ef0f0; background: rgb(0 0 0 / 0.6); }
#message { bottom: 8px; color: #ffd4dc; background: rgb(60 0 12 / 0.85); }
`

export function stageDocument(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>aerial stage</title>
<style>${styles}</style>
</head>
<body>
<canvas id="stage"></canvas>
<pre id="overlay"></pre>
<pre id="message" hidden></pre>
<script type="module" src="/assets/stage.js"></script>
</body>
</html>
`
}
