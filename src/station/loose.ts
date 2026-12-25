import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Things that hang loose, and things that are carried: the swing of a lantern or a bag of water, and what the newer food looks like. */

/** Something on a string: its middle, how big it is to press, and how far below the hook it hangs. */
export class Hung {
  x: number; y: number; z: number; r: number; arm: number
  /** which corners of the lantern mesh are its own */
  from: number; to: number
  private amp = 0
  private late = 0
  moving = false
  constructor(x: number, y: number, z: number, r: number, arm: number, from = 0, to = 0) { this.x = x; this.y = y; this.z = z; this.r = r; this.arm = arm; this.from = from; this.to = to }
  angle = 0
  push(way: number) { if (!this.moving) this.late = 0; this.amp = Math.min(0.55, this.amp + 0.34) * (Math.sign(this.amp || way) || 1); this.moving = true }
  stop() { if (this.angle || this.moving) this.moving = true; this.amp = 0 }
  /** How far round it is now. The last step is the one that puts it back, and then it sleeps. */
  step(dt: number) {
    this.late += dt * Math.sqrt(9.8 / this.arm)
    this.amp *= Math.exp(-dt * 0.8)
    if (Math.abs(this.amp) < 0.004) { this.amp = 0; this.moving = false }
    return (this.angle = this.amp * Math.sin(this.late))
  }
  /** Its corners, turned about the hook: across the lane, which is what is seen from along it. */
  turn(rest: Float32Array, p: Float32Array) {
    const c = Math.cos(this.angle), s = Math.sin(this.angle), top = this.y + this.arm
    for (let i = this.from; i < this.to; i++) { const y = rest[i * 3 + 1] - top, z = rest[i * 3 + 2] - this.z; p[i * 3 + 1] = top + y * c - z * s; p[i * 3 + 2] = this.z + y * s + z * c }
  }
}
/** The nearest one that a line from the eye passes through. */
export function pick(all: Hung[], eye: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) {
  let best: Hung | null = null, near = 14
  for (const q of all) {
    const x = q.x - eye.x, y = q.y - eye.y, z = q.z - eye.z, along = x * to.x + y * to.y + z * to.z
    if (along > 0.3 && along < near && Math.hypot(x - to.x * along, y - to.y * along, z - to.z * along) < q.r * 1.15) { best = q; near = along }
  }
  return best
}

// -------------------------------------------------------------- what is carried (in centimetres, as in people.ts)
type Mat = (c: string, r?: number) => THREE.MeshStandardMaterial
type Bitten = (all: THREE.Mesh[], n: [number, number, number], whole: number, last: number, inside: string) => (much: number) => void
type Some = (all: THREE.Object3D[]) => (much: number) => void
export type Ware = 'lemon' | 'toast' | 'noodles'

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** A noodle: a thin bent line through three or four places. */
const strand = (at: THREE.Vector3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 8, r, 4)

