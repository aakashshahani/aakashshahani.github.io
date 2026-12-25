import * as THREE from 'three'
import { pace } from './breath'
import { fetched } from './people'
import { now, place, Sight, SOLID } from './placing'
import { cabMaterials, glass, lightmap, materials, patch, pictures, strips, type MaterialSet, type Room } from './materials'

export const EXPOSURE = 2.15
const BAY = 6
const BAYS = 11 // platform bays, the middle one is where you stand
const CARS = 9 // train bays

export type Place = 'harbour' | 'hall' | 'platform' | 'night' | 'ferry' | 'peak' | 'market' | 'court' | 'dawn' | 'races' | 'cafe' | 'floor' | 'city'
/** under the sky: things are far away, and there is no ceiling */
export const open = (p: Place) => p !== 'hall' && p !== 'platform'
export interface Pose {
  p: [number, number, number]
  t: [number, number, number]
  fov: number
}

export const POSES = {
  tia: { p: [-0.78, 1.12, 12.0], t: [-1.42, 0.68, 10.0], fov: 38 },
  hall: { p: [0, 1.6, 13.4], t: [0, 1.75, -9], fov: 44 },
  gate: { p: [0, 1.6, 5.2], t: [0, 1.75, -9], fov: 48 },
  through: { p: [0, 1.62, 1.2], t: [0, 1.8, -9], fov: 48 },
  map: { p: [0, 1.6, -5.35], t: [0, 1.6, -9], fov: 46 },
  platform: { p: [-2.3, 1.58, 2.5], t: [4.4, 1.5, 0.1], fov: 56 },
  door: { p: [0, 1.52, 2.3], t: [0, 1.44, -2.9], fov: 50 },
  window: { p: [0.62, 1.42, -2.5], t: [-0.12, 1.5, 0.4], fov: 60 },
  causeway: { p: [0.4, 2.2, -2.5], t: [-250, 62, -600], fov: 34 },
  city: { p: [0.4, 2.2, -2.5], t: [390, 84, -520], fov: 40 },
  inside: { p: [0, 1.31, -1.14], t: [0, 1.27, -2.95], fov: 55 },
} satisfies Record<string, Pose>

/** A fixed place to look from, or one that moves, like over someone's shoulder. */
export type View = Pose | (() => Pose)

/** How much is left out because this graphics card cannot keep up: 0 is nothing, 3 the most. The engine draws
 * its reflections half as often and a coarser picture, and the city has fewer people in it. */
export const ease = { level: 0 }
/** Decides that, from how long the pictures take. Only under the sky, where there is most to draw. */
class Effort {
  private took: number[] = []
  private last = 0
  private late = false
  private place = ''
  private known = new Map<string, { level: number; first: number; quick: number; tries: number; up: number; shut: boolean }>()
  /** Told of every picture; says whether something has changed. `light`: the card has time to spare. */
  next(place: Place, busy: boolean, light: boolean) {
    const now = performance.now(), ms = now - this.last, was = ease.level
    this.last = now
    if (!open(place)) { ease.level = 0; return was > 0 }
    let q = this.known.get(place)
    if (!q) this.known.set(place, (q = { level: 0, first: 0, quick: 0, tries: 0, up: 0, shut: false }))
    if (place !== this.place) { this.place = place; this.took = [] }
    ease.level = q.level
    const pause = ms > 250 && !this.late; this.late = ms > 250 // one long gap is a pause, two in a row are a very slow card
    if (busy || pause) this.took = [] // being built, or a pause: that says nothing about the card
    else if (!q.shut && this.took.push(ms) >= 24) {
      const mid = this.took.sort((a, b) => a - b)[12]
      this.took = []; q.up--
      if (mid > 26 && light) q.quick = 0 // slow, but not because of the card: a coarser picture would not help
      else if (mid > 26) {
        q.quick = 0
        if (q.up > 0) { q.tries++; q.up = 0 } // going back up did not work
        if (!q.level) q.first = mid
        // a screen or a battery that allows thirty pictures a second and no more: leaving things out gains nothing there
        const capped = (ms: number) => ms > 32 && ms < 35
        if (q.level === 3 && capped(q.first) && capped(mid)) { q.level = 0; q.shut = true } else q.level = Math.min(3, q.level + (mid > 45 ? 2 : 1))
      } else if (mid < 21 && q.level && q.tries < 2 && ++q.quick > 30) { q.quick = 0; q.up = 4; q.level-- } // it may only have been busy for a while
      ease.level = q.level
    }
    return ease.level !== was
  }
}

