import * as THREE from 'three'
import { THING, type Thing } from './cast'

/** What people have on them and with them: spectacles, bags, a drink, a telephone, an umbrella for later. All of it is one set of shapes for each
 * body, moved by the same bones, and each person shows the parts that are theirs. */

export interface Frame { /** a bone's place as the body was modelled */ at: (bone: string) => THREE.Vector3; index: (bone: string) => number; /** what a metre is in the body's own measure */ unit: number; head: THREE.Mesh; body: THREE.Mesh; /** a telephone and a cup, in metres, to where they lie in the right hand of the body as it was modelled */ seat: { phone: THREE.Matrix4; cup: THREE.Matrix4 } }

class Shapes {
  p: number[] = []; n: number[] = []; c: number[] = []; a: number[] = []; si: number[] = []; sw: number[] = []; bit: number[] = []; idx: number[] = []
  /** `hang`: hangs straight down from this spot, whatever the hand does. `tint` 1 takes the colour its owner chose. */
  add(g: THREE.BufferGeometry, thing: Thing, colour: string, tint: number, bone: number, hang: THREE.Vector3 | null = null, weights: ((x: number, y: number, z: number, i: number) => [number[], number[]]) | null = null) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), k = this.p.length / 3, q = new THREE.Color(colour)
    for (let i = 0; i < p.count; i++) {
      this.p.push(p.getX(i), p.getY(i), p.getZ(i)); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.c.push(q.r, q.g, q.b, tint); this.bit.push(THING[thing])
      if (hang) this.a.push(hang.x, hang.y, hang.z, 1); else this.a.push(0, 0, 0, 0)
      const [b, w] = weights ? weights(p.getX(i), p.getY(i), p.getZ(i), i) : [[bone, 0, 0, 0], [1, 0, 0, 0]]; this.si.push(...b); this.sw.push(...w)
    }
    const x = g.index; if (x) for (let i = 0; i < x.count; i++) this.idx.push(k + x.getX(i)); else for (let i = 0; i < p.count; i++) this.idx.push(k + i)
    g.dispose()
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n)
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('paint', f(this.c, 4)); g.setAttribute('anchor', f(this.a, 4)); g.setAttribute('skinIndex', f(this.si, 4)); g.setAttribute('skinWeight', f(this.sw, 4)); g.setAttribute('bit', f(this.bit, 1)); g.setIndex(this.idx)
    return g
  }
}

/** A box with its edges taken off. */
function soft(w: number, h: number, d: number, r: number, bulge = 0) {
  // three by three on each side is enough when the lines run where the edges begin to turn
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.getAttribute('position'), v = new THREE.Vector3(), i_ = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r), q = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [k, a, b] of [['x', w / 2, i_.x], ['y', h / 2, i_.y], ['z', d / 2, i_.z]] as const) if (Math.abs(v[k]) < a * 0.9) v[k] = Math.sign(v[k]) * b; q.copy(v).clamp(i_.clone().negate(), i_); const l = v.clone().sub(q); if (l.length() > 1e-6) v.copy(q).addScaledVector(l.normalize(), r); if (bulge && v.z > 0) v.z += bulge * (1 - (2 * v.x / w) ** 2) * (1 - (2 * v.y / h) ** 2); p.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals(); return g
}

/** half as wide as the head is at the eyes */
function headWide(f: Frame, y: number) { const p = f.head.geometry.getAttribute('position'); let x = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.012 * f.unit && p.getX(i) > x && p.getX(i) < 0.085 * f.unit) x = p.getX(i); return x || 0.075 * f.unit }

