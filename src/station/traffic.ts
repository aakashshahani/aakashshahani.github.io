import * as THREE from 'three'
import { STATIONS } from './data'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { breath } from './breath'
import { patch, sign } from './signs'

/**
 * What drives past at night: double-decker trams, red taxis, light buses and double-decker buses.
 * Every vehicle of a kind is one instanced mesh, painted by its corners, so the whole street costs a
 * few draw calls. A vehicle looks along +x and its doors are on its left, at -z, as traffic keeps left.
 */

export type Kind = 'tram' | 'taxi' | 'bus' | 'minibus'
type V3 = [number, number, number]
type P = (u: number, v: number) => V3

/** Where the street ends in haze, the crossing people wait at, and the tram stop. */
export const END = 75
export const CROSSING = -12
export const TRAM_STOP = 10
const LINE = 2.6 // the stop lines, from the middle of the crossing

// ---------------------------------------------------------------- words, all on one sheet

const SANS = '"StationSans", sans-serif', SONG = '"StationSong", serif'
/** Words with characters the station's own font lacks are set whole in the system's, so no word mixes two. */
const HAN = '"StationSong", "Microsoft JhengHei", "PingFang HK", "PingFang TC", "Noto Sans TC", "Noto Sans CJK TC", sans-serif'
const AW = 2048, AH = 1024
type Rect = [number, number, number, number] // x, y, width, height of the first of its rows
/** Where each thing written on a vehicle lies in the one picture of them all. */
export const R = {
  bus: [24, 8, 640, 120], blind: [688, 8, 512, 88], fleet: [1216, 8, 160, 72], white: [1392, 8, 256, 64], yellow: [1664, 8, 256, 64],
  route: [1216, 444, 160, 96], taxi: [1392, 420, 384, 120], hire: [1800, 420, 160, 130], light: [1392, 560, 620, 120],
  round: [1392, 700, 128, 128], card: [688, 560, 256, 128], wood: [1540, 780, 256, 128], reg: [1820, 700, 160, 40],
  advert: [688, 700, 512, 54], glyph: [24, 760, 40, 64], // letters and digits for number plates, sixteen in a row
} satisfies Record<string, Rect>
const ROWS = 6
const PLATES = ['HX 4182', 'LK 739', 'NB 2605', 'KU 8814', 'PS 517', 'RT 3096']
/** what stands on a plate: no I, O or Q */
export const GLYPHS = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'
/** Invented shops, on the sides of buses and vans. */
const ADVERTS: [string, string, string, string][] = [['星河涼茶', 'Star River Herbal Tea', '#1d5b34', '#f6eccb'], ['明月餅店', 'Bright Moon Bakery', '#f0b52a', '#5a1410'], ['大象雨傘', 'Elephant Umbrellas', '#1f4f8f', '#ffffff'], ['叮叮雪糕', 'Ding Ding Ice Cream', '#f3d9e2', '#b01f4d'], ['快搬搬屋', 'Quick Hands Movers', '#f4f1e8', '#c4281c'], ['好夢床褥', 'Good Dream Mattresses', '#2b2350', '#f2d27a']]
const ROUTES = ['104', '26', '72A', '15C', '8X', '113']

export function words() {
  return sign(AW, AH, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h)
    c.fillStyle = '#fff'; c.fillRect(0, 0, 16, 16)
    c.textBaseline = 'middle'; c.textAlign = 'center'
    const put = (r: Rect, row: number, back: string, ink: string, font: string, s: string, dy = 0, wide = 0.94) => {
      const [x, y, rw, rh] = r
      c.fillStyle = back; c.fillRect(x, y + row * rh, rw, rh)
      c.fillStyle = ink; c.font = font; c.fillText(s, x + rw / 2, y + row * rh + rh * 0.54 + dy, rw * wide)
    }
    // amber dots: the words are drawn tiny, and each of their pixels becomes a lamp
    const el = document.createElement('canvas'), d = el.getContext('2d', { willReadFrequently: true })!
    const dots = (r: Rect, row: number, draw: (d: CanvasRenderingContext2D, w: number, h: number) => void) => {
      const k = 4, dw = Math.floor(r[2] / k), dh = Math.floor(r[3] / k)
      el.width = dw; el.height = dh
      d.fillStyle = '#fff'; d.textBaseline = 'middle'
      draw(d, dw, dh)
      const px = d.getImageData(0, 0, dw, dh).data
      c.fillStyle = '#060504'; c.fillRect(r[0], r[1] + row * r[3], r[2], r[3])
      for (let y = 1; y < dh - 1; y++) for (let x = 0; x < dw; x++) {
        const on = px[(y * dw + x) * 4 + 3] > 105
        c.fillStyle = on ? '#ffa41c' : '#1a1108'
        c.fillRect(r[0] + x * k + 0.5, r[1] + row * r[3] + y * k + 0.5, on ? 3.4 : 2.4, on ? 3.4 : 2.4)
      }
    }
    for (let i = 0; i < ROWS; i++) {
      const to = STATIONS[i].name
      dots(R.bus, i, (q, dw, dh) => {
        q.textAlign = 'left'; q.font = `700 27px ${SANS}`; q.fillText(ROUTES[i], 3, dh * 0.56)
        const x = 8 + q.measureText(ROUTES[i]).width
        q.font = `600 17px ${SANS}`; q.fillText(to, x, dh * 0.55, dw - x - 2)
      })
      dots(R.route, i, (q, dw, dh) => { q.textAlign = 'center'; q.font = `700 21px ${SANS}`; q.fillText(ROUTES[i], dw / 2, dh * 0.56, dw - 2) })
      put(R.blind, i, '#0c0c0b', '#f6efd8', `700 56px ${SANS}`, '', 0)
      c.textAlign = 'left'; c.font = `700 62px ${SONG}`; c.fillText('往', R.blind[0] + 34, R.blind[1] + (i + 0.54) * 88)
      c.textAlign = 'center'; c.font = `700 58px ${SANS}`; c.fillText(to, R.blind[0] + 292, R.blind[1] + (i + 0.53) * 88, 390)
      put(R.fleet, i, '#0b2c1f', '#eadfbd', `700 62px ${SANS}`, String([120, 88, 143, 57, 162, 31][i]))
      put(R.white, i, '#f1f0ea', '#101010', `700 55px ${SANS}`, PLATES[i])
      put(R.yellow, i, '#f0b81f', '#101010', `700 55px ${SANS}`, PLATES[i])
    }
    ADVERTS.forEach(([zh, en, back, ink], i) => {
      const [x, y, w, h] = R.advert, top = y + i * h, mid = top + h * 0.54
      c.fillStyle = back; c.fillRect(x, top, w, h); c.fillStyle = ink; c.textAlign = 'left'
      c.font = `700 42px ${HAN}`; c.fillText(zh, x + 18, mid, 176); c.font = `700 27px ${SANS}`; c.fillText(en, x + 212, mid, 286)
    })
    c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = `700 58px ${SANS}`
    for (let i = 0; i < GLYPHS.length; i++) c.fillText(GLYPHS[i], R.glyph[0] + (i % 16 + 0.5) * R.glyph[2], R.glyph[1] + (Math.floor(i / 16) + 0.54) * R.glyph[3], R.glyph[2] - 5)
    // the taxi's roof sign and its flag
    put(R.taxi, 0, '#fff6d8', '#15120d', `700 112px ${SANS}`, 'TAXI', 2)
    put(R.hire, 0, '#ff2314', '#fff3ea', `700 62px ${HAN}`, '空車', -26)
    c.font = `700 31px ${SANS}`; c.fillText('FOR HIRE', R.hire[0] + 80, R.hire[1] + 100)
    // the light bus's roof box
    put(R.light, 0, '#fff8e4', '#b01217', `700 74px ${HAN}`, '')
    c.font = `700 70px ${HAN}`; c.fillText('公共小巴', R.light[0] + 158, R.light[1] + 64)
    c.font = `700 40px ${SANS}`; c.fillText('PUBLIC', R.light[0] + 460, R.light[1] + 38); c.fillText('LIGHT BUS', R.light[0] + 460, R.light[1] + 86)
    // the roundel on a taxi's door
    const [x, y, s] = R.round
    c.fillStyle = '#a3141a'; c.fillRect(x, y, s, s)
    c.fillStyle = '#f0eee6'; c.beginPath(); c.arc(x + 64, y + 64, 60, 0, 7); c.fill()
    c.fillStyle = '#141414'; c.font = `700 46px ${HAN}`; c.fillText('的士', x + 64, y + 46); c.font = `700 32px ${SANS}`; c.fillText('TAXI', x + 64, y + 90)
    put(R.card, 0, '#c21a1c', '#fff', `700 78px ${HAN}`, '小巴')
    put(R.reg, 0, '#8d9296', '#8d9296', `700 10px ${SANS}`, '')
    // teak: long grain
    const [tx, ty, tw, th] = R.wood
    for (let j = 0; j < th; j++) { const n = Math.sin(j * 0.71) * 0.5 + Math.sin(j * 2.3 + 1) * 0.3 + Math.sin(j * 5.9) * 0.2; c.fillStyle = `rgb(${205 + n * 38},${200 + n * 40},${192 + n * 42})`; c.fillRect(tx, ty + j, tw, 1) }
    for (let j = 0; j < 160; j++) { c.fillStyle = `rgba(60,30,10,${0.06 + ((j * 37) % 11) / 70})`; c.fillRect(tx + ((j * 97) % tw), ty + ((j * 53) % th), 30 + ((j * 29) % 70), 1) }
  })
}

// ---------------------------------------------------------------- paint and parts

/** A lit saloon: the colour of its lamps and how high they hang. */
interface Lit { c: V3; y: number }
export interface Paint {
  c: string
  r?: number // roughness
  m?: number // metal
  e?: number // glows by this much
  room?: Lit
  /** 1 takes the vehicle's own colour, 2 is a brake lamp, 3 a door leaf that slides, 4 an amber lamp that can blink, 5 upright boards,
   * -1 a number plate, 6 wood with upright grain, 7 wood with level grain, 8 boards running the length of a ceiling */
  f?: number
}
const WHITE_UV = [8 / AW, 1 - 8 / AH]
const col = new THREE.Color()

export class Kit {
  parts: THREE.BufferGeometry[] = []
  add(g: THREE.BufferGeometry, p: Paint, uv?: Rect, rows = false) {
    const q = g.index ? g.toNonIndexed() : g
    const n = q.getAttribute('position').count
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', q.getAttribute('position')); out.setAttribute('normal', q.getAttribute('normal'))
    const t = new Float32Array(n * 2), old = q.getAttribute('uv')
    for (let i = 0; i < n; i++) {
      t[i * 2] = uv ? (uv[0] + 1 + old.getX(i) * (uv[2] - 2)) / AW : WHITE_UV[0]
      t[i * 2 + 1] = uv ? 1 - (uv[1] + 1 + (1 - old.getY(i)) * (uv[3] - 2)) / AH : WHITE_UV[1]
    }
    out.setAttribute('uv', new THREE.BufferAttribute(t, 2))
    const every = (name: string, v: number[]) => {
      const a = new Float32Array(n * v.length)
      for (let i = 0; i < n; i++) a.set(v, i * v.length)
      out.setAttribute(name, new THREE.BufferAttribute(a, v.length))
    }
    col.set(p.c)
    every('color', [col.r, col.g, col.b])
    every('surf', [p.r ?? 0.35, p.m ?? 0, p.e ?? 0])
    every('flag', [p.f ?? 0, rows ? uv![3] / AH : 0])
    every('inn', p.room ? [...p.room.c, p.room.y] : [0, 0, 0, 0])
    this.parts.push(out)
    return this
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, p: Paint) { return this.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), p) }
  /** a box with soft edges */
  soft(w: number, h: number, d: number, x: number, y: number, z: number, p: Paint, r = 0.03, rz = 0) { return this.add(new RoundedBoxGeometry(w, h, d, 1, r).rotateZ(rz).translate(x, y, z), p) }
  /** a rod from a to b */
  rod(a: V3, b: V3, r: number, p: Paint, n = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B)
    return this.add(new THREE.CylinderGeometry(r, r, l, n, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize())).translate(...a), p)
  }
  /** a flat picture facing front (+x), back, left (-z) or right */
  card(w: number, h: number, at: V3, face: 'f' | 'b' | 'l' | 'r', p: Paint, uv: Rect, rows = false, tilt = 0) {
    const g = new THREE.PlaneGeometry(w, h).rotateX(-tilt).rotateY({ f: Math.PI / 2, b: -Math.PI / 2, l: Math.PI, r: 0 }[face]).translate(...at)
    return this.add(g, p, uv, rows)
  }
  build() { return mergeGeometries(this.parts)! }
}

/** A sheet over a net of points; its normals point along v x u. */
export function grid(us: number[], vs: number[], at: P) {
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], n = vs.length
  us.forEach((u) => vs.forEach((v) => { pos.push(...at(u, v)); uv.push((u - us[0]) / (us[us.length - 1] - us[0]), (v - vs[0]) / (vs[n - 1] - vs[0])) }))
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, c = a + n; ix.push(a, a + 1, c, c, a + 1, c + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}
export const span = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }

/** A body's outline seen from above, which may change with height. A place on it is s metres round from
 * the middle of its front, positive to the right, and y metres up. */
