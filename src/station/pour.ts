import * as THREE from 'three'
import { breath, pace } from './breath.ts'

/** Everything large goes to the graphics card a little at a time: one line for all of it, and out of that no more than so many bytes and so
 * many milliseconds between two pictures. Handed over at once, a wall's picture of three megabytes holds up the page for a tenth of a second. */

export const MOST = 1e6, MS = 2.5
type Job = { bytes: number; run: () => void }

export class Line {
  private jobs: Job[] = []
  private busy = false
  private wait: () => Promise<void>
  /** the longest one go took, in milliseconds, and the most bytes in one go */
  took = { ms: 0, bytes: 0 }
  constructor(wait: () => Promise<void>) { this.wait = wait }
  /** `first`: before all others, but after those that also want to be. */
  add(bytes: number, run: () => void, first = false) {
    return new Promise<void>((ok, no) => {
      const job = { bytes, run: () => { try { run(); ok() } catch (err) { no(err) } } }
      if (first) this.jobs.splice(this.ahead++, 0, job); else this.jobs.push(job)
      if (!this.busy) { this.busy = true; void this.work() }
    })
  }
  private ahead = 0
  private async work() {
    while (this.jobs.length) {
      await this.wait(); const from = performance.now(), much = pace.haste ? 8 : 1; let sum = 0
      do { const j = this.jobs.shift()!; if (this.ahead) this.ahead--; sum += j.bytes; j.run() } while (this.jobs.length && sum + this.jobs[0].bytes <= MOST * much && performance.now() - from < MS * much)
      if (much === 1) { this.took.ms = Math.max(this.took.ms, performance.now() - from); this.took.bytes = Math.max(this.took.bytes, sum) }
    }
    this.busy = false
  }
}
export const line = new Line(breath)

/** what WebGL calls these packed pictures when their colours are sRGB; all are in blocks of four by four dots */
const SRGB: Record<number, number> = { 33776: 35916, 33777: 35917, 33778: 35918, 33779: 35919, 36492: 36493, 37492: 37493, 37496: 37497, 37808: 37840, 36196: 37493 }
interface Level { data: Uint8Array; width: number; height: number }
/** The strips of a packed picture, the small levels first: which level, from which row of dots, and what is in it. */
export function strips(levels: Level[], most = MOST / 2) {
  const out: { level: number; y: number; w: number; h: number; data: Uint8Array }[] = []
  for (let level = levels.length - 1; level >= 0; level--) {
    const { data, width: w, height } = levels[level], rows = Math.ceil(height / 4), row = data.byteLength / rows, n = Math.max(1, Math.floor(most / row))
    for (let r = 0; r < rows; r += n) out.push({ level, y: r * 4, w, h: Math.min(n * 4, height - r * 4), data: data.subarray(r * row, Math.min(rows, r + n) * row) })
  }
  return out
}
/** Hand a packed picture over in strips; it is whole when this is done. One in a form not known here goes as three.js sends it, all at once. */
export async function pour<T extends THREE.Texture>(r: THREE.WebGLRenderer, t: T): Promise<T> {
  const levels = (t.mipmaps ?? []) as unknown as Level[], form = t.colorSpace === THREE.SRGBColorSpace ? SRGB[t.format] : t.format === 36196 ? 37492 : SRGB[t.format] && t.format, gl = r.getContext() as WebGL2RenderingContext
  if (!(t as { isCompressedTexture?: boolean }).isCompressedTexture || !form || !levels.length || !levels.every((l) => l.data)) return t
  const cut = strips(levels.map((l) => ({ ...l }))); t.source.dataReady = false // three makes the room for it and puts nothing there
  await line.add(0, () => r.initTexture(t)); const id = (r.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture
  await Promise.all(cut.map((s) => line.add(s.data.byteLength, () => { r.state.bindTexture(gl.TEXTURE_2D, id); gl.compressedTexSubImage2D(gl.TEXTURE_2D, s.level, 0, s.y, s.w, s.h, form, s.data) })))
  return t
}
