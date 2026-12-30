import * as THREE from 'three'
import type { Engine } from './engine'
import { Big } from './city/big/big'
import { BIG } from './city/big/plan'
import { Blocks } from './city/blocks'
import { sky } from './city/light'

/** The real city as it lies below the terrace on the Peak: the big map (city/big). A small picture says how high the
 * ground lies, in metres, and where the map has anything at all; the rest of the view goes on being made up. */

/** the corner and size of that picture, in the map's own metres, and the terrace's place on the map */
const MAP = { x: BIG.x, z: BIG.z, w: BIG.w / 10, d: BIG.d / 10, dot: 10 }, HERE = { x: -2386.45, z: 2039.77 }, TURN = (52 * Math.PI) / 180, C = Math.cos(TURN), S = Math.sin(TURN)

export class Below {
  root = new THREE.Group()
  private big: Big
  /** the streets of the harbour front, in their far look: the big map leaves them out */
  private front: Blocks
  private eye = { value: new THREE.Vector3() }
  private home = { value: new THREE.Matrix4() }
  private cam = new THREE.PerspectiveCamera()
  private dots: Uint8Array
  map: { value: THREE.Texture }
  private constructor(e: Engine, big: Big) {
    this.big = big; const d = this.dots = new Uint8Array(MAP.w * MAP.d * 4)
    for (let j = 0, i = 0; j < MAP.d; j++) for (let k = 0; k < MAP.w; k++, i += 4) { d[i] = Math.min(255, Math.max(0, big.plan.level(MAP.x + (k + 0.5) * MAP.dot, MAP.z + (j + 0.5) * MAP.dot))); d[i + 1] = k > 3 && j > 3 && k < MAP.w - 4 && j < MAP.d - 14 ? 255 : 0; d[i + 3] = 255 }
    const t = new THREE.DataTexture(d, MAP.w, MAP.d); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.map = { value: t }
    this.root.rotation.y = TURN; this.root.position.set(-(HERE.x * C + HERE.z * S), 0, HERE.x * S - HERE.z * C)
    const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true
    this.front = new Blocks(e.renderer, '/city', false, { ...sky, uDusk: { value: 1 }, uTall: { value: dark }, uLamp: { value: dark }, uEye: this.eye, uHome: this.home, uUnder: this.map, uMap: { value: new THREE.Vector4(MAP.x, MAP.z, BIG.w, BIG.d) }, uHill: { value: 0 } })
    this.front.near = -1; this.root.add(this.front.root)
  }
  static async open(e: Engine) { const big = Big.of(e); await big.build(); await big.all; const b = new Below(e, big); await b.front.open(); await b.front.outline(); return b }
  private dot(x: number, z: number, k: number) {
    const i = Math.floor((HERE.x + x * C - z * S - MAP.x) / MAP.dot), j = Math.floor((HERE.z + x * S + z * C - MAP.z) / MAP.dot)
    return i < 0 || j < 0 || i >= MAP.w || j >= MAP.d ? 0 : this.dots[(j * MAP.w + i) * 4 + k]
  }
  /** Does the real map cover this spot (in the terrace's own metres)? */
  has(x: number, z: number) { return this.dot(x, z, 1) > 127 }
  height(x: number, z: number) { return this.dot(x, z, 0) }
  /** Everything as this camera sees it. */
  look(from: THREE.PerspectiveCamera, dt = 0) {
    this.big.into(this.root); this.big.step(dt, from, { dusk: 1 }); this.root.updateWorldMatrix(true, false); this.home.value.copy(this.root.matrixWorld).invert()
    const c = this.cam; c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; c.matrixWorld.multiplyMatrices(this.home.value, from.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(from.projectionMatrix); c.position.setFromMatrixPosition(c.matrixWorld)
    this.eye.value.copy(c.position); this.front.step(c)
  }
}
/** the same turn, for a shader: the terrace's metres to a place on that picture */
export const ON_MAP = `vec2 onMap( vec2 p ) { return ( vec2( ${(HERE.x - MAP.x).toFixed(2)} + p.x * ${C.toFixed(6)} - p.y * ${S.toFixed(6)}, ${(HERE.z - MAP.z).toFixed(2)} + p.x * ${S.toFixed(6)} + p.y * ${C.toFixed(6)} ) ) / vec2( ${MAP.w * MAP.dot}.0, ${MAP.d * MAP.dot}.0 ); }`
