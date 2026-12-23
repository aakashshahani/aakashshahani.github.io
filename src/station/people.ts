import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { Engine, Pose } from './engine'

/** The man in black, who walks through all of this, and the passengers in the train. */

export const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

/** A soft dark patch, so feet meet the floor. */
export function shade(w: number, d: number) {
  const el = document.createElement('canvas')
  el.width = el.height = 128
  const c = el.getContext('2d')!
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 62)
  g.addColorStop(0, 'rgba(0,0,0,.78)')
  g.addColorStop(0.45, 'rgba(0,0,0,.4)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(el), transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.006
  m.renderOrder = 2
  return m
}

export class Person {
  root = new THREE.Group()
  mixer!: THREE.AnimationMixer
  actions: Record<string, THREE.AnimationAction> = {}
  mats: THREE.MeshStandardMaterial[] = []

  async load(file: string, light = 1) {
    const gltf = await loader.loadAsync(`/station/people/${file}.glb`)
    this.root.add(gltf.scene)
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.frustumCulled = false
      const m = o.material as THREE.MeshStandardMaterial
      if (m.name.endsWith('opacity')) { m.transparent = false; m.alphaTest = 0.45; m.side = THREE.DoubleSide }
      m.envMapIntensity = light
      if (m.map) m.map.anisotropy = 4
      this.mats.push(m)
    })
    this.mixer = new THREE.AnimationMixer(gltf.scene)
    for (const a of gltf.animations) this.actions[a.name] = this.mixer.clipAction(a)
    return this
  }
}

/** Where he may stand in a room: inside the edges, and outside the furniture. */
export interface Ground {
  edges: [number, number, number, number] // x0, x1, z0, z1
  blocks: [number, number, number, number][]
  camera: [number, number, number, number] // the camera stays inside this
  back: number // how far behind him the camera follows
  height?: (x: number, z: number) => number
  roof: number
  /** how far to his right the camera stands; less than nothing is his left */
  side?: number
}

const inBox = (x: number, z: number, [x0, x1, z0, z1]: number[], m: number) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m

export class Walker extends Person {
  ground!: Ground
  pos = new THREE.Vector3()
  heading = Math.PI
  speed = 0
  /** the camera's turn around him, set by dragging */
  orbit = 0
  tilt = 0
  view = Math.PI
  keys = new Set<string>()
  private path: THREE.Vector2[] = []
  private done: (() => void) | null = null
  private pace = 1.45
  /** going where someone clicked: mind the furniture */
  private careful = false
  on = false
  stepped = 0
  onStep: (() => void) | null = null

  async ready() {
    await this.load('man', 1.45)
    this.root.add(shade(1.05, 1.05))
    for (const a of Object.values(this.actions)) { a.play(); a.setEffectiveWeight(0) }
    this.actions.idle.setEffectiveWeight(1)
    return this
  }

  put(x: number, z: number, heading: number, ground: Ground) {
    this.stop()
    this.ground = ground
    this.pos.set(x, ground.height?.(x, z) ?? 0, z)
    this.heading = this.view = heading
    this.orbit = this.tilt = this.speed = 0
    this.place()
  }
  private place() {
    this.root.position.copy(this.pos)
    this.root.rotation.y = this.heading
  }
  free(x: number, z: number) {
    const [x0, x1, z0, z1] = this.ground.edges
    return x > x0 && x < x1 && z > z0 && z < z1 && !this.ground.blocks.some((b) => inBox(x, z, b, 0.24))
  }

  /** Walk through these spots, one after another. Resolves on arrival; any key takes over. */
  walk(spots: [number, number][], pace = 1.45, careful = false) {
    this.done?.()
    this.careful = careful
    this.path = spots.map(([x, z]) => new THREE.Vector2(x, z))
    this.pace = pace
    return new Promise<void>((ok) => { this.done = ok })
  }
  stop() {
    this.path = []
    const d = this.done
    this.done = null
    d?.()
  }
  get busy() { return this.path.length > 0 }
  get moving() { return this.speed > 0.05 }

