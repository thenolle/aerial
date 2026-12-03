const glyphRows: readonly (readonly string[])[] = [
  ['10001', '11001', '10101', '10101', '10011', '10001', '10001'],
  ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
]

function encodeGlyph(rows: readonly string[]): string {
  let low = 0
  let high = 0
  rows.forEach((row, r) => {
    for (let c = 0; c < 5; c += 1) {
      if (row[c] !== '1') continue
      const bit = r * 5 + c
      if (bit < 32) low |= 1 << bit
      else high |= 1 << (bit - 32)
    }
  })
  return `vec2u(${low >>> 0}u, ${high >>> 0}u)`
}

const glyphsWgsl = glyphRows.map(encodeGlyph).join(', ')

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
  @location(1) normal: vec3f,
  @location(3) uv: vec2f,
}

struct ScreenOut {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
  @location(1) worldNormal: vec3f,
  @location(2) worldPosition: vec3f,
}

var<private> bars: array<vec3f, 7> = array<vec3f, 7>(
  vec3f(0.80, 0.80, 0.77),
  vec3f(0.82, 0.80, 0.10),
  vec3f(0.10, 0.80, 0.80),
  vec3f(0.10, 0.78, 0.12),
  vec3f(0.80, 0.12, 0.80),
  vec3f(0.82, 0.10, 0.10),
  vec3f(0.12, 0.12, 0.82)
);

var<private> glyphs: array<vec2u, 8> = array<vec2u, 8>(${glyphsWgsl});
var<private> message: array<u32, 9> = array<u32, 9>(0u, 1u, 7u, 2u, 3u, 4u, 0u, 5u, 6u);

fn hash21(p: vec2f) -> f32 {
  var q = fract(p * vec2f(123.34, 456.21));
  q = q + dot(q, q + 45.32);
  return fract(q.x * q.y);
}

fn sdBox(p: vec2f, b: vec2f) -> f32 {
  let d = abs(p) - b;
  return length(max(d, vec2f(0.0))) + min(max(d.x, d.y), 0.0);
}

