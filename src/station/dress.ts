import * as THREE from 'three'
import { EXPOSURE, type Engine } from './engine'
import { LINES, STATIONS, type Station } from './data'
import * as S from './signs'
import { picture, tex } from './materials'
import { shade } from './people'
import { MAP_H, MAP_W, PATHS } from './map'

/** Hangs the signs, adverts and names in the two rooms and changes them from station to station. */

/** Signs are drawn at the brightness the camera's exposure turns back into their own colours. */
const SIGN = 1.3 / EXPOSURE
const lit = (map: THREE.Texture, k = 1, o: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k).multiplyScalar(SIGN), ...o })

function plane(parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, at: [number, number, number], ry = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
  m.position.set(...at)
  m.rotation.set(rx, ry, 0, 'YXZ')
  parent.add(m)
  return m
}

/** A box sign hung on two rods, lettered on both faces. */
function hung(parent: THREE.Object3D, w: number, h: number, face: THREE.Material, back: THREE.Material, at: [number, number, number], ceiling: number, ry: number) {
  const g = new THREE.Group()
  const dark = new THREE.MeshBasicMaterial({ color: '#0a0c10' })
  const rod = new THREE.MeshBasicMaterial({ color: '#5a5d61' })
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.11), dark))
  plane(g, w, h, face, [0, 0, 0.057])
  plane(g, w, h, back, [0, 0, -0.057], Math.PI)
  for (const x of [-w * 0.36, w * 0.36]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, ceiling - at[1] - h / 2, 8), rod)
    r.position.set(x, (ceiling - at[1] + h / 2) / 2, 0)
    g.add(r)
  }
  g.position.set(...at)
  g.rotation.y = ry
  parent.add(g)
  return g
}

export class Platform {
  private band: THREE.InstancedMesh
  private colA: THREE.MeshBasicMaterial
  private walls: THREE.MeshBasicMaterial
  private front: THREE.MeshBasicMaterial
  private back: THREE.MeshBasicMaterial
  private ends: THREE.MeshBasicMaterial
  private strip: THREE.MeshBasicMaterial
  private picture: THREE.MeshBasicMaterial
  private ads: THREE.MeshBasicMaterial[] = []
  private adArt = new Map<string, THREE.Texture>()
  board = S.board()
  station!: Station

  private e: Engine
  constructor(e: Engine) {
    this.e = e
    const g = e.platform
    const blank = new THREE.Texture()
    const row = (w: number, h: number, mat: THREE.Material, spots: [number, number, number, number][]) => {
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), mat, spots.length)
      const m = new THREE.Matrix4()
      spots.forEach(([x, y, z, ry], i) => im.setMatrixAt(i, m.makeRotationY(ry).setPosition(x, y, z)))
      im.frustumCulled = false
      g.add(im)
      return im
    }
    const bays = Array.from({ length: 11 }, (_, i) => (i - 5) * 6)
    this.band = row(6, 0.63, lit(blank), bays.map((x) => [x, 2.545, 0.1625, 0]))
    const joints = bays.slice(1).map((x) => x - 3)
    this.colA = lit(blank, 0.8, { transparent: true })
    row(0.56, 1.68, this.colA, joints.flatMap((x) => [[x - 0.402, 1.62, 3.35, -Math.PI / 2], [x + 0.402, 1.62, 3.35, Math.PI / 2], [x, 1.62, 2.947, Math.PI]] as [number, number, number, number][]))
    this.walls = lit(blank, 0.62, { transparent: true })
    row(3.4, 0.748, this.walls, bays.filter((_, i) => i % 2 === 1).map((x) => [x, 1.86, 5.155, Math.PI]))
    const arrows = lit(S.doorArrows(), 0.5)
    for (const x of bays) plane(g, 1.9, 0.46, arrows, [x, 0.005, 0.39], 0, -Math.PI / 2)
    bays.filter((_, i) => i % 2 === 0).forEach((x) => {
      const m = lit(blank, 0.95)
      this.ads.push(m)
      plane(g, 1.82, 1.76, new THREE.MeshBasicMaterial({ color: '#6d7073' }), [x, 1.6, 5.154], Math.PI)
      plane(g, 1.76, 1.7, m, [x, 1.6, 5.15], Math.PI)
    })
    this.front = lit(blank)
    this.back = lit(blank)
    for (const x of [7.2, 19.2, -10.8]) hung(g, 1.9, 0.42, this.front, this.back, [x, 2.56, 2.2], 3.0, -Math.PI / 2)
    const screen = lit(this.board)
    for (const x of [3.6, -8.4]) hung(g, 1.35, 0.45, screen, screen, [x, 2.55, 1.98], 3.0, -Math.PI / 2)
    this.strip = lit(blank, 0.96)
    plane(e.train, 2.56, 0.11, this.strip, [0, 2.235, -2.914])
    this.picture = lit(blank, 0)
    plane(e.train, 2.48, 1.4, this.picture, [0, 1.42, -2.926])
    this.ends = new THREE.MeshBasicMaterial({ map: tex('tile_c', 0.6, true) })
    for (const s of [-1, 1]) {
      const m = plane(g, 5.2, 3.1, this.ends, [s * 32.9, 1.5, 2.6], (-s * Math.PI) / 2)
      const uv = m.geometry.getAttribute('uv') as THREE.BufferAttribute
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5.2, uv.getY(i) * 3.1)
      plane(g, 1.6, 2.2, new THREE.MeshBasicMaterial({ color: '#54575a' }), [s * 32.88, 1.1, 2.4], (-s * Math.PI) / 2)
    }
  }

  set(s: Station) {
    this.station = s
    const swap = (m: THREE.MeshBasicMaterial, t: THREE.Texture) => { m.map?.dispose(); m.map = t; m.needsUpdate = true }
    swap(this.band.material as THREE.MeshBasicMaterial, S.band(s))
    swap(this.colA, S.column(s))
    swap(this.walls, S.wall(s))
    swap(this.front, S.hanging(s))
    swap(this.back, S.hanging(s, true))
    swap(this.strip, S.strip(s))
    this.e.mats.tile.color.set(s.tile).lerp(new THREE.Color('#8a8782'), 0.14).multiplyScalar(0.92)
    this.picture.color.setScalar(0)
    if (s.project) void S.poster(s.id).then((t) => { if (this.station === s) { swap(this.picture, t); this.picture.color.setScalar(0.62) } }).catch(() => {}) // without it the screen stays dark
    this.ends.color.set(s.tile).multiplyScalar(0.55)
    this.e.accent(LINES[s.line].color)
    // adverts for the other projects, nearest first the ones on this line
    const others = STATIONS.filter((x) => x.id !== s.id).sort((a, b) => Number(b.line === s.line) - Number(a.line === s.line))
    const order = [2, 3, 1, 4, 0, 5]
    order.forEach((slot, i) => {
      const o = others[i % others.length] // adverts repeat, as they do in a station
      if (!this.adArt.has(o.id)) this.adArt.set(o.id, S.advert(o))
      this.ads[slot].map = this.adArt.get(o.id)!
      this.ads[slot].needsUpdate = true
    })
  }
}

