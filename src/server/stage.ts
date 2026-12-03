const styles = `
html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: transparent; }
body.preview { background: repeating-conic-gradient(#262626 0% 25%, #343434 0% 50%) 50% / 24px 24px; }
canvas#stage { display: block; width: 100%; height: 100%; }
pre { margin: 0; padding: 6px 8px; font: 12px/1.45 ui-monospace, Consolas, monospace; white-space: pre-wrap; }
#debug { position: fixed; left: 8px; top: 8px; display: none; }
#overlay { color: #3ef0f0; background: rgb(0 0 0 / 0.6); }
#graph { display: block; width: 240px; height: 48px; margin-top: 4px; }
#message { position: fixed; left: 8px; bottom: 8px; color: #ffd4dc; background: rgb(60 0 12 / 0.85); }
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
<div id="debug"><pre id="overlay"></pre><canvas id="graph" width="240" height="48"></canvas></div>
<pre id="message" hidden></pre>
<script type="module" src="/assets/stage.js"></script>
</body>
</html>
`
}
