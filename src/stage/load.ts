import { LOOKS } from './shapes.ts'

/** How a shape is seen: from which side and how high, how much of it fills the place, and whether it turns by itself. */
export interface Look { yaw: number; pitch: number; /** what must fit, as the radius of a ball */ r: number; /** the height of its middle */ mid: number; /** turns a second, in radians */ spin: number }
export interface Shape { count: number; pos: Float32Array; half: Float32Array; rgb: Uint8Array; group: Uint8Array; turn: Int8Array; look: Look }

/** What scripts/shapes.py packed: every number is the difference to the bar before. */
export function read(raw: Uint8Array, look: Look): Shape { const r = parts(raw, look); for (;;) { const n = r.next(); if (n.done) return n.value } }
function* parts(raw: Uint8Array, look: Look): Generator<void, Shape> {
  const head = new DataView(raw.buffer, raw.byteOffset, 8), n = head.getUint32(0, true), turns = head.getUint32(4, true)
  if (raw.length !== 8 + n * (turns ? 17 : 13)) throw new Error('a shape is cut short')
  const pos = new Float32Array(n * 3), half = new Float32Array(n * 3), rgb = new Uint8Array(n * 3), group = new Uint8Array(n), turn = new Int8Array(n * 4)
  let at = 8
  for (let k = 0; k < 3; k++, at += 2 * n) { yield; for (let i = 0, v = 0; i < n; i++) { v = (v + raw[at + i] + (raw[at + n + i] << 8)) & 65535; pos[i * 3 + k] = ((v << 16) >> 16) / 8192 } }
  const bytes = (put: (i: number, v: number) => void) => { for (let i = 0, v = 0; i < n; i++) { v = (v + raw[at + i]) & 255; put(i, v) } at += n }
  yield; for (let k = 0; k < 3; k++) bytes((i, v) => { half[i * 3 + k] = v ? 2 ** ((v - 208) / 16) : 0 })
  yield; for (let k = 0; k < 3; k++) bytes((i, v) => { rgb[i * 3 + k] = v })
  bytes((i, v) => { group[i] = v })
  yield; if (turns) for (let k = 0; k < 4; k++) bytes((i, v) => { turn[i * 4 + k] = (v << 24) >> 24 })
  else for (let i = 0; i < n; i++) turn[i * 4 + 3] = 127
  return { count: n, pos, half, rgb, group, turn, look }
}

/** In several goes, so that no picture that is running has to wait for all of it. */
const rest = () => new Promise((go) => setTimeout(go, 6))

/** The bars in the order of their place from left to right: a bar then stays about where it is when the shape changes. */
async function inOrder(s: Shape): Promise<Shape> {
  const n = s.count, key = new Float64Array(n)
  for (let i = 0; i < n; i++) key[i] = Math.round((s.pos[i * 3] + 4 + ((i * 0.618034) % 1) * 0.5) * 4096) * 65536 + i
  key.sort()
  const pick = async <T extends Float32Array | Uint8Array | Int8Array>(a: T, w: number) => { await rest(); const o = a.slice() as T; for (let i = 0; i < n; i++) { const j = key[i] % 65536; for (let k = 0; k < w; k++) o[i * w + k] = a[j * w + k] } return o }
  return { ...s, pos: await pick(s.pos, 3), half: await pick(s.half, 3), rgb: await pick(s.rgb, 3), group: await pick(s.group, 1), turn: await pick(s.turn, 4) }
}

const had = new Map<string, Promise<Shape>>()
export function load(id: string): Promise<Shape> {
  let p = had.get(id)
  if (!p) {
    p = fetch(`/stage/${id}.bin.gz`).then(async (r) => {
      if (!r.ok || !r.body) throw new Error(`${id}: ${r.status}`)
      let raw = new Uint8Array(await r.arrayBuffer())
      if (raw[0] === 31 && raw[1] === 139) raw = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) // unless the host undid it
      const work = parts(raw, LOOKS[id].look)
      for (;;) { const n = work.next(); if (n.done) return inOrder(n.value); await rest() }
    })
    p.catch(() => had.delete(id))
    had.set(id, p)
  }
  return p
}
