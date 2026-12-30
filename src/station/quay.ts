import * as THREE from 'three'
import type { Engine, Pose } from './engine'
import type { Crowd, Passers, Stop } from './people'
import { Blocks } from './city/blocks'
import { FIELD, DAYLIGHT, NOISE, sky } from './city/light'
import { MASK, Pavement } from './city/ground'
import { Plants } from './city/plants'
import { Posts } from './city/street'
import { breath } from './breath'
import { compiled } from './compiled'
import { load } from './net'
import { Sight } from './placing'
import { Built, type Host } from './promenade'
import { BOARDS, START, joined, moved, unpack, type Lane, type Ways } from './ways'

/** The walk along the water between the foot of the footbridge and the harbour front: a road with houses on one side and the railing over
 * the water on the other, from the same 3D map as both ends. It joins them, so that one can walk the whole way. Its shapes and maps are in
 * public/city/quay and come when he does. */

const FROM = '/city/quay', V = new THREE.Vector3()
/** how far the posts are moved while they are built: the city's lamps only stand where its own ground does */
const BY = 600
/** A board: how wide and high its picture is, and how far it stands off the ground. */
const BOARD = { w: 3.3, h: 2.35, up: 0.62 }

export class Quay {
  root = new THREE.Group()
  blocks: Blocks
  ways!: Ways
  people: Passers | null = null
  /** all of it stands: he may walk on */
  ready = false
  start = START
  /** the road's lanes, on into those beside the footbridge */
  lanes: Lane[] = []
  private e: Engine
  private city: Host
  private floor!: Pavement
  private plants!: Plants
  private posts!: Posts
  private near = new THREE.Group()
  private sees = new Sight()
  constructor(e: Engine, city: Host) { this.e = e; this.city = city; this.blocks = new Blocks(e.renderer, FROM) }