fn sdSegment(p: vec2f, a: vec2f, b: vec2f) -> f32 {
  let pa = p - a;
  let ba = b - a;
  let h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

fn glow(d: f32) -> f32 {
  return (1.0 - smoothstep(0.0, 0.008, d)) + exp(-max(d, 0.0) * 30.0) * 0.45;
}

fn tShape(p: vec2f) -> f32 {
  return min(sdBox(p - vec2f(0.0, -0.09), vec2f(0.1, 0.02)), sdBox(p, vec2f(0.02, 0.11)));
}

fn caret(p: vec2f) -> f32 {
  return min(sdSegment(p, vec2f(-0.1, 0.06), vec2f(0.0, -0.06)), sdSegment(p, vec2f(0.0, -0.06), vec2f(0.1, 0.06))) - 0.016;
}

fn eyes(p: vec2f) -> vec3f {
  let green = vec3f(0.25, 1.0, 0.45);
  let red = vec3f(1.0, 0.3, 0.28);
  return green * glow(tShape(p - vec2f(-0.27, 0.0))) + red * glow(tShape(p - vec2f(0.27, 0.0)));
}

fn smile(p: vec2f) -> vec3f {
  let green = vec3f(0.25, 1.0, 0.45);
  return green * (glow(caret(p - vec2f(-0.27, 0.0))) + glow(caret(p - vec2f(0.27, 0.0))));
}

fn signalText(uv: vec2f) -> f32 {
  let local = (uv - vec2f(0.25, 0.455)) / vec2f(0.5, 0.09);
  if (local.x < 0.0 || local.x >= 1.0 || local.y < 0.0 || local.y >= 1.0) {
    return 0.0;
  }
  let gx = local.x * 54.0;
  let col = u32(gx) % 6u;
  if (col > 4u) {
    return 0.0;
  }
  let glyph = glyphs[message[u32(gx / 6.0)]];
  let bit = u32(local.y * 7.0) * 5u + col;
  var word = glyph.x;
  var shift = bit;
  if (bit >= 32u) {
    word = glyph.y;
    shift = bit - 32u;
  }
  return f32((word >> shift) & 1u);
}

fn withLabel(color: vec3f, uv: vec2f) -> vec3f {
  var result = color;
  if (abs(uv.x - 0.5) < 0.29 && abs(uv.y - 0.5) < 0.075) {
    result = vec3f(0.02);
  }
  return mix(result, vec3f(0.95), signalText(uv));
}

fn testCard(uv: vec2f) -> vec3f {
  let index = min(u32(clamp(uv.x, 0.0, 0.999) * 7.0), 6u);
  var color = vec3f(0.02);
  if (uv.y < 0.7) {
    color = bars[index];
  } else if (uv.y < 0.78) {
    color = bars[6u - index] * 0.4;
  } else if (uv.x < 0.17) {
    color = vec3f(0.05, 0.05, 0.42);
  } else if (uv.x < 0.34) {
    color = vec3f(0.92);
  } else if (uv.x < 0.51) {
    color = vec3f(0.3, 0.05, 0.5);
  } else if (uv.x > 0.8) {
    color = vec3f(0.1);
  }
  return color;
}

fn content(uv: vec2f, t: f32, mode: i32) -> vec3f {
  let centered = uv * 2.0 - 1.0;
  let base = vec3f(0.02, 0.05, 0.045) + vec3f(0.01, 0.03, 0.03) * (1.0 - dot(centered, centered) * 0.5);
  let p = (uv - vec2f(0.5)) * vec2f(1.29, 1.0);
  var color = base;
  if (mode == 1) {
    color = testCard(uv);
  }
  if (mode == 2) {
    color = withLabel(vec3f(hash21(floor(uv * vec2f(360.0, 270.0)) + floor(t * 30.0)) * 0.75), uv);
  }
  if (mode == 3) {
    color = base + eyes(p);
  }
  if (mode == 4) {
    color = base + smile(p);
  }
  if (mode == 5) {
    let band = floor(uv.y * 24.0);
    let tick = floor(t * 8.0);
    let jitter = (hash21(vec2f(band, tick)) - 0.5) * 0.14 * step(0.72, hash21(vec2f(band + 7.0, tick)));
    let q = p + vec2f(jitter, 0.0);
    color = base + eyes(q);
    color.r = color.r + 0.4 * eyes(q + vec2f(0.012, 0.0)).r;
  }
  return color;
}

@vertex
fn vs(vin: ScreenIn) -> ScreenOut {
  var vout: ScreenOut;
  let world = meshData.model * vec4f(vin.position, 1.0);
  vout.clip = frameData.viewProjection * world;
  vout.uv = vin.uv;
  vout.worldNormal = normalTransform() * vin.normal;
  vout.worldPosition = world.xyz;
  return vout;
}

@fragment
fn fs(fin: ScreenOut) -> @location(0) vec4f {
  let t = frameData.cameraPosition.w;
  let mode = i32(meshData.params.w + 0.5);
  let centered = fin.uv * 2.0 - 1.0;
  let warped = (centered * (1.0 + 0.05 * dot(centered, centered))) * 0.5 + 0.5;
  let aberration = 0.0016 * (0.4 + dot(centered, centered));
  let color = vec3f(
    content(warped + vec2f(aberration, 0.0), t, mode).r,
    content(warped, t, mode).g,
    content(warped - vec2f(aberration, 0.0), t, mode).b
  );

  let luma = dot(color, vec3f(0.299, 0.587, 0.114));
  let triad = u32(fin.clip.x) % 3u;
  var mask = vec3f(0.86);
  if (triad == 0u) {
    mask.x = 1.14;
  } else if (triad == 1u) {
    mask.y = 1.14;
  } else {
    mask.z = 1.14;
  }
  let gap = mix(0.34, 0.06, clamp(luma * 1.6, 0.0, 1.0));
  let lines = 1.0 - gap * (0.5 - 0.5 * cos(warped.y * 270.0 * 6.2831853));
  let edge = max(abs(centered.x), abs(centered.y));
  let vignette = 1.0 - 0.5 * pow(edge, 4.0);
  let flicker = 1.0 + 0.012 * sin(t * 90.0);
  let phase = fract(warped.y * 0.7 - t * 0.09);
  let rollBand = smoothstep(0.0, 0.1, phase) - smoothstep(0.1, 0.2, phase);

  var lit = color * mask * lines * vignette * flicker;
  lit = lit + color * color * 0.3;
  lit = lit + vec3f(0.02, 0.07, 0.07) * rollBand;

  let n = normalize(fin.worldNormal);
  let v = normalize(frameData.cameraPosition.xyz - fin.worldPosition);
  let fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
  let glare = 0.12 * smoothstep(0.5, 0.0, length(fin.uv - vec2f(0.22, 0.18)));
  let streak = 0.06 * smoothstep(0.035, 0.0, abs(fin.uv.x + fin.uv.y * 0.6 - 0.5));
  lit = lit + vec3f(0.7, 0.95, 0.95) * (fresnel * 0.3 + glare + streak);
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
