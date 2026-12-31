/** One square of the ground everybody walks and drives on, 256 metres each way, as station/city/big/tiles.py packs it (gzip round all of it):
 *
 *   'HKT1', lamps u16, trees u16, flags u8 (1 a bridge, 2 closed woods), three empty bytes
 *   ground   256 x 256   centimetres above -5 m
 *   roofs    256 x 256   quarters of a metre above the ground, whatever stands there
 *   walls    512 x 512   bits: nobody gets in here
 *   road     560 x 560   bits: it and 12 metres of its neighbours on every side, from which the way to the kerb is worked out here
 *   lawn     560 x 560   bits
 *   light    128 x 128   three pictures, red, green and blue, 0 to 63, the root of what is there
 *   bridge   256 x 256   centimetres above -5 m, 0 where there is none (only with flag 1)
 *   woods    560 x 560   bits (only with flag 2)
 *   lamps    x, z in metres, kind: 0 a street lamp, 1 a low one
 *   trees    x, z in metres, height in eighths, how far the crown reaches in fortieths
 *
 * Ground, roofs and bridge: what is left when each dot is guessed from the three before it, low bytes and then high bytes, the sign in the last bit.
 * Light the same in single bytes. Bits: eight to a byte, the lowest first, each row as what differs from the row before.
 * No three.js here: a worker reads the squares, and the tests do. */

export const SIDE = 256, RIM = 24
/** how high a roof is one, in the picture of roofs: FIELD.high of light.ts */
const HIGH = 320

export interface Tile {
  low: Uint16Array; high: Uint16Array; shut: Uint8Array; deck: Uint16Array | null
  /** half a metre to a dot, two numbers each: metres from the kerb, 24 to a metre and 128 the kerb, more on the road; and lawn up to 178, woods above that */
  kerb: Uint8Array
  /** two metres to a dot: the light in the street, and how high the ground is, 4 to a metre */
  glow: Uint8Array
  /** the ground and the roofs again as pictures, in half numbers */
  lowPic: Uint16Array; highPic: Uint16Array
  /** the road of a bridge as a picture, two half numbers each: how high, carried on a little way past its edge, and how far inside that edge */
  deckPic: Uint16Array | null
  lamps: Uint8Array; trees: Uint8Array
  /** the lowest and the highest ground in each of its 8 x 8 pieces, metres */
  span: Float32Array
  /** the highest bridge in each of them, 0 where there is none */
  over: Float32Array | null
}

const F = new Float32Array(1), I = new Uint32Array(F.buffer)
export function half(v: number) { F[0] = v; const b = I[0], e = ((b >> 23) & 255) - 112, s = (b >> 16) & 0x8000; return e <= 0 ? s : s | ((e << 10) + (((b & 0x7fffff) + 0x1000) >> 13)) }

/** Every dot from what was left of it. `n` rows and columns. */
function back(take: (i: number) => number, n: number, o: Uint16Array | Uint8Array, most: number) {
  for (let z = 0, i = 0; z < n; z++) for (let x = 0; x < n; x++, i++) {
    const l = x ? o[i - 1] : 0, u = z ? o[i - n] : 0, c = x && z ? o[i - n - 1] : 0, hi = l > u ? l : u, lo = l > u ? u : l
    o[i] = (take(i) + (c >= hi ? lo : c <= lo ? hi : l + u - c)) & most
  }
  return o
}
const deep = (b: Uint8Array, at: number, n: number) => { const m = n * n; return back((i) => { const v = b[at + i] | (b[at + m + i] << 8); return v & 1 ? -((v + 1) >> 1) : v >> 1 }, n, new Uint16Array(m), 0xffff) as Uint16Array }
const bits = (b: Uint8Array, at: number, n: number) => {
  const w = n >> 3, r = new Uint8Array(w), o = new Uint8Array(n * n)
  for (let z = 0; z < n; z++) for (let i = 0; i < w; i++) { const v = (r[i] ^= b[at + z * w + i]); if (v) for (let k = 0; k < 8; k++) o[z * n + i * 8 + k] = (v >> k) & 1 }
  return o
}
/** How far each dot is from the nearest one that is not `is`, up to 16 dots. */
function away(m: Uint8Array, n: number, is: number) {
  const M = 16, up = new Uint8Array(n * n), o = new Float32Array(n * n)
  for (let x = 0; x < n; x++) { let k = M; for (let z = 0; z < n; z++) { const i = z * n + x; k = m[i] === is ? Math.min(M, k + 1) : 0; up[i] = k } k = M; for (let z = n - 1; z >= 0; z--) { const i = z * n + x; k = m[i] === is ? Math.min(M, k + 1) : 0; if (k < up[i]) up[i] = k } }
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x; let best = up[i] * up[i]
    for (let k = 1; k * k < best && k < M; k++) { if (x >= k) { const v = up[i - k]; if (v * v + k * k < best) best = v * v + k * k } if (x + k < n) { const v = up[i + k]; if (v * v + k * k < best) best = v * v + k * k } }
    o[i] = Math.min(M, Math.sqrt(best))
  }
  return o
}
/** Blurred, `s` dots wide, without its rim. */
function soft(a: Float32Array | Uint8Array, n: number, s: number) {
  const r = Math.min(RIM >> 1, Math.ceil(s * 4)), k = Array.from({ length: r + 1 }, (_, i) => Math.exp(-(i * i) / (2 * s * s))), sum = k.reduce((q, v, i) => q + (i ? 2 * v : v), 0), m = n - 2 * RIM, t = new Float32Array(n * m), o = new Float32Array(m * m)
  for (let z = 0; z < n; z++) for (let x = 0; x < m; x++) { const i = z * n + x + RIM; let v = a[i] * k[0]; for (let q = 1; q <= r; q++) v += (a[i - q] + a[i + q]) * k[q]; t[z * m + x] = v / sum }
  for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) { const i = (z + RIM) * m + x; let v = t[i] * k[0]; for (let q = 1; q <= r; q++) v += (t[i - q * m] + t[i + q * m]) * k[q]; o[z * m + x] = v / sum }
  return o
}