  step(dt: number, hurry = 1) {
    const k = this.keys
    const f = Number(k.has('w')) - Number(k.has('s')), r = Number(k.has('d')) - Number(k.has('a'))
    let want = 0, aim = this.heading
    if (this.on && (f || r)) {
      if (this.path.length) this.stop()
      aim = this.view + this.orbit + Math.atan2(-r, f)
      want = k.has('shift') ? 2.5 : 1.5
    } else if (this.path.length) {
      const to = this.path[0]
      const dx = to.x - this.pos.x, dz = to.y - this.pos.z, d = Math.hypot(dx, dz)
      if (d < 0.07) {
        this.path.shift()
        if (!this.path.length) this.stop()
      } else {
        aim = Math.atan2(dx, dz)
        want = Math.min(this.pace * hurry, Math.max(0.35, this.path.length > 1 ? 9 : d * 2.4))
      }
    }
    // turn, then go: he slows down while turning sharply
    let turn = ((aim - this.heading + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
    const rate = Math.min(1, dt * 7.5 * hurry)
    this.heading += turn * rate
    turn = Math.abs(turn)
    want *= Math.max(0.12, 1 - turn / 1.9)
    this.speed += (want - this.speed) * Math.min(1, dt * 6)
    if (this.speed > 0.02) {
      const go = this.speed * dt
      const nx = this.pos.x + Math.sin(this.heading) * go, nz = this.pos.z + Math.cos(this.heading) * go
      const guided = this.path.length > 0 && !this.careful
      if (guided || this.free(nx, nz)) this.pos.set(nx, 0, nz)
      else if (this.free(nx, this.pos.z)) this.pos.x = nx
      else if (this.free(this.pos.x, nz)) this.pos.z = nz
      else { this.speed = 0; if (this.path.length) this.stop() }
      this.pos.y = this.ground.height?.(this.pos.x, this.pos.z) ?? 0
      this.stepped += go
      if (this.stepped > 0.72) { this.stepped = 0; this.onStep?.() }
    }
    const w = THREE.MathUtils.smoothstep(this.speed, 0.05, 0.75)
    this.actions.walk.setEffectiveWeight(w)
    this.actions.walk.timeScale = Math.max(0.5, this.speed / 1.012)
    this.actions.idle.setEffectiveWeight(1 - w)
    this.mixer.update(dt)
    // the camera comes round behind him while he walks
    let t = ((this.heading - this.view + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
    if (Math.abs(t) > 2.6 && f < 0) t = 0 // walking towards the camera: let him
    this.view += t * Math.min(1, dt * 1.7 * hurry) * Math.min(1, this.speed)
    if (this.moving && !k.size) this.orbit *= Math.exp(-dt * 0.8)
    this.place()
  }

  /** Over his shoulder. */
  shot(): Pose {
    const a = this.view + this.orbit
    const [x0, x1, z0, z1] = this.ground.camera
    const b = this.ground.back
    const side = this.ground.side ?? 0.36
    const rx = -Math.cos(a), rz = Math.sin(a)
    const p = this.pos
    const cx = THREE.MathUtils.clamp(p.x - Math.sin(a) * b + rx * side, x0, x1)
    const cz = THREE.MathUtils.clamp(p.z - Math.cos(a) * b + rz * side, z0, z1)
    const y = Math.min(this.ground.roof, Math.max(0.35, p.y + 1.62 + this.tilt * b * 0.8))
    return { p: [cx, y, cz], t: [p.x + rx * side + Math.sin(a) * 1.6, p.y + 1.42 - this.tilt * 0.5, p.z + rz * side + Math.cos(a) * 1.6], fov: 50 }
  }
}

/** Eight people on their way somewhere. */
export class Crowd {
  people: Person[] = []
  async load(e: Engine) {
    const spots: [string, number, number, number][] = [
      ['p0', 1.95, -2.62, 0], ['p1', -1.72, -2.62, 0], ['p2', 2.42, -0.62, Math.PI], ['p3', -2.36, -0.62, Math.PI],
      ['p4', 7.7, -2.62, 0], ['p5', -4.0, -2.62, 0], ['p6', 4.55, -1.32, -1.2], ['p7', -5.6, -1.5, 1.3],
    ]
    await Promise.all(spots.map(async ([id, x, z, ry], i) => {
      const p = await new Person().load(id, 0.95)
      p.root.position.set(x, 0, z)
      p.root.rotation.y = ry
      p.root.add(shade(0.9, 0.9))
      const a = Object.values(p.actions)[0]
      a.setLoop(THREE.LoopPingPong, Infinity).play()
      a.time = i * 0.6
      a.timeScale = 0.85
      p.mixer.update(0)
      e.train.add(p.root)
      this.people[i] = p
    }))
    return this
  }
  step(dt: number) { for (const p of this.people) p.mixer.update(dt) }
}

/** The passengers' twins, up and about: strolling the promenade, standing at the rail, crossing the hall.
 * They share one skeleton with him, so they can borrow his walk; only the turning of the joints is
 * taken, so each keeps their own height. */
export class Passers {
  root = new THREE.Group()
  mats: THREE.MeshStandardMaterial[] = []
  private all: { who: THREE.Object3D; mixer: THREE.AnimationMixer; a: THREE.Vector2; b: THREE.Vector2; at: number; way: number; pace: number; turn: number; aside: number }[] = []

  /** who, from, to, and how fast in metres a second; nought is standing still, facing from → to */
  constructor(crowd: Crowd, man: Walker, spots: [number, [number, number], [number, number], number][]) {
    spots.forEach(([i, a, b, pace], n) => {
      const body = clone(crowd.people[i].root.children[0])
      const who = new THREE.Group().add(body, shade(0.95, 0.95))
      const own = new Map<THREE.Material, THREE.MeshStandardMaterial>()
      body.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        o.frustumCulled = false
        if (!own.has(o.material)) { const m = o.material.clone() as THREE.MeshStandardMaterial; own.set(o.material, m); this.mats.push(m) }
        o.material = own.get(o.material)
      })
      const mixer = new THREE.AnimationMixer(body)
      const borrow = (name: string) => {
        const clip = man.actions[name].getClip().clone()
        clip.tracks = clip.tracks.filter((q) => (q.name.startsWith('Bip01') && q.name.endsWith('.quaternion')) || /Bip01(_Pelvis)?\.position$/.test(q.name))
        return mixer.clipAction(clip)
      }
      this.root.add(who)
      // their legs are not as long as his, so find the soles and stand them on the ground
      const stand = borrow('idle').play()
      mixer.update(0.01)
      who.updateMatrixWorld(true)
      let sole = Infinity
      body.traverse((o) => { if (o instanceof THREE.SkinnedMesh) { o.skeleton.update(); o.computeBoundingBox(); sole = Math.min(sole, o.boundingBox!.clone().applyMatrix4(o.matrixWorld).min.y) } })
      if (Math.abs(sole) < 0.8) body.position.y -= sole
      if (pace) stand.stop()
      const act = pace ? borrow('walk').play() : stand
      act.time = n * 0.37
      act.timeScale = pace ? pace / 1.012 : 0.9
      this.all.push({ who, mixer, a: new THREE.Vector2(...a), b: new THREE.Vector2(...b), at: pace ? (n * 0.29) % 1 : 0, way: 1, pace, turn: Math.atan2(b[0] - a[0], b[1] - a[1]), aside: 0 })
    })
    this.step(0, man)
  }
  step(dt: number, man: Walker) {
    for (const p of this.all) {
      const dx = p.b.x - p.a.x, dz = p.b.y - p.a.y, d = Math.hypot(dx, dz)
      if (p.pace) {
        p.at += (p.way * p.pace * dt) / d
        if (p.at > 1) p.way = -1
        if (p.at < 0) p.way = 1
        const aim = Math.atan2(dx * p.way, dz * p.way)
        p.turn += (((aim - p.turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 3.2)
      }
      const x = p.a.x + dx * p.at, z = p.a.y + dz * p.at
      // step round him
      const gx = x - man.pos.x, gz = z - man.pos.z, along = Math.abs((gx * dx + gz * dz) / d), off = (gx * dz - gz * dx) / d
      const want = p.pace && along < 1.7 && Math.abs(off) < 0.75 ? (off < 0 ? -0.75 : 0.75) - off : 0
      p.aside += (want - p.aside) * Math.min(1, dt * 3)
      p.who.position.set(x + (dz / d) * p.aside, 0, z - (dx / d) * p.aside)
      p.who.rotation.y = p.turn
      if (dt) p.mixer.update(dt)
      else p.mixer.update(0.01)
    }
  }
}
