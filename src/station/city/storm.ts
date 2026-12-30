import * as THREE from 'three'
import { compiled } from '../compiled.ts'
import type { Pose } from '../engine'
import { course, CREST, EBB, FIRST, gale, SIGNALS, stage, STRIKES, SURGE, THEN, WHOLE, type Shape } from './gale'
import { DAYLIGHT, NOISE, sky } from './light'
import { along } from './route'
import type { Rain } from './rain'
import type { Wave } from './wave'

/** A typhoon over the harbour front, from the Standby Signal No. 1 to the Hurricane Signal No. 10 and down again, with its eye
 * passing over. The water is worked out with the shallow water equations: the sea that rises, the waves that come in on it and
 * the wind's drag (swe.ts). Everything else here is staged round it. */

/** What it needs of the city, all of which it puts back as it was. */
export interface Stage { root: THREE.Group; hour: number; pour: number; still: boolean; weather: Rain; boats: { root: THREE.Object3D }; wave: Wave | null; surge(high: number): void; tall(x: number, z: number): number; level(x: number, z: number): number }

const { lerp, clamp } = THREE.MathUtils
/** The mast stands where the signals were hoisted for the ships in the harbour: at the Tsim Sha Tsui police station. */
const MAST = { x: -148, z: -40, tall: 17 }
const VERT = 'varying vec3 w, n; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }'
const paint = (r: number, g: number, b: number, side: THREE.Side = THREE.FrontSide) => new THREE.ShaderMaterial({ side, uniforms: { ...sky, a: { value: new THREE.Vector3(r, g, b) }, uLit: { value: new THREE.Vector3() } }, vertexShader: VERT,
  fragmentShader: `varying vec3 w, n; uniform vec3 a, uLit; ${NOISE} ${DAYLIGHT} void main() { vec3 N = normalize( n ); if ( dot( N, cameraPosition - w ) < 0.0 ) N = -N; gl_FragColor = vec4( air( a * light( w, N ) + uLit, w ), 1.0 ); }` })

/** The signals as they were hoisted, two metres across, each made of two flat shapes through one another so that it looks the same from every side. */
function shape(of: Shape, black: THREE.Material) {
  const box = (w: number, h: number, y = 0) => [[-w, y - h], [w, y - h], [w, y + h], [-w, y + h]], tri = (y: number, up: number, h = 1) => [[-1, y], [1, y], [0, y + up * h]]
  const parts: number[][][] = { T: [box(1, 0.33, 0.7), box(0.33, 0.9, -0.1)], upsideT: [box(1, 0.33, -0.7), box(0.33, 0.9, 0.1)], up2: [tri(-1.05, 1, 1.05), tri(0, 1, 1.05)], down: [tri(0.8, -1, 1.6)], glass: [tri(1, -1), tri(-1, 1)], cross: [box(1.05, 0.35), box(0.35, 1.05)] }[of]
  const g = new THREE.Group()
  for (const p of parts) { const e = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.08, bevelEnabled: false }).translate(0, 0, -0.04); for (const a of [0, Math.PI / 2]) { const m = new THREE.Mesh(e, black); m.rotation.y = a; g.add(m) } }
  return g
}
const LAMP: Record<string, THREE.Vector3> = { w: new THREE.Vector3(5, 4.6, 3.8), g: new THREE.Vector3(0.4, 6, 2.6), r: new THREE.Vector3(7, 0.5, 0.25) }
/** A mast with a yard, as in the Observatory's photographs: the signal hangs from the yard, the lamps of the night signal sit on the mast. */
class Mast {
  root = new THREE.Group()
  private shapes = new Map<string, THREE.Group>()
  private hung = new THREE.Group()
  private lamps: THREE.Vector3[] = []
  constructor(y: number) {
    const iron = paint(0.16, 0.15, 0.14), black = paint(0.012, 0.012, 0.013), rod = (r: number, l: number, m = iron) => new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, l, 8), m)
    const add = (o: THREE.Object3D, x: number, h: number, z = 0) => { o.position.set(x, h, z); this.root.add(o); return o }, T = MAST.tall
    add(rod(0.13, T), 0, T / 2); add(rod(0.06, 3.4), 1.3, T - 3.5).rotation.z = Math.PI / 2 - 0.5
    for (const [x, z] of [[5, 3], [-5, 3], [0, -6]]) { const l = Math.hypot(x, z, T * 0.8), g = rod(0.018, l); g.position.set(x / 2, T * 0.4, z / 2); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-x, T * 0.8, -z).normalize()); this.root.add(g) }
    for (let i = 0; i < 3; i++) { const m = paint(0.1, 0.1, 0.1); add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), m), -0.32, T - 0.8 - i * 1.7); add(rod(0.05, 0.4), -0.15, T - 1.1 - i * 1.7); this.lamps.push(m.uniforms.uLit.value as THREE.Vector3) }
    for (const [k, q] of Object.entries(SIGNALS)) { const o = shape(q.shape, black); this.shapes.set(k, o); this.hung.add(o) }
    this.root.add(this.hung); this.root.position.set(MAST.x, y, MAST.z)
  }
  /** which signal, how far up it is, and the wind it swings in */
  set(which: string, k: number, wind: number) {
    const t = sky.t.value, { x, y } = gale.uBlow.value; for (const [id, o] of this.shapes) o.visible = id === which
    this.hung.position.set(2.75 + 0.8 * wind * x + 0.3 * wind * Math.sin(t * 2.1), lerp(1.4, MAST.tall - 4.6, k), 0.8 * wind * y); this.hung.rotation.set(0.5 * wind * y + 0.2 * wind * Math.sin(t * 3.3), 0.4 * wind * Math.sin(t * 1.7), -0.4 * wind * x + 0.18 * wind * Math.sin(t * 2.7))
    this.lamps.forEach((lit, i) => { const c = SIGNALS[which]?.lamps[i]; if (c) lit.copy(LAMP[c]).multiplyScalar(clamp((k - 0.7 - i * 0.07) * 9, 0, 1)); else lit.set(0, 0, 0) })
  }
}

