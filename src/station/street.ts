import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { christmas } from './neon'
import { patch, sign } from './signs'
import * as sound from './sound'
import { SEATS, beenAway, still } from './stands'

/** What stands along the promenade besides the water: the old railway's clock tower at the Star Ferry
 * end, trees and benches, and an ice cream van. +x is west. */
const VAN = { x: 8.6, z: 7.75 }
const TOWER = { x: 104, z: 7 }
export const FIR = { x: -5.25, z: 7.65, r: 1.55, tall: 6.4 }

const many = (n: number, f: (i: number) => THREE.BufferGeometry) => mergeGeometries(Array.from({ length: n }, (_, i) => f(i)))!
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

export class Street {
  root = new THREE.Group()
  private face: THREE.CanvasTexture
  private hands = 0
  private t = { value: 0 }
  private tall = { value: 1 }
  private phrase = 0
  private rest = 0
  /** what can be pressed: the dial of the clock tower that looks at the van, and the van's hatch */
  chimeAt = { x: TOWER.x, y: 31, z: TOWER.z - 3.3 }
  vanAt = { x: VAN.x, y: 1.6, z: VAN.z - 1.1 }
  /** the benches he can have */
  mine = SEATS.promenade
  private cone: [THREE.Mesh, THREE.Mesh] | null = null
  private shook = 9
  private seen = 0
  private quiet = still()

  /** The tower strikes its four notes. */
  chime() { sound.towerChime() }
  /** The van's bell, and the big cone on its roof nods with it. */
  ringVan() { sound.vanBell(); this.shook = 0 }
  private nod() {
    const a = this.quiet || this.shook >= 1.4 ? 0 : Math.sin(this.shook * 14) * 0.16 * (1 - this.shook / 1.4)
    for (const o of this.cone!) o.rotation.z = a
  }

  constructor() {
    this.face = this.tower()
    this.trees()
    this.van()
  }

