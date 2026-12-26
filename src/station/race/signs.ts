import * as THREE from 'three'
import { profile, projects } from '../../data/content'

/** What is written beside and over the road: every project's name and its one line, and a picture of each. Drawn once on two sheets. */
export type Rect = [number, number, number, number]
const S = 2048, FONT = 'StationSans, "Segoe UI", sans-serif'
export const NEON = ['#ff2f62', '#2fd0ff', '#ffb02e', '#a45cff', '#3dffa8', '#ff6a3d']
export interface Sheets { words: THREE.Texture; pictures: THREE.Texture; /** a road sign for each project */ road: Rect[]; /** its name in lights, from top to bottom */ tube: Rect[]; top: Rect; /** with whose picture */ shots: { id: string; at: Rect }[] }

const sheet = () => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); return [c, g] as const }
const uv = (x: number, y: number, w: number, h: number): Rect => [x / S, 1 - (y + h) / S, (x + w) / S, 1 - y / S]
const picture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
const fit = (g: CanvasRenderingContext2D, s: string, weight: number, size: number, wide: number) => { do g.font = `${weight} ${size}px ${FONT}`; while (g.measureText(s).width > wide && (size -= 2) > 12); return size }
function lines(g: CanvasRenderingContext2D, s: string, wide: number) {
  const out: string[] = []; let l = ''; for (const w of s.split(' ')) { const n = l ? `${l} ${w}` : w; if (l && g.measureText(n).width > wide) { out.push(l); l = w } else l = n } out.push(l); return out
}

export async function sheets(): Promise<Sheets> {
  await Promise.all([`700 40px ${FONT}`, `500 40px ${FONT}`].map((f) => document.fonts.load(f, 'Ag').catch(() => {})))
  const [c, g] = sheet(), road: Rect[] = [], tube: Rect[] = []
  g.textBaseline = 'middle'
  // the signs over the road, in the white and blue road signs have
  const list = projects.slice(0, 10)
  list.forEach((p, i) => {
    const w = 1024, h = 224, x = (i % 2) * w, y = Math.floor(i / 2) * h, r = 26
    g.fillStyle = '#0a3f96'; g.beginPath(); g.roundRect(x + 6, y + 6, w - 12, h - 12, r); g.fill()
    g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.roundRect(x + 16, y + 16, w - 32, h - 32, r - 8); g.stroke()
    g.fillStyle = '#fff'; g.textAlign = 'left'; fit(g, p.name, 700, 96, w - 90); g.fillText(p.name, x + 46, y + 76)
    g.font = `500 34px ${FONT}`; g.fillStyle = '#dbe8ff'; lines(g, p.tagline, w - 92).slice(0, 2).forEach((l, k) => g.fillText(l, x + 48, y + 142 + k * 38))
    road.push(uv(x, y, w, h))
  })
  const ty = 224 * 5
  g.fillStyle = '#08090d'; g.fillRect(0, ty, S, 150); g.fillStyle = '#ffd9a0'; g.textAlign = 'center'; fit(g, profile.name, 700, 118, 1800); g.fillText(profile.name, S / 2, ty + 80); const top = uv(0, ty, S, 150)
  // names in glass tubes, one letter under the other
  const ny = ty + 160, nh = S - ny, nw = Math.floor(S / projects.length)
  projects.forEach((p, i) => {
    const x = i * nw, col = NEON[i % NEON.length], name = p.name, step = Math.min(92, (nh - 60) / name.length), size = Math.min(88, step * 1.02)
    g.fillStyle = '#07070b'; g.fillRect(x, ny, nw, nh); g.strokeStyle = col; g.lineWidth = 7; g.shadowColor = col; g.shadowBlur = 16; g.beginPath(); g.roundRect(x + 13, ny + 13, nw - 26, nh - 26, 24); g.stroke()
    g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; const from = ny + nh / 2 - ((name.length - 1) * step) / 2
    ;[...name].forEach((l, k) => { g.shadowBlur = 20; g.lineWidth = 6; g.strokeStyle = col; g.strokeText(l, x + nw / 2, from + k * step); g.shadowBlur = 0; g.fillStyle = '#fff6ee'; g.fillText(l, x + nw / 2, from + k * step) })
    g.shadowBlur = 0; tube.push(uv(x, ny, nw, nh))
  })
  const [d, q] = sheet(), shots: Sheets['shots'] = []
  await Promise.all(projects.map(async (p) => {
    const im = new Image(); im.src = `/station/live/${p.id}.webp`; try { await im.decode() } catch { return } // it has no picture yet
    const n = shots.length, w = 682, h = 512, x = (n % 3) * w, y = Math.floor(n / 3) * h; shots.push({ id: p.id, at: uv(x + 2, y + 2, w - 4, h - 4) })
    const k = Math.max(w / im.width, 400 / im.height); q.save(); q.beginPath(); q.rect(x, y, w, 400); q.clip(); q.drawImage(im, x + (w - im.width * k) / 2, y, im.width * k, im.height * k); q.restore()
    q.fillStyle = '#0b0c12'; q.fillRect(x, y + 400, w, 112); q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.textAlign = 'left'; fit(q, p.name, 700, 58, w - 40); q.fillText(p.name, x + 22, y + 432)
    q.fillStyle = '#c9d2e2'; const size = fit(q, p.tagline, 500, 25, w - 44); q.font = `500 ${size}px ${FONT}`; q.fillText(p.tagline, x + 23, y + 485)
  }))
  return { words: picture(c), pictures: picture(d), road, tube, top, shots }
}
