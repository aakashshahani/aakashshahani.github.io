import * as THREE from 'three'
import type { Skin } from './sculpt'
import type { Shape } from './shapes'

/** A sculpted shape, ready to draw. It takes a second or more to work out, so that is done on another thread and the
 * page goes on moving. Where a browser will not give one, it is done here. */
export async function model(what: Shape) {
  const s = await new Promise<Skin>((ok, no) => {
    const w = new Worker(new URL('./sculptor.ts', import.meta.url), { type: 'module' })
    w.onmessage = (ev: MessageEvent<Skin>) => { ok(ev.data); w.terminate() }
    w.onerror = (ev) => { no(new Error(ev.message || 'no worker')); w.terminate() }
    w.postMessage(what)
  }).catch(async () => (await import('./shapes')).SHAPES[what]())
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(s.nor, 3)); g.setIndex(new THREE.BufferAttribute(s.idx, 1))
  if (s.part) g.setAttribute('part', new THREE.BufferAttribute(s.part, 1))
  return g
}
