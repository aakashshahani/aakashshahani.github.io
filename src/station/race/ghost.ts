import { send, type Dare } from './dare.ts'
import { A, find, LINE, N, put, spot, W, wrap } from './track.ts'

/** The visitor's best run, kept in their own browser and nowhere else: where the car was, ten times a second. */
const KEY = (laps: number) => `hk-night-race-4-${laps}`, X0 = -2000, Z0 = 700, FINE = 22
export interface Ghost { /** seconds */ time: number; /** x, z and the way it points, for every tenth of a second */ at: Float32Array }

export function pack(at: ArrayLike<number>) {
  const n = Math.floor(at.length / 3), b = new Int16Array(n * 3)
  for (let i = 0; i < n; i++) { b[i * 3] = Math.round((at[i * 3] - X0) * FINE) - 32000; b[i * 3 + 1] = Math.round((at[i * 3 + 1] - Z0) * FINE); b[i * 3 + 2] = Math.round(at[i * 3 + 2] * 10000) }
  const u = new Uint8Array(b.buffer); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s)
}
export function unpack(s: string) {
  const t = atob(s), u = new Uint8Array(t.length - (t.length % 6)); for (let i = 0; i < u.length; i++) u[i] = t.charCodeAt(i)
  const b = new Int16Array(u.buffer), at = new Float32Array(b.length)
  for (let i = 0; i < b.length; i += 3) { at[i] = (b[i] + 32000) / FINE + X0; at[i + 1] = b[i + 1] / FINE + Z0; at[i + 2] = b[i + 2] / 10000 }
  return at
}
interface Shelf { getItem(k: string): string | null; setItem(k: string, v: string): void }
const shelf = (): Shelf | null => { try { return globalThis.localStorage ?? null } catch { return null } }
export function best(laps = 1, from = shelf()): Ghost | null {
  try { const q = JSON.parse(from?.getItem(KEY(laps)) ?? 'null') as { t: number; p: string } | null; if (!q || !(q.t > 20 && q.t < 900)) return null; const at = unpack(q.p); return at.length > 60 ? { time: q.t, at } : null } catch { return null }
}
/** Kept if it is faster than the one there. Says whether it was. */
export function keep(time: number, at: ArrayLike<number>, laps = 1, to = shelf()) {
  const was = best(laps, to); if (was && was.time <= time) return false
  try { to?.setItem(KEY(laps), JSON.stringify({ t: Math.round(time * 1000) / 1000, p: pack(at) })) } catch { /* no room, or not allowed: then it is not kept */ }
  return true
}
const turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))
/** Where it was after so many seconds; null once it is home. */
export function shade(g: Ghost, t: number, o: { x: number; z: number; a: number }) {
  const f = Math.max(0, t) * 10, i = Math.floor(f), n = g.at.length / 3; if (i >= n - 1) return null
  const k = f - i, p = g.at, a = i * 3; o.x = p[a] + (p[a + 3] - p[a]) * k; o.z = p[a + 1] + (p[a + 4] - p[a + 1]) * k; o.a = p[a + 2] + turn(p[a + 5] - p[a + 2]) * k
  return o
}

/** where the count along the road begins for a run that is sent: a little behind the last place on the grid */
const FROM = LINE - 60
/** A run as an address: every fifth place of its path, as how far along and how far across. */
export function letter(time: number, laps: number, path: ArrayLike<number>) {
  const s: number[] = [], d: number[] = [], o = spot(); let was = 0
  for (let i = 0; i + 2 < path.length; i += 15) { find(path[i], path[i + 1], -1, o); let at = (((o.s - FROM) % N) + N) % N; while (at < was - N / 2) at += N; was = Math.max(at, was); s.push(was); d.push(o.d) }
  return send({ time: Math.round(time * 100), laps, s, d })
}
/** The other way round: a ghost out of what came in the address, its places joined by soft lines. */
export function revive(q: Dare): Ghost {
  const n = q.s.length, at = new Float32Array(((n - 1) * 5 + 1) * 3), soft = (v: number[], i: number, k: number) => { const a = v[Math.max(0, i - 1)], b = v[i], c = v[Math.min(n - 1, i + 1)], e = v[Math.min(n - 1, i + 2)]; return b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - e + k * (3 * (b - c) + e - a))) }
  for (let j = 0; j < at.length / 3; j++) { const i = Math.min(n - 1, Math.floor(j / 5)), k = j / 5 - i, s = wrap(Math.floor(FROM + soft(q.s, i, k))) + (((soft(q.s, i, k) % 1) + 1) % 1), w = W[wrap(Math.round(s))] - 0.9, p = put(s, Math.max(-w, Math.min(w, soft(q.d, i, k)))); at.set([p.x, p.z, A[wrap(Math.round(s))]], j * 3) }
  for (let j = 0; j + 6 < at.length; j += 3) if (Math.hypot(at[j + 3] - at[j], at[j + 4] - at[j + 1]) > 0.8) at[j + 2] = Math.atan2(at[j + 1] - at[j + 4], at[j + 3] - at[j]) // the nose points where it goes
  return { time: q.time / 100, at }
}
