import * as THREE from 'three'
import type { Engine } from './engine'
import { LINES, STATIONS, type Station } from './data'
import * as S from './signs'
import { tex } from './materials'

/** Hangs the signs, adverts and names in the two rooms and changes them from station to station. */

const lit = (map: THREE.Texture, k = 1, o: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k), toneMapped: false, ...o })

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
    this.e.mats.tile.color.set(s.tile)
    this.ends.color.set(s.tile).multiplyScalar(0.55)
    this.e.accent(LINES[s.line].color)
    // adverts for the other projects, nearest first the ones on this line
    const others = STATIONS.filter((x) => x.kind === 'project' && x.id !== s.id).sort((a, b) => Number(b.line === s.line) - Number(a.line === s.line))
    const order = [2, 3, 1, 4, 0, 5]
    order.forEach((slot, i) => {
      const o = others[i]
      if (!this.adArt.has(o.id)) this.adArt.set(o.id, S.advert(o))
      this.ads[slot].map = this.adArt.get(o.id)!
      this.ads[slot].needsUpdate = true
    })
  }
}

export class Hall {
  gate: THREE.CanvasTexture
  tia!: THREE.Mesh
  constructor(e: Engine) {
    const g = e.hall
    this.gate = S.gateSign('00:00|00:00') as THREE.CanvasTexture
    plane(g, 6.56, 0.505, lit(this.gate), [0, 2.79, 2.7245])
    const projects = STATIONS.filter((s) => s.kind === 'project')
    const spots: [number, number][] = [[-1, 7.8], [1, 7.8], [-1, 5.4], [1, 5.4], [-1, -1.8], [1, -1.8], [-1, -4.2], [1, -4.2], [-1, -6.6], [1, -6.6]]
    spots.forEach(([side, z], i) => plane(g, 1.755, 1.695, lit(S.advert(projects[i]), 0.95), [side * 6.42, 1.52, z], (-side * Math.PI) / 2))
    S.mapPicture().then((t) => plane(g, 4.236, 2.38, lit(t, 0.98), [0, 1.81, -8.93]))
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
    for (const [x, zh, en] of [[-4.3, '往列車', 'To trains'], [4.3, '往機場', 'To airport']] as const) plane(g, 1.8, 0.4, lit(tag(zh, en)), [x, 2.78, -8.93])
    // the notice stands on the floor beside the seats
    const post = new THREE.MeshBasicMaterial({ color: '#4b4e52' })
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), post)
      m.position.set(x, y, z)
      g.add(m)
    }
    box(0.44, 0.58, 0.02, -0.78, 1.0, 8.96)
    box(0.03, 0.72, 0.03, -0.78, 0.36, 8.94)
    box(0.34, 0.02, 0.26, -0.78, 0.01, 8.94)
    plane(g, 0.42, 0.56, lit(S.noDogs(), 0.9), [-0.78, 1.0, 8.972])
    this.tia = this.addTia(g)
  }

  /** Tia, from a photo, lying along the seats with one paw over the edge. The shader breathes. */
  private uTime = { value: 0 }
  private uFlick = { value: 0 }
  private flick = 0
  private addTia(g: THREE.Object3D) {
    const w = 0.66, h = (w * 1252) / 945
    const map = new THREE.TextureLoader().load('/station/tia.webp')
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, color: '#d9d2c8', toneMapped: false })
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.uTime
      s.uniforms.uFlick = this.uFlick
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime, uFlick;').replace(
        '#include <map_fragment>',
        `vec2 q_ = vMapUv;
         float breath_ = sin( uTime * 2.1 ) * 0.5 + 0.5;
         float chest_ = exp( -dot( ( q_ - vec2( 0.12, 0.55 ) ) * vec2( 3.0, 4.0 ), ( q_ - vec2( 0.12, 0.55 ) ) * vec2( 3.0, 4.0 ) ) );
         q_.y -= ( q_.y - 0.42 ) * chest_ * breath_ * 0.045;
         float head_ = smoothstep( 0.32, 0.5, q_.x );
         q_ += head_ * vec2( 0.0016, 0.0035 ) * sin( uTime * 2.1 - 0.7 );
         vec2 jaw_ = ( q_ - vec2( 0.585, 0.43 ) ) * vec2( 9.0, 11.0 );
         q_ -= vec2( 0.004, -0.007 ) * exp( -dot( jaw_, jaw_ ) ) * ( sin( uTime * 9.0 ) * 0.5 + 0.5 ) * smoothstep( -0.2, 0.5, sin( uTime * 0.45 ) );
         float ear_ = smoothstep( 0.79, 0.98, q_.x );
         q_.y += ear_ * ( uFlick * sin( uTime * 26.0 ) * 0.035 + sin( uTime * 1.3 ) * 0.005 );
         vec4 sampledDiffuseColor = texture2D( map, q_ );
         diffuseColor *= sampledDiffuseColor;
         diffuseColor.rgb *= mix( 0.62, 1.0, smoothstep( 0.05, 0.5, q_.y ) );`,
      )
    }
    // soft shadow under Tia
    const shade = S.sign(128, 32, (c, sw, sh) => {
      const grd = c.createRadialGradient(sw / 2, sw / 2, 4, sw / 2, sw / 2, sw / 2)
      grd.addColorStop(0, 'rgba(0,0,0,.75)')
      grd.addColorStop(1, 'rgba(0,0,0,0)')
      c.scale(1, sh / sw)
      c.fillStyle = grd
      c.fillRect(0, 0, sw, sw)
    })
    const sm = new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })
    plane(g, 0.8, 0.3, sm, [-2.5, 0.452, 8.86], 0, -Math.PI / 2)
    const m = plane(g, w, h, mat, [-2.83 + w / 2, 0.435 - h * (0.5 - 802 / 1252) , 9.015])
    m.renderOrder = 6
    return m
  }
  /** Tia flicks an ear now and then, and when you say hello. */
  pat() { this.flick = 1 }
  step(dt: number) {
    this.uTime.value += dt
    if (Math.random() < dt / 9) this.flick = 1
    this.flick = Math.max(0, this.flick - dt * 1.6)
    this.uFlick.value = this.flick * this.flick
  }
}