export function things(f: Frame) {
  const s = new Shapes(), m = f.unit, M = (g: THREE.BufferGeometry, at: THREE.Vector3) => g.scale(m, m, m).translate(at.x, at.y, at.z), head = f.index('Head'), V = (x: number, y: number, z: number) => new THREE.Vector3(x * m, y * m, z * m)
  const l = f.at('LEye'), r = f.at('REye'), mid = l.clone().add(r).multiplyScalar(0.5), apart = l.distanceTo(r) / m / 2

  // spectacles: two rims, a bridge, and the arms back to the ears. Glass so thin that only its shine is seen is left out
  const wide = headWide(f, mid.y) / m
  for (const k of [-1, 1]) {
    const rim = new THREE.TorusGeometry(0.0225, 0.0014, 4, 18); rim.scale(1.08, 0.86, 1).rotateY(k * 0.10); s.add(M(rim, mid.clone().add(V(k * (apart + 0.001), -0.002, 0.0265))), 'glasses', '#141416', 0, head)
    s.add(M(new THREE.BoxGeometry(0.0022, 0.0035, 0.10).rotateY(k * -0.07), mid.clone().add(V(k * Math.max(apart + 0.028, wide - 0.004), 0.003, -0.026))), 'glasses', '#141416', 0, head)
  }
  s.add(M(new THREE.TorusGeometry(0.009, 0.0013, 4, 8, Math.PI), mid.clone().add(V(0, 0, 0.0285))), 'glasses', '#141416', 0, head)

  const spine = f.index('Spine2'), hip = f.index('Pelvis'), neck = f.at('Neck'), sh = f.at('LUpperArm'), half = Math.abs(sh.x) / m, tallest = neck.y
  // where the body's skin is, for straps to lie on: the furthest point forward or back beside this one, and the bones it goes with
  const g = f.body.geometry, p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), arms = new Set(['LUpperArm', 'RUpperArm', 'LForearm', 'RForearm', 'LHand', 'RHand'].map(f.index))
  // a sleeve goes where the arm goes, and a strap must not go with it
  const sleeve = Uint8Array.from({ length: p.count }, (_, i) => { let k = 0; for (let j = 0; j < 4; j++) if (arms.has(si.getComponent(i, j))) k += sw.getComponent(i, j); return k > 0.25 ? 1 : 0 })
  const ix = Uint32Array.from({ length: g.index!.count }, (_, i) => g.index!.getX(i)), P = Float32Array.from({ length: p.count * 3 }, (_, i) => p.getComponent(i / 3 | 0, i % 3)), near = (x: number, y: number, side: number) => {
    let z = -Infinity, at = -1
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i], b = ix[i + 1], c = ix[i + 2], A = P[a * 3 + 1], B = P[b * 3 + 1], C = P[c * 3 + 1]; if ((A > y && B > y && C > y) || (A < y && B < y && C < y)) continue // all of it above or below
      if (sleeve[a] && sleeve[b] && sleeve[c]) continue
      const ax = p.getX(a) - x, ay = p.getY(a) - y, bx = p.getX(b) - x, by = p.getY(b) - y, cx = p.getX(c) - x, cy = p.getY(c) - y, u = bx * cy - cx * by, v = cx * ay - ax * cy, w = ax * by - bx * ay, all = u + v + w
      if (Math.abs(all) < 1e-9 || u / all < 0 || v / all < 0 || w / all < 0) continue
      const q = ((u * p.getZ(a) + v * p.getZ(b) + w * p.getZ(c)) / all) * side; if (q > z) { z = q; at = u / all > 0.4 ? a : v > w === all > 0 ? b : c }
    }
    return at < 0 ? null : { z: z * side, at }
  }
  /** the side of the trunk at this height, leaving out the arms */
  const widest = (y: number, k: number) => { let x = 0, at = 0; for (let i = 0; i < p.count; i++) if (!sleeve[i] && Math.abs(p.getY(i) - y) < 0.03 * m && Math.abs(p.getX(i)) < half * 0.98 * m && p.getX(i) * k > x * k) { x = p.getX(i); at = i } return { x, z: p.getZ(at), at } }
  const top = (x: number) => { let y = -Infinity, at = -1; for (let i = 0; i < p.count; i++) if (!sleeve[i] && Math.abs(p.getX(i) - x) < 0.022 * m && p.getY(i) > y) { y = p.getY(i); at = i } return { y, z: p.getZ(at), at } }
  /** A strap along these points, lying on the body: each has a place, which way is out, and the point of the body it moves with. */
  const strap = (pts: { v: THREE.Vector3; out: THREE.Vector3; at: number }[], thing: Thing, wide_: number, colour: string, tint: number) => {
    const pos: number[] = [], nor: number[] = [], idx: number[] = [], own: number[] = []
    pts.forEach((q, i) => {
      const a = pts[Math.max(0, i - 1)].v, b = pts[Math.min(pts.length - 1, i + 1)].v, way = b.clone().sub(a).normalize(), side = way.cross(q.out).normalize().multiplyScalar(wide_ * m / 2)
      for (const [k, up] of [[-1, 0], [-1, 1], [1, 1], [1, 0]]) { const v = q.v.clone().addScaledVector(side, k).addScaledVector(q.out, (0.004 + 0.007 * up) * m); pos.push(v.x, v.y, v.z); const n = q.out.clone().multiplyScalar(up ? 1 : 0.1).addScaledVector(side, (k * 0.6) / side.length()).normalize(); nor.push(n.x, n.y, n.z); own.push(q.at) }
      if (i) for (let k = 0; k < 4; k++) { const A = (i - 1) * 4 + k, B = (i - 1) * 4 + ((k + 1) % 4); idx.push(A, B, A + 4, B, B + 4, A + 4) }
    })
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setIndex(idx)
    s.add(q, thing, colour, tint, 0, null, (_x, _y, _z, i) => [[0, 1, 2, 3].map((j) => si.getComponent(own[i], j)), [0, 1, 2, 3].map((j) => sw.getComponent(own[i], j))])
  }

  // on the back: a bag with a pocket, and a strap over each shoulder
  const back = near(0, tallest - 0.20 * m, -1) ?? { z: neck.z - 0.12 * m, at: 0 }
  {
    const at = new THREE.Vector3(0, tallest - 0.25 * m, back.z), w = Math.min(0.29, half * 1.75)
    // the bag, its lid, two pockets with a zip across, and a pad where it lies on the back
    s.add(M(soft(w, 0.41, 0.14, 0.062, 0).rotateX(0.05), at.clone().add(V(0, 0, -0.068))), 'pack', '#ffffff', 1, spine)
    s.add(M(soft(w * 0.93, 0.13, 0.155, 0.055), at.clone().add(V(0, 0.135, -0.074))), 'pack', '#e2e2e2', 1, spine)
    s.add(M(soft(w * 0.78, 0.19, 0.075, 0.033), at.clone().add(V(0, -0.085, -0.138))), 'pack', '#d4d4d4', 1, spine)
    s.add(M(new THREE.BoxGeometry(w * 0.66, 0.006, 0.006), at.clone().add(V(0, -0.012, -0.172))), 'pack', '#4a4a4a', 1, spine); s.add(M(new THREE.BoxGeometry(w * 0.86, 0.006, 0.01), at.clone().add(V(0, 0.075, -0.146))), 'pack', '#4a4a4a', 1, spine)
    for (const k of [-1, 1]) s.add(M(soft(0.03, 0.17, 0.085, 0.014), at.clone().add(V(k * w * 0.5, -0.10, -0.066))), 'pack', '#b0b0b0', 1, spine)
    s.add(M(new THREE.TorusGeometry(0.028, 0.006, 5, 10, Math.PI), at.clone().add(V(0, 0.195, -0.045))), 'pack', '#808080', 1, spine)
    for (const k of [-1, 1]) {
      const x = k * half * 0.62 * m, t = top(x), pts: { v: THREE.Vector3; out: THREE.Vector3; at: number }[] = []
      const b = near(x, t.y - 0.07 * m, -1); if (b) pts.push({ v: new THREE.Vector3(x, t.y - 0.07 * m, b.z), out: new THREE.Vector3(0, 0.3, -1).normalize(), at: b.at })
      pts.push({ v: new THREE.Vector3(x, t.y - 0.008 * m, t.z - 0.035 * m), out: new THREE.Vector3(0, 0.8, -0.6), at: t.at }, { v: new THREE.Vector3(x, t.y, t.z), out: new THREE.Vector3(0, 1, 0), at: t.at }, { v: new THREE.Vector3(x, t.y - 0.012 * m, t.z + 0.035 * m), out: new THREE.Vector3(0, 0.8, 0.6), at: t.at })
      for (const d of [0.05, 0.10, 0.15, 0.20, 0.25]) { const q = near(x * (1 + d * 0.5), t.y - d * m, 1); if (q) pts.push({ v: new THREE.Vector3(x * (1 + d * 0.5), t.y - d * m, q.z), out: new THREE.Vector3(k * 0.2, 0.05, 1).normalize(), at: q.at }) }
      // pulled tight: it goes straight over a hollow
      for (let n = 0; n < 12; n++) for (let q = 4; q < pts.length - 1; q++) pts[q].v.z = Math.max(pts[q].v.z, (pts[q - 1].v.z + pts[q + 1].v.z) / 2)
      // then round the side, under the arm, to the bottom of the bag: one even curve, wide enough for the trunk everywhere on the way
      const last = pts[pts.length - 1], y0 = last.v.y, y1 = at.y - 0.15 * m, end = new THREE.Vector3(k * w * 0.46 * m, y1, back.z - 0.02 * m), sides = [0.2, 0.4, 0.6, 0.8].map((q) => widest(y0 + (y1 - y0) * q, k))
      const wide = Math.max(Math.abs(last.v.x) * 1.04, Math.abs(end.x) * 1.04, ...sides.map((q) => Math.abs(q.x))) + 0.003 * m, mid = sides.reduce((a, q) => a + q.z, 0) / 4, from = Math.asin(Math.abs(last.v.x) / wide), to = Math.PI - Math.asin(Math.abs(end.x) / wide)
      const fore = Math.max(0.02 * m, last.v.z - mid) / Math.cos(from), aft = Math.max(0.02 * m, mid - end.z) / -Math.cos(to)
      for (let n = 1; n <= 9; n++) { const u = n / 9, a = from + (to - from) * u, deep = a < Math.PI / 2 ? fore : aft; pts.push({ v: new THREE.Vector3(k * wide * Math.sin(a), y0 + (y1 - y0) * u, mid + deep * Math.cos(a)), out: new THREE.Vector3((k * Math.sin(a)) / wide, 0, Math.cos(a) / deep).normalize(), at: u < 0.5 ? last.at : back.at }) }
      strap(pts, 'pack', 0.042, '#8a8a8a', 1)
    }
  }
  // across the body: from the left shoulder down to a small bag at the right hip
  {
    const x0 = half * 0.55 * m, t = top(x0), y1 = f.at('Pelvis').y + 0.03 * m, x1 = -half * 0.95 * m, pts: { v: THREE.Vector3; out: THREE.Vector3; at: number }[] = []
    for (const side of [-1, 1]) {
      const run: typeof pts = []
      for (let i = side > 0 ? 0 : 1; i <= 14; i++) { const k = i / 14, x = x0 + (x1 - x0) * k, y = t.y - 0.01 * m + (y1 - t.y) * k, q = near(x, y, side); if (i === 0) run.push({ v: new THREE.Vector3(x0, t.y, t.z), out: new THREE.Vector3(0, 1, 0), at: t.at }); else if (q && Math.abs(q.z) < 0.4 * m) run.push({ v: new THREE.Vector3(x, y, q.z), out: new THREE.Vector3(-0.15, 0.1, side).normalize(), at: q.at }) }
      if (side < 0) pts.push(...run.reverse()); else pts.push(...run)
    }
    if (pts.length > 6) { strap(pts, 'sling', 0.026, '#6a6a6a', 1); s.add(M(soft(0.075, 0.16, 0.22, 0.025), new THREE.Vector3(x1 - 0.045 * m, y1 - 0.07 * m, (near(x1, y1, 1)?.z ?? 0) * 0.4)), 'sling', '#ffffff', 1, hip) }
  }
  // over the left shoulder, hanging by the side
  {
    const x = half * 0.88 * m, t = top(x), y = t.y, off = 0.07
    s.add(M(soft(0.10, 0.27, 0.33, 0.03), new THREE.Vector3(x + off * m, y - 0.47 * m, t.z - 0.03 * m)), 'tote', '#ffffff', 1, spine)
    const loop = new THREE.CatmullRomCurve3([[0.05, -0.34, 0.09], [0.035, -0.16, 0.07], [0.0, 0.004, 0.03], [0.0, 0.004, -0.03], [0.035, -0.16, -0.09], [0.05, -0.34, -0.11]].map(([a, b, c]) => new THREE.Vector3(a, b, c)))
    s.add(M(new THREE.TubeGeometry(loop, 14, 0.0065, 4), new THREE.Vector3(x, y, t.z)), 'tote', '#8a8a8a', 1, spine)
  }
  // in the hands, hanging: a paper bag on the left, a flat case on the right
  const lh = f.at('LFinger2'), rh = f.at('RFinger2'), left = f.index('LHand'), right = f.index('RHand')
  s.add(M(new THREE.BoxGeometry(0.11, 0.30, 0.25), V(0, -0.345, 0)), 'paper', '#ffffff', 3, left, lh)
  for (const k of [-1, 1]) s.add(M(new THREE.TorusGeometry(0.055, 0.0028, 4, 12, Math.PI).scale(1, 3.4, 1).rotateY(Math.PI / 2), V(k * 0.035, -0.195, 0)), 'paper', '#b8a78c', 0, left, lh)
  s.add(M(soft(0.075, 0.28, 0.39, 0.02), V(0, -0.20, 0)), 'case', '#1a1a1c', 0, right, rh)
  s.add(M(new THREE.TorusGeometry(0.05, 0.007, 5, 10, Math.PI).rotateY(Math.PI / 2), V(0, -0.055, 0)), 'case', '#1a1a1c', 0, right, rh)
  // folded, for later: a rolled umbrella by its handle, the tip towards the ground
  s.add(M(new THREE.ConeGeometry(0.034, 0.50, 9, 1).rotateX(Math.PI), V(0, -0.345, 0)), 'brolly', '#ffffff', 5, left, lh); s.add(M(new THREE.CylinderGeometry(0.0045, 0.0045, 0.70, 6), V(0, -0.32, 0)), 'brolly', '#8b8d90', 0, left, lh)
  s.add(M(new THREE.CylinderGeometry(0.024, 0.036, 0.05, 9), V(0, -0.075, 0)), 'brolly', '#ffffff', 5, left, lh); s.add(M(new THREE.TorusGeometry(0.026, 0.0085, 6, 10, Math.PI).rotateY(Math.PI / 2).translate(0, 0.03, 0.026), V(0, 0, 0)), 'brolly', '#1c1a19', 0, left, lh); s.add(M(new THREE.CylinderGeometry(0.0085, 0.0085, 0.08, 6), V(0, -0.01, 0)), 'brolly', '#1c1a19', 0, left, lh)
  // in the right hand, and going with it: a paper cup with a sleeve and a lid, and a telephone, lit
  const cup = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0).applyMatrix4(f.seat.cup), phone = (g: THREE.BufferGeometry) => g.applyMatrix4(f.seat.phone)
  s.add(cup(new THREE.CylinderGeometry(0.040, 0.029, 0.108, 14), 0), 'cup', '#ece8de', 0, right); s.add(cup(new THREE.CylinderGeometry(0.0375, 0.0415, 0.013, 14), 0.058), 'cup', '#241c18', 0, right); s.add(cup(new THREE.CylinderGeometry(0.0378, 0.0338, 0.046, 14), -0.004), 'cup', '#ffffff', 3, right)
  s.add(phone(soft(0.073, 0.150, 0.0085, 0.004)), 'phone', '#0b0c0f', 0, right); s.add(phone(new THREE.PlaneGeometry(0.066, 0.142).translate(0, 0, 0.0047)), 'phone', '#aebfd6', 4, right)
  return s.build()
}
