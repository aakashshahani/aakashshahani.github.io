import { load } from './net'
import * as THREE from 'three'
import { bound, LINES, STATIONS, type Station } from './data'
import { projects } from '../data/content'
import { MAP_H, MAP_W, mapSvg } from './map'

/** Every sign in the station is drawn here onto a canvas, so all text stays sharp and editable. */

const SONG = '"StationSong", serif'
const SANS = '"StationSans", sans-serif'
const NAVY = '#141c29'
const INK = '#1d2023'
const EXIT = '#0b8a4b'

export async function loadFonts() {
  const face = (n: string, f: string, w: string) => new FontFace(n, `url(/station/fonts/${f}.woff2)`, { weight: w }).load().then((x) => document.fonts.add(x))
  await Promise.all([face('StationSong', 'song', '700'), face('StationSans', 'sans', '400 700')])
}

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void

export function sign(w: number, h: number, draw: Draw) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  const c = el.getContext('2d')!
  draw(c, w, h)
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.userData = { redraw: (d: Draw) => { d(c, w, h); t.needsUpdate = true } }
  return t
}

function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, font: string, color: string, weight = 600, align: CanvasTextAlign = 'left') {
  c.font = `${weight} ${size}px ${font}`
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'alphabetic'
  c.fillText(s, x, y)
  return c.measureText(s).width
}

function arrow(c: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number, color: string) {
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  c.strokeStyle = color
  c.lineWidth = r * 0.26
  c.lineCap = 'butt'
  c.lineJoin = 'miter'
  c.beginPath()
  c.moveTo(-r, 0)
  c.lineTo(r * 0.82, 0)
  c.moveTo(r * 0.1, -r * 0.76)
  c.lineTo(r * 0.88, 0)
  c.lineTo(r * 0.1, r * 0.76)
  c.stroke()
  c.restore()
}

function exitBox(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.fillStyle = EXIT
  c.fillRect(x, y, s, s)
  text(c, '出', x + s / 2, y + s * 0.62, s * 0.58, SONG, '#fff', 700, 'center')
  text(c, 'EXIT', x + s / 2, y + s * 0.9, s * 0.24, SANS, '#fff', 700, 'center')
}

export const platformNo = (s: Station) => (s.toward.en === 'Central' || s.toward.en === 'Chai Wan' ? 2 : 1)

/** The glowing band above the platform doors: 6 m by 0.63 m. */
export function band(s: Station) {
  return sign(4096, 430, (c, w, h) => {
    const l = LINES[s.line]
    c.fillStyle = '#fdfdfb'
    c.fillRect(0, 0, w, h)
    c.fillStyle = l.color
    c.fillRect(0, h - 40, w, 26)
    const at = STATIONS.indexOf(s)
    const stops = [at > 0 ? STATIONS[at - 1].project : '', s.project || s.en, bound(s)].filter(Boolean)
    const a = text(c, '下一站', 90, 142, 82, SONG, INK, 700)
    const b = text(c, 'Next stop', 90 + a + 34, 138, 70, SANS, INK, 500)
    const x = 90 + Math.max(a + 34 + b, text(c, bound(s), 90, 296, 146, SANS, INK, 700)) + 130
    c.fillStyle = l.color
    c.beginPath()
    c.arc(x, 195, 92, 0, 7)
    c.fill()
    text(c, String(platformNo(s)), x, 247, 146, SANS, '#fff', 600, 'center')
    // right: the line
    const x0 = Math.max(2260, x + 260), x1 = w - 190, y = 236
    c.strokeStyle = l.color
    c.lineWidth = 20
    c.beginPath()
    c.moveTo(x0, y)
    c.lineTo(x1, y)
    c.stroke()
    stops.forEach((q, i) => {
      const px = x0 + ((x1 - x0) * i) / (stops.length - 1)
      const me = q === (s.project || s.en)
      if (me) {
        c.font = `700 74px ${SANS}`
        const bw = c.measureText(q).width + 60
        c.fillStyle = NAVY
        c.fillRect(px - bw / 2, y - 166, bw, 112)
      }
      c.fillStyle = me ? NAVY : '#fff'
      c.strokeStyle = me ? NAVY : l.color
      c.lineWidth = 12
      c.beginPath()
      c.arc(px, y, 21, 0, 7)
      c.fill()
      c.stroke()
      text(c, q, px, y - 84, 74, SANS, me ? '#fff' : INK, me ? 700 : 600, 'center')
    })
  })
}

