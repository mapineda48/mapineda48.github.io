export const SEGMENTS = 5;
export const FIBRE_FLOATS = 8;

const common = /* wgsl */ `
struct Uniforms {
  size: vec2f, time: f32, dt: f32,
  cols: f32, rows: f32, spacing: f32, len: f32,
  ptr: vec2f, ptrPrev: vec2f,
  ptrDir: vec2f, ptrForce: f32, ptrRadius: f32,
  light: vec3f, reveal: f32,
  ring: vec2f, ringAge: f32, thickness: f32,
  grain: vec2f, pad: vec2f,
  front: array<vec4f, 3>,
  back: array<vec4f, 3>,
}
@group(0) @binding(0) var<uniform> u: Uniforms;
`;

/**
 * Each fibre is a damped spring. It is pulled towards the way it should lie
 * (the grain, or the pen stroke if it stands inside the mark), towards the way
 * it was last combed, and a little towards its neighbours.
 */
export const simulate = /* wgsl */ `
${common}
struct Fibre { d: vec2f, v: vec2f, comb: vec2f, hold: f32, pad: f32 }

@group(0) @binding(1) var<storage, read> seed: array<vec4f>;
@group(0) @binding(2) var<storage, read> prev: array<Fibre>;
@group(0) @binding(3) var<storage, read_write> next: array<Fibre>;

fn hash(p: vec2f) -> f32 {
  var q = fract(vec3f(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

fn noise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let s = f * f * (3.0 - 2.0 * f);
  let a = mix(hash(i), hash(i + vec2f(1.0, 0.0)), s.x);
  let b = mix(hash(i + vec2f(0.0, 1.0)), hash(i + vec2f(1.0, 1.0)), s.x);
  return mix(a, b, s.y) * 2.0 - 1.0;
}

fn turn(v: vec2f, a: f32) -> vec2f {
  let c = cos(a);
  let s = sin(a);
  return vec2f(v.x * c - v.y * s, v.x * s + v.y * c);
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let cols = u32(u.cols);
  let rows = u32(u.rows);
  let i = id.x;
  if (i >= cols * rows) { return; }

  let at = seed[i * 2u];
  let lie = seed[i * 2u + 1u];
  let p = at.xy;
  let calm = at.w;
  var f = prev[i];

  let gust = noise(p * 0.0042 + vec2f(u.time * 0.26, -u.time * 0.06));
  let ripple = noise(p * 0.015 + vec2f(u.time * 0.55, u.time * 0.12));
  let sway = (gust * 0.62 + ripple * 0.2) * (1.0 - 0.7 * calm);

  let written = lie.z * smoothstep(0.0, 0.2, u.reveal - lie.w);
  var goal = mix(turn(u.grain, sway) * (0.84 + 0.1 * gust), turn(lie.xy, sway * 0.3) * 0.9, written);

  // The pointer is a brush: distance to the segment it travelled this frame.
  let path = u.ptr - u.ptrPrev;
  let along = clamp(dot(p - u.ptrPrev, path) / max(dot(path, path), 0.001), 0.0, 1.0);
  let gap = length(p - u.ptrPrev - path * along) / u.ptrRadius;
  let press = exp(-gap * gap * 2.4) * u.ptrForce * (1.0 - calm);
  f.comb = mix(f.comb, u.ptrDir, press);
  f.hold = max(f.hold - u.dt / (3.0 + 3.5 * at.z), press);
  goal = mix(goal, f.comb * 0.94, smoothstep(0.0, 0.5, f.hold));

  let x = i % cols;
  let y = i / cols;
  let left = prev[select(i, i - 1u, x > 0u)].d;
  let right = prev[select(i, i + 1u, x < cols - 1u)].d;
  let above = prev[select(i, i - cols, y > 0u)].d;
  let below = prev[select(i, i + cols, y < rows - 1u)].d;
  let around = (left + right + above + below) * 0.25;

  var push = (goal - f.d) * 95.0 + (around - f.d) * 45.0 - f.v * 11.0;

  let away = p - u.ring;
  let far = max(length(away), 1.0);
  let front = (far - u.ringAge * 900.0) / 60.0;
  push += away / far * exp(-front * front) * 210.0 * exp(-u.ringAge * 2.2) * (1.0 - calm);

  f.v += push * u.dt;
  f.d += f.v * u.dt;
  let l = length(f.d);
  if (l > 0.97) { f.d *= 0.97 / l; }
  next[i] = f;
}
`;

/** Every fibre is a tapered, bent ribbon, lit along its length like hair. */
export const draw = /* wgsl */ `
${common}
struct Out { @builtin(position) pos: vec4f, @location(0) color: vec3f }

@vertex
fn vs(
  @builtin(vertex_index) vi: u32,
  @location(0) at: vec4f,
  @location(1) lie: vec4f,
  @location(2) d: vec2f,
) -> Out {
  let t = f32(vi >> 1u) / ${SEGMENTS}.0;
  let side = f32(vi & 1u) * 2.0 - 1.0;
  let calm = at.w;
  let len = u.len * (0.7 + 0.6 * at.z);
  let m = min(length(d), 0.97);
  let stand = 0.3 + 0.7 * sqrt(1.0 - m * m);

  let flat = d * len;
  let z = len * stand * t * (1.0 - 0.45 * m * t);
  let dz = len * stand * (1.0 - 0.9 * m * t);
  let run = vec2f(0.0, -0.34);
  let p = at.xy + flat * t * (0.5 + 0.5 * t) + run * z;
  let tangent = flat * (0.5 + t) + run * dz;
  let across = normalize(vec2f(-tangent.y, tangent.x) + vec2f(0.0001, 0.0));
  let half = u.thickness * 0.5 * (1.0 - 0.8 * t * t) * (1.0 + 0.7 * calm);
  let q = p + across * side * half;

  let T = normalize(vec3f(flat * (0.5 + t), dz));
  let H = normalize(normalize(u.light) + vec3f(0.0, 0.0, 1.0));
  let th = dot(T, H);
  let shine = pow(max(0.0, 1.0 - th * th), 14.0);

  // Two-faced cloth: with the grain you see the front, against it the back.
  let face = smoothstep(0.12, -0.28, dot(d, u.grain));
  let low = mix(u.front[0].rgb, u.back[0].rgb, face);
  let mid = mix(u.front[1].rgb, u.back[1].rgb, face);
  let top = mix(u.front[2].rgb, u.back[2].rgb, face);
  let vary = fract(at.z * 91.7);
  var c = mix(low, mid, smoothstep(0.0, 0.55, t));
  c = mix(c, top, clamp(shine * t * (0.35 + 1.0 * vary), 0.0, 1.0));
  c *= 0.93 + 0.12 * fract(at.z * 37.3);
  c = mix(c, u.front[1].rgb, calm * 0.86);

  var out: Out;
  out.pos = vec4f(q.x / u.size.x * 2.0 - 1.0, 1.0 - q.y / u.size.y * 2.0, clamp(0.95 - z / (u.len * 1.6) - at.z * 0.02, 0.0, 1.0), 1.0);
  out.color = c;
  return out;
}

@fragment
fn fs(@location(0) color: vec3f) -> @location(0) vec4f {
  return vec4f(color, 1.0);
}
`;
