import type { Ink } from './type'

/**
 * The second set of bars: those the words are made of. They live in the px of the window, with a little depth towards
 * the reader, so that they land exactly on the letters. The title keeps its bars, those of the other words fold away
 * once the page's own text is there. Behind everything stands a faint field of the same bars, which the pointer lights.
 */
const MOST = 14000, TITLE = 4000, STRIDE = 40, AIM = 24

const MOVE = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aVel; layout(location=2) in vec3 aHalf; layout(location=3) in float aInk;
layout(location=4) in vec2 tPos; layout(location=5) in vec2 tHalf; layout(location=6) in vec2 tInk;
uniform float dt, since, push, wave; uniform vec2 click, hand, shove;
out vec3 vPos, vVel, vHalf; out float vInk;
float chance(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float pack(vec3 c) { c = floor(c * 255.0 + 0.5); return c.r * 65536.0 + c.g * 256.0 + c.b; }
vec3 unpack(float f) { return vec3(floor(f / 65536.0), floor(mod(f, 65536.0) / 256.0), mod(f, 256.0)) / 255.0; }
void main() {
  float id = float(gl_VertexID), r1 = chance(id), r2 = chance(id + 0.37), r3 = chance(id + 0.71);
  // they let go where the page was clicked first, rise, go round that place and land upright
  vec2 d = tPos - click; float wait = min(length(d) / 12000.0, 0.06) + r1 * 0.04, go = smoothstep(wait, wait + 0.17, since), way = go * (1.0 - go) * 4.0;
  float w = mix(1.5, 24.0, go * go);
  vec3 to = vec3(tPos, 0.0) - aPos, a = to * w * w - aVel * 2.0 * w;
  a += vec3(vec2(-d.y, d.x) / (length(d) + 90.0) * 13000.0 + (vec2(r2, r3) - 0.5) * 7600.0, 9500.0 * (0.3 + r2)) * way * step(since, 1.0);
  vec2 off = aPos.xy - hand; float e = length(off), near = exp(-e * e / 3400.0) * push;
  a.xy += (off / max(e, 6.0) * 6600.0 + shove * 660.0) * near; a.z += near * (9700.0 + 13200.0 * r3);
  // a wave through the title when it is first there
  float ring = (tPos.x - wave * 1900.0 + tPos.y * 0.25) / 90.0; a.z += exp(-ring * ring) * step(0.0, wave) * 44000.0 * (0.4 + r3);
  vec3 v = aVel + a * dt; float ease = 1.0 - exp(-dt * mix(9.0, 16.0, go));
  vPos = aPos + v * dt; vVel = v;
  vHalf = vec3(mix(aHalf.xy, tHalf * mix(1.0 - smoothstep(0.25, 0.37, since), 1.0, tInk.y), ease), mix(aHalf.z, near, 1.0 - exp(-dt * 9.0)));
  vInk = pack(clamp(since > 1.5 ? unpack(tInk.x) : mix(unpack(aInk), unpack(tInk.x), 1.0 - exp(-dt * 8.0)) + (vec3(r1, r2, r3) - 0.5) / 255.0, 0.0, 1.0));
}`
const DRAW_V = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aVel; layout(location=2) in vec3 aHalf; layout(location=3) in float aInk;
uniform vec2 view; uniform float down; uniform vec3 glow; out vec3 vCol;
void main() {
  float s = min(aHalf.x, aHalf.y), l = max(aHalf.x, aHalf.y), fast = length(aVel.xy), lean = smoothstep(70.0, 700.0, fast);
  vec2 base = aHalf.x > aHalf.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0), way = fast > 1.0 ? aVel.xy / fast : base; if (dot(way, base) < 0.0) way = -way;
  vec3 u = normalize(vec3(mix(base, way, lean), clamp(aVel.z / 1400.0, -0.5, 0.5) * lean)), r = normalize(cross(u, vec3(0.0, 0.0, 1.0))), f = cross(r, u); if (f.z < 0.0) f = -f;
  if (l < 0.06) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 wide = vec3(mix(s, max(s, 0.9), lean), mix(l, max(l, 5.0), lean), max(s, 1.0) * 1.1);
  int axis = gl_VertexID / 6, k = gl_VertexID % 6; vec2 uv = vec2(k == 1 || k == 2 || k == 4 ? 1.0 : -1.0, k == 2 || k == 4 || k == 5 ? 1.0 : -1.0); if (k == 3) uv = vec2(-1.0);
  if (k == 1) uv = vec2(1.0, -1.0);
  vec3 at = aPos - vec3(0.0, down, 0.0), eye = vec3(view * 0.5, 1100.0) - at, n = axis == 0 ? f : axis == 1 ? r : u;
  float side = dot(n, eye) < 0.0 ? -1.0 : 1.0; n *= side;
  vec3 p = axis == 0 ? f * wide.z * side + r * wide.x * uv.x + u * wide.y * uv.y : axis == 1 ? r * wide.x * side + u * wide.y * uv.x + f * wide.z * uv.y : u * wide.y * side + r * wide.x * uv.x + f * wide.z * uv.y;
  // the face towards the reader has exactly the color of the text when the bar lies still
  p.z -= wide.z; at += p; float near = 1100.0 / max(1100.0 - at.z, 200.0); vec2 xy = view * 0.5 + (at.xy - view * 0.5) * near;
  vec3 c = vec3(floor(aInk / 65536.0), floor(mod(aInk, 65536.0) / 256.0), mod(aInk, 256.0)) / 255.0;
  float lit = 1.0 + 0.62 * (dot(n, vec3(-0.42, -0.62, 0.66)) - 0.66); vCol = mix(c, glow, clamp(aHalf.z * 0.9, 0.0, 0.85)) * lit;
  gl_Position = vec4(xy / view * vec2(2.0, -2.0) + vec2(-1.0, 1.0), clamp(-at.z / 1200.0, -0.98, 0.98), 1.0);
}`
const DRAW_F = `#version 300 es
precision mediump float; in vec3 vCol; out vec4 color; void main() { color = vec4(min(vCol, 1.0), 1.0); }`
const FIELD_V = `#version 300 es
precision highp float; precision highp int;
uniform vec2 view, hand, click; uniform float push, since, down, dpr; uniform vec3 line, glow; uniform float faint; out vec4 vCol;
float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float g = 28.0, cols = ceil(view.x / g) + 1.0, i = float(gl_InstanceID); vec2 cell = vec2(mod(i, cols), floor(i / cols)); vec2 at = (cell + vec2(0.5, 0.5)) * g; at.y -= mod(down * 0.2, g);
  float r = chance(cell); vec2 off = at - hand; float d = length(off), near = exp(-d * d / 26000.0) * push;
  float ring = (distance(at, click) - since * 2300.0) / 130.0, pass = exp(-ring * ring) * exp(-since * 1.6);
  float turn = near * 1.5 * sign(off.x) * min(abs(off.x) / 60.0, 1.0) + pass * 1.2, h = 3.0 + 7.0 * near + 9.0 * pass, w = 0.6 + 0.5 * near;
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; q *= vec2(w, h); q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q + at + off / max(d, 8.0) * near * 7.0;
  float a = faint * (0.45 + 0.55 * r) + near * 0.5 + pass * 0.4; vCol = vec4(mix(line, glow, clamp(near * 0.9 + pass * 0.7, 0.0, 1.0)) * a, a);
  gl_Position = vec4(q / view * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`
const FIELD_F = `#version 300 es
precision mediump float; in vec4 vCol; out vec4 color; void main() { color = vCol; }`

type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
export type Make = (vert: string, frag: string, back?: string[]) => Program

export class Words {
  /** seconds since they were last sent somewhere */
  since = 99
  wave = -1
  /** how strongly the pointer is there, from 0 to 1 */
  hand = { x: -999, y: -999, push: 0, want: 0, dx: 0, dy: 0 }
  private gl; private move; private pen; private field; private aim; private state; private feed; private vMove; private vDraw; private at = 0
  private click = [0, 0]; private empty = true
  colors = { line: [1, 1, 1], glow: [1, 0.4, 0.2], faint: 0.1 }

  constructor(gl: WebGL2RenderingContext, make: Make) {
    this.gl = gl
    this.move = make(MOVE, '#version 300 es\nprecision mediump float; out vec4 c; void main() { c = vec4(0.0); }', ['vPos', 'vVel', 'vHalf', 'vInk']); this.pen = make(DRAW_V, DRAW_F); this.field = make(FIELD_V, FIELD_F)
    const own = (size: number, use: number) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, size, use); return b }
    this.aim = own(MOST * AIM, gl.DYNAMIC_DRAW); this.state = [0, 1].map(() => own(MOST * STRIDE, gl.DYNAMIC_COPY))
    const lay = (each: number, stride: number, which: number[][]) => { for (const [loc, size, off] of which) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(loc, each) } }
    const MINE = [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]]
    this.vMove = this.state.map((b) => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); lay(0, STRIDE, MINE); gl.bindBuffer(gl.ARRAY_BUFFER, this.aim); lay(0, AIM, [[4, 2, 0], [5, 2, 8], [6, 2, 16]]); return v })
    this.vDraw = this.state.map((b) => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); lay(1, STRIDE, MINE); return v })
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.feed = this.state.map((b) => { const f = gl.createTransformFeedback()!; gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, f); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, b); return f })
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
  }

  /** Which bar of the text a bar of the set stands for: the first ones the title, several on one place if there are more than it needs. */
  private which(i: number, k: Ink) {
    const rest = k.count - k.title
    if (i < TITLE) return k.title ? Math.floor((i * k.title) / TITLE) : Math.floor((i * rest) / TITLE)
    return rest ? k.title + Math.floor(((i - TITLE) * rest) / (MOST - TITLE)) : Math.floor(((i - TITLE) * k.title) / (MOST - TITLE))
  }
  private target(k: Ink) {
    const t = new Float32Array(MOST * 6); for (let i = 0; i < MOST; i++) { const j = this.which(i, k) * 6; t.set(k.bars.subarray(j, j + 6), i * 6) }
    return t
  }
  /** They are where these words are, at once. */
  put(k: Ink) {
    if (!k.count) return
    const gl = this.gl, t = this.target(k), s = new Float32Array(MOST * 10)
    for (let i = 0; i < MOST; i++) { const o = i * 10, a = i * 6; s[o] = t[a]; s[o + 1] = t[a + 1]; s[o + 6] = t[a + 2]; s[o + 7] = t[a + 3]; s[o + 9] = t[a + 4]; t[a + 5] = 1 }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.aim); gl.bufferSubData(gl.ARRAY_BUFFER, 0, t)
    for (const b of this.state) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s) }
    gl.bindBuffer(gl.ARRAY_BUFFER, null); this.since = 99; this.empty = false; this.whole = !k.title || k.count > k.title
  }
  private whole = false
  /** They go to these words. */
  send(k: Ink, from: [number, number]) {
    if (!k.count) return
    if (this.empty) { this.put(k); return }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.aim); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.target(k)); gl.bindBuffer(gl.ARRAY_BUFFER, null)
    this.click = from; this.since = 0; this.whole = false
  }
  get moving() { return this.since < 2.4 || this.wave >= 0 || this.hand.push > 0.01 || this.hand.want > 0 }

  step(dt: number, down: number) {
    const gl = this.gl, h = this.hand, u = this.move.u
    h.push += (h.want - h.push) * (1 - Math.exp(-dt * (h.want > h.push ? 9 : 2.6))); if (this.wave >= 0) { this.wave += dt; if (this.wave > 1.3) this.wave = -1 }
    if (this.empty) { this.since += dt; return }
    const steps = dt > 1 / 80 ? 2 : 1, n = this.since < 1.6 || this.whole ? MOST : TITLE
    gl.useProgram(this.move.p); gl.enable(gl.RASTERIZER_DISCARD)
    gl.uniform1f(u.push, h.push); gl.uniform1f(u.wave, this.wave); gl.uniform2f(u.click, this.click[0], this.click[1]); gl.uniform2f(u.hand, h.x, h.y + down); gl.uniform2f(u.shove, Math.max(-20, Math.min(20, h.dx)), Math.max(-20, Math.min(20, h.dy)))
    for (let i = 0; i < steps; i++) {
      this.since += dt / steps; gl.uniform1f(u.dt, dt / steps); gl.uniform1f(u.since, this.since)
      gl.bindVertexArray(this.vMove[this.at]); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.feed[1 - this.at])
      gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, n); gl.endTransformFeedback(); this.at = 1 - this.at
    }
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD); gl.bindVertexArray(null)
    h.dx *= 0.7; h.dy *= 0.7
  }
  /** Behind everything. */
  ground(w: number, h: number, down: number) {
    const gl = this.gl, u = this.field.u, { line, glow, faint } = this.colors
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(this.field.p)
    gl.uniform2f(u.view, w, h); gl.uniform2f(u.hand, this.hand.x, this.hand.y); gl.uniform2f(u.click, this.click[0], this.click[1] - down); gl.uniform1f(u.push, this.hand.push); gl.uniform1f(u.since, Math.min(this.since, 9)); gl.uniform1f(u.down, ((down % 1400) + 1400) % 1400)
    gl.uniform3fv(u.line, line); gl.uniform3fv(u.glow, glow); gl.uniform1f(u.faint, faint)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, (Math.ceil(w / 28) + 1) * (Math.ceil(h / 28) + 1)); gl.disable(gl.BLEND)
  }
  /** Before everything. `title`: its bars are to be seen even when nothing flies. */
  write(w: number, h: number, down: number, title: boolean) {
    const n = this.since < 0.6 || this.whole ? MOST : title ? TITLE : 0
    if (this.empty || !n) return
    const gl = this.gl, u = this.pen.u; gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.pen.p); gl.bindVertexArray(this.vDraw[this.at])
    gl.uniform2f(u.view, w, h); gl.uniform1f(u.down, down); gl.uniform3fv(u.glow, this.colors.glow); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, n); gl.bindVertexArray(null)
  }
}