interface Plan { xf: (y: number) => number; xr: (y: number) => number; b: (y: number) => number; rf: number; rr: number; bow: number; bowr: number; y0: number }
export class Skin {
  p: Plan
  private F: number; private C: number; private D: number; private C2: number; private x0: number; private x1: number
  half: number
  constructor(p: Plan) {
    this.p = p
    const b = p.b(p.y0)
    this.F = b - p.rf; this.C = (p.rf * Math.PI) / 2
    this.x0 = p.xf(p.y0) - p.rf; this.x1 = p.xr(p.y0) + p.rr
    this.D = this.x0 - this.x1; this.C2 = (p.rr * Math.PI) / 2
    this.half = this.F + this.C + this.D + this.C2 + b - p.rr
  }
  /** the place on a side at x */
  x(side: number, x: number) { return side * (this.F + this.C + this.x0 - x) }
  private raw(s: number, y: number): V3 {
    const { p, F, C, D, C2 } = this, k = Math.abs(s), g = Math.sign(s) || 1, b = p.b(y), xf = p.xf(y), xr = p.xr(y)
    let x: number, z: number
    if (k <= F + C) {
      const a = Math.max(0, k - F) / p.rf
      z = k <= F ? (k / F) * (b - p.rf) : b - p.rf + p.rf * Math.sin(a)
      x = xf - p.rf + p.rf * Math.cos(a) - p.bow * (z / b) ** 2
    } else if (k <= F + C + D) {
      const q = this.x0 - (k - F - C)
      x = q + (xf - p.bow - p.rf - this.x0) * clamp(1 - (this.x0 - q) / 0.7) + (xr + p.bowr + p.rr - this.x1) * clamp(1 - (q - this.x1) / 0.7)
      z = b
    } else {
      const m = k - F - C - D, a = Math.min(m, C2) / p.rr
      z = m <= C2 ? b - p.rr + p.rr * Math.cos(a) : (b - p.rr) * clamp((this.half - k) / (this.half - F - C - D - C2))
      x = xr + p.rr - p.rr * Math.sin(a) + p.bowr * (z / b) ** 2
    }
    return [x, y, z * g]
  }
  at(s: number, y: number, off = 0): V3 {
    const q = this.raw(s, y)
    if (!off) return q
    const h = 0.004, a = this.raw(s - h, y), b = this.raw(s + h, y), c = this.raw(s, y - h), d = this.raw(s, y + h)
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]
    const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1
    return [q[0] + (n[0] / l) * off, q[1] + (n[1] / l) * off, q[2] + (n[2] / l) * off]
  }
  /** where to cut between s0 and s1 so that the corners come out round */
  cuts(s0: number, s1: number, more: number[] = []) {
    const { F, C, D, C2, p } = this, all = [s0, s1, ...more]
    for (const g of [-1, 1]) {
      for (const t of span(0, 1, 6)) { all.push(g * (F + C * t)); all.push(g * (F + C + D + C2 * t)) }
      if (p.bow) for (const t of [0, 0.5]) all.push(g * F * t)
      all.push(g * (F + C + 0.7), g * (F + C + D - 0.7))
    }
    return all.filter((s) => s >= s0 - 1e-6 && s <= s1 + 1e-6).sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > 1e-4)
  }
}
type Level = number | ((x: number) => number)
interface PanelOpts { o?: number; t?: number; inner?: Paint; ys?: number; cuts?: number[]; uv?: Rect; rows?: boolean }
/** A piece of a body between two heights: its outside and, when it has a thickness, its inside and edges. */
export function panel(k: Kit, sk: Skin, s0: number, s1: number, y0: Level, y1: Level, paint: Paint, { o = 0, t = 0, inner, ys = 1, cuts, uv, rows }: PanelOpts = {}) {
  if (s0 > s1) [s0, s1] = [s1, s0]
  const ss = sk.cuts(s0, s1, cuts), v = span(0, 1, ys)
  const lo = (s: number) => (typeof y0 === 'number' ? y0 : y0(sk.at(s, 0.6)[0])), hi = (s: number) => (typeof y1 === 'number' ? y1 : y1(sk.at(s, 0.6)[0]))
  const at = (s: number, q: number, off: number) => sk.at(s, mix(lo(s), hi(s), q), off)
  // seen from outside, a word reads from the side with the larger s to the smaller
  const face = grid(ss, v, (s, q) => at(s, q, o))
  if (uv) { const a = face.getAttribute('uv'); for (let i = 0; i < a.count; i++) a.setX(i, 1 - a.getX(i)) }
  k.add(face, paint, uv, rows)
  if (!t) return
  k.add(grid(ss, v, (s, q) => at(s, 1 - q, o - t)), inner ?? paint)
  const edge = inner ?? paint
  k.add(grid(ss, [0, 1], (s, q) => at(s, 1, o - t * q)), edge)
  k.add(grid(ss, [0, 1], (s, q) => at(s, 0, o - t * (1 - q))), edge)
  k.add(grid(v, [0, 1], (y, q) => at(s1, y, o - t * (1 - q))), edge)
  k.add(grid(v, [0, 1], (y, q) => at(s0, y, o - t * q)), edge)
}
/** Glass in a frame, set a little into its opening. bar: a sash rail at this part of the height. */
function pane(k: Kit, g: Kit, sk: Skin, s0: number, s1: number, y0: number, y1: number, frame: Paint, tint: number, { w = 0.04, o = -0.02, t = 0.03, bar = 0, mid = false }: { w?: number; o?: number; t?: number; bar?: number; mid?: boolean } = {}) {
  if (s0 > s1) [s0, s1] = [s1, s0]
  panel(g, sk, s0, s1, y0, y1, { c: '#fff', e: tint }, { o: o - t / 2 })
  if (!w) return
  const up = frame
  if (up.f === 6) frame = { ...frame, f: 7 }
  panel(k, sk, s0, s1, y0, y0 + w, frame, { o, t }); panel(k, sk, s0, s1, y1 - w, y1, frame, { o, t })
  panel(k, sk, s0, s0 + w, y0 + w, y1 - w, up, { o, t }); panel(k, sk, s1 - w, s1, y0 + w, y1 - w, up, { o, t })
  if (bar) { const y = mix(y0, y1, bar); panel(k, sk, s0 + w, s1 - w, y - w * 0.45, y + w * 0.45, frame, { o: o - 0.004, t }) }
  if (mid) { const s = (s0 + s1) / 2; panel(k, sk, s - w * 0.45, s + w * 0.45, y0 + w, y1 - w, up, { o: o - 0.004, t }) }
}
/** A roof: the outline at y0 drawn in to a ridge at y1. down makes it a ceiling. */
function roof(k: Kit, sk: Skin, y0: number, y1: number, paint: Paint, { o = 0, n = 5, down = false, flat = 0.8 }: { o?: number; n?: number; down?: boolean; flat?: number } = {}) {
  const ss = sk.cuts(-sk.half, sk.half), end = sk.p.xf(y0) - 0.75, back = sk.p.xr(y0) + 0.75
  const at: P = (s, v) => {
    const p = sk.at(s, y0, o), a = (v * Math.PI) / 2, q = Math.cos(a) ** flat, m = clamp(p[0], back, end)
    return [m + (p[0] - m) * q, y0 + (y1 - y0) * Math.sin(a), p[2] * q]
  }
  k.add(grid(ss, span(0, 1, n), down ? (s, v) => at(s, 1 - v) : at), paint)
}
/** A floor or a ceiling: flat, filling the outline. */
function deck(k: Kit, sk: Skin, y: number, paint: Paint, up: boolean, o = -0.05, x0 = -99, x1 = 99) {
  const ss = sk.cuts(0, sk.half), at: P = (s, v) => { const p = sk.at(s, y, o); return [clamp(p[0], x0, x1), y, p[2] * v] }
  k.add(grid(ss, up ? [1, -1] : [-1, 1], at), paint)
}
const wheel = (k: Kit, r: number, w: number, kind: 'car' | 'heavy' | 'rail') => {
  // its outer face looks along -z
  const rubber: Paint = kind === 'rail' ? { c: '#3a322b', r: 0.45, m: 0.6 } : { c: '#0d0e10', r: 0.75 }, rim: Paint = kind === 'rail' ? { c: '#201a16', r: 0.7, m: 0.3 } : kind === 'car' ? { c: '#a9adb1', r: 0.3, m: 0.85 } : { c: '#8d8f92', r: 0.42, m: 0.6 }, dark: Paint = { c: '#050506', r: 0.8 }
  const turn = (pts: [number, number][], p: Paint, n: number) => k.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n).rotateX(-Math.PI / 2), p)
  const h = w / 2, f = r * 0.62
  turn([[f, -h], [r * 0.95, -h], [r, -h + 0.03], [r, h - 0.03], [r * 0.95, h], [f, h], [f, h - 0.03]], rubber, 26)
  if (kind === 'car') {
    turn([[f, h - 0.012], [f * 0.93, h - 0.03], [f * 0.8, h - 0.035], [f * 0.42, h - 0.004], [f * 0.3, h + 0.012], [0, h + 0.016]], rim, 24)
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.add(new THREE.CircleGeometry(f * 0.105, 7).rotateY(Math.PI).translate(Math.cos(a) * f * 0.72, Math.sin(a) * f * 0.72, -h + 0.024), dark) }
  } else {
    turn([[f, h - 0.01], [f * 0.94, h - 0.05], [f * 0.86, h - 0.11], [f * 0.5, h - 0.09], [f * 0.46, h - 0.02], [f * 0.3, h], [0, h + 0.004]], rim, 24)
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.add(new THREE.CircleGeometry(f * 0.1, 7).rotateY(Math.PI).translate(Math.cos(a) * f * 0.72, Math.sin(a) * f * 0.72, -h + 0.095), dark); k.add(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 5).rotateX(Math.PI / 2).translate(Math.cos(a + 0.4) * f * 0.4, Math.sin(a + 0.4) * f * 0.4, -h - 0.005), rim) }
  }
  k.add(new THREE.CircleGeometry(f, 14).translate(0, 0, h - 0.04), dark)
  return k
}

export const CHROME: Paint = { c: '#c3c7cb', r: 0.2, m: 0.95 }
export const BLACK: Paint = { c: '#0c0d0f', r: 0.45 }
export const DEEP: Paint = { c: '#030304', r: 0.9 }

interface Built { body: Kit; glass: Kit; seats: V3[]; eye?: THREE.Vector3 }

// ---------------------------------------------------------------- the tram