/** A stroke of lightning: a crooked ribbon with branches, from the clouds down to the hills across the water. */
function stroke(seed: number) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, p: number[] = []
  const run = (x: number, y: number, end: number, wide: number, lean: number, deep: number) => {
    while (y > end) {
      const step = 16 + r() * 34, u = x + (r() - 0.5) * step * 1.5 + lean * step, v = y - step, w = wide * (0.7 + 0.5 * r())
      p.push(x - wide, y, 0, x + wide, y, 0, u - w, v, 0, u - w, v, 0, x + wide, y, 0, u + w, v, 0)
      if (deep < 2 && r() < 0.17) run(u, v, v - (y - end) * (0.2 + 0.35 * r()), wide * 0.45, (r() < 0.5 ? -1 : 1) * (0.5 + r()), deep + 1)
      x = u; y = v
    }
  }
  run(0, 1150, 5, 4.2, (r() - 0.5) * 0.4, 0)
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
}

/** Leaves torn off the trees and sheets of newspaper, tumbling by. They live in a box that goes along with the camera, like the rain. */
function litter(n: number) {
  const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = (i * 0.61803 + ((i * 7919) % 101) / 101) % 1
  g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.setAttribute('uv', plane.attributes.uv); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...sky, uGale: gale.uGale, uBlow: gale.uBlow }, vertexShader: `attribute vec4 seed; uniform float uGale; uniform vec2 uBlow; varying float leaf; varying vec3 c; varying vec2 q; ${NOISE} ${DAYLIGHT.replaceAll('gl_FragCoord.xy', 'vec2( 0.0 )')}
    void main() { vec3 size = vec3( 46.0, 15.0, 46.0 ), p = seed.xyz * size; float v = 11.0 + 9.0 * seed.w; p += vec3( uBlow.x * v * t, 1.6 * sin( t * ( 1.0 + seed.w ) + seed.x * 9.0 ), uBlow.y * v * t ); p = mod( p - cameraPosition, size ) - size * 0.5 + cameraPosition;
      float a = t * ( 7.0 + 8.0 * seed.x ) + seed.y * 6.0, b = t * ( 5.0 + 6.0 * seed.z ), d = distance( p, cameraPosition ), here = step( tall( p.xz, 0.0 ) + 0.1, p.y ) * smoothstep( 2.5, 4.0, d ) * step( seed.w, uGale * 1.6 - 0.6 ); q = uv - 0.5;
      leaf = step( seed.y, 0.88 ); vec2 k = position.xy * ( leaf > 0.5 ? vec2( 0.07 + 0.09 * seed.z ) : vec2( 0.30, 0.21 ) ); vec3 e = vec3( k.x * cos( a ), k.x * sin( a ) * cos( b ) + k.y * sin( b ), k.y * cos( b ) - k.x * sin( a ) * sin( b ) );
      c = ( leaf > 0.5 ? mix( vec3( 0.09, 0.13, 0.04 ), vec3( 0.20, 0.14, 0.06 ), seed.x ) : vec3( 0.95, 0.92, 0.82 ) * ( 0.75 + 0.25 * cos( a * 2.0 ) ) ) * ( heaven( vec3( 0.0, 1.0, 0.0 ) ) * 1.2 + lamps( p, vec3( 0.0 ) ) + 0.01 ); gl_Position = here > 0.5 ? projectionMatrix * viewMatrix * vec4( p + e, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 ); }`,
    fragmentShader: 'varying vec3 c; varying vec2 q; varying float leaf; void main() { if ( leaf > 0.5 && abs( q.y ) > 0.32 * sqrt( max( 0.0, 1.0 - 4.0 * q.x * q.x ) ) ) discard; gl_FragColor = vec4( c, 1.0 ); }' }))
  m.frustumCulled = false; return m
}
/** Somebody's umbrella, inside out. */
function umbrella() {
  const p: number[] = [], P = (i: number, r: number, y: number) => [Math.cos(i * 0.7854) * r, y + (i % 2 ? 0.03 : 0), Math.sin(i * 0.7854) * r]
  for (let i = 0; i < 8; i++) p.push(0, 0, 0, ...P(i, 0.36, 0.06), ...P(i + 1, 0.36, 0.06), ...P(i, 0.36, 0.06), ...P(i, 0.62, 0.34), ...P(i + 1, 0.36, 0.06), ...P(i + 1, 0.36, 0.06), ...P(i, 0.62, 0.34), ...P(i + 1, 0.62, 0.34))
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals()
  const o = new THREE.Group(), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 5), paint(0.05, 0.05, 0.05)); stick.position.y = -0.4; o.add(new THREE.Mesh(g, paint(0.42, 0.03, 0.03, THREE.DoubleSide)), stick); o.scale.setScalar(1.15); return o
}

