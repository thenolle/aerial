import { createMat4, lookAt, multiply, perspective } from './math.ts'
import { vertexStride, type MeshData } from './mesh.ts'
import { outlineWgsl, toonWgsl } from './shaders.ts'
import type { ClearColor, GpuMesh, Scene } from './types.ts'
import { frameBytes, frameFloats, objectBytes, packFrame, packObject } from './uniforms.ts'

const sampleCount = 4
const depthFormat: GPUTextureFormat = 'depth24plus'

export interface RendererOptions {
  readonly canvas: HTMLCanvasElement
  readonly width: number
  readonly height: number
  readonly clearColor: ClearColor
  readonly onLost: (reason: string) => void
}

export interface Renderer {
  readonly info: { readonly summary: string }
  readonly sampleCount: number
  readonly width: number
  readonly height: number
  resize(width: number, height: number): void
  setClearColor(color: ClearColor): void
  createMesh(data: MeshData): GpuMesh
  render(scene: Scene): void
  destroy(): void
}

async function compile(device: GPUDevice, code: string, label: string): Promise<GPUShaderModule> {
  const module = device.createShaderModule({ code, label })
  const info = await module.getCompilationInfo()
  const failure = info.messages.find((message) => message.type === 'error')
  if (failure !== undefined) throw new Error(`${label} shader, line ${failure.lineNum}: ${failure.message}`)
  return module
}