/** 9.1 m long and 1.98 m wide, in the green of the old wooden cars. */
function tram(): Built {
  const k = new Kit(), g = new Kit()
  const sk = new Skin({ xf: (y) => 4.55 - 0.05 * ease((y - 2.9) / 1.4), xr: (y) => -4.55 + 0.05 * ease((y - 2.9) / 1.4), b: (y) => 0.99 - 0.035 * ease((y - 3.3) / 1.0), rf: 0.4, rr: 0.4, bow: 0.13, bowr: 0.13, y0: 1.2 })
  const low: Lit = { c: [1.0, 0.8, 0.52], y: 2.52 }, up: Lit = { c: [0.30, 0.235, 0.15], y: 4.4 }
  const green: Paint = { c: '#0d3b28', r: 0.24 }, cream: Paint = { c: '#d8cba4', r: 0.34 }, line: Paint = { c: '#c9b26a', r: 0.35 }
  const teak: Paint = { c: '#5a3119', r: 0.35, f: 6 }
  const wood = (l: Lit): Paint => ({ c: '#a5673a', r: 0.42, room: l }), wall = (l: Lit): Paint => ({ c: '#c2b991', r: 0.5, room: l, f: 5 }), iron = (l: Lit): Paint => ({ c: '#2b4a38', r: 0.4, room: l }), brass = (l: Lit): Paint => ({ c: '#a87f3c', r: 0.22, room: l })
  const H = sk.half, X = (side: number, x: number) => sk.x(side, x)
  const door: [number, number][] = [[3.08, 3.92], [-3.98, -3.02]] // the way off in front, the way on at the back
  const openings = (f: (a: number, b: number) => void) => { // round the lower body, leaving out the doors on its left
    f(X(-1, door[0][1]), H - 0.0001)
    f(X(-1, door[1][1]), X(-1, door[0][0]))
    f(-H, X(-1, door[1][0]))
  }
  // the lower deck: skirt, waist, posts, and the band between the decks
  openings((a, b) => {
    panel(k, sk, a, b, 0.33, 0.8, { c: '#0a2b1d', r: 0.4 }, { t: 0.04, inner: DEEP })
    panel(k, sk, a, b, 0.8, 1.5, green, { t: 0.05, inner: wall(low), o: 0.004 })
    panel(k, sk, a, b, 0.8, 0.835, line, { o: 0.014, t: 0.012 })
    panel(k, sk, a, b, 1.465, 1.52, cream, { o: 0.028, t: 0.05 })
  })
  panel(k, sk, -H, H, 2.36, 2.5, green, { t: 0.05, inner: wall(low) })
  panel(k, sk, -H, H, 2.5, 2.8, cream, { t: 0.05, inner: wall(up), o: 0.004 })
  panel(k, sk, -H, H, 2.475, 2.51, line, { o: 0.024, t: 0.02 })
  panel(k, sk, -H, H, 2.79, 2.835, line, { o: 0.024, t: 0.02 })
  panel(k, sk, -H, H, 2.8, 3.4, green, { t: 0.05, inner: wall(up) })
  panel(k, sk, -H, H, 3.38, 3.43, cream, { o: 0.028, t: 0.05 })
  panel(k, sk, -H, H, 4.16, 4.36, green, { t: 0.05, inner: wall(up) })
  panel(k, sk, -H, H, 4.33, 4.375, cream, { o: 0.045, t: 0.05 })
  const row = (l: number[][], y0: number, y1: number, lit: Lit, bar: number) => { // a third number marks an open doorway
    const inner = { ...wood(lit), c: '#7a4626', f: 6 }
    // posts fill what the windows leave between them
    l.sort((a, b) => a[0] - b[0]).forEach(([a, b, gap], i) => {
      const next = i < l.length - 1 ? l[i + 1][0] : l[0][0] + 2 * H
      if (b < H && next > H) { panel(k, sk, b, H, y0, y1, green, { t: 0.05, inner }); if (l[0][0] > -H) panel(k, sk, -H, l[0][0], y0, y1, green, { t: 0.05, inner }) } else if (next - b > 0.002) panel(k, sk, b, next, y0, y1, green, { t: 0.05, inner })
      if (gap) return
      const end = Math.abs((a + b) / 2) < 1.4 || Math.abs((a + b) / 2) > H - 1.4
      pane(k, g, sk, a, b, y0 + 0.005, y1 - 0.005, teak, 0.05, { bar: end ? 0 : bar, w: 0.042 })
    })
  }
  const ends = (o: number): number[][] => [[-0.5, 0.5], [0.56, 1.2], [-1.2, -0.56], ...(o ? [[H - 0.5, H - 0.03], [-H + 0.03, -H + 0.5], [H - 1.2, H - 0.56], [-H + 0.56, -H + 1.2]] : [])]
  const side = (s: number, xs: [number, number][]) => xs.map(([a, b]) => [X(s, a), X(s, b)].sort((p, q) => p - q))
  const six = Array.from({ length: 6 }, (_, i): [number, number] => [-2.92 + i * 0.98, -2.02 + i * 0.98])
  row([...ends(1), ...side(1, [[3.06, 3.9], [-3.96, -3.0], ...six]), ...side(-1, six), ...door.map(([p, q]) => [X(-1, p), X(-1, q), 1])], 1.52, 2.36, low, 0.62)
  row([...ends(1), ...side(1, Array.from({ length: 8 }, (_, i): [number, number] => [-3.95 + i * 0.99, -3.03 + i * 0.99])), ...side(-1, Array.from({ length: 8 }, (_, i): [number, number] => [-3.95 + i * 0.99, -3.03 + i * 0.99]))], 3.43, 4.16, up, 0.6)
  // the way off: two folding leaves with long glass; they slide back at a stop
  const leaf: Paint = { ...green, f: 3 }
  for (const [a, b] of [[3.09, 3.49], [3.51, 3.91]]) {
    const s = [X(-1, a), X(-1, b)]
    panel(k, sk, s[0], s[1], 0.62, 0.95, leaf, { o: -0.03, t: 0.03 })
    panel(k, sk, s[1] - 0.05, s[1], 0.95, 2.3, leaf, { o: -0.03, t: 0.03 }); panel(k, sk, s[0], s[0] + 0.05, 0.95, 2.3, leaf, { o: -0.03, t: 0.03 })
    panel(k, sk, s[0], s[1], 1.5, 1.56, leaf, { o: -0.03, t: 0.03 }); panel(k, sk, s[0], s[1], 2.24, 2.32, leaf, { o: -0.03, t: 0.03 })
  }
  // the way on: a step, a turnstile, a grab rail each side
  for (const [a, b] of door) {
    k.box(b - a, 0.05, 0.3, (a + b) / 2, 0.56, -0.82, { c: '#6f7173', r: 0.5, m: 0.5 })
    k.box(b - a, 0.26, 0.03, (a + b) / 2, 0.44, -0.95, BLACK)
    for (const x of [a + 0.03, b - 0.03]) k.rod([x, 0.75, -1.0], [x, 2.25, -1.0], 0.016, brass(low))
  }
  k.rod([-3.2, 0.8, -0.45], [-3.2, 1.7, -0.45], 0.04, { ...CHROME, room: low }, 8)
  for (const a of [0, 2.1, 4.2]) k.rod([-3.2, 1.55, -0.45], [-3.2 + Math.cos(a) * 0.36, 1.55 + Math.sin(a) * 0.1, -0.45 - Math.abs(Math.sin(a + 0.8)) * 0.36], 0.015, { ...CHROME, room: low })
  // decks and lamps
  deck(k, sk, 0.8, { c: '#5f432c', r: 0.6, f: 8, room: low }, true); deck(k, sk, 2.56, { c: '#ddd2ac', r: 0.5, f: 8, room: { ...low, y: 2.4 } }, false)
  deck(k, sk, 2.62, { c: '#6a4a30', r: 0.55, f: 8, room: up }, true)
  roof(k, sk, 4.36, 4.66, { c: '#8f9489', r: 0.5 }, { o: 0.03 })
  roof(k, sk, 4.3, 4.5, { c: '#ddd2ac', r: 0.5, f: 8, room: { ...up, y: 4.2 } }, { o: -0.05, down: true, n: 4 })
  for (let i = 0; i < 9; i++) { // the roof's ribs, seen from below
    const x = -3.96 + i * 0.99
    k.add(grid(span(-0.9, 0.9, 6), [0, 1], (z, v) => [x - 0.02 + v * 0.04, 4.27 + 0.19 * Math.cos((z / 0.93) * 1.4), z]), { c: '#7a4626', r: 0.4, room: { ...up, y: 4.2 } })
  }
  for (let i = 0; i < 5; i++) {
    const x = -3.4 + i * 1.7
    k.add(new THREE.SphereGeometry(0.07, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(x, 4.47, 0), { c: '#ffe0a8', e: 5 }); k.add(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10).translate(x, 4.475, 0), brass(up))
    k.box(0.5, 0.025, 0.07, x, 2.545, 0, { c: '#ffe2b0', e: 3.6 })
  }
  // rails under the roof, straps, poles
  for (const [y, l] of [[4.22, up], [2.38, low]] as [number, Lit][]) for (const z of [-0.36, 0.36]) {
    k.rod([-3.9, y, z], [3.75, y, z], 0.014, brass(l))
    for (let i = 0; i < 10; i++) { const x = -3.6 + i * 0.78; k.box(0.02, 0.13, 0.008, x, y - 0.07, z, { c: '#33251a', room: l }); k.add(new THREE.TorusGeometry(0.045, 0.009, 4, 9).translate(x, y - 0.17, z), { c: '#e9e2c9', r: 0.4, room: l }) }
  }
  for (const x of [-2.6, -0.9, 0.9, 2.6]) { k.rod([x, 0.8, x > 0 ? 0.36 : -0.36], [x, 2.55, x > 0 ? 0.36 : -0.36], 0.018, brass(low)); k.rod([x, 2.62, x > 0 ? -0.3 : 0.12], [x, 4.42, x > 0 ? -0.3 : 0.12], 0.016, brass(up)) }
  // upstairs: slatted wooden seats on iron legs, single on the left and double on the right
  const seats: V3[] = []
  const bench = (x: number, z: number, w: number) => {
    const t = wood(up)
    for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(0.085, 0.022, w).translate(x - 0.12 + i * 0.1, 3.045 + (i === 3 ? 0.006 : 0), z), t, R.wood)
    for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(0.02, 0.078, w).rotateZ(0.16).translate(x - 0.2 - i * 0.016, 3.15 + i * 0.1, z), t, R.wood)
    for (const s of [-1, 1]) {
      const q = z + s * (w / 2 - 0.02)
      k.rod([x - 0.17, 2.62, q], [x - 0.17, 3.05, q], 0.014, iron(up), 5); k.rod([x + 0.2, 2.62, q], [x + 0.2, 3.03, q], 0.014, iron(up), 5); k.rod([x - 0.17, 3.02, q], [x - 0.265, 3.56, q], 0.014, iron(up), 5)
    }
    k.rod([x - 0.265, 3.56, z - w / 2 + 0.02], [x - 0.265, 3.56, z + w / 2 - 0.02], 0.016, brass(up), 6)
  }
  for (let i = 0; i < 8; i++) {
    bench(3.42 - i * 0.86, -0.67, 0.44); if (i) bench(3.7 - i * 0.86, 0.5, 0.8); else bench(3.62, 0.5, 0.8)
    if (i > 1) { seats.push([3.42 - i * 0.86, 3.04, -0.67]); seats.push([3.7 - i * 0.86, 3.04, i % 2 ? 0.68 : 0.32]) }
  }
  // the rail across the front windows, and the sill's shelf
  k.rod([4.2, 3.62, -0.72], [4.2, 3.62, 0.72], 0.017, brass(up), 8)
  for (const z of [-0.72, 0, 0.72]) k.rod([4.2, 3.62, z], [4.34 - Math.abs(z) * 0.16, 3.42, z], 0.012, brass(up))
  panel(k, sk, -1.25, 1.25, 3.36, 3.4, { ...wood(up), c: '#7a4626', f: 7 }, { o: -0.05, t: 0.1 })
  k.box(0.02, 0.3, 0.42, -4.22, 3.7, 0, wall(up))
  // downstairs: a long bench on each side, the driver's stand
  for (const z of [-0.74, 0.74]) { k.box(5.6, 0.05, 0.4, 0, 1.22, z, wood(low)); k.box(5.6, 0.4, 0.03, 0, 1.0, z * 0.78, wood(low)); for (let i = 0; i < 4; i++) seats.push([-2.2 + i * 1.4 + (z > 0 ? 0.5 : 0), 1.24, z * 0.92]) }
  k.soft(0.2, 0.95, 0.3, 3.92, 1.27, 0.2, iron(low)); k.rod([3.92, 1.78, 0.2], [3.75, 1.86, 0.34], 0.018, brass(low)); k.add(new THREE.TorusGeometry(0.15, 0.016, 5, 14).rotateX(Math.PI / 2).translate(3.9, 1.79, -0.22), brass(low))
  k.box(0.03, 1.5, 0.95, 2.98, 1.55, 0.44, { c: '#8a5330', r: 0.5, room: low })
  seats.push([3.42, 1.35, 0.1])
  // in front: the blind in its box, the number, one lamp, a bumper, and the tray that catches what is on the track
  for (const e of [1, -1]) {
    const f = e > 0 ? 'f' : 'b', fx = 4.55 * e
    k.soft(0.1, 0.33, 1.14, fx + 0.03 * e, 2.655, 0, teak, 0.03)
    k.card(1.02, 0.22, [fx + 0.083 * e, 2.655, 0], f, { c: '#fff', e: 1.25, r: 0.2 }, R.blind, true)
    k.card(0.27, 0.12, [fx + 0.012 * e, 1.36, 0], f, { c: '#fff', r: 0.3 }, R.fleet, true)
    k.box(0.12, 0.13, 1.3, fx - 0.02 * e, 0.64, 0, BLACK); k.box(0.05, 0.05, 1.5, fx - 0.02 * e, 0.27, 0, DEEP)
    for (let i = 0; i < 7; i++) k.box(0.5, 0.025, 0.03, fx - 0.32 * e, 0.2, -0.66 + i * 0.22, DEEP)
    k.add(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10).rotateZ(Math.PI / 2).translate(fx - 0.09 * e, 0.98, 0.66), { c: '#e00503', e: e > 0 ? 0.12 : 0.6, f: e > 0 ? 0 : 2 }); k.add(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10).rotateZ(Math.PI / 2).translate(fx - 0.09 * e, 0.98, -0.66), { c: '#e00503', e: e > 0 ? 0.12 : 0.6, f: e > 0 ? 0 : 2 })
    k.add(new THREE.LatheGeometry([[0, 0], [0.09, 0.0], [0.125, 0.05], [0.13, 0.075], [0.115, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 18).rotateZ((-Math.PI / 2) * e).translate(fx - 0.01 * e, 1.08, 0), CHROME)
    k.add(new THREE.SphereGeometry(0.113, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28, 1).rotateZ((-Math.PI / 2) * e).translate(fx + 0.062 * e, 1.08, 0), e > 0 ? { c: '#fff0cf', e: 9 } : { c: '#2a2926', r: 0.1 })
  }
  k.rod([4.5, 1.62, 0.12], [4.52, 2.2, -0.14], 0.008, BLACK, 4)
  for (const s of [-1, 1]) { k.rod([4.3, 2.3, s * 0.93], [4.5, 2.26, s * 1.12], 0.01, BLACK, 5); k.soft(0.04, 0.24, 0.12, 4.5, 2.14, s * 1.13, BLACK, 0.015); k.card(0.33, 0.13, [0, 1.17, s * 1.004], s > 0 ? 'r' : 'l', { c: '#fff', r: 0.3 }, R.fleet, true); k.card(0.62, 0.11, [-3.5 * (s < 0 ? 1 : -1), 2.43, s * 1.012], s > 0 ? 'r' : 'l', { c: '#fff', e: 0.9 }, R.blind, true) }
  // thin gold lining on the panels
  for (const s of [-1, 1]) for (const [y0, y1, xs] of [[0.92, 1.4, [-2.96, -1.0, 1.0, 2.96]], [2.92, 3.3, [-3.98, -2.0, 0, 2.0, 3.98]]] as [number, number, number[]][]) for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i] + 0.07, b = xs[i + 1] - 0.07, l = b - a, m = (a + b) / 2, z = s * (sk.at(X(s, m), y0, 0.006)[2] * s)
    k.box(l, 0.012, 0.004, m, y0, z, line); k.box(l, 0.012, 0.004, m, y1, z, line); k.box(0.012, y1 - y0, 0.004, a, (y0 + y1) / 2, z, line); k.box(0.012, y1 - y0, 0.004, b, (y0 + y1) / 2, z, line)
  }
  // under the floor: the four-wheeled truck in the shadow of the skirts
  k.box(8.3, 0.3, 1.7, 0, 0.62, 0, DEEP); k.box(3.5, 0.2, 1.5, 0, 0.4, 0, { c: '#121214', r: 0.7 })
  for (const s of [-1, 1]) k.box(3.3, 0.14, 0.08, 0, 0.36, s * 0.78, { c: '#1a1a1c', r: 0.6, m: 0.3 })
  // on the roof: walk boards, the base, and the pole trailing to the wire
  for (const z of [-0.24, 0.24]) k.box(5.4, 0.03, 0.14, 0, 4.7, z, { c: '#3a342c', r: 0.8 })
  k.box(0.7, 0.1, 0.34, 0.2, 4.74, 0, BLACK); k.add(new THREE.CylinderGeometry(0.06, 0.13, 0.2, 8).translate(0.2, 4.87, 0), BLACK)
  for (const z of [-0.09, 0.09]) k.rod([0.55, 4.86, z], [-0.35, 4.99, z * 0.4], 0.02, { c: '#5a5d60', r: 0.4, m: 0.8 })
  k.rod([0.3, 4.93, 0], [-4.05, 5.55, 0], 0.022, { c: '#2a2c2e', r: 0.45, m: 0.6 }, 8); k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10).rotateX(Math.PI / 2).translate(-4.1, 5.57, 0), { c: '#a87a3c', r: 0.35, m: 0.9 })
  return { body: k, glass: g, seats, eye: new THREE.Vector3(3.42, 3.88, 0.26) }
}

// ---------------------------------------------------------------- the double-decker bus

