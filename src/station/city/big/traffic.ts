import * as THREE from 'three'
import { NOISE } from '../light'
import { lanes, onward, type Ways } from './plan'
import { LEFT_OUT } from './earth'
import { strung } from './strings.ts'
import { corners, dots, lights, tone, WIDE } from './wide'

/** Traffic on every road of the map, keeping left. Cars are put out around the camera and taken in behind it; from far off one sees their lamps. */

const REACH = 1500, SHAPES = 420, MOST = 1000
/** colour, how often, how long, wide and high */
const KINDS = [
  { c: '#9d1218', n: 0.34, l: 4.7, w: 1.78, h: 1.5, v: 11.5 }, { c: '#c9ccd0', n: 0.18, l: 4.6, w: 1.8, h: 1.55, v: 12 }, { c: '#15171b', n: 0.16, l: 4.8, w: 1.85, h: 1.5, v: 12 }, { c: '#5b6068', n: 0.08, l: 4.6, w: 1.8, h: 1.6, v: 12 },
  { c: '#d8d6cd', n: 0.09, l: 6.2, w: 2.0, h: 2.6, v: 10 }, { c: '#b99a2c', n: 0.05, l: 12, w: 2.5, h: 4.4, v: 9 }, { c: '#a31a1a', n: 0.05, l: 12, w: 2.5, h: 4.4, v: 9 }, { c: '#cfc79d', n: 0.05, l: 7, w: 2.1, h: 2.7, v: 11 },
]
const PAINT = KINDS.map((k) => new THREE.Color(k.c))
interface Car { road: number; forth: boolean; s: number; lane: number; side: number; v: number; kind: number; x: number; y: number; z: number; dx: number; dz: number; slope: number; on: boolean; /** how far off, and the time it has not driven yet */ d: number; owes: number }

