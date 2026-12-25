import * as THREE from 'three'
import type { Crowd, Person } from '../people'
import { Umbrella, plainUmbrella } from '../umbrella'
import { DAYLIGHT, NOISE, sky } from './light'
import { ease } from '../engine'
import { aside, blocks, double, outfit, WEAR, WIDE, type Dressed, type View } from '../aside'

/** Everybody else in the streets. The passengers from the train again, but walking: each body's steps are written
 * down once, bone by bone, as a picture, and the graphics card then moves as many of them as there are, each with a
 * pace, a phase and clothes of its own. Where they go is a net of straight lines laid over whatever can be walked on. */

const FRAMES = 64, FAR = 175
const CLOTH = ['#15171c', '#1c2436', '#15171c', '#8a1f24', '#1f4d46', '#20242c', '#c79a2e', '#5b6b80', '#3d2350', '#b9bfc6'].map((c) => new THREE.Color(c))

export interface Town { free(x: number, z: number): boolean; road(x: number, z: number): boolean; level(x: number, z: number): number }
interface Row { meshes: THREE.InstancedMesh[]; step: THREE.InstancedBufferAttribute; dye: THREE.InstancedBufferAttribute; clear: THREE.InstancedBufferAttribute }
interface Kind extends Row { held: THREE.Matrix4[]; bones: THREE.DataTexture; stride: number; size: number; slim?: Row }
interface Stroller { kind: number; x: number; z: number; y: number; heading: number; pace: number; phase: number; dye: number; to: number; from: number; side: number; shy: number; clear: number; tall: number; trip?: Trip; scare: number; flee: number; file: string; woman: boolean; turn: number; gone: boolean }