const arch = (xs: number[], r: number, sill: number) => (x: number) => { let y = sill; for (const a of xs) { const d = Math.abs(x - a); if (d < r) y = Math.max(y, 0.48 + Math.sqrt(Math.max(0, r * r - d * d)) * 0.98) } return y }
/** Places to cut a side so that its wheel arches come out round. */
export const round = (sk: Skin, side: number, xs: number[], r: number) => xs.flatMap((a) => [...span(0, Math.PI, 14).map((q) => sk.x(side, a + Math.cos(q) * (r - 0.0005))), sk.x(side, a - r - 0.0005), sk.x(side, a + r + 0.0005)])
export const flares = (k: Kit, xs: number[], r: number, z: number, y: number, p: Paint) => {
  for (const a of xs) for (const s of [-1, 1]) {
    k.add(new THREE.TorusGeometry(r, 0.02, 5, 18, Math.PI).translate(a, y, s * z), p)
    k.add(new THREE.CylinderGeometry(r, r, 0.42, 16, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(-1, 1, 1).translate(a, y, s * (z - 0.21)), DEEP)
    k.add(new THREE.CircleGeometry(r, 16, 0, Math.PI).rotateY(s > 0 ? 0 : Math.PI).translate(a, y, s * (z - 0.42)), DEEP)
  }
}

export const BUS_AXLES = [3.35, -2.05, -3.36]
function bus(): Built {
  const k = new Kit(), g = new Kit()
  const sk = new Skin({ xf: (y) => 6 - 0.1 * ease((1.3 - y) / 1.2) - 0.42 * clamp((y - 2.7) / 1.6) ** 1.5, xr: () => -6, b: (y) => 1.25 - 0.05 * clamp((y - 2.2) / 2) ** 2, rf: 0.42, rr: 0.16, bow: 0.2, bowr: 0.05, y0: 1.2 })
  const low: Lit = { c: [0.86, 0.95, 1.0], y: 2.2 }, up: Lit = { c: [0.86, 0.95, 1.0], y: 4.12 }
  const red: Paint = { c: '#ffffff', r: 0.2, f: 1 }, cream: Paint = { c: '#b9b093', r: 0.24 }, gloss: Paint = { c: '#07080a', r: 0.08 }
  const inside = (l: Lit, c = '#b9bfc2'): Paint => ({ c, r: 0.5, room: l }), yellow = (l: Lit): Paint => ({ c: '#e8b51c', r: 0.35, room: l })
  const H = sk.half, X = (s: number, x: number) => sk.x(s, x), r = 0.6
  const doors: [number, number][] = [[4.3, 5.42], [-0.95, 0.4]]
  const sill = arch(BUS_AXLES, r, 0.3)
  // the skirt, with its arches; the doors reach down through it on the left
  const strip = (s: number, a: number, b: number) => {
    panel(k, sk, X(s, a), X(s, b), sill, 1.12, red, { cuts: round(sk, s, BUS_AXLES, r).filter((q) => Math.abs(q) > Math.abs(X(s, b)) && Math.abs(q) < Math.abs(X(s, a))) })
    panel(k, sk, X(s, a), X(s, b), 1.12, 1.2, { c: '#c9a34a', r: 0.3 }, { o: 0.003 }); panel(k, sk, X(s, a), X(s, b), 1.2, 1.3, cream, { t: 0.04, inner: inside(low) })
  }
  strip(1, -5.7, 5.42); strip(-1, -5.7, doors[1][0]); strip(-1, doors[1][1], doors[0][0])
  flares(k, BUS_AXLES, r, 1.245, 0.48, BLACK)
  // the front below the windscreen, and the back
  const front = X(1, 5.42)
  panel(k, sk, -front, front, 0.3, 0.62, { c: '#17181b', r: 0.4 }, { ys: 2 }); panel(k, sk, -front, front, 0.62, 1.16, red, { ys: 3 }); panel(k, sk, -front, front, 0.6, 0.635, CHROME, { o: 0.01 })
  for (const s of [-1, 1]) {
    const e = s * H, a = X(s, -5.7)
    panel(k, sk, a, e, 0.32, 1.2, red); panel(k, sk, a, e, 1.2, 2.2, cream); panel(k, sk, a, e, 2.2, 2.86, red); panel(k, sk, a, e, 3.8, 4.22, cream)
  }
  // between the decks and above
  for (const s of [-1, 1]) {
    panel(k, sk, s * 1.6, X(s, -5.7), 2.2, 2.86, red, { ys: 2, t: 0.05, inner: inside(low) }); panel(k, sk, s * 1.6, X(s, -5.7), 2.2, 2.24, { c: '#c9a34a', r: 0.3 }, { o: 0.004 }); panel(k, sk, s * 1.6, X(s, -5.7), 2.82, 2.86, { c: '#c9a34a', r: 0.3 }, { o: 0.004 })
    panel(k, sk, s * 1.2, X(s, -5.7), 3.8, 4.22, cream, { ys: 3, t: 0.05, inner: inside(up) })
    panel(k, sk, X(s, 2.9), X(s, -2.4), 2.26, 2.81, { c: '#fff', r: 0.25 }, { o: 0.008, uv: R.advert, rows: true })
  }
  panel(k, sk, -1.2, 1.2, 3.94, 4.22, cream, { ys: 2, t: 0.05, inner: inside(up) })
  roof(k, sk, 4.22, 4.4, cream, { n: 4, flat: 0.5 }); deck(k, sk, 4.16, inside({ ...up, y: 4.0 }, '#dfe3e4'), false); deck(k, sk, 2.42, inside(up, '#4a5058'), true); deck(k, sk, 2.3, inside({ ...low, y: 2.12 }, '#dfe3e4'), false); deck(k, sk, 0.42, inside(low, '#4a5058'), true, -0.05, -3.9, 5.7)
  // windows: long black-edged glass, a post now and then, small sliding tops
  const bay = (s: number, a: number, b: number, y0: number, y1: number, l: Lit, top: boolean) => {
    const p = [X(s, a), X(s, b)].sort((m, n) => m - n)
    pane(k, g, sk, p[0] + 0.02, p[1] - 0.02, y0, y1, gloss, 0.26, { w: 0.05, o: 0.004, t: 0.02, bar: top ? 0.74 : 0 })
    panel(k, sk, p[0] - 0.02, p[0] + 0.02, y0, y1, gloss, { t: 0.04, inner: inside(l, '#6d7377') }); panel(k, sk, p[1] - 0.02, p[1] + 0.02, y0, y1, gloss, { t: 0.04, inner: inside(l, '#6d7377') })
  }
  const run = (s: number, a: number, b: number, n: number, y0: number, y1: number, l: Lit) => { for (let i = 0; i < n; i++) bay(s, mix(a, b, i / n), mix(a, b, (i + 1) / n), y0, y1, l, i % 2 === 0) }
  run(1, -3.9, 5.05, 6, 1.3, 2.2, low); run(-1, -3.9, doors[1][0], 2, 1.3, 2.2, low); run(-1, doors[1][1], doors[0][0], 3, 1.3, 2.2, low)
  for (const s of [-1, 1]) { panel(k, sk, X(s, -5.7), X(s, -3.9), 1.3, 2.2, cream); for (let i = 0; i < 6; i++) panel(k, sk, X(s, -5.55), X(s, -4.3), 1.42 + i * 0.11, 1.46 + i * 0.11, BLACK, { o: 0.006 }); run(s, -5.6, 5.0, 7, 2.88, 3.78, up); panel(k, sk, X(s, -5.7), X(s, -5.6), 2.86, 3.8, cream) }
  // the two windscreens and the display between them, in one black surround
  const scr = X(1, 5.05)
  panel(k, sk, -scr, scr, 1.16, 1.26, gloss); panel(k, sk, -scr, scr, 2.2, 2.86, gloss, { ys: 2 }); panel(k, sk, -1.2, 1.2, 3.84, 3.94, gloss)
  pane(k, g, sk, -scr, scr, 1.24, 2.22, gloss, 0.12, { w: 0.045, o: 0.004, t: 0.02 }); pane(k, g, sk, -1.98, 1.98, 2.86, 3.86, gloss, 0.12, { w: 0.045, o: 0.004, t: 0.02 })
  for (const s of [-1, 1]) panel(k, sk, s * 1.98, X(s, 5.0), 2.86, 3.8, cream, { t: 0.05, inner: inside(up) })
  panel(k, sk, -0.9, 0.9, 2.35, 2.72, { c: '#fff', e: 3.2, r: 0.2 }, { o: 0.006, uv: R.bus, rows: true })
  k.card(0.46, 0.27, [-6.03, 2.5, 0], 'b', { c: '#fff', e: 2.8, r: 0.2 }, R.route, true)
  k.card(0.44, 0.24, [3.9, 2.05, -1.268], 'l', { c: '#fff', e: 2.8, r: 0.2 }, R.route, true)
  // doors: tall glass leaves
  for (const [a, b] of doors) for (let i = 0; i < 2; i++) {
    const p = [X(-1, mix(a, b, i / 2) + 0.015), X(-1, mix(a, b, (i + 1) / 2) - 0.015)]
    pane(k, g, sk, p[0], p[1], 0.36, 2.17, gloss, 0.16, { w: 0.06, o: -0.02, t: 0.035 })
    k.rod([(i ? mix(a, b, 0.55) : mix(a, b, 0.45)), 0.9, -1.2], [(i ? mix(a, b, 0.55) : mix(a, b, 0.45)), 1.75, -1.2], 0.014, yellow(low))
  }
  for (const [a, b] of doors) { panel(k, sk, X(-1, a), X(-1, b), 2.15, 2.22, gloss, { t: 0.04 }); panel(k, sk, X(-1, a), X(-1, b), 0.28, 0.36, BLACK, { t: 0.1 }) }
  // lamps, grille, wipers, mirrors, plates
  for (const s of [-1, 1]) {
    panel(k, sk, s * 0.82, s * 1.34, 0.72, 0.98, gloss, { o: 0.006 })
    for (const [q, e] of [[0.93, 7], [1.12, 2.2]]) k.add(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 16).rotateZ(-Math.PI / 2).rotateY(-s * (q > 1 ? 0.6 : 0.3)).translate(...sk.at(s * q, 0.85, 0.012)), { c: '#f4f6ff', e })
    k.add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 10).rotateZ(-Math.PI / 2).rotateY(-s * 0.9).translate(...sk.at(s * 1.28, 0.85, 0.012)), { c: '#ff9a1e', e: 0.5 })
    for (const [y, c, e, f] of [[1.52, '#e00503', 0.6, 2], [1.34, '#e00503', 0.45, 2], [1.16, '#d96a08', 0.25, 0]] as [number, string, number, number][]) k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 14).rotateZ(Math.PI / 2).translate(-6.0, y, s * 1.0), { c, e, f })
    k.rod([5.7, 2.42, s * 1.12], [6.12, 2.3, s * 1.42], 0.018, BLACK); k.soft(0.09, 0.42, 0.22, 6.12, 2.06, s * 1.44, BLACK, 0.03); k.card(0.18, 0.36, [6.07, 2.06, s * 1.44], 'b', { c: '#54606c', r: 0.03, m: 1 }, R.reg)
    k.rod([6.03, 1.28, s * 0.12], [5.98, 1.32, s * 0.86], 0.011, BLACK, 4)
    for (let i = 0; i < 6; i++) k.add(new THREE.BoxGeometry(0.06, 0.035, 0.012).translate(-4.6 + i * 1.75, 1.16, s * 1.252), { c: '#ff7a08', e: 0.5 })
  }
  for (let i = 0; i < 4; i++) k.box(0.02, 0.03, 0.95, 6.005, 0.95 - i * 0.055, 0, BLACK)
  k.card(0.52, 0.12, [6.0, 0.45, 0], 'f', { c: '#fff', e: 0.35, f: -1 }, R.white, true); k.card(0.52, 0.12, [-6.02, 0.6, 0], 'b', { c: '#fff', e: 0.35, f: -1 }, R.yellow, true)
  k.box(0.03, 0.75, 1.9, -5.99, 0.95, 0, { c: '#c4c4c4', r: 0.4, f: 1 }); for (let i = 0; i < 9; i++) k.box(0.02, 0.03, 1.7, -6.015, 0.7 + i * 0.065, 0, BLACK)
  pane(k, g, sk, H - 0.86, H - 0.001, 2.92, 3.72, gloss, 0.3, { w: 0.04, o: 0.006, t: 0.02 }); pane(k, g, sk, -H + 0.001, -H + 0.86, 2.92, 3.72, gloss, 0.3, { w: 0.04, o: 0.006, t: 0.02 })
  for (const s of [-1, 1]) { panel(k, sk, X(s, -5.7), s * (H - 0.86), 2.86, 3.8, cream); panel(k, sk, s * (H - 0.86), s * H, 2.86, 2.92, cream); panel(k, sk, s * (H - 0.86), s * H, 3.72, 3.8, cream) }
  for (const [a, b, c, d] of [[1.36, 1.372, -0.86, 0.86], [2.16, 2.172, -0.86, 0.86]]) k.box(0.006, b - a, d - c, -6.0, (a + b) / 2, 0, BLACK)
  for (const z of [-0.86, 0.86]) k.box(0.006, 0.8, 0.012, -5.975, 1.766, z, BLACK)
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) if (s > 0 || Math.abs(-4.4 + i * 1.35 + 0.3) > 1) panel(k, sk, X(s, -4.4 + i * 1.35) - 0.004, X(s, -4.4 + i * 1.35) + 0.004, 1.0, 1.12, { c: '#22060a', r: 0.9 }, { o: 0.002 })
  // inside
  const seats: V3[] = []
  const seat = (x: number, y: number, z: number, l: Lit) => {
    const c = { c: '#22304f', r: 0.7, room: l }
    k.soft(0.4, 0.09, 0.84, x, y + 0.42, z, c, 0.03); k.soft(0.08, 0.62, 0.84, x - 0.22, y + 0.74, z, c, 0.03, 0.12); k.box(0.05, 0.4, 0.5, x, y + 0.2, z, inside(l, '#30353a'))
    k.rod([x - 0.27, y + 1.06, z - Math.sign(z) * 0.4], [x - 0.27, y + 1.06, z + Math.sign(z) * 0.3], 0.017, yellow(l), 5)
  }
  for (let i = 0; i < 11; i++) for (const z of [-0.72, 0.72]) { const x = 4.5 - i * 0.86; if (z > 0 && i > 0 && i < 3) continue; seat(x, 2.42, z, up); if ((i * 7 + (z > 0 ? 3 : 0)) % 5 < 2) seats.push([x + 0.02, 2.89, z + (i % 2 ? 0.2 : -0.18)]) }
  for (let i = 0; i < 6; i++) for (const z of [-0.72, 0.72]) { const x = 2.4 - i * 0.92; if (z < 0 && x < 0.7 && x > -1.3) continue; seat(x, 0.42 + (x < -1 ? 0.3 : 0), z, low); if ((i * 5 + (z > 0 ? 1 : 0)) % 4 < 2) seats.push([x + 0.02, 0.89 + (x < -1 ? 0.3 : 0), z + 0.1]) }
  for (const x of [2.9, 0.55, -1.1, 4.2]) { k.rod([x, 0.42, -0.38], [x, 2.3, -0.38], 0.018, yellow(low)); k.rod([x, 2.42, 0.32], [x, 4.16, 0.32], 0.016, yellow(up)) }
  for (const y of [2.27, 4.13]) for (const z of [-0.5, 0.5]) for (let i = 0; i < 5; i++) k.box(1.5, 0.02, 0.09, -4 + i * 2.05, y, z, { c: '#eaf4ff', e: 2.6 })
  k.box(0.35, 0.75, 1.9, 5.45, 0.8, 0.1, inside(low, '#1a1d20')); k.box(0.05, 1.7, 0.95, 4.35, 1.25, 0.62, inside(low, '#30353a')); k.add(new THREE.TorusGeometry(0.23, 0.018, 6, 18).rotateX(Math.PI / 2).rotateZ(-0.35).translate(5.12, 1.27, 0.55), inside(low, '#0c0d0f')); seats.push([4.68, 0.98, 0.55])
  k.box(0.05, 1.0, 1.5, -3.9, 1.6, 0, inside(low, '#6d7377')); k.rod([5.45, 3.2, -0.95], [5.45, 3.2, 0.95], 0.018, yellow(up))
  k.box(11, 0.3, 2.0, -0.2, 0.36, 0, DEEP)
  return { body: k, glass: g, seats }
}

// ---------------------------------------------------------------- the light bus

