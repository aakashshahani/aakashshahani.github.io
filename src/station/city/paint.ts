import * as THREE from 'three'
import type { Engine } from '../engine'
import { along, EACH, FIRST, GLYPHS, Painter, SHEET, type Glyph } from './marks'
import type { Land } from './land'
import type { Ways } from './big/plan'

/** The marks of marks.ts on the roads round the visitor, drawn as flat bars a hair above the ground with the same light, wear and wet as the asphalt they
 * lie on. They are worked out a road at a time while he goes along, and put together when enough of them are new. */

const REACH = 270, MOST = 30000, STEP = 40, MS = 1.2

/** the words and arrows, drawn once */
function sheet() {
  const c = document.createElement('canvas'); c.width = SHEET.w; c.height = SHEET.h; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = g.strokeStyle = '#fff'
  const words = (k: Glyph, rows: string[]) => { const [x, y, w, h] = GLYPHS[k], one = h / rows.length; rows.forEach((t, i) => { const cjk = t.charCodeAt(0) > 255; g.save(); g.font = cjk ? '700 100px "Noto Sans HK", "PingFang HK", "Microsoft JhengHei", "Heiti TC", sans-serif' : '700 100px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText(t), tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; g.translate(x + w / 2, y + (i + 0.5) * one); g.scale((w * 0.9) / Math.max(m.width, 60), (one * 0.76) / tall); g.fillText(t, 0, m.actualBoundingBoxAscent - tall / 2); g.restore() }) }
  words('stop', ['BUS', 'STOP', '巴', '士', '站']); words('lane', ['BUS', 'LANE', '巴', '士', '綫'])
  const look = (k: Glyph, en: string, zh: string, to: number) => { const [x, y, w, h] = GLYPHS[k]; g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 62px "Noto Sans HK", "PingFang HK", "Microsoft JhengHei", sans-serif'; g.fillText(zh, x + w / 2 - to * 22, y + 42); g.font = '700 38px Arial, sans-serif'; g.fillText('LOOK', x + w / 2, y + 96); g.fillText(en, x + w / 2, y + 134); g.lineWidth = 9; const a = x + w / 2 + to * 78, b = y + 42; g.beginPath(); g.moveTo(a - to * 30, b); g.lineTo(a, b); g.moveTo(a - to * 14, b - 18); g.lineTo(a + to * 4, b); g.lineTo(a - to * 14, b + 18); g.stroke(); g.restore(); void h }
  look('right', 'RIGHT', '望右', 1); look('left', 'LEFT', '望左', -1)
  const head = (x: number, y: number, a: number, long = 58, wide = 46) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -long); g.lineTo(wide / 2, 0); g.lineTo(-wide / 2, 0); g.fill(); g.restore() }
  const bend = (x: number, side: number) => { g.lineWidth = 9; g.beginPath(); g.moveTo(x, 150); g.quadraticCurveTo(x, 122, x + side * 12, 112); g.stroke(); head(x + side * 9, 113, side * 0.95, 30, 50) }
  for (const k of ['A', 'L', 'R', 'AL', 'AR', 'LR'] as Glyph[]) { const [x, , w] = GLYPHS[k], m = x + w / 2, on = k.includes('A'); g.fillRect(m - 5, on ? 64 : 146, 10, 254 - (on ? 64 : 146)); if (on) head(m, 68, 0, 66, 34); if (k.includes('L')) bend(m, -1); if (k.includes('R')) bend(m, 1) }
  { const [x, , w] = GLYPHS.give, m = x + w / 2; g.lineWidth = 9; g.beginPath(); g.moveTo(x + 6, 6); g.lineTo(x + w - 6, 6); g.lineTo(m, 244); g.closePath(); g.stroke() }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t
}
const CELLS = Object.values(GLYPHS).map(([x, y, w, h]) => `vec4( ${(x / SHEET.w).toFixed(6)}, ${(y / SHEET.h).toFixed(6)}, ${(w / SHEET.w).toFixed(6)}, ${(h / SHEET.h).toFixed(6)} )`)
/** `HEAD`: where the ground is, as terrain.ts has it. A bar is a little larger than its paint, so that its edge can be soft. */
export const paintVert = (head: string) => `attribute vec4 a, b; varying vec3 w; varying vec2 u; flat varying vec3 q; uniform sampler2D uGround; ${head}
  void main() { vec2 d = vec2( cos( a.w ), sin( a.w ) ), e = position.xz * ( b.xy + 0.05 ); vec2 p = a.xy + d * e.x + vec2( d.y, -d.x ) * e.y; u = e; q = b.xyz; float y = a.z;
    if ( y < -90.0 ) { y = textureLod( uGround, roll( p ), 0.0 ).r; float k = rim( p ); if ( k > 0.0 ) y = mix( y, coarse( p ), k ); } else y += 0.04;
    w = vec3( p.x, y, p.y ); vec4 v = viewMatrix * vec4( w, 1.0 ); float l = length( v.xyz ); v.xyz *= 1.0 - ( 0.03 + 0.008 * l ) / l; gl_Position = projectionMatrix * v; }`
/** what paving.ts asks: the paint here, its colour and how much of it there is */
export const PAINT = `varying vec2 u; flat varying vec3 q; uniform sampler2D uWords; const vec4 CELL[${CELLS.length}] = vec4[${CELLS.length}]( ${CELLS.join(', ')} );
  vec4 mark( vec2 p, float dist, float near, float g1, float g4 ) {
    float chip = ns( p * 2.9 ) * 0.4 + ns( p * 13.0 ) * 0.6, px = max( length( dFdx( u ) ), length( dFdy( u ) ) ), on;
    vec2 f = u / q.xy * 0.5 + 0.5; // along, and across to the left
    if ( q.z > ${FIRST - 0.5} ) { vec4 c = CELL[int( q.z - ${FIRST - 0.5} )]; vec2 t = c.xy + vec2( 1.0 - f.y, 1.0 - f.x ) * c.zw; float v = textureGrad( uWords, t, dFdx( t ), dFdy( t ) ).r; on = f.x < 0.0 || f.y < 0.0 || f.x > 1.0 || f.y > 1.0 ? 0.0 : smoothstep( 0.30, 0.62, v - 0.10 * chip ); }
    else { vec2 d = q.xy - abs( u ); float edge = clamp( px * 0.7, 0.008, 0.25 ), in_ = min( d.x, d.y ); on = smoothstep( -edge, edge, in_ - 0.009 * chip ) * min( 1.0, q.y * 2.0 / max( px * 0.8, 0.001 ) ); }
    on *= 1.0 - mix( 0.25, 0.62 * smoothstep( 0.54, 0.76, chip * 0.7 + g1 * 0.2 + g4 * 0.25 ), near );
    return vec4( ( abs( q.z - 1.0 ) < 0.5 ? vec3( 0.66, 0.36, 0.035 ) : vec3( 0.66, 0.64, 0.59 ) ) * ( 0.90 + 0.2 * g4 * near ), on );
  }`

interface Have { d: Float32Array; seen: string }
export class Paint {
  mesh: THREE.Mesh
  private w: Ways; private land: Land; private hand: Painter
  private a: THREE.InstancedInterleavedBuffer
  private g = new THREE.InstancedBufferGeometry()
  /** what is painted on each road, and on each crossing (counted on from the roads), and with which squares of ground there */
  private have = new Map<number, Have>()
  private boxes: Float32Array
  private near: number[] = []; private todo: number[] = []; private new_ = false
  private at = { x: 1e9, z: 1e9, n: -1 }
  /** how many marks there are, and the longest it took, in milliseconds */
  took = { marks: 0, ms: 0 }
  constructor(e: Engine, w: Ways, land: Land, uniforms: Record<string, THREE.IUniform>, vert: string, frag: string) {
    this.w = w; this.land = land; this.hand = new Painter(w, { has: (x, z) => land.has(x, z), kerb: (x, z) => land.kerb(x, z), bridge: (x, z) => land.bridge(x, z), ramp: (x, z) => { const y = land.bridge(x, z); return y - land.ground(x, z) < 2 ? y : -99 } }); const R = w.roads.length
    this.boxes = new Float32Array((R + w.crossings) * 4)
    w.roads.forEach((r, i) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let k = 0; k < r.p.length; k += 3) { a = Math.min(a, r.p[k]); c = Math.max(c, r.p[k]); b = Math.min(b, r.p[k + 2]); d = Math.max(d, r.p[k + 2]) } this.boxes.set([a - 12, b - 12, c + 12, d + 12], i * 4) })
    w.at.forEach((all, n) => { const o = (R + n) * 4; if (!all.length || !w.lit[n]) { this.boxes.set([1e9, 1e9, 1e9, 1e9], o); return } const p = along(w, all[0], w.roads[all[0]].a === n ? 0 : 1e9); this.boxes.set([p.x - 18, p.z - 18, p.x + 18, p.z + 18], o) })
    const g = this.g; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2])
    const b = this.a = new THREE.InstancedInterleavedBuffer(new Float32Array(MOST * EACH), EACH); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('b', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = 0
    const words = sheet(); e.renderer.initTexture(words)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, uWords: { value: words } }, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, transparent: true, depthWrite: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 201
  }
  /** which squares of ground lie under something, of those that are there */
  private under(i: number) { const b = this.boxes, o = i * 4; let s = ''; for (let z = Math.floor(b[o + 1] / 256); z <= Math.floor(b[o + 3] / 256); z++) for (let x = Math.floor(b[o] / 256); x <= Math.floor(b[o + 2] / 256); x++) if (this.land.tiles.has(`${x}_${z}`)) s += `${x}_${z} `; return s }
  /** `tiles` changes with every square of ground that comes or goes. One thing a picture: look for roads, work some out, or put them together. */
  step(x: number, z: number, tiles: number) {
    const { at, boxes: b } = this, from = performance.now()
    if (Math.hypot(x - at.x, z - at.z) > STEP || tiles !== at.n) {
      this.at = { x, z, n: tiles }; this.near = []; this.todo = []
      for (let i = 0; i < b.length / 4; i++) { const o = i * 4; if (b[o] > x + REACH || b[o + 2] < x - REACH || b[o + 1] > z + REACH || b[o + 3] < z - REACH) continue; this.near.push(i); const h = this.have.get(i); if (!h || h.seen !== this.under(i)) this.todo.push(i) }
      const mid = (i: number) => Math.hypot(Math.max(b[i * 4] - x, 0, x - b[i * 4 + 2]), Math.max(b[i * 4 + 1] - z, 0, z - b[i * 4 + 3])); this.todo.sort((p, q) => mid(q) - mid(p)); this.new_ = true
      if (this.have.size > 1500) { const keep = new Set(this.near); for (const k of this.have.keys()) if (!keep.has(k)) this.have.delete(k) }
      this.took.ms = Math.max(this.took.ms, performance.now() - from); return
    }
    if (!this.new_) return
    const R = this.w.roads.length, some = this.todo.length > 0
    while (this.todo.length && performance.now() - from < MS) { const i = this.todo.pop()!; this.have.set(i, { d: Float32Array.from(i < R ? this.hand.road(i) : this.hand.box(i - R)), seen: this.under(i) }) }
    if (some) { this.took.ms = Math.max(this.took.ms, performance.now() - from); return }
    let n = 0; const o = this.a.array as Float32Array; for (const i of this.near) { const d = this.have.get(i)!.d; if (n + d.length > o.length) break; o.set(d, n); n += d.length }
    this.a.clearUpdateRanges(); this.a.addUpdateRange(0, n); this.a.needsUpdate = true; this.g.instanceCount = n / EACH; this.new_ = false; this.took.marks = n / EACH; this.took.ms = Math.max(this.took.ms, performance.now() - from)
  }
}
