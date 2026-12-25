import * as THREE from 'three'
import { projects } from '../data/content'
import { LINES, type Station } from './data'
import { EXPOSURE, type Engine } from './engine'
import { Passers, type Crowd, type Walker } from './people'
import * as S from './signs'

/**
 * What makes each platform a place to get off at: the project on a wall of light, a stamp for your
 * ticket, a lift up to the hall, and other people waiting for the train.
 */

type Box = [number, number, number, number]
export const LIFT = { x: 12, blocks: [[10.75, 11.3, 3.5, 5.3], [12.7, 13.25, 3.5, 5.3], [11, 13, 4.55, 5.3]] as Box[] }
export const BENCHES = Array.from({ length: 9 }, (_, i) => [(i - 4) * 6 - 1.1, (i - 4) * 6 + 1.1, 4.55, 5.2] as Box)
export const STAMP = { x: 4.2, z: 4.72, block: [3.94, 4.46, 4.52, 5.2] as Box }

const SIGN = 1.3 / EXPOSURE
const lit = (map: THREE.Texture | null, k = 1) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k).multiplyScalar(SIGN) })
const flat = (color: string, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k * SIGN) })

/** Does a frame of this film reach the graphics card as anything but black? */
let proven = false // once it has worked in this browser there is no need to ask again: the answer takes the graphics card a tenth of a second
export function shows(r: THREE.WebGLRenderer, v: HTMLVideoElement) {
  if (proven) return true
  const gl = r.getContext() as WebGL2RenderingContext, id = gl.createTexture(), fb = gl.createFramebuffer(), px = new Uint8Array(4)
  let light = 0
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null) // the wave may be waiting for its numbers
  r.state.bindTexture(gl.TEXTURE_2D, id)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v)
  r.state.bindFramebuffer(gl.FRAMEBUFFER, fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, id, 0)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) for (let i = 0; i < 25; i++) {
    gl.readPixels(Math.floor((v.videoWidth * (0.5 + (i % 5))) / 5), Math.floor((v.videoHeight * (0.5 + Math.floor(i / 5))) / 5), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    light += px[0] + px[1] + px[2]
  }
  r.state.bindFramebuffer(gl.FRAMEBUFFER, null)
  r.state.unbindTexture()
  gl.deleteFramebuffer(fb)
  gl.deleteTexture(id)
  return (proven = light > 60)
}