export const MINI_AXLES = [2.32, -1.6]
function minibus(): Built {
  const k = new Kit(), g = new Kit()
  const sk = new Skin({ xf: (y) => 3.5 - 0.06 * ease((0.7 - y) / 0.4) - 0.62 * clamp((y - 1.1) / 1.3) ** 1.25, xr: (y) => -3.5 + 0.1 * clamp((y - 1.2) / 1.2), b: (y) => 1.03 - 0.09 * clamp((y - 1.2) / 1.2) ** 1.5 - 0.02 * clamp((0.7 - y) / 0.4), rf: 0.34, rr: 0.18, bow: 0.16, bowr: 0.05, y0: 1.0 })
  const lit: Lit = { c: [1.0, 0.97, 0.86], y: 2.3 }
  const cream: Paint = { c: '#c0b698', r: 0.26 }, coat: Paint = { c: '#ffffff', r: 0.24, f: 1 }, seal: Paint = { c: '#0a0b0c', r: 0.35 }
  const inside = (c = '#a9a89c'): Paint => ({ c, r: 0.55, room: lit })
  const H = sk.half, X = (s: number, x: number) => sk.x(s, x), r = 0.47, dr: [number, number] = [0.78, 1.55]
  const sill = arch(MINI_AXLES, r, 0.34), low = (x: number) => sill(x) - (sill(x) > 0.4 ? 0.1 : 0)
  const strip = (s: number, a: number, b: number) => {
    const cuts = round(sk, s, MINI_AXLES, r).filter((q) => Math.abs(q) > Math.abs(X(s, b)) && Math.abs(q) < Math.abs(X(s, a)))
    panel(k, sk, X(s, a), X(s, b), low, 1.0, cream, { cuts, ys: 2 }); panel(k, sk, X(s, a), X(s, b), 1.0, 1.08, coat, { o: 0.003 }); panel(k, sk, X(s, a), X(s, b), 1.08, 1.32, cream, { t: 0.04, inner: inside() })
  }
  const nose = 2.95
  strip(1, -3.2, nose); strip(-1, -3.2, dr[0]); strip(-1, dr[1], nose)
  flares(k, MINI_AXLES, r, 1.01, 0.38, BLACK)
  const F = X(1, nose)
  panel(k, sk, -F, F, 0.34, 0.62, { c: '#b9b199', r: 0.35 }, { ys: 2, o: 0.03 }); panel(k, sk, -F, F, 0.62, 1.2, cream, { ys: 3 }); panel(k, sk, -F, F, 0.6, 0.63, BLACK, { o: 0.034 }); panel(k, sk, -1.24, 1.24, 1.2, 1.26, seal); panel(k, sk, -F, F, 1.0, 1.08, coat, { o: 0.003 })
  for (const s of [-1, 1]) { panel(k, sk, X(s, -3.2), s * H, 0.4, 1.3, cream, { ys: 2 }); panel(k, sk, X(s, -3.2), s * H, 0.4, 0.58, { c: '#b9b199', r: 0.35 }, { o: 0.05 }); panel(k, sk, X(s, -3.2), s * H, 1.3, 2.14, cream, { ys: 2 }) }
  // the coloured roof comes down to the tops of the windows
  panel(k, sk, -H, H, 2.14, 2.42, coat, { ys: 3, t: 0.05, inner: inside() }); roof(k, sk, 2.42, 2.58, coat, { n: 5, flat: 0.55 })
  panel(k, sk, -H, H, 2.12, 2.15, seal, { o: 0.012 })
  const win = (s: number, a: number, b: number, bar = 0) => { const p = [X(s, a), X(s, b)].sort((m, n) => m - n); pane(k, g, sk, p[0] + 0.03, p[1] - 0.03, 1.32, 2.14, seal, 0.2, { w: 0.035, o: -0.004, t: 0.025, bar: 0 }); for (const q of p) panel(k, sk, q - 0.03, q + 0.03, 1.32, 2.14, cream, { t: 0.04, inner: inside() }); if (bar) panel(k, sk, (p[0] + p[1]) / 2 - 0.02, (p[0] + p[1]) / 2 + 0.02, 1.35, 2.11, { c: '#8f9296', r: 0.3, m: 0.7 }, { o: 0.0, t: 0.02 }) }
  for (const s of [-1, 1]) { for (const [a, b] of [[-3.15, -2.2], [-2.2, -1.22], [-1.22, -0.24], [-0.24, 0.74]]) win(s, a, b, 1); if (s > 0) win(s, 0.74, 1.6, 1); win(s, 1.6, 2.68) }
  pane(k, g, sk, -1.24, 1.24, 1.24, 2.14, seal, 0.1, { w: 0.04, o: 0.0, t: 0.02 })
  for (const s of [-1, 1]) { panel(k, sk, s * 1.24, X(s, 2.68), 1.2, 2.14, cream, { t: 0.05, inner: inside() }) }
  // the folding door behind the front wheel
  for (let i = 0; i < 2; i++) { const p = [X(-1, mix(dr[0], dr[1], i / 2) + 0.01), X(-1, mix(dr[0], dr[1], (i + 1) / 2) - 0.01)]; pane(k, g, sk, p[0], p[1], 0.44, 2.12, { ...cream, c: '#c4bb9e' }, 0.16, { w: 0.055, o: -0.012, t: 0.03, bar: 0.42 }) }
  k.box(dr[1] - dr[0], 0.05, 0.25, (dr[0] + dr[1]) / 2, 0.4, -0.9, BLACK)
  // the lit box over the windscreen, the route in it, lamps, grille, plates, mirrors
  k.soft(0.2, 0.27, 1.26, 2.55, 2.66, 0, coat, 0.04); k.card(1.16, 0.2, [2.655, 2.665, 0], 'f', { c: '#fff', e: 1.35, r: 0.3 }, R.light); k.card(1.16, 0.2, [2.445, 2.665, 0], 'b', { c: '#fff', e: 0.9, r: 0.3 }, R.light)
  k.box(0.02, 0.25, 0.42, 3.0, 1.99, -0.42, BLACK); k.card(0.38, 0.215, [3.015, 1.99, -0.42], 'f', { c: '#fff', e: 2.8 }, R.route, true); k.card(0.3, 0.15, [3.18, 1.38, -0.5], 'f', { c: '#fff', e: 0.9 }, R.card)
  for (const s of [-1, 1]) {
    panel(k, sk, s * 0.62, s * 1.12, 0.78, 0.99, { c: '#3b3d40', r: 0.12, m: 0.4 }, { o: 0.008 }); panel(k, sk, s * 0.67, s * 0.9, 0.81, 0.96, { c: '#fff2d6', e: 6 }, { o: 0.014 }); panel(k, sk, s * 0.96, s * 1.1, 0.81, 0.96, { c: '#d96a08', e: 0.25, f: 4 }, { o: 0.014 })
    k.box(0.03, 0.34, 0.13, -3.49, 1.02, s * 0.88, { c: '#e00503', e: 0.5, f: 2 }); k.box(0.03, 0.1, 0.13, -3.49, 0.77, s * 0.88, { c: '#d96a08', e: 0.25, f: 4 })
    k.rod([2.9, 2.0, s * 0.95], [3.2, 1.96, s * 1.2], 0.014, BLACK); k.soft(0.06, 0.32, 0.17, 3.2, 1.76, s * 1.22, BLACK, 0.025)
    k.rod([3.28, 1.26, s * 0.08], [3.2, 1.33, s * 0.7], 0.009, BLACK, 4)
    k.box(0.05, 0.03, 0.012, 0.2, 0.9, s * 1.032, { c: '#ff7a08', e: 0.5 })
  }
  panel(k, sk, -0.5, 0.5, 0.8, 0.97, { c: '#17181a', r: 0.3 }, { o: 0.006 }); for (let i = 0; i < 3; i++) panel(k, sk, -0.5, 0.5, 0.825 + i * 0.05, 0.84 + i * 0.05, CHROME, { o: 0.014 })
  k.card(0.46, 0.115, [3.51, 0.48, 0], 'f', { c: '#fff', e: 0.35, f: -1 }, R.white, true); k.card(0.46, 0.115, [-3.53, 0.78, 0], 'b', { c: '#fff', e: 0.35, f: -1 }, R.yellow, true)
  pane(k, g, sk, H - 0.72, H - 0.001, 1.36, 2.08, seal, 0.25, { w: 0.03, o: 0.008, t: 0.02 }); pane(k, g, sk, -H + 0.001, -H + 0.72, 1.36, 2.08, seal, 0.25, { w: 0.03, o: 0.008, t: 0.02 })
  k.box(0.012, 1.6, 0.012, -3.5, 1.3, 0, seal)
  // inside: high-backed seats, one lamp down the middle
  deck(k, sk, 0.62, inside('#3b3d3f'), true); deck(k, sk, 2.4, { ...inside('#e8e3cf'), room: { ...lit, y: 2.2 } }, false); k.box(4.4, 0.02, 0.1, -0.6, 2.37, 0, { c: '#fff3d8', e: 3.2 })
  const seats: V3[] = []
  for (let i = 0; i < 5; i++) for (const z of [-0.6, 0.48]) {
    const x = 0.45 - i * 0.82, w = z < 0 ? 0.44 : 0.86
    if (z < 0 && x > 0.2) continue
    k.soft(0.42, 0.12, w, x, 1.02, z, inside('#7c2f2a'), 0.04); k.soft(0.1, 0.72, w, x - 0.24, 1.4, z, inside('#7c2f2a'), 0.04, 0.14); k.box(0.3, 0.36, 0.06, x, 0.8, z, inside('#26282a'))
    if ((i * 3 + (z > 0 ? 1 : 0)) % 3 < 2) seats.push([x, 1.07, z + (z > 0 ? 0.18 : 0)])
  }
  k.box(0.4, 0.34, 1.7, 2.75, 1.14, 0, inside('#202224')); k.add(new THREE.TorusGeometry(0.2, 0.016, 6, 16).rotateX(Math.PI / 2).rotateZ(-0.5).translate(2.45, 1.36, 0.45), inside('#0c0d0f')); k.soft(0.1, 0.75, 0.46, 1.72, 1.45, 0.45, inside('#4a2522'), 0.04, 0.12); seats.push([1.98, 1.02, 0.45])
  k.box(6.6, 0.25, 1.6, 0, 0.45, 0, DEEP)
  return { body: k, glass: g, seats }
}

// ---------------------------------------------------------------- the taxi