/** The mirror and the picture itself show the same moment, so whoever is in both is bent once. 0: always bend them. */
let moment = 0, moments = 0
const bent = new WeakMap<THREE.Skeleton, number>(), bend = THREE.Skeleton.prototype.update
THREE.Skeleton.prototype.update = function (this: THREE.Skeleton) { if (moment && bent.get(this) === moment) return; bent.set(this, moment); bend.call(this) }
/** The pixels drawn per frame to begin with, and the most there can be (4K), where the card has time to spare. */
const PIXELS = 1.9e6, FINEST = 3840 * 2160
/** Finds out how sharp a picture this graphics card can draw without dropping any, place by place. It times the card
 * itself, because pictures that come sixty times a second say nothing about how hard that is. */
class Finer {
  private gl: WebGL2RenderingContext
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null
  private query: WebGLQuery | null = null
  private open_ = false
  private last = 0
  private work: number[] = []
  private gaps: number[] = []
  private place = ''
  private known = new Map<string, { most: number; before: number; gap: number; shut: boolean }>()
  private recent: number[] = []
  /** slow pictures are not this card's doing: it is done in less than half the time they take */
  get light() { if (this.recent.length < 5) return false; const a = [...this.recent].sort((x, y) => x - y); return a[a.length >> 1] < 13 }
  constructor(gl: WebGL2RenderingContext) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') }
  /** The pixels for this picture. `whole` is how many the screen has. */
  next(place: string, whole: number, busy: boolean) {
    const now = performance.now(), gap = now - this.last; this.last = now
    let q = this.known.get(place); if (!q) this.known.set(place, (q = { most: PIXELS, before: 0, gap: 0, shut: !this.ext }))
    if (place !== this.place) { this.place = place; this.work = []; this.gaps = []; this.recent = [] }
    if (ease.level) { q.shut = true; q.most = PIXELS }
    if (q.shut || (!q.before && whole < q.most * 1.05)) return q.most
    if (busy || gap > 250) { this.work = []; this.gaps = []; return q.most }
    this.gaps.push(gap)
    if (this.gaps.length < 90 || this.work.length < 9) return q.most
    const mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1], pace_ = mid(this.gaps), ms = mid(this.work); this.gaps = []; this.work = []
    if (q.before) { const slower = pace_ > q.gap * 1.12; if (slower) { q.most = q.before; q.shut = true; return q.most } q.before = 0 } // that was too much: back, and leave it
    const more = Math.min(whole, FINEST, q.most * 1.5)
    if (more > q.most * 1.05 && (ms * more) / q.most < pace_ * 0.62) { q.before = q.most; q.gap = pace_; q.most = more } else q.shut = true
    return q.most
  }
  begin() {
    if (!this.ext || this.query) return
    this.query = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.query!); this.open_ = true
  }
  end() {
    if (!this.ext || !this.query) return
    if (this.open_) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.open_ = false; return }
    if (!this.gl.getQueryParameter(this.query, this.gl.QUERY_RESULT_AVAILABLE)) return
    if (!this.gl.getParameter(this.ext.GPU_DISJOINT_EXT)) { const ms = this.gl.getQueryParameter(this.query, this.gl.QUERY_RESULT) / 1e6; this.recent.push(ms); if (this.recent.length > 15) this.recent.shift(); if (this.known.get(this.place)?.shut === false) this.work.push(ms) }
    this.gl.deleteQuery(this.query); this.query = null
  }
}
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10) }
const UP = new THREE.Vector3(0, 1, 0)
const mix = (a: number, b: number, k: number) => a + (b - a) * k

// One broken pixel is enough to blot the reflections and the glow, which are blurred copies of the
// picture. Very thin things can make one, so no material may write a value that is not a number.
THREE.ShaderChunk.opaque_fragment = `if ( ! ( outgoingLight.r + outgoingLight.g + outgoingLight.b < 1.0e4 ) ) outgoingLight = vec3( 0.0 );\n${THREE.ShaderChunk.opaque_fragment}`

const facing = ({ p, t }: Pose) => {
  const x = t[0] - p[0], y = t[1] - p[1], z = t[2] - p[2], d = Math.hypot(x, y, z)
  return [Math.atan2(x, z), Math.asin(y / d), d]
}

