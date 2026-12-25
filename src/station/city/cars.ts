import * as THREE from 'three'
import { TAXI_AXLES, BUS_AXLES, MINI_AXLES, Traffic, wheelOf, words, type Kind } from '../traffic'
import { DAYLIGHT, NOISE, sky } from './light'
import type { Drive } from './drive'
import { afloat, FLOAT } from './wave'
import type { Sight } from '../placing'

/** Traffic on the real lanes of the harbour front, traced from the road's own arrows. It keeps left. */

type Pt = [number, number]
type K = Exclude<Kind, 'tram'>
/** Each line is one lane, driven from its first point to its last; `stop` is where it waits at a red light. */
const LANES: { p: Pt[]; stop: number[]; w: [K, number][] }[] = [
  // Salisbury Road, eastwards: down from the north, round the corner and away past the Peninsula
  { p: [[-101, -128], [-96, -104], [-87, -62], [-79, -33], [-66, -18.5], [-40, -15], [0, -14.6], [40, -15.8], [80, -19], [120, -23.6], [160, -27], [200, -31], [226, -34.6], [260, -41.5], [300, -52], [340, -65], [380, -80], [405, -94], [420, -120]], stop: [62, 122], w: [['taxi', 5], ['bus', 2], ['minibus', 2]] },
  { p: [[-205, 34], [-192, 15], [-160, 5.4], [-120, 1], [-80, -5.4], [-40, -10.2], [0, -10.6], [40, -12], [80, -15.4], [120, -20], [160, -23.4], [200, -27.4], [226, -31.2], [260, -38], [300, -48.4], [340, -61.4], [380, -76], [409, -91], [424, -120]], stop: [62, 122], w: [['taxi', 5], ['bus', 3]] },
  // and westwards along the museums to the ferry pier, then up Canton Road
  { p: [[462, -120], [430, -88], [405, -64], [370, -47], [340, -35.6], [300, -22.4], [260, -13], [220, -9.6], [180, -8], [140, -6], [100, -3.4], [60, -0.6], [20, 2], [-20, 4.2], [-60, 7], [-100, 9.4], [-140, 12.4], [-168, 12], [-186, 2], [-195, -20], [-201, -50], [-207, -104], [-210, -128]], stop: [146, 94], w: [['taxi', 5], ['bus', 3], ['minibus', 2]] },
  { p: [[466, -120], [434, -84], [407, -60], [371, -43.4], [341, -32], [301, -18.8], [260, -9.6], [220, -6.4], [180, -4.6], [140, -2.6], [100, 0], [60, 2.8], [20, 5.4], [-20, 7.6], [-60, 10.4], [-100, 13], [-140, 15.6], [-176, 20], [-196, 30], [-214, 44]], stop: [146, 94], w: [['taxi', 4], ['bus', 3]] },
  // Nathan Road, down to the harbour
  { p: [[93, -128], [92, -90], [90, -50], [88, -26], [80, -8], [66, -2], [40, 0.8], [20, 2], [-20, 4.2], [-60, 7], [-100, 9.4], [-140, 12.4], [-168, 12], [-186, 2], [-195, -20], [-201, -50], [-207, -104], [-210, -128]], stop: [-34], w: [['bus', 3], ['minibus', 2], ['taxi', 3]] },
]
/** Where lanes lie across each other: from where to where along each lane, and which way it belongs to. Measured along LANES: move a lane and these move too. */
const CROSS: Record<number, [number, number, number]>[] = [
  { 0: [266, 274, 0], 1: [300, 308, 0], 4: [106, 118, 1] },
  { 2: [416, 430, 0], 4: [126, 140, 1] },
  { 1: [34, 46, 0], 2: [666, 678, 1], 4: [376, 388, 1] },
], SHARED = 400
const SPEC: Record<K, { n: number; long: number; v: number; acc: number; axles: number[]; r: number; track: number; w: number; lamp: [number, number]; tail: [number, number] }> = {
  bus: { n: 9, long: 12.1, v: 9.5, acc: 0.9, axles: BUS_AXLES, r: 0.48, track: 1.08, w: 0.3, lamp: [0.93, 0.85], tail: [1.0, 1.43] },
  minibus: { n: 6, long: 7.1, v: 11, acc: 1.3, axles: MINI_AXLES, r: 0.38, track: 0.88, w: 0.22, lamp: [0.78, 0.885], tail: [0.88, 1.02] },
  taxi: { n: 18, long: 4.75, v: 12, acc: 1.7, axles: TAXI_AXLES, r: 0.31, track: 0.725, w: 0.19, lamp: [0.57, 0.69], tail: [0.62, 0.77] },
}