export const TAXI_AXLES = [1.5, -1.285]
/** A Crown Comfort: 4.695 m by 1.695 m, upright and square, as they have been for thirty years. */
function taxi(): Built {
  const k = new Kit(), g = new Kit()
  const wide = (y: number) => 0.8475 - 0.045 * clamp((y - 0.62) / 0.36) ** 2 - 0.05 * clamp((0.5 - y) / 0.3) ** 2
  const sk = new Skin({ xf: (y) => 2.33 - 0.05 * clamp((y - 0.55) / 0.3) ** 2 - 0.05 * clamp((0.4 - y) / 0.2), xr: (y) => -2.33 + 0.05 * clamp((y - 0.7) / 0.3) ** 2, b: wide, rf: 0.17, rr: 0.15, bow: 0.1, bowr: 0.06, y0: 0.6 })
  const lit: Lit = { c: [0.72, 0.42, 0.17], y: 1.42 }
  const red: Paint = { c: '#7c070b', r: 0.16 }, silver: Paint = { c: '#a9acad', r: 0.26, m: 0.15 }, seal: Paint = { c: '#0a0b0c', r: 0.4 }
  const inside = (c: string): Paint => ({ c, r: 0.7, room: lit })
  const H = sk.half, X = (s: number, x: number) => sk.x(s, x), r = 0.355
  const belt = (x: number) => (x > 0.95 ? mix(0.93, 0.79, clamp((x - 0.95) / 1.38) ** 1.3) : x < -1.7 ? mix(0.955, 0.93, clamp((-1.7 - x) / 0.63)) : mix(0.955, 0.93, clamp((x + 1.7) / 2.65)))
  const open = (x: number) => { let y = 0.235; for (const a of TAXI_AXLES) { const d = Math.abs(x - a); if (d < r) y = Math.max(y, 0.31 + Math.sqrt(r * r - d * d) * 0.95) } return y }
  for (const s of [-1, 1]) panel(k, sk, X(s, 1.98), X(s, -2.05), open, belt, red, { ys: 5, cuts: [...round(sk, s, TAXI_AXLES, r), ...span(-1.7, 1.7, 6).map((x) => X(s, x))] })
  const F = X(1, 1.98), B = X(1, -2.05)
  panel(k, sk, -F, F, 0.6, belt, red, { ys: 3 }); for (const s of [-1, 1]) panel(k, sk, s * B, s * H, 0.6, belt, red, { ys: 3 })
  // bumpers: painted, with a black strip, and black below
  const bump = (a: number, b: number) => { panel(k, sk, a, b, 0.36, 0.585, red, { o: 0.055, t: 0.06, ys: 2 }); panel(k, sk, a, b, 0.455, 0.505, BLACK, { o: 0.066, t: 0.012 }); panel(k, sk, a, b, 0.2, 0.36, { c: '#0f1012', r: 0.5 }, { o: 0.02, t: 0.03 }) }
  bump(-F, F); bump(B, H); bump(-H, -B)
  flares(k, TAXI_AXLES, r, 0.8, 0.31, red)
  // bonnet, scuttle and boot lid: each a shallow arch from side to side
  const lid = (x0: number, x1: number, end: number) => {
    const edge = (z: number, y: number) => { const b = wide(y), q = Math.abs(z), rr = end > 0 ? 0.17 : 0.15, c = Math.max(0, q - (b - rr)); return (end > 0 ? sk.p.xf(y) - 0.1 * (z / b) ** 2 : -sk.p.xr(y) - 0.06 * (z / b) ** 2) - (rr - Math.sqrt(Math.max(0, rr * rr - c * c))) }
    k.add(grid(span(1, -1, 14), span(0, 1, 7), (v, t) => {
      const tip = end * edge(v * wide(belt(x1)), belt(x1)), x = mix(x0, tip, t), y = belt(x), up = 0.035 * (1 - v ** 2) * (1 - 0.7 * t ** 4) - 0.012 * t ** 6 + (Math.abs(v) < 0.62 ? 0.006 : 0)
      return [x, y + up, v * wide(y)]
    }), red)
    if (end < 0) flip(k)
  }
  lid(0.9, 2.3, 1); lid(-1.62, -2.3, -1)
  for (const s of [-1, 1]) { k.add(grid([0, 1], span(0.95, 2.18, 6), (u, x) => [x, belt(x) + 0.026, s * (0.6 + u * 0.008)]), seal); k.box(0.012, 0.006, 1.15, -1.78, 0.972, 0, seal) }
  // the glasshouse: base and top of each pillar, leaning in
  const y0 = 0.945, y1 = 1.435, lean = (y: number) => mix(0.79, 0.625, clamp((y - y0) / (y1 - y0)))
  const wall = (pts: [number, number][], holes: [number, number][][], kit: Kit, p: Paint, o: number, inward = false) => {
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
      for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))))
      const q = new THREE.ShapeGeometry(sh), a = q.getAttribute('position')
      for (let i = 0; i < a.count; i++) a.setZ(i, s * (lean(a.getY(i)) + o))
      if (s < 0 !== inward) { const ix = q.index!; for (let i = 0; i < ix.count; i += 3) { const m = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, m) } }
      q.computeVertexNormals()
      kit.add(q, p)
    }
  }
  const side: [number, number][] = [[1.0, 0.93], [0.33, 1.44], [-1.2, 1.445], [-1.7, 0.95]]
  const w1: [number, number][] = [[0.76, 0.965], [0.24, 1.38], [-0.21, 1.388], [-0.21, 0.965]], w2: [number, number][] = [[-0.3, 0.965], [-0.3, 1.388], [-0.95, 1.388], [-0.95, 0.965]], w3: [number, number][] = [[-1.02, 0.965], [-1.02, 1.388], [-1.13, 1.38], [-1.42, 0.985]]
  wall(side, [w1, w2, w3], k, red, 0); wall(side, [w1, w2, w3], k, inside('#5a4c3e'), -0.03, true)
  const grow = (w: [number, number][], d: number) => { const cx = w.reduce((a, p) => a + p[0], 0) / w.length, cy = w.reduce((a, p) => a + p[1], 0) / w.length; return w.map(([x, y]): [number, number] => [x + Math.sign(cx - x) * d, y + Math.sign(cy - y) * d]) }
  for (const w of [w1, w2, w3]) { wall(w, [grow(w, 0.018)], k, seal, 0.004); wall(w, [], g, { c: '#fff', e: 0.16 }, -0.006) }
  const screen = (bx: number, tx: number, bw: number, tw: number, bow: number): P => (u, v) => [mix(bx, tx, v) - Math.sign(bx) * bow * u * u, mix(0.94, 1.445, v), u * mix(bw, tw, v)]
  const across = (s: P, kit: Kit, p: Paint, us: number[], vs: number[], o = 0) => { const q = grid(us, vs, (u, v) => { const a = s(u, v); return [a[0] + o, a[1] + Math.abs(o) * 0.8, a[2]] }); kit.add(q, p) }
  const ws = screen(1.06, 0.36, 0.795, 0.632, 0.07), rs = screen(-1.75, -1.23, 0.795, 0.632, 0.05)
  across(ws, g, { c: '#fff', e: 0.1 }, span(-1, 1, 6), [0, 1]); across((u, v) => rs(-u, v), g, { c: '#fff', e: 0.24 }, span(-1, 1, 6), [0, 1])
  for (const [s, o] of [[ws, 0.006], [rs, -0.006]] as [P, number][]) { const q: P = o > 0 ? s : (u, v) => s(-u, v); for (const [a, b, c, d] of [[-1, 1, 0, 0.07], [-1, 1, 0.94, 1], [-1, -0.955, 0, 1], [0.955, 1, 0, 1]]) across(q, k, seal, b - a > 1 ? span(a, b, 6) : [a, b], [c, d], o) }
  // the silver roof, a gutter round it
  const top = (z: number, x: number): V3 => [x, 1.44 + 0.072 * Math.sqrt(Math.max(0, 1 - Math.abs(z) ** 3)) * (0.62 + 0.38 * Math.sqrt(Math.max(0, 1 - Math.abs((x + 0.43) / 0.81) ** 3))), z * mix(0.63, 0.615, Math.abs(x + 0.43) / 0.8)]
  k.add(grid(span(1, -1, 14), span(-1.235, 0.37, 8), top), silver)
  for (const s of [-1, 1]) k.rod([0.37, 1.442, s * 0.622], [-1.235, 1.445, s * 0.622], 0.011, seal)
  k.box(0.02, 0.02, 1.2, 0.365, 1.443, 0, silver); k.box(0.02, 0.02, 1.2, -1.23, 1.446, 0, silver)
  // the lit sign on it
  k.soft(0.17, 0.035, 0.6, -0.12, 1.515, 0, BLACK, 0.012)
  k.add(new THREE.CylinderGeometry(0.062, 0.095, 0.15, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 4.0).translate(-0.12, 1.605, 0), { c: '#ffeec4', e: 1.5 })
  k.card(0.44, 0.115, [-0.12 + 0.0585, 1.605, 0], 'f', { c: '#fff', e: 1.5 }, R.taxi, false, 0.153); k.card(0.44, 0.115, [-0.12 - 0.0585, 1.605, 0], 'b', { c: '#fff', e: 1.5 }, R.taxi, false, 0.153)
  // face: grille between square lamps, amber at the corners
  panel(k, sk, -0.42, 0.42, 0.615, 0.765, CHROME, { o: 0.012, t: 0.02 }); panel(k, sk, -0.4, 0.4, 0.63, 0.75, { c: '#08090a', r: 0.5 }, { o: 0.016 }); for (let i = 0; i < 4; i++) panel(k, sk, -0.4, 0.4, 0.645 + i * 0.027, 0.655 + i * 0.027, CHROME, { o: 0.024 })
  k.box(0.02, 0.05, 0.075, 2.325, 0.69, 0, CHROME)
  for (const s of [-1, 1]) {
    panel(k, sk, s * 0.435, s * 0.7, 0.615, 0.765, CHROME, { o: 0.01 }); panel(k, sk, s * 0.45, s * 0.685, 0.628, 0.752, { c: '#fff1d2', e: 5.5 }, { o: 0.016 })
    panel(k, sk, s * 0.71, s * 0.95, 0.615, 0.765, { c: '#c75a06', e: 0.22, r: 0.1, f: 4 }, { o: 0.01 })
    // tail: red outside, amber, then clear towards the plate
    panel(k, sk, s * (H - 0.8), s * (H - 0.52), 0.68, 0.86, { c: '#e00503', e: 0.5, f: 2, r: 0.1 }, { o: 0.012 }); panel(k, sk, s * (H - 1.0), s * (H - 0.8), 0.68, 0.86, { c: '#b80403', e: 0.4, f: 2, r: 0.1 }, { o: 0.012 }); panel(k, sk, s * (H - 0.52), s * (H - 0.4), 0.77, 0.86, { c: '#ff8a12', e: 0.3, r: 0.1 }, { o: 0.012 }); panel(k, sk, s * (H - 0.52), s * (H - 0.4), 0.68, 0.77, { c: '#d9d9d9', e: 0.12, r: 0.1 }, { o: 0.012 })
    // seams, handles, the black strip along the doors, mirrors, the roundel
    for (const [a, b, lo] of [[0.93, 0.93, 0.3], [-0.255, -0.255, 0.27]]) panel(k, sk, X(s, a) - 0.004, X(s, b) + 0.004, lo, 0.93, { c: '#1a0304', r: 0.9 }, { o: 0.002, ys: 3 })
    panel(k, sk, X(s, -1.0) - 0.004, X(s, -1.0) + 0.004, 0.62, 0.95, { c: '#1a0304', r: 0.9 }, { o: 0.002, ys: 2 }); panel(k, sk, X(s, 0.93), X(s, -0.93), 0.262, 0.27, { c: '#1a0304', r: 0.9 }, { o: 0.003 })
    panel(k, sk, X(s, 1.12), X(s, -0.92), 0.53, 0.585, BLACK, { o: 0.012, t: 0.014 }); panel(k, sk, X(s, -1.65), X(s, -2.05), 0.53, 0.585, BLACK, { o: 0.012, t: 0.014 }); panel(k, sk, X(s, 1.87), X(s, 1.98), 0.53, 0.585, BLACK, { o: 0.012, t: 0.014 })
    for (const x of [-0.12, -0.86]) k.soft(0.19, 0.032, 0.035, x, 0.835, s * 0.838, CHROME, 0.01)
    k.soft(0.09, 0.13, 0.2, 0.72, 1.025, s * 0.93, red, 0.03); k.card(0.16, 0.1, [0.672, 1.028, s * 0.93], 'b', { c: '#54606c', r: 0.03, m: 1 }, R.reg); k.box(0.05, 0.05, 0.06, 0.74, 0.98, s * 0.81, BLACK)
    k.add(new THREE.CircleGeometry(0.115, 20).rotateY(s > 0 ? 0 : Math.PI).translate(0.36, 0.735, s * 0.852), { c: '#ddd', r: 0.3 }, R.round)
    panel(k, sk, X(s, 0.95), X(s, -0.9), 0.2, 0.25, { c: '#0f1012', r: 0.5 }, { o: -0.01 })
  }
  k.card(0.42, 0.105, [2.41, 0.475, 0], 'f', { c: '#fff', e: 0.35, f: -1 }, R.white, true); k.card(0.42, 0.105, [-2.335, 0.765, 0], 'b', { c: '#fff', e: 0.4, f: -1 }, R.yellow, true)
  k.box(0.02, 0.03, 0.5, -2.33, 0.845, 0, CHROME); for (const s of [-1, 1]) k.rod([1.13, 0.968, s * 0.05 + 0.12], [0.93, 1.03, s * 0.05 + 0.12 - 0.5], 0.007, BLACK, 4)
  k.rod([-1.95, 0.32, 0.45], [-2.4, 0.27, 0.45], 0.025, CHROME, 7); k.rod([1.25, 0.93, 0.72], [0.95, 1.55, 0.7], 0.004, CHROME, 4)
  // inside: bench seats, dashboard, wheel on the right, the flag lit red, a small warm lamp
  k.add(grid([0.75, -0.75], [-1.65, 1.15], (z, x) => [x, 0.36, z]), inside('#241d18')); k.add(grid([-0.6, 0.6], [-1.2, 0.33], (z, x) => [x, 1.432, z]), { ...inside('#b9aa92'), room: { ...lit, y: 1.3 } })
  for (const s of [-1, 1]) k.box(2.1, 0.55, 0.03, -0.1, 0.67, s * 0.75, inside('#5b4632'))
  k.soft(0.42, 0.24, 1.44, 0.9, 0.86, 0, inside('#1c1a19'), 0.06); k.add(new THREE.TorusGeometry(0.19, 0.015, 6, 18).rotateY(Math.PI / 2).rotateZ(-0.5).translate(0.6, 0.93, 0.36), inside('#0b0b0b'))
  for (const z of [-0.36, 0.36]) { k.soft(0.5, 0.16, 0.54, 0.15, 0.6, z, inside('#6a5a4a'), 0.05); k.soft(0.13, 0.6, 0.52, -0.16, 0.88, z, inside('#6a5a4a'), 0.05, 0.18); k.soft(0.09, 0.15, 0.26, -0.24, 1.23, z, inside('#6a5a4a'), 0.04, 0.12) }
  k.soft(0.5, 0.18, 1.36, -0.95, 0.6, 0, inside('#6a5a4a'), 0.05); k.soft(0.15, 0.6, 1.36, -1.28, 0.88, 0, inside('#6a5a4a'), 0.05, 0.22); k.box(0.42, 0.03, 1.3, -1.5, 0.95, 0, inside('#2a2420'))
  k.box(0.02, 0.105, 0.14, 0.875, 1.075, -0.3, BLACK); k.card(0.125, 0.095, [0.887, 1.075, -0.3], 'f', { c: '#fff', e: 3 }, R.hire); k.box(0.03, 0.055, 0.1, 0.77, 1.03, 0.0, { c: '#ff3a1c', e: 0.9 })
  k.box(0.16, 0.012, 0.1, -0.2, 1.424, 0, { c: '#ffb668', e: 4 }); k.box(0.03, 0.05, 0.2, 0.42, 1.36, 0, inside('#15130f'))
  k.box(3.9, 0.12, 1.3, 0, 0.28, 0, DEEP); k.box(0.7, 0.3, 1.2, 1.5, 0.55, 0, DEEP); k.box(0.7, 0.3, 1.2, -1.6, 0.55, 0, DEEP)
  return { body: k, glass: g, seats: [[0.12, 0.66, 0.36], [-0.98, 0.68, -0.34]] }
}
/** Turn the last part added inside out. */
function flip(k: Kit) {
  const g = k.parts[k.parts.length - 1]
  for (const a of Object.values(g.attributes)) {
    const n = a.itemSize, d = a.array as Float32Array
    for (let i = 0; i < d.length; i += n * 3) for (let j = 0; j < n; j++) { const t = d[i + n + j]; d[i + n + j] = d[i + 2 * n + j]; d[i + 2 * n + j] = t }
  }
  const n = g.getAttribute('normal').array as Float32Array
  for (let i = 0; i < n.length; i++) n[i] *= -1
}

// ---------------------------------------------------------------- light

/** What a shiny side sees at night as it drives: shop fronts and signs on both sides, worked out from
 * where it is, so they slide along the paint. */
const STREET = /* glsl */ `
  float tH( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ); }
  vec3 tHue( float h ) { return h < 0.34 ? vec3( 1.0, 0.72, 0.42 ) : h < 0.56 ? vec3( 0.85, 0.93, 1.0 ) : h < 0.7 ? vec3( 1.0, 0.18, 0.2 ) : h < 0.82 ? vec3( 0.2, 0.75, 1.0 ) : h < 0.92 ? vec3( 0.25, 1.0, 0.55 ) : vec3( 1.0, 0.3, 0.75 ); }
  float tBand( float x, float a, float b, float w ) { return smoothstep( a - w, a + w, x ) * ( 1.0 - smoothstep( b - w, b + w, x ) ); }
  vec3 tStreet( vec3 p, vec3 r, float rough ) {
    float s = r.z < 0.0 ? -1.0 : 1.0, t = ( 10.0 - s * p.z ) / max( abs( r.z ), 0.03 );
    vec3 h = p + r * t; float wet = 1.0;
    if ( h.y < 0.0 ) { h.y = - h.y; wet = 0.3; }
    float w = 0.05 + rough * 1.5 + t * 0.008;
    float q = h.x / 4.4 + s * 0.31, id = floor( q ), f = fract( q ), a = tH( vec2( id, s ) );
    vec3 c = tHue( a * 0.6 ) * tBand( f, 0.08, 0.9, w * 0.25 ) * tBand( h.y, 0.5, 3.0, w ) * ( 0.35 + 0.75 * tH( vec2( id, s + 7.0 ) ) ) * step( 0.18, a );
    c += tHue( tH( vec2( id, s + 3.0 ) ) ) * tBand( f, 0.1 + 0.3 * a, 0.62 + 0.3 * a, w * 0.3 ) * tBand( h.y, 3.3 + a, 4.0 + a * 1.4, w ) * 1.15;
    float v = h.x / 3.1 + s * 0.57, vi = floor( v ), vh = tH( vec2( vi, s + 11.0 ) ); // tubes on tall signs
    c += tHue( 0.5 + 0.5 * tH( vec2( vi, s + 5.0 ) ) ) * step( 0.42, vh ) * tBand( fract( v ), 0.25, 0.62, w * 0.3 ) * tBand( h.y, 5.2 + vh * 2.0, 9.0 + vh * 4.0, w * 2.0 ) * 1.5;
    vec2 g = vec2( h.x / 2.3, h.y / 3.1 ), i = floor( g ), e = fract( g );
    c += vec3( 1.0, 0.78, 0.5 ) * step( 0.68, tH( i + s ) ) * tBand( e.x, 0.2, 0.75, w * 0.3 ) * tBand( e.y, 0.25, 0.75, w * 0.3 ) * step( 5.5, h.y ) * 0.3 * smoothstep( 40.0, 10.0, h.y );
    return ( c * exp( - abs( h.x - p.x ) * 0.035 ) + vec3( 0.018, 0.02, 0.032 ) ) * wet;
  }
  /** soft light from the shops, the lamps overhead and the wet road */
  vec3 tSoft( vec3 p, vec3 n ) {
    float L = 0.55 + 0.45 * cos( p.x * 0.349 ), k = 0.5 + 0.5 * sin( p.x * 0.23 + ( n.z < 0.0 ? 1.7 : 0.0 ) );
    vec3 side = mix( vec3( 1.0, 0.70, 0.42 ), vec3( 0.72, 0.82, 1.0 ), k * 0.55 ) * ( 0.10 + 0.08 * k );
    // and the neon's own colours, wandering along the street
    float o = p.x * 0.31 + ( n.z < 0.0 ? 4.0 : 0.0 ); side += ( vec3( 0.5 ) + 0.5 * cos( vec3( o, o + 2.3, o + 4.0 ) ) ) * vec3( 0.13, 0.05, 0.09 );
    return side * pow( 0.35 + 0.65 * abs( n.z ), 1.5 ) * ( 1.15 - 0.55 * smoothstep( 1.0, 5.0, p.y ) ) + vec3( 1.0, 0.86, 0.66 ) * ( 0.10 + 0.34 * L ) * max( 0.0, n.y ) + vec3( 0.03, 0.028, 0.036 ) + vec3( 1.0, 0.8, 0.6 ) * ( 0.03 + 0.07 * L ) * pow( clamp( 1.0 + n.y, 0.0, 1.0 ), 2.0 );
  }
  /** it has been raining: beads of water, each a small lens. Gives the way the surface tips, and how much of a bead this is */
  vec3 tBead( vec3 l, vec3 n ) {
    vec3 a = abs( n ); vec2 q = ( a.y > 0.6 ? l.xz : a.x > a.z ? l.zy : l.xy ) * 36.0, px = fwidth( q );
    float keep = 1.0 - smoothstep( 0.10, 0.34, max( px.x, px.y ) );
    if ( keep <= 0.0 ) return vec3( 0.0 );
    vec2 i = floor( q ), f = fract( q ) - 0.5; float h = tH( i ), size = 0.09 + 0.22 * h * h;
    vec2 d = f - ( vec2( tH( i + 3.1 ), tH( i + 7.7 ) ) - 0.5 ) * 0.5; float m = 1.0 - smoothstep( size * 0.6, size, length( d ) );
    return vec3( d / size, 1.0 ) * m * step( 0.38, h ) * keep;
  }
  /** the end of the street is lost in haze, but never the vehicle you sit in */
  float tAir( vec3 p ) { return 1.0 - exp( - pow( distance( p, cameraPosition ) * 0.0125, 1.5 ) ); }
  float tFar( vec3 p ) { return smoothstep( 50.0, 73.0, abs( p.x ) ) * smoothstep( 9.0, 20.0, distance( p, cameraPosition ) ); }`

