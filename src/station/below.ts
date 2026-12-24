import * as THREE from 'three'
import type { Engine } from './engine'
import { Blocks } from './city/blocks'
import { sky } from './city/light'

/** The real city as it lies below the terrace on the Peak: the same open 3D map as the harbour front, cut down to
 * what can be seen from up there (station/city/peak.sh). `under.png` says how high the ground lies, in metres, and
 * where the map has anything at all; the rest of the view goes on being made up. */

/** the corner and size of that picture, in the map's own metres, and the terrace's place on the map */
const MAP = { x: -2760, z: -1360, w: 470, d: 372, dot: 10 }, HERE = { x: -2386.45, z: 2039.77 }, TURN = (52 * Math.PI) / 180, C = Math.cos(TURN), S = Math.sin(TURN)

export class Below {
  root = new THREE.Group()
  private blocks: Blocks
  private dots: Uint8ClampedArray
  private eye = { value: new THREE.Vector3() }
  private home = { value: new THREE.Matrix4() }
  private cam = new THREE.PerspectiveCamera()
  map: { value: THREE.Texture }
  private constructor(e: Engine, map: THREE.Texture, dots: Uint8ClampedArray, sea: number) {
    this.map = { value: map }; this.dots = dots
    this.root.rotation.y = TURN; this.root.position.set(-(HERE.x * C + HERE.z * S), 0, HERE.x * S - HERE.z * C)
    this.root.updateMatrix(); this.home.value.makeTranslation(0, -sea, 0).multiply(this.root.matrix).invert()
    this.blocks = new Blocks(e.renderer, '/city/peak', true, { ...sky, uDusk: { value: 1 }, uTall: { value: null }, uLamp: { value: null }, uHill: { value: 1 }, uEye: this.eye, uHome: this.home, uUnder: this.map, uMap: { value: new THREE.Vector4(MAP.x, MAP.z, MAP.w * MAP.dot, MAP.d * MAP.dot) } })
    this.root.add(this.blocks.root)
  }
  static async open(e: Engine, sea: number) {
    const im = await new THREE.ImageLoader().loadAsync('/city/peak/under.png'), c = document.createElement('canvas'); c.width = MAP.w; c.height = MAP.d
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0)
    const t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true
    const b = new Below(e, t, g.getImageData(0, 0, MAP.w, MAP.d).data, sea)
    await b.blocks.open(); await b.blocks.outline()
    return b
  }
  private dot(x: number, z: number, k: number) {
    const i = Math.floor((HERE.x + x * C - z * S - MAP.x) / MAP.dot), j = Math.floor((HERE.z + x * S + z * C - MAP.z) / MAP.dot)
    return i < 0 || j < 0 || i >= MAP.w || j >= MAP.d ? 0 : this.dots[(j * MAP.w + i) * 4 + k]
  }
  /** Does the real map cover this spot (in the terrace's own metres)? */
  has(x: number, z: number) { return this.dot(x, z, 1) > 127 }
  height(x: number, z: number) { return this.dot(x, z, 0) }
  /** Everything as this camera sees it. */
  look(from: THREE.PerspectiveCamera) {
    const c = this.cam; c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false
    c.matrixWorld.multiplyMatrices(this.home.value, from.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(from.projectionMatrix); c.position.setFromMatrixPosition(c.matrixWorld)
    this.eye.value.copy(c.position); this.blocks.step(c)
  }
}
/** the same turn, for a shader: the terrace's metres to a place on that picture */
export const ON_MAP = `vec2 onMap( vec2 p ) { return ( vec2( ${(HERE.x - MAP.x).toFixed(2)} + p.x * ${C.toFixed(6)} - p.y * ${S.toFixed(6)}, ${(HERE.z - MAP.z).toFixed(2)} + p.x * ${S.toFixed(6)} + p.y * ${C.toFixed(6)} ) ) / vec2( ${MAP.w * MAP.dot}.0, ${MAP.d * MAP.dot}.0 ); }`