export class Engine {
  canvas: HTMLCanvasElement
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(58, 1, 0.05, 12000)
  train = new THREE.Group()
  platform = new THREE.Group()
  /** the train's coloured band, kept apart from other materials so each line can paint it */
  private bands: THREE.MeshStandardMaterial[] = []
  time = 0
  doors: Record<string, THREE.InstancedMesh[]> = { psdL: [], psdR: [], tdL: [], tdR: [] }
  mats!: MaterialSet
  room: Room = { probe: new THREE.Vector3(0, 1.6, 2.4), min: new THREE.Vector3(-200, 0, 0), max: new THREE.Vector3(200, 3.06, 5.16) }
  carRoom: Room = { probe: new THREE.Vector3(0, 1.4, -1.6), min: new THREE.Vector3(-200, 0, -2.95), max: new THREE.Vector3(200, 2.29, -0.3) }
  mirrorTex = { value: null as THREE.Texture | null }
  mirrorSize = { value: new THREE.Vector2(1, 1) }
  private mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  private blank = new THREE.DataTexture(new Uint8Array(4), 1, 1)
  private mirrorCam = new THREE.PerspectiveCamera()
  floor: THREE.Object3D[] = []
  scale = 1

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV // asking after every shader holds up a frame each time
    this.pm = new THREE.PMREMGenerator(this.renderer)
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = EXPOSURE
    this.scene.background = new THREE.Color('#050506')
    this.camera.layers.enable(SOLID)
    this.pm.compileCubemapShader()
    void this.renderer.compileAsync(this.lensScene, this.lensCam) // ready by the time the first picture is
  }

  async load() {
    const gltf = await fetched('/station/platform.glb')
    const light = lightmap('platform')
    this.lights.push(light)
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
    const gltf = await fetched('/station/hall.glb')
    const light = lightmap('hall')
    this.lights.push(light)
    this.hallMats = materials(light, this.hallRoom, this.mirrorTex, this.mirrorSize)
    this.hallMats.tile.color.set('#b3261c')
    for (const [n, even] of [['cabinet', 2.05], ['seat', 1.6], ['flap', 2.6]] as [string, number][]) patch(this.hallMats[n] as THREE.MeshStandardMaterial, { room: this.hallRoom, even })
    for (const o of [...gltf.scene.children]) {
      if (!(o instanceof THREE.Mesh)) continue
      const [group, mat] = o.name.split('__')
      if (group !== 'tia') o.material = this.hallMats[mat]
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
    const px = c.createImageData(128, 128)
    for (let i = 0; i < 128 * 128; i++) {
      const r = Math.min(1, Math.hypot((i % 128) - 63.5, Math.floor(i / 128) - 63.5) / 63)
      const v = 255 * (0.5 * Math.exp(-r * r * 90) + 0.13 * Math.exp(-r * 6.5)) * (1 - r) ** 1.5
      px.data.set([v, v, v * 1.04, 255], i * 4)
    }
    c.putImageData(px, 0, 0)
    const map = new THREE.CanvasTexture(el)
    for (const z of [-2.55, -0.6]) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
      s.scale.setScalar(2.2)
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
  room_: Place = 'hall'
  harbour: THREE.Object3D | null = null
  /** places that are fetched later (see abroad.ts) */
  places: Partial<Record<Place, THREE.Object3D>> = {}
  show(which: Place) {
    this.room_ = which
    if (this.harbour) this.harbour.visible = which === 'harbour' || which === 'ferry' // the harbour goes by the boat
    for (const [p, root] of Object.entries(this.places)) root.visible = p === which
    // far things need a coarser depth scale
    this.camera.near = !open(which) ? 0.05 : which === 'harbour' ? 0.25 : 0.12
    this.camera.far = open(which) ? 12000 : 120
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

  /** makes blurred reflections; kept, because its shaders take a while to build */
  private pm!: THREE.PMREMGenerator
  private envs = new Map<Room, THREE.Texture>()
  private kept = new Map<Room, THREE.WebGLRenderTarget>()
  /** Someone who walks from room to room is lit by whichever one they are in. */
  private worn = new Map<THREE.MeshStandardMaterial, Room>()
  wear(mats: THREE.MeshStandardMaterial[], room: Room) {
    const env = this.envs.get(room)
    for (const m of mats) this.worn.set(m, room)
    if (env) for (const m of mats) { if (!m.envMap) m.needsUpdate = true; m.envMap = env }
  }
  /** Photograph the surroundings once, for everything shiny. */
  capture(room: Room, apply: THREE.Material[]) {
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    const cam = new THREE.CubeCamera(0.05, open(this.room_) ? 9000 : 60, rt)
    cam.position.copy(room.probe)
    const tm = this.renderer.toneMapping
    this.renderer.toneMapping = THREE.NoToneMapping
    cam.update(this.renderer, this.scene)
    this.renderer.toneMapping = tm
    const pm = this.pm
    const made = pm.fromCubemap(rt.texture), env = made.texture
    for (const m of apply) {
      if (!(m instanceof THREE.MeshStandardMaterial)) continue
      if (!m.envMap) m.needsUpdate = true
      m.envMap = env
    }
    const old = this.kept.get(room)
    this.envs.set(room, env)
    this.kept.set(room, made)
    // the old picture is thrown away, so everyone lit by it needs the new one
    for (const [m, r] of this.worn) if (r === room) m.envMap = env
    old?.dispose()
    rt.dispose()
  }

  /** Build a room's shaders ahead of time, off the main thread where the browser can, so that walking
   * in does not stall. A stand-in reflection keeps them from being built twice. */
  private stand: THREE.Texture | null = null
  async warm(which: Place, guest?: THREE.Object3D, unseen = false) {
    const root = this.places[which] ?? (which === 'harbour' ? this.harbour : which === 'hall' ? this.hall : this.platform)
    if (!root) return
    if (!this.stand) {
      const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType })
      this.stand = this.pm.fromCubemap(rt.texture).texture
      rt.dispose()
    }
    root.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial && !o.material.envMap) o.material.envMap = this.stand })
    const was = this.room_
    this.show(which)
    this.renderer.setRenderTarget(this.film)
    // with the whole scene's lights: a shader built for other lights would be built again, on the spot.
    // Out of the scene for a moment, or its own lights would be counted twice
    const home = guest?.parent
    if (guest) root.add(guest) // someone who will walk in later
    this.scene.remove(root)
    const built = this.renderer.compileAsync(root, this.camera, this.scene)
    this.scene.add(root)
    if (guest) home?.add(guest)
    this.renderer.setRenderTarget(null)
    this.show(was)
    await Promise.all([built, pictures()])
    await this.pour()
    await this.prime(which, root, guest, unseen)
  }
  private early: THREE.Object3D[] = [] // kept: a shader nobody holds is thrown away
  /** Start on the shaders of a room that is not built yet, from a sample of it with the same lights. */
  ahead(which: Place, sample: THREE.Object3D) {
    const was = this.room_, rt = this.renderer.getRenderTarget()
    this.early.push(sample)
    this.show(which)
    this.renderer.setRenderTarget(this.film)
    void this.renderer.compileAsync(sample, this.camera, this.scene)
    this.renderer.setRenderTarget(rt)
    this.show(was)
  }
  /** Hand the large light pictures to the graphics card, a strip each frame. */
  /** Wait until the graphics card has done everything asked of it so far. It works through first-time jobs
   * on its own time: hand it several at once and the picture freezes until they are all done. */
  get haste() { return pace.haste }
  set haste(v) { pace.haste = v }
  async rest() {
    if (this.haste) return
    const gl = this.renderer.getContext() as WebGL2RenderingContext
    const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    const by = performance.now() + 600
    do await new Promise((ok) => { requestAnimationFrame(ok); setTimeout(ok, 60) })
    while (mark && performance.now() < by && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost())
    gl.deleteSync(mark)
  }
  private lights: THREE.Texture[] = []
  private async pour() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext
    for (const t of this.lights) {
      const cut = strips.get(t)
      if (!cut) continue
      strips.delete(t)
      this.renderer.initTexture(t)
      const id = (this.renderer.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture
      let y = 0
      for (const [i, s] of cut.entries()) {
        this.renderer.state.bindTexture(gl.TEXTURE_2D, id)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0)
        // no width and height here: Firefox hands over the whole picture with the first strip and refuses the rest
        // (harmless), but given a size it pastes the top strip again and again
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, s)
        y += s.height
        s.close()
        if (i === cut.length - 1) gl.generateMipmap(gl.TEXTURE_2D)
        this.renderer.state.unbindTexture()
        await this.rest()
      }
    }
  }
  private tiny = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })
  /** Draw every material once where nobody sees it, a few milliseconds in each frame: the graphics card
   * does the last of its work on a shader or a texture only when it is first drawn. */
  private async prime(which: Place, root: THREE.Object3D, guest?: THREE.Object3D, unseen = false) {
    const one = new Map<string, THREE.Mesh>()
    const add = (o: THREE.Object3D) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined
      if (m) one.set(m.uuid + (o as THREE.InstancedMesh).isInstancedMesh + (o as THREE.SkinnedMesh).isSkinnedMesh, o as THREE.Mesh)
    }
    root.traverse(add)
    guest?.traverse(add)
    const LAYER = 9, cam = this.camera.clone()
    cam.layers.set(LAYER)
    this.scene.traverse((o) => { if (o instanceof THREE.Light) o.layers.enable(LAYER) })
    for (const o of one.values()) {
      const was = this.room_, home = guest?.parent, culled = o.frustumCulled, hidden: THREE.Object3D[] = []
      if (guest) root.add(guest)
      for (let q: THREE.Object3D | null = o; q; q = q.parent) if (!q.visible) { q.visible = true; hidden.push(q) }
      o.layers.enable(LAYER)
      o.frustumCulled = false
      this.show(which)
      const tm = this.renderer.toneMapping
      this.renderer.toneMapping = THREE.NoToneMapping
      this.renderer.setRenderTarget(this.tiny)
      this.scene.matrixWorldAutoUpdate = false // where things are does not matter here
      this.renderer.render(this.scene, cam)
      this.scene.matrixWorldAutoUpdate = true
      this.renderer.setRenderTarget(null)
      this.renderer.toneMapping = tm
      this.show(was)
      o.frustumCulled = culled
      o.layers.disable(LAYER)
      for (const q of hidden) if (q !== root) q.visible = false
      if (guest) home?.add(guest)
      if (!unseen) await this.rest()
    }
  }

  /** left out of the reflections: whoever might be standing where they are taken from */
  shy: THREE.Object3D[] = []
  captureAll(which = this.room_) {
    for (const go of this.captures(which)) go()
  }
  /** The same with a rest after each, while something else is on the screen. */
  async captureSlowly(which: Place) {
    for (const go of this.captures(which)) { go(); await this.rest() }
  }
  private captures(which: Place) {
    // the first time, a second pass sees the first one's reflections
    const passes = this.envs.has(which === 'hall' ? this.hallRoom : this.room) ? 1 : 2
    const rooms = which === 'hall' ? [this.hallRoom] : [this.room, this.carRoom]
    return Array.from({ length: passes }, () => rooms).flat().map((room) => () => this.captureRoom(which, room))
  }
  private captureRoom(which: Place, room: Room) {
    const was = this.room_
    const seen = this.shy.filter((o) => o.visible)
    for (const o of seen) o.visible = false
    this.show(which)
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
    this.capture(room, room === this.carRoom ? [...car] : [...own])
    this.train.position.x = at
    for (const o of seen) o.visible = true
    this.show(was)
  }

  /** A still picture from somewhere in the scene, to hang behind a window elsewhere. */
  picture(q: Pose, w: number, h: number, hide: THREE.Object3D[] = []) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 })
    const cam = new THREE.PerspectiveCamera(q.fov, w / h, this.camera.near, this.camera.far)
    cam.position.set(...q.p)
    cam.lookAt(...q.t)
    const seen = hide.filter((o) => o.visible), tm = this.renderer.toneMapping
    for (const o of seen) o.visible = false
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.setRenderTarget(rt)
    this.renderer.render(this.scene, cam)
    this.renderer.setRenderTarget(null)
    this.renderer.toneMapping = tm
    for (const o of seen) o.visible = true
    return rt.texture
  }

  private effort = new Effort()
  private finer!: Finer
  private most = PIXELS
  /** the graphics card has time to spare, however slow the pictures come */
  get light() { return !!this.finer?.light }
  /** this many pixels whatever the screen has, for a photograph or a film; 0 is off */
  private exact = 0
  /** Do something with the picture drawn once at a given size. */
  sharp(pixels: number, take: () => void) { this.exact = pixels; this.resize(...this.window_); try { this.render(); take() } finally { this.exact = 0; this.resize(...this.window_); this.render() } }
  private window_: [number, number, number] = [0, 0, 1]
  resize(w: number, h: number, dpr: number) {
    this.window_ = [w, h, dpr]
    // coarser where the card is slow, but never less than half
    this.renderer.setPixelRatio(this.exact ? Math.sqrt(this.exact / (w * h)) : Math.min(dpr, Math.sqrt(this.most / (w * h))) * Math.max(Math.min(this.scale, 0.5), this.scale * [1, 1, 0.85, 0.7][ease.level]))
    this.film.samples = [4, 4, 2, 2][ease.level]
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.mirrorSize.value.copy(s)
    this.film.setSize(s.x, s.y)
    this.lens.uniforms.px.value.set(1 / s.x, 1 / s.y)
    this.mirror.setSize(Math.max(4, Math.round(s.x / 3)), Math.max(4, Math.round(s.y / 3)))
    this.odd = 0 // a new size empties the mirror: the next picture has to paint it
  }

  /** 1 is the train's lights on, 0 off: under the harbour the water lights the car. */
  private litBy = new Map<THREE.Material, [number, number, THREE.Color | null]>()
  carLight(k: number) {
    if (!this.litBy.size) this.train.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const m = o.material as THREE.Material
      if (m instanceof THREE.MeshStandardMaterial) this.litBy.set(m, [m.lightMapIntensity, m.envMapIntensity, null])
      else if (m instanceof THREE.MeshBasicMaterial) this.litBy.set(m, [0, 0, m.color.clone()])
    })
    for (const [m, [a, b, c]] of this.litBy) {
      if (m instanceof THREE.MeshStandardMaterial) { m.lightMapIntensity = a * k; m.envMapIntensity = b * (0.06 + 0.94 * k) }
      else (m as THREE.MeshBasicMaterial).color.copy(c!).multiplyScalar(k * k)
    }
    if (k === 1) this.litBy.clear()
  }

  private from: Pose = POSES.hall
  private to: View = POSES.hall
  private k = 1
  private secs = 1
  private done: (() => void) | null = null
  now: Pose = POSES.hall
  /** where the pointer leans the view, -1 to 1 */
  lean = new THREE.Vector2()
  private leaning = new THREE.Vector2()
  /** turning to look around, in radians: across and up */
  look = new THREE.Vector2()
  private looking = new THREE.Vector2()
  /** true while the view is still settling, so a still picture need not be drawn again */
  get settling() { return this.k < 1 || this.shake > 0 || this.leaning.distanceTo(this.lean) > 0.002 || this.looking.distanceTo(this.look) > 0.0005 }
  shake = 0

  /** Walk the camera to a place. Resolves on arrival. */
  go(to: View, secs: number) {
    this.done?.()
    this.from = this.now
    this.to = to
    this.k = 0
    this.secs = secs
    return new Promise<void>((ok) => { this.done = ok })
  }
  pose(v: View) {
    const q = typeof v === 'function' ? v() : v
    this.done?.()
    this.done = null
    this.to = v
    this.from = this.now = q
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
    c.rotateX(this.looking.y)
    c.rotateOnWorldAxis(UP, this.looking.x)
    c.updateProjectionMatrix()
  }
  step(dt: number, hurry = 1) {
    this.time += dt
    this.leaning.lerp(this.lean, 1 - Math.exp(-dt * 3.5))
    this.looking.lerp(this.look, 1 - Math.exp(-dt * 9))
    if (this.k < 1) {
      this.k = Math.min(1, this.k + (dt * hurry) / this.secs)
      const e = smooth(this.k), a = this.from, b = typeof this.to === 'function' ? this.to() : this.to
      const v = (u: [number, number, number], w: [number, number, number]) => u.map((n, i) => mix(n, w[i], e)) as [number, number, number]
      const p = v(a.p, b.p)
      // turn the head rather than sliding the point looked at, which can pass through the eye
      const [ya, pa, da] = facing(a), [yb, pb, db] = facing(b)
      const y = ya + (((yb - ya + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * e, q = mix(pa, pb, e), d = mix(da, db, e)
      this.now = { p, t: [p[0] + Math.sin(y) * Math.cos(q) * d, p[1] + Math.sin(q) * d, p[2] + Math.cos(y) * Math.cos(q) * d], fov: mix(a.fov, b.fov, e) }
      if (this.k === 1) { const d = this.done; this.done = null; d?.() }
    } else if (typeof this.to === 'function') this.now = this.to()
    this.apply()
  }

  /** The last step works like a camera: bright lights bleed a little, corners fall off, faint grain. */
  /** the picture's own size, in dots */
  get filmSize() { return this.film }
  private film = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  private lens = new THREE.ShaderMaterial({
    uniforms: { splat: { value: 0 }, t: { value: null as THREE.Texture | null }, time: { value: 0 }, px: { value: new THREE.Vector2(1, 1) } },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `
      uniform sampler2D t; uniform vec2 px; uniform float time, splat; varying vec2 u;
      vec2 h2( vec2 p ) { return fract( sin( vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 ); }
      // the picture rebuilt from soft stretched blobs, each one colour, the way splatforge draws a scene
      vec3 blobs( float size ) {
        vec2 p = u / px / size, id = floor( p ); vec3 c = vec3( 0.0 ); float sum = 0.0, best = 0.0;
        for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) {
          vec2 q = id + vec2( x, y ), r = h2( q + size ), o = q + 0.5 + ( r - 0.5 ) * 0.8, d = p - o; float a = r.x * 6.2832 + r.y * 3.0;
          d = vec2( d.x * cos( a ) + d.y * sin( a ), d.y * cos( a ) - d.x * sin( a ) ) * vec2( 1.15 + r.y * 0.6, 2.3 + r.x );
          float w = exp( -dot( d, d ) * 1.5 ); best = max( best, w ); w = w * w * ( 0.3 + r.y );
          c += w * textureLod( t, clamp( o * size * px, 0.002, 0.998 ), max( 0.0, log2( size ) - 1.2 ) ).rgb; sum += w;
        }
        return c / max( sum, 1e-5 ) * ( 0.30 + 0.85 * smoothstep( 0.05, 0.75, best ) );
      }
      vec3 soft( float lod ) {
        vec2 s = px * exp2( lod );
        vec3 c = vec3( 0.0 );
        for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) {
          float w = ( x == 0 ? 2.0 : 1.0 ) * ( y == 0 ? 2.0 : 1.0 );
          vec3 q = textureLod( t, u + vec2( x, y ) * s * 0.75, lod ).rgb;
          c += w * q * smoothstep( 0.55, 1.6, max( q.r, max( q.g, q.b ) ) );
        }
        return min( c / 16.0, vec3( 3.0 ) );
      }
      void main() {
        vec3 c = texture2D( t, u ).rgb;
        if ( splat > 0.01 ) { // whole sizes, one melting into the next, so nothing swims
          float k = floor( splat ), f = smoothstep( 0.0, 1.0, splat - k ), one = 1.0 / ( 900.0 * px.y ); vec3 a = k < 0.5 ? c : blobs( exp2( k + 1.6 ) * one );
          c = mix( a, blobs( exp2( k + 2.6 ) * one ), f );
        }
        c += soft( 2.0 ) * 0.035 + soft( 3.5 ) * 0.04 + soft( 5.0 ) * 0.05;
        vec2 d = u - 0.5;
        c *= 1.0 - dot( d, d ) * 0.42;
        gl_FragColor = vec4( c, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float g = fract( sin( dot( gl_FragCoord.xy + time * 61.0, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
        gl_FragColor.rgb += ( g - 0.5 ) * 0.012;
      }`,
  })
  /** 0 is the plain picture; 1 to 5 breaks it into larger and larger splats. */
  splat(v: number) { this.lens.uniforms.splat.value = v }
  private lensScene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lens))
  private lensCam = new THREE.Camera()

  /** The people in each place. Each has some eighty bones to be put in their places, which nobody needs who is out of the picture. */
  bodies: Partial<Record<Place, THREE.Object3D[]>> = {}
  private sight = new Sight()
  private spot_ = new THREE.Vector3()
  private unseen(cam: THREE.Camera) {
    const all = this.bodies[this.room_]; if (!all?.length) return []
    this.sight.look(cam, this.level)
    return all.filter((o) => { if (!o.visible || !o.parent) return false; const p = this.spot_.copy(o.position).applyMatrix4(o.parent.matrixWorld); if (this.sight.sees(p.x, p.y + 1.1, p.z, 2.4)) return false; o.visible = false; return true })
  }
  private below = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.002)
  /** how high the mirror lies: the floor, or the water below a deck */
  level = 0
  /** told of each camera just before it takes its picture: the mirror's, then ours */
  eyes: ((cam: THREE.Camera) => void) | null = null
  /** told when a picture is finished, while it can still be copied from the canvas */
  after: (() => void) | null = null
  private cut = new THREE.Plane()
  private q = new THREE.Vector4()
  private odd = 0
  private before: number[] = []
  render() {
    if (this.window_[0] && !this.exact) {
      this.finer ??= new Finer(this.renderer.getContext() as WebGL2RenderingContext)
      const [w, h, dpr] = this.window_, eased = this.effort.next(this.room_, pace.haste, this.finer.light), most = this.finer.next(this.room_, w * h * dpr * dpr, pace.haste)
      if (eased || most !== this.most) { this.most = most; this.film.dispose(); this.resize(w, h, dpr); this.odd = 0 }
      this.finer.begin()
    }
    // the floor's mirror: the scene seen from under the floor, flipped back in the shader
    const c = this.camera, m = this.mirrorCam
    c.updateMatrixWorld()
    // on a slow card every other time, but only while the view stands still: with the view moving, a mirror one picture old would shake
    const calm = ease.level > 0 && (this.room_ === 'city' || this.room_ === 'peak') && c.matrixWorld.elements.every((v, i) => Math.abs(v - this.before[i]) < 0.0015)
    this.before = c.matrixWorld.toArray()
    const mirrored = !calm || this.odd-- <= 0
    if (mirrored) this.odd = ease.level === 3 ? 3 : 1
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion)
    m.position.set(c.position.x, 2 * this.level - c.position.y, c.position.z)
    m.up.set(0, -1, 0)
    m.lookAt(m.position.x + dir.x, m.position.y - dir.y, m.position.z + dir.z)
    m.projectionMatrix.copy(c.projectionMatrix)
    m.projectionMatrixInverse.copy(c.projectionMatrixInverse)
    this.below.constant = -this.level - 0.002
    // cut off what is under the floor by tilting the near plane onto it. A clipping plane would do the
    // same, but every shader in the scene would have to be built twice
    m.updateMatrixWorld()
    const cut = this.cut.copy(this.below).applyMatrix4(m.matrixWorldInverse), e = m.projectionMatrix.elements
    const q = this.q.set((Math.sign(cut.normal.x) + e[8]) / e[0], (Math.sign(cut.normal.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])
    const k = 2 / (cut.normal.x * q.x + cut.normal.y * q.y + cut.normal.z * q.z + cut.constant * q.w)
    e[2] = cut.normal.x * k; e[6] = cut.normal.y * k; e[10] = cut.normal.z * k + 1; e[14] = cut.constant * k
    const seen = this.floor.filter((f) => f.visible)
    for (const f of seen) f.visible = false
    const tm = this.renderer.toneMapping
    this.renderer.toneMapping = THREE.NoToneMapping
    // both pictures show the same moment, so everything is put in its place once
    const unseen = this.unseen(c)
    place(this.scene)
    moment = ++moments
    this.scene.matrixWorldAutoUpdate = false
    if (mirrored) {
      this.eyes?.(m)
      // what is in the mirror cannot look into it: no picture may be read while it is being painted
      this.blank.needsUpdate = this.blank.version === 0; this.mirrorTex.value = this.blank
      this.renderer.setRenderTarget(this.mirror)
      now.mirror = true
      this.renderer.render(this.scene, m)
      now.mirror = false
    }
    this.renderer.setRenderTarget(null)
    this.renderer.toneMapping = tm
    for (const f of seen) f.visible = true
    this.mirrorTex.value = this.mirror.texture
    this.eyes?.(c)
    this.renderer.setRenderTarget(this.film)
    this.renderer.render(this.scene, c)
    this.scene.matrixWorldAutoUpdate = true
    this.renderer.setRenderTarget(null)
    this.lens.uniforms.t.value = this.film.texture
    this.lens.uniforms.time.value = this.time % 10
    this.renderer.render(this.lensScene, this.lensCam)
    for (const o of unseen) o.visible = true
    moment = 0
    this.finer?.end()
    this.after?.()
  }
}