const VERT = `attribute vec3 color; attribute vec3 surf; attribute vec2 flag; attribute vec4 inn; attribute vec3 aCoat; attribute vec2 aCar; varying vec3 w, n, c; varying vec3 s; varying vec4 room; varying vec2 u; varying float lampy;
  void main() { mat4 M = afloat( modelMatrix * instanceMatrix ); w = ( M * vec4( position, 1.0 ) ).xyz; n = mat3( M ) * normal; c = flag.x == 1.0 ? color * aCoat : color; s = surf; room = inn; u = uv; u.y -= flag.y * aCar.x; lampy = flag.x == 2.0 ? aCar.y : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = `uniform sampler2D map; varying vec3 w, n, c; varying vec3 s; varying vec4 room; varying vec2 u; varying float lampy; ${NOISE} ${DAYLIGHT}
  void main() {
    vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 a = c * texture2D( map, u ).rgb; float night = smoothstep( 0.12, 0.6, uDusk );
    vec3 r = reflect( -E, N ); float f = 0.045 + 0.955 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 ), gloss = 1.0 - smoothstep( 0.12, 0.6, s.x );
    vec3 L = room.w > 0.0 ? light( w, N ) * 0.35 + room.rgb * ( 0.10 + 0.55 * night ) : light( w, N ); vec3 o = a * L * ( 1.0 - 0.7 * s.y );
    // the street in the paint: sky above, buildings and lit windows below, blurred by how rough it is
    float wall = 1.0 - smoothstep( 0.18, 0.42 + s.x, r.y ); vec2 q = vec2( atan( r.x, r.z ) * 7.0 + w.x * 0.08, r.y * 9.0 ); float win = step( 0.62, h2( floor( q ) ) ) * night * wall * step( 0.02, r.y );
    vec3 sk = mix( heaven( vec3( r.x, abs( r.y ), r.z ) ), light( w, normalize( vec3( r.x, 0.0, r.z ) ) ) * 0.28 + win * vec3( 0.9, 0.6, 0.35 ) * 0.8, wall * 0.85 );
    if ( r.y < 0.0 ) sk = light( w, vec3( 0.0, 1.0, 0.0 ) ) * 0.12;
    o += sk * mix( vec3( f ), a, s.y ) * gloss + sunlight() * sunny( w, N ) * pow( max( dot( r, uSun ), 0.0 ), 90.0 ) * gloss * 1.5;
    float on = max( s.z, 0.0 ); o += a * on * mix( 0.25, 1.35, night ) * ( lampy > 0.0 ? lampy : 1.0 );
    o *= 0.45 + 0.55 * smoothstep( 0.0, 0.8, w.y - 3.6 );
    gl_FragColor = vec4( air( o, w ), 1.0 );
  }`
const GLASS = `varying vec3 w, n; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 r = reflect( -E, N ); float f = 0.06 + 0.94 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 ), wall = 1.0 - smoothstep( 0.15, 0.5, r.y );
    vec3 c = mix( heaven( vec3( r.x, abs( r.y ), r.z ) ), light( w, normalize( vec3( r.x, 0.0, r.z ) ) ) * 0.22, wall * 0.8 ); gl_FragColor = vec4( c * ( f + 0.05 ), 0.34 * ( 1.0 - smoothstep( 0.1, 0.6, uDusk ) ) + 0.12 ); }`
const GLOW = `varying vec2 q; varying vec4 k; uniform float uDusk; void main() { float r = length( q ), a = k.w > 0.5 ? pow( max( 0.0, 1.0 - r ), 2.0 ) : exp( -r * r * 40.0 ) + 0.35 * exp( -r * 6.0 ) * max( 0.0, 1.0 - r ); gl_FragColor = vec4( k.rgb * a * smoothstep( 0.08, 0.45, uDusk ), 1.0 ); }`

const COATS = ['#a30f14', '#0d5a35'].map((c) => new THREE.Color(c)), OVER = new THREE.Matrix4().makeRotationY(Math.PI), TURN = new THREE.Matrix4()

interface Car { kind: K; i: number; lane: number; s: number; v: number; brake: number }
/** a lane as a smooth line, looked up by distance along it */
class Path {
  long: number; private c: THREE.CatmullRomCurve3; stops: number[]
  constructor(p: Pt[], level: (x: number, z: number) => number, stop: number[]) {
    this.c = new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); this.c.arcLengthDivisions = 600; this.long = this.c.getLength()
    const at = this.c.getSpacedPoints(Math.ceil(this.long / 2)); this.pts = at
    // the road's height, evened out so nobody hops over a stray dot; past the edge of the map it stays as it was
    const y = at.map((q) => q.z < -97 ? NaN : level(q.x, q.z)); for (let pass = 0; pass < 2; pass++) { for (let i = 1; i < y.length; i++) if (Number.isNaN(y[i])) y[i] = y[i - 1]; y.reverse() }
    at.forEach((q, i) => { let s = 0, n = 0; for (let k = -4; k <= 4; k++) if (y[i + k] !== undefined) { s += y[i + k]; n++ } q.y = s / n })
    this.stops = stop.map((v) => { let best = 0, d = 1e9; at.forEach((q, i) => { const e = Math.abs((p[0][1] < -100 && p[p.length - 1][0] < 0 && p[0][0] < 100 ? q.z : q.x) - v); if (e < d) { d = e; best = i } }); return best * 2 })
  }
  private pts: THREE.Vector3[]
  at(s: number, o: THREE.Vector3) { const f = THREE.MathUtils.clamp(s / 2, 0, this.pts.length - 1.001), i = Math.floor(f); return o.lerpVectors(this.pts[i], this.pts[i + 1], f - i) }
}

export class Cars {
  root = new THREE.Group()
  private cars: Car[] = []
  private paths: Path[] = []
  /** who is on each crossing now */
  private over = CROSS.map(() => new Map<Car, number>())
  private body = {} as Record<K, THREE.InstancedMesh>
  private glass = {} as Record<K, THREE.InstancedMesh>
  private wheels = {} as Record<K, THREE.InstancedMesh>
  private flags = {} as Record<K, THREE.InstancedBufferAttribute>
  private glow!: THREE.InstancedMesh
  private pool!: THREE.InstancedMesh
  private shade!: THREE.InstancedMesh
  private clock = 0
  /** people are still on the road, so the light stays red */
  hold = false
  /** true while people may cross */
  walk = false
  /** where the cars are, for whoever steps into the road */
  /** asked before a car is drawn: is it where its lane says? */
  jolt: ((c: Car, M: THREE.Matrix4, now: (typeof this.near)[number]) => void) | null = null
  near: { x: number; z: number; v: number; kind: K; long: number; ax: number; az: number; mine: boolean }[] = []
  /** is this spot inside something on wheels? `own` leaves out the one being driven */
  inside(x: number, z: number, own: boolean) {
    return this.near.some((c) => { if (own && c.mine) return false; const u = x - c.x, w = z - c.z; return Math.abs(u * c.ax + w * c.az) < c.long / 2 + 0.5 && Math.abs(w * c.ax - u * c.az) < SPEC[c.kind].track + 0.5 })
  }

  mine!: Drive
  static async make(level: (x: number, z: number) => number, mine: Drive) {
    const c = new Cars(); c.mine = mine; const models = await Traffic.models(['bus', 'minibus', 'taxi']), map = words()
    c.paths = LANES.map((l) => new Path(l.p, level, l.stop))
    const paint = new THREE.ShaderMaterial({ uniforms: { ...sky, ...afloat, map: { value: map } }, vertexShader: FLOAT + VERT, fragmentShader: FRAG, side: THREE.DoubleSide })
    const pane = new THREE.ShaderMaterial({ uniforms: { ...sky, ...afloat }, vertexShader: FLOAT + 'varying vec3 w, n; void main() { mat4 M = afloat( modelMatrix * instanceMatrix ); w = ( M * vec4( position, 1.0 ) ).xyz; n = mat3( M ) * normal; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: GLASS, transparent: true, depthWrite: false })
    const add = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); c.root.add(q); return q }
    for (const kind of ['bus', 'minibus', 'taxi'] as K[]) {
      const { n, axles, r, w } = SPEC[kind], g = models[kind].body.build(), co = new Float32Array(n * 3), f = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)
      for (let i = 0; i < n; i++) { const coat = COATS[i % 2]; co.set([coat.r, coat.g, coat.b], i * 3); f.setXY(i, i % 6, 0) }
      g.setAttribute('aCoat', new THREE.InstancedBufferAttribute(co, 3)); g.setAttribute('aCar', f); c.flags[kind] = f
      c.body[kind] = add(g, paint, n); c.glass[kind] = add(models[kind].glass.build(), pane, n); c.glass[kind].renderOrder = 6
      const wg = wheelOf(kind, r, w), m = n * axles.length * 2; wg.setAttribute('aCoat', new THREE.InstancedBufferAttribute(new Float32Array(m * 3), 3)); wg.setAttribute('aCar', new THREE.InstancedBufferAttribute(new Float32Array(m * 2), 2)); c.wheels[kind] = add(wg, paint, m)
    }
    const left: Record<K, number> = { bus: SPEC.bus.n, minibus: SPEC.minibus.n, taxi: SPEC.taxi.n - 1 }
    // share them out along the lanes, some way apart
    const order: K[] = []; for (let k = 0; order.length < SPEC.bus.n + SPEC.minibus.n + SPEC.taxi.n - 1; k++) for (const q of ['taxi', 'taxi', 'bus', 'taxi', 'minibus'] as K[]) if (left[q] > 0) { left[q]--; order.push(q) }
    const count: Record<K, number> = { bus: 0, minibus: 0, taxi: 0 }
    order.forEach((kind, j) => { const lane = j % LANES.length, row = Math.floor(j / LANES.length), n = Math.ceil(order.length / LANES.length); c.cars.push({ kind, i: count[kind]++, lane, s: ((row + 0.35 + 0.4 * ((j * 0.618) % 1)) / n) * c.paths[lane].long, v: 8, brake: 0 }) })
    c.cars.push({ kind: 'taxi', i: SPEC.taxi.n - 1, lane: -1, s: 0, v: 0, brake: 0 }) // the one to drive
    const lit = (n: number, flat: boolean) => {
      const g = new THREE.PlaneGeometry(1, 1); if (flat) g.rotateX(-Math.PI / 2)
      const m = new THREE.ShaderMaterial({ uniforms: { uDusk: sky.uDusk, t: sky.t, ...afloat }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: flat, polygonOffsetFactor: -4, polygonOffsetUnits: -40, fragmentShader: GLOW, vertexShader: flat
        ? 'varying vec2 q; varying vec4 k; attribute vec4 tint; void main() { q = uv * 2.0 - 1.0; k = tint; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }'
        : FLOAT + 'varying vec2 q; varying vec4 k; attribute vec4 tint; void main() { q = uv * 2.0 - 1.0; k = tint; mat4 M = afloat( modelMatrix * instanceMatrix ); vec4 m = M * vec4( 0.0, 0.0, 0.0, 1.0 ); vec3 ahead = normalize( vec3( M * vec4( 1.0, 0.0, 0.0, 0.0 ) ) ); k.rgb *= smoothstep( 0.0, 0.5, dot( ahead, normalize( cameraPosition - m.xyz ) ) ); vec4 v = viewMatrix * m; v.xy += ( uv - 0.5 ) * length( vec3( M[0] ) ); v.z += 0.25; gl_Position = projectionMatrix * v; }' })
      const t = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('tint', t); const q = add(g, m, n); q.renderOrder = 7; return q
    }
    // the dark underneath
    const sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    c.shade = add(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 q; void main() { vec2 a = smoothstep( vec2( 1.0 ), vec2( 0.62, 0.5 ), abs( q ) ); gl_FragColor = vec4( 0.0, 0.0, 0.0, a.x * a.y * 0.82 ); }' }), c.cars.length); c.shade.renderOrder = 1
    c.glow = lit(c.cars.length * 4, false); c.pool = lit(c.cars.length * 2, true)
    c.cars.forEach((_, i) => {
      const a = c.glow.geometry.attributes.tint as THREE.InstancedBufferAttribute, b = c.pool.geometry.attributes.tint as THREE.InstancedBufferAttribute
      for (let k = 0; k < 4; k++) a.setXYZW(i * 4 + k, ...(k < 2 ? [1.5, 1.25, 0.95, 0] : [1.0, 0.05, 0.03, 0]) as [number, number, number, number])
      b.setXYZW(i * 2, 0.34, 0.29, 0.21, 1); b.setXYZW(i * 2 + 1, 0.16, 0.012, 0.008, 1)
    })
    c.step(0.01, null)
    return c
  }

  private P = new THREE.Vector3(); private Q = new THREE.Vector3(); private M = new THREE.Matrix4(); private N = new THREE.Matrix4(); private X = new THREE.Vector3(); private Y = new THREE.Vector3(); private Z = new THREE.Vector3()
  /** What is in view, when that is known: a car nobody sees is driven on but not drawn. */
  sight: Sight | null = null
  private put: Record<K, number> = { bus: 0, minibus: 0, taxi: 0 }
  private lit = 0
  /** `man`: cars stop for him */
  step(dt: number, man: THREE.Vector3 | null) {
    this.put.bus = this.put.minibus = this.put.taxi = this.lit = 0
    this.clock = this.hold && this.clock > 40 ? this.clock : (this.clock + dt) % 44
    this.walk = this.clock > 28 && this.clock < 41
    const red = this.clock > 25, { P, Q, M, X, Y, Z } = this
    this.near.length = 0
    // left somewhere in the road and walked away from, the taxi goes back to its stand, or the street would wait behind it for ever
    if (!this.mine.driven && man && Math.hypot(man.x - this.mine.x, man.z - this.mine.z) > 120) { this.mine.x = -152; this.mine.z = 21.2; this.mine.a = Math.PI }
    const me = this.mine, about = man ? [{ x: man.x, z: man.z, r: 2.1 }] : []; about.push({ x: me.x, z: me.z, r: 2.7 })
    this.cars.forEach((c) => {
      const sp = SPEC[c.kind]
      if (c.lane < 0) {
        const k = Math.cos(me.a), s = Math.sin(me.a); c.s = me.rolled; c.v = me.speed; c.brake = me.driven ? me.brake : 0
        X.set(k, me.pitch, -s).normalize(); Z.set(s, -me.roll, k); Y.crossVectors(Z, X).normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z).setPosition(me.x, me.y + 0.02, me.z)
        this.near.push({ x: me.x, z: me.z, v: Math.abs(me.speed), kind: 'taxi', long: sp.long, ax: k, az: -s, mine: true })
        this.jolt?.(c, M, this.near[this.near.length - 1]); this.show(c, M, me.steer); return
      }
      const path = this.paths[c.lane], nose = c.s + sp.long / 2
      let gap = 1e9
      for (const o of this.cars) if (o !== c && o.lane === c.lane && o.s > c.s) gap = Math.min(gap, o.s - SPEC[o.kind].long / 2 - nose - 2.2)
      // Nathan Road's lane and the westward one run into one: there they keep behind each other
      if (c.lane === 4 || c.lane === 2) for (const q of this.cars) if (q.lane === 6 - c.lane) { const mine = path.long - c.s, his = this.paths[q.lane].long - q.s; if (mine < SHARED && his < mine) gap = Math.min(gap, mine - his - (SPEC[q.kind].long + sp.long) / 2 - 2.2) }
      // where lanes lie across each other, whoever is first goes first, and those going the same way may follow. The others wait at their stop line, not on the zebra
      CROSS.forEach((lanes, i) => {
        const w = lanes[c.lane], who = this.over[i]; if (!w) return
        const to = (i < 2 ? path.stops[c.lane === 2 ? 1 : 0] : w[0] - 3) - nose; if (to > 36 || nose - sp.long > w[1] + 1) { who.delete(c); return }
        if (who.has(c)) return
        let free = true; for (const side of who.values()) if (side !== w[2]) free = false
        if (to < -3.5 || (free && to < (c.v * c.v) / 4 + 5)) who.set(c, w[2]); else if (!free) gap = Math.min(gap, to)
      })
      if (red) for (const s of path.stops) if (s > nose - (c.v < 2.5 ? 3.5 : 1)) gap = Math.min(gap, s - nose)
      for (let k = 1; k < 5; k++) { path.at(nose + k * 2.2, P); if (about.some((q) => Math.hypot(P.x - q.x, P.z - q.z) < q.r)) { gap = Math.min(gap, (k - 1) * 2.2 - 0.6); break } }
      const want = gap > 60 ? sp.v : Math.min(sp.v, Math.sqrt(Math.max(0, gap) * 2 * 2.1)), a = THREE.MathUtils.clamp((want - c.v) * 2, -6, sp.acc)
      c.v = Math.max(0, c.v + a * dt); c.s += c.v * dt; c.brake += ((a < -0.4 || c.v < 0.3 ? 1 : 0) - c.brake) * Math.min(1, dt * 9)
      if (c.s > path.long - 2) { let first = 1e9; for (const o of this.cars) if (o !== c && o.lane === c.lane) first = Math.min(first, o.s); c.s = first > 20 ? 1 : path.long - 2; if (c.s > 2) c.v = 0 }
      path.at(c.s + sp.long * 0.3, P); path.at(c.s - sp.long * 0.3, Q)
      X.subVectors(P, Q).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X)
      const mid = P.add(Q).multiplyScalar(0.5); mid.y += 0.02
      M.makeBasis(X, Y, Z).setPosition(mid)
      this.near.push({ x: mid.x, z: mid.z, v: c.v, kind: c.kind, long: sp.long, ax: X.x, az: X.z, mine: false })
      this.jolt?.(c, M, this.near[this.near.length - 1]); this.show(c, M, 0)
    })
    for (const k of ['bus', 'minibus', 'taxi'] as K[]) { const n = this.put[k]; this.body[k].count = this.glass[k].count = n; this.wheels[k].count = n * SPEC[k].axles.length * 2; this.body[k].geometry.attributes.aCoat.needsUpdate = true; this.body[k].instanceMatrix.needsUpdate = this.glass[k].instanceMatrix.needsUpdate = this.wheels[k].instanceMatrix.needsUpdate = this.flags[k].needsUpdate = true }
    this.shade.count = this.lit; this.glow.count = this.lit * 4; this.pool.count = this.lit * 2
    this.shade.instanceMatrix.needsUpdate = this.glow.instanceMatrix.needsUpdate = this.pool.instanceMatrix.needsUpdate = true
  }
  /** Everything that belongs to one car, put where the car is. */
  private show(c: Car, M: THREE.Matrix4, steer: number) {
    const sp = SPEC[c.kind], N = this.N, [x0, y0, z0] = [M.elements[12], M.elements[13] + 1.5, M.elements[14]]
    if (this.sight && !this.sight.sees(x0, y0, z0, sp.long / 2 + 12)) return // its headlights reach further than itself
    const j = this.lit++
    if (!this.sight || this.sight.sees(x0, y0, z0, sp.long / 2 + 3)) {
      const i = this.put[c.kind]++, coat = COATS[c.i % 2]
      this.body[c.kind].geometry.attributes.aCoat.setXYZ(i, coat.r, coat.g, coat.b)
      this.body[c.kind].setMatrixAt(i, M); this.glass[c.kind].setMatrixAt(i, M); this.flags[c.kind].setXY(i, c.i % 6, 0.35 + 1.2 * c.brake)
      sp.axles.forEach((x, k) => [-1, 1].forEach((side, q) => { N.makeRotationZ(-c.s / sp.r); if (side < 0) N.premultiply(OVER); if (steer && !k) N.premultiply(TURN.makeRotationY(steer)); N.setPosition(x, sp.r, side * sp.track); this.wheels[c.kind].setMatrixAt((i * sp.axles.length + k) * 2 + q, N.premultiply(M)) }))
    }
      const h = sp.long / 2
      for (let k = 0; k < 4; k++) { const f = k < 2, s = k % 2 ? 1 : -1, l = f ? sp.lamp : sp.tail, z = f ? 1.5 : 0.7 + 0.5 * c.brake; N.makeScale(f ? z : -z, z, z).setPosition(f ? h : -h, l[1], s * l[0]); this.glow.setMatrixAt(j * 4 + k, N.premultiply(M)) }
      N.makeScale(sp.long * 1.12, 1, sp.track * 2 + 1.1).setPosition(0, 0.035, 0); this.shade.setMatrixAt(j, N.premultiply(M))
      N.makeScale(11, 1, 5).setPosition(h + 4.4, 0.05, 0); this.pool.setMatrixAt(j * 2, N.premultiply(M)); N.makeScale(4, 1, 3.4).setPosition(-h - 1, 0.06, 0); this.pool.setMatrixAt(j * 2 + 1, N.premultiply(M))
  }
}
