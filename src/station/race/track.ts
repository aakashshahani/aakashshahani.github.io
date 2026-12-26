/** The circuit, in numbers only: a raised road through the real middle of the city, in the city's own metres (x east, z south).
 * It leaves the harbour, bends round the piers, doubles back behind the tall towers, comes down between them and goes
 * through a tunnel to the water again. Runs in node as well as in the page. */

/** corners the road is pulled towards: x, z, height of the road, half its width */
const PULL: [number, number, number, number][] = [
  [-600, 1231, 9.5, 9], [-655, 1206, 10, 8.5], [-725, 1179, 10.5, 8.2], [-800, 1148, 11, 8.2], [-866, 1114, 11.5, 8.8],
  [-925, 1086, 12, 9.8], [-966, 1106, 12.2, 10.4], [-972, 1166, 12.4, 10.4], [-1000, 1216, 12.8, 10.6], [-1054, 1210, 13.2, 10.6], [-1068, 1152, 13.6, 9.8], [-1056, 1076, 14, 9], [-1054, 1000, 14.4, 8.8], [-1086, 926, 15, 8.6],
  [-1170, 884, 15.6, 8.2], [-1280, 858, 16.6, 8], [-1390, 842, 17.6, 8], [-1482, 828, 18.4, 8.6],
  [-1548, 840, 19, 10], [-1580, 890, 19.4, 10.5], [-1573, 955, 19.8, 10.2], [-1546, 1005, 20.4, 9.2],
  [-1531, 1058, 21.4, 8.2], [-1500, 1118, 22.6, 8], [-1450, 1177, 23.6, 8], [-1398, 1243, 23.4, 8], [-1335, 1300, 22, 8], [-1250, 1343, 19.4, 8],
  [-1150, 1383, 16.4, 8], [-1058, 1415, 13.6, 7.8], [-955, 1440, 11.4, 8.2], [-880, 1456, 9.6, 8.4], [-810, 1441, 8, 8.4],
  [-745, 1407, 7, 8.4], [-690, 1364, 6.8, 8.8], [-640, 1330, 7.2, 9.8], [-588, 1318, 7.8, 10.8], [-546, 1290, 8.4, 10.8], [-552, 1246, 9, 10],
]

/** a dot every metre or so along the middle */
export const STEP = 1
const smooth4 = (t: number) => { const u = 1 - t; return [u * u * u / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6] }

function lay() {
  const n = PULL.length, raw: number[][] = [], per = 60
  for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) {
    const w = smooth4(k / per), p = [0, 0, 0, 0]
    for (let j = 0; j < 4; j++) for (let c = 0; c < 4; c++) p[c] += w[j] * PULL[(i + j) % n][c]
    raw.push(p)
  }
  const far = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; far.push(far[i] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const long = far[raw.length], N = Math.round(long / STEP), x = new Float64Array(N), z = new Float64Array(N), y = new Float64Array(N), w = new Float64Array(N)
  for (let i = 0, k = 0; i < N; i++) {
    const at = (i / N) * long; while (far[k + 1] < at) k++
    const t = (at - far[k]) / (far[k + 1] - far[k]), a = raw[k], b = raw[(k + 1) % raw.length]
    x[i] = a[0] + (b[0] - a[0]) * t; z[i] = a[1] + (b[1] - a[1]) * t; y[i] = a[2] + (b[2] - a[2]) * t; w[i] = a[3] + (b[3] - a[3]) * t
  }
  return { long, N, x, z, y, w }
}
const L = lay()
export const N = L.N, LONG = L.long, X = L.x, Z = L.z, Y = L.y, W = L.w
/** a lap starts here: some way along the straight by the water */
const GAP = LONG / N
export const wrap = (i: number) => ((i % N) + N) % N
/** which way the road goes at each dot: 0 along +x, turning towards -z, as the city's own cars have it */
export const A = new Float64Array(N)
/** how much it bends, one over the radius; left is more than 0 */
export const K = new Float64Array(N)
const turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))
for (let i = 0; i < N; i++) { const p = wrap(i - 1), q = wrap(i + 1); A[i] = Math.atan2(-(Z[q] - Z[p]), X[q] - X[p]) }
{ const k = new Float64Array(N); for (let i = 0; i < N; i++) k[i] = turn(A[wrap(i + 1)] - A[wrap(i - 1)]) / (2 * GAP); for (let i = 0; i < N; i++) { let s = 0; for (let j = -4; j <= 4; j++) s += k[wrap(i + j)]; K[i] = s / 9 } }
/** how steep: metres up per metre */
export const UP = new Float64Array(N)
for (let i = 0; i < N; i++) UP[i] = (Y[wrap(i + 3)] - Y[wrap(i - 3)]) / (6 * GAP)

