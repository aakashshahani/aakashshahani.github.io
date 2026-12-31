import type * as THREE from 'three'

/**
 * A browser gets a shader ready in the background, but whoever draws with it before that is done makes the whole page
 * stand still until it is: a quarter of a second each time somebody or something new came into view. So nothing is
 * drawn with a shader that is not ready. It is asked for, and what wears it turns up a moment later. The same goes for
 * its pictures: large ones are handed to the graphics card one at a time, not all in the picture they are first seen in.
 */
interface Program { isReady(): boolean }
interface Ask { what: THREE.Object3D; mat: THREE.Material; since: number; begun: boolean; program?: Program; ready?: number }
type Direct = THREE.WebGLRenderer['renderBufferDirect']

/** after this long it is drawn all the same, and the page waits if it has to */
const LONGEST = 20000
/** The card's own driver goes on working on a shader after the browser calls it ready. Whoever draws with it at once waits for that, too. */
const SETTLE = 1200

export class Patience {
  /** only while somebody is looking: behind a black screen everything is to be there at once */
  on = false
  private r: THREE.WebGLRenderer
  private fine = new Set<string>()
  private asks = new Map<string, Ask>()
  /** shaders something has been drawn with */
  private drawn = new WeakSet<Program>()
  constructor(r: THREE.WebGLRenderer) {
    this.r = r
    const draw: Direct = r.renderBufferDirect.bind(r)
    r.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
      if (this.on && scene && !this.may(material, object)) return
      draw(camera, scene, geometry, material, object, group)
      if (!this.on) { const p = this.its(material); if (p) this.drawn.add(p) }
    }
  }
  private its(m: THREE.Material) { return (this.r.properties.get(m) as { currentProgram?: Program }).currentProgram }
  private keep(k: string, m: THREE.Material) { this.fine.add(k); m.addEventListener('dispose', () => this.fine.delete(k)) }
  /** one material makes a shader of its own for each way of being drawn */
  private key(m: THREE.Material, o: THREE.Object3D) { const q = o as THREE.InstancedMesh & THREE.SkinnedMesh; return `${m.uuid}${q.isInstancedMesh ? (q.instanceColor ? 'c' : 'i') : ''}${q.isSkinnedMesh ? 's' : ''}` }
  private may(m: THREE.Material, o: THREE.Object3D) {
    const k = this.key(m, o)
    if (this.fine.has(k)) return true // one that is changed while it is on show (blocks.ts) sees to it by itself that its new shader is ready
    const p = this.its(m); if (p && this.drawn.has(p)) { this.keep(k, m); return true } // somebody else wears the same one already
    if (!this.asks.has(k)) this.asks.set(k, { what: o, mat: m, since: performance.now(), begun: false })
    return false
  }
  /** Before a picture is painted, with the target set that it is painted into: begins what was asked for, and sees what is ready. */
  step(camera: THREE.Camera, scene: THREE.Scene) {
    const now = performance.now(); this.turn++
    for (const [k, q] of this.asks) {
      if (!q.begun) { q.begun = true; q.mat.addEventListener('dispose', () => { this.fine.delete(k); this.asks.delete(k) }); this.r.compile(alone(q.what), camera, scene); q.program = this.its(q.mat); continue }
      const p = q.program
      if (now - q.since < LONGEST) { if (p && !p.isReady()) continue; if (this.hand(q.mat)) continue; q.ready ??= now; if (now - q.ready < SETTLE || now - this.let < 40) continue }
      { this.fine.add(k); this.let = now; if (p) this.drawn.add(p); this.asks.delete(k) }
    }
  }
  private handed = 0
  /** Hands over the next of its pictures, one for every picture on the screen. False when there is none left. */
  private hand(m: THREE.Material) {
    const look = (t: unknown) => {
      const x = t as THREE.Texture | null
      if (!x || !x.isTexture || !x.version || x.isRenderTargetTexture || (x as THREE.VideoTexture).isVideoTexture || !x.image) return false
      return (this.r.properties.get(x) as { __version?: number }).__version !== x.version ? x : false
    }
    const all = [...Object.values(m), ...Object.values((m as THREE.ShaderMaterial).uniforms ?? {}).map((u) => u?.value)]
    for (const v of all) { const x = look(v); if (x) { if (this.handed !== this.turn) { this.handed = this.turn; this.r.initTexture(x) } return true } }
    return false
  }
  private turn = 0
  private let = 0
  get waiting() { return this.asks.size }
}
/** compile() goes through all that hangs on a thing. Only the thing itself is wanted. */
const alone = (o: THREE.Object3D) => ({ traverseVisible: () => {}, traverse: (f: (o: THREE.Object3D) => void) => f(o) }) as unknown as THREE.Object3D