/** A sheet of the red, white and blue cloth that covers half the building sites and market stalls of Hong Kong. */
function cloth() {
  const g = new THREE.PlaneGeometry(2.6, 1.7, 16, 10)
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...sky }, vertexShader: 'uniform float t; varying vec3 w, n; varying vec2 u; void main() { u = uv; vec3 p = position; p.z += 0.28 * sin( p.x * 3.1 + t * 11.0 ) * ( 0.4 + uv.x ) + 0.16 * sin( p.y * 4.7 - t * 14.0 + p.x ); p.y += 0.12 * sin( p.x * 2.0 + t * 8.0 ); w = ( modelMatrix * vec4( p, 1.0 ) ).xyz; n = mat3( modelMatrix ) * vec3( -0.6 * cos( p.x * 3.1 + t * 11.0 ), -0.4 * cos( p.y * 4.7 - t * 14.0 + p.x ), 1.0 ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
    fragmentShader: `varying vec3 w, n; varying vec2 u; ${NOISE} ${DAYLIGHT} void main() { vec3 N = normalize( n ); if ( dot( N, cameraPosition - w ) < 0.0 ) N = -N; float k = fract( u.x * 5.0 ); vec3 a = k < 0.30 ? vec3( 0.50, 0.03, 0.04 ) : k < 0.45 || k > 0.85 ? vec3( 0.62 ) : k < 0.75 ? vec3( 0.03, 0.10, 0.42 ) : vec3( 0.62 ); gl_FragColor = vec4( air( a * light( w, N ) * 1.2, w ), 1.0 ); }` }))
  return m
}

/** where each of them comes down, to be in the picture just then */
const FAR = [[1900, 260], [1500, -1500], [-1900, 300], [-1800, 520], [-1800, 480], [-1900, 200], [-1900, 60]]
const FLIGHT = 4.4, ROOFS = 64

export class Storm {
  root = new THREE.Group()
  on = false
  /** seconds since it began; stays where it ended */
  time = 0
  private c: Stage
  private was: { hour: number; pour: number } | null = null
  private mast: Mast | null = null
  private bolts: THREE.Mesh[] = []
  private leaves: THREE.Mesh | null = null
  private brolly: THREE.Object3D | null = null
  private cloth: THREE.Object3D | null = null
  private dry = 0
  private struck = -1
  /** the camera is the storm's, also after it is over, until the visitor goes back */
  shown = false
  private from: Pose | null = null
  private hidden = false
  /** thunder, a moment after each stroke */
  onFlash = () => {}
  constructor(c: Stage) { this.c = c; this.root.visible = false }
  get stage() { return stage(this.time) }
  /** the signal that is up, or '' */
  get signal() { return course(this.time).signal }
  /** 0 to 1: how wet the ground is, also for a while after the rain */
  get wet() { return this.dry }
  /** what part of the waterfront the water has reached */
  get reached() { return this.c.wave?.reached ?? 0 }
  /** the wind, 0 to 1, for whoever makes its sound */
  get wind() { return gale.uGale.value }

