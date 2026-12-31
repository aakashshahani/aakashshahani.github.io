import type { Look, Shape } from './load'
import { FOV, SWAY } from './fit'
import { felt } from './steady'

/**
 * Forty thousand small solid bars that take one shape after another. The graphics card moves them (transform feedback:
 * each bar is a weight on a spring, pulled to its place in the present shape), draws them as lit boxes with one shadow,
 * and nothing is left to do for the processor. Plain WebGL 2, no library.
 */
export const MOST = 40000
const STRIDE = 64 // bytes that the state of a bar takes: place, speed, half sizes, turn, colour

const QUAT = `
vec3 turned(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec4 times(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }`

const MOVE = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aVel; layout(location=2) in vec3 aHalf; layout(location=3) in vec4 aTurn; layout(location=4) in vec2 aSpare;
layout(location=5) in vec3 onePos; layout(location=6) in vec3 oneHalf; layout(location=7) in vec4 oneTurn; layout(location=8) in vec4 oneCol;
layout(location=9) in vec3 twoPos; layout(location=10) in vec3 twoHalf; layout(location=11) in vec4 twoTurn; layout(location=12) in vec4 twoCol;
uniform float part; uniform float dt, since, push, rate; uniform vec3 rayAt, rayTo, shove; uniform vec2 sweep; uniform vec4 wave; uniform float base;
out vec3 vPos; out vec4 vVel; out vec3 vHalf; out vec4 vTurn; out vec2 vSpare;
${QUAT}
float chance(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float pack(vec3 c) { c = floor(c * 255.0 + 0.5); return c.r * 65536.0 + c.g * 256.0 + c.b; }
vec3 unpack(float f) { return vec3(floor(f / 65536.0), floor(mod(f, 65536.0) / 256.0), mod(f, 256.0)) / 255.0; }
void main() {
  float id = float(gl_VertexID), r1 = chance(id), r2 = chance(id + 0.37), r3 = chance(id + 0.71);
  // between two shapes: each bar has its own moment on the way, from one side to the other, and goes in a bow if it has far to go
  float turnOf = (clamp(dot(onePos.xz, sweep) * 0.36 + 0.5, 0.0, 1.0) * 0.7 + r1 * 0.3) * 0.5, k = smoothstep(turnOf, turnOf + 0.5, part), far = min(distance(onePos, twoPos) * 2.5, 1.0), bow = sin(k * 3.14159) * far;
  vec3 tPos = mix(onePos, twoPos, k) + bow * vec3(r2 - 0.5, 0.12 + 0.5 * r3, r1 - 0.5) * 0.8, tHalf = mix(oneHalf, twoHalf, k);
  vec4 tTurn = normalize(mix(oneTurn * (dot(oneTurn, twoTurn) < 0.0 ? -1.0 : 1.0), twoTurn, k) + 1e-5), tCol = mix(oneCol, twoCol, k);
  // they let go from one side to the other, and settle in the same order
  float wait = (dot(tPos.xz, sweep) * 0.36 + 0.5) * 0.55 + r1 * 0.3, go = smoothstep(wait, wait + 0.65, since);
  vec3 to = tPos - aPos, v = aVel.xyz;
  float w = mix(1.6, 9.5 * rate, go * go);
  vec3 q = aPos * 1.7 + vec3(0.0, since * 0.6, r2);
  vec3 drift = vec3(sin(q.y * 1.9 + q.z), 0.55 + cos(q.x * 1.6 - q.z), sin(q.x * 1.3 + q.y * 1.1)) * 2.6 + (vec3(r1, r2, r3) - 0.5) * 3.4;
  vec3 a = to * w * w - v * 2.0 * w + drift * (1.0 - go) * (rate > 1.0 ? 0.8 * rate : 1.0) * step(0.0001, since) * smoothstep(0.0, 0.12, since);
  // the pointer: away from the line of sight through it
  vec3 off = aPos - rayAt; off -= rayTo * dot(off, rayTo);
  float d = length(off), near = exp(-d * d * 34.0) * push;
  a += (off / max(d, 0.02) * 26.0 + shove * 5.0 + vec3(0.0, 9.0 * r3, 0.0)) * near;
  // a wave runs out from where it was touched: up on a map, outward on a ball
  float ring = (distance(tPos, wave.xyz) - wave.w * 1.9) * 6.5; a += normalize(tPos - vec3(0.0, base, 0.0)) * exp(-ring * ring) * exp(-wave.w * 1.1) * step(0.0, wave.w) * (base > 0.0 ? 95.0 : 46.0);
  v += a * dt; vec3 p = aPos + v * dt;
  float ease = 1.0 - exp(-dt * mix(1.2, 7.0, go)), fast = min(length(v), 3.0);
  vec4 aim = tTurn; float lean = fast * 0.55 * (r2 - 0.3) + bow * 1.3 * (r3 - 0.5);
  aim = times(vec4(normalize(vec3(r1 - 0.5, r2 - 0.5, r3 - 0.5) + 1e-4) * sin(lean), cos(lean)), aim);
  vec4 turn = normalize(mix(aTurn * (dot(aTurn, aim) < 0.0 ? -1.0 : 1.0), aim, 1.0 - exp(-dt * 9.0)));
  vec3 c = mix(unpack(aSpare.x), tCol.rgb, ease); c += (vec3(chance(id + since), chance(id + since + 1.0), chance(id + since + 2.0)) - 0.5) / 255.0;
  vPos = p; vVel = vec4(v, tCol.a); vHalf = mix(aHalf, tHalf, ease); vTurn = turn; vSpare = vec2(pack(clamp(since > 4.0 ? tCol.rgb : c, 0.0, 1.0)), near);
}`

const BOX = `
layout(location=0) in vec3 aPos; layout(location=2) in vec3 aHalf; layout(location=3) in vec4 aTurn; layout(location=4) in vec2 aSpare;
${QUAT}
float whole = 1.0;
// three faces of a box can be seen at once: which ones, the eye decides
void corner(vec3 eye, bool sun, out vec3 local, out vec3 n, out vec2 uv, out int axis) {
  axis = gl_VertexID / 6; int k = gl_VertexID % 6;
  uv = vec2(k == 1 || k == 2 || k == 4 ? 1.0 : -1.0, k == 2 || k == 4 || k == 5 ? 1.0 : -1.0);
  if (k == 3) uv = vec2(-1.0, -1.0); if (k == 1) uv = vec2(1.0, -1.0);
  vec3 to = sun ? eye : eye - aPos; vec4 back = vec4(-aTurn.xyz, aTurn.w); to = turned(back, to);
  float s = to[axis] < 0.0 ? -1.0 : 1.0; n = vec3(0.0); n[axis] = s; local = n; local[(axis + 1) % 3] = uv.x; local[(axis + 2) % 3] = uv.y; local *= aHalf * whole;
}`

const DRAW_V = `#version 300 es
precision highp float; precision highp int;
uniform mat4 see, light; uniform vec3 eye; uniform vec4 room; uniform float strict, loose; out vec3 vN, vAt; out vec2 vUv, vWide; out vec4 vCol; out vec4 vSun; out float vNear;
${BOX}
void main() {
  // what comes out of the shape's own part of the window folds away, so that it never stands on the words
  vec4 m = see * vec4(aPos, 1.0); vec2 o = max(room.xy - m.xy / m.w, m.xy / m.w - room.zw); float r = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453); whole = 1.0 - strict * smoothstep(0.0, 0.1, max(o.x, o.y) + loose * r * 0.45); if (whole < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vNear = aSpare.y; vec3 local, n; vec2 uv; int axis; corner(eye, false, local, n, uv, axis);
  vec3 at = aPos + turned(aTurn, local); vN = turned(aTurn, n); vAt = at; vUv = uv; vWide = vec2(aHalf[(axis + 1) % 3], aHalf[(axis + 2) % 3]);
  // the foot of a tall bar stands in its neighbours' shade
  float tall = step(aHalf.x * 1.6, aHalf.y), up = (local.y + aHalf.y) / 0.16; float f = aSpare.x;
  vCol = vec4(vec3(floor(f / 65536.0), floor(mod(f, 65536.0) / 256.0), mod(f, 256.0)) / 255.0, mix(1.0, mix(0.5, 1.0, clamp(up, 0.0, 1.0)), tall));
  vSun = light * vec4(at + vN * 0.012, 1.0); gl_Position = see * vec4(at, 1.0);
}`
const SHADE = `
uniform highp sampler2DShadow dark; uniform float hasSun;
float lit(vec4 s, float wide, int many) {
  vec3 p = s.xyz / s.w * 0.5 + 0.5; if (hasSun < 0.5 || p.z > 1.0) return 1.0; float sum = 0.0, a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
  for (int i = 0; i < many; i++) { float r = sqrt((float(i) + 0.5) / float(many)) * wide; a += 2.39996; sum += texture(dark, vec3(p.xy + vec2(cos(a), sin(a)) * r, p.z - 0.0012)); }
  return sum / float(many);
}`
const DRAW_F = `#version 300 es
precision highp float; in vec3 vN, vAt; in vec2 vUv, vWide; in vec4 vCol; in vec4 vSun; in float vNear; uniform vec3 eye, sun, side, glow; uniform vec4 haze; out vec4 color;
${SHADE}
void main() {
  vec3 base = pow(vCol.rgb, vec3(2.2)), n = normalize(vN), v = normalize(eye - vAt);
  float key = max(dot(n, sun), 0.0) * lit(vSun, 0.0028, 5), fill = max(dot(n, side), 0.0), sky = 0.5 + 0.5 * n.y;
  vec3 c = base * (vec3(1.0, 0.95, 0.88) * key * 1.5 + vec3(0.78, 0.70, 0.68) * fill * 0.36 + mix(vec3(0.34, 0.19, 0.18), vec3(0.50, 0.43, 0.42), sky)) * vCol.a;
  // the edge of a bar catches the light, as long as there are dots enough to draw it
  vec2 e = (1.0 - abs(vUv)) * vWide, px = fwidth(vUv) * vWide; float edge = 1.0 - smoothstep(0.0, 1.0, min(e.x / max(px.x, 1e-5), e.y / max(px.y, 1e-5)) / 1.4);
  c += base * edge * smoothstep(5.0, 14.0, min(vWide.x / max(px.x, 1e-5), vWide.y / max(px.y, 1e-5)) * 2.0) * 0.35;
  c += pow(max(dot(n, normalize(sun + v)), 0.0), 40.0) * key * 0.16;
  c = mix(c, glow * (0.35 + 0.65 * key + 0.3 * sky), clamp(vNear, 0.0, 0.6)); // the pointer's light
  float far = clamp((length(eye - vAt) - haze.w) * 0.42, 0.0, 0.62); c = mix(c, haze.rgb, far * far);
  color = vec4(pow(min(c, 1.0), vec3(1.0 / 2.2)), 1.0);
}`
const SUN_V = `#version 300 es
precision highp float; precision highp int; uniform mat4 light; uniform vec3 sun;
${BOX}
void main() { vec3 local, n; vec2 uv; int axis; corner(sun, true, local, n, uv, axis); gl_Position = light * vec4(aPos + turned(aTurn, local), 1.0); }`
const SUN_F = `#version 300 es
precision mediump float; void main() {}`
const FLOOR_V = `#version 300 es
precision highp float; uniform mat4 see, light; out vec4 vSun; out vec2 vP;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vP = p; vec4 at = vec4(p.x * 3.4, 0.0, p.y * 3.4, 1.0); vSun = light * at; gl_Position = see * at; }`
const FLOOR_F = `#version 300 es
precision highp float; in vec4 vSun; in vec2 vP; uniform float depth; out vec4 color;
${SHADE}
void main() { float a = (1.0 - lit(vSun, 0.02, 18)) * smoothstep(1.0, 0.45, length(vP)) * depth; color = vec4(vec3(0.07, 0.0, 0.015) * a, a); }`

type M4 = Float32Array
const times = (a: M4, b: M4) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s } return o }
const unit = (v: number[]) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l) }
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
function lookAt(eye: number[], at: number[]) {
  const z = unit(eye.map((e, i) => e - at[i])), x = unit(cross([0, 1, 0], z)), y = cross(z, x)
  return { x, y, z, m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]) }
}

const had = new WeakMap<Shape, ArrayBuffer>()
/** A shape as the graphics card takes it. In the order of the bars' place from left to right, so that few have to cross the picture; the ones too many fold into others. */
export function laid(s: Shape) {
  let data = had.get(s)
  if (data) return data
  data = new ArrayBuffer(MOST * 32); had.set(s, data)
  const n = s.count, f = new Float32Array(data), b = new Int8Array(data), c = new Uint8Array(data)
  for (let i = 0; i < MOST; i++) {
    const j = i < n ? i : (i * 7919) % n, o = i * 8
    for (let k = 0; k < 3; k++) { f[o + k] = s.pos[j * 3 + k]; f[o + 3 + k] = i < n ? s.half[j * 3 + k] : 0 }
    for (let k = 0; k < 4; k++) b[i * 32 + 24 + k] = s.turn[j * 4 + k]
    for (let k = 0; k < 3; k++) c[i * 32 + 28 + k] = s.rgb[j * 3 + k]
    c[i * 32 + 31] = s.group[j]
  }
  return data
}

/** Where the picture is on the canvas, in its own px: the middle, and how wide the shape may be. */
export interface Place { x: number; y: number; size: number }

export class Engine {
  gl: WebGL2RenderingContext
  /** the bars it draws: fewer where the card is slow */
  count: number
  lost = false
  /** how fast they let go and settle, against the calm change of the opening */
  rate = 1
  onSlow?: () => void
  private canvas: HTMLCanvasElement
  private move; private draw; private shade; private floor
  private state: WebGLBuffer[]; private vMove: WebGLVertexArrayObject[]; private vDraw: WebGLVertexArrayObject[]; private feed: WebGLTransformFeedback[]
  private aim: WebGLBuffer; private map: WebGLTexture; private frame: WebGLFramebuffer
  private at = 0; private since = 99; private empty = true
  private look: Look = { yaw: 0, pitch: 0.4, r: 1.4, mid: 0.5, spin: 0 }
  private cam = { yaw: 0, pitch: 0.4, r: 1.4, mid: 0.5 }
  private hand = { yaw: 0, pitch: 0, vy: 0 }
  private spun = 0; private clock = 0
  place: Place = { x: 0, y: 0, size: 100 }; private from: Place | null = null; private eased = 1
  private lean = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0 }
  private wave = { at: [0, 0, 0], t: -1 }; private due: [number, number] | null = null
  private mouse = { x: -1, y: -1, dx: 0, dy: 0, push: 0 }
  private sharp = 1; private sun = true; private frames = 0
  private haze = [0.102, 0.0033, 0.0116]
  /** the color of the pointer's light, and how dark the shadow on the ground is */
  glow = [0.87, 0.08, 0.03]; depth = 0.62
  private sweep = [1, 0]

  constructor(canvas: HTMLCanvasElement, count = MOST) {
    this.canvas = canvas; this.count = count
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'default' })
    if (!gl) throw new Error('no WebGL 2')
    this.gl = gl
    this.move = this.program(MOVE, '#version 300 es\nprecision mediump float; out vec4 c; void main() { c = vec4(0.0); }', ['vPos', 'vVel', 'vHalf', 'vTurn', 'vSpare'])
    this.draw = this.program(DRAW_V, DRAW_F); this.shade = this.program(SUN_V, SUN_F); this.floor = this.program(FLOOR_V, FLOOR_F)
    this.aim = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.aim); gl.bufferData(gl.ARRAY_BUFFER, MOST * 32, gl.STATIC_DRAW)
    this.state = [0, 1].map(() => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, MOST * STRIDE, gl.DYNAMIC_COPY); return b })
    const own = (b: WebGLBuffer, each: number, which: [number, number, number][]) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [loc, size, off] of which) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE, off); gl.vertexAttribDivisor(loc, each) } }
    this.vMove = this.state.map((b) => {
      const v = gl.createVertexArray()!; gl.bindVertexArray(v); own(b, 0, [[0, 3, 0], [1, 4, 12], [2, 3, 28], [3, 4, 40], [4, 2, 56]])
      for (let i = 5; i < 13; i++) gl.enableVertexAttribArray(i)
      return v
    })
    this.aims(this.aim, this.aim)
    this.vDraw = this.state.map((b) => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); own(b, 1, [[0, 3, 0], [2, 3, 28], [3, 4, 40], [4, 2, 56]]); return v })
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.feed = this.state.map((b) => { const f = gl.createTransformFeedback()!; gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, f); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, b); return f })
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
    this.map = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.map); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SUN, SUN)
    for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    this.frame = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /** the one or two shapes that the bars are pulled to */
  private aims(one: WebGLBuffer, two: WebGLBuffer) {
    const gl = this.gl; if (this.pulled[0] === one && this.pulled[1] === two) return
    this.pulled = [one, two]
    for (const v of this.vMove) {
      gl.bindVertexArray(v)
      for (const [b, at] of [[one, 5], [two, 9]] as const) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(at + 1, 3, gl.FLOAT, false, 32, 12); gl.vertexAttribPointer(at + 2, 4, gl.BYTE, true, 32, 24); gl.vertexAttribPointer(at + 3, 4, gl.UNSIGNED_BYTE, true, 32, 28) }
    }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null)
  }
  private pulled: WebGLBuffer[] = []; private kept = new Map<Shape, WebGLBuffer>(); private part = 0
  /** Gives a shape to the graphics card, before it is needed. */
  keep(s: Shape) {
    const gl = this.gl; let b = this.kept.get(s)
    if (b) { this.kept.delete(s); this.kept.set(s, b); return b }
    if (this.kept.size > 8) for (const [old, buffer] of this.kept) if (!this.pulled.includes(buffer)) { gl.deleteBuffer(buffer); this.kept.delete(old); break }
    b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, laid(s), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, null); this.kept.set(s, b); return b
  }
  /** Part of the way (0 to 1) from one shape to another, seen as `look` says. For pages where the scroll moves the bars. */
  between(a: Shape, b: Shape, part: number, look: Look) {
    const one = this.keep(a), two = this.keep(b), new_ = this.pulled[0] !== one || this.pulled[1] !== two
    this.aims(one, two); if (this.spun) { this.cam.yaw += this.spun; this.spun = 0 }
    const d = look.yaw - this.cam.yaw; if (Math.abs(d) > Math.PI) this.cam.yaw += Math.round(d / (2 * Math.PI)) * 2 * Math.PI
    if (new_ || Math.abs(part - this.part) > 1e-4) this.calm = Math.min(this.calm, 7.1); this.part = part; this.look = look
  }

  program(vert: string, frag: string, back?: string[]) {
    const gl = this.gl, p = gl.createProgram()!
    for (const [kind, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader') }
    if (back) gl.transformFeedbackVaryings(p, back, gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
    const u: Record<string, WebGLUniformLocation | null> = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n) }
    return { p, u }
  }

  /** Sends the bars to a shape; at once when nothing is to move. `same`: it is the shape that is there, changed by its page's control. */
  show(s: Shape, still = false, same = false) {
    const gl = this.gl, data = laid(s), f = new Float32Array(data), b = new Int8Array(data), c = new Uint8Array(data)
    this.aims(this.aim, this.aim); this.part = 0; gl.bindBuffer(gl.ARRAY_BUFFER, this.aim); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f)
    if (still || this.empty) {
      const all = new Float32Array(MOST * 16)
      for (let i = 0; i < MOST; i++) {
        const o = i * 16, a = i * 8
        for (let k = 0; k < 3; k++) { all[o + k] = f[a + k]; all[o + 7 + k] = f[a + 3 + k] }
        for (let k = 0; k < 4; k++) all[o + 10 + k] = b[i * 32 + 24 + k] / 127
        all[o + 14] = c[i * 32 + 28] * 65536 + c[i * 32 + 29] * 256 + c[i * 32 + 30]
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.state[this.at]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, all)
      this.since = 99; this.empty = false; this.spun = 0
      Object.assign(this.cam, { yaw: s.look.yaw, pitch: s.look.pitch, r: s.look.r, mid: s.look.mid }); this.clock = 0
    } else if (same) this.since = Math.min(this.since, 2) // no letting go: each bar goes straight to its new height
    else {
      this.since = 0; const a = Math.random() * Math.PI * 2; this.sweep = [Math.cos(a), Math.sin(a)]
      // the short way round to where the next one is seen best
      const now = this.cam.yaw + this.spun; this.spun = 0; this.cam.yaw = s.look.yaw + ((((now - s.look.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    if (!same) this.look = s.look
    this.calm = 0
  }
  /** Goes round to another side, the short way, and stays there. */
  face(look: Look) {
    const now = this.cam.yaw + this.spun + this.hand.yaw; this.spun = this.hand.yaw = this.hand.vy = 0
    this.cam.yaw = look.yaw + ((((now - look.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI; this.look = look; this.calm = 0
  }
  /** A wave from a place on the shape. */
  ring(at: [number, number, number]) { this.calm = 0; this.wave = { at: [...at], t: 0 } }

  size(w: number, h: number, place: Place, glide = false) {
    // never more dots than a card without a memory of its own can fill sixty times a second
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(DOTS / (w * h)))) * this.sharp, W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr))
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H }
    if (glide && (place.x !== this.place.x || place.y !== this.place.y || place.size !== this.place.size)) { this.from = this.where(); this.eased = 0 } else if (!glide) this.from = null
    this.place = place; this.css = [w, h]
  }
  /** From where it is to a new place, in about a second. After this the place may go on changing. */
  glide(place: Place) { this.from = this.where(); this.eased = 0; this.place = place }
  /** the shape's own part of the picture, from -1 to 1 both ways, and how strictly it keeps to it */
  room = [-9, -9, 9, 9]; strict = 0
  /** while it flies the edge of that part is a ragged one */
  loose = 0
  /** Nothing moves any more: the last picture can stay. */
  get resting() {
    const c = this.cam, L = this.look, l = this.lean, far = Math.abs(L.yaw - c.yaw) + Math.abs(L.pitch - c.pitch) + Math.abs(L.r - c.r) + Math.abs(L.mid - c.mid) + Math.abs(l.toYaw - l.yaw) + Math.abs(l.toPitch - l.pitch)
    return !L.spin && this.calm > 9 && Math.abs(this.sway) < 0.002 && this.since > 4 && far < 0.002 && !this.from && this.wave.t < 0 && !this.due && this.mouse.push < 0.004 && Math.abs(this.hand.yaw) + Math.abs(this.hand.pitch) + Math.abs(this.hand.vy) < 0.004
  }
  private calm = 0; private sway = 0
  private css = [1, 1]
  private where(): Place { const k = this.eased ** 2 * (3 - 2 * this.eased), a = this.from, b = this.place; return a ? { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, size: a.size + (b.size - a.size) * k } : b }

  /** The pointer over the picture, in the canvas's px. */
  point(x: number, y: number) { const m = this.mouse; if (m.x >= 0) { m.dx += x - m.x; m.dy += y - m.y; m.push = Math.min(1, m.push + Math.hypot(x - m.x, y - m.y) / 60) } m.x = x; m.y = y; this.calm = Math.min(this.calm, 7) }
  leave() { this.mouse.x = -1; this.mouse.push = 0; this.follow(0, 0) }
  /** Looks a little round the shape, the way the pointer goes: both from -1 to 1. */
  follow(x: number, y: number) { this.lean.toYaw = -x * 0.75; this.lean.toPitch = y * 0.22 }
  /** A wave through the bars, from the place under this point of the canvas. */
  touch(x: number, y: number) { this.calm = 0; this.due = [x, y] }
  turn(dx: number, dy: number) { this.calm = 0; this.hand.yaw -= dx * 0.0075; this.hand.vy = -dx * 0.0075; this.hand.pitch = Math.max(-0.5, Math.min(0.9, this.hand.pitch + dy * 0.005)) }

  /** One step and one picture. `dt` in seconds. */
  tick(dt: number, held: boolean, still = false, around?: { shape: boolean; under: () => void; over: () => void }) {
    const gl = this.gl; if (gl.isContextLost()) { this.lost = true; return }
    this.pace(dt)
    dt = Math.min(dt, 1 / 24); this.clock += dt; this.calm += dt
    if (around) { gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); around.under(); if (around.shape) this.shape(dt, held, still, true); around.over() } else this.shape(dt, held, still, false)
  }
  private shape(dt: number, held: boolean, still: boolean, cleared: boolean) {
    const gl = this.gl
    const L = this.look, c = this.cam, k = still ? 1 : 1 - Math.exp(-dt * 3.2)
    if (this.from) { this.eased = still ? 1 : Math.min(1, this.eased + dt / 1.1); if (this.eased >= 1) this.from = null }
    c.yaw += (L.yaw - c.yaw) * k; c.pitch += (L.pitch - c.pitch) * k; c.r += (L.r - c.r) * k; c.mid += (L.mid - c.mid) * k
    if (!held) { this.hand.yaw += this.hand.vy; this.hand.vy *= Math.exp(-dt * 3); this.hand.pitch *= Math.exp(-dt * 0.6); if (!still) { if (L.spin) this.spun += L.spin * dt; else { this.hand.yaw *= Math.exp(-dt * 0.35) } } }
    const l = this.lean, q = still ? 1 : 1 - Math.exp(-dt * 4); l.yaw += (l.toYaw - l.yaw) * q; l.pitch += (l.toPitch - l.pitch) * q
    // it sways for a while after something has happened, and then comes to rest
    const swing = L.spin || still || this.calm > 7 ? 0 : Math.sin(this.clock * 0.32) * SWAY; this.sway += (swing - this.sway) * (still ? 1 : 1 - Math.exp(-dt * 1.3)); const sway = this.sway
    const yaw = c.yaw + this.spun + this.hand.yaw + sway + l.yaw, pitch = Math.max(0.02, Math.min(1.45, c.pitch + this.hand.pitch + l.pitch))

    // the eye far enough away that a ball of radius r fills the place
    const p = this.where(), [W, H] = this.css, dist = (c.r / Math.sin(FOV / 2)) * 1.0, at = [0, c.mid, 0]
    const eye = [at[0] + Math.sin(yaw) * Math.cos(pitch) * dist, at[1] + Math.sin(pitch) * dist, at[2] + Math.cos(yaw) * Math.cos(pitch) * dist], view = lookAt(eye, at)
    const f = 1 / Math.tan(FOV / 2), sx = (p.size / W) * f, sy = (p.size / H) * f, n = dist * 0.3, fr = dist * 2.4
    const see = times(new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, -((p.x / W) * 2 - 1), -(1 - (p.y / H) * 2), -(fr + n) / (fr - n), -1, 0, 0, (-2 * fr * n) / (fr - n), 0]), view.m)
    const right = view.x, flat = unit([view.z[0], 0, view.z[2]])
    const sun = unit([0, 1, 2].map((i) => -right[i] * 0.62 + [0, 1.0, 0][i] + flat[i] * 0.62)), side = unit([0, 1, 2].map((i) => right[i] * 0.9 + flat[i] * 0.5))
    const away = lookAt(sun.map((s, i) => s * 5 + [0, 0.45, 0][i]), [0, 0.45, 0]), R = 1.95
    const light = times(new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / 9, 0, 0, 0, -1.1, 1]), away.m)

    if (!still) {
      const m = this.mouse, steps = dt > 1 / 45 ? 2 : 1
      // the line of sight through the pointer
      const sight = (x: number, y: number) => { const nx = ((x - p.x) / (p.size / 2)) / f, ny = -((y - p.y) / (p.size / 2)) / f; return unit([0, 1, 2].map((i) => right[i] * nx + view.y[i] * ny - view.z[i])) }
      const to = sight(m.x, m.y), w = this.wave
      if (this.due) {
        // on a map where the line meets the ground, on a ball where it comes nearest to the middle
        const s = sight(...this.due), ball = L.mid > 0.6, far = ball || s[1] > -0.05 ? dot(at.map((a, i) => a - eye[i]), s) - (ball ? 0.8 : 0) : -eye[1] / s[1]
        w.at = eye.map((e, i) => Math.max(-1.6, Math.min(1.9, e + s[i] * far))); w.t = 0; this.due = null
      } else if (w.t >= 0) { w.t += dt; if (w.t > 2.4) w.t = -1 }
      const shove = [0, 1, 2].map((i) => (right[i] * m.dx - view.y[i] * m.dy) * 0.06)
      gl.useProgram(this.move.p); gl.enable(gl.RASTERIZER_DISCARD)
      gl.uniform1f(this.move.u.part, this.part); gl.uniform1f(this.move.u.rate, Math.sqrt(this.rate)); gl.uniform1f(this.move.u.push, m.x < 0 || held ? 0 : m.push); gl.uniform3fv(this.move.u.rayAt, eye); gl.uniform3fv(this.move.u.rayTo, to); gl.uniform3fv(this.move.u.shove, shove.map((s) => Math.max(-3, Math.min(3, s)))); gl.uniform2fv(this.move.u.sweep, this.sweep); gl.uniform4f(this.move.u.wave, w.at[0], w.at[1], w.at[2], w.t); gl.uniform1f(this.move.u.base, L.mid > 0.6 ? L.mid : -2.5)
      for (let i = 0; i < steps; i++) {
        this.since += (dt / steps) * this.rate; gl.uniform1f(this.move.u.dt, dt / steps); gl.uniform1f(this.move.u.since, this.since)
        gl.bindVertexArray(this.vMove[this.at]); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.feed[1 - this.at])
        gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, this.count); gl.endTransformFeedback(); this.at = 1 - this.at
      }
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD)
      m.dx *= 0.6; m.dy *= 0.6; m.push *= Math.exp(-dt * 5)
    }

    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(this.vDraw[this.at])
    if (this.sun) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.viewport(0, 0, SUN, SUN); gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.useProgram(this.shade.p); gl.uniformMatrix4fv(this.shade.u.light, false, light); gl.uniform3fv(this.shade.u.sun, sun); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, this.count)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); if (!cleared) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT) }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.map)
    const d = this.draw; gl.useProgram(d.p); gl.uniformMatrix4fv(d.u.see, false, see); gl.uniformMatrix4fv(d.u.light, false, light); gl.uniform3fv(d.u.eye, eye); gl.uniform4fv(d.u.room, this.room); gl.uniform1f(d.u.strict, this.strict); gl.uniform1f(d.u.loose, this.loose); gl.uniform3fv(d.u.sun, sun); gl.uniform3fv(d.u.side, side)
    gl.uniform4f(d.u.haze, this.haze[0], this.haze[1], this.haze[2], dist); gl.uniform1i(d.u.dark, 0); gl.uniform1f(d.u.hasSun, this.sun ? 1 : 0); gl.uniform3fv(d.u.glow, this.glow); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, this.count)
    if (this.sun) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(this.floor.p); gl.bindVertexArray(null)
      gl.uniformMatrix4fv(this.floor.u.see, false, see); gl.uniformMatrix4fv(this.floor.u.light, false, light); gl.uniform1i(this.floor.u.dark, 0); gl.uniform1f(this.floor.u.hasSun, 1); gl.uniform1f(this.floor.u.depth, this.depth); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true)
    }
    gl.bindVertexArray(null)
  }

  /** The colour that what is far away fades to: the ground of the picture. */
  ground(hex: string) { this.haze = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) }

  /** Pictures that come late for a while: first fewer dots, then no shadow. A rare late one does not count, see felt(). */
  private pace(dt: number) {
    // four in a row at less than eight a second, for two and a half seconds: no graphics to speak of
    if (dt > 0.12) { this.crawl++; this.dragged += dt } else this.crawl = this.dragged = 0
    if (this.crawl > 3 && this.dragged > 2.5) { this.crawl = this.dragged = 0; this.onHopeless?.(); return }
    if (++this.frames < 12 || dt > 0.25) return
    this.gaps.push(dt * 1000); if (this.gaps.length < 45) return
    const slow = felt(this.gaps); this.gaps = []
    if (slow <= 25) return
    this.frames = 0
    if (this.sharp > 0.9) this.sharp = 0.8; else if (this.sun) this.sun = false; else if (this.sharp > 0.7) this.sharp = 0.6; else { if (slow > 50) this.onHopeless?.(); return }
    this.size(this.css[0], this.css[1], this.place)
    this.onSlow?.()
  }
  private gaps: number[] = []; private low = 0; private crawl = 0; private dragged = 0
  /** Even the least it can draw comes too slowly. */
  onHopeless?: () => void
  /** A picture that stands still can be as sharp as the screen, however slow the card is. Says whether that is a change. */
  crisp(on: boolean) {
    if (on ? this.sharp > 0.9 : !this.low) return false
    if (on) { this.low = this.sharp; this.sharp = 1 } else { this.sharp = this.low; this.low = 0 }
    this.size(this.css[0], this.css[1], this.place); return true
  }
  /** It was not drawing for a while: what is counted for pace() starts again. */
  pause() { this.gaps = []; this.frames = 0; this.crawl = this.dragged = 0 }
  get quality() { return { sharp: this.sharp, sun: this.sun, count: this.count, since: this.since } }

  end() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
const SUN = 1536, DOTS = 2.6e6