function box() { // a body, a cabin with sloping glass, one metre each way
  const p: number[] = [], id: number[] = [], part: number[] = []
  const hull = (x0: number, x1: number, y0: number, y1: number, z: number, in0: number, in1: number, inz: number, k: number) => {
    const c = [[x0, y0, -z], [x1, y0, -z], [x1, y0, z], [x0, y0, z], [x0 + in0, y1, -z + inz], [x1 - in1, y1, -z + inz], [x1 - in1, y1, z - inz], [x0 + in0, y1, z - inz]]
    for (const [f, q] of [[[0, 4, 5, 1], k], [[2, 6, 7, 3], k], [[1, 5, 6, 2], k], [[3, 7, 4, 0], k], [[4, 7, 6, 5], 0]] as [number[], number][]) { const n = p.length / 3; for (const i of f) { p.push(...c[i]); part.push(q) } id.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  }
  hull(-0.5, 0.5, 0.12, 0.6, 0.5, 0.01, 0.02, 0.02, 0); hull(-0.42, 0.27, 0.6, 1, 0.47, 0.12, 0.16, 0.09, 1)
  return { p, id, part }
}
export class Streams {
  root = new THREE.Group()
  readonly w: Ways
  /** nobody nearer than this: there others drive, who can be looked at from close by */
  bare = 0
  private cars: Car[] = []
  private shapes: THREE.InstancedMesh
  private lamps: THREE.Points
  private pos = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3)
  private dir = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3)
  private tint: THREE.InstancedBufferAttribute
  private clock = 0
  private turn = 0
  private rest = 0
  private near: Car[] = []
  private mids: Float32Array
  /** where better cars drive just now: x0, z0, x1, z1 */
  own: readonly [number, number, number, number] = LEFT_OUT
  /** The street lamps of the whole map as points of light: from the air they are what draws the roads. From close by the light on the ground has to do. */
  private strings!: THREE.Points
  private posts(w: Ways, hole: { value: number }) {
    const at = strung(w.roads), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at.length / 4 * 3), 3)); g.setAttribute('lamp', new THREE.BufferAttribute(at, 4))
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...lights(), uHole: hole }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 lamp; uniform mat4 uHome; uniform float uDusk, uHole; varying vec3 c; void main() { vec4 at = modelMatrix * vec4( lamp.xyz, 1.0 ); float d = length( ( uHome * vec4( cameraPosition, 1.0 ) ).xyz - lamp.xyz ), on = smoothstep( 0.10, 0.45, uDusk ) * smoothstep( 70.0, 260.0, d );
        if ( uHole > 0.5 && lamp.x > ${LEFT_OUT[0]}.0 && lamp.x < ${LEFT_OUT[2]}.0 && lamp.z > ${LEFT_OUT[1]}.0 && lamp.z < ${LEFT_OUT[3]}.0 ) on = 0.0;
        float size = 3000.0 / d; c = mix( vec3( 1.0, 0.50, 0.17 ), vec3( 1.0, 0.84, 0.62 ), lamp.w ) * on * 2.6 * exp( -d / 3600.0 ) * min( 1.0, 0.12 + size * 0.36 ); gl_Position = projectionMatrix * viewMatrix * at; gl_Position.z -= 0.0003 * gl_Position.w; if ( on <= 0.0 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); gl_PointSize = clamp( size, 2.6, 16.0 ); }`,
      fragmentShader: 'varying vec3 c; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( c * ( exp( -r * r * 9.0 ) + 0.10 * exp( -r * r * 2.5 ) ) * step( r, 1.0 ), 1.0 ); }' }))
    m.frustumCulled = false; m.renderOrder = 5; this.strings = m; return m
  }
  constructor(w: Ways, hole = { value: 0 }) {
    this.w = w; this.mids = new Float32Array(w.roads.length * 2); w.roads.forEach((r, i) => { const m = Math.floor(r.s.length / 2) * 3; this.mids[i * 2] = r.p[m]; this.mids[i * 2 + 1] = r.p[m + 2] })
    const { p, id, part } = box(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(id)
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(SHAPES * 3), 3); g.setAttribute('tint', this.tint)
    this.shapes = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: lights(), side: THREE.DoubleSide, vertexShader: corners('attribute float part; attribute vec3 tint; varying vec3 c, q; varying float k;', 'q = position; k = part; c = tint; p = ( instanceMatrix * vec4( position, 1.0 ) ).xyz;'),
      fragmentShader: dots(`varying vec3 c, q; varying float k; ${NOISE} ${WIDE} void main() { vec3 n = normalize( cross( dFdx( w ), dFdy( w ) ) ), E = normalize( cameraPosition - w ); if ( dot( n, E ) < 0.0 ) n = -n; float glass = step( 0.5, k ) * step( 0.64, q.y ) * step( q.y, 0.95 ), f = 0.05 + 0.95 * pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 ); vec3 a = mix( c, vec3( 0.012 ), glass ), r = reflect( -E, n ); a *= mix( 0.25, 1.0, smoothstep( 0.12, 0.22, q.y ) );
        vec3 o = a * light( w, n ) + heaven( vec3( r.x, abs( r.y ), r.z ) ) * f * 0.8; float night = smoothstep( 0.1, 0.5, uDusk ), end = step( 0.485, abs( q.x ) ) * step( 0.26, abs( q.z ) ) * step( 0.3, q.y ) * step( q.y, 0.48 ); o += end * night * ( q.x > 0.0 ? vec3( 3.0, 2.6, 2.0 ) : vec3( 1.8, 0.10, 0.05 ) ); gl_FragColor = vec4( air( o, w ), 1.0 ); }`) }), SHAPES)
    this.shapes.count = 0; this.shapes.frustumCulled = false; this.shapes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.shapes.renderOrder = 300
    const l = new THREE.BufferGeometry(); l.setAttribute('position', this.pos.setUsage(THREE.DynamicDrawUsage)); l.setAttribute('dir', this.dir.setUsage(THREE.DynamicDrawUsage))
    this.lamps = new THREE.Points(l, new THREE.ShaderMaterial({ uniforms: { ...lights() }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 dir; uniform mat4 uHome; uniform float uDusk; varying vec3 c; void main() { vec4 at = modelMatrix * vec4( position, 1.0 ); vec3 e = ( uHome * vec4( cameraPosition, 1.0 ) ).xyz - ( uHome * at ).xyz; float d = length( e ), to = dot( normalize( e.xz ), dir.xz ); c = mix( vec3( 1.0, 0.05, 0.02 ) * 2.0, vec3( 1.0, 0.88, 0.68 ) * 2.8, smoothstep( -0.05, 0.12, to ) ) * smoothstep( 0.05, 0.5, uDusk ) * exp( -d / 1300.0 ) * smoothstep( 40.0, 120.0, d ); gl_Position = projectionMatrix * viewMatrix * at; gl_Position.z -= 0.0004 * gl_Position.w; gl_PointSize = clamp( 3400.0 / d, 2.0, 26.0 ); }`,
      fragmentShader: 'varying vec3 c; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( c * ( exp( -r * r * 16.0 ) + 0.14 * exp( -r * r * 2.5 ) ) * step( r, 1.0 ), 1.0 ); }' }))
    this.lamps.frustumCulled = false; this.lamps.renderOrder = 5; this.root.add(this.shapes, this.lamps, this.posts(w, hole))
  }
  private put(c: Car) {
    const r = this.w.roads[c.road], a = c.forth ? c.s : r.long - c.s; let i = 1; while (i < r.s.length - 1 && r.s[i] < a) i++
    const l = r.s[i] - r.s[i - 1] || 1, k = (a - r.s[i - 1]) / l, q = i * 3, f = c.forth ? 1 : -1, dx = ((r.p[q] - r.p[q - 3]) / l) * f, dz = ((r.p[q + 2] - r.p[q - 1]) / l) * f, dy = ((r.p[q + 1] - r.p[q - 2]) / l) * f
    // turned a little at a time round a corner; left of the way it goes
    c.dx += (dx - c.dx) * 0.16; c.dz += (dz - c.dz) * 0.16; const m = Math.hypot(c.dx, c.dz) || 1; c.dx /= m; c.dz /= m; c.slope += (dy - c.slope) * 0.2
    c.x = r.p[q - 3] + (r.p[q] - r.p[q - 3]) * k + c.dz * c.side; c.z = r.p[q - 1] + (r.p[q + 2] - r.p[q - 1]) * k - c.dx * c.side; c.y = r.p[q - 2] + (r.p[q + 1] - r.p[q - 2]) * k
  }
  private roll(n = Math.random()) { let i = 0; while (i < KINDS.length - 1 && (n -= KINDS[i].n) > 0) i++; return i }
  private lane(c: Car) { const r = this.w.roads[c.road], l = lanes(r.half, r.way); c.lane = Math.min(l.length - 1, c.lane); c.side += (l[c.lane] - c.side) * 0.08; return l.length }
  /** Cars are set out where there are too few, the more the wider the road. */
  private fill(x: number, z: number) {
    const near: number[] = []; let long = 0; this.w.roads.forEach((r, i) => { if (r.half > 2 && r.long > 24 && Math.hypot(this.mids[i * 2] - x, this.mids[i * 2 + 1] - z) < REACH) { near.push(i); long += r.long * Math.min(4, r.half / 2.5) } })
    if (!near.length) return
    const most = Math.min(MOST, Math.round(long / 34))
    for (let k = 0; k < 900 && this.cars.length < most; k++) {
      let q = Math.random() * long, i = 0; for (; i < near.length - 1; i++) { const r = this.w.roads[near[i]]; q -= r.long * Math.min(4, r.half / 2.5); if (q <= 0) break }
      const road = near[i], r = this.w.roads[road], forth = r.way ? r.way === 1 : Math.random() < 0.5, kind = this.roll(), l = lanes(r.half, r.way), lane = Math.floor(Math.random() * l.length)
      const c: Car = { road, forth, s: Math.random() * r.long, lane, side: l[lane], v: 0, kind, x: 0, y: 0, z: 0, dx: 0, dz: 0, slope: 0, on: true, d: 0, owes: 0 }; if (r.half < 3 && KINDS[kind].l > 8) c.kind = 0
      for (let n = 0; n < 40; n++) this.put(c); c.v = KINDS[c.kind].v * 0.8; this.cars.push(c)
    }
  }
  /** the cars' bodies go on this layer; their lamps do shine in the water */
  cast(layer: number) { this.shapes.layers.set(layer) }
  step(dt: number, x: number, y: number, z: number) {
    this.strings.visible = tone.uDusk.value > 0.1 // by day nobody sees them
    if ((this.clock -= dt) < 0) { this.clock = 0.7; this.cars = this.cars.filter((c) => c.on && Math.hypot(c.x - x, c.z - z) < REACH * 1.25); this.fill(x, z) }
    // who is ahead of whom on each road: fifteen times a second is enough to brake in time
    this.turn++; this.rest += dt; if (this.turn % 4 === 0) { const dt = this.rest; this.rest = 0; const by = new Map<number, Car[]>(); for (const c of this.cars) { const k = c.road * 16 + (c.forth ? 8 : 0) + c.lane, l = by.get(k); if (l) l.push(c); else by.set(k, [c]) }
    for (const l of by.values()) { l.sort((a, b) => b.s - a.s); for (let i = 0; i < l.length; i++) { const c = l[i], K = KINDS[c.kind], gap = i ? l[i - 1].s - c.s - (KINDS[l[i - 1].kind].l + K.l) / 2 - 2 : 1e9, want = Math.min(K.v, Math.max(0, gap) * 0.7); c.v += THREE.MathUtils.clamp(want - c.v, -6 * dt, 1.6 * dt) } } }
    const S = this.shapes, M = S.instanceMatrix.array, near = this.near; near.length = 0; let n = 0, i = 0
    for (const c of this.cars) {
      // four hundred metres off a third of a metre is less than a dot: there each drives one time in three, three times as far
      if (c.d > 400 && (i++ + this.turn) % 3) { c.owes += dt; const q = this.own; if (c.x > q[0] && c.x < q[2] && c.z > q[1] && c.z < q[3]) continue; if (c.d < 700) near.push(c); this.pos.setXYZ(n, c.x, c.y + 0.9, c.z); this.dir.setXYZ(n++, c.dx, 0, c.dz); continue }
      const dt_ = dt + c.owes; c.owes = 0; c.s += c.v * dt_; const r = this.w.roads[c.road]
      if (c.s > r.long) { const on = onward(this.w, c.road, c.forth); if (!on.length) { c.on = false; c.s = r.long } else { const big = on.filter((q) => this.w.roads[q.road].half > r.half * 0.7), l = big.length && Math.random() < 0.8 ? big : on, q = l[Math.floor(Math.random() * l.length)]; c.s -= r.long; c.road = q.road; c.forth = q.forth } }
      this.lane(c); this.put(c); if (!c.on) continue
      const q = this.own; if (c.x > q[0] && c.x < q[2] && c.z > q[1] && c.z < q[3]) continue
      const d = c.d = Math.hypot(c.x - x, c.y - y, c.z - z); if (d < this.bare) continue; if (d < 700) near.push(c)
      this.pos.setXYZ(n, c.x, c.y + 0.9, c.z); this.dir.setXYZ(n++, c.dx, 0, c.dz)
    }
    this.lamps.geometry.setDrawRange(0, n); this.pos.needsUpdate = this.dir.needsUpdate = true
    if (near.length > SHAPES) near.sort((a, b) => a.d - b.d)
    let m = 0
    for (const c of near) {
      if (m >= SHAPES) break
      const K = KINDS[c.kind], o = m * 16, col = PAINT[c.kind]; M[o] = c.dx * K.l; M[o + 1] = c.slope * K.l; M[o + 2] = c.dz * K.l; M[o + 3] = M[o + 4] = 0; M[o + 5] = K.h; M[o + 6] = M[o + 7] = 0; M[o + 8] = -c.dz * K.w; M[o + 9] = 0; M[o + 10] = c.dx * K.w; M[o + 11] = 0; M[o + 12] = c.x; M[o + 13] = c.y + 0.05; M[o + 14] = c.z; M[o + 15] = 1; this.tint.setXYZ(m++, col.r, col.g, col.b)
    }
    S.count = m; S.instanceMatrix.needsUpdate = this.tint.needsUpdate = true
  }
  get count() { return this.cars.length }
}