function solid(map: THREE.Texture, haze: { value: THREE.Color }) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, envMapIntensity: 0.45 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uHaze = haze
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 surf; attribute vec2 flag; attribute vec4 inn; attribute vec4 aState; attribute vec3 aCoat;
        varying vec3 tSurf; varying vec4 tInn; varying vec3 tP; varying vec3 tL; varying vec3 tN; varying float tF;`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.y -= flag.y * aState.w;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n if ( flag.x == 1.0 ) vColor.rgb *= aCoat;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        tF = flag.x; tSurf = surf; tInn = inn; tL = position; tN = normal;
        if ( flag.x == 2.0 ) tSurf.z *= 0.6 + 1.3 * aState.x;
        if ( flag.x == 3.0 ) { transformed.x -= aState.y * 0.8; transformed.z += aState.y * 0.03; }`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n tP = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uHaze;
        varying vec3 tSurf; varying vec4 tInn; varying vec3 tP; varying vec3 tL; varying vec3 tN; varying float tF;
        ${STREET}
        float tNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( tH( i ), tH( i + vec2( 1, 0 ) ), f.x ), mix( tH( i + vec2( 0, 1 ) ), tH( i + vec2( 1, 1 ) ), f.x ), f.y ); }`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float far_ = tFar( tP ); if ( far_ > 0.6 && ( far_ - 0.6 ) * 2.5 > tH( gl_FragCoord.xy * 0.37 ) ) discard;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = tSurf.y;')
      .replace('#include <emissivemap_fragment>', `
        if ( tF > 4.5 ) {
          vec3 a_ = abs( normalize( tN ) ); float h_ = tF > 5.5 ? tL.x + tL.z * 1.03 : a_.x > a_.z ? tL.z : tL.x;
          if ( tF < 5.5 || tF > 7.5 ) { // narrow boards with a groove between them
            float q_ = ( tF > 7.5 ? tL.z : h_ ) / 0.082, e_ = abs( fract( q_ ) - 0.5 ), px_ = fwidth( q_ );
            diffuseColor.rgb *= ( 0.93 + 0.1 * tH( vec2( floor( q_ ), 3.0 ) ) ) * ( 1.0 - 0.34 * smoothstep( 0.46 - px_, 0.49, e_ ) * ( 1.0 - smoothstep( 0.2, 0.7, px_ ) ) );
          } else {
            vec2 g_ = tF < 6.5 ? vec2( h_ * 95.0, tL.y * 3.5 ) : vec2( tL.y * 95.0 + tL.z * 40.0, h_ * 3.5 );
            diffuseColor.rgb *= 0.62 + 0.42 * tNoise( g_ ) + 0.3 * tNoise( g_ * vec2( 0.27, 0.6 ) + 9.0 );
          }
        }
        vec3 base_ = diffuseColor.rgb;
        vec3 wn_ = inverseTransformDirection( normal, viewMatrix ), wv_ = normalize( tP - cameraPosition );
        if ( tInn.w > 0.0 ) { // in a lit saloon: lamps along the middle of its ceiling
          vec3 n_ = normalize( tN ); vec2 d_ = vec2( tInn.w - tL.y, - tL.z ); float q_ = length( d_ ) + 0.02;
          float e_ = max( 0.0, dot( n_.yz, d_ / q_ ) * 0.72 + 0.28 ) / ( 0.45 + q_ * q_ * 0.75 ) * 0.62 + 0.13 + 0.06 * n_.x;
          e_ *= 0.5 + 0.5 * smoothstep( 1.95, 1.0, tInn.w - tL.y ); // darker down among the seats
          totalEmissiveRadiance += base_ * tInn.rgb * e_;
          vec3 h_ = normalize( vec3( 0.0, d_ ) / q_ - wv_ );
          totalEmissiveRadiance += tInn.rgb * pow( max( 0.0, dot( n_, h_ ) ), 50.0 ) * 0.3 * smoothstep( 0.6, 0.2, tSurf.x );
          diffuseColor.rgb *= 0.3;
        } else {
          float dirt_ = ( 1.0 - smoothstep( 0.25, 1.05, tP.y ) ) * 0.4;
          base_ = mix( base_, vec3( 0.03, 0.027, 0.023 ), dirt_ * ( 0.55 + 0.45 * sin( tP.y * 9.0 + sin( tL.x * 2.7 ) * 1.6 + sin( tL.x * 7.1 ) * 0.5 ) ) * ( 1.0 - tSurf.y ) * step( tSurf.z, 0.0 ) );
          diffuseColor.rgb = base_;
          vec3 F0_ = mix( vec3( 0.045 ), base_, tSurf.y ); float g_ = pow( clamp( 1.0 - dot( wn_, - wv_ ), 0.0, 1.0 ), 5.0 );
          totalEmissiveRadiance += base_ * tSoft( tP, wn_ ) * ( 1.0 - 0.8 * tSurf.y );
          vec3 wob_ = normalize( wn_ + vec3( 0.012 * sin( tL.x * 5.3 + tL.y * 2.0 ), 0.022 * sin( tL.x * 2.6 + 1.4 * sin( tL.x * 1.1 ) ) + 0.012 * sin( tL.y * 9.0 ), 0.0 ) );
          float shiny_ = step( tSurf.x, 0.3 );
          if ( shiny_ > 0.5 ) {
            vec3 bead_ = tBead( tL, tN ), side_ = normalize( cross( vec3( 0.0, 1.0, 0.0 ), wn_ ) + vec3( 1e-4 ) );
            if ( bead_.z > 0.0 ) { vec3 b_ = normalize( wn_ + ( side_ * bead_.x + cross( wn_, side_ ) * bead_.y ) * 0.75 ); wob_ = mix( wob_, b_, bead_.z ); base_ *= 1.0 - 0.3 * bead_.z; g_ = mix( g_, 0.12, bead_.z ); }
          }
          totalEmissiveRadiance += tStreet( tP, reflect( wv_, wob_ ), tSurf.x ) * ( F0_ + ( 1.0 - F0_ ) * g_ * ( 1.0 - tSurf.x ) ) * ( 1.0 - dirt_ ) * 1.5;
        }
        totalEmissiveRadiance += base_ * tSurf.z;`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix( outgoingLight, uHaze, max( tAir( tP ), far_ * 0.96 ) );\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'traffic'
  return m
}

/** Glass: what is behind it a little darker, and the street sliding over it. */
const clear = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec3 surf; varying vec3 tP; varying vec3 tN; varying vec3 tL; varying vec3 tM; varying float tT;
    void main() { tL = position; tM = normal; vec4 w = modelMatrix * instanceMatrix * vec4( position, 1.0 ); tP = w.xyz; tT = surf.z; tN = mat3( modelMatrix ) * mat3( instanceMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 tP; varying vec3 tN; varying vec3 tL; varying vec3 tM; varying float tT; ${STREET}
    void main() {
      float far = tFar( tP ); if ( far > 0.6 ) discard;
      vec3 v = normalize( tP - cameraPosition ), n = normalize( tN ); float out_ = dot( n, v ) < 0.0 ? 1.0 : 0.0; if ( out_ < 0.5 ) n = - n;
      float f = 0.05 + 0.95 * pow( clamp( 1.0 - dot( n, - v ), 0.0, 1.0 ), 5.0 );
      vec3 c = tStreet( tP, reflect( v, n ), 0.02 ) * f * mix( 0.35, 1.7, out_ );
      vec3 b = tBead( tL * 0.62, tM ); float wet = 0.0;
      if ( b.z > 0.0 ) { // a bead turns what is behind it upside down
        vec3 a = normalize( cross( vec3( 0.0, 1.0, 0.0 ), n ) + vec3( 1e-4 ) ), k = a * b.x + cross( n, a ) * b.y;
        c = mix( c, tStreet( tP, normalize( out_ > 0.5 ? reflect( v, normalize( n + k * 0.7 ) ) : v - k * 0.8 ), 0.22 ) * mix( 0.4, 0.24, out_ ), b.z ); wet = b.z * mix( 0.4, 0.12, out_ );
      }
      gl_FragColor = vec4( c * ( 1.0 - tAir( tP ) ) * ( 1.0 - far * 1.6 ), max( wet, tT * out_ ) * ( 1.0 - far * 1.6 ) );
    }`,
})

/** Light in the air and on the wet road: 0 a soft pool, 1 what headlamps throw ahead, 2 a halo that
 * turns to face you. */
