export const commonWgsl = /* wgsl */ `
struct FrameData {
  viewProjection: mat4x4f,
  cameraPosition: vec4f,
  lightDirection: vec4f,
  lightColor: vec4f,
  shadowColor: vec4f,
  rimColor: vec4f,
  outlineColor: vec4f,
  style: vec4f,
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

fn bayer4(cell: vec2f) -> f32 {
  var levels = array<f32, 16>(0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  let x = u32(cell.x) % 4u;
  let y = u32(cell.y) % 4u;
  return (levels[y * 4u + x] + 0.5) / 16.0;
}

fn ramp(x: f32, aa: f32, dither: f32, noise: f32) -> f32 {
  let zone = mix(aa, 0.22, dither);
  let soft = clamp(x / zone * 0.5 + 0.5, 0.0, 1.0);
  return mix(smoothstep(0.0, 1.0, soft), step(noise, soft), dither);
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
  let h = normalize(l + v);

  let ndl = dot(n, l);
  let aa = fwidth(ndl) * 3.0 + 0.008;
  let dither = frameData.style.x;
  let noise = bayer4(floor(fin.clip.xy / max(frameData.style.y, 1.0)));

  let toMid = ramp(ndl - frameData.shadowColor.w, aa, dither, noise);
  let toLight = ramp(ndl - frameData.style.z, aa, dither, noise);

  let lightTone = frameData.lightColor.rgb;
  let shadowTone = frameData.shadowColor.rgb;
  let midTone = mix(shadowTone, lightTone, 0.5);
  var tone = mix(shadowTone, midTone, toMid);
  tone = mix(tone, lightTone, toLight);
  var shaded = meshData.color.rgb * tone;

  let glint = pow(max(dot(n, h), 0.0), 64.0);
  let glintSoft = fwidth(glint) * 1.5 + 0.01;
  let glintBand = smoothstep(0.45 - glintSoft, 0.45 + glintSoft, glint) * toMid;
  shaded = shaded + lightTone * (glintBand * meshData.params.y * frameData.lightColor.w);

  let fresnel = 1.0 - clamp(dot(n, v), 0.0, 1.0);
  let rimSoft = fwidth(fresnel) * 1.5 + 0.004;
  let rimMask = smoothstep(frameData.rimColor.w - rimSoft, frameData.rimColor.w + rimSoft, fresnel) * (0.4 + 0.6 * toMid);
  shaded = mix(shaded, frameData.rimColor.rgb, rimMask * 0.55);

  shaded = mix(shaded, meshData.color.rgb, meshData.params.z);

  let alpha = meshData.color.a;
  return vec4f(clamp(shaded, vec3f(0.0), vec3f(1.0)) * alpha, alpha);
}
`

export const screenWgsl = /* wgsl */ `${commonWgsl}
struct ScreenIn {
  @location(0) position: vec3f,
  @location(3) uv: vec2f,
}

struct ScreenOut {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
}

var<private> bars: array<vec3f, 7> = array<vec3f, 7>(
  vec3f(0.78, 0.78, 0.74),
  vec3f(0.80, 0.78, 0.10),
  vec3f(0.10, 0.78, 0.78),
  vec3f(0.10, 0.76, 0.12),
  vec3f(0.78, 0.12, 0.78),
  vec3f(0.80, 0.10, 0.10),
  vec3f(0.12, 0.12, 0.80)
);

fn hash21(p: vec2f) -> f32 {
  var q = fract(p * vec2f(123.34, 456.21));
  q = q + dot(q, q + 45.32);
  return fract(q.x * q.y);
}

fn testCard(uv: vec2f) -> vec3f {
  let index = min(u32(uv.x * 7.0), 6u);
  if (uv.y < 0.72) {
    return bars[index];
  }
  if (uv.y < 0.8) {
    return bars[6u - index] * 0.35;
  }
  return vec3f(uv.x * 0.9);
}

@vertex
fn vs(vin: ScreenIn) -> ScreenOut {
  var vout: ScreenOut;
  vout.clip = frameData.viewProjection * (meshData.model * vec4f(vin.position, 1.0));
  vout.uv = vin.uv;
  return vout;
}

@fragment
fn fs(fin: ScreenOut) -> @location(0) vec4f {
  let t = frameData.cameraPosition.w;
  let uv = fin.uv;
  let centered = uv * 2.0 - 1.0;
  let mode = i32(meshData.params.w + 0.5);

  var color = vec3f(0.035, 0.085, 0.09) + vec3f(0.02, 0.12, 0.12) * (1.0 - dot(centered, centered) * 0.5);
  if (mode == 1) {
    color = testCard(uv);
    if (abs(uv.x - 0.5) < 0.25 && abs(uv.y - 0.5) < 0.07) {
      color = vec3f(0.02);
    }
  }
  if (mode == 2) {
    let grain = hash21(floor(uv * vec2f(360.0, 270.0)) + floor(t * 30.0));
    color = vec3f(grain) * 0.8;
  }

  let lines = 0.84 + 0.16 * sin(uv.y * 270.0 * 6.2831853);
  let phase = fract(uv.y * 0.7 - t * 0.09);
  let rollBand = smoothstep(0.0, 0.1, phase) - smoothstep(0.1, 0.2, phase);
  let vignette = 1.0 - 0.5 * pow(max(abs(centered.x), abs(centered.y)), 4.0);
  let flicker = 1.0 + 0.012 * sin(t * 90.0);
  let glare = 0.1 * smoothstep(0.55, 0.0, length(uv - vec2f(0.24, 0.2)));

  let lit = color * lines * vignette * flicker + vec3f(0.04, 0.12, 0.12) * rollBand + vec3f(0.8, 1.0, 1.0) * glare;
  return vec4f(clamp(lit, vec3f(0.0), vec3f(1.0)), 1.0);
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
  let darkened = meshData.color.rgb * 0.22;
  return vec4f(mix(frameData.outlineColor.rgb, darkened, frameData.style.w), 1.0);
}
`
