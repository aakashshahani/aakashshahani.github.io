import * as THREE from 'three'
import type { Engine } from './engine'
import { Big } from './city/big/big'
import { Blocks } from './city/blocks'
import { sky } from './city/light'
import { beams, panels } from './city/panels'
import { show, Shows } from './city/shows'

/** Both shores of the real harbour, for the ferry: the big map (city/big) and
 * the streets of the harbour front, in their far look, behind her. Both are the open 3D map the walk round the city is
 * made from. It is put in the harbour's own frame (+x is west, -z is south, from the promenade), so the water, the
 * other boats and the way across go on as they were; what the harbour makes up itself is hidden for the crossing. */

/** the promenade's place on the map, and how high the map's water stands over the harbour's */
const HERE = { x: 376, z: 179 }, RISE = 1.25 + 2.4
/** the harbour draws its far shore nearer than it is: this puts a thing back where it stands */
const TRUE = 1 / 0.68

export class Crossing {
  root = new THREE.Group()
  private sets: Blocks[]
  private big: Big
  private eye = { value: new THREE.Vector3() }
  private home = { value: new THREE.Matrix4() }
  private cam = new THREE.PerspectiveCamera()
  private hidden: THREE.Object3D[] = []
  private moved: { o: { x: number; z: number }; x: number; z: number }[] = []

  private then = 0
  private e: Engine
  private look_: Record<string, THREE.IUniform>

  private constructor(e: Engine) {
    this.e = e
    this.root.rotation.y = Math.PI
    this.root.position.set(HERE.x, -RISE, HERE.z)
    const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true
    const look = this.look_ = { ...sky, uDusk: { value: 1 }, uTall: { value: dark }, uLamp: { value: dark }, uEye: this.eye, uHome: this.home, uUnder: { value: dark }, uMap: { value: new THREE.Vector4(0, 0, 1, 1) }, uHill: { value: 0 } }
    this.sets = [new Blocks(e.renderer, '/city', false, look)]; this.big = Big.of(e)
    this.sets[0].near = -1 // never closer than its far look
    for (const s of this.sets) this.root.add(s.root)
    this.root.add(land())
  }
  static async open(e: Engine) {
    if (!show.uName.value) new Shows().build((x, z) => [x, z]) // the screens on the walls, whoever comes first puts them there
    const c = new Crossing(e)
    await Promise.all([c.big.build().then(() => c.big.all), ...c.sets.map((s) => s.open().then(() => s.outline())), panels(c.look_).then((p) => { c.root.add(p) }), beams(c.look_).then((b) => { c.root.add(b) })])
    return c
  }

  /** Put the real shores in, and what is made up out of sight. Lamps stay: with fewer of them every shader would be built again. */
  enter(harbour: THREE.Object3D, keep: THREE.Object3D[], far: { x: number; z: number }[]) {
    if (this.root.parent) return
    const stay = new Set<THREE.Object3D>(); for (const k of keep) k.traverse((o) => { stay.add(o) })
    harbour.traverse((o) => { if (o.visible && !stay.has(o) && (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line || o instanceof THREE.Sprite)) this.hidden.push(o) })
    for (const o of this.hidden) o.visible = false
    for (const o of far) { this.moved.push({ o, x: o.x, z: o.z }); o.x *= TRUE; o.z *= TRUE }
    harbour.add(this.root); this.big.into(this.root)
  }
  leave() {
    this.root.removeFromParent()
    for (const o of this.hidden) o.visible = true
    for (const { o, x, z } of this.moved) { o.x = x; o.z = z }
    this.hidden.length = this.moved.length = 0
  }

  /** Everything as this camera sees it: the city's shaders think in the map's own metres. */
  look(from: THREE.Camera) {
    const c = this.cam; c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false
    this.home.value.copy(this.root.matrixWorld).invert()
    c.matrixWorld.multiplyMatrices(this.home.value, from.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(from.projectionMatrix); c.position.setFromMatrixPosition(c.matrixWorld)
    this.eye.value.copy(c.position)
    for (const s of this.sets) s.step(c)
    if (from !== this.e.camera) return // not again for the mirror
    const now = performance.now(); this.big.step((now - this.then) / 1000, this.e.camera, { dusk: 1 }); this.then = now
  }
}

/** The ground of the harbour front, which from the water is only an edge with a row of lamps along it, and hills all round. */
function land() {
  const g = new THREE.Group(), pts: number[] = []
  const N = 160, R = 7000, y = (a: number) => 210 + 130 * Math.sin(a * 5 + 1) + 70 * Math.sin(a * 11 + 2) + 34 * Math.sin(a * 23) + 14 * Math.sin(a * 61)
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, P = (q: number, v: number) => [Math.sin(q) * R, v, Math.cos(q) * R]; pts.push(...P(a, -5), ...P(b, -5), ...P(b, y(b)), ...P(a, -5), ...P(b, y(b)), ...P(a, y(a))) }
  const hills = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.MeshBasicMaterial({ color: '#0d0c14', side: THREE.DoubleSide }))
  hills.frustumCulled = false; g.add(hills)
  return g
}
