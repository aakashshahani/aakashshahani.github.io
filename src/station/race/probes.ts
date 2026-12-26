import * as THREE from 'three'
import { inTunnel, LONG, N, put, Y, wrap } from './track'

/** What the cars mirror: the street itself, photographed all round every sixty metres along the road, once. A car looks into the two
 * pictures nearest to it, and its shader works out where on the walls of the street a ray would land, so the lamps and signs slide over the paint
 * the way they do over a real one. They are painted while the page still waits for the race. */

const GAP = 60, SIDE = globalThis.matchMedia?.('(pointer: coarse)').matches ? 64 : 128 // a phone has less room
interface Probe { rt: THREE.WebGLCubeRenderTarget; s: number; p: THREE.Vector3; done: number }
export class Probes {
  list: Probe[] = []
  private cam: THREE.CubeCamera | null = null
  private r: THREE.WebGLRenderer
  constructor(r: THREE.WebGLRenderer) {
    this.r = r; const n = Math.round(LONG / GAP)
    for (let i = 0; i < n; i++) { const s = (i / n) * N, q = put(s, 0); this.list.push({ s, p: new THREE.Vector3(q.x, q.y + 1.15, q.z), done: 0, rt: new THREE.WebGLCubeRenderTarget(SIDE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) }) }
  }
  get left() { return this.list.reduce((a, p) => a + 6 - p.done, 0) }
  /** One more side, the one that will be needed first by whoever is at `s`. `scene`: with nothing in it that moves. */
  paint(s: number, scene: THREE.Object3D, before: (cam: THREE.Camera) => void, sides = 1) {
    const { r } = this, was = r.getRenderTarget(), tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping
    for (let k = 0; k < sides; k++) {
      let best: Probe | null = null, d = 1e9; for (const p of this.list) if (p.done < 6) { let e = p.s - s; if (e < -N * 0.06) e += N; e = Math.abs(e); if (e < d) { d = e; best = p } }
      if (!best) break
      this.cam ??= new THREE.CubeCamera(0.4, 2500, best.rt); if (this.cam.coordinateSystem !== r.coordinateSystem) { this.cam.coordinateSystem = r.coordinateSystem; this.cam.updateCoordinateSystem() }
      this.cam.position.copy(best.p); this.cam.updateMatrixWorld(true); const eye = this.cam.children[best.done] as THREE.PerspectiveCamera; eye.layers.set(0); before(eye)
      best.rt.texture.generateMipmaps = best.done === 5; r.setRenderTarget(best.rt, best.done); r.render(scene, eye); best.done++
    }
    r.setRenderTarget(was); r.toneMapping = tm
  }
  /** The two pictures for a place on the road, and how far it is from the first to the second. */
  near(s: number, u: Mirror) {
    const n = this.list.length, f = (wrap(Math.floor(s)) + (s - Math.floor(s))) / N * n, i = Math.floor(f) % n, a = this.list[i], b = this.list[(i + 1) % n], ok = (p: Probe) => p.done > 5
    let k = f - Math.floor(f); k = k * k * (3 - 2 * k)
    const p = ok(a) ? a : ok(b) ? b : null, q = ok(b) ? b : p; if (!p || !q) { u.uSee.value = 0; return }
    u.uSee.value = 1; u.uE0.value = p.rt.texture; u.uE1.value = q.rt.texture; u.uP0.value.copy(p.p); u.uP1.value.copy(q.p); u.uMix.value = k
    const i_ = wrap(Math.round(s)), t = inTunnel(i_, -2); u.uHall.value.set(t ? 8.6 : 15, Y[i_], t ? 6.9 : 16)
  }
  dispose() { for (const p of this.list) p.rt.dispose() }
}
export const mirror = () => ({ uE0: { value: null as THREE.Texture | null }, uE1: { value: null as THREE.Texture | null }, uP0: { value: new THREE.Vector3() }, uP1: { value: new THREE.Vector3() }, uMix: { value: 0 }, uSee: { value: 0 },
  /** the street as a box: half as wide, where its floor is, how high; which way it runs, and how far left of its middle the car is */
  uHall: { value: new THREE.Vector3(15, 0, 16) }, uRun: { value: new THREE.Vector3(1, 0, 0) } })
export type Mirror = ReturnType<typeof mirror>
/** around(place, direction, how blurred): what is seen from there */
export const AROUND = `uniform samplerCube uE0, uE1; uniform vec3 uP0, uP1, uHall, uRun; uniform float uMix, uSee;
  vec3 around( vec3 w, vec3 r, float lod ) {
    if ( uSee < 0.5 ) return haze( vec3( r.x, abs( r.y ), r.z ) ) * 1.6;
    float a = dot( r.xz, vec2( -uRun.y, uRun.x ) ), far = ( uHall.x - sign( a ) * uRun.z ) / max( abs( a ), 1e-3 ); far = min( far, r.y > 0.0 ? ( uHall.z - 1.0 ) / max( r.y, 1e-3 ) : ( w.y - uHall.y + 0.05 ) / max( -r.y, 1e-3 ) ); vec3 h = w + r * clamp( far, 0.2, 140.0 );
    return min( mix( textureLod( uE0, h - uP0, lod ).rgb, textureLod( uE1, h - uP1, lod ).rgb, uMix ), vec3( 9.0 ) );
  }`