/** Puts it together in `g`, and gives back what takes some of it away. */
export function ware(what: Ware, g: THREE.Group, mat: Mat, bitten: Bitten, some: Some): (much: number) => void {
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); g.add(o); return o }
  const both = (c: string, r: number) => Object.assign(mat(c, r), { side: THREE.DoubleSide, flatShading: true })
  if (what === 'lemon') {
    const clear = (c: string, r: number, opacity: number) => Object.assign(mat(c, r), { transparent: true, opacity, depthWrite: false })
    const tea = add(new THREE.BufferGeometry(), mat('#6a2202', 0.3)), slices: THREE.Group[] = []
    for (let i = 0; i < 3; i++) { // against the glass, one above another
      const s = new THREE.Group(), a = i * 2.2 + 0.4
      s.add(new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.3, 20).rotateX(Math.PI / 2), mat('#f2c318', 0.45)), new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.38, 20).rotateX(Math.PI / 2), mat('#f7e58a', 0.35)))
      for (let j = 0; j < 4; j++) s.add(new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.14, 0.42).rotateZ((j * Math.PI) / 4), mat('#fff6cc', 0.5)))
      s.rotation.set(0, a, i * 0.7); g.add(s); slices.push(s)
    }
    for (let i = 0; i < 3; i++) { // and ice
      const s = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 1.9), clear('#e8d2a8', 0.1, 0.7)))
      s.position.set(Math.cos(i * 2.1) * 1.4, 0, Math.sin(i * 2.1) * 1.4); s.rotation.set(i, i * 2, 0.5); g.add(s); slices.push(s)
    }
    add(new THREE.CylinderGeometry(4.2, 3.0, 13, 18, 1, true), clear('#b8cacc', 0.08, 0.14))
    add(new THREE.TorusGeometry(4.2, 0.18, 6, 24).rotateX(Math.PI / 2).translate(0, 6.5, 0), mat('#dfe8ea', 0.1))
    add(new THREE.CylinderGeometry(0.45, 0.45, 22, 8).rotateZ(0.07).translate(0.3, 6, 0), mat('#2a8a4a', 0.4))
    const level = (f: number) => {
      tea.geometry.dispose(); const h = Math.max(0.1, 12.0 * f); tea.visible = f > 0; tea.geometry = new THREE.CylinderGeometry(2.45 + 1.1 * f, 2.45, h, 18).translate(0, h / 2 - 6.3, 0)
      // the lemon comes down with it, between it and the glass, and the ice rides on top
      slices.forEach((s, i) => {
        if (i > 2) { s.position.y = h - 6.2; return }
        const y = Math.max(-4.6 + i * 0.35, -6.3 + h - 1.9 - i * 2.3), a = i * 2.2 + 0.4, out = 2.72 + ((y + 6.5) / 13) * 1.2
        s.position.set(Math.sin(a) * out, y, Math.cos(a) * out)
      })
    }
    level(1)
    return level
  }
  if (what === 'toast') { // a thick square of it, fried golden, in a fold of paper
    const bread = add(new THREE.BoxGeometry(9, 3.4, 9, 14, 3, 14), mat('#d89338', 0.55))
    const top = add(new THREE.BoxGeometry(8.4, 0.3, 8.4, 14, 1, 14).translate(0, 1.75, 0), mat('#b96c1e', 0.4))
    const syrup = add(new THREE.CylinderGeometry(3.3, 3.6, 0.18, 22, 1).scale(1, 1, 0.8).translate(-0.4, 1.95, 0.3), mat('#9a4a0c', 0.08))
    const butter = add(new THREE.BoxGeometry(3, 1, 3, 5, 1, 5).rotateY(0.3).translate(0.4, 2.45, -0.3), mat('#ffe680', 0.3))
    add(new THREE.CylinderGeometry(6.8, 6.2, 2.6, 4, 1, true).rotateY(Math.PI / 4).translate(0, -0.9, 0), both('#f1ece0', 0.9))
    add(new THREE.BoxGeometry(8.8, 0.15, 8.8).translate(0, -2.1, 0), mat('#ece6d8', 0.9))
    return bitten([bread, top, syrup, butter], [0, 0.35, -0.94], 5.2, -3.6, '#f7dc92')
  }
  // fried noodles in an open paper box: in six helpings, the top ones gone first
  const roll = dice(11), heaps: THREE.Object3D[] = []
  for (let n = 0; n < 6; n++) {
    const h = new THREE.Group(), a = n * 2.1, mid = new THREE.Vector3(Math.cos(a) * 2.4, n < 3 ? 0.4 : 2.9, Math.sin(a) * 2.4), lines: THREE.BufferGeometry[] = []
    const near = (wide: number, tall: number) => new THREE.Vector3((roll() - 0.5) * wide, (roll() - 0.5) * tall, (roll() - 0.5) * wide).add(mid).clamp(new THREE.Vector3(-4.5, -2.5, -4.5), new THREE.Vector3(4.5, 5.2, 4.5))
    for (let i = 0; i < 16; i++) lines.push(strand([near(8, 1.6), near(6, 2.4), near(6, 2.4), near(8, 1.6)], 0.27))
    h.add(new THREE.Mesh(mergeGeometries(lines), mat(n % 2 ? '#d99a32' : '#c8821f', 0.35)))
    for (const l of lines) l.dispose()
    for (let i = 0; i < 3; i++) { const bit = new THREE.Mesh(i ? new THREE.BoxGeometry(1.9, 0.35, 0.7) : new THREE.BoxGeometry(2.2, 0.5, 1.5), mat(['#8a3418', '#3f8a2a', '#e8ddb0'][i], 0.5)); bit.position.copy(near(3.5, 0.6)); bit.position.y = mid.y + 1.2; bit.rotation.set(roll() - 0.5, roll() * 6, roll() - 0.5); h.add(bit) }
    g.add(h); heaps.push(h)
  }
  add(new THREE.CylinderGeometry(7.8, 6.4, 8, 4, 1, true).rotateY(Math.PI / 4), both('#c69c62', 0.85))
  add(new THREE.BoxGeometry(9, 0.2, 9).translate(0, -3.9, 0), mat('#b88e56', 0.9))
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(10.8, 0.2, 2).translate(0, 0, 0.9).rotateX(0.6).translate(0, 4, 5.45).rotateY((i * Math.PI) / 2), mat('#cfa76c', 0.85)) // the flaps, folded out
  return some(heaps)
}

/** What comes up to the mouth out of the box: a pair of chopsticks (along +z, back to the hand) and what hangs from them. */
export function morsel() {
  const roll = dice(5), sticks = mergeGeometries([-1, 1].map((s) => new THREE.CylinderGeometry(0.0022, 0.0032, 0.22, 6).rotateX(Math.PI / 2).translate(0, s * 0.004, 0.1)))
  const lines = Array.from({ length: 9 }, () => { const x = (roll() - 0.5) * 0.016, z = (roll() - 0.5) * 0.012; return strand([new THREE.Vector3(x * 0.5, -0.035 - roll() * 0.025, z), new THREE.Vector3(x, -0.012, z), new THREE.Vector3(x * 0.4, 0.006, z), new THREE.Vector3(-x, -0.014, -z), new THREE.Vector3(-x * 1.4, -0.028 - roll() * 0.02, -z)], 0.0022) })
  const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, emissive: c, emissiveIntensity: 0.12 })
  const m = new THREE.Mesh(sticks, mat('#c9a066')), tuft = new THREE.Mesh(mergeGeometries(lines), mat('#d99a32'))
  for (const l of lines) l.dispose()
  m.add(tuft); m.frustumCulled = tuft.frustumCulled = false
  return m
}
const Z = new THREE.Vector3(0, 0, 1), turn = new THREE.Quaternion()
/** The sticks point back along the fingers, whichever way he stands; what hangs from them hangs down. */
export function aim(m: THREE.Object3D, fingers: THREE.Vector3, root: THREE.Object3D) {
  m.quaternion.setFromUnitVectors(Z, m.position.clone().copy(fingers).multiplyScalar(-1).setY(0.12).normalize().applyQuaternion(root.getWorldQuaternion(turn).invert()))
  m.children[0].quaternion.copy(m.quaternion).invert()
}