/** The route strip over the screen in the train: every stop that has a project. 2.56 m by 0.11 m. */
export function strip(s: Station) {
  return sign(2560, 110, (c, w, h) => {
    c.fillStyle = '#fdfdfb'
    c.fillRect(0, 0, w, h)
    const x0 = 170, x1 = w - 170, X = (i: number) => x0 + ((x1 - x0) * i) / (STATIONS.length - 1)
    STATIONS.forEach((_, i) => { if (i < STATIONS.length - 1) { c.fillStyle = LINES[STATIONS[i + 1].line].color; c.fillRect(X(i), 24, X(i + 1) - X(i), 14) } })
    STATIONS.forEach((q, i) => {
      const me = q === s
      c.fillStyle = me ? '#ff7a1a' : '#fff'
      c.strokeStyle = me ? '#ff7a1a' : LINES[q.line].color
      c.lineWidth = 6
      c.beginPath()
      c.arc(X(i), 31, me ? 16 : 11, 0, 7)
      c.fill()
      c.stroke()
      text(c, q.project, X(i), 88, 38, SANS, INK, me ? 700 : 600, 'center')
    })
  })
}

/** The largest size, up to `most`, at which the words fit in this width. */
function fit(c: CanvasRenderingContext2D, s: string, width: number, most: number) {
  c.font = `700 100px ${SANS}`
  return Math.min(most, (width / c.measureText(s).width) * 100)
}

/** The stop's name for a column, running down it. Tsim Sha Tsui, where you start, has its characters stacked. */
export function column(s: Station) {
  return sign(512, 1536, (c, w, h) => {
    c.clearRect(0, 0, w, h)
    if (s.project) {
      const k = fit(c, s.project, h - 120, 330)
      c.translate(w / 2, h / 2)
      c.rotate(Math.PI / 2)
      text(c, s.project, 0, k * 0.34, k, SANS, s.ink, 700, 'center')
      return
    }
    const n = s.zh.length
    const size = Math.min(330, (h - 60) / n / 1.08)
    const y0 = (h - n * size * 1.08) / 2
    ;[...s.zh].forEach((ch, i) => text(c, ch, 205, y0 + size * (0.88 + i * 1.08), size, SONG, s.ink, 700, 'center'))
    c.save()
    c.translate(455, h / 2)
    c.rotate(Math.PI / 2)
    text(c, s.en, 0, 24, 84, SANS, s.ink, 600, 'center')
    c.restore()
  })
}

/** The stop's name on the back wall: 5 m by 1.1 m. */
export function wall(s: Station) {
  return sign(2560, 563, (c, w, h) => {
    c.clearRect(0, 0, w, h)
    if (s.project) {
      const k = fit(c, s.project, w - 160, 400)
      return void text(c, s.project, w / 2, h / 2 + k * 0.34, k, SANS, s.ink, 700, 'center')
    }
    const a = text(c, s.zh, 0, -999, 420, SONG, s.ink, 700)
    const b = text(c, s.en, 0, -999, 210, SANS, s.ink, 600)
    const x = (w - a - b - 90) / 2
    text(c, s.zh, x, 430, 420, SONG, s.ink, 700)
    text(c, s.en, x + a + 90, 420, 210, SANS, s.ink, 600)
  })
}

/** Dark hanging sign: way out and the platform number. 1.9 m by 0.42 m. */
export function hanging(s: Station, flip = false) {
  return sign(1520, 336, (c, w, h) => {
    c.fillStyle = NAVY
    c.fillRect(0, 0, w, h)
    exitBox(c, flip ? w - 290 : 46, 46, 244)
    arrow(c, flip ? w - 420 : 420, h / 2, 74, flip ? 0 : Math.PI, '#fff')
    const x = flip ? 60 : w - 250
    c.fillStyle = LINES[s.line].color
    c.beginPath()
    c.arc(x + 95, h / 2, 96, 0, 7)
    c.fill()
    text(c, String(platformNo(s)), x + 95, h / 2 + 53, 150, SANS, '#fff', 600, 'center')
    const tx = flip ? x + 235 : 560
    if (s.project) {
      const k = fit(c, s.project, 660, 150)
      return void text(c, s.project, tx, h / 2 + k * 0.34, k, SANS, '#fff', 600)
    }
    text(c, s.zh, tx, 168, 118, SONG, '#fff', 700)
    text(c, s.en, tx, 252, 72, SANS, '#fff', 500)
  })
}