/** One pair of steps of this body, as a picture: a row for each moment, three dots for each bone. */
function steps(p: Person, pace: number) {
  let rig: THREE.SkinnedMesh | null = null
  p.root.traverse((o) => { if (!rig && o instanceof THREE.SkinnedMesh) rig = o })
  const mesh = rig as unknown as THREE.SkinnedMesh, sk = mesh.skeleton, n = sk.bones.length, data = new Float32Array(n * 3 * FRAMES * 2 * 4), m = p.move
  // written down twice: once with the arms swinging, once with an umbrella up, and where that is held
  const up = new Umbrella({ value: 1 }, '#fff'), held: THREE.Matrix4[] = []; p.root.add(up.root)
  m.face.still = true; m.gaze = new THREE.Vector3(0, 1.1, 5) // eyes on the way ahead, and open
  m.pos.set(0, 0, 0); m.heading = 0; m.speed = pace; p.size = 1; p.root.scale.setScalar(1)
  for (let i = 0; i < 90; i++) m.animate(1 / 60)
  let was = m.stride
  for (let i = 0; i < 2000 && m.stride >= was - 0.5; i++) { was = m.stride; m.animate(0.002) } // to the start of a pair
  let time = 0, k = 0
  was = m.stride
  const B = new THREE.Matrix4()
  while (k < FRAMES && time < 4) {
    if (m.stride >= k / FRAMES || m.stride < was - 0.5) {
      p.place(); p.root.updateMatrixWorld(true)
      const write = (row: number) => sk.bones.forEach((b, j) => { const e = B.multiplyMatrices(b.matrixWorld, sk.boneInverses[j]).elements, o = (row * n + j) * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = e[c * 4 + r] })
      write(k); up.hold(p); p.root.updateMatrixWorld(true); write(FRAMES + k); held.push(up.root.matrixWorld.clone())
      k++
      if (m.stride >= k / FRAMES) continue
    }
    was = m.stride; m.animate(0.002); time += 0.002
  }
  up.root.removeFromParent()
  const t = new THREE.DataTexture(data, n * 3, FRAMES * 2, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true
  return { t, held, stride: (pace * time * FRAMES) / (FRAMES - 1) }
}

const SKIN = `
  attribute vec4 skinIndex, skinWeight, aDye; attribute float aStep, aClear; uniform highp sampler2D uBones; uniform mat4 uBind; flat varying vec4 dye; flat varying float clear;
  mat4 bone_( float i, int f ) { int x = int( i + 0.5 ) * 3; vec4 a = texelFetch( uBones, ivec2( x, f ), 0 ), b = texelFetch( uBones, ivec2( x + 1, f ), 0 ), c = texelFetch( uBones, ivec2( x + 2, f ), 0 ); return transpose( mat4( a, b, c, vec4( 0.0, 0.0, 0.0, 1.0 ) ) ); }
  mat4 skin_() { int f = int( aStep ); return ( bone_( skinIndex.x, f ) * skinWeight.x + bone_( skinIndex.y, f ) * skinWeight.y + bone_( skinIndex.z, f ) * skinWeight.z + bone_( skinIndex.w, f ) * skinWeight.w ) * uBind; }
`

/** the two crossings by the end of Nathan Road, by way of the islands in the middle */
const ZEBRA: [number, number][][] = [[[74, -27.5], [74, -6.4], [83.2, -6.4], [83.2, 8.2]], [[134.4, -31.6], [134.4, -12], [124.6, -12], [124.6, 8]]]
interface Trip { path: [number, number][]; i: number; side: number; secs: number; end: number }

export class Strollers {
  /** somebody is on the road, so the cars wait */
  busy = false
  /** whoever is close by sets out across the road; a few from each side */
  cross(most = 7) {
    for (const line of ZEBRA) for (const path of [line, [...line].reverse()]) {
      const [x, z] = path[0], [u, v] = path[path.length - 1]; let end = -1, d = 14
      this.nodes.forEach(([p, q], i) => { const l = Math.hypot(p - u, q - v); if (l < d && this.ways[i].length) { d = l; end = i } })
      if (end < 0) continue
      const by = this.all.filter((w) => !w.trip && w.clear > 0.5).map((w) => ({ w, d: Math.hypot(w.x - x, w.z - z) })).filter((q) => q.d < 14).sort((a, b) => a.d - b.d)
      let n = 0
      for (const { w, d } of by) {
        if (n >= most) break
        let open = true; for (let k = 1; k < d && open; k++) open = this.town.free(w.x + ((x - w.x) * k) / d, w.z + ((z - w.z) * k) / d)
        if (open) { w.trip = { path: [[w.x, w.z], ...path], i: 1, side: ((n * 0.618) % 1) * 4.4 - 2.2, secs: 0, end }; n++ }
      }
    }
  }
  root = new THREE.Group()
  mats: THREE.MeshStandardMaterial[] = []
  private kinds: Kind[] = []
  private all: Stroller[] = []
  private nodes: [number, number][] = []
  private ways: number[][] = []
  private pool: number[] = []
  private women: boolean[] = []
  /** somebody has just jumped out of the way of his taxi; whoever says what they think of that takes it */
  yell: Stroller | null = null
  private was = new THREE.Vector3()
  /** those near enough for him to hear, to be asked for something to say */
  close(x: number, z: number) { return this.all.filter((w) => w.clear > 0.9 && Math.abs(w.x - x) < 3 && Math.abs(w.z - z) < 3).map((w) => ({ who: w, pos: w, woman: w.woman })) }
  height(w: { x: number; z: number }) { return this.all.includes(w as Stroller) ? (w as Stroller).y : null }
  private town: Town
  private shadow: THREE.InstancedMesh
  private seed = 5
  private brollies: THREE.InstancedMesh
  /** nobody walks through a flood */
  away = false

  /** a little at a time, so that the picture goes on moving meanwhile */
  static async make(crowd: Crowd, town: Town, count: number, box: [number, number, number, number], rest: () => Promise<unknown>) {
    const s = new Strollers(town, count)
    for (let i = 0; i < 8; i++) { s.women.push(crowd.people[i].woman); s.kinds.push(s.kind(crowd.people[i].twin(0).measure(), Math.ceil(count / 8))); await rest() }
    await s.net(box, rest); s.fill(count)
    return s
  }
  private constructor(town: Town, count: number) {
    this.town = town
    this.shadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 p; void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, 0.62 * exp( -dot( p, p ) / 0.055 ) * smoothstep( 0.55, 0.35, length( p ) ) ); }' }), Math.max(1, count))
    this.shadow.frustumCulled = false; this.shadow.renderOrder = 2; this.root.add(this.shadow)
    this.brollies = new THREE.InstancedMesh(plainUmbrella(), new THREE.ShaderMaterial({ uniforms: { ...sky }, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 w, n, c; varying vec2 q; void main() { c = instanceColor; q = uv; vec4 p = modelMatrix * instanceMatrix * vec4( position, 1.0 ); w = p.xyz; n = mat3( modelMatrix ) * mat3( instanceMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 w, n, c; varying vec2 q; ${NOISE} ${DAYLIGHT} void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( q.y < -0.5 ) { gl_FragColor = vec4( air( vec3( 0.16 ) * light( w, N ), w ), 1.0 ); return; }
        bool under = !gl_FrontFacing; vec3 up_ = N.y < 0.0 ? -N : N, a = c * ( 0.86 + 0.14 * smoothstep( 0.02, 0.06, abs( fract( q.x + 0.5 ) - 0.5 ) * q.y ) ); vec3 l = light( w, up_ ), r = reflect( -E, up_ );
        vec3 o = under ? a * ( l * 0.42 + lamps( w, vec3( 0.0, -1.0, 0.0 ) ) * 0.5 ) : a * l + ( heaven( vec3( r.x, abs( r.y ), r.z ) ) + lamps( w + r * 3.0, vec3( 0.0, 1.0, 0.0 ) ) * 0.5 ) * ( 0.05 + 0.5 * pow( 1.0 - max( dot( up_, E ), 0.0 ), 4.0 ) );
        gl_FragColor = vec4( air( o, w ), 1.0 ); }` }), count)
    this.brollies.setColorAt(0, new THREE.Color()); this.brollies.frustumCulled = false; this.brollies.count = 0; this.root.add(this.brollies)
  }
  private fill(count: number) {
    const room = this.ways.map((w, i) => (w.length ? i : -1)).filter((i) => i >= 0)
    for (let i = 0; i < count && room.length; i++) {
      // of a few places, the one furthest from the next one like them
      let from = room[0], far = -1
      for (let q = 0; q < 6; q++) { const n = room[Math.floor(this.r() * room.length)], [x, z] = this.nodes[n]; let d = 1e9; for (const o of this.all) if (o.kind === i % 8) d = Math.min(d, Math.hypot(o.x - x, o.z - z)); if (d > far) { far = d; from = n } }
      const to = this.ways[from][Math.floor(this.r() * this.ways[from].length)], k = this.r(), a = this.nodes[from], b = this.nodes[to]
      this.all.push({ kind: i % 8, x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: 0, heading: Math.atan2(b[0] - a[0], b[1] - a[1]), pace: 1.12 + this.r() * 0.36, phase: this.r(), dye: 0, to, from, side: 0.35 + this.r() * 0.5, shy: 0, clear: 1, tall: 0.95 + this.r() * 0.09, scare: 0, flee: 0, file: 'p', woman: this.women[i % 8], turn: 0, gone: false })
      const w = this.all[this.all.length - 1]; w.dye = outfit(w, this.all.slice(0, -1), i)
    }
    for (const s of this.all) s.y = this.town.level(s.x, s.z)
  }
  private r() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647 }

  private kind(p: Person, most: number): Kind {
    const pace = 1.3, { t, held, stride } = steps(p, pace), k: Kind = { held, bones: t, meshes: [], stride, size: 1, step: new THREE.InstancedBufferAttribute(new Float32Array(most), 1), dye: new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), clear: new THREE.InstancedBufferAttribute(new Float32Array(most), 1) }
    p.root.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return
      const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(o.geometry.attributes)) g.setAttribute(n, a as THREE.BufferAttribute)
      g.setIndex(o.geometry.index); g.setAttribute('aStep', k.step); g.setAttribute('aDye', k.dye); g.setAttribute('aClear', k.clear)
      const src = o.material as THREE.MeshStandardMaterial, m = src.clone() as THREE.MeshStandardMaterial, before = src.onBeforeCompile, bind = o.bindMatrix.clone()
      m.userData = src.userData
      m.onBeforeCompile = (s, r) => {
        before.call(src, s, r)
        delete s.uniforms.dye; delete s.uniforms.clear
        s.uniforms.uBones = { value: t }; s.uniforms.uBind = { value: bind }
        s.vertexShader = SKIN + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n mat4 sk_ = skin_(); dye = aDye; clear = aClear; objectNormal = mat3( sk_ ) * objectNormal;').replace('#include <project_vertex>', 'transformed = ( sk_ * vec4( transformed, 1.0 ) ).xyz;\n#include <project_vertex>')
        s.fragmentShader = s.fragmentShader.replace('uniform float clear, head', 'flat varying float clear; uniform float head').replace('uniform vec4 dye;', 'flat varying vec4 dye;')
      }
      m.customProgramCacheKey = () => 'stroll'
      const im = new THREE.InstancedMesh(g, m, most); im.frustumCulled = false; im.count = 0
      k.meshes.push(im); this.mats.push(m); this.root.add(im)
    })
    return k
  }

  /** For a slow graphics card: the same people again with about a fifth of the shapes, for those further off. Somebody of
   * eight thousand triangles thirty dots high costs it more than the whole street. Made the first time it is needed. */
  private asked = false
  private async thin() {
    // @ts-expect-error it comes without types
    const { MeshoptSimplifier: M } = await import('three/examples/jsm/libs/meshopt_simplifier.module.js'); await M.ready
    for (const k of this.kinds) {
      await new Promise(requestAnimationFrame)
      const most = k.step.count, own = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(most * n), n), row: Row = { meshes: [], step: own(1), dye: own(4), clear: own(1) }
      for (const m of k.meshes) {
        const p = m.geometry.attributes.position, at = new Float32Array(p.count * 3), all = Uint32Array.from(m.geometry.index!.array); for (let i = 0; i < p.count; i++) at.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
        const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(m.geometry.attributes)) g.setAttribute(n, a)
        g.setIndex(new THREE.BufferAttribute((M.simplify(all, at, 3, Math.floor(all.length / 15) * 3, 0.015, ['Permissive', 'Prune']) as [Uint32Array, number])[0], 1))
        g.setAttribute('aStep', row.step); g.setAttribute('aDye', row.dye); g.setAttribute('aClear', row.clear)
        const im = new THREE.InstancedMesh(g, m.material, most); im.frustumCulled = false; im.count = 0; im.visible = false; row.meshes.push(im); this.root.add(im)
      }
      k.slim = row
    }
  }

  /** Corners a few metres apart on open pavement, joined wherever the way between two is clear. */
  private async net([x0, x1, z0, z1]: [number, number, number, number], rest: () => Promise<unknown>) {
    let from = performance.now(); const pause = async () => { if (performance.now() - from > 7) { await rest(); from = performance.now() } }
    const { free, level } = this.town, S = 7, at = new Map<string, number>()
    const room = (x: number, z: number, by = 0.6) => { if (!free(x, z) || level(x, z) < 2.6) return false; for (let a = 0; a < 6.28; a += 0.785) if (!free(x + Math.cos(a) * by, z + Math.sin(a) * by)) return false; return true }
    for (let i = 0; x0 + i * S < x1; i++) { await pause(); for (let j = 0; z0 + j * S < z1; j++) for (let k = 0; k < 12; k++) {
      const x = x0 + (i + this.r()) * S, z = z0 + (j + this.r()) * S
      if (room(x, z)) { at.set(`${i},${j}`, this.nodes.length); this.nodes.push([x, z]); break }
    } }
    const clear = ([ax, az]: [number, number], [bx, bz]: [number, number]) => {
      const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.5); let was = level(ax, az)
      for (let q = 1; q <= n; q++) { const x = ax + ((bx - ax) * q) / n, z = az + ((bz - az) * q) / n, y = level(x, z); if (Math.abs(y - was) > 0.3 || !room(x, z, 0.3)) return false; was = y }
      return true
    }
    this.ways = this.nodes.map(() => [])
    for (const [key, a] of at) { await pause(); const [i, j] = key.split(',').map(Number); for (const [u, v] of [[1, 0], [0, 1], [1, 1], [1, -1], [2, 0], [0, 2]]) { const b = at.get(`${i + u},${j + v}`); if (b !== undefined && clear(this.nodes[a], this.nodes[b])) { this.ways[a].push(b); this.ways[b].push(a) } } }
    // small islands of pavement are left empty: whoever stood there would only go to and fro
    const seen = new Uint8Array(this.nodes.length)
    for (let i = 0; i < seen.length; i++) { if (seen[i]) continue; const isle = [i]; seen[i] = 1; for (let q = 0; q < isle.length; q++) for (const b of this.ways[isle[q]]) if (!seen[b]) { seen[b] = 1; isle.push(b) } if (isle.length < 7) for (const q of isle) this.ways[q] = [] }
    // most of them are on the pavements along the streets, by the shops
    this.nodes.forEach(([x, z], i) => { if (!this.ways[i].length) return; let by = false; for (let a = 0; a < 6.28 && !by; a += 0.785) by = this.town.road(x + Math.cos(a) * 6, z + Math.sin(a) * 6); for (let k = by ? 5 : 1; k--;) this.pool.push(i) })
  }
  get size() { return [this.nodes.length, this.ways.filter((w) => w.length).length, this.all.length] }

  private again(w: Stroller, eye: THREE.Vector3, fr: THREE.Frustum, ball: THREE.Sphere, him: THREE.Vector3 | null) {
    for (let i = 0; i < 24; i++) {
      const n = this.pool[Math.floor(this.r() * this.pool.length)]; if (n === undefined) return
      const [x, z] = this.nodes[n], d = Math.hypot(x - eye.x, z - eye.z); if (d > 76 || d < 7 || (d > 45 && this.r() < 0.55)) continue
      if (him && Math.hypot(x - him.x, z - him.z) < 6.5) continue
      if (this.all.some((o) => { const u = Math.abs(o.x - x), v = Math.abs(o.z - z); return (u < 2.2 && v < 2.2) || (i < 16 && o !== w && o.kind === w.kind && u < 16 && v < 16) })) continue
      const y = this.town.level(x, z); if (Math.abs(y - eye.y) > 60) continue
      ball.center.set(x, y + 0.9, z); const seen = fr.intersectsSphere(ball); if (seen && d < 38 && !this.fresh) continue
      w.from = n; w.to = this.ways[n][Math.floor(this.r() * this.ways[n].length)]; const [bx, bz] = this.nodes[w.to]
      w.x = x; w.z = z; w.y = y; w.heading = Math.atan2(bx - x, bz - z); w.clear = this.fresh ? 1 : 0; w.shy = w.turn = 0; w.gone = false; w.trip = undefined; w.dye = outfit(w, this.others_, n); return
    }
  }
  /** he has just been put somewhere else, so the street there is full from the first moment */
  private fresh = true
  private last = new THREE.Vector3(1e6, 0, 0)

  private M = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private p = new THREE.Vector3()
  private s = new THREE.Vector3()
  private fr = new THREE.Frustum()
  private ball = new THREE.Sphere(new THREE.Vector3(), 1.3)
  private view: View = { cx: 0, cz: 0, hx: 0, hz: 0, vx: 0, vz: 0 }
  private way = { x: 0, z: 0, side: 0 }
  private turns = 0
  /** these, and whoever else is about in clothes from the same shop */
  private others_: Dressed[] = this.all
  /** People who are not of this crowd, but should not be met twice either. */
  beside(list: Dressed[]) { this.others_ = [...this.all, ...list] }
  /** Two in the same clothes are coming towards each other: while nobody looks, one of them changes. One is looked at each time. */
  private change(eye: THREE.Vector3, fr: THREE.Frustum, ball: THREE.Sphere) {
    const w = this.all[this.turns = (this.turns + 1) % Math.max(1, this.all.length)]
    if (!w || Math.hypot(w.x - eye.x, w.z - eye.z) < 12) return
    ball.center.set(w.x, w.y + 0.9, w.z); if (!fr.intersectsSphere(ball) && double(w, this.others_, 40)) w.dye = outfit(w, this.others_, this.turns)
  }
  step(dt: number, cam: THREE.PerspectiveCamera, him: THREE.Vector3 | null, wide = 0.6) {
    const { M, q, p, s, fr, ball } = this, up = THREE.Object3D.DEFAULT_UP
    fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    this.fresh = this.last.distanceTo(cam.position) > 30; this.last.copy(cam.position)
    const most = this.all.length * [1, 0.75, 0.5, 0.3][ease.level] // fewer of them where the graphics card is slow
    if (ease.level && !this.asked) { this.asked = true; void this.thin().catch(() => {}) }
    const full = [1e9, 26, 20, 16][ease.level], n = this.kinds.map(() => 0), slim = [...n], wet = sky.uRain.value; let shadows = 0, dry = 0, who = 0; this.busy = false
    // which way his taxi is going, and how fast
    let sp = 0, vx = 0, vz = 0
    if (him && wide > 1 && dt > 0) { vx = him.x - this.was.x; vz = him.z - this.was.z; const l = Math.hypot(vx, vz); sp = l < 4 ? l / dt : 0; if (l > 0) { vx /= l; vz /= l } }
    // the space between the lens and him, for people to keep out of. Behind a wheel there is no such thing
    const eye = cam.position, view = this.view, way = this.way, walk = !!him && wide < 1 && Math.hypot(him.x - eye.x, him.z - eye.z) < 6
    if (walk) {
      const vx = dt > 0 ? (him.x - this.was.x) / dt : 0, vz = dt > 0 ? (him.z - this.was.z) / dt : 0, k = Math.hypot(vx, vz) < 6 ? Math.min(1, dt * 6) : 0
      view.cx = eye.x; view.cz = eye.z; view.hx = him.x; view.hz = him.z; view.vx += (vx - view.vx) * k; view.vz += (vz - view.vz) * k
    }
    this.change(eye, fr, ball)
    if (him) this.was.copy(him)
    for (const w of this.all) {
      // most have one with them, and put it up when it gets serious; each at a different moment
      const mine = (who++ * 0.618) % 1, up_ = mine < 0.78 ? THREE.MathUtils.smoothstep(wet, 0.12 + mine * 0.7, 0.3 + mine * 0.7) : 0
      const k = this.kinds[w.kind]
      { // the crowd stays where it is seen: whoever is far behind turns up again somewhere ahead
        const d = Math.hypot(w.x - cam.position.x, w.z - cam.position.z)
        if (d > 78) { ball.center.set(w.x, w.y + 0.9, w.z); if (d > 125 || !fr.intersectsSphere(ball)) this.again(w, cam.position, fr, ball, him) }
        else if (w.gone && w.clear < 0.03) this.again(w, cam.position, fr, ball, him) // left out of the picture: next seen somewhere else
      }
      const trip = w.trip, b = trip ? trip.path[trip.i] : this.nodes[w.to], a = trip ? trip.path[trip.i - 1] : this.nodes[w.from]
      if (trip && trip.i > 1 && trip.secs < 32) this.busy = true
      if (dt > 0) {
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, on = (w.x - a[0]) * ux + (w.z - a[1]) * uz
        if (sp > 2.5) {
          const rx = w.x - him!.x, rz = w.z - him!.z, far = rx * vx + rz * vz, by = rx * vz - rz * vx
          if (far > -1 && far < 2.5 + sp * 1.1 && Math.abs(by) < 2.7 && w.clear > 0.5) { if (w.scare <= 0) { const s = by < 0 ? -1 : 1; w.flee = Math.atan2(vz * s, -vx * s); this.yell = w } w.scare = 0.75 }
        }
        if (w.scare > 0) { // out of the way, whichever side is nearer, as long as there is ground to run on
          w.scare -= dt; const turn = Math.atan2(Math.sin(w.flee - w.heading), Math.cos(w.flee - w.heading)); w.heading += THREE.MathUtils.clamp(turn, -11 * dt, 11 * dt)
          const v = 4.4 * dt, go = (a: number) => { const x = w.x + Math.sin(a) * v, z = w.z + Math.cos(a) * v; if (!this.town.free(x, z) || Math.abs(this.town.level(x, z) - w.y) > 0.6) return false; w.x = x; w.z = z; w.flee = a; return true }; w.phase = (w.phase + (v * 0.72) / (k.stride * w.tall)) % 1
          void (go(w.flee) || go(w.flee + 0.8) || go(w.flee - 0.8) || go(w.flee + Math.PI))
        } else {
        // along the line, a little to its left, and round him if he is in the way
        let shy = 0
        if (him) { const hx = him.x - w.x, hz = him.z - w.z, near = Math.hypot(hx, hz), ahead = hx * ux + hz * uz; if (!walk && near < 4 && ahead > -0.4) shy = (hx * uz - hz * ux > 0 ? -1 : 1) * 1.7 * (1 - near / 4) }
        w.shy += (shy - w.shy) * Math.min(1, dt * 4)
        const off = (trip ? trip.side : Math.min(w.side, 0.5)) + w.shy, t = Math.min(l, on + 1.6), gx = a[0] + ux * t + uz * off, gz = a[1] + uz * t - ux * off
        let want = Math.atan2(gx - w.x, gz - w.z), go = trip ? Math.max(w.pace, 1.4) + 0.5 : w.pace, dodge = false
        if (walk && Math.abs(w.x - him.x) < 15 && Math.abs(w.z - him.z) < 15 && Math.abs(w.y - him.y) < 3) {
          way.side = w.turn
          for (const by of [WIDE, 1.1]) {
            if (!aside(w.x, w.z, Math.sin(want) * go, Math.cos(want) * go, view, way, by)) break
            const l = Math.hypot(way.x, way.z) || 1; if (!this.town.free(w.x + (way.x / l) * 0.6, w.z + (way.z / l) * 0.6)) { way.side = 0; continue }
            want = Math.atan2(way.x, way.z); go = l; dodge = true; break
          }
          w.turn = way.side
        }
        const turn = Math.atan2(Math.sin(want - w.heading), Math.cos(want - w.heading)), quick = dodge ? 4.5 : 2.4; w.heading += THREE.MathUtils.clamp(turn, -quick * dt, quick * dt)
        let v = go * (0.45 + 0.55 * Math.max(0, Math.cos(turn))) * dt
        const nx = w.x + Math.sin(w.heading) * v, nz = w.z + Math.cos(w.heading) * v
        if (dodge && !(this.town.free(nx, nz) && Math.abs(this.town.level(nx, nz) - w.y) < 0.6)) v = 0; else { w.x = nx; w.z = nz } // not through a wall for it
        w.phase = (w.phase + v / (k.stride * w.tall)) % 1
        }
        if (him && Math.abs(him.y - w.y) < 3) { const hx = w.x - him.x, hz = w.z - him.z, l = Math.hypot(hx, hz) || 1; if (l < wide) { w.x += (hx / l) * (wide - l); w.z += (hz / l) * (wide - l) } } // nobody walks through him, or through his taxi
        // the ground under somebody far away is looked up one time in four
        const near = Math.abs(w.x - eye.x) < 40 && Math.abs(w.z - eye.z) < 40
        if (near || ((who + this.turns) & 3) === 0) w.y += (this.town.level(w.x, w.z) - w.y) * Math.min(1, dt * (near ? 12 : 40))
        if (trip) {
          trip.secs += dt; if (on > l - 0.9 || trip.secs > 60) { trip.i++; if (trip.i >= trip.path.length || trip.secs > 60) { w.trip = undefined; w.from = w.to = trip.end } }
        } else if (on > l - 1.3) { // on to the next corner, sooner straight ahead than back
          const from = w.to, all = this.ways[from]; let best = w.from, most = -9
          for (const c of all) { const m = this.nodes[c], cx = m[0] - b[0], cz = m[1] - b[1], score = (cx * ux + cz * uz) / (Math.hypot(cx, cz) || 1) + this.r() * 1.3 - (c === w.from ? 1.5 : 0); if (score > most) { most = score; best = c } }
          w.from = from; w.to = best
        }
      }
      const d = Math.hypot(w.x - cam.position.x, w.z - cam.position.z, (w.y + 1.4 - cam.position.y) * 1.0)
      ball.center.set(w.x, w.y + 0.9, w.z); const seen = fr.intersectsSphere(ball)
      // in the way after all: out of it at once, and for good
      if (seen && !w.gone && (d < 1.1 || (walk && d < 7 && blocks(w.x, w.z, view)))) w.gone = true
      const to = this.away || w.gone || d > FAR || who > most ? 0 : 1; w.clear += THREE.MathUtils.clamp(to - w.clear, -dt * 10, dt * (d < 30 ? 10 : 4))
      if (w.clear < 0.03 || !seen) continue
      const row = (d > full && k.slim) || k, i = row === k ? n[w.kind]++ : slim[w.kind]++
      M.compose(p.set(w.x, w.y, w.z), q.setFromAxisAngle(up, w.heading), s.setScalar(w.tall)); for (const m of row.meshes) m.setMatrixAt(i, M)
      const f = Math.floor(w.phase * FRAMES) % FRAMES
      if (up_ > 0.02 && w.clear > 0.5) { this.brollies.setMatrixAt(dry, M.multiply(k.held[f]).scale(s.set(0.12 + 0.88 * up_, 1, 0.12 + 0.88 * up_))); this.brollies.setColorAt(dry++, CLOTH[Math.floor(mine * 97) % CLOTH.length]) }
      const c = WEAR[w.dye]; row.step.setX(i, f + (up_ > 0.02 ? FRAMES : 0)); row.dye.setXYZW(i, c[0], c[1], c[2], c[3]); row.clear.setX(i, w.clear)
      if (w.clear > 0.9 && d < 90) { p.y += 0.02; this.shadow.setMatrixAt(shadows++, M.compose(p, q.identity(), s.setScalar(1))) }
    }
    this.kinds.forEach((k, i) => { for (const [q, c] of [[k, n[i]], [k.slim, slim[i]]] as [Row | undefined, number][]) { if (!q) continue; for (const m of q.meshes) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true } q.step.needsUpdate = q.dye.needsUpdate = q.clear.needsUpdate = true } })
    this.brollies.count = dry; this.brollies.visible = dry > 0; this.brollies.instanceMatrix.needsUpdate = true; if (this.brollies.instanceColor) this.brollies.instanceColor.needsUpdate = true
    this.shadow.count = shadows; this.shadow.visible = shadows > 0; this.shadow.instanceMatrix.needsUpdate = true
  }
}
