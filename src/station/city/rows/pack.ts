import { CORNER, type Parts } from '../parts.ts'
import { highOf } from './high.ts'
import { TRADES, type Front } from './who.ts'

/** Triangles as the lists the graphics card wants, without anything of three, so that a worker can make them. */
export interface Pack { position: Float32Array; index: Uint16Array | Uint32Array; more: [name: string, list: Int8Array | Uint8Array | Uint16Array | Float32Array, size: number, unit: boolean][] }
const indices = (l: number[], n: number) => (n > 65535 ? new Uint32Array(l) : new Uint16Array(l))

/** A heap of parts. Four lists of their own: as four views of one heap the graphics card would be sent the whole heap four times. */
export function pack(q: Parts): Pack {
  const b = q.bytes, n = q.count, F = new Float32Array(b), I = new Int32Array(b), f = new Float32Array(n * 3), way = new Int32Array(n), uv = new Int32Array(n), hue = new Int32Array(n)
  for (let i = 0, k = 0; i < n; i++, k += CORNER / 4) { f[i * 3] = F[k]; f[i * 3 + 1] = F[k + 1]; f[i * 3 + 2] = F[k + 2]; way[i] = I[k + 3]; uv[i] = I[k + 4]; hue[i] = I[k + 5] }
  return { position: f, index: indices(q.index, n), more: [['way', new Int8Array(way.buffer), 4, true], ['uv', new Uint16Array(uv.buffer), 2, true], ['hue', new Uint8Array(hue.buffer), 4, true]] }
}

/** trades that often have no glass at all, only a shutter for the night */
const OPEN = [1, 15, 16, 17, 18, 20, 21, 22, 29]
/** Panes for these fronts, a hand's breadth before the wall. */
export function panes(list: Front[]): Pack {
  const n = list.length, p = new Float32Array(n * 12), way = new Float32Array(n * 16), q = new Float32Array(n * 16), id = new Float32Array(n * 16), I: number[] = []
  list.forEach((f, k) => {
    const sx = Math.cos(f.turn), sz = -Math.sin(f.turn), nx = Math.sin(f.turn), nz = Math.cos(f.turn), hw = f.wide / 2, high = highOf(f)
    ;[[-hw, -0.7], [hw, -0.7], [hw, high], [-hw, high]].forEach(([r, h], j) => {
      const i = k * 4 + j; p.set([f.x + sx * r + nx * 0.07, f.y + h, f.z + sz * r + nz * 0.07], i * 3); way.set([nx, nz, f.bays, 0], i * 4); q.set([r + hw, h, f.wide, high], i * 4)
      id.set([f.seed & 0xffff, (f.seed >>> 16) & 0xffff, f.kind, f.trade < 0 ? 0 : TRADES[f.trade].room + (OPEN.includes(f.trade) ? 16 : 0) + (f.trade > 15 ? 32 : 0) + (f.shut ? 64 : 0)], i * 4)
    })
    I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3)
  })
  return { position: p, index: indices(I, n * 4), more: [['way', way, 4, false], ['q', q, 4, false], ['id', id, 4, false]] }
}