/** The road of a bridge for the graphics card. */
function bridge(deck: Uint16Array, n: number) {
  const on = new Uint8Array(n * n), over = new Float32Array(64); for (let i = 0; i < on.length; i++) if (deck[i]) { on[i] = 1; const s = ((i / n) >> 5) * 8 + ((i % n) >> 5), y = deck[i] / 100 - 5; if (y > over[s]) over[s] = y }
  const inside = away(on, n, 1), outside = away(on, n, 0), far = (i: number) => (on[i] ? inside[i] - 0.5 : 0.5 - outside[i]); let y = Float32Array.from(deck, (v) => (v ? v / 100 - 5 : -50))
  for (let k = 0; k < 4; k++) { const o = y.slice(); for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) { const i = z * n + x; if (y[i] > -40) continue; let s = 0, m = 0; for (const q of [i - 1, i + 1, i - n, i + n, i - n - 1, i - n + 1, i + n - 1, i + n + 1]) if (y[q] > -40) { s += y[q]; m++ } if (m) o[i] = s / m } y = o }
  const pic = new Uint16Array(n * n * 2)
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const i = z * n + x; let s = 0, m = 0; if (Math.abs(far(i)) < 4) { for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (x + a >= 0 && z + b >= 0 && x + a < n && z + b < n) { s += far(i + b * n + a); m++ } } else { s = far(i); m = 1 } pic[i * 2] = half(y[i]); pic[i * 2 + 1] = half(s / m) }
  return { pic, over }
}

export function read(b: Uint8Array): Tile {
  if (b[0] !== 72 || b[1] !== 75 || b[2] !== 84 || b[3] !== 49) throw new Error('not a square of ground')
  const N = SIDE, H = N * 2, R = H + 2 * RIM, nl = b[4] | (b[5] << 8), nt = b[6] | (b[7] << 8), flags = b[8]; let at = 12
  const next = (n: number) => { const a = at; at += n; return a }
  const low = deep(b, next(N * N * 2), N), high = deep(b, next(N * N * 2), N), shut = bits(b, next((H * H) / 8), H), road = bits(b, next((R * R) / 8), R), lawn = bits(b, next((R * R) / 8), R), G = N / 2, glow = new Uint8Array(G * G * 4)
  for (let c = 0; c < 3; c++) { const p = next(G * G), one = back((i) => b[p + i], G, new Uint8Array(G * G), 255); for (let i = 0; i < G * G; i++) glow[i * 4 + c] = Math.round((one[i] * 255) / 63) }
  for (let z = 0, i = 0; z < G; z++) for (let x = 0; x < G; x++, i++) { const q = z * 2 * N + x * 2; glow[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(((low[q] + low[q + 1] + low[q + N] + low[q + N + 1]) / 400 - 5) * 4))) }
  const deck = flags & 1 ? deep(b, next(N * N * 2), N) : null, wood = flags & 2 ? soft(bits(b, next((R * R) / 8), R), R, 2) : null
  if (at + nl * 3 + nt * 4 !== b.length) throw new Error(`a square of ground of ${b.length} bytes, not ${at + nl * 3 + nt * 4}`)
  // metres to the kerb, on the road more than nothing
  const inside = away(road, R, 1), outside = away(road, R, 0); for (let i = 0; i < inside.length; i++) inside[i] -= outside[i]
  const k = soft(inside, R, 2.8), g = soft(lawn, R, 2), kerb = new Uint8Array(H * H * 2)
  for (let i = 0; i < H * H; i++) { kerb[i * 2] = Math.max(0, Math.min(255, Math.round(k[i] * 12 + 128))); const w = wood ? wood[i] : 0; kerb[i * 2 + 1] = Math.round(178 * Math.max(g[i], w) + 77 * w) }
  const lowPic = new Uint16Array(N * N), highPic = new Uint16Array(N * N), span = new Float32Array(128)
  for (let i = 0; i < 64; i++) { span[i * 2] = 1e9; span[i * 2 + 1] = -1e9 }
  for (let z = 0, i = 0; z < N; z++) for (let x = 0; x < N; x++, i++) { const y = low[i] / 100 - 5, s = ((z >> 5) * 8 + (x >> 5)) * 2; lowPic[i] = half(y); highPic[i] = half(Math.max(0, y + high[i] / 4) / HIGH); if (y < span[s]) span[s] = y; if (y > span[s + 1]) span[s + 1] = y }
  const lamps = b.slice(at, at + nl * 3), trees = b.slice(at + nl * 3)
  const up = deck && bridge(deck, N)
  return { low, high, shut, deck, kerb, glow, lowPic, highPic, deckPic: up ? up.pic : null, lamps, trees, span, over: up ? up.over : null }
}
export const handed = (t: Tile) => [t.low, t.high, t.shut, t.kerb, t.glow, t.lowPic, t.highPic, t.lamps, t.trees, t.span, ...(t.deck ? [t.deck, t.deckPic!, t.over!] : [])].map((a) => a.buffer as ArrayBuffer)