/** Next-train display, redrawn as the train comes in. 1.5 m by 0.5 m. */
export function board() {
  return sign(1200, 400, (c, w, h) => { c.fillStyle = '#05070b'; c.fillRect(0, 0, w, h) })
}
export function drawBoard(t: THREE.Texture, s: Station, eta: string) {
  ;(t.userData.redraw as (d: Draw) => void)((c, w, h) => {
    c.fillStyle = '#05070b'
    c.fillRect(0, 0, w, h)
    c.fillStyle = LINES[s.line].color
    c.fillRect(0, 0, 30, h)
    const a = text(c, '下一站', 88, 128, 74, SONG, '#cfd8e6', 700)
    text(c, 'Next stop', 88 + a + 26, 124, 60, SANS, '#cfd8e6', 500)
    text(c, bound(s), 88, 290, fit(c, bound(s), 500, 140), SANS, '#fff', 600)
    text(c, eta, w - 60, 250, 130, SANS, '#ffc35a', 600, 'right')
  })
}

/** Arrows on the floor at the doors: 1.9 m by 0.46 m, seen from the platform. */
export function doorArrows() {
  return sign(1216, 294, (c, w, h) => {
    c.fillStyle = '#1b2333'
    c.fillRect(0, 0, w, h)
    arrow(c, 190, h / 2, 74, -Math.PI / 2 + 0.5, '#f2f4f5')
    arrow(c, w - 190, h / 2, 74, -Math.PI / 2 - 0.5, '#f2f4f5')
    arrow(c, w / 2, h / 2, 84, Math.PI / 2, '#25b467')
  })
}

/** The long sign over the ticket gates: 6.5 m by 0.5 m. */
export function gateSign(clock: string) {
  return sign(4096, 315, (c) => drawGate(c, 4096, 315, clock))
}
/** The same sign from the other side: the way out to the water. */
export function wayOut() {
  return sign(4096, 315, (c, w, h) => {
    c.fillStyle = NAVY
    c.fillRect(0, 0, w, h)
    exitBox(c, 60, 38, 238)
    c.fillStyle = '#ffcd1f'
    c.fillRect(340, 38, 238, 238)
    text(c, 'J', 459, 232, 205, SANS, '#141c29', 700, 'center')
    const a = text(c, '星光大道', 650, 212, 150, SONG, '#fff', 700)
    text(c, 'Avenue of Stars', 650 + a + 50, 206, 118, SANS, '#fff', 500)
    arrow(c, w - 170, h / 2, 78, -Math.PI / 2, '#fff')
  })
}
export function drawGate(c: CanvasRenderingContext2D, w: number, h: number, clock: string) {
  c.fillStyle = NAVY
  c.fillRect(0, 0, w, h)
  text(c, 'Aakash Shahani', 90, 178, 172, SANS, '#fff', 600)
  text(c, 'Software and ML engineer', 94, 268, 74, SANS, '#b9c5d6', 400)
  text(c, clock, 3560, 208, 150, SANS, '#ffc35a', 600, 'right')
  exitBox(c, w - 290, 38, 238)
  arrow(c, w - 390, h / 2, 62, 0, '#fff')
}

/** No dogs. Except one. 0.42 m by 0.56 m. */
export function noDogs() {
  return sign(630, 840, (c, w, h) => {
    c.fillStyle = '#fdfdfb'
    c.fillRect(0, 0, w, h)
    c.fillStyle = NAVY
    c.fillRect(0, 0, w, 26)
    const x = w / 2, y = 268
    c.fillStyle = INK
    c.save()
    c.translate(x, y + 8)
    c.scale(1.12, 1.12)
    c.beginPath() // a small dog, side on
    c.ellipse(0, 10, 82, 40, 0, 0, 7)
    c.fill()
    for (const lx of [-66, -40, 38, 62]) { c.beginPath(); c.roundRect(lx - 10, 20, 20, 78, 9); c.fill() }
    c.beginPath(); c.ellipse(84, -34, 38, 33, 0.1, 0, 7); c.fill()
    c.beginPath(); c.ellipse(114, -24, 24, 16, 0.15, 0, 7); c.fill()
    c.beginPath(); c.ellipse(64, -30, 17, 38, 0.35, 0, 7); c.fill()
    c.lineWidth = 17; c.lineCap = 'round'; c.strokeStyle = INK
    c.beginPath(); c.moveTo(-74, -4); c.quadraticCurveTo(-116, -30, -104, -66); c.stroke()
    c.restore()
    c.strokeStyle = '#d3202a'
    c.lineWidth = 30
    c.beginPath(); c.arc(x, y, 182, 0, 7); c.stroke()
    c.beginPath(); c.moveTo(x - 128, y - 128); c.lineTo(x + 128, y + 128); c.stroke()
    text(c, '不准攜犬進入', x, 566, 78, SONG, INK, 700, 'center')
    text(c, 'No dogs allowed', x, 638, 58, SANS, INK, 600, 'center')
    c.save()
    c.translate(x + 4, 752)
    c.rotate(-0.05)
    c.font = '700 74px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'
    c.fillStyle = '#1d4fb8'
    c.textAlign = 'center'
    c.fillText('except Tia', 0, 0)
    c.lineWidth = 7
    c.strokeStyle = '#1d4fb8'
    c.beginPath(); c.moveTo(-165, 26); c.quadraticCurveTo(0, 44, 172, 18); c.stroke()
    c.restore()
  })
}