  private make() {
    if (this.mast) return
    this.mast = new Mast(this.c.tall(MAST.x, MAST.z)); this.leaves = litter(150); this.brolly = umbrella(); this.cloth = cloth()
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float k; void main() { gl_FragColor = vec4( vec3( 9.0, 10.0, 14.0 ) * k, 1.0 ); }' })
    this.bolts = [5, 77, 1234].map((s) => { const b = new THREE.Mesh(stroke(s), m); b.frustumCulled = false; b.visible = false; return b })
    this.root.add(this.mast.root, this.leaves, this.brolly, this.cloth, ...this.bolts); this.root.traverse((o) => { o.frustumCulled = false }); if (!this.root.parent) this.c.root.add(this.root)
  }
  private warmed = false
  /** While the wave's card is open: everything the storm will show is drawn once where nobody sees it, or the picture would stand still for half a second each time something new comes by. */
  async warm(r: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene) {
    if (this.warmed || !this.c.wave) return
    this.warmed = true; this.make()
    const to = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }), { root } = this.c.wave, all = [...this.root.children, ...root.children.filter((o) => o instanceof THREE.Points)]
    const into = (f: () => void) => { const was = r.getRenderTarget(), tone = r.toneMapping; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(to); try { f() } finally { r.setRenderTarget(was); r.toneMapping = tone } }
    const built: Promise<unknown>[] = []; into(() => { for (const o of all) built.push(compiled(r, o, camera, scene)) }); await Promise.all(built)
    for (const o of all) {
      await new Promise((done) => setTimeout(done, 40))
      const hidden: THREE.Object3D[] = []; o.traverse((q) => { if (!q.visible) { q.visible = true; hidden.push(q) } })
      into(() => r.render(o, camera)); for (const q of hidden) q.visible = false
    }
    to.dispose()
  }
  /** `from` is what is in the picture now: the camera flies on from there. */
  start(from: Pose) {
    const { c } = this; c.surge(0); if (!c.wave) return
    c.wave.blow(() => this.end()) // whatever ends the wave ends the storm: another wall, Escape, the taxi
    this.make(); this.was = { hour: c.hour, pour: c.pour }; this.on = true; this.time = 0; this.struck = -1; gale.uBlow.value = FIRST; gale.uGale.value = 0; this.root.visible = true; this.shown = true; this.from = from
  }
  /** The weather and the light go back to what they were; the wind dies down by itself in a second or two. */
  private end() {
    if (!this.on) return
    const { c, was } = this; this.on = false; c.weather.storm = null
    if (was) { c.hour = was.hour; c.pour = was.pour } this.was = null
    for (const b of this.bolts) b.visible = false
    this.root.visible = false
  }
  /** everything at once as before, for when the picture is cut */
  clear() { this.c.wave?.stop(); this.end(); this.shown = false; for (const u of [gale.uGale, gale.uMore, gale.uScud, gale.uOut, gale.uEye]) u.value = 0; this.dry = 0; this.boats(true) }
  /** The light show over the harbour does not run in a typhoon: its beams fade as the wind gets up. */
  dims(o: THREE.Object3D) { o.traverse((m) => { const u = ((m as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms; if (u?.uDusk) u.uDusk = this.beams }) }
  private beams = { value: 0 }
  private boats(show: boolean) { if (this.hidden === !show) return; this.hidden = !show; this.c.boats.root.visible = show }

  /** Before the wave takes its step. */
  step(dt: number) {
    const { c } = this, g = gale.uGale; this.beams.value = sky.uDusk.value * (1 - Math.min(1, Math.max(g.value * 6, gale.uEye.value)))
    if (!this.on) {
      if (g.value || gale.uEye.value || gale.uOut.value) { g.value = Math.max(0, g.value - dt / 1.5); gale.uEye.value = Math.max(0, gale.uEye.value - dt); gale.uOut.value = Math.max(0, gale.uOut.value - dt); this.drift(dt) }
      if (this.hidden && (!c.wave || c.wave.state === 'off')) this.boats(true)
      this.dry = Math.max(0, this.dry - dt / 14)
      if (!g.value && !sky.uRain.value) gale.uScud.value = gale.uMore.value = 0
      return
    }
    const t = (this.time = Math.min(WHOLE, this.time + Math.min(dt, 0.1))), q = course(t), wave = c.wave!
    gale.uBlow.value = q.turned ? THEN : FIRST; g.value = q.blow; gale.uOut.value = q.out; gale.uEye.value = q.eye; this.drift(dt)
    c.pour = q.rain ? 1 : 0; c.hour = Math.max(this.was!.hour, t > 1.5 && t < 60 ? (q.eye > 0.2 ? 0.95 : 0.8) : 0); this.dry = Math.max(sky.uRain.value, q.wet * Math.min(1, t / 8))
    c.weather.storm = c.still ? 0 : q.light * 0.8
    if (t > 8 && wave.state === 'held') { wave.go(); this.boats(false) } // the ferries are in the typhoon shelters by now
    if (wave.state === 'gone') wave.force(SURGE * q.rise, CREST * q.crest, q.blow)
    if (wave.state === 'off' && this.hidden) this.boats(true)
    this.mast!.set(q.signal, q.hoist, q.blow); this.leaves!.visible = q.blow > 0.4
    const n = STRIKES.findLastIndex((s) => t >= s)
    if (n !== this.struck) { this.struck = n; if (n >= 0 && !c.still) this.onFlash() }
    this.bolts.forEach((b, i) => { b.visible = !c.still && n >= 0 && n % 3 === i && q.light > 0.02; if (b.visible) { const [x, z] = FAR[n]; b.position.set(x, 0, z); b.rotation.y = Math.atan2(-60 - x, 180 - z) } })
    ;(this.bolts[0].material as THREE.ShaderMaterial).uniforms.k.value = q.light
    this.fly(t)
    if (t >= EBB && wave.state === 'gone') wave.ebb(true)
    if (t >= WHOLE) this.end()
  }
  private drift(dt: number) { gale.uMore.value += dt * 0.9 * gale.uGale.value; gale.uScud.value += dt * 0.16 * gale.uGale.value }
  /** what somebody has lost, carried by with the wind: `s` is when, x and z from where */
  private fly(t: number) {
    const past = (o: THREE.Object3D, list: [number, number, number, number][], fast: number, high: number) => {
      const p = list.find(([s, , , l]) => t > s && t < s + l); o.visible = !!p; if (!p) return
      const [s, a, b] = p, k = (t - s) * fast, { x: dx, y: dz } = gale.uBlow.value, x = a + dx * k, z = b + dz * k, y = Math.max(this.c.level(x, z), 3.5)
      o.position.set(x, y + high + 2.4 * Math.abs(Math.sin(t * 1.9)) + k * 0.03, z); o.rotation.set(t * 4.1, t * 2.3, t * 3.7)
    }
    past(this.brolly!, [[14.2, -186, -62, 4], [33.6, -120, 200, 5], [45, 6, 184, 5]], 12, 1)
    past(this.cloth!, [[16.4, -190, -104, 3], [36.2, -140, 200, 5], [47.6, -20, 178, 5]], 10, 3.2); if (this.cloth!.visible) this.cloth!.rotation.set(0.5 * Math.sin(t * 2.2), t * 0.9, 0.6 * Math.sin(t * 1.7))
  }
  shot(orbit: number, tilt: number): Pose {
    const still = this.c.still, s = still ? (this.time < 10 ? 5 : this.time < 27.5 ? 26 : this.time < 56 ? 36 : 66) : this.time, { p, t, fov } = along(s), dx = t[0] - p[0], dz = t[2] - p[2], c = Math.cos(orbit), n = Math.sin(orbit)
    const g = still ? 0 : gale.uGale.value, T = sky.t.value, shake = (a: number, b: number) => g * (Math.sin(T * a + b) + 0.6 * Math.sin(T * a * 2.3 + b * 2)) * 0.035
    const P: Pose = { p: [p[0] + shake(5.1, 0), p[1] + tilt * 30 + shake(6.3, 2), p[2]], t: [p[0] + dx * c + dz * n + shake(4.3, 1) * 6, t[1] + shake(5.7, 3) * 4, p[2] - dx * n + dz * c], fov }
    // the way there goes over the roofs: up, across, down
    const k = this.time / FLIGHT, f = this.from; if (k >= 1 || !f || still) return P
    const soft = (v: number) => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u) }, e = soft(k), over = soft((k - 0.25) / 0.5), end = k < 0.5 ? f.p : P.p, high = Math.max(ROOFS, end[1])
    return { p: [lerp(f.p[0], P.p[0], over), end[1] + (high - end[1]) * soft(Math.min(k, 1 - k) / 0.36), lerp(f.p[2], P.p[2], over)], t: P.t.map((v, i) => lerp(f.t[i], v, e)) as [number, number, number], fov: lerp(f.fov ?? 50, fov, e) }
  }
}
