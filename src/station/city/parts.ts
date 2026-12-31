/** Things that stand and hang in the streets, put together out of boxes, sheets and tubes into one heap of triangles, so that a whole
 * street of them is a single call. Everything is said in metres from a point on the wall: to the right along it, up, and out from it. */

/** what a surface is made of, for the shader in streets.ts */
export const STUFF = { plain: 0, sheet: 1, metal: 2, cooler: 3, canvas: 4, bamboo: 5, lamp: 6, man: 7, pane: 8, more: 9, floor: 10, cover: 11, net: 12, glass: 13, bars: 14, pool: 15 } as const
/** from this one on one sees through it, so it is painted last */
const CLEAR = STUFF.floor
export type Stuff = keyof typeof STUFF
export type V3 = [number, number, number]
/** red, green, blue as the eye sees them (0 to 1), and how much of it is lit from inside after dark */
export type Hue = [number, number, number, number?]
/** x, y, width and height on the sheet, in dots */
export type Place = readonly [number, number, number, number]
export const SHEET = { w: 4096, h: 4096 } as const
/** bytes to a corner: place, way it faces and stuff, spot on the sheet, colour */
export const CORNER = 24

export class Parts {
  private buf = new ArrayBuffer(CORNER * 4096)
  private f = new Float32Array(this.buf)
  private b = new Int8Array(this.buf)
  private u = new Uint8Array(this.buf)
  private s = new Uint16Array(this.buf)
  index: number[] = []
  count = 0
  private o: V3 = [0, 0, 0]
  /** where what one sees through goes */
  readonly clear: Parts | null
  constructor(clear: Parts | null = null) { this.clear = clear }
  private c = 1
  private n = 0
  /** Where the next things are told from; `turn` is which way is out, 0 for +z. */
  at(x: number, y: number, z: number, turn: number) { this.o = [x, y, z]; this.c = Math.cos(turn); this.n = Math.sin(turn); return this }
  /** a point told that way, on the map */
  to([r, up, out]: V3): V3 { return [this.o[0] + r * this.c + out * this.n, this.o[1] + up, this.o[2] - r * this.n + out * this.c] }
  private corner(p: V3, n: V3, u: number, v: number, h: Hue, stuff: number) {
    if ((this.count + 1) * CORNER > this.buf.byteLength) { const was = this.u; this.buf = new ArrayBuffer(this.buf.byteLength * 2); this.f = new Float32Array(this.buf); this.b = new Int8Array(this.buf); this.u = new Uint8Array(this.buf); this.s = new Uint16Array(this.buf); this.u.set(was) }
    const [x, y, z] = this.to(p), i = this.count * CORNER, w = i / 4, nx = n[0] * this.c + n[2] * this.n, nz = -n[0] * this.n + n[2] * this.c
    this.f[w] = x; this.f[w + 1] = y; this.f[w + 2] = z; this.b[i + 12] = Math.round(nx * 127); this.b[i + 13] = Math.round(n[1] * 127); this.b[i + 14] = Math.round(nz * 127); this.b[i + 15] = stuff
    this.s[i / 2 + 8] = Math.round(Math.min(1, Math.max(0, u)) * 65535); this.s[i / 2 + 9] = Math.round(Math.min(1, Math.max(0, v)) * 65535)
    for (let k = 0; k < 4; k++) this.u[i + 20 + k] = Math.round(Math.min(1, Math.max(0, h[k] ?? 0)) * 255)
    return this.count++
  }
  /** Four corners, seen from the side where they run against the clock, from the lower left. `uv` is left, top, right, bottom of the picture, 0 to 1. */
  quad(p: [V3, V3, V3, V3], hue: Hue, stuff: Stuff = 'plain', uv: [number, number, number, number] = [0, 0, 1, 1]): this {
    if (this.clear && STUFF[stuff] >= CLEAR) { const q = this.clear; q.o = this.o; q.c = this.c; q.n = this.n; q.quad(p, hue, stuff, uv); return this }
    const a = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], b = [p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]], n: V3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1
    n[0] /= l; n[1] /= l; n[2] /= l; const k = STUFF[stuff], i = this.corner(p[0], n, uv[0], uv[3], hue, k); this.corner(p[1], n, uv[2], uv[3], hue, k); this.corner(p[2], n, uv[2], uv[1], hue, k); this.corner(p[3], n, uv[0], uv[1], hue, k); this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
    return this
  }
  /** a sheet with a piece of the picture on it */
  print(p: [V3, V3, V3, V3], [x, y, w, h]: Place, lit = 1, tint = 1, stuff: Stuff = 'sheet') { return this.quad(p, [tint, tint, tint, lit], stuff, [(x + 0.5) / SHEET.w, (y + 0.5) / SHEET.h, (x + w - 0.5) / SHEET.w, (y + h - 0.5) / SHEET.h]) }
  /** From one corner to the other. `sides`: which are drawn, of front, back, left, right, top, bottom; the ones against a wall need not be. */
  box([x0, y0, z0]: V3, [x1, y1, z1]: V3, hue: Hue, stuff: Stuff = 'plain', sides = 'flrtb') {
    const q = (...p: [V3, V3, V3, V3]) => this.quad(p, hue, stuff)
    if (sides.includes('f')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1])
    if (sides.includes('k')) q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0])
    if (sides.includes('l')) q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
    if (sides.includes('r')) q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1])
    if (sides.includes('t')) q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0])
    if (sides.includes('b')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1])
    return this
  }
  /** a pole or a pipe from a to b */
  tube(a: V3, b: V3, r: number, hue: Hue, stuff: Stuff = 'metal', sides = 6) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, e = d.map((q) => q / l), s = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = [e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]], m = Math.hypot(...u); for (let i = 0; i < 3; i++) u[i] /= m
    const v = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], first = this.count
    for (let i = 0; i <= sides; i++) { const t = (i / sides) * Math.PI * 2, c = Math.cos(t), n = Math.sin(t), w: V3 = [u[0] * c + v[0] * n, u[1] * c + v[1] * n, u[2] * c + v[2] * n]; for (const [p, y] of [[a, 0], [b, 1]] as const) this.corner([p[0] + w[0] * r, p[1] + w[1] * r, p[2] + w[2] * r], w, i / sides, y, hue, STUFF[stuff]) }
    for (let i = 0; i < sides; i++) { const k = first + i * 2; this.index.push(k, k + 2, k + 3, k, k + 3, k + 1) }
    return this
  }
  get bytes() { return this.buf.slice(0, this.count * CORNER) }
}

/** The same number from 0 to 1 as `bit( ivec2( i, j ) )` makes in the shaders (NOISE in light.ts), so that both sides agree about each shop. */
export function bit(i: number, j: number) {
  const a = Math.imul(i + 4096, 1597334677), b = Math.imul(j + 4096, 3812015801 | 0); return (Math.imul(a ^ b, 1597334677) >>> 8) / 16777215
}