/** the dot nearest to a place on the plan */
export function dotAt(x: number, z: number, near = -1, reach = 40) {
  let best = 0, d = 1e18
  if (near < 0) { for (let i = 0; i < N; i++) { const e = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (e < d) { d = e; best = i } } return best }
  for (let j = -reach; j <= reach; j++) { const i = wrap(near + j), e = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (e < d) { d = e; best = i } }
  return best
}
export interface Spot { i: number; s: number; d: number; a: number; k: number; w: number; y: number; up: number }
/** Where on the road a place is: how far along (in dots, with a fraction) and how far to the left of the middle. */
export function find(x: number, z: number, near: number, out: Spot): Spot {
  const i = dotAt(x, z, near), c = Math.cos(A[i]), s = -Math.sin(A[i]), u = x - X[i], v = z - Z[i], f = (u * c + v * s) / GAP
  const j = f >= 0 ? i : wrap(i - 1), t = f >= 0 ? Math.min(1, f) : Math.max(0, 1 + f), q = wrap(j + 1)
  out.i = i; out.s = i + Math.max(-1, Math.min(1, f)); out.a = A[j] + turn(A[q] - A[j]) * t
  const l = (p: Float64Array) => p[j] + (p[q] - p[j]) * t
  out.k = l(K); out.w = l(W); out.y = l(Y); out.up = l(UP)
  const mx = l(X), mz = l(Z); out.d = -(x - mx) * Math.sin(out.a) - (z - mz) * Math.cos(out.a)
  return out
}
export const spot = (): Spot => ({ i: 0, s: 0, d: 0, a: 0, k: 0, w: 8, y: 0, up: 0 })
/** a place on the road, `d` to the left of its middle */
export function put(s: number, d: number) {
  const j = wrap(Math.floor(s)), t = s - Math.floor(s), q = wrap(j + 1), a = A[j] + turn(A[q] - A[j]) * t
  return { x: X[j] + (X[q] - X[j]) * t - Math.sin(a) * d, z: Z[j] + (Z[q] - Z[j]) * t - Math.cos(a) * d, y: Y[j] + (Y[q] - Y[j]) * t, a }
}

const by = (x: number, z: number) => dotAt(x, z)
/** where the laps are counted */
export const LINE = by(-690, 1192)
/** the tunnel, from dot to dot */
export const TUNNEL: [number, number] = [by(-862, 1455), by(-700, 1376)]
export const inTunnel = (i: number, more = 0) => i >= TUNNEL[0] - more && i <= TUNNEL[1] + more
/** two ramps on the long straights, each over one lane: where it starts, how long and how high it is, where its middle lies and half its width */
export const RAMPS = [[914, 4.5], [1958, -4.5]].map(([m, d]) => ({ s: wrap(LINE + Math.round(m / GAP)), long: 15, high: 1.3, d, wide: 2.2 }))
/** how high a ramp is at this place on the road: nothing beside it, and nothing past its end */
export function rise(s: number, d: number) {
  for (const r of RAMPS) { let u = s - r.s; if (u < -N / 2) u += N; else if (u > N / 2) u -= N; u *= GAP / r.long; if (u > 0 && u < 1 && Math.abs(d - r.d) < r.wide) return r.high * u ** 1.4 }
  return 0
}
/** how far along the lap, 0 to N, counted from the line */
export const lapAt = (s: number) => (((s - LINE) % N) + N) % N
