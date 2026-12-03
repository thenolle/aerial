export const commonWgsl = /* wgsl */ `
struct FrameData {
  viewProjection: mat4x4f,
  cameraPosition: vec4f,
  lightDirection: vec4f,
  lightColor: vec4f,
  shadowColor: vec4f,
  rimColor: vec4f,
  outlineColor: vec4f,
}

struct MeshData {
  model: mat4x4f,
  normal0: vec4f,
  normal1: vec4f,
  normal2: vec4f,
  color: vec4f,
  params: vec4f,
}

@group(0) @binding(0) var<uniform> frameData: FrameData;
@group(1) @binding(0) var<uniform> meshData: MeshData;

fn normalTransform() -> mat3x3f {
  return mat3x3f(meshData.normal0.xyz, meshData.normal1.xyz, meshData.normal2.xyz);
}
`

export const toonWgsl = /* wgsl */ `${commonWgsl}
struct VertexIn {
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
}

struct FragmentIn {
  @builtin(position) clip: vec4f,
  @location(0) worldNormal: vec3f,
  @location(1) worldPosition: vec3f,
}

@vertex
fn vs(vin: VertexIn) -> FragmentIn {
  var vout: FragmentIn;
  let world = meshData.model * vec4f(vin.position, 1.0);
  vout.clip = frameData.viewProjection * world;
  vout.worldNormal = normalTransform() * vin.normal;
  vout.worldPosition = world.xyz;
  return vout;
}

@fragment
fn fs(fin: FragmentIn) -> @location(0) vec4f {
  let n = normalize(fin.worldNormal);
  let l = normalize(frameData.lightDirection.xyz);
  let v = normalize(frameData.cameraPosition.xyz - fin.worldPosition);

  let ndl = dot(n, l);
  let soft = fwidth(ndl) * 1.5 + 0.004;
  let lit = smoothstep(-soft, soft, ndl - frameData.shadowColor.w);
  let spot = smoothstep(-soft, soft, ndl - 0.62);

  var shaded = meshData.color.rgb * mix(frameData.shadowColor.rgb, frameData.lightColor.rgb, lit);
  shaded = shaded + frameData.lightColor.rgb * (spot * frameData.lightColor.w);

  let fresnel = 1.0 - clamp(dot(n, v), 0.0, 1.0);
  let rimSoft = fwidth(fresnel) * 1.5 + 0.004;
  let rimMask = smoothstep(frameData.rimColor.w - rimSoft, frameData.rimColor.w + rimSoft, fresnel) * lit;
  shaded = mix(shaded, frameData.rimColor.rgb, rimMask * 0.6);

  let alpha = meshData.color.a;
  return vec4f(clamp(shaded, vec3f(0.0), vec3f(1.0)) * alpha, alpha);
}
`

export const outlineWgsl = /* wgsl */ `${commonWgsl}
struct OutlineIn {
  @location(0) position: vec3f,
  @location(2) outlineNormal: vec3f,
}

@vertex
fn vs(vin: OutlineIn) -> @builtin(position) vec4f {
  let world = meshData.model * vec4f(vin.position, 1.0);
  let depth = (frameData.viewProjection * world).w;
  let direction = normalize(normalTransform() * vin.outlineNormal);
  let offset = direction * (frameData.outlineColor.w * meshData.params.x * depth);
  return frameData.viewProjection * vec4f(world.xyz + offset, 1.0);
}

@fragment
fn fs() -> @location(0) vec4f {
  return vec4f(frameData.outlineColor.rgb, 1.0);
}
`
