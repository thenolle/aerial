export function drawGraph(canvas: HTMLCanvasElement, samples: readonly number[], budget: number): void {
  const context = canvas.getContext('2d')
  if (context === null) return
  const { width, height } = canvas
  context.clearRect(0, 0, width, height)
  context.fillStyle = 'rgb(0 0 0 / 0.6)'
  context.fillRect(0, 0, width, height)
  const barWidth = width / Math.max(samples.length, 1)
  samples.forEach((ms, i) => {
    const barHeight = Math.min(ms / (budget * 2), 1) * height
    context.fillStyle = ms > budget * 1.5 ? '#ff5577' : '#3ef0f0'
    context.fillRect(i * barWidth, height - barHeight, Math.max(barWidth - 0.5, 1), barHeight)
  })
  context.fillStyle = 'rgb(255 255 255 / 0.35)'
  context.fillRect(0, height / 2, width, 1)
}