const ART: Record<string, string> = {
  highwater: '/demos/posters/highwater.webp', pokersim: '/demos/posters/pokersim.webp', scholarlens: '/demos/posters/scholarlens.webp', splatforge: '/demos/posters/splatforge.webp',
  tickforge: '/projects/tickforge.webp', urbanflow: '/projects/urbanflow_dark.webp',
}
/** A project's picture, for the train's screen when nobody is using it. */
export async function poster(id: string) {
  const pic = await img(ART[id] ?? `/station/live/${id}.webp`)
  return sign(1240, 700, (c, w, h) => { const k = Math.max(w / pic.width, h / pic.height); c.drawImage(pic, (w - pic.width * k) / 2, (h - pic.height * k) / 2, pic.width * k, pic.height * k) })
}
/** A soft dark patch, for under a car. Drawn as the shadow of something out of the picture, since Safari has no canvas filters. */
export const patch = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => { const far = c.canvas.width * 2; c.shadowColor = '#000'; c.shadowBlur = 12; c.shadowOffsetX = far; c.fillStyle = '#000'; c.fillRect(x - far, y, w, h) }
const img = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })

/** A lit advert for one project, 1.76 m by 1.7 m. */
export function advert(s: Station) {
  const p = projects.find((x) => x.id === s.id)!
  const W = 1024, H = 990
  const paint = (pic?: HTMLImageElement): Draw => (c) => {
    const top = 800
    c.fillStyle = s.tile
    c.fillRect(0, 0, W, H)
    if (pic) {
      const k = Math.max(W / pic.width, top / pic.height)
      c.save()
      c.beginPath(); c.rect(0, 0, W, top); c.clip()
      c.drawImage(pic, (W - pic.width * k) / 2, Math.min(0, (top - pic.height * k) * 0.35), pic.width * k, pic.height * k)
      c.restore()
    } else text(c, p.name, W / 2, 440, fit(c, p.name, 900, 200), SANS, s.ink, 700, 'center')
    c.fillStyle = '#fdfdfb'
    c.fillRect(0, top, W, H - top)
    c.fillStyle = LINES[s.line].color
    c.fillRect(0, top, W, 14)
    text(c, p.name, 48, top + 104, 96, SANS, INK, 700)
    text(c, s.what, 50, top + 162, 46, SANS, '#545b64', 600)
  }
  const t = sign(W, H, paint())
  if (ART[s.id]) img(ART[s.id]).then((pic) => (t.userData.redraw as (d: Draw) => void)(paint(pic))).catch(() => {})
  return t
}

/** The hall's lit map: the same drawing as the live one, with its fonts carried inside it. */
export async function mapPicture() {
  const b64 = async (f: string) => {
    const b = new Uint8Array(await (await load(`/station/fonts/${f}.woff2`)).arrayBuffer())
    let s = ''
    for (const x of b) s += String.fromCharCode(x)
    return btoa(s)
  }
  const [song, sans] = await Promise.all([b64('song'), b64('sans')])
  const fonts = `@font-face{font-family:StationSong;src:url(data:font/woff2;base64,${song})}@font-face{font-family:StationSans;font-weight:400 700;src:url(data:font/woff2;base64,${sans})}`
  const pic = await img(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(mapSvg({ fonts }))}`)
  await new Promise((r) => setTimeout(r, 60)) // the inner fonts settle a moment after the picture loads
  return sign(MAP_W, MAP_H, (c, w, h) => c.drawImage(pic, 0, 0, w, h))
}
