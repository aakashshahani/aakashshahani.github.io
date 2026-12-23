import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { cabMaterials, glass, lightmap, materials, type MaterialSet, type Room } from './materials'

const BAY = 6
const BAYS = 11 // platform bays, the middle one is where you stand
const CARS = 9 // train bays

export interface Pose {
  p: [number, number, number]
  t: [number, number, number]
  fov: number
}

export const POSES = {
  hall: { p: [0, 1.5, 13.4], t: [0, 1.75, -9], fov: 44 },
  gate: { p: [0, 1.6, 5.2], t: [0, 1.75, -9], fov: 48 },
  through: { p: [0, 1.62, 1.2], t: [0, 1.8, -9], fov: 48 },
  map: { p: [0, 1.81, -5.35], t: [0, 1.81, -9], fov: 46 },
  platform: { p: [-2.3, 1.58, 2.5], t: [4.4, 1.5, 0.1], fov: 56 },
  door: { p: [0, 1.52, 2.3], t: [0, 1.44, -2.9], fov: 50 },
  inside: { p: [0, 1.45, -1.0], t: [0, 1.45, -2.95], fov: 50 },
} satisfies Record<string, Pose>

const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k

export class Engine {
  canvas: HTMLCanvasElement
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(58, 1, 0.05, 120)
  train = new THREE.Group()
  platform = new THREE.Group()
  /** the train's coloured band, kept apart from other materials so each line can paint it */
  private bands: THREE.MeshStandardMaterial[] = []
  time = 0
  doors: Record<string, THREE.InstancedMesh[]> = { psdL: [], psdR: [], tdL: [], tdR: [] }
  mats!: MaterialSet
  room: Room = { probe: new THREE.Vector3(0, 1.6, 2.4), min: new THREE.Vector3(-200, 0, 0), max: new THREE.Vector3(200, 3.06, 5.16) }
  carRoom: Room = { probe: new THREE.Vector3(0, 1.4, -1.6), min: new THREE.Vector3(-200, 0, -2.95), max: new THREE.Vector3(200, 2.29, -0.3) }
  private mirrorTex = { value: null as THREE.Texture | null }
  private mirrorSize = { value: new THREE.Vector2(1, 1) }
  private mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  private mirrorCam = new THREE.PerspectiveCamera()
  private floor: THREE.Object3D[] = []
  scale = 1

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.75
    this.scene.background = new THREE.Color('#050506')
  }

  async load() {
    const gltf = await new GLTFLoader().loadAsync('/station/platform.glb')
    const light = lightmap('platform')
    this.mats = materials(light, this.room, this.mirrorTex, this.mirrorSize)
    const car = materials(light, this.carRoom, this.mirrorTex, this.mirrorSize)
    car.body = this.mats.body // the outside of the train reflects the platform
    car.accent = this.mats.accent
    const cab = cabMaterials(this.room, this.mats)
    this.bands = [this.mats.accent, cab.accent]
    const at = new THREE.Matrix4()
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const [group, mat] = o.name.split('__')
      if (group === 'cab') {
        for (const s of [1, -1]) { // one at each end of the train
          const c = new THREE.Mesh(o.geometry, cab[mat])
          c.position.x = (-CARS / 2) * BAY * s
          c.scale.x = s
          c.frustumCulled = false
          this.train.add(c)
        }
        return
      }
      const onTrain = group === 'train' || group.startsWith('td')
      const n = onTrain ? CARS : BAYS
      const im = new THREE.InstancedMesh(o.geometry, (onTrain ? car : this.mats)[mat], n)
      for (let i = 0; i < n; i++) im.setMatrixAt(i, at.makeTranslation((i - (n - 1) / 2) * BAY, 0, 0))
      im.frustumCulled = false
      im.name = o.name
      if (group in this.doors) this.doors[group].push(im)
      if (mat === 'floor') this.floor.push(im)
      ;(onTrain ? this.train : this.platform).add(im)
    })
    this.platform.add(this.train)
    this.scene.add(this.platform)
    this.addBeams()
    this.addGlass()
    this.setDoors(0)
  }

  hall = new THREE.Group()
  hallRoom: Room = { probe: new THREE.Vector3(0, 1.9, 6.2), min: new THREE.Vector3(-6.5, 0, -9), max: new THREE.Vector3(6.5, 5.2, 15) }
  hallMats!: MaterialSet
  flaps: THREE.Mesh[] = []
  async loadHall() {
    const gltf = await new GLTFLoader().loadAsync('/station/hall.glb')
    this.hallMats = materials(lightmap('hall'), this.hallRoom, this.mirrorTex, this.mirrorSize)
    this.hallMats.tile.color.set('#b3261c')
    for (const o of [...gltf.scene.children]) {
      if (!(o instanceof THREE.Mesh)) continue
      const [group, mat] = o.name.split('__')
      o.material = this.hallMats[mat]
      if (mat === 'floor') this.floor.push(o)
      if (group.startsWith('flap')) this.flaps.push(o)
      this.hall.add(o)
    }
    this.scene.add(this.hall)
  }

  /** Halos around the headlights, so an arriving train glows in the dark tunnel. */
  private addBeams() {
    const el = document.createElement('canvas')
    el.width = el.height = 128
    const c = el.getContext('2d')!
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,.9)')
    g.addColorStop(0.18, 'rgba(235,244,255,.32)')
    g.addColorStop(1, 'rgba(220,235,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
    const map = new THREE.CanvasTexture(el)
    for (const z of [-2.55, -0.6]) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
      s.scale.setScalar(1.5)
      s.position.set((-CARS / 2) * BAY - 1.45, 0.64, z)
      this.train.add(s)
    }
  }

  private addGlass() {
    const pane = (w: number, h: number) => new THREE.PlaneGeometry(w, h)
    const add = (parent: THREE.Object3D, w: number, h: number, x: number[], y: number, z: number, n: number, room: Room) => {
      const im = new THREE.InstancedMesh(pane(w, h), glass(room), n * x.length)
      const m = new THREE.Matrix4()
      for (let i = 0; i < n; i++) x.forEach((dx, k) => im.setMatrixAt(i * x.length + k, m.makeTranslation((i - (n - 1) / 2) * BAY + dx, y, z)))
      im.frustumCulled = false
      im.renderOrder = 5
      parent.add(im)
      return im
    }
    add(this.platform, 1.99, 1.94, [-2.0, 2.0], 1.13, 0.01, BAYS, this.room)
    this.doors.psdL.push(add(this.platform, 0.85, 1.9, [-0.477], 1.11, -0.055, BAYS, this.room))
    this.doors.psdR.push(add(this.platform, 0.85, 1.9, [0.477], 1.11, -0.055, BAYS, this.room))
    add(this.train, 1.64, 1.0, [-2, 2], 1.36, -0.23, CARS, this.room)
    this.doors.tdL.push(add(this.train, 0.5, 1.04, [-0.36], 1.3, -0.22, CARS, this.room))
    this.doors.tdR.push(add(this.train, 0.5, 1.04, [0.36], 1.3, -0.22, CARS, this.room))
  }

  accent(c: string) {
    for (const m of this.bands) m.color.set(c)
  }

  /** Show one room and hide the other. */
  room_: 'hall' | 'platform' = 'hall'
  show(which: 'hall' | 'platform') {
    this.room_ = which
    this.hall.visible = which === 'hall'
    this.platform.visible = which === 'platform'
  }

  /** Ticket gate flaps for one lane: 0 shut, 1 tucked away. */
  setGate(lane: number, k: number) {
    for (const f of this.flaps) {
      const g = f.name.split('__')[0]
      if (Number(g.slice(5)) === lane) f.position.x = (g[4] === 'L' ? -1 : 1) * 0.3 * smooth(k)
    }
  }

  /** 0 closed, 1 open. The platform's doors lead the train's by a moment. */
  setDoors(k: number) {
    const e = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
    const a = e(k * 1.12), b = e(k * 1.12 - 0.12)
    for (const m of this.doors.psdL) m.position.x = -0.93 * a
    for (const m of this.doors.psdR) m.position.x = 0.93 * a
    for (const m of this.doors.tdL) m.position.x = -0.7 * b
    for (const m of this.doors.tdR) m.position.x = 0.7 * b
  }

  private envs = new Map<Room, THREE.Texture>()
  /** Photograph the surroundings once, for everything shiny. */
  capture(room: Room, apply: THREE.Material[]) {
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    const cam = new THREE.CubeCamera(0.05, 60, rt)
    cam.position.copy(room.probe)
    const tm = this.renderer.toneMapping
    this.renderer.toneMapping = THREE.NoToneMapping
    cam.update(this.renderer, this.scene)
    this.renderer.toneMapping = tm
    const pm = new THREE.PMREMGenerator(this.renderer)
    const env = pm.fromCubemap(rt.texture).texture
    for (const m of apply) {
      if (!(m instanceof THREE.MeshStandardMaterial)) continue
      if (!m.envMap) m.needsUpdate = true
      m.envMap = env
    }
    const old = this.envs.get(room)
    this.envs.set(room, env)
    old?.dispose()
    rt.dispose()
    pm.dispose()
  }

  captureAll(which = this.room_) {
    const was = this.room_
    this.show(which)
    for (const m of Object.values(which === 'hall' ? this.hallMats : this.mats)) void m
    const own = new Set<THREE.Material>(), car = new Set<THREE.Material>()
    const root = which === 'hall' ? this.hall : this.platform
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const m = o.material as THREE.Material
      const inTrain = o.parent === this.train && !['body', 'accent'].some((n) => this.mats[n] === m) && !m.transparent
      ;(inTrain ? car : own).add(m)
    })
    const at = this.train.position.x
    this.train.position.x = 0
    for (let i = 0; i < 2; i++) { // the second pass sees the first one's reflections
      this.capture(which === 'hall' ? this.hallRoom : this.room, [...own])
      if (which === 'platform') this.capture(this.carRoom, [...car])
    }
    this.train.position.x = at
    this.show(was)
  }

  resize(w: number, h: number, dpr: number) {
    this.renderer.setPixelRatio(dpr * this.scale)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.mirrorSize.value.copy(s)
    this.mirror.setSize(Math.max(4, s.x >> 1), Math.max(4, s.y >> 1))
  }

  private from: Pose = POSES.hall
  private to: Pose = POSES.hall
  private k = 1
  private secs = 1
  private done: (() => void) | null = null
  now: Pose = POSES.hall
  /** where the pointer leans the view, -1 to 1 */
  lean = new THREE.Vector2()
  private leaning = new THREE.Vector2()
  shake = 0

  /** Walk the camera to a place. Resolves on arrival. */
  go(to: Pose, secs: number) {
    this.done?.()
    this.from = this.now
    this.to = to
    this.k = 0
    this.secs = secs
    return new Promise<void>((ok) => { this.done = ok })
  }
  pose(q: Pose) {
    this.from = this.to = this.now = q
    this.k = 1
    this.apply()
  }
  /** Narrow windows see less to the sides, so the view widens to keep the width it was framed for. */
  private apply() {
    const q = this.now, c = this.camera
    const need = 1.5
    const half = Math.tan((q.fov * Math.PI) / 360)
    const v = c.aspect < need ? half * Math.min(need / c.aspect, 1.75) : half
    c.fov = (Math.atan(v) * 360) / Math.PI
    const [x, y, z] = q.p
    const l = this.leaning
    const walk = this.k < 1 ? Math.sin(this.time * 9.5) * 0.006 * Math.sin(Math.PI * this.k) : 0
    c.position.set(x + l.x * 0.05, y + walk - l.y * 0.03 + Math.sin(this.time * 37) * this.shake * 0.002, z)
    c.lookAt(q.t[0] + l.x * 0.25, q.t[1] - l.y * 0.12, q.t[2])
    c.updateProjectionMatrix()
  }
  step(dt: number) {
    this.time += dt
    this.leaning.lerp(this.lean, 1 - Math.exp(-dt * 3.5))
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / this.secs)
      const e = smooth(this.k), a = this.from, b = this.to
      const v = (u: [number, number, number], w: [number, number, number]) => u.map((n, i) => mix(n, w[i], e)) as [number, number, number]
      this.now = { p: v(a.p, b.p), t: v(a.t, b.t), fov: mix(a.fov, b.fov, e) }
      if (this.k === 1) { const d = this.done; this.done = null; d?.() }
    }
    this.apply()
  }

  private below = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.002)
  render() {
    // the floor's mirror: the scene seen from under the floor, flipped back in the shader
    const c = this.camera, m = this.mirrorCam
    c.updateMatrixWorld()
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion)
    m.position.set(c.position.x, -c.position.y, c.position.z)
    m.up.set(0, -1, 0)
    m.lookAt(m.position.x + dir.x, m.position.y - dir.y, m.position.z + dir.z)
    m.projectionMatrix.copy(c.projectionMatrix)
    m.projectionMatrixInverse.copy(c.projectionMatrixInverse)
    for (const f of this.floor) f.visible = false
    this.renderer.clippingPlanes = [this.below]
    const tm = this.renderer.toneMapping
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.setRenderTarget(this.mirror)
    this.renderer.render(this.scene, m)
    this.renderer.setRenderTarget(null)
    this.renderer.toneMapping = tm
    this.renderer.clippingPlanes = []
    for (const f of this.floor) f.visible = true
    this.mirrorTex.value = this.mirror.texture
    this.renderer.render(this.scene, c)
  }
}