  /** `beside`: the lanes next to the footbridge, which these lead into. */
  async build(crowd: Crowd | undefined, beside: Lane[]) {
    const [buf] = await Promise.all([load('/city/quay/quay.gz').then((r) => r.arrayBuffer()), this.blocks.open().then(() => this.blocks.outline())])
    const raw = new Uint8Array(buf), open_ = raw[0] === 0x1f && raw[1] === 0x8b ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : raw
    const m = this.ways = unpack(open_), { city, e } = this
    this.lanes = [joined(beside[0], m.road[0]), joined(m.road[1], beside[1]), m.road[2], m.road[3]]
    this.lay(); await breath(); this.clear(); await breath()
    const mask = new THREE.DataTexture(m.mask, m.w * 4, m.d * 4); mask.magFilter = THREE.LinearFilter; mask.minFilter = THREE.LinearMipmapLinearFilter; mask.generateMipmaps = true; mask.needsUpdate = true
    this.floor = new Pavement(city.blocks, FROM)
    await this.floor.build([[5, -4], [4, -3], [5, -3], [3, -2], [4, -2], [5, -2], [3, -1], [4, -1], [6, -3, '/city/east'], [6, -4, '/city/east']], city.wet.uGround.value!, mask, m.quay, (x, z) => city.level(x, z))
    for (const t of this.floor.meshes) { const s = t.material as THREE.ShaderMaterial; s.fragmentShader = moved(s.fragmentShader, MASK, m) }
    this.plants = new Plants(m.trees.map(([x, z, y, h, r]) => ({ x, z, y, h, r, palm: r < 2.1 && h > 5 && h / r > 3.4 }))); await breath()
    this.posts = this.lamps(); const boards = await this.stands()
    // too small, or lying flat: nothing of these shows in the water. People have to stay in the mirror, see promenade.ts
    const fixed = [this.rails(), this.posts.root]; e.floor.push(...this.floor.meshes, ...fixed, this.plants.root)
    this.near.add(...fixed, boards); await breath()
    if (crowd) await this.folk(crowd)
    this.root.add(this.blocks.root, this.floor.root, this.plants.root, this.near)
    this.blocks.step(e.camera)
    this.root.visible = false; city.root.add(this.root)
    await compiled(e.renderer, this.root, e.camera, e.scene)
    this.root.visible = true; this.ready = true
  }
  /** Write what is known of here into the city's own maps, where he, the camera and the shaders look it up. Only the spots that belong to this piece. */
  private lay() {
    const { city, ways: m } = this, ox = m.x - FIELD.x, oz = m.z - FIELD.z, W = FIELD.w
    const tall = sky.uTall.value!, lamp = sky.uLamp.value!, low = city.wet.uGround.value!, half = THREE.DataUtils.toHalfFloat, data = (x: THREE.Texture) => (x.image as { data: Uint16Array }).data, T = data(tall), L = data(lamp), G = data(low)
    for (let j = 0; j < m.d; j++) for (let i = 0; i < m.w; i++) {
      const q = j * m.w + i, f = m.gone[q]; if (f < 2) continue
      if (f & 2) { const k = (oz + j) * W + ox + i; city.high[k] = m.tall[q]; T[k] = half(m.tall[q] / 50 / FIELD.high); city.low[k] = m.ground[q]; G[k] = half(m.ground[q] / 200 - 5); for (let c = 0; c < 4; c++) L[k * 4 + c] = m.lit[q * 4 + c] }
      for (let n = 0; n < 4; n++) if (f & (4 << n)) city.walk[((oz + j) * 2 + (n >> 1)) * W * 2 + (ox + i) * 2 + (n & 1)] = m.walk[(j * 2 + (n >> 1)) * m.w * 2 + i * 2 + (n & 1)]
    }
    tall.needsUpdate = lamp.needsUpdate = low.needsUpdate = true
  }
  /** The coarse shapes of the far city make way where the detailed ones stand. */
  private clear() {
    const { ways: m } = this
    for (const o of this.city.north.root.children as THREE.Mesh[]) {
      const g = o.geometry, at = g.getAttribute('position') as THREE.InterleavedBufferAttribute, v = at.data.array, w = at.data.stride, a = g.index!.array, keep = new Uint32Array(a.length), { x: sx, z: sz } = o.scale, { x: px, z: pz } = o.position; let n = 0
      for (let i = 0; i < a.length; i += 3) {
        const p = a[i] * w, q = a[i + 1] * w, r = a[i + 2] * w, u = Math.floor(((v[p] + v[q] + v[r]) / 3) * sx + px - m.x), t = Math.floor(((v[p + 2] + v[q + 2] + v[r + 2]) / 3) * sz + pz - m.z)
        if (u >= 0 && t >= 0 && u < m.w && t < m.d && m.gone[t * m.w + u] & 1) continue
        keep[n++] = a[i]; keep[n++] = a[i + 1]; keep[n++] = a[i + 2]
      }
      if (n < a.length) g.setIndex(new THREE.BufferAttribute(keep.slice(0, n), 1))
    }
  }
  private dot(x: number, z: number, c: number) { const m = this.ways, i = Math.floor((x - m.x) * 4), j = Math.floor((z - m.z) * 4); return i < 0 || j < 0 || i >= m.w * 4 || j >= m.d * 4 ? 0 : m.mask[(j * m.w * 4 + i) * 4 + c] }
  /** Is this spot on the road here? */
  paved(x: number, z: number) { return this.ready && this.dot(x, z, 0) > 110 && this.dot(x, z, 1) > 110 }
  private lamps() {
    const rows = this.ways.lamps, p = new Posts(rows.map(([x, y, z, k]) => [x, y, z + BY, k]), (x, z) => this.dot(x, z - BY, 0))
    for (const o of p.root.children as THREE.Mesh[]) { const a = o.geometry.getAttribute('where') as THREE.InstancedBufferAttribute; for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) - BY) }
    this.city.posts.push(...rows)
    return p
  }
  /** The taxi's outline comes this way: whatever post stands in it goes over. */
  hit(x: number, z: number, a: number, u: number, v: number) { return this.ready ? this.posts.hit(x, z + BY, a, u, v) : 0 }
  /** At the `i`th post of the railing: its place, which way the walk goes on and which way the water is. */
  private by(i: number) {
    const r = this.ways.rail!, k = Math.min(r.length - 1, Math.max(0, i)), [x, z] = r[k], [a, b] = r[Math.max(0, k - 4)], [c, d] = r[Math.min(r.length - 1, k + 4)], l = Math.hypot(c - a, d - b)
    return { x, z, dx: (c - a) / l, dz: (d - b) / l, sx: (d - b) / l, sz: -(c - a) / l }
  }
  /** `back` metres in from the railing at its `i`th post. */
  spot(i: number, back: number): [number, number] { const q = this.by(i); return [q.x - q.sx * back, q.z - q.sz * back] }
  /** The railing along the water, as beside the footbridge. */
  private rails() {
    const b = new Built(), L = this.ways.rail!, at = (i: number, h: number) => { const [x, z] = this.spot(i, 0), [u, v] = this.spot(i, 1.1); return new THREE.Vector3(x, this.city.level(u, v) + h, z) }
    for (let i = 0; i < L.length; i++) { b.bar(at(i, -0.3), at(i, 1.08), 0.030, 6); if (i) for (const [h, r] of [[1.08, 0.030], [0.84, 0.012], [0.62, 0.012], [0.40, 0.012], [0.18, 0.012]]) b.bar(at(i - 1, h), at(i, h), r, r > 0.02 ? 7 : 4) }
    return b.mesh()
  }
  /** Three boards with a shop's poster on each, across the walk, to be read from either side. The shops are made up. */
  private async stands() {
    const g = new THREE.Group(), frame = new Built()
    await Promise.all(BOARDS.map(async (b) => {
      const { post, back } = b
      const [x, z] = this.spot(post, back), y = this.city.level(x, z), q = this.by(post), side = new THREE.Vector3(q.sx, 0, q.sz), out = new THREE.Vector3(q.dx, 0, q.dz), mid = new THREE.Vector3(x, y + BOARD.up + BOARD.h / 2, z), { w, h, up } = BOARD
      const at = (a: number, b: number, c = 0) => mid.clone().addScaledVector(side, a).addScaledVector(out, c).setY(y + b)
      for (const s of [-1, 1]) for (const c of [-0.07, 0.07]) frame.bar(at(s * (w / 2 + 0.06), -0.1, c), at(s * (w / 2 + 0.06), up + h + 0.06, c), 0.055, 8)
      for (const v of [up - 0.05, up + h + 0.05]) for (const c of [-0.07, 0.07]) frame.bar(at(-w / 2 - 0.06, v, c), at(w / 2 + 0.06, v, c), 0.05, 8)
      const map = await poster(b), mat = new THREE.ShaderMaterial({ uniforms: { ...sky, map: { value: map } }, vertexShader: 'varying vec3 w, n; varying vec2 u; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = mat3( modelMatrix ) * normal; u = uv; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
        fragmentShader: `uniform sampler2D map; varying vec3 w, n; varying vec2 u; ${NOISE} ${DAYLIGHT}
          void main() { vec3 a = texture2D( map, u ).rgb, E = normalize( cameraPosition - w ), r = reflect( -E, normalize( n ) ); float lit = mix( 0.25, 1.0, smoothstep( 0.05, 0.5, uDusk ) ); gl_FragColor = vec4( air( a * light( w, normalize( n ) ) * 0.6 + a * a * lit * 0.68 + heaven( vec3( r.x, abs( r.y ), r.z ) ) * ( 0.02 + 0.3 * pow( 1.0 - max( dot( E, normalize( n ) ), 0.0 ), 5.0 ) ), w ), 1.0 ); }` })
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.copy(mid).addScaledVector(out, s * 0.075); p.rotation.y = Math.atan2(out.x * s, out.z * s); g.add(p) }
      for (let a = -w / 2; a <= w / 2; a += 0.25) for (const c of [-0.3, 0, 0.3]) this.shut(x + side.x * a + out.x * c, z + side.z * a + out.z * c)
    }))
    g.add(frame.mesh()); return g
  }
  private shut(x: number, z: number) { this.city.walk[Math.floor((z - FIELD.z) * 2) * FIELD.w * 2 + Math.floor((x - FIELD.x) * 2)] |= 0x8000 }
  /** Others out along the water: runners, people strolling, one on the phone, some at the railing. */
  private async folk(crowd: Crowd) {
    const { Passers } = await import('./people'), at = (i: number, back: number, ...r: [Stop[2]?, number?, number?]) => [...this.spot(i, back), ...r] as Stop, sea = (i: number) => { const q = this.by(i); return Math.atan2(q.sx, q.sz) }, N = this.ways.rail!.length - 1
    const along = (from: number, to: number, back: number, step = 24) => { const o: Stop[] = []; for (let i = from; from < to ? i < to : i > to; i += from < to ? step : -step) o.push(at(i, back)); o.push(at(to, back)); return o }
    const round = (from: number, to: number, a: number, b: number) => [...along(from, to, a), ...along(to, from, b)]
    this.people = new Passers(crowd, [
      { who: 2, pace: 2.8, stops: round(6, N - 60, 2.6, 3.4) },
      { who: 6, pace: 1.25, stops: round(20, 120, 4.2, 5.0) },
      { who: 1, pace: 1.2, stops: round(200, 90, 3.6, 5.4) },
      { who: 7, pace: 1.3, stops: round(150, 235, 4.6, 3.8) },
      { who: 5, pace: 1.15, stops: round(70, 10, 5.4, 4.4) },
      { who: 3, stops: [at(48, 0.62, 'stand', 0, sea(48) + 0.2)], rest: 'ftext', phone: true },
      { who: 0, stops: [at(96, 0.66, 'stand', 0, sea(96))], rest: 'idle', does: ['look', 'scratch'] },
      { who: 4, stops: [at(97, 0.66, 'stand', 0, sea(97) - 0.3)], rest: 'idle', does: ['look', 'talk'] },
      { who: 6, stops: [at(168, 0.64, 'stand', 0, sea(168) + 0.15)], rest: 'idle', does: ['look'] },
    ])
    this.people.height = (x, z) => this.city.level(x, z); this.near.add(this.people.root)
  }
  /** Where the railing nearest to him is best leaned on, and what the camera sees then. */
  rest(p: { x: number; z: number }): { at: [number, number]; look: [number, number, number]; pose: Pose } {
    const L = this.ways.rail!; let i = 0, best = 1e9; for (let k = 4; k < L.length - 4; k++) { const d = Math.hypot(L[k][0] - p.x, L[k][1] - p.z); if (d < best) { best = d; i = k } }
    const q = this.by(i), at = this.spot(i, 0.75), y = this.city.level(at[0], at[1])
    return { at, look: [q.x + q.sx * 60, y, q.z + q.sz * 60], pose: { p: [at[0] - q.sx * 2.2 - q.dx * 1.6, y + 1.72, at[1] - q.sz * 2.2 - q.dz * 1.6], t: [q.x + q.sx * 9 + q.dx * 3, y + 1.25, q.z + q.sz * 9 + q.dz * 3], fov: 56 } }
  }
  /** Is he on this stretch? */
  here(p: { x: number; z: number }) { return this.ready && p.x > 520 && p.x < 850 && p.z < -97 }
  step(dt: number, him: THREE.Vector3 | null, man?: Parameters<Passers['step']>[1]) {
    if (!this.ready) return
    const cam = this.e.camera.position, d = Math.max(0, Math.abs(cam.x - 660) - 150, Math.abs(cam.z + 240) - 150), close = d < 160 && cam.y < 120
    this.near.visible = close; this.blocks.step(this.e.camera); this.floor.step(cam, this.sees.look(this.e.camera, this.e.level)); this.plants.root.visible = d < 420; if (this.plants.root.visible) this.plants.step(cam)
    this.posts.step(dt, him ? V.set(him.x, him.y, him.z + BY) : null)
    if (close && man && this.people) this.people.step(dt, man)
  }
}

