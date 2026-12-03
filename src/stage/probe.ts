const label = (name: string, value: string): string => `${name.padEnd(16)}${value}`

/** Reports what this browser context can do. The camera is only opened on request. */
export async function probeEnvironment(probeCamera: boolean): Promise<readonly string[]> {
  const lines: string[] = []
  lines.push(label('secure context', window.isSecureContext ? 'yes' : 'no'))
  lines.push(label('webgpu', 'gpu' in navigator ? 'yes' : 'no'))
  lines.push(label('visibility', document.visibilityState))

  const devices = navigator.mediaDevices
  if (devices === undefined) {
    lines.push(label('camera api', 'unavailable'))
    return lines
  }
  lines.push(label('camera api', 'available'))

  try {
    const status = await navigator.permissions.query({ name: 'camera' as PermissionName })
    lines.push(label('camera access', status.state))
  } catch {
    lines.push(label('camera access', 'unknown'))
  }

  try {
    const inputs = (await devices.enumerateDevices()).filter((device) => device.kind === 'videoinput')
    lines.push(label('video inputs', String(inputs.length)))
  } catch {
    lines.push(label('video inputs', 'unknown'))
  }

  if (probeCamera) {
    try {
      const stream = await devices.getUserMedia({ video: true })
      const settings = stream.getVideoTracks()[0]?.getSettings()
      lines.push(label('camera stream', `ok ${settings?.width ?? '?'}x${settings?.height ?? '?'}`))
      for (const track of stream.getTracks()) track.stop()
    } catch (error) {
      lines.push(label('camera stream', error instanceof DOMException ? error.name : 'error'))
    }
  }
  return lines
}
