import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { load } from '../../net'
import { line } from '../../pour'
import { orderAt, SOLID } from '../../placing'
import { facade } from './front'
import { away, cell, OY, parts, quarter, SY, wanted, weight, type Square } from './squares.ts'

/** The houses of the whole map in squares: a far look of 500 metres, all of them always there, and a near look of 250 metres that comes
 * when somebody is close and goes again when they have left. */

type Pics = (url: string, sharp: number) => Promise<THREE.Texture>
interface Look { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material[]>; map: THREE.Texture; state: string; seen: number }
interface Item { q: Square; at: [number, number]; look: Look | null; due: Promise<void> | null; wait: number; far: number; box: THREE.Box3; size: number }

export class Tiles {
  root = new THREE.Group()
  far: Item[] = []
  near = new Map<string, Item>()
  /** bits: what another part of the city draws in detail just now (1 the quay, 2 the foot of the footbridge) */
  detail = 0
  reach = 200
  /** how high above the ground the camera is */
  high = 0
  private was = [0, 0, 0, 0]
  /** whether the squares on the visitor's own shore stay out of the mirror */
  spare = false
  room = 70e6
  private from: string
  private pics: Pics
  private going = 0
  /** false while the shader of the near walls is not ready yet */
  close = false
  constructor(from: string, pics: Pics) { this.from = from; this.pics = pics }
  async open() {
    const [far, near] = await Promise.all(['far', 'near'].map((k) => load(`${this.from}/${k}.json`).then((r) => r.json() as Promise<Square[]>))), item = (q: Square): Item => ({ q, at: cell(q.id), look: null, due: null, wait: 0, far: 1e9, box: new THREE.Box3(new THREE.Vector3(...q.lo), new THREE.Vector3(...q.hi)), size: weight(q) })
    this.far = far.map(item); for (const q of near) this.near.set(q.id, item(q))
    await MeshoptDecoder.ready
  }
  private async fetch(it: Item) {
    const { q } = it, near = q.id[0] === 'n', [b, map] = await Promise.all([load(`${this.from}/${q.id}.hk`).then((r) => r.arrayBuffer()), this.pics(`${this.from}/${q.id}.ktx2`, near ? 8 : 4)]), raw = new Uint8Array(b)
    const d = raw[0] === 0x1f && raw[1] === 0x8b ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : raw, S = q.stride, v = new Uint8Array(q.nv * S), i = new Uint8Array(q.ni * 4), from = q.v + (-q.v & 3)
    MeshoptDecoder.decodeVertexBuffer(v, q.nv, S, d.subarray(0, q.v)); MeshoptDecoder.decodeIndexBuffer(i, q.ni, 4, d.subarray(from, from + q.i))
    // the words, and each four bytes, in a buffer of their own: three.js sends what is mixed once for every kind of number in it. We keep them as they came (`raw`)
    const g = new THREE.BufferGeometry(), all = new Uint16Array(v.buffer), words = new Uint16Array(q.nv * 6), four = (at: number) => { const o = new Uint16Array(q.nv * 2); for (let k = 0, a = at / 2; k < o.length; k += 2, a += S / 2) { o[k] = all[a]; o[k + 1] = all[a + 1] } return o.buffer }
    for (let k = 0, a = 0; k < words.length; k += 6, a += S / 2) for (let c = 0; c < 6; c++) words[k + c] = all[a + c]
    const wordy = new THREE.InterleavedBuffer(words, 6)
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(wordy, 3, 0)); g.setAttribute('what', new THREE.InterleavedBufferAttribute(wordy, 1, 3)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(wordy, 2, 4, true)); g.setAttribute('way', new THREE.BufferAttribute(new Int8Array(four(12)), 4, true))
    if (near) g.setAttribute('grid', new THREE.BufferAttribute(new Uint8Array(four(16)), 4, true))
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(i.buffer), 1)); const gone = function (this: { array: unknown }) { this.array = null }; wordy.onUpload(gone); for (const k of ['way', 'grid']) (g.attributes[k] as THREE.BufferAttribute | undefined)?.onUpload(gone)
    await line.add(q.nv * S + q.ni * 4, () => {}) // no two of them in one picture
    const mesh = new THREE.Mesh(g, [facade(map, near)]); mesh.scale.set(q.s, SY, q.s); mesh.position.set(q.o[0], -OY, q.o[1]); mesh.frustumCulled = false; mesh.visible = false; mesh.userData.raw = v
    { const c = it.box.getCenter(new THREE.Vector3()); g.boundingSphere = new THREE.Sphere(new THREE.Vector3((c.x - q.o[0]) / q.s, (c.y + OY) / SY, (c.z - q.o[1]) / q.s), 65535) } // three.js would go through all corners for it
    it.look = { mesh, map, state: '', seen: 0 }; this.root.add(mesh)
  }
  private get(it: Item) {
    if (it.look) return Promise.resolve()
    return (it.due ??= this.fetch(it).catch((err) => { it.wait = performance.now() + 10000; console.warn('a square of the map did not load', err) }).finally(() => { it.due = null }))
  }
  private drop(it: Item) { const l = it.look; if (!l) return; it.look = null; l.mesh.removeFromParent(); l.mesh.geometry.dispose(); l.mesh.material[0].dispose(); l.map.dispose() }
  /** Fetch every far square, in order of how much `later` it may come; `front` is done when all that may not wait longer than `reach` stand. */
  outline(later: (x: number, z: number) => number, reach: number) {
    const list = this.far.map((it) => ({ it, d: later((it.q.lo[0] + it.q.hi[0]) / 2, (it.q.lo[2] + it.q.hi[2]) / 2) })).sort((a, b) => a.d - b.d); let left = list.filter((q) => q.d < reach).length, ok = () => {}; const front = new Promise<void>((go) => { ok = go }); if (!left) ok()
    const work = async () => { for (let q; (q = list.shift());) { await this.get(q.it); if (q.d < reach && !--left) ok() } }, all = Promise.all([1, 2, 3, 4, 5, 6].map(work)).then(() => {})
    return { front, all }
  }
  /** where he will be in a moment: the houses there are brought first */
  soon: { x: number; y: number; z: number } | null = null
  private frustum = new THREE.Frustum(); private m = new THREE.Matrix4(); private tick = 0; private keep = new Set<string>()
  /** The camera is told in the map's own metres. */
  step(cam: THREE.PerspectiveCamera) {
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const { x, y, z } = cam.position
    if (this.tick++ % 8 === 0) {
      // from the street the houses in front hide all others; from the air one sees far more
      this.reach = this.high < 14 || this.soon ? 200 : 620; const to = this.soon ?? cam.position
      const now = performance.now(), fast = Math.hypot(x - this.was[0], y - this.was[1], z - this.was[2]) / Math.max(0.001, (now - this.was[3]) / 1000) > 60; this.was = [x, y, z, now] // the way in passes too quickly for them
      const all: { id: string; far: number; size: number }[] = []; for (const it of this.near.values()) { it.far = away(it.q, to.x, to.y, to.z); all.push({ id: it.q.id, far: it.far, size: it.size }) }
      this.keep = this.close ? wanted(all, this.reach, this.room) : new Set()
      let best: Item | null = null, gap = 1e9
      for (const it of this.near.values()) {
        const want = this.keep.has(it.q.id); if (it.look && !want && (it.far > this.reach * 1.25 || !this.close)) this.drop(it)
        if (want && !it.look && !it.due && now > it.wait) { const k = it.far + (this.frustum.intersectsBox(it.box) ? 0 : 150); if (k < gap) { gap = k; best = it } }
      }
      if (best && this.going < 3 && !fast) { this.going++; void this.get(best).finally(() => { this.going-- }) }
    }
    // the far look stays until the near one has been there for some pictures: what is new is not drawn at once (patience.ts), and there would be a hole
    const has = (id: string) => (this.near.get(id)?.look?.seen ?? 0) > 6
    for (const it of this.far) {
      const l = it.look; if (!l) continue
      if (!(l.mesh.visible = this.frustum.intersectsBox(it.box))) continue
      it.far = away(it.q, x, y, z); this.dress(it, l, (k) => has(quarter(it.at, k)))
      // the water shows the other shore; what lies behind the visitor's own front it does not
      const m = l.mesh.layers; if (m.mask !== 1 << 31) m.set(this.spare && it.far > 250 && (it.box.min.z + it.box.max.z > 1000) === z > 500 ? SOLID : 0)
    }
    for (const it of this.near.values()) { const l = it.look; if (l && (l.mesh.visible = this.frustum.intersectsBox(it.box))) { l.seen++; it.far = away(it.q, x, y, z); this.dress(it, l, () => false) } }
  }
  private dress(it: Item, l: Look, near: (k: number) => boolean) {
    const state = `${this.detail}${it.q.id[0] === 'f' ? [0, 1, 2, 3].map((k) => (near(k) ? 1 : 0)).join('') : ''}`; l.mesh.renderOrder = orderAt(it.far)
    if (l.state !== state) { l.state = state; l.mesh.geometry.groups = parts(it.q.g, near, this.detail).map((p) => ({ ...p, materialIndex: 0 })) }
  }
  /** every mesh there is just now, and whether it is a near one */
  each(f: (m: THREE.Mesh, full: boolean) => void) { for (const it of [...this.far, ...this.near.values()]) if (it.look) f(it.look.mesh, it.q.id[0] === 'n') }
  get census() { let full = 0, simple = 0, bytes = 0; for (const it of this.near.values()) if (it.look) { full++; bytes += it.size } for (const it of this.far) if (it.look) { simple++; bytes += it.size } return { full, simple, bytes, coming: this.going } }
  /** The first wall or roof a line of sight meets, as Blocks has it. */
  hit(o: THREE.Vector3, d: THREE.Vector3, far = 6000) {
    const ray = new THREE.Ray(o, d), at = new THREE.Vector3(); let best = null as { at: THREE.Vector3; far: number; up: number; kind: number } | null
    const on = [...this.far, ...this.near.values()].flatMap((it) => { if (!it.look?.mesh.visible) return []; const k = it.box.containsPoint(o) ? 0 : ray.intersectBox(it.box, at)?.distanceTo(o) ?? 1e9; return k < far ? [{ it, k }] : [] }).sort((a, b) => a.k - b.k)
    for (const { it: { q, look }, k } of on) {
      if (best && k > best.far) break
      const g = look!.mesh.geometry, v = new Uint16Array((look!.mesh.userData.raw as Uint8Array).buffer), S = q.stride / 2, I = g.index!.array, ox = (o.x - q.o[0]) / q.s, oy = (o.y + OY) / SY, oz = (o.z - q.o[1]) / q.s, dx = d.x / q.s, dy = d.y / SY, dz = d.z / q.s
      for (const { start, count } of g.groups) for (let i = start; i < start + count; i += 3) {
        const a = I[i] * S, b = I[i + 1] * S, c = I[i + 2] * S, ax = v[a], ay = v[a + 1], az = v[a + 2], ux = v[b] - ax, uy = v[b + 1] - ay, uz = v[b + 2] - az, wx = v[c] - ax, wy = v[c + 1] - ay, wz = v[c + 2] - az
        const px = dy * wz - dz * wy, py = dz * wx - dx * wz, pz = dx * wy - dy * wx, det = ux * px + uy * py + uz * pz; if (det === 0) continue
        const tx = ox - ax, ty = oy - ay, tz = oz - az, r = (tx * px + ty * py + tz * pz) / det; if (r < 0 || r > 1) continue
        const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, s = (dx * qx + dy * qy + dz * qz) / det; if (s < 0 || r + s > 1) continue
        const t = (wx * qx + wy * qy + wz * qz) / det; if (t < 0.05 || t >= (best?.far ?? far)) continue
        const nx = (uy * wz - uz * wy) * SY * q.s, ny = (uz * wx - ux * wz) * q.s * q.s, nz = (ux * wy - uy * wx) * SY * q.s
        best = { at: o.clone().addScaledVector(d, t), far: t, up: Math.abs(ny) / Math.hypot(nx, ny, nz), kind: (v[a + 3] & 255) === 0 ? 0 : 5 }
      }
    }
    return best
  }
}