export class Extras {
  people: Passers
  private e: Engine
  private steel = new THREE.MeshStandardMaterial({ color: '#c3c6c9', metalness: 1, roughness: 0.3 })
  private dim = new THREE.MeshStandardMaterial({ color: '#2a2d31', metalness: 0.6, roughness: 0.45 })
  private leaves: THREE.Mesh[] = []
  private ajar = 0
  private wall: THREE.MeshBasicMaterial
  private name: THREE.MeshBasicMaterial
  private ink: THREE.Mesh
  private press = 0
  private big: THREE.Mesh
  private film: HTMLVideoElement | null = null
  private flaps = [0, 0, 0, 0, 0, 0]
  onLift: (() => void) | null = null
  onStamp: (() => void) | null = null
  private inked = false
  private left = false
  /** the doors are closing on him, or have closed, for the way up */
  private lifting = false
  private crowd: Crowd
  private sway = { value: 0 }
  private hung = false
  private since = 9 // since the train stopped
  private shook = 0
  private trainAt = 0
  private fast = 0
  private called = false
  private calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(e: Engine, crowd: Crowd) {
    this.e = e
    this.crowd = crowd
    this.hang()
    const g = e.platform
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, into: THREE.Object3D = g) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
      b.position.set(x, y, z)
      into.add(b)
      return b
    }
    const pane = (w: number, h: number, x: number, y: number, z: number, m: THREE.Material, ry = Math.PI, rx = 0) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)
      p.position.set(x, y, z)
      p.rotation.set(rx, ry, 0, 'YXZ')
      g.add(p)
      return p
    }

    // the wall of light across from the doors
    box(5.36, 2.36, 0.09, 0, 1.78, 5.13, this.dim)
    this.wall = lit(null, 0.9)
    this.big = pane(5.2, 1.95, 0, 1.63, 5.08, this.wall)
    this.name = lit(null, 0.95)
    pane(5.2, 0.27, 0, 2.78, 5.08, this.name) // along the top, where the bins and whoever stands there do not hide it

    // the lift
    const { x } = LIFT, z = 3.52, deep = 5.16 - z, mid = z + deep / 2
    for (const s of [-1, 1]) {
      box(0.6, 2.62, 0.1, x + s * 0.93, 1.31, z, this.steel)
      box(0.06, 2.62, deep, x + s * 1.2, 1.31, mid, this.steel)
      box(0.05, 2.2, deep, x + s * 0.66, 1.1, mid + 0.06, this.dim)
      box(0.012, 2.1, 0.012, x + s * 0.93, 1.06, z - 0.055, this.dim)
      this.leaves.push(box(0.64, 2.12, 0.035, x + s * 0.32, 1.06, z + 0.075, this.steel))
    }
    box(1.27, 0.5, 0.1, x, 2.37, z, this.steel)
    box(2.46, 0.05, deep + 0.06, x, 2.64, mid, this.steel)
    box(1.36, 2.2, 0.04, x, 1.1, 4.5, this.steel)
    pane(1.3, deep, x, 2.19, mid, flat('#fff6e6', 2.1), 0, Math.PI / 2)
    pane(1.2, 0.36, x, 2.4, z - 0.056, lit(S.sign(800, 240, (c, w, h) => {
      c.fillStyle = '#0d7a45'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#fff'
      c.font = '700 92px "StationSong", serif'; c.fillText('出口', 34, 152)
      c.font = '700 74px "StationSans", sans-serif'; c.fillText('Exit by lift', 262, 146)
      c.lineWidth = 15; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(728, 184); c.lineTo(728, 62); c.moveTo(690, 100); c.lineTo(728, 60); c.lineTo(766, 100); c.stroke()
    })))

    // the stamp, on a steel stand
    box(0.44, 0.96, 0.32, STAMP.x, 0.48, STAMP.z + 0.1, this.steel)
    box(0.5, 0.035, 0.4, STAMP.x, 0.975, STAMP.z + 0.08, this.dim)
    pane(0.34, 0.24, STAMP.x, 0.72, STAMP.z - 0.065, lit(S.sign(512, 360, (c, w, h) => {
      c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#b3261c'; c.textAlign = 'center'
      c.font = '700 150px "StationSong", serif'; c.fillText('蓋印', w / 2, 178)
      c.font = '700 66px "StationSans", sans-serif'; c.fillText('Stamp your ticket', w / 2, 290)
    }), 0.9))
    this.ink = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.075, 40), new THREE.MeshStandardMaterial({ color: '#8d1f17', roughness: 0.35 }))
    this.ink.position.set(STAMP.x, 1.03, STAMP.z + 0.06)
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.09, 8, 20), this.dim)
    grip.position.y = 0.09
    this.ink.add(grip)
    g.add(this.ink)
    e.wear([this.steel, this.dim, this.ink.material as THREE.MeshStandardMaterial], e.room)

    // people waiting, and people passing
    this.people = new Passers(crowd, [
      { who: 4, stops: [[-6.35, 1.15, 'stand', 0, Math.PI]], rest: 'ftext', phone: true },
      { who: 1, stops: [[5.55, 1.2, 'stand', 0, Math.PI]], does: ['look'] },
      { who: 5, stops: [[-7.55, 4.5, 'stand', 0, Math.PI + 0.5]], rest: 'call', phone: true },
      { who: 0, pace: 1.3, stops: [[8, 2.35], [-13, 2.3], [-14.4, 1.7], [-12, 1.2], [7.5, 1.75], [9.4, 2]] },
      { who: 7, pace: 1.38, stops: [[-16, 1.8], [6.8, 2.6], [7.4, 4.3, 'look', 8, 0], [2, 2.5], [-15, 2.6]] },
    ])
    g.add(this.people.root)

    // the hall: the harbour through its doors, and where the passages turn off to the trains
    const h = e.hall
    const put = (w: number, hi: number, px: number, py: number, pz: number, ry: number, m: THREE.Material) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, hi), m)
      p.position.set(px, py, pz)
      p.rotation.y = ry
      h.add(p)
    }
    for (const s of [-1, 1]) put(1.7, 2.3, s * 3.108, 1.15, -12.95, (s * Math.PI) / 2, flat('#f3efe6', 1.05))
    this.street = lit(null, 0.95)
    put(6.4, 2.6, 0, 1.3, 14.96, Math.PI, this.street)
    for (const px of [-3.2, -1.6, 0, 1.6, 3.2]) box(px ? 0.06 : 0.12, 2.64, 0.07, px, 1.32, 14.93, this.steel, h)
    box(6.5, 0.1, 0.09, 0, 2.65, 14.93, this.steel, h)
    for (const s of [-1, 1]) box(0.03, 0.9, 0.05, s * 0.16, 1.12, 14.88, this.steel, h)
    put(2.6, 0.42, 0, 2.95, 14.9, Math.PI, lit(S.sign(1240, 200, (c, w, hh) => {
      c.fillStyle = '#0d7a45'; c.fillRect(0, 0, w, hh)
      c.fillStyle = '#fff'; c.font = '700 96px "StationSong", serif'; c.fillText('維多利亞港', 44, 132)
      c.font = '700 74px "StationSans", sans-serif'; c.fillText('Victoria Harbour', 590, 126)
    })))
  }
  private street: THREE.MeshBasicMaterial

  /** The view of the water that shows through the hall's doors. */
  outside(t: THREE.Texture) { this.street.map = t; this.street.needsUpdate = true }

  wear() { this.e.wear(this.people.mats, this.e.room) }

  /** Put a station's project on the wall. */
  set(s: Station | null) {
    const p = s && projects.find((x) => x.id === s.id)
    this.film?.pause()
    this.film = null
    this.wall.map?.dispose()
    this.name.map?.dispose()
    this.wall.map = this.name.map = null
    if (!s || !p) {
      this.wall.map = S.sign(1600, 600, (c, w, h) => {
        c.fillStyle = '#0c1a2b'; c.fillRect(0, 0, w, h)
        c.fillStyle = '#fff'; c.textAlign = 'center'
        c.font = '700 170px "StationSong", serif'; c.fillText('搭車啦', w / 2, 290)
        c.font = '700 84px "StationSans", sans-serif'; c.fillText('Six stops, six projects', w / 2, 440)
      })
    } else {
      const v = document.createElement('video')
      Object.assign(v, { crossOrigin: 'anonymous', src: `/station/live/${s.id}.mp4`, muted: true, loop: true, playsInline: true, preload: 'auto' })
      let tries = 0
      const show = () => {
        if (this.film !== v) return
        // some browsers play a film but hand over only black: then the still picture stays up
        if (!shows(this.e.renderer, v)) { if (tries++ < 6) setTimeout(show, 700); return }
        const t = new THREE.VideoTexture(v)
        t.colorSpace = THREE.SRGBColorSpace
        crop(t, v.videoWidth / v.videoHeight)
        this.wall.map?.dispose()
        this.wall.map = t
        this.wall.needsUpdate = this.big.visible = true
      }
      v.addEventListener('playing', show, { once: true })
      this.film = v
      void S.poster(s.id).then((t) => { if (this.film === v && !this.wall.map) { crop(t, 16 / 9); this.wall.map = t; this.wall.needsUpdate = this.big.visible = true } }).catch(() => {})
    }
    this.name.map = S.sign(2048, 106, (c, w, h) => {
      c.fillStyle = s ? LINES[s.line].color : '#141c29'; c.fillRect(0, 0, w, h)
      if (!p) return
      c.fillStyle = '#fff'
      c.font = '700 62px "StationSans", sans-serif'; c.fillText(p.name, 44, 74)
      const at = 44 + c.measureText(p.name).width + 34
      c.font = '500 44px "StationSans", sans-serif'; c.fillText(p.tagline, at, 71, w - at - 30)
    })
    this.big.visible = !!this.wall.map
    this.wall.needsUpdate = this.name.needsUpdate = true
  }
  /** The film runs only while someone is out there to see it. */
  still = false // for people who asked for less movement
  /** the tour is looking at it, though nobody is walking about */
  watched = false
  private roll(v: boolean) {
    const f = this.film
    if (!f || this.still || f.paused !== v) return
    if (v) void f.play().catch(() => {}); else f.pause()
  }

  step(dt: number, man: Walker) {
    this.people.step(dt, man)
    const p = man.pos
    this.roll(p.z > -0.9 && (man.on || this.watched))
    this.ride(dt)
    const inside = man.on && p.z > 3.9 && Math.abs(p.x - LIFT.x) < 0.7
    if (inside && !this.left) this.lifting = true
    if (!inside) this.lifting = this.called = false
    this.left = inside
    const near = p.z > 1.0 && Math.abs(p.x - LIFT.x) < 2 && man.on && !this.lifting
    this.ajar += ((near ? 1 : 0) - this.ajar) * Math.min(1, dt * 3.2)
    this.leaves[0].position.x = LIFT.x - 0.32 - 0.6 * this.ajar
    this.leaves[1].position.x = LIFT.x + 0.32 + 0.6 * this.ajar
    // the doors shut on him before the lift goes
    if (this.lifting && !this.called && this.ajar < 0.05) { this.called = true; this.onLift?.() }
    const at = man.on && Math.hypot(p.x - STAMP.x, p.z - 4.2) < 0.55
    if (at && !this.inked) { this.press = 1; this.onStamp?.() }
    this.inked = at
    this.press = Math.max(0, this.press - dt * 2.2)
    this.ink.position.y = 1.03 + Math.sin(Math.min(1, this.press) * Math.PI) * 0.16
  }

  /** The hand straps in the car hang from their tops, and can swing. */
  private hang() {
    const straps = this.e.train.getObjectByName('train__handle') as THREE.Mesh | undefined
    if (!straps || this.hung) return
    this.hung = true
    const mat = straps.material as THREE.Material, was = mat.onBeforeCompile, key = mat.customProgramCacheKey
    mat.onBeforeCompile = (s, r) => {
      was.call(mat, s, r)
      s.uniforms.uSway = this.sway
      s.vertexShader = `uniform float uSway;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += uSway * ( 1.862 - transformed.y );')}`
    }
    mat.customProgramCacheKey = () => `${key.call(mat)}|strap`
    mat.needsUpdate = true
  }
  /** When the train brakes, pulling in or at the end of a ride, the straps swing and whoever is aboard gives with it. */
  private ride(dt: number) {
    this.hang()
    const x = this.e.train.position.x, v = dt > 0 ? Math.abs(x - this.trainAt) / dt : 0
    this.trainAt = x
    const pulledUp = this.fast > 4 && v < 4 && Math.abs(x) < 6, arrived = this.shook > 0 && this.e.shake === 0
    if (pulledUp || arrived) this.since = 0
    this.fast = v; this.shook = this.e.shake
    this.since += dt
    const t = this.since, after = t < 4 ? 0.55 * Math.sin(t * 5.2) * Math.exp(-t * 1.0) : 0
    this.sway.value = this.calm ? 0 : after + (this.e.shake > 0 ? 0.07 * Math.sin(performance.now() / 260) : 0)
    this.crowd.pull = !this.calm && t < 0.8 ? 1.7 : 0
  }

  /** The end gates open for whoever comes to them. */
  gates(dt: number, hall: Passers, his: number, beep: (x: number) => void) {
    for (const lane of [0, 4]) {
      if (lane === his) continue
      const x = (lane - 2) * 0.88
      const near = hall.all.some((q) => { const p = q.who.move.pos; return !q.still && Math.abs(p.x - x) < 0.5 && Math.abs(p.z - 2.63) < 1.15 })
      const was = this.flaps[lane]
      if (near && !was) beep(x)
      this.flaps[lane] = THREE.MathUtils.clamp(was + (near ? dt : -dt) * 3.4, 0, 1)
      if (was !== this.flaps[lane]) this.e.setGate(lane, this.flaps[lane])
    }
  }
}

/** Fill the wall's wide shape with a picture of another shape. */
function crop(t: THREE.Texture, shape: number) {
  const k = shape / (5.2 / 1.95)
  t.repeat.set(1, Math.min(1, k))
  t.offset.set(0, (1 - Math.min(1, k)) / 2)
}
