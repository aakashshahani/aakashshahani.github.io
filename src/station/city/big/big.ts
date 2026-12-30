import * as THREE from 'three'
import { breath } from '../../breath'
import { compiled } from '../../compiled'
import type { Engine } from '../../engine'
import { load } from '../../net'
import { SOLID } from '../../placing'
import { Blocks } from '../blocks'
import { sky } from '../light'
import { shopSigns, stock } from '../shops'
import { beside } from './approach'
import { Earth } from './earth'
import { facade, setBoards } from './front'
import { Groves } from './groves'
import { BIG, deep, FINE, HIGH, Plan, thin, trees, ways } from './plan'
import { Tiles } from './tiles'
import { Streams } from './traffic'
import { home, pictures, tone, wide } from './wide'

/** Both sides of the harbour as one map, seven kilometres by six, from the Lands Department's open 3D map: see station/city/README. */

const FROM = '/city/big'
const unzip = async (f: string) => {
  const b = new Uint8Array(await (await load(`${FROM}/${f}`)).arrayBuffer())
  return b[0] === 0x1f && b[1] === 0x8b ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b
}
export class Big {
  root = new THREE.Group()
  plan!: Plan
  tiles: Tiles
  earth!: Earth
  groves!: Groves
  streams!: Streams
  /** the front the visitor sees first stands; all of the far look stands */
  front: Promise<void> = Promise.resolve()
  all: Promise<void> = Promise.resolve()
  private e: Engine
  private pics: (url: string, sharp: number) => Promise<THREE.Texture>
  private cam = new THREE.PerspectiveCamera()
  private static one: Big | null = null
  /** There is one, whoever asks first: the walk, the ferry and the lookout on the hill each put it into their own world while they are on. */
  static of(e: Engine) { return this.one ??= new Big(e) }
  private constructor(e: Engine) {
    const b = new Blocks(e.renderer, FROM, true)
    this.e = e; this.pics = (url, sharp) => b.picture(url, sharp); setBoards({ value: shopSigns() }); this.tiles = new Tiles(FROM, this.pics, stock(this.pics)); this.root.name = 'big'
  }
  private made: Promise<void> | null = null
  build() { return this.made ??= this.make() }
  /** Fetch what the map needs before anything of it can stand, and begin on the houses round the harbour front and along the way in. */
  private async make() {
    const [h, r, k, s, t, v, sheets] = await Promise.all([...['high.gz', 'roof.gz', 'road.gz', 'shore.gz', 'tree.gz', 'ways.gz'].map(unzip), load(`${FROM}/sheets.json`).then((q) => q.json() as Promise<string[]>)] as [...Promise<Uint8Array>[], Promise<string[]>]) as [Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, Uint8Array, string[]]
    const high = deep(h, HIGH.w, HIGH.d); await breath(); const roof = deep(r, HIGH.w, HIGH.d); await breath(); thin(k, FINE.w, FINE.d); await breath(); thin(s, FINE.w, FINE.d); await breath()
    this.plan = new Plan(high, roof, k, s); await breath(); pictures(this.plan); await breath()
    this.earth = new Earth(this.plan, FROM, this.pics, sheets); await breath(); this.groves = new Groves(trees(t), this.plan); await breath(); this.streams = new Streams(ways(v))
    this.root.add(this.earth.root, this.groves.mesh, this.streams.root, this.tiles.root)
    await Promise.all([this.earth.open(), this.tiles.open()])
    const { front, all } = this.tiles.outline((x, z) => Math.min(Math.hypot(x + 60, z + 200), beside(x, z) * 1.15), 900); this.front = front; this.all = all
    // the walls from close by have the longest shader of all: they stay as they look from afar until it is ready
    void all.then(() => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), m = new THREE.Mesh(g, facade(null, true, stock(this.pics))); return compiled(this.e.renderer, m, this.e.camera, this.e.scene) }).then(() => { this.tiles.close = true }).catch(() => { this.tiles.close = true })
  }
  /** Another part of the city draws this piece in detail from now on: its houses here go, and the ground under it sinks out of sight.
   * `box` says which square metres are its own, by this `bit` if not all marks count. */
  yield(who: number, box: { x: number; z: number; w: number; d: number; gone: Uint8Array }, bit = 255) {
    this.given |= who; const S = HIGH.step
    for (let j = Math.ceil((box.z - BIG.z) / S); (j + 1) * S + BIG.z <= box.z + box.d; j++) for (let i = Math.ceil((box.x - BIG.x) / S); (i + 1) * S + BIG.x <= box.x + box.w; i++) {
      let all = true; for (let b = 0; b < S && all; b++) for (let a = 0; a < S; a++) if (!(box.gone[(BIG.z + j * S + b - box.z) * box.w + BIG.x + i * S + a - box.x] & bit)) { all = false; break }
      if (all) this.sunk.set(j * HIGH.w + i, 0)
    }
    if (this.yields) this.sink(true)
  }
  private given = 0
  private yields = false
  /** the spots under those pieces, and how high they were */
  private sunk = new Map<number, number>()
  private sink(on: boolean) {
    this.yields = on; if (this.earth) this.earth.hole.value = on ? 1 : 0; this.tiles.detail = on ? this.given : 0; const t = wide.uLand.value; if (!t || !this.sunk.size) return
    const px = (t.image as { data: Uint16Array }).data, low = THREE.DataUtils.toHalfFloat(-2.5)
    for (const [i, y] of this.sunk) { if (on) { if (px[i] !== low) { this.sunk.set(i, px[i]); px[i] = low } } else if (px[i] === low) px[i] = y }
    t.needsUpdate = true
  }
  /** Stand in this place's world from now on. Only the walk round the city has the pieces that others draw. */
  into(root: THREE.Object3D, walk = false) { if (this.root.parent !== root) { root.add(this.root); this.root.updateWorldMatrix(true, true) } if (this.yields !== walk) this.sink(walk) }
  /** The scene's camera, told in the map's own metres. `own` is the hour and weather of a place with its own. */
  step(dt: number, from: THREE.PerspectiveCamera, own?: { dusk: number }) {
    if (!this.earth) return
    tone.uDusk.value = own ? own.dusk : sky.uDusk.value; tone.uRain.value = own ? 0 : sky.uRain.value; tone.uFlash.value = own ? 0 : sky.uFlash.value
    home.uHome.value.copy(this.root.matrixWorld).invert(); const c = this.cam; c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false
    from.updateMatrixWorld(); c.matrixWorld.multiplyMatrices(home.uHome.value, from.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(from.projectionMatrix); c.position.setFromMatrixPosition(c.matrixWorld)
    // from high up nothing is close, and the card can tell far things apart much better then
    const over = c.position.y - Math.max(0, this.plan.level(c.position.x, c.position.z)), near = own ? from.near : over > 14 ? Math.min(2.5, 0.05 * over) : 0.05
    if (Math.abs(from.near - near) > near * 0.1) { from.near = near; from.updateProjectionMatrix() }
    // the mirror has no use for the ground, the trees and the cars
    if (this.tiles.spare === !!own) { this.tiles.spare = !own; this.earth.root.traverse((o) => { if (!o.userData.hill) o.layers.set(own ? 0 : SOLID) }); this.groves.mesh.layers.set(own ? 0 : SOLID); this.streams.cast(own ? 0 : SOLID) }
    this.tiles.high = over; this.tiles.step(c); this.earth.step(c); this.groves.step(c.position.x, c.position.y, c.position.z, own ? 60 : 0); this.streams.step(Math.min(dt, 0.1), c.position.x, c.position.y, c.position.z)
  }
}
