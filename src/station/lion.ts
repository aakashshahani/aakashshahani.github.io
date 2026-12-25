import * as THREE from 'three'
import * as sound from './sound'
import { Bag, GOLDEN, METAL, SEEN, SOLID_F, SOLID_V, SIGN_V, hue, type Three } from './night'
import { still } from './stands'

/** A southern lion, the kind that dances in Hong Kong: two people under one long cloth, a head of paper and
 * bamboo that blinks, and a drum that tells them what to do. Forward is +x. */

const RED = hue('#d81e14', 0.95), GOLD = hue('#ffb81e', 1.0), WHITE = hue('#f4efe2', 1.0), GREEN = hue('#1f9a5a', 0.9), BLACK = hue('#0c0c0e')
/** Right up against the camera it thins out, so that nobody ends up looking at the inside of a lion. */
const NEAR = `void main() {
  float close = smoothstep( 1.0, 2.1, distance( cameraPosition, w ) );
  if ( fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= close ) discard;`
const THIGH = 0.44, SHIN = 0.46

export class Lion {
  root = new THREE.Group()
  /** a stroke on the drum (0 the skin, 1 the rim), or the cymbals (2) */
  onBeat: ((what: number) => void) | null = null
  private t = 0
  private beat = -1
  private mat: THREE.ShaderMaterial
  private head = new THREE.Group()
  private jaw = new THREE.Group()
  private lids: THREE.Object3D[] = []
  private ears: THREE.Object3D[] = []
  private legs: { hip: THREE.Group; knee: THREE.Group; front: boolean; side: number }[] = []
  private cloth: THREE.Mesh
  private tail = new THREE.Group()
  /** how much of its mind is on him, and seconds left of blinking at him, of eating, and of the hop a drum gets out of it */
  private attend = 0
  private blink = 0
  private eating = 0
  private hop = 0
  private greens!: THREE.Mesh
  private leaves!: THREE.Mesh
  private quiet = still()
  private r = (() => { let s = 9; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } })()

  constructor(box: Record<string, THREE.IUniform>) {
    this.mat = new THREE.ShaderMaterial({ uniforms: box, vertexShader: SOLID_V.replace('n = normal;', 'n = normalize( mat3( modelMatrix ) * normal );'), fragmentShader: SOLID_F.replace('void main() {', NEAR), side: THREE.DoubleSide })
    this.face()
    for (const front of [true, false]) for (const side of [-1, 1]) this.leg(front, side)
    this.cloth = this.drape()
    const b = new Bag()
    for (let i = 0; i < 9; i++) this.puff(b, -0.04 - i * 0.05, 0.05 + i * 0.045, 0, 0.075 - i * 0.003, i % 2 ? WHITE : GOLD)
    this.tail.add(b.mesh(this.mat))
    this.root.add(this.head, this.cloth, this.tail)
    this.food()
    this.root.traverse((o) => { o.frustumCulled = false })
  }

  /** A head of lettuce, hung out for it, and the leaves it spits back: the lion does not swallow them. */
  private food() {
    const a = new Bag(), b = new Bag(), leaf = [hue('#6fbf3a', 0.9), hue('#a8d85a', 0.95), hue('#4f9a2e', 0.85)]
    for (let i = 0; i < 16; i++) { const q = i * 2.4, d = 0.085 * Math.sqrt(i / 16); this.puff(a, Math.cos(q) * d, Math.sin(q * 1.7) * 0.06, Math.sin(q) * d, 0.06, leaf[i % 3], 8) }
    a.rod([0, 0.08, 0], [0, 0.55, 0], 0.004, hue('#c8321e', 0.9), 4)
    for (let i = 0; i < 26; i++) { const q = i * 2.4, d = 0.1 + 0.3 * Math.sqrt(i / 26), x = Math.cos(q) * d, y = (this.r() - 0.5) * 0.4, z = Math.sin(q) * d, w = 0.045; b.quad([x - w, y, z], [x, y - 0.012, z + w * 0.6], [x + w, y + 0.015, z], [x, y + 0.02, z - w * 0.6], [0, 1, 0], leaf[i % 3]) }
    this.greens = a.mesh(this.mat); this.leaves = b.mesh(this.mat)
    this.greens.visible = this.leaves.visible = false
    this.root.add(this.greens, this.leaves)
  }
  /** Give it the lettuce. False while it still has the last one. */
  lettuce() {
    if (this.eating > 0) return false
    this.eating = 3.6
    return true
  }
  get busy() { return this.eating > 0 }
  /** A little jump, for a drum struck by somebody else. */
  perk() { this.hop = 0.5 }
  reset() {
    this.attend = this.blink = this.eating = this.hop = 0
    this.greens.visible = this.leaves.visible = false
  }

  /** A tuft of wool: a ball with a rough edge. */
  private puff(b: Bag, x: number, y: number, z: number, r: number, c: Three, sides = 9) {
    const n = 6
    for (let i = 0; i < n; i++) { const a = -1.5 + (3 * i) / n, e = a + 3 / n, k = 0.8 + 0.2 * this.r(); b.rod([x, y + Math.sin(a) * r, z], [x, y + Math.sin(e) * r, z], Math.cos(a) * r * (0.92 + 0.16 * this.r()), [c[0] * k, c[1] * k, c[2] * k], sides, 0, 0, Math.cos(e) * r) }
  }
  private ball(b: Bag, x: number, y: number, z: number, r: number, c: Three, kind = 0, sides = 12) {
    const n = 7
    for (let i = 0; i < n; i++) { const a = -1.57 + (3.14 * i) / n, e = a + 3.14 / n; b.rod([x, y + Math.sin(a) * r, z], [x, y + Math.sin(e) * r, z], Math.cos(a) * r, c, sides, kind, 0, Math.cos(e) * r) }
  }

  private face() {
    const b = new Bag()
    // the skull: hoops of painted paper, wide at the brow and open underneath
    const at = (u: number, v: number): Three => { const a = (u - 0.5) * Math.PI * 1.7, h = v * 1.45, w = Math.cos(h * 0.92); return [Math.cos(a) * w * 0.47 * (1 + 0.12 * Math.cos(a)), Math.sin(h) * 0.5, Math.sin(a) * w * 0.52] }
    const U = 150, H = 44
    for (let j = 0; j < H; j++) for (let i = 0; i < U; i++) {
      const p = at(i / U, j / H), q = at((i + 1) / U, j / H), s = at((i + 1) / U, (j + 1) / H), o = at(i / U, (j + 1) / H), m = Math.abs(i + 0.5 - U / 2) * 56 / U, h = (j + 0.5) * 18 / H, curl = (h + 3.4 * Math.abs(Math.sin(m * 0.42))) % 6
      const c = h < 1.6 ? GOLD : m < 1.6 ? GOLD : m < 2.6 ? WHITE : curl < 0.9 ? GOLD : curl < 1.2 ? WHITE : curl < 2.2 ? GREEN : curl < 2.5 ? WHITE : RED
      const l = Math.hypot(...p) || 1
      b.quad(p, q, s, o, [p[0] / l, Math.max(0.1, p[1] / l + 0.2), p[2] / l], c, c === GOLD ? 0 : METAL)
    }
    // wool all along the brow and the lip, over the eyes and down the crest
    for (let i = 0; i <= 26; i++) { const a = (i / 26 - 0.5) * 3.6; this.puff(b, Math.cos(a) * 0.53, -0.03 + 0.02 * Math.sin(i * 2), Math.sin(a) * 0.53, 0.058, i % 2 ? WHITE : GOLD) }
    for (const s of [-1, 1]) for (let i = 0; i <= 9; i++) { const a = -0.3 + (i / 9) * 3.7; this.puff(b, 0.37 + Math.cos(a) * 0.02, 0.23 + Math.sin(a) * 0.145, s * 0.21 - Math.cos(a) * 0.145, 0.045, WHITE) }
    for (let i = 0; i < 9; i++) { const a = 0.75 + i * 0.27; this.puff(b, Math.cos(a) * 0.4, Math.sin(a) * 0.51, 0, 0.065, i % 2 ? RED : WHITE) }
    // the horn, the nose, a mirror between the eyes to scare off ghosts
    b.rod([0.13, 0.46, 0], [0.2, 0.66, 0], 0.07, GOLD, 16, METAL, 0, 0.045); this.ball(b, 0.21, 0.69, 0, 0.062, RED, METAL)
    this.ball(b, 0.54, 0.06, 0, 0.085, GREEN, METAL); for (const s of [-1, 1]) this.ball(b, 0.53, 0.03, s * 0.085, 0.05, GREEN, METAL)
    b.rod([0.43, 0.33, 0], [0.455, 0.335, 0], 0.055, hue('#e8f0f4'), 14, GOLDEN); this.puff(b, 0.42, 0.33, 0.0, 0.05, GOLD)
    for (const s of [-1, 1]) {
      this.ball(b, 0.375, 0.225, s * 0.21, 0.108, WHITE, METAL, 14); this.ball(b, 0.455, 0.225, s * 0.205, 0.052, BLACK, METAL)
      for (let i = 0; i < 4; i++) { b.rod([0.44, 0.0, s * (0.2 + i * 0.05)], [0.56, 0.16 + i * 0.03, s * (0.26 + i * 0.07)], 0.004, hue('#d8d8d8'), 3); this.puff(b, 0.56, 0.17 + i * 0.03, s * (0.26 + i * 0.07), 0.024, i % 2 ? RED : GOLD, 6) }
    }
    this.head.add(b.mesh(this.mat))
    for (const s of [-1, 1]) {
      const lid = new Bag(), ear = new Bag()
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 1.5, e = ((i + 1) / 5) * 1.5; lid.rod([0, Math.sin(a) * 0.116, 0], [0, Math.sin(e) * 0.116, 0], Math.cos(a) * 0.116, i % 2 ? GOLD : RED, 14, METAL, 0, Math.cos(e) * 0.116) }
      const m = lid.mesh(this.mat); m.position.set(0.375, 0.225, s * 0.21); this.lids.push(m)
      ear.quad([0, 0, -0.07], [0, 0, 0.07], [0, 0.22, 0.05], [0, 0.22, -0.05], [1, 0, 0], RED); for (let i = 0; i < 8; i++) this.puff(ear, 0, 0.02 + (i >> 1) * 0.065, i % 2 ? 0.075 : -0.075, 0.034, WHITE, 6); this.puff(ear, 0, 0.26, 0, 0.05, GOLD, 6)
      const o = ear.mesh(this.mat); o.position.set(-0.02, 0.3, s * 0.4); o.rotation.x = s * 0.75; this.ears.push(o)
      this.head.add(m, o)
    }
    const j = new Bag()
    for (let i = 0; i < 10; i++) { const a = (i / 10 - 0.5) * 2.9, e = ((i + 1) / 10 - 0.5) * 2.9, p = (q: number, k: number): Three => [Math.cos(q) * k, 0, Math.sin(q) * k]; j.quad([0, 0, 0], p(a, 0.46), p(e, 0.46), [0, 0, 0], [0, 1, 0], RED, METAL) }
    for (let i = 0; i <= 15; i++) { const a = (i / 15 - 0.5) * 2.9; this.puff(j, Math.cos(a) * 0.47, 0, Math.sin(a) * 0.47, 0.046, i % 2 ? WHITE : GOLD, 6); if (i > 3 && i < 12) for (let k = 1; k < 4; k++) this.puff(j, Math.cos(a) * 0.46, -k * 0.06, Math.sin(a) * 0.46, 0.04 - k * 0.006, WHITE, 5) }
    j.box(0.24, 0.022, 0, 0.36, 0.03, 0.2, hue('#ff7a8a', 0.9), METAL); j.rod([0.42, 0.022, -0.1], [0.42, 0.022, 0.1], 0.015, hue('#ff7a8a', 0.9), 6)
    this.jaw.add(j.mesh(this.mat)); this.jaw.position.set(0.04, -0.08, 0)
    this.head.add(this.jaw)
  }

  private leg(front: boolean, side: number) {
    const hip = new THREE.Group(), knee = new THREE.Group(), a = new Bag(), b = new Bag()
    // trousers of the same wool, ring upon ring, and a clawed shoe
    for (let i = 0; i < 6; i++) a.rod([0, -i * 0.074, 0], [0, -(i + 1) * 0.074, 0], 0.115 - i * 0.004, i % 2 ? GOLD : RED, 10, 0, 0, 0.095 - i * 0.004)
    for (let i = 0; i < 5; i++) b.rod([0, -i * 0.078, 0], [0, -(i + 1) * 0.078, 0], 0.105 - i * 0.004, i % 2 ? WHITE : RED, 10, 0, 0, 0.082 - i * 0.004)
    b.box(0.055, -SHIN + 0.035, 0, 0.27, 0.075, 0.11, RED); for (const z of [-0.036, 0, 0.036]) this.ball(b, 0.19, -SHIN + 0.03, z, 0.02, WHITE, METAL, 6)
    hip.add(a.mesh(this.mat), knee); knee.add(b.mesh(this.mat)); knee.position.y = -THIGH
    this.root.add(hip)
    this.legs.push({ hip, knee, front, side })
  }

  // the cloth from the back of the head to the tail, hung over both of them
  private static NX = 30
  private static NZ = 14
  private drape() {
    const { NX, NZ } = Lion, n = (NX + 1) * (NZ + 1), g = new THREE.BufferGeometry(), c = new Float32Array(n * 3), idx: number[] = []
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
      const hem = j < 2 || j > NZ - 2, row = Math.floor(i / 2) % 3, k = i % 2 ? 1 : 0.75
      c.set((hem ? (i % 2 ? WHITE : GOLD) : j === NZ / 2 ? WHITE : row === 0 ? RED : row === 1 ? GOLD : RED).map((v) => v * k), (i * (NZ + 1) + j) * 3)
      if (i < NX && j < NZ) { const o = i * (NZ + 1) + j; idx.push(o, o + 1, o + NZ + 2, o, o + NZ + 2, o + NZ + 1) }
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
    g.setAttribute('look', new THREE.BufferAttribute(new Float32Array(n * 4), 4))
    g.setIndex(idx)
    return new THREE.Mesh(g, this.mat)
  }

  /** The drum: a skin on a red barrel, in a stand. */
  drum(x: number, z: number) {
    const b = new Bag()
    for (const [r0, y0, r1, y1] of [[0.3, 0.42, 0.37, 0.62], [0.37, 0.62, 0.37, 0.72], [0.37, 0.72, 0.31, 0.92]]) b.rod([x, y0, z], [x, y1, z], r0, RED, 22, METAL, 0, r1)
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; this.ball(b, x + Math.cos(a) * 0.33, 0.9, z + Math.sin(a) * 0.33, 0.014, GOLD, METAL, 6) }
    for (let i = 0; i < 16; i += 2) { const p = (k: number): Three => [x + Math.cos((k / 16) * 6.283) * 0.31, 0.925, z + Math.sin((k / 16) * 6.283) * 0.31]; b.quad([x, 0.925, z], p(i + 2), p(i + 1), p(i), [0, 1, 0], hue('#e8d8b8', 0.9)) }
    for (const q of [0.7, 2.3, 3.9, 5.5]) b.rod([x + Math.cos(q) * 0.4, 0, z + Math.sin(q) * 0.4], [x + Math.cos(q) * 0.3, 0.62, z + Math.sin(q) * 0.3], 0.025, hue('#5a2a14'), 6)
    return b.mesh(this.mat)
  }
  /** Where the light cannot get to, under it. */
  shadow() {
    const b = new Bag(); b.quad([-1.5, 0.008, 0.6], [1.4, 0.008, 0.6], [1.4, 0.008, -0.6], [-1.5, 0.008, -0.6], [0, 1, 0], [0, 0, 0])
    const m = b.mesh(new THREE.ShaderMaterial({ vertexShader: SIGN_V.replace('vec4( w, 1.0 )', 'modelMatrix * vec4( w, 1.0 )'), fragmentShader: `${SEEN} void main() { vec2 q = abs( u - 0.5 ) * 2.0; gl_FragColor = vec4( 0.0, 0.0, 0.0, smoothstep( 1.0, 0.2, q.x ) * smoothstep( 1.0, 0.2, q.y ) * 0.62 ); }`, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    this.root.add(m)
  }

  /** Sixteen strokes to a round; each round is a step of the dance. */
  private static SCORE = ['0..0..00', '0.1.0000', '0..0..00', '0202020.', '........', '...1...1', '1.1.1111', '00000000', '2...2...', '2.2.2222', '0..0..00', '02020202']
  /** `him`: where he is, if he is to be noticed, and from how near. */
  step(dt: number, him?: { x: number; z: number }, near = 3.6) {
    const t = (this.t = Math.max(0, this.t + dt)), LEN = 19.2, u = (t % LEN) / LEN * 12, ease = (a: number, b: number) => THREE.MathUtils.smoothstep(u, a, b)
    const n = Math.floor((t / LEN) * 96)
    if (n !== this.beat) { this.beat = n; const c = Lion.SCORE[Math.floor(n / 8) % 12][n % 8]; if (c !== '.') this.onBeat?.(Number(c)) }
    // how far into each part of the dance: prancing, dozing, rearing up, prancing again
    const doze = ease(3.9, 4.6) * (1 - ease(6.0, 6.5)), up = ease(7.3, 8.0) * (1 - ease(9.7, 10.3)), dance = (1 - doze) * (1 - up), p = t * 5.0 * Math.PI
    const hop = Math.abs(Math.sin(p / 2)) * 0.075 * dance
    const front = 0.80 + hop - doze * 0.36 + up * 0.78, rear = 0.78 + Math.abs(Math.sin(p / 2 + 0.6)) * 0.05 * dance - doze * 0.34 - up * 0.10
    const fx = 0.62 - up * 0.72, rx = -0.72 - up * 0.02, sway = Math.sin(t * 1.7) * 0.16 * dance
    const close = !!him && Math.hypot(him.x - this.root.position.x, him.z - this.root.position.z) < near
    if (close && this.attend < 0.02) this.blink = 0.9 // two slow blinks as it catches sight of him
    this.attend += ((close || this.eating > 0 ? 1 : 0) - this.attend) * Math.min(1, dt * 2.4)
    this.blink = Math.max(0, this.blink - dt); this.hop = Math.max(0, this.hop - dt)
    const dancing = this.facing + Math.sin((t / LEN) * Math.PI * 2) * 0.55 * (1 - up) + Math.sin(t * 0.9) * 0.12
    const to = him ? Math.atan2(this.root.position.z - him.z, him.x - this.root.position.x) + Math.sin(t * 1.1) * 0.08 : dancing
    this.root.rotation.y = dancing + Math.atan2(Math.sin(to - dancing), Math.cos(to - dancing)) * this.attend
    this.root.position.y = this.quiet ? 0 : Math.sin((this.hop / 0.5) * Math.PI) * 0.09
    // the head has a life of its own
    const shake = Math.sin(t * 8.2) * 0.30 * dance * (u < 2 || u > 10.4 ? 1 : 0.35) + Math.sin(t * 1.3) * 0.28
    this.head.position.set(fx + 0.28 + up * 0.10, front + 0.56 - doze * 0.10 + Math.sin(p / 2) * 0.03 * dance, sway + shake * 0.12)
    this.head.rotation.set(Math.sin(t * 4.1) * 0.13 * dance, -shake, 0.05 + Math.sin(p / 2 + 0.8) * 0.12 * dance - doze * 0.32 - up * 0.30, 'YZX')
    this.jaw.rotation.z = -(0.10 + 0.5 * Math.max(0, Math.sin(t * 9.0)) * (dance * 0.6 + up) + up * 0.12)
    const shut = this.blink > 0 ? (Math.sin((0.9 - this.blink) * 14) > 0.2 ? 1 : 0.1) : Math.max(doze > 0.6 && this.attend < 0.5 ? (Math.sin(t * 1.6) > 0.9 ? 0.4 : 1) : 0, Math.sin(t * 2.3) > 0.93 ? 1 : 0, 0.18)
    for (const l of this.lids) l.rotation.z = -1.5 + 1.5 * (1 - shut) + 0.0
    for (let i = 0; i < this.ears.length; i++) this.ears[i].rotation.y = Math.sin(t * 11 + i * 2) * 0.35 * (dance + up)
    this.eat(dt, t)
    for (const { hip, knee, front: f, side } of this.legs) {
      const y = (f ? front : rear), x = f ? fx - 0.06 : rx, k = Math.sin(p / 2 + (side > 0 ? 0 : Math.PI) + (f ? 0 : 0.6)), lift = Math.max(0, k) * 0.15 * dance
      let ax = x + Math.cos(p / 2 + (side > 0 ? 0 : Math.PI)) * 0.09 * dance + (f ? 0.05 : -0.04) + doze * 0.12, ay = lift
      if (f) { ax += up * 0.34; ay += up * (0.86 + 0.05 * Math.sin(t * 6 + side)) } // held up by the one behind
      else { ax += up * side * 0.10 }
      hip.position.set(x, y, side * 0.15 + (f ? sway * 0.5 : 0))
      const dx = ax - x, dy = ay + 0.0 - y, d = Math.min(THIGH + SHIN - 0.01, Math.hypot(dx, dy)), q = Math.atan2(dx, -dy), i = Math.acos(THREE.MathUtils.clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1)), o = Math.acos(THREE.MathUtils.clamp((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN), -1, 1))
      hip.rotation.z = q + i
      knee.rotation.z = -(Math.PI - o)
    }
    // the cloth follows the two backs and billows between them
    const { NX, NZ } = Lion, pos = this.cloth.geometry.getAttribute('position') as THREE.BufferAttribute
    const hx = this.head.position.x - 0.12, hy = this.head.position.y + 0.30, tx = rx - 0.42, ty = rear + 0.44
    for (let i = 0; i <= NX; i++) {
      const s = i / NX, x = hx + (tx - hx) * s, back = Math.sin(s * Math.PI), y = hy + (ty - hy) * (s * s * (3 - 2 * s)) + back * 0.05 + Math.sin(s * 9 - t * 7) * 0.02 * (dance + up), z = this.head.position.z * (1 - s) ** 1.5 + sway * 0.5 * (1 - s), w = 0.36 + 0.05 * back - 0.10 * s ** 4, drop = (0.80 - 0.12 * s) * (1 - doze * 0.35), slope = Math.min(1, up * 0.8)
      for (let j = 0; j <= NZ; j++) {
        const a = (j / NZ - 0.5) * 2, m = Math.abs(a), over = Math.min(1, m / 0.55), side = Math.max(0, (m - 0.42) / 0.58), wave = Math.sin(s * 22 + t * 5 + (a > 0 ? 0 : 1.6)) * 0.035 * side
        pos.setXYZ(i * (NZ + 1) + j, x - slope * side * drop * 0.45, y - (1 - Math.cos(over * 1.35)) * 0.16 - side * drop + (i % 2 ? 0.012 : 0) - (j === 0 || j === NZ ? (i % 2) * 0.05 : 0), z + Math.sign(a) * (Math.sin(over * 1.5) * w + side * 0.05 + wave))
      }
    }
    pos.needsUpdate = true
    this.cloth.geometry.computeVertexNormals()
    this.tail.position.set(tx + 0.02, ty - 0.08, 0)
    this.tail.rotation.set(Math.sin(t * 9) * 0.5, 0, Math.sin(t * 5) * 0.2)
  }
  facing = Math.PI

  /** 3.6 seconds: it goes for the greens, chews, shakes its head and throws the leaves out. */
  private eat(dt: number, t: number) {
    if (this.eating <= 0) return
    const was = 3.6 - this.eating
    this.eating = Math.max(0, this.eating - dt)
    const at = 3.6 - this.eating, ease = THREE.MathUtils.smoothstep, reach = ease(at, 0.3, 1.1) * (1 - ease(at, 2.2, 2.7)), head = this.head.position
    head.x += reach * 0.22; head.y -= reach * 0.12
    if (at < 2.3) this.jaw.rotation.z = -(at < 1.1 ? 0.15 + 0.55 * ease(at, 0.2, 0.9) : 0.12 + 0.3 * Math.abs(Math.sin(t * 16)))
    if (!this.quiet) this.head.rotation.y += Math.sin(at * 17) * 0.35 * ease(at, 1.9, 2.2) * (1 - ease(at, 2.6, 3.0))
    this.greens.visible = at < 1.9
    this.greens.position.set(head.x + 0.72 - 0.26 * ease(at, 0.8, 1.2), head.y - 0.14, head.z)
    this.greens.scale.setScalar(1 - 0.8 * ease(at, 1.1, 1.9))
    if (was < 1.1 && at >= 1.1) sound.munch()
    const out = at - 2.2
    this.leaves.visible = out > 0 && this.eating > 0
    this.leaves.position.set(head.x + 0.55 + out * 0.4, head.y - 0.1 + (this.quiet ? -head.y + 0.15 : out * 0.9 - out * out * 1.5), head.z)
    this.leaves.scale.setScalar(this.quiet ? 1 : 0.2 + Math.min(1, out * 2.2) * 1.3)
  }
}