export async function createRenderer(options: RendererOptions): Promise<Renderer> {
  if (!('gpu' in navigator)) throw new Error('WebGPU is not available in this browser')
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
  if (adapter === null) throw new Error('No WebGPU adapter is available')
  const device = await adapter.requestDevice()
  const context = options.canvas.getContext('webgpu')
  if (context === null) throw new Error('The canvas cannot create a WebGPU context')
  const format = navigator.gpu.getPreferredCanvasFormat()
  context.configure({ device, format, alphaMode: 'premultiplied' })

  let destroyed = false
  void device.lost.then((info) => {
    if (!destroyed) options.onLost(info.message)
  })
  device.addEventListener('uncapturederror', (event) => {
    console.warn('[aerial] WebGPU error', (event as GPUUncapturedErrorEvent).error.message)
  })

  const details = adapter.info
  const summary =
    [details.vendor, details.architecture, details.device, details.description].filter((part) => part !== '').join(' ') ||
    'unknown adapter'

  const toonModule = await compile(device, toonWgsl, 'toon')
  const outlineModule = await compile(device, outlineWgsl, 'outline')

  const stages = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT
  const frameLayout = device.createBindGroupLayout({
    label: 'frame',
    entries: [{ binding: 0, visibility: stages, buffer: { type: 'uniform', minBindingSize: frameBytes } }]
  })
  const meshLayout = device.createBindGroupLayout({
    label: 'mesh',
    entries: [{ binding: 0, visibility: stages, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: objectBytes } }]
  })
  const layout = device.createPipelineLayout({ bindGroupLayouts: [frameLayout, meshLayout] })

  const buffers: GPUVertexBufferLayout[] = [
    {
      arrayStride: vertexStride,
      attributes: [
        { shaderLocation: 0, offset: 0, format: 'float32x3' },
        { shaderLocation: 1, offset: 12, format: 'float32x3' },
        { shaderLocation: 2, offset: 24, format: 'float32x3' }
      ]
    }
  ]
  const depthStencil: GPUDepthStencilState = { format: depthFormat, depthWriteEnabled: true, depthCompare: 'less' }

  const toonPipeline = await device.createRenderPipelineAsync({
    label: 'toon',
    layout,
    vertex: { module: toonModule, entryPoint: 'vs', buffers },
    fragment: { module: toonModule, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' },
    depthStencil,
    multisample: { count: sampleCount }
  })
  const outlinePipeline = await device.createRenderPipelineAsync({
    label: 'outline',
    layout,
    vertex: { module: outlineModule, entryPoint: 'vs', buffers },
    fragment: { module: outlineModule, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'front', frontFace: 'ccw' },
    depthStencil,
    multisample: { count: sampleCount }
  })

  const frameBuffer = device.createBuffer({ label: 'frame', size: frameBytes, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const frameGroup = device.createBindGroup({ layout: frameLayout, entries: [{ binding: 0, resource: { buffer: frameBuffer } }] })
  const frameData = new Float32Array(frameFloats)

  const alignment = device.limits.minUniformBufferOffsetAlignment
  const stride = Math.ceil(objectBytes / alignment) * alignment
  const floatsPerObject = stride / 4
  let capacity = 0
  let objectBuffer: GPUBuffer | undefined
  let objectGroup: GPUBindGroup | undefined
  let staging = new Float32Array(0)
  const offsets = new Uint32Array(1)

  function ensureObjects(count: number): void {
    if (count <= capacity && objectBuffer !== undefined) return
    objectBuffer?.destroy()
    capacity = Math.max(count, capacity * 2, 8)
    objectBuffer = device.createBuffer({ label: 'objects', size: stride * capacity, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    objectGroup = device.createBindGroup({
      layout: meshLayout,
      entries: [{ binding: 0, resource: { buffer: objectBuffer, size: objectBytes } }]
    })
    staging = new Float32Array(floatsPerObject * capacity)
  }

  let width = 0
  let height = 0
  let colorTexture: GPUTexture | undefined
  let depthTexture: GPUTexture | undefined
  let colorView: GPUTextureView | undefined
  let depthView: GPUTextureView | undefined

  function allocate(nextWidth: number, nextHeight: number): void {
    const limit = device.limits.maxTextureDimension2D
    if (nextWidth < 1 || nextHeight < 1 || nextWidth > limit || nextHeight > limit) {
      throw new RangeError(`The output size ${nextWidth}x${nextHeight} is outside this GPU's limit of ${limit}`)
    }
    colorTexture?.destroy()
    depthTexture?.destroy()
    width = nextWidth
    height = nextHeight
    options.canvas.width = width
    options.canvas.height = height
    colorTexture = device.createTexture({ size: [width, height], sampleCount, format, usage: GPUTextureUsage.RENDER_ATTACHMENT })
    depthTexture = device.createTexture({ size: [width, height], sampleCount, format: depthFormat, usage: GPUTextureUsage.RENDER_ATTACHMENT })
    colorView = colorTexture.createView()
    depthView = depthTexture.createView()
  }
  allocate(options.width, options.height)

  let clear = options.clearColor
  const projection = createMat4()
  const view = createMat4()
  const viewProjection = createMat4()
  const meshes: GpuMesh[] = []

  function createMesh(data: MeshData): GpuMesh {
    const vertexBuffer = device.createBuffer({ label: 'vertices', size: data.vertices.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST })
    const indexBuffer = device.createBuffer({ label: 'indices', size: data.indices.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST })
    device.queue.writeBuffer(vertexBuffer, 0, data.vertices)
    device.queue.writeBuffer(indexBuffer, 0, data.indices)
    const mesh: GpuMesh = { vertexBuffer, indexBuffer, indexCount: data.indices.length }
    meshes.push(mesh)
    return mesh
  }

  function render(scene: Scene): void {
    if (colorView === undefined || depthView === undefined) return
    const { camera, look, items } = scene
    ensureObjects(items.length)
    if (objectBuffer === undefined || objectGroup === undefined) return

    perspective(camera.fovY, width / height, camera.near, camera.far, projection)
    lookAt(camera.eye, camera.target, camera.up, view)
    multiply(projection, view, viewProjection)
    packFrame(frameData, {
      viewProjection,
      cameraPosition: camera.eye,
      time: scene.time,
      look,
      outlineThickness: (look.outlinePixels / height) * 2 * Math.tan(camera.fovY / 2)
    })
    device.queue.writeBuffer(frameBuffer, 0, frameData)

    let index = 0
    for (const item of items) {
      packObject(staging, index * floatsPerObject, item.model, item.color, item.outline)
      index += 1
    }
    if (index > 0) device.queue.writeBuffer(objectBuffer, 0, staging, 0, index * floatsPerObject)

    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: colorView,
          resolveTarget: context!.getCurrentTexture().createView(),
          clearValue: { r: clear[0] * clear[3], g: clear[1] * clear[3], b: clear[2] * clear[3], a: clear[3] },
          loadOp: 'clear',
          storeOp: 'discard'
        }
      ],
      depthStencilAttachment: { view: depthView, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' }
    })
    pass.setBindGroup(0, frameGroup)

    pass.setPipeline(toonPipeline)
    index = 0
    for (const item of items) {
      offsets[0] = index * stride
      pass.setBindGroup(1, objectGroup, offsets, 0, 1)
      pass.setVertexBuffer(0, item.mesh.vertexBuffer)
      pass.setIndexBuffer(item.mesh.indexBuffer, 'uint32')
      pass.drawIndexed(item.mesh.indexCount)
      index += 1
    }

    pass.setPipeline(outlinePipeline)
    index = 0
    for (const item of items) {
      if (item.outline > 0) {
        offsets[0] = index * stride
        pass.setBindGroup(1, objectGroup, offsets, 0, 1)
        pass.setVertexBuffer(0, item.mesh.vertexBuffer)
        pass.setIndexBuffer(item.mesh.indexBuffer, 'uint32')
        pass.drawIndexed(item.mesh.indexCount)
      }
      index += 1
    }

    pass.end()
    device.queue.submit([encoder.finish()])
  }

  return {
    info: { summary },
    sampleCount,
    get width() {
      return width
    },
    get height() {
      return height
    },
    resize(nextWidth, nextHeight) {
      if (nextWidth !== width || nextHeight !== height) allocate(nextWidth, nextHeight)
    },
    setClearColor(color) {
      clear = color
    },
    createMesh,
    render,
    destroy() {
      destroyed = true
      for (const mesh of meshes) {
        mesh.vertexBuffer.destroy()
        mesh.indexBuffer.destroy()
      }
      colorTexture?.destroy()
      depthTexture?.destroy()
      objectBuffer?.destroy()
      frameBuffer.destroy()
      context.unconfigure()
      device.destroy()
    }
  }
}
