/** A run to send to somebody: the whole of it is in the address, #drive=..., and nothing is kept anywhere. Two bytes for every half second: how far
 * along the road, and where across it. Whoever opens it races against the ghost of that run. It has to be small: the page
 * reads its own address before the race has come. Runs in node. */
export interface Dare { /** hundredths of a second */ time: number; laps: number; /** dots from the start, and metres left of the middle, every half second */ s: number[]; d: number[] }
const FAR = 3, WIDE = 12
export const isDare = (hash: string) => /^#?drive(=|%3d)/i.test(hash)
export function send(q: Dare) {
  const n = q.s.length, b = [1, q.laps, q.time & 255, (q.time >> 8) & 255]; let was = 0
  for (let i = 0; i < n; i++) { const step = Math.max(0, Math.min(255, Math.round((q.s[i] - was) * FAR))); was += step / FAR; b.push(step, Math.max(0, Math.min(255, Math.round(q.d[i] * WIDE) + 128))) }
  let sum = 7; for (const v of b) sum = (sum * 31 + v) & 255; b.push(sum)
  return `#drive=${btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
}
/** null for anything that is not such a run */
export function read(hash: string): Dare | null {
  if (!isDare(hash) || hash.length > 2200) return null
  try {
    const t = atob(hash.replace(/^#?drive(=|%3d)/i, '').replace(/-/g, '+').replace(/_/g, '/')), b = Array.from(t, (c) => c.charCodeAt(0)), sum = b.pop()
    if (b.length < 40 || b.length % 2 || b[0] !== 1 || (b[1] !== 1 && b[1] !== 2) || b.reduce((x, v) => (x * 31 + v) & 255, 7) !== sum) return null
    const time = b[2] + b[3] * 256, s: number[] = [], d: number[] = []; let at = 0; for (let i = 4; i < b.length; i += 2) { at += b[i] / FAR; s.push(at); d.push((b[i + 1] - 128) / WIDE) }
    return time > 2000 && Math.abs(s.length * 50 - time) < 400 ? { time, laps: b[1], s, d } : null
  } catch { return null }
}
/** the run this page was opened with */
export const dared = read(globalThis.location?.hash ?? '')