const glows = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec4 aTint; varying vec2 u; varying vec4 k; varying float fade;
    void main() {
      u = uv * 2.0 - 1.0; k = aTint;
      vec4 w = modelMatrix * instanceMatrix * vec4( position, 1.0 );
      vec4 mid = modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
      fade = 1.0 - smoothstep( 58.0, 75.0, abs( mid.x ) );
      vec4 v = viewMatrix * w;
      if ( aTint.w > 1.5 ) {
        vec3 a = vec3( modelMatrix * instanceMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ), to = cameraPosition - mid.xyz;
        float s = length( vec3( instanceMatrix[0] ) );
        fade *= smoothstep( 0.05, 0.6, dot( normalize( a ), normalize( to ) ) ); // a lamp is only bright from in front
        v = viewMatrix * mid; v.xy += ( uv - 0.5 ) * s; v.z += 0.12;
      }
      gl_Position = projectionMatrix * v;
    }`,
  fragmentShader: `varying vec2 u; varying vec4 k; varying float fade;
    void main() {
      float a;
      if ( k.w > 1.5 ) { float r = min( 1.0, length( u ) ); a = ( exp( - r * r * 60.0 ) * 0.7 + exp( - r * 7.0 ) * 0.42 ) * ( 1.0 - r ) * ( 1.0 - r ); }
      else if ( k.w > 0.5 ) { float x = u.x * 0.5 + 0.5, w = 0.20 + x * 0.75, y = u.y / w; a = exp( - y * y * 2.2 ) * smoothstep( 0.0, 0.10, x ) * pow( max( 0.0, 1.0 - x ), 1.7 ) * 1.5; }
      else { vec2 q = u * u; a = max( 0.0, 1.0 - q.x ) * max( 0.0, 1.0 - q.y ); a *= a; }
      gl_FragColor = vec4( k.rgb * a * fade, 1.0 );
    }`,
})

// ---------------------------------------------------------------- driving

const KINDS: Kind[] = ['tram', 'bus', 'minibus', 'taxi']
const SPEC: Record<Kind, { n: number; long: number; wide: number; v: number; acc: number; brake: number; axles: number[]; r: number; track: number; dip: number }> = {
  tram: { n: 3, long: 9.3, wide: 2, v: 6.2, acc: 0.75, brake: 1.0, axles: [1.3, -1.3], r: 0.39, track: 0.53, dip: 0.0035 },
  bus: { n: 2, long: 12.1, wide: 2.5, v: 8.2, acc: 0.8, brake: 1.3, axles: BUS_AXLES, r: 0.48, track: 1.08, dip: 0.0055 },
  minibus: { n: 2, long: 7.1, wide: 2.06, v: 9.6, acc: 1.3, brake: 1.8, axles: MINI_AXLES, r: 0.38, track: 0.88, dip: 0.011 },
  taxi: { n: 3, long: 4.75, wide: 1.7, v: 10, acc: 1.5, brake: 1.9, axles: TAXI_AXLES, r: 0.31, track: 0.725, dip: 0.012 },
}
interface Lane { dir: 1 | -1; z: number; rail: boolean; cars: Car[]; next: number }
interface Car {
  kind: Kind; i: number; lane: Lane | null; x: number; v: number; a: number; roll: number; pitch: number; dip: number; brake: number; door: number; pick: number; wait: number; served: boolean; want: number; phase: number
  object: THREE.Object3D
}

/** one wheel for a kind of vehicle, for traffic elsewhere */
export const wheelOf = (kind: Kind, r: number, w: number) => wheel(new Kit(), r, w, kind === 'taxi' ? 'car' : kind === 'tram' ? 'rail' : 'heavy').build()

export class Traffic {
  root = new THREE.Group()
  near: { kind: Kind; x: number; z: number; speed: number; distance: number }[] = []
  /** a tram sets off */
  onBell: (() => void) | null = null
  /** the lamps at the crossing, for whoever draws them */
  signal: 'green' | 'amber' | 'red' = 'green'
  /** With him upstairs on a tram: the lights stay with it and nobody waits at the stop, so that the street keeps moving. */
  riding = false
  /** the colour the ends of the street fade to */
  haze = { value: new THREE.Color(0.052, 0.033, 0.043) }
  private cars: Car[] = []
  private lanes: Lane[] = [{ dir: 1, z: -1.5, rail: true, cars: [], next: 0 }, { dir: -1, z: 1.5, rail: true, cars: [], next: 9 }, { dir: 1, z: -4.6, rail: false, cars: [], next: 3 }, { dir: -1, z: 4.6, rail: false, cars: [], next: 5 }]
  private clock = 14
  private time = 0
  private bodies = {} as Record<Kind, THREE.InstancedMesh>
  private panes = {} as Record<Kind, THREE.InstancedMesh>
  private wheels = {} as Record<Kind, THREE.InstancedMesh>
  private states = {} as Record<Kind, THREE.InstancedBufferAttribute>
  private people: THREE.InstancedMesh | null = null
  private riders: { car: Car; at: THREE.Matrix4 }[] = []
  private cards!: THREE.InstancedMesh
  private tint!: THREE.InstancedBufferAttribute
  private lights: { car: Car; at: THREE.Matrix4; c: THREE.Color; kind: number; brake: boolean }[] = []
  private shade!: THREE.InstancedMesh
  private nearAll: { kind: Kind; x: number; z: number; speed: number; distance: number }[] = []
  private tramOut = { object: null as unknown as THREE.Object3D, seat: new THREE.Vector3() }
  private hasTram = false
  private M = new THREE.Matrix4()
  private N = new THREE.Matrix4()
  private Z = new THREE.Matrix4().makeScale(0, 0, 0)
  private seed = 4711

  /** The road's mirror looks up from below, and its picture is blurred: who sits inside, the glass and what
   * lies on the road itself are left out of it. */
  private unmirrored(m: THREE.InstancedMesh) {
    const n = m.count
    m.onBeforeRender = (_r, _s, eye) => { m.count = eye.position.y < 0 ? 0 : n }
    m.onAfterRender = () => { m.count = n }
  }

  get places() { return this.riders.length }
  /** Passengers for every seat that is taken. */
  board(m: THREE.InstancedMesh) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.people = m; this.unmirrored(m); this.root.add(m); this.place(new THREE.Vector3()) }

  private rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296 }

  /** The four models take a moment each. */
  static async models(kinds = KINDS) {
    const all: Partial<Record<Kind, Built>> = {}, make = { tram, bus, minibus, taxi }
    for (const k of kinds) { all[k] = make[k](); await breath() }
    return all as Record<Kind, Built>
  }
  constructor(make: Record<Kind, Built>) {
    const map = words(), paint = solid(map, this.haze), glass = clear()
    this.tramOut.seat.copy(make.tram.eye!)
    const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, order = 0) => {
      const m = new THREE.InstancedMesh(geo, mat, n)
      m.frustumCulled = false; m.renderOrder = order
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      this.root.add(m)
      return m
    }
    const coats = ['#a30f14', '#0d5a35']
    for (const kind of KINDS) {
      const { n, axles, r } = SPEC[kind], b = make[kind], geo = b.body.build()
      const state = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), coat = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)
      state.setUsage(THREE.DynamicDrawUsage)
      for (let i = 0; i < n; i++) { col.set(kind === 'bus' ? '#7a0b10' : coats[i % 2]); coat.setXYZ(i, col.r, col.g, col.b) }
      geo.setAttribute('aState', state); geo.setAttribute('aCoat', coat)
      this.states[kind] = state
      this.bodies[kind] = instanced(geo, paint, n)
      this.panes[kind] = instanced(b.glass.build(), glass, n, 6)
      this.unmirrored(this.panes[kind])
      const w = wheel(new Kit(), r, kind === 'taxi' ? 0.19 : kind === 'bus' ? 0.3 : 0.22, kind === 'taxi' ? 'car' : kind === 'tram' ? 'rail' : 'heavy').build(), count = n * axles.length * 2
      w.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)); w.setAttribute('aCoat', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3))
      this.wheels[kind] = instanced(w, paint, count)
      for (let i = 0; i < n; i++) {
        const object = new THREE.Object3D()
        object.name = `${kind}-${i}`
        object.matrixAutoUpdate = false
        object.rotation.order = 'YXZ' // so that rotation.y says which way it is heading
        this.root.add(object)
        const car: Car = { kind, i, lane: null, x: 0, v: 0, a: 0, roll: 0, pitch: 0, dip: 0, brake: 0, door: 0, pick: Math.floor(this.rnd() * ROWS), wait: 0, served: false, want: 1, phase: this.rnd() * 9, object }
        this.cars.push(car)
        this.nearAll.push({ kind, x: 0, z: 0, speed: 0, distance: 0 })
        b.seats.forEach((s, j) => {
          if (kind === 'tram' && this.rnd() > 0.66) return
          if (kind === 'taxi' && j === 1 && i === 0) return // this one is for hire
          const k = 0.94 + this.rnd() * 0.12
          const bench = kind === 'tram' && s[1] < 1.3 ? (s[2] > 0 ? Math.PI / 2 : -Math.PI / 2) : 0
          this.riders.push({ car, at: new THREE.Matrix4().makeRotationY(bench + (this.rnd() - 0.5) * 0.5).scale(new THREE.Vector3(k, k, k)).setPosition(...s) })
        })
        this.lamps(car)
      }
    }
    const card = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(this.lights.length * 4), 4)
    this.tint.setUsage(THREE.DynamicDrawUsage)
    this.lights.forEach((l, i) => this.tint.setW(i, l.kind))
    card.setAttribute('aTint', this.tint)
    this.cards = instanced(card, glows(), this.lights.length, 7)
    const dark = sign(128, 64, (c, w, h) => { c.clearRect(0, 0, w, h); patch(c, 12, 12, w - 24, h - 24) })
    this.shade = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dark, transparent: true, opacity: 0.88, depthWrite: false }), this.cars.length, 1)
    this.unmirrored(this.shade)
    this.begin()
    this.place(new THREE.Vector3())
  }

  /** The light a vehicle throws: on the road in front, beside and behind it, and the glare of its lamps. */
  private lamps(car: Car) {
    const { long, wide } = SPEC[car.kind], h = long / 2, k = car.kind
    const card = (kind: number, c: string, strength: number, x: number, y: number, z: number, w: number, d: number, brake = false, turn = 0) =>
      this.lights.push({ car, kind, brake, c: new THREE.Color(c).multiplyScalar(strength), at: new THREE.Matrix4().makeRotationZ(turn).multiply(new THREE.Matrix4().makeScale(w, w, d)).setPosition(x, y, z) })
    const lamp = { tram: '#ffdca6', bus: '#e9f0ff', minibus: '#ffeccd', taxi: '#ffe6c0' }[k], y = { tram: 1.08, bus: 0.85, minibus: 0.885, taxi: 0.69 }[k]
    card(1, lamp, k === 'tram' ? 0.2 : 0.26, h + 4.2, 0.014, 0, 9, wide * 2.1)
    card(0, '#ff1408', 0.2, -h - 0.7, 0.016, 0, 3.4, wide * 1.9, true)
    if (k !== 'taxi') for (const s of [-1, 1]) card(0, { tram: '#ffb765', bus: '#bcd8ff', minibus: '#ffe2ae' }[k], 0.085, 0, 0.012, s * (wide / 2 + 0.7), long * 1.1, 3.6)
    const at = { tram: [0], bus: [-0.93, 0.93], minibus: [-0.78, 0.78], taxi: [-0.57, 0.57] }[k], tail = { tram: 0.66, bus: 1.0, minibus: 0.88, taxi: 0.62 }[k], ty = { tram: 0.98, bus: 1.43, minibus: 1.02, taxi: 0.77 }[k], front = { tram: 4.6, bus: 5.86, minibus: 3.36, taxi: 2.27 }[k]
    for (const z of at) card(2, lamp, 1.5, front, y, z, 1.7, 1.7, false, -Math.PI / 2)
    for (const z of [-tail, tail]) card(2, '#ff1a0c', 0.75, -h, ty, z, 0.95, 0.95, true, Math.PI / 2)
  }

  /** The street as you first find it. */
  private begin() {
    const put = (kind: Kind, i: number, lane: number, x: number, v: number) => {
      const c = this.cars.find((q) => q.kind === kind && q.i === i)!, l = this.lanes[lane]
      c.lane = l; c.x = x; c.v = v
      l.cars.push(c)
      l.cars.sort((a, b) => (b.x - a.x) * l.dir)
    }
    put('tram', 0, 0, TRAM_STOP, 0); put('tram', 1, 1, 34, 5); put('tram', 2, 0, -44, 5)
    put('taxi', 0, 2, 17, 6); put('bus', 0, 2, 2, 6); put('minibus', 0, 2, -30, 8)
    put('taxi', 1, 3, 3, 8); put('minibus', 1, 3, 17, 7); put('bus', 1, 3, 38, 7)
    const t = this.cars[0]
    t.wait = 6; t.door = 1
  }

  private drive(l: Lane, dt: number) {
    const d = l.dir
    l.cars.forEach((c, j) => {
      const s = SPEC[c.kind], p = c.x * d, half = s.long / 2, ahead = j ? l.cars[j - 1] : null
      let a = s.acc * (1 - (c.v / (s.v * c.want)) ** 4)
      // keep the distance a careful driver would to the one in front
      let room = 1e3
      if (ahead) {
        room = ahead.x * d - SPEC[ahead.kind].long / 2 - (p + half)
        const wish = 2.3 + c.v * 1.35 + (c.v * (c.v - ahead.v)) / (2 * Math.sqrt(s.acc * s.brake))
        a -= s.acc * (Math.max(2.3, wish) / Math.max(0.4, room)) ** 2
      }
      const halt = (gap: number) => { a = Math.min(a, (Math.sqrt(1.15 * s.brake * Math.max(0, gap)) - c.v) * 2.6) }
      const line = (d > 0 ? CROSSING - LINE : -(CROSSING + LINE)) - (p + half)
      if (line > -0.25 && this.signal !== 'green' && (this.signal === 'red' || line > (c.v * c.v) / (1.7 * s.brake))) halt(line)
      if (c.kind === 'tram') {
        const gap = TRAM_STOP * d - p
        if (this.riding && c.wait > 0) c.wait = Math.min(c.wait, 1.4)
        else if (this.riding) c.served = true
        if (c.wait > 0) {
          c.wait -= dt
          a = -9
          c.door += (clamp(c.wait < 1.3 ? 0 : 1) - c.door) * Math.min(1, dt * 3)
          if (c.wait <= 0) { c.served = true; c.door = 0; this.onBell?.() }
        } else if (!c.served && gap > -0.6) {
          halt(gap)
          if (gap < 0.12 && c.v < 0.12) c.wait = 6 + this.rnd() * 4
        }
      }
      a = clamp(a, -4.5, s.acc)
      c.a += (a - c.a) * Math.min(1, dt * 5)
      c.v = Math.max(0, c.v + (a < 0 ? a : c.a) * dt)
      let go = c.v * dt
      if (ahead && go > room - 0.9) { go = Math.max(0, room - 0.9); c.v = Math.min(c.v, ahead.v) } // never into the one in front
      c.x += go * d
      c.roll += go / s.r
      c.brake += ((a < -0.3 || c.v < 0.1 ? 1 : 0) - c.brake) * Math.min(1, dt * 9)
      // the body leans on its springs: a dip, and back
      const k = 34
      c.dip += (k * ((c.v < 0.05 ? 0 : clamp(-a, -1.5, 3)) * s.dip - c.pitch) - 7 * c.dip) * dt
      c.pitch += c.dip * dt
    })
    // gone into the haze at the far end
    const first = l.cars[0]
    if (first && first.x * d - SPEC[first.kind].long / 2 > END + 1) { first.lane = null; l.cars.shift() }
    // and somebody new at this end, when there is room
    if ((l.next -= dt) > 0) return
    const last = l.cars[l.cars.length - 1]
    if (last && last.x * d < -END + 22) { l.next = 1; return }
    let pickd: Car | null = null, n = 0
    for (const c of this.cars) if (!c.lane && (c.kind === 'tram') === l.rail && this.rnd() * ++n < 1) pickd = c
    if (!pickd) { l.next = 2; return }
    const c = pickd, s = SPEC[c.kind]
    c.lane = l; c.x = -(END + 1 + s.long / 2) * d; c.v = Math.min(s.v, last ? last.v + 1.5 : 99) * 0.9; c.served = false; c.wait = c.a = c.pitch = c.dip = c.door = 0
    c.want = 0.88 + this.rnd() * 0.22; c.pick = Math.floor(this.rnd() * ROWS)
    l.cars.push(c)
    l.next = l.rail ? 14 + this.rnd() * 16 : 4 + this.rnd() * 9
  }

  /** Put every mesh where its vehicle is. */
  private place(ear: THREE.Vector3) {
    const { M, N, Z } = this
    let best = 1e9, count = 0
    this.hasTram = false
    for (let q = 0; q < this.cars.length; q++) {
      const c = this.cars[q], s = SPEC[c.kind], o = c.object, b = this.bodies[c.kind], w = this.wheels[c.kind], per = s.axles.length * 2
      o.visible = !!c.lane
      if (!c.lane) {
        b.setMatrixAt(c.i, Z); this.panes[c.kind].setMatrixAt(c.i, Z); this.shade.setMatrixAt(q, Z)
        for (let j = 0; j < per; j++) w.setMatrixAt(c.i * per + j, Z)
        continue
      }
      const d = c.lane.dir, z = c.lane.z, t = this.time + c.phase, stir = Math.min(1, c.v / 5), idle = c.kind === 'tram' ? 0 : 0.0007
      // small movements of a body on its springs
      const sway = stir * (c.kind === 'tram' ? 0.006 : c.kind === 'bus' ? 0.004 : 0.0035) * (Math.sin(t * 2.3) + 0.5 * Math.sin(t * 3.9 + 1)), pitch = -c.pitch + stir * 0.0011 * Math.sin(t * 3.1 + 2)
      const y = stir * 0.006 * Math.sin(t * 5.3) + idle * Math.sin(t * 74)
      const sp = Math.sin(pitch), cp = Math.cos(pitch), ss = Math.sin(sway), cs = Math.cos(sway)
      // turn by d about y, then pitch about z, then sway about x
      o.matrix.set(d * cp, -d * sp * cs, d * sp * ss, c.x, sp, cp * cs, -cp * ss, y, 0, d * ss, d * cs, z, 0, 0, 0, 1)
      o.position.set(c.x, y, z); o.quaternion.setFromRotationMatrix(o.matrix); o.matrixWorldNeedsUpdate = true
      b.setMatrixAt(c.i, o.matrix); this.panes[c.kind].setMatrixAt(c.i, o.matrix)
      this.states[c.kind].setXYZW(c.i, c.brake, ease(c.door), 0, c.pick)
      for (let j = 0; j < per; j++) {
        const x = s.axles[j >> 1], side = j % 2 ? 1 : -1, k = -side * d, a = side * c.roll, ca = Math.cos(a), sa = Math.sin(a)
        // the outer face looks along -z, so those on the right are turned round
        M.set(k * ca, -k * sa, 0, c.x + d * x, sa, ca, 0, s.r, 0, 0, k, z + d * side * s.track, 0, 0, 0, 1)
        w.setMatrixAt(c.i * per + j, M)
      }
      M.makeScale(s.long * 1.16, 1, s.wide * 1.36).setPosition(c.x, 0.009, z)
      this.shade.setMatrixAt(q, M)
      const r = this.nearAll[count++], dx = c.x - ear.x, dz = z - ear.z
      r.kind = c.kind; r.x = c.x; r.z = z; r.speed = c.v; r.distance = Math.hypot(Math.max(0, Math.abs(dx) - s.long / 2), dz)
      if (c.kind === 'tram' && Math.hypot(dx, dz) < best) { best = Math.hypot(dx, dz); this.tramOut.object = o; this.hasTram = true }
    }
    if (this.people) { for (let i = 0; i < this.riders.length; i++) { const r = this.riders[i]; this.people.setMatrixAt(i, r.car.lane ? N.multiplyMatrices(r.car.object.matrix, r.at) : Z) } this.people.instanceMatrix.needsUpdate = true }
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i], c = l.car
      if (!c.lane) { this.cards.setMatrixAt(i, Z); continue }
      if (l.kind > 1) N.multiplyMatrices(c.object.matrix, l.at)
      else N.multiplyMatrices(M.makeRotationY(c.lane.dir > 0 ? 0 : Math.PI).setPosition(c.x, 0, c.lane.z), l.at) // light on the road does not pitch
      this.cards.setMatrixAt(i, N)
      const k = l.brake ? 0.32 + 0.9 * c.brake : 1
      this.tint.setXYZ(i, l.c.r * k, l.c.g * k, l.c.b * k)
    }
    this.tint.needsUpdate = this.cards.instanceMatrix.needsUpdate = this.shade.instanceMatrix.needsUpdate = true
    for (const k of KINDS) this.bodies[k].instanceMatrix.needsUpdate = this.panes[k].instanceMatrix.needsUpdate = this.wheels[k].instanceMatrix.needsUpdate = this.states[k].needsUpdate = true
    // nearest first
    this.near.length = count
    for (let i = 0; i < count; i++) {
      const r = this.nearAll[i]
      let j = i
      while (j > 0 && this.near[j - 1].distance > r.distance) { this.near[j] = this.near[j - 1]; j-- }
      this.near[j] = r
    }
  }

  /** He sits down in a tram, or gets off it. */
  ride(on: boolean) { this.riding = on; if (on) this.clock = 0 }

  /** Move everything on. listener is where the visitor stands, for `near` and `tram()`. */
  step(dt: number, listener: THREE.Vector3) {
    dt = clamp(dt, 0, 0.1)
    this.time += dt
    this.clock = this.riding ? Math.min(this.clock + dt, 24) : (this.clock + dt) % 40
    this.signal = this.clock < 25 ? 'green' : this.clock < 28 ? 'amber' : 'red'
    for (const l of this.lanes) this.drive(l, dt)
    this.place(listener)
  }

  /** The nearest tram, and where your eyes are on its front seat upstairs, in the tram's own coordinates
   * (it looks along its +x). Nothing when no tram is on the street. */
  tram() { return this.hasTram ? this.tramOut : null }
}

/** The driver's foot gong, struck twice: ding ding. */
export function bell(ctx: AudioContext, out: AudioNode, vol: number) {
  for (const [at, f0, hit] of [[0.01, 1046, 1], [0.27, 1040, 0.86]]) {
    const t = ctx.currentTime + at
    // a dished plate rings out of tune with itself, and its high notes die first
    for (const [ratio, level, last] of [[1, 0.34, 1.15], [1.006, 0.2, 0.95], [2.02, 0.26, 0.62], [2.76, 0.2, 0.42], [4.07, 0.13, 0.24], [5.43, 0.1, 0.16], [8.2, 0.05, 0.07]]) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f0 * ratio
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level * vol * hit * 0.55), t + 0.002)
      g.gain.exponentialRampToValueAtTime(0.0001, t + last)
      o.connect(g).connect(out)
      o.start(t); o.stop(t + last + 0.02)
    }
    // the clapper itself
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'square'
    o.frequency.setValueAtTime(2900, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.018)
    g.gain.setValueAtTime(0.07 * vol * hit, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022)
    o.connect(g).connect(out)
    o.start(t); o.stop(t + 0.03)
  }
}