export class Hall {
  gate: THREE.CanvasTexture
  /** the lift's doors, there only while he steps out of it */
  private lift: THREE.Mesh[] = []
  private opening = 9
  tia!: THREE.Mesh
  constructor(e: Engine) {
    const g = e.hall
    this.gate = S.gateSign('00:00') as THREE.CanvasTexture
    plane(g, 6.56, 0.505, lit(this.gate), [0, 2.79, 2.7245])
    plane(g, 6.56, 0.505, lit(S.wayOut()), [0, 2.79, 2.4955], Math.PI)
    const projects = STATIONS
    const art = projects.map(S.advert)
    const spots: [number, number][] = [[-1, 7.8], [1, 7.8], [-1, 5.4], [1, 5.4], [-1, -1.8], [1, -1.8], [-1, -4.2], [1, -4.2], [-1, -6.6], [1, -6.6]]
    spots.forEach(([side, z], i) => plane(g, 1.755, 1.695, lit(art[i % art.length], 0.95), [side * 6.42, 1.52, z], (-side * Math.PI) / 2))
    S.mapPicture().then((t) => plane(g, 4.236, 2.38, lit(t, 0.98), [0, 1.81, -8.93]))
    this.addRunners(g)
    const tag = (zh: string, en: string) => S.sign(900, 200, (c, w, h) => {
      c.fillStyle = '#141c29'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#fff'
      c.font = '700 104px "StationSong", serif'
      const a = c.measureText(zh).width
      c.font = '600 72px "StationSans", sans-serif'
      const b = c.measureText(en).width
      const x = (w - a - b - 40) / 2
      c.fillText(en, x + a + 40, 126)
      c.font = '700 104px "StationSong", serif'
      c.fillText(zh, x, 136)
    })
    for (const [x, zh, en] of [[-4.3, '往月台', 'To platforms'], [4.3, '往月台', 'To platforms']] as const) plane(g, 1.8, 0.4, lit(tag(zh, en)), [x, 2.78, -8.93])
    // the notice stands on the floor beside the seats
    const steel = new THREE.MeshStandardMaterial({ color: '#b9bcc0', metalness: 1, roughness: 0.34 })
    e.wear([steel], e.hallRoom)
    const part = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, steel)
      m.position.set(x, y, z)
      g.add(m)
    }
    part(new THREE.BoxGeometry(0.44, 0.58, 0.02), -0.82, 1.0, 9.76)
    part(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 20), -0.82, 0.36, 9.74)
    part(new THREE.CylinderGeometry(0.17, 0.18, 0.018, 48), -0.82, 0.009, 9.74)
    const under = shade(0.62, 0.62)
    under.position.set(-0.82, under.position.y, 9.74)
    g.add(under)
    plane(g, 0.42, 0.56, lit(S.noDogs(), 0.9), [-0.82, 1.0, 9.772])
    this.addGateLights(g)
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.0, 0.03), steel)
      leaf.position.set(-4.3 + s * 0.603, 1.5, -8.3) // just ahead of the eye, which the passage holds back at -8.6; leaf.visible = false
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.008, 3.0, 0.04), new THREE.MeshBasicMaterial({ color: '#08090a' })) // the rubber where the two meet
      seam.position.x = -s * 0.596; leaf.add(seam)
      g.add(leaf); this.lift.push(leaf)
    }
    this.tia = this.wake(g.children.find((o) => o.name.startsWith('tia')) as THREE.Mesh)
  }

  /** Arrows on the ends of the gates and the lit pads you touch a card to. */
  private addGateLights(g: THREE.Object3D) {
    const go = S.sign(128, 128, (c) => {
      c.fillStyle = '#04140b'; c.fillRect(0, 0, 128, 128)
      c.strokeStyle = '#35f08a'; c.lineWidth = 15
      c.beginPath(); c.moveTo(64, 106); c.lineTo(64, 28); c.moveTo(30, 60); c.lineTo(64, 25); c.lineTo(98, 60); c.stroke()
    })
    const stop = S.sign(128, 128, (c) => {
      c.fillStyle = '#170405'; c.fillRect(0, 0, 128, 128)
      c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(64, 64, 44, 0, 7); c.fill()
      c.fillStyle = '#fff'; c.fillRect(34, 55, 60, 18)
    })
    const pad = S.sign(256, 256, (c) => {
      c.fillStyle = '#ffc62b'; c.fillRect(0, 0, 256, 256)
      c.strokeStyle = '#1d2023'; c.lineWidth = 11
      c.beginPath(); c.roundRect(46, 96, 118, 78, 12); c.stroke()
      for (const r of [40, 66, 92]) { c.beginPath(); c.arc(150, 135, r, -0.75, 0.75); c.stroke() }
    })
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.88
      plane(g, 0.15, 0.15, lit(i === 0 ? stop : go, 1.7), [x, 0.73, 3.4215])
      plane(g, 0.15, 0.2, lit(pad, 1.15), [x, 1.0425, 3.15], 0, -Math.PI / 2 + 0.077)
    }
  }

  /** Small trains that run along the lines of the wall map. */
  private runners: { m: THREE.Mesh; path: SVGPathElement; len: number; at: number; dir: number }[] = []
  private addRunners(g: THREE.Object3D) {
    for (const [i, l] of Object.values(LINES).entries()) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', PATHS[l.id])
      const m = plane(g, 0.07, 0.022, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6) }), [0, 0, -8.926])
      this.runners.push({ m, path, len: path.getTotalLength(), at: i * 90, dir: 1 })
    }
  }
  private run(dt: number) {
    for (const r of this.runners) {
      r.at += r.dir * dt * 62
      if (r.at > r.len || r.at < 0) { r.dir *= -1; r.at = Math.min(r.len, Math.max(0, r.at)) }
      const a = r.path.getPointAtLength(r.at), b = r.path.getPointAtLength(Math.min(r.len, r.at + 2)), c = r.path.getPointAtLength(Math.max(0, r.at - 2))
      r.m.position.x = (a.x / MAP_W - 0.5) * 4.236
      r.m.position.y = 1.81 + (0.5 - a.y / MAP_H) * 2.38
      r.m.rotation.z = -Math.atan2(b.y - c.y, b.x - c.x)
    }
  }

  /** Tia, from a photo, modelled in relief and shaded by the hall's light. The shader makes her breathe,
   * blink, tilt her head and wag. */
  private uTime = { value: 0 }
  private uFlick = { value: 0 }
  private uBlink = { value: 0 }
  private flick = 0
  private blink = 3
  private wake(m: THREE.Mesh) {
    const map = picture('/station/tia.webp', false) // her shape was cut from the photo as it lies in the file
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    map.flipY = false
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, color: new THREE.Color('#fff6ea').multiplyScalar(SIGN * 1.02) })
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: this.uTime, uFlick: this.uFlick, uBlink: this.uBlink })
      const head = `uniform float uTime, uFlick, uBlink;
        float near_( vec2 q, vec2 c, vec2 r ) { vec2 d = ( q - c ) / r; return exp( -dot( d, d ) ); }`
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${head}`).replace(
        '#include <map_fragment>',
        `vec2 q_ = vMapUv; // 0 to 1 across her photo, from its top left
         float in_ = sin( uTime * 2.2 );
         q_ -= ( q_ - vec2( 0.45, 0.6 ) ) * vec2( 0.006, 0.02 ) * in_ * near_( q_, vec2( 0.42, 0.42 ), vec2( 0.17, 0.17 ) );
         // head: a slow tilt about the neck
         float head_ = near_( q_, vec2( 0.7, 0.37 ), vec2( 0.15, 0.2 ) );
         float a_ = head_ * ( sin( uTime * 0.53 ) * 0.022 + sin( uTime * 0.29 + 1.0 ) * 0.028 + uFlick * 0.045 );
         vec2 n_ = ( q_ - vec2( 0.7, 0.6 ) ) * vec2( 1.23, 1.0 );
         q_ = vec2( 0.7, 0.6 ) + ( mat2( cos( a_ ), sin( a_ ), -sin( a_ ), cos( a_ ) ) * n_ ) / vec2( 1.23, 1.0 );
         float ear_ = near_( q_, vec2( 0.575, 0.52 ), vec2( 0.035, 0.12 ) ) + near_( q_, vec2( 0.835, 0.47 ), vec2( 0.035, 0.12 ) );
         q_.x += ear_ * ( sin( uTime * 1.4 ) * 0.0025 + uFlick * sin( uTime * 24.0 ) * 0.012 );
         // tail: a wag that grows towards the tip
         float tail_ = smoothstep( 0.315, 0.16, q_.x ) * step( q_.y, 0.53 );
         float w_ = tail_ * sin( uTime * 7.5 ) * ( 0.05 + 0.13 * uFlick ) * smoothstep( 0.1, 0.7, sin( uTime * 0.5 ) + uFlick * 2.0 );
         vec2 r_ = ( q_ - vec2( 0.315, 0.42 ) ) * vec2( 1.23, 1.0 );
         q_ = vec2( 0.315, 0.42 ) + ( mat2( cos( w_ ), sin( w_ ), -sin( w_ ), cos( w_ ) ) * r_ ) / vec2( 1.23, 1.0 );
         // eyelids: the fur above each eye slides down over it
         float lid_ = uBlink * ( near_( q_, vec2( 0.6625, 0.374 ), vec2( 0.024, 0.026 ) ) + near_( q_, vec2( 0.749, 0.376 ), vec2( 0.024, 0.026 ) ) );
         vec4 sampledDiffuseColor = texture2D( map, q_ );
         vec4 fur_ = texture2D( map, q_ - vec2( 0.0, 0.055 ) );
         sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, fur_.rgb * 0.8, smoothstep( 0.35, 0.6, lid_ ) );
         diffuseColor *= sampledDiffuseColor;`,
      )
    }
    m.material = mat
    const dark = picture('/station/tia_shadow.webp')
    const shade = plane(m.parent!, 1.3, 0.54, new THREE.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), [-1.7, 0.4425, 9.97], 0, -Math.PI / 2)
    shade.renderOrder = 1
    m.renderOrder = 2
    m.frustumCulled = false
    return m
  }
  /** She is modelled in relief, for someone in front of her, so she turns a little with whoever looks. */
  face(eye: THREE.Vector3) {
    const px = -1.7, pz = 9.97
    const a = THREE.MathUtils.clamp(Math.atan2(eye.x - px, eye.z - pz) * 0.62, -0.85, 0.85)
    this.tia.rotation.y = a
    this.tia.position.set(px - (px * Math.cos(a) + pz * Math.sin(a)), 0, pz - (-px * Math.sin(a) + pz * Math.cos(a)))
  }
  /** Tia flicks an ear now and then, and when you say hello. */
  /** He has come up in the lift: its doors are shut in front of him, and then they part. */
  arrive() { this.opening = 0; for (const q of this.lift) q.visible = true; this.part() }
  private part() {
    const open = THREE.MathUtils.smoothstep(this.opening, 0.55, 1.6)
    this.lift.forEach((q, i) => { const s = i ? 1 : -1; q.scale.x = 1 - 0.97 * open; q.position.x = -4.3 + s * (0.603 + 1.17 * open); q.visible = this.opening < 2.4 })
  }
  pat() { this.flick = 1 }
  step(dt: number) {
    this.uTime.value += dt
    if (this.opening < 2.4) { this.opening += dt; this.part() }
    this.run(dt)
    if (Math.random() < dt / 11) this.flick = 1
    this.flick = Math.max(0, this.flick - dt * 0.9)
    this.uFlick.value = this.flick * this.flick
    this.blink -= dt
    if (this.blink < 0) this.blink = 1.5 + Math.random() * 4
    this.uBlink.value = this.blink < 0.16 ? Math.sin((this.blink / 0.16) * Math.PI) : 0
  }
}
