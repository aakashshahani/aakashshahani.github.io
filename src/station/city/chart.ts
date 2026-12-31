import { breath, Spell } from '../breath'
import { GANGWAY, STAIRS } from './gate'

/** The small round map in the corner: the real streets from above, turned so that ahead is up. */

const K = 2, X0 = -420, Z0 = -400, W = 960, D = 640 // two dots to a metre
export interface Mark { x: number; z: number; id?: string }

/** The rest of the map, four metres to a dot, under the fine picture of the harbour front. */
export interface Land { x: number; z: number; w: number; d: number; step: number; coast(x: number, z: number): number; kerb(x: number, z: number): number; house(x: number, z: number): boolean; level(x: number, z: number): number }
const rgb = (r: number, q: number, b: number) => 0xff000000 | (b << 16) | (q << 8) | r
export class Chart {
  private far: { c: HTMLCanvasElement; at: Land } | null = null
  /** Two and a half million dots: a band at a time, those round him first, a few milliseconds of it between two pictures. */
  private async bands(rows: number, from: number, band: (j: number, to: number) => void) {
    const all = Array.from({ length: Math.ceil(rows / 8) }, (_, i) => i * 8).sort((a, b) => Math.abs(a + 4 - from) - Math.abs(b + 4 - from)), spell = new Spell()
    for (const j of all) { band(j, Math.min(rows, j + 8)); if (spell.over) { await breath(); spell.start() } }
  }
  async under(at: Land, z0: number) {
    const c = document.createElement('canvas'); c.width = at.w; c.height = at.d; const g = c.getContext('2d')!; this.far = { c, at }
    await this.bands(at.d, (z0 - at.z) / at.step, (j0, j1) => {
      const im = g.createImageData(at.w, j1 - j0), d = new Uint32Array(im.data.buffer)
      for (let j = j0, i = 0; j < j1; j++) for (let k = 0; k < at.w; k++, i++) { const x = at.x + (k + 0.5) * at.step, z = at.z + (j + 0.5) * at.step, y = Math.min(1, at.level(x, z) / 420); d[i] = at.coast(x, z) < 0 ? rgb(28, 62, 112) : at.kerb(x, z) > -0.5 ? rgb(178, 188, 206) : at.house(x, z) ? rgb(118, 127, 146) : rgb(84 - 26 * y, 92 + 14 * y, 108 - 42 * y) }
      g.putImageData(im, 0, j0)
    })
  }
  private base = document.createElement('canvas')
  constructor() { this.base.width = W * K; this.base.height = D * K }
  /** `solid` says where something stands, `tall` how high it is, `road` whether it is a road, `level` how high the ground lies */
  async front(solid: (x: number, z: number) => boolean, tall: (x: number, z: number) => number, road: (x: number, z: number) => boolean, level: (x: number, z: number) => number, z0: number) {
    const { width: w, height: h } = this.base, g = this.base.getContext('2d')!, SEA = rgb(28, 62, 112), LAND = rgb(84, 92, 108), ROAD = rgb(178, 188, 206), WALL = rgb(38, 43, 54), HOUSE = rgb(118, 127, 146)
    const house = new Uint8Array(w * h), known = new Uint8Array(h), first = Math.max(0, Math.ceil((-99 - Z0) * K)) // north of that the picture of the whole map shows
    const row = (j: number) => { if (j < 0 || j >= h || known[j]) return; known[j] = 1; const z = Z0 + (j + 0.5) / K; for (let i = 0; i < w; i++) { const x = X0 + (i + 0.5) / K; if (solid(x, z) && tall(x, z) > 9) house[j * w + i] = 1 } }
    await this.bands(h - first, (z0 - Z0) * K - first, (a, b) => {
      const im = g.createImageData(w, b - a), d = new Uint32Array(im.data.buffer); for (let j = a - 2; j < b + 2; j++) row(j + first)
      for (let j = a, o = 0; j < b; j++) for (let i = 0; i < w; i++, o++) {
        const x = X0 + (i + 0.5) / K, z = Z0 + (j + first + 0.5) / K, q = (j + first) * w + i
        if (house[q]) { const edge = !house[q - 2] || !house[q + 2] || !house[q - 2 * w] || !house[q + 2 * w]; d[o] = edge ? WALL : HOUSE } else d[o] = level(x, z) < 1.7 ? SEA : road(x, z) ? ROAD : LAND
      }
      g.putImageData(im, 0, a + first)
    })
  }
  /** `size` dots across, the place in the middle, and which way he looks. Marks too far off wait at the rim. */
  draw(g: CanvasRenderingContext2D, size: number, x: number, z: number, dx: number, dz: number, marks: Mark[], here: string, wide: number, cab: Mark | null, route: [number, number][] = []) {
    const R = size / 2, k = R / wide, a = Math.atan2(-dx, -dz) // ahead goes up
    const s = Math.sin(a), c = Math.cos(a), to = (m: Mark) => { const u = (m.x - x) * k, v = (m.z - z) * k; return [u * c - v * s, u * s + v * c] as const }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, size, size)
    g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.clip()
    g.fillStyle = 'rgb(28 62 112)'; g.fillRect(0, 0, size, size)
    g.translate(R, R); g.rotate(a); g.imageSmoothingQuality = 'high'; if (this.far) { const { c: f, at } = this.far; g.drawImage(f, (at.x - x) * k, (at.z - z) * k, at.w * at.step * k, at.d * at.step * k) }
    g.scale(k / K, k / K); g.drawImage(this.base, (X0 - x) * K, (Z0 - z) * K); g.restore()
    const u = size / 168, dot = (m: Mark, r: number, fill: string, square = false) => {
      let [p, q] = to(m); const l = Math.hypot(p, q), most = R - 9 * u, off = l > most; if (off) { p *= most / l; q *= most / l }
      const w = off ? r * 0.72 : r; g.beginPath(); if (square) g.rect(R + p - w, R + q - w, w * 2, w * 2); else g.arc(R + p, R + q, w, 0, 7)
      g.fillStyle = fill; g.fill(); g.lineWidth = 2 * u; g.strokeStyle = '#10141d'; g.stroke()
    }
    if (route.length > 1) { // the way to the fare, or with it
      g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.clip(); g.beginPath(); route.forEach(([p, q], i) => { const [a, b] = to({ x: p, z: q }); if (i) g.lineTo(R + a, R + b); else g.moveTo(R + a, R + b) })
      g.lineJoin = g.lineCap = 'round'; g.lineWidth = 8 * u; g.strokeStyle = '#10141d'; g.stroke(); g.lineWidth = 5 * u; g.strokeStyle = '#ffc15a'; g.stroke(); g.restore(); const [x1, z1] = route[route.length - 1]; dot({ x: x1, z: z1 }, 8 * u, '#ff4b33')
    }
    dot(STAIRS, 5 * u, '#fff', true); dot(GANGWAY, 5 * u, '#fff', true)
    if (cab) dot(cab, 5 * u, '#ff4b33', true)
    for (const m of marks) if (m.id !== here) dot(m, 6 * u, '#ffc15a')
    for (const m of marks) if (m.id === here) dot(m, 9 * u, '#ffc15a')
    // he himself
    g.beginPath(); g.moveTo(R, R - 10 * u); g.lineTo(R + 7 * u, R + 7 * u); g.lineTo(R, R + 3.5 * u); g.lineTo(R - 7 * u, R + 7 * u); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2 * u; g.strokeStyle = '#10141d'; g.stroke()
  }
}