type C = CanvasRenderingContext2D
const path = (g: C, d: string, fill: string) => { g.fillStyle = fill; g.fill(new Path2D(d)) }
/** What each shop has on its poster, on 400 by 400. */
const DRAWN: Record<string, (g: C) => void> = {
  // a glass of milk tea with ice, and a bun
  cafe: (g) => {
    path(g, 'M60,80 L200,80 L184,330 Q182,344 168,344 L92,344 Q78,344 76,330 Z', '#fff6e6'); path(g, 'M69,120 L191,120 L178,322 Q177,332 166,332 L94,332 Q83,332 82,322 Z', '#c98a52')
    for (const [x, y, a] of [[104, 136, 0.2], [142, 150, -0.3], [112, 178, -0.1]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgb(255 255 255 / .55)'; g.fillRect(-15, -15, 30, 30); g.restore() }
    path(g, 'M150,30 L162,34 L136,300 L126,298 Z', '#d8352a')
    path(g, 'M212,300 Q214,214 296,212 Q380,214 382,300 Z', '#e2a13c'); g.strokeStyle = '#b87420'; g.lineWidth = 6; g.save(); g.clip(new Path2D('M212,300 Q214,214 296,212 Q380,214 382,300 Z')); for (let k = -4; k < 12; k++) { g.beginPath(); g.moveTo(190 + k * 28, 200); g.lineTo(150 + k * 28, 310); g.moveTo(170 + k * 28, 200); g.lineTo(214 + k * 28, 310); g.stroke() } g.restore()
    path(g, 'M206,300 L388,300 Q392,344 350,344 L244,344 Q202,344 206,300 Z', '#f0c987')
  },
  // a jacket with its tape measure
  tailor: (g) => {
    path(g, 'M140,60 L260,60 L340,104 L372,300 L322,312 L306,190 L308,360 L92,360 L94,190 L78,312 L28,300 L60,104 Z', '#1f3a5c'); path(g, 'M158,60 L242,60 L200,214 Z', '#f6f1e4'); path(g, 'M192,72 L208,72 L216,176 L200,206 L184,176 Z', '#c4372c')
    path(g, 'M150,58 L200,214 L198,250 L128,130 L146,122 L124,98 Z', '#2c507c'); path(g, 'M250,58 L200,214 L202,250 L272,130 L254,122 L276,98 Z', '#2c507c'); for (const y of [262, 304]) { g.beginPath(); g.arc(208, y, 7, 0, 7); g.fillStyle = '#e8c46a'; g.fill() }
    g.strokeStyle = '#f2c230'; g.lineWidth = 15; g.beginPath(); g.moveTo(112, 74); g.bezierCurveTo(70, 180, 150, 240, 118, 350); g.stroke(); g.strokeStyle = '#4a3a10'; g.lineWidth = 15; g.setLineDash([2.5, 12]); g.stroke(); g.setLineDash([])
  },
  // a red fish with a big eye, over the waves
  seafood: (g) => {
    path(g, 'M30,190 Q96,84 220,104 Q290,116 316,168 L384,104 Q366,190 384,268 L316,212 Q286,268 214,276 Q92,286 30,190 Z', '#e2402f'); path(g, 'M120,112 Q180,40 262,112 Z', '#b82a20'); path(g, 'M150,276 Q176,326 226,274 Z', '#b82a20'); path(g, 'M176,170 Q220,190 178,222 Q236,226 238,190 Q232,164 176,170 Z', '#f27a5e')
    for (const [q, c] of [[36, '#fff'], [24, '#1a1412'], [8, '#fff']] as const) { g.beginPath(); g.arc(q === 8 ? 90 : 98, q === 8 ? 156 : 168, q, 0, 7); g.fillStyle = c; g.fill() }
    g.strokeStyle = '#ffffff'; g.lineWidth = 9; for (const y of [320, 350]) { g.beginPath(); for (let x = 20; x <= 380; x += 4) g.lineTo(x, y + Math.sin(x * 0.07 + y) * 8); g.stroke() }
  },
}
/** A shop's poster: its picture on the left, its name and what it sells beside it. */
async function poster({ id, zh, en, more, plain, paper, ink }: (typeof BOARDS)[number]) {
  const c = document.createElement('canvas'), W = 1024, H = Math.round((W * BOARD.h) / BOARD.w); c.width = W; c.height = H
  await Promise.all([document.fonts.load('700 90px "StationSong"', zh + more), document.fonts.load('700 50px "StationSans"', en + plain)]).catch(() => {})
  const g = c.getContext('2d')!; g.fillStyle = paper; g.fillRect(0, 0, W, H); g.strokeStyle = ink; g.lineWidth = 8; g.strokeRect(26, 26, W - 52, H - 52)
  g.save(); g.translate(50, H - 470); g.scale(1.02, 1.02); DRAWN[id](g); g.restore()
  const line = (text: string, y: number, font: string, size: number, wide: number, x: number) => { do g.font = `700 ${size}px "${font}", ${font === 'StationSong' ? 'serif' : 'sans-serif'}`; while (g.measureText(text).width > wide && --size > 16); g.fillText(text, x, y) }
  g.fillStyle = ink; g.textAlign = 'center'; line(zh, 190, 'StationSong', 150, W - 130, W / 2)
  line(en, 330, 'StationSans', 62, 480, 730); line(more, 450, 'StationSong', 64, 480, 730); line(plain, 540, 'StationSans', 40, 480, 730)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