  /** The Kowloon-Canton Railway clock tower: red brick and granite, 44 metres and a rod of 7, lit from below. */
  private tower() {
    const g = new THREE.Group()
    g.position.set(TOWER.x, 0, TOWER.z)
    const lit = (c: string, brick: boolean) => new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(c) } },
      vertexShader: 'varying vec3 q; varying vec3 n; void main() { q = position; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform vec3 c; varying vec3 q; varying vec3 n;
        void main() {
          // floodlights at the foot, and more on the ledge under the clock
          float up = 0.30 + 0.95 * exp( -max( q.y, 0.0 ) / 13.0 ) + 0.85 * exp( -max( q.y - 28.0, 0.0 ) / 7.0 ) * step( 28.0, q.y );
          float side = 0.62 + 0.38 * abs( n.x ) + 0.12 * n.z; if ( n.y > 0.5 ) side = 0.25;
          vec3 k = c;
          ${brick ? 'float row = abs( fract( q.y / 1.35 ) - 0.5 ); k *= 0.90 + 0.10 * smoothstep( 0.40, 0.46, row ); float slit = step( abs( abs( n.x ) > 0.5 ? q.z : q.x ), 0.42 ) * step( 0.42, fract( q.y / 5.6 ) ) * step( fract( q.y / 5.6 ), 0.86 ) * step( q.y, 27.0 ) * step( 7.0, q.y ); k *= 1.0 - 0.86 * slit;' : ''}
          gl_FragColor = vec4( k * vec3( 1.0, 0.84, 0.64 ) * up * side * 0.62, 1.0 );
        }`,
    })
    const brick = lit('#93503f', true), granite = lit('#cbbfa9', false)
    g.add(new THREE.Mesh(box(6, 27, 6, 0, 15, 0), brick))
    const eight = (r0: number, r1: number, h: number, y: number) => new THREE.CylinderGeometry(r0, r1, h, 8).rotateY(Math.PI / 8).translate(0, y, 0).toNonIndexed()
    const stone = [
      box(7.4, 2, 7.4, 0, 1, 0), box(6.9, 4, 6.9, 0, 4, 0), box(7.2, 0.4, 7.2, 0, 6.1, 0),
      ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.95, 22, 0.95, x * 2.72, 17, z * 2.72))),
      box(7.3, 0.7, 7.3, 0, 28, 0), box(6.5, 5.2, 6.5, 0, 31, 0), box(7.7, 0.55, 7.7, 0, 33.8, 0), box(6.7, 0.7, 6.7, 0, 34.4, 0),
    ].map((q) => q.toNonIndexed())
    // the open belfry, its columns and dome
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; stone.push(new THREE.CylinderGeometry(0.3, 0.34, 4.4, 10).translate(Math.cos(a) * 2.25, 37, Math.sin(a) * 2.25).toNonIndexed()) }
    stone.push(eight(1.5, 1.5, 4.4, 37), eight(2.95, 2.8, 0.6, 39.5), new THREE.SphereGeometry(2.45, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 39.7, 0).toNonIndexed(), eight(0.55, 0.7, 1.4, 42.7), new THREE.ConeGeometry(0.6, 1, 10).translate(0, 43.8, 0).toNonIndexed(), new THREE.CylinderGeometry(0.05, 0.1, 7, 6).translate(0, 47.5, 0).toNonIndexed())
    g.add(new THREE.Mesh(mergeGeometries(stone)!, granite))
    const face = sign(256, 256, (c) => this.clock(c)) as THREE.CanvasTexture
    const dial = new THREE.CircleGeometry(1.95, 40)
    const faces = [0, 1, 2, 3].map((i) => dial.clone().translate(0, 0, 3.27).rotateY((i * Math.PI) / 2).translate(0, 31, 0))
    g.add(new THREE.Mesh(mergeGeometries(faces)!, new THREE.MeshBasicMaterial({ map: face, color: new THREE.Color(1.05, 0.98, 0.84) })))
    this.root.add(g)
    return face
  }

  /** The time in Hong Kong, now. */
  private clock(c: CanvasRenderingContext2D) {
    const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Hong_Kong', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':').map(Number)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#fff3d6'; c.fillRect(0, 0, 256, 256)
    c.translate(128, 128)
    c.strokeStyle = '#231a12'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 120, 0, 7); c.stroke()
    const line = (a: number, from: number, to: number, w: number) => { c.lineWidth = w; c.beginPath(); c.moveTo(Math.sin(a) * from, -Math.cos(a) * from); c.lineTo(Math.sin(a) * to, -Math.cos(a) * to); c.stroke() }
    for (let i = 0; i < 12; i++) line((i / 6) * Math.PI, 84, 108, i % 3 ? 7 : 13)
    line(((h % 12) + m / 60) * (Math.PI / 6), -14, 62, 15)
    line(m * (Math.PI / 30), -18, 96, 9)
  }

  private trees() {
    let seed = 77
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    const spots = [-24.5, -13.5, -2.5, 19.5, 30.5, 41.5, 52.5, 63.5]
    const bark = new THREE.MeshStandardMaterial({ color: '#4b3c2e', roughness: 0.95 })
    const wood: THREE.BufferGeometry[] = []
    const LEAVES = 1100, HEDGE = 5200, NEEDLES = 11000, bulbs: number[] = [] // x, y, z and when each one twinkles
    const bulb = (x: number, y: number, z: number) => bulbs.push(x, y, z, r())
    const card = new THREE.BufferGeometry()
    card.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.5, 0.16, 0.07, 1, 0, 0, 0.5, -0.16, 0.07], 3))
    card.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3))
    card.setIndex([0, 2, 1, 0, 3, 2])
    const leaves = new THREE.InstancedMesh(card, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, side: THREE.DoubleSide, envMapIntensity: 0.8, emissive: '#160d03' }), spots.length * LEAVES + HEDGE + (christmas() ? NEEDLES : 0))
    const o = new THREE.Object3D(), tint = new THREE.Color()
    spots.forEach((x, t) => {
      const z = 9.2 + r() * 0.5, h = 2.7 + r() * 0.5
      wood.push(new THREE.CylinderGeometry(0.1, 0.17, h, 9).translate(x, h / 2, z))
      // wound with lights, as the trees here are every December: up the trunk, and through the leaves
      for (let i = 0; i < 84; i++) { const k = i / 84, a = k * 6.2832 * 11, d = 0.195 - 0.07 * k; bulb(x + Math.cos(a) * d, 0.25 + k * (h - 0.3), z + Math.sin(a) * d) }
      const heads: [number, number, number, number][] = []
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.28 + r(), out = i ? 0.75 + r() * 0.65 : 0, up = h + 0.7 + r() * 1.1 + (i ? 0 : 0.9)
        heads.push([x + Math.cos(a) * out, up, z + Math.sin(a) * out, 0.75 + r() * 0.35])
        const from = new THREE.Vector3(x, h - 0.15, z), to = new THREE.Vector3(...(heads[i].slice(0, 3) as [number, number, number])), len = from.distanceTo(to)
        wood.push(new THREE.CylinderGeometry(0.022, 0.06, len, 6).translate(0, len / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())).translate(from.x, from.y, from.z))
      }
      for (let i = 0; i < 150; i++) { const [hx, hy, hz, size] = heads[i % 6], a = r() * 6.2832, y = r() * 2 - 1, k = Math.sqrt(1 - y * y), d = size * (0.80 + 0.3 * r()); bulb(hx + Math.cos(a) * k * d, hy + y * d * 0.72, hz + Math.sin(a) * k * d) }
      for (let i = 0; i < LEAVES; i++) {
        const [hx, hy, hz, size] = heads[i % 6], a = r() * 6.28, y = r() * 2 - 1, d = size * (0.55 + 0.5 * r()), k = Math.sqrt(1 - y * y)
        o.position.set(hx + Math.cos(a) * k * d, hy + y * d * 0.72, hz + Math.sin(a) * k * d)
        o.rotation.set(r() * 1.6 - 0.8, r() * 6.28, r() * 1.8 - 1.1)
        o.scale.setScalar(0.15 + r() * 0.13)
        o.updateMatrix()
        leaves.setMatrixAt(t * LEAVES + i, o.matrix)
        leaves.setColorAt(t * LEAVES + i, tint.setHSL(0.26 + r() * 0.06, 0.38, 0.08 + r() * 0.08))
      }
    })
    // the hedge behind: leaves over the top and down the near side, and a net of lights on it
    for (let i = 0; i < HEDGE; i++) {
      const x = -34 + r() * 102, top = r() < 0.42
      o.position.set(x, top ? 0.74 + r() * 0.07 : 0.06 + r() * 0.72, top ? 9.36 + r() * 0.9 : 9.35 - r() * 0.05)
      o.rotation.set(top ? -1.2 + r() * 0.8 : r() * 1.4 - 0.7, r() * 6.28, r() * 1.8 - 0.6); o.scale.setScalar(0.11 + r() * 0.10); o.updateMatrix()
      leaves.setMatrixAt(spots.length * LEAVES + i, o.matrix); leaves.setColorAt(spots.length * LEAVES + i, tint.setHSL(0.27 + r() * 0.06, 0.42, 0.07 + r() * 0.08))
    }
    if (christmas()) this.fir(r, bulb, (i, at, a, droop, size, light) => {
      o.position.set(...at); o.rotation.set(0, -a, droop); o.scale.set(size, size * 0.4, size); o.updateMatrix()
      leaves.setMatrixAt(spots.length * LEAVES + HEDGE + i, o.matrix); leaves.setColorAt(spots.length * LEAVES + HEDGE + i, tint.setHSL(0.37 + r() * 0.04, 0.5, light))
    }, NEEDLES)
    for (let x = -34; x < 68; x += 0.3) bulb(x, 0.42 + 0.30 * Math.sin(x * 5.236), 9.29)
    const net = new THREE.BufferGeometry(); net.setAttribute('position', new THREE.Float32BufferAttribute(bulbs.filter((_, i) => i % 4 < 3), 3)); net.setAttribute('one', new THREE.Float32BufferAttribute(bulbs.filter((_, i) => i % 4 === 3), 1))
    const lights = new THREE.Points(net, new THREE.ShaderMaterial({
      uniforms: { t: this.t, tall: this.tall }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float one; uniform float t, tall; varying float a; void main() { vec4 v = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * v; float s = 0.19 * projectionMatrix[1][1] * tall * 0.5 / -v.z;
        a = ( 0.72 + 0.28 * sin( t * ( 0.7 + one * 1.9 ) + one * 60.0 ) ) * min( 1.0, s * s / 6.25 ); gl_PointSize = clamp( s, 2.5, 90.0 ); }`,
      fragmentShader: 'varying float a; void main() { float d = min( 1.0, length( gl_PointCoord - 0.5 ) * 2.0 ); gl_FragColor = vec4( a * ( vec3( 1.0, 0.86, 0.60 ) * 1.9 * smoothstep( 0.24, 0.12, d ) + vec3( 1.0, 0.56, 0.22 ) * 0.24 * pow( 1.0 - d, 2.2 ) ), 1.0 ); }',
    }))
    lights.frustumCulled = false; lights.renderOrder = 4
    lights.onBeforeRender = (q) => { const to = q.getRenderTarget(); this.tall.value = to ? to.height : q.domElement.height }
    this.root.add(lights)
    leaves.computeBoundingSphere()
    this.root.add(new THREE.Mesh(mergeGeometries(wood)!, bark), leaves)
    // benches under them: granite ends, slats
    const at = [-8, -2.5, 19.5, 25, 36]
    const slats = many(at.length * 5, (i) => box(1.9, 0.045, 0.085, at[Math.floor(i / 5)], 0.46, 7.55 + (i % 5) * 0.105))
    const ends = many(at.length * 2, (i) => box(0.16, 0.44, 0.5, at[Math.floor(i / 2)] + (i % 2 ? 0.75 : -0.75), 0.22, 7.76))
    this.root.add(new THREE.Mesh(slats, new THREE.MeshStandardMaterial({ color: '#7a4f2c', roughness: 0.6 })), new THREE.Mesh(ends, new THREE.MeshStandardMaterial({ color: '#77736c', roughness: 0.85 })))
  }

  /** The big tree on the waterfront, there as long as the buildings wear their Christmas lights. */
  private fir(r: () => number, bulb: (x: number, y: number, z: number) => void, needle: (i: number, at: [number, number, number], a: number, droop: number, size: number, light: number) => void, n: number) {
    const g = new THREE.Group(), foot = 0.85
    g.position.set(FIR.x, 0, FIR.z)
    // boughs in rings, each hanging over the one below
    const wide = (k: number) => FIR.r * (1 - k) ** 0.92 * (0.80 + 0.26 * (1 - ((k * 9) % 1))) + 0.03
    const on = (k: number, a: number, out = 1): [number, number, number] => [FIR.x + Math.cos(a) * wide(k) * out, foot + k * FIR.tall, FIR.z + Math.sin(a) * wide(k) * out]
    for (let i = 0; i < n; i++) { const k = 1 - Math.sqrt(1 - r() * 0.998), a = r() * 6.2832, out = 0.62 + 0.3 * r(); needle(i, on(k, a, out), a + (r() - 0.5) * 1.5, -0.15 - r() * 0.75, (0.24 + r() * 0.20) * (1 - k * 0.45), 0.045 + 0.10 * r() * out) }
    for (let i = 0, k = 0, a = 0; i < 1500 && k < 0.985; i++) { bulb(...on(k, a, 1.0 + 0.06 * r())); const w = Math.max(0.1, wide(k)); a += 0.125 / w; k += 0.0078 * (0.125 / w) * 1.35 }
    g.add(new THREE.Mesh(new THREE.ConeGeometry(FIR.r * 0.74, FIR.tall * 0.97, 24).translate(0, foot + FIR.tall * 0.485, 0), new THREE.MeshStandardMaterial({ color: '#030a05', roughness: 1 })))
    // glass balls, red and gold
    const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.16, metalness: 0.75, envMapIntensity: 1.8, emissive: '#1c0a04' }), 150)
    const m = new THREE.Matrix4(), c = new THREE.Color()
    for (let i = 0; i < 150; i++) {
      const k = 0.02 + 0.93 * (1 - Math.sqrt(1 - (i + 0.5) / 150)), [x, y, z] = on(k, i * 2.39996, 1.0), s = (0.062 + 0.05 * r()) * (1 - k * 0.4)
      balls.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x - FIR.x, y - 0.05, z - FIR.z)); balls.setColorAt(i, c.set(i % 5 < 2 ? '#d8161c' : i % 5 < 4 ? '#f0b040' : '#e8e4dc'))
    }
    // the star
    const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, d = i % 2 ? 0.15 : 0.37; return new THREE.Vector2(Math.sin(a) * d, Math.cos(a) * d) })
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, -0.025), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd98a').multiplyScalar(3.2) }))
    star.position.y = foot + FIR.tall + 0.3; star.rotation.y = 0.6
    // a red drum to stand in, and presents round it
    const paint = (q: string, rough = 0.45) => new THREE.MeshStandardMaterial({ color: q, roughness: rough, emissive: q, emissiveIntensity: 0.10 })
    const red: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.62, 0.5, 0.8, 28).translate(0, 0.4, 0)], gold: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.632, 0.625, 0.07, 28).translate(0, 0.70, 0)], green: THREE.BufferGeometry[] = [], cream: THREE.BufferGeometry[] = []
    for (let i = 0; i < 11; i++) {
      const a = Math.PI + 0.25 + (i / 10) * (Math.PI - 0.5), d = 0.95 + (i % 3) * 0.24, w = 0.30 + r() * 0.26, h = 0.20 + r() * 0.30, e = 0.28 + r() * 0.2, turn = r() * 1.2 - 0.6
      const put = (q: THREE.BufferGeometry) => q.rotateY(turn).translate(Math.cos(a) * d, 0, Math.sin(a) * d)
      ;[red, green, cream][i % 3].push(put(box(w, h, e, 0, h / 2, 0)))
      const tie = i % 3 === 2 ? red : gold
      tie.push(put(box(0.05, h + 0.012, e + 0.012, 0, h / 2, 0)), put(box(w + 0.012, h + 0.012, 0.05, 0, h / 2, 0)))
      for (const s of [-1, 1]) tie.push(put(new THREE.TorusGeometry(0.055, 0.014, 6, 14).scale(1.25, 0.8, 1).rotateZ(s * 0.5).translate(s * 0.06, h + 0.045, 0)))
    }
    const join = (q: THREE.BufferGeometry[]) => mergeGeometries(q.map((p) => (p.index ? p.toNonIndexed() : p)))!
    g.add(balls, star, new THREE.Mesh(join(red), paint('#a8101a')), new THREE.Mesh(join(gold), paint('#d8a038', 0.3)), new THREE.Mesh(join(green), paint('#0f5a34')), new THREE.Mesh(join(cream), paint('#d8d0c0', 0.6)))
    this.root.add(g)
  }

  /** An ice cream van in red, white and blue, its hatch open to the promenade. */
  private van() {
    const g = new THREE.Group()
    g.position.set(VAN.x, 0, VAN.z)
    const paint = (c: string, rough = 0.36) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, envMapIntensity: 0.9 })
    const glow = (c: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })
    // the body as a side view, pushed out to its width; the front of the van is towards -x
    const body = (pts: [number, number][], holes: [number, number, number, number][] = []) => {
      const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
      for (const [x0, x1, y0, y1] of holes) s.holes.push(new THREE.Path([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(([x, y]) => new THREE.Vector2(x, y))))
      return new THREE.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -0.95)
    }
    const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); g.add(o); return o }
    const white = paint('#a9a69d'), red = paint('#8a1216'), blue = paint('#0f2c66'), black = paint('#0b0c0e', 0.5)
    add(body([[-2.62, 0.95], [-2.5, 1.25], [-2.0, 2.05], [-1.7, 2.5], [2.6, 2.5], [2.6, 0.95]], [[-0.55, 1.55, 1.28, 2.12]]), white)
    add(body([[-2.66, 0.62], [-2.64, 0.95], [2.62, 0.95], [2.62, 0.62]]), red)
    add(body([[-2.66, 0.32], [-2.66, 0.62], [2.62, 0.62], [2.62, 0.32]]), blue)
    // cab windows and windscreen
    const glass = new THREE.MeshStandardMaterial({ color: '#0a0f14', roughness: 0.06, envMapIntensity: 2.4 })
    for (const z of [-1.012, 1.012]) { const s = new THREE.Shape([[-2.2, 1.35], [-1.82, 2.0], [-1.0, 2.0], [-1.0, 1.35]].map(([x, y]) => new THREE.Vector2(x, y))); const w = add(new THREE.ShapeGeometry(s), glass); w.position.z = z; if (z < 0) { w.material = glass.clone(); (w.material as THREE.Material).side = THREE.BackSide } }
    const wind = add(new THREE.PlaneGeometry(1.75, 0.86), glass)
    wind.position.set(-2.31, 1.66, 0); wind.rotation.set(0, -Math.PI / 2, 0); wind.rotateX(-0.56)
    // wheels
    const tyres = many(4, (i) => new THREE.CylinderGeometry(0.34, 0.34, 0.24, 24).rotateX(Math.PI / 2).translate(i % 2 ? 1.65 : -1.7, 0.34, i < 2 ? -0.9 : 0.9))
    add(tyres, black)
    add(many(4, (i) => new THREE.CylinderGeometry(0.17, 0.17, 0.26, 16).rotateX(Math.PI / 2).translate(i % 2 ? 1.65 : -1.7, 0.34, i < 2 ? -0.9 : 0.9)), new THREE.MeshStandardMaterial({ color: '#c8ccd0', roughness: 0.25, metalness: 1 }))
    // inside the hatch: a lit wall, the machine, cones in their stacks
    const wall = sign(512, 220, (c, w, h) => {
      const k = c.createLinearGradient(0, 0, 0, h)
      k.addColorStop(0, '#f1dcb6'); k.addColorStop(1, '#8d7a5c')
      c.fillStyle = k; c.fillRect(0, 0, w, h)
      // shelves with tubs, and pictures of what there is
      c.fillStyle = 'rgba(60,45,30,.55)'; c.fillRect(20, 92, 220, 5); c.fillRect(20, 160, 220, 5)
      ;['#c9473a', '#f4ead6', '#6b3f22', '#e2a93b', '#f4ead6', '#8fb35a', '#c9473a'].forEach((q, i) => { c.fillStyle = q; c.fillRect(28 + i * 30, 58, 24, 34); c.fillRect(28 + ((i * 3) % 7) * 30, 132, 24, 28) })
      ;[300, 368, 436].forEach((x, i) => { c.fillStyle = '#fbf5ea'; c.fillRect(x, 46, 56, 92); c.fillStyle = '#c98a43'; c.beginPath(); c.moveTo(x + 16, 92); c.lineTo(x + 40, 92); c.lineTo(x + 28, 130); c.fill(); c.fillStyle = ['#fff3dc', '#e9a7ad', '#7b4a2a'][i]; c.strokeStyle = '#bba'; c.beginPath(); c.arc(x + 28, 82, 14, 0, 7); c.fill(); c.stroke() })
    })
    const back = add(new THREE.PlaneGeometry(2.3, 1.0), new THREE.MeshBasicMaterial({ map: wall, color: new THREE.Color(0.8, 0.8, 0.8) }))
    back.position.set(0.5, 1.7, 0.86); back.rotation.y = Math.PI
    add(box(2.3, 1.0, 0.04, 0.5, 1.7, 0.9), black)
    for (const x of [-0.62, 1.62]) add(box(0.05, 1.0, 1.8, x, 1.7, 0), paint('#6d6252', 0.8))
    add(box(2.3, 0.05, 1.8, 0.5, 2.18, 0), paint('#6d6252', 0.8))
    add(box(0.62, 0.62, 0.5, -0.18, 1.58, -0.2), new THREE.MeshStandardMaterial({ color: '#d5d8da', roughness: 0.25, metalness: 0.9 }))
    add(many(6, (i) => new THREE.ConeGeometry(0.045, 0.34, 10).rotateX(Math.PI).translate(0.68 + (i % 6) * 0.13, 1.47, -0.35)), paint('#c98a43', 0.8))
    add(box(2.3, 0.05, 0.42, 0.5, 1.25, -1.16), new THREE.MeshStandardMaterial({ color: '#c8ccd0', roughness: 0.3, metalness: 1 }))
    // seams, sills, bumpers, mirrors, plates, wheel arches
    const seam = glow('#241f1c', 1)
    add(mergeGeometries([-1, 1].flatMap((s) => [box(0.012, 1.5, 0.012, -0.86, 1.6, s * 1.003), box(0.012, 1.05, 0.012, -2.02, 1.1, s * 1.003), box(3.4, 0.012, 0.012, 0.9, 2.36, s * 1.003), box(0.16, 0.03, 0.03, -1.05, 1.2, s * 1.02)]).concat([box(0.012, 1.45, 0.012, 2.655, 1.65, 0), box(0.012, 0.012, 1.7, 2.655, 2.36, 0)]))!, seam)
    add(mergeGeometries([box(0.14, 0.2, 2.0, -2.7, 0.4, 0), box(0.14, 0.2, 2.0, 2.68, 0.4, 0), box(0.1, 0.26, 0.05, -2.2, 1.62, -1.2), box(0.1, 0.26, 0.05, -2.2, 1.62, 1.2), box(0.03, 0.03, 0.24, -2.18, 1.5, -1.1), box(0.03, 0.03, 0.24, -2.18, 1.5, 1.1)])!, black)
    add(many(4, (i) => new THREE.TorusGeometry(0.41, 0.055, 8, 22, Math.PI).translate(i % 2 ? 1.65 : -1.7, 0.36, i < 2 ? -0.99 : 0.99)), black)
    add(box(0.02, 0.12, 0.52, 2.765, 0.42, 0), glow('#e8b62a', 0.7)) // yellow behind, white in front, as here
    add(box(0.02, 0.12, 0.52, -2.785, 0.42, 0), glow('#e8e6df', 0.7))
    // its shadow on the ground
    const dark = sign(128, 64, (c, w, h) => { c.clearRect(0, 0, w, h); patch(c, 11, 11, w - 22, h - 22) })
    const under = add(new THREE.PlaneGeometry(6.4, 2.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dark, transparent: true, opacity: 0.86, depthWrite: false }))
    under.position.y = 0.012
    // the hatch's lid, held open, with a lamp under it
    const lid = add(box(2.24, 0.05, 0.86, 0, 0, -0.43), red)
    lid.position.set(0.5, 2.17, -1.0); lid.rotation.x = 0.24
    add(box(1.9, 0.03, 0.06, 0.5, 2.13, -1.08), glow('#fff0d2', 4))
    // the price board and the name
    const words = sign(1024, 170, (c, w, h) => {
      c.fillStyle = '#c4161c'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 104px "StationSong", serif'; c.fillText('軟雪糕', 290, 122)
      c.font = '700 74px "StationSans", sans-serif'; c.fillText('Soft ice cream', 712, 112)
    })
    const top = add(new THREE.PlaneGeometry(3.0, 0.5), new THREE.MeshBasicMaterial({ map: words, color: new THREE.Color(1.25, 1.25, 1.25) }))
    top.position.set(0.5, 2.82, -0.62); top.rotation.y = Math.PI
    add(box(3.1, 0.56, 0.1, 0.5, 2.82, -0.55), blue)
    // a cone as tall as a child on the roof's end, and the one everybody points at on the side
    const cone = (x: number, y: number, z: number, k: number) => {
      const c = add(new THREE.ConeGeometry(0.17 * k, 0.52 * k, 18).rotateX(Math.PI), paint('#d59548', 0.75)); c.position.set(x, y, z)
      const swirl = add(many(4, (i) => new THREE.TorusGeometry((0.13 - i * 0.034) * k, (0.066 - i * 0.008) * k, 10, 22).rotateX(Math.PI / 2 + 0.12).translate(0, (0.29 + i * 0.085) * k, 0)), new THREE.MeshStandardMaterial({ color: '#fff6e6', roughness: 0.4, emissive: '#fff1da', emissiveIntensity: 0.22 })); swirl.position.set(x, y, z)
      this.cone = [c, swirl]
    }
    cone(-1.35, 2.98, -0.35, 1.7)
    add(many(2, (i) => box(0.05, 0.13, 0.3, -2.69, 0.78, i ? 0.66 : -0.66)), glow('#ffe7bd', 1.6))
    add(many(2, (i) => box(0.05, 0.22, 0.12, 2.68, 0.8, i ? 0.8 : -0.8)), glow('#ff2a1c', 1.4))
    const l = new THREE.PointLight('#ffe2b4', 9, 7, 1.9)
    l.position.set(0.5, 1.95, -1.55)
    g.add(l)
    this.root.add(g)
  }

  step(dt: number, x: number, z: number) {
    const now = performance.now()
    if (beenAway(this.seen, now)) { this.shook = 9; this.nod() }
    this.seen = now
    if (this.shook < 1.4) { this.shook += dt; this.nod() }
    this.t.value += dt
    if ((this.hands += dt) > 20) { this.hands = 0; this.clock((this.face.image as HTMLCanvasElement).getContext('2d')!); this.face.needsUpdate = true }
    // the van plays its tune to whoever comes near, a phrase at a time, louder the nearer
    if ((this.rest -= dt) > 0) return
    const d = Math.hypot(x - VAN.x, z - VAN.z)
    if (d > 11) { this.phrase = 0; return }
    sound.danube(this.phrase, (1 - d / 12) ** 1.4)
    this.phrase = (this.phrase + 1) % 4
    this.rest = sound.PHRASE
  }
}
