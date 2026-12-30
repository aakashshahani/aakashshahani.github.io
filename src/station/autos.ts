import * as THREE from 'three'
import { BLACK, CHROME, clamp, DEEP, flares, grid, Kit, mix, panel, R, round, Skin, span, type Paint } from './traffic'

/** Today's private cars and the delivery van, by their measures: a saloon, a tall family car, a people carrier and a van.
 * One closed shape each, with dark glass, so that nothing has to be made inside. */

export type Auto = 'car' | 'suv' | 'mpv' | 'van'
type Line = [number, number][] // x and height, from the back to the front
interface Shape {
  long: number; wide: number; axles: [number, number]; r: number
  /** the top edge of the doors and wings, and the outline of glass and roof along the middle */
  belt: Line; top: Line
  /** where the windscreen ends at the roof, and where the rear window begins */
  front: number; back: number
  /** half the roof's width, and how round the corners are seen from above */
  roof: number; corner: number
  /** how far the nose and the tail lean in towards the top */
  lean: number; tail: number
  /** along the side, from the back: painted up to here, then glass with posts at these places */
  glass: [number, number]; posts: number[]
}
export const SHAPES: Record<Auto, Shape> = {
  car: { long: 4.7, wide: 1.85, axles: [1.42, -1.42], r: 0.335, belt: [[-2.35, 0.99], [-1.7, 0.98], [-0.3, 0.92], [1.0, 0.9], [1.7, 0.83], [2.35, 0.68]], top: [[-2.12, 1.01], [-1.05, 1.36], [-0.35, 1.44], [0.12, 1.42], [1.12, 0.92]], front: 0.2, back: -1.0, roof: 0.56, corner: 0.42, lean: 0.12, tail: 0.1, glass: [-1.42, 1.0], posts: [-0.32] },
  suv: { long: 4.55, wide: 1.86, axles: [1.34, -1.33], r: 0.36, belt: [[-2.28, 1.1], [-1.3, 1.06], [0.9, 1.0], [1.6, 0.96], [2.28, 0.84]], top: [[-2.14, 1.12], [-1.78, 1.55], [-0.4, 1.655], [0.22, 1.62], [1.12, 1.03]], front: 0.32, back: -1.74, roof: 0.62, corner: 0.36, lean: 0.07, tail: 0.05, glass: [-1.86, 1.0], posts: [-0.38, -1.3] },
  mpv: { long: 4.95, wide: 1.85, axles: [1.5, -1.5], r: 0.34, belt: [[-2.48, 1.1], [0.5, 1.06], [1.5, 1.04], [2.48, 0.94]], top: [[-2.42, 1.12], [-2.2, 1.8], [-0.4, 1.9], [0.75, 1.84], [1.78, 1.06]], front: 0.84, back: -2.17, roof: 0.71, corner: 0.26, lean: 0.05, tail: 0.02, glass: [-2.14, 1.62], posts: [0.42, -0.86] },
  van: { long: 4.7, wide: 1.7, axles: [1.46, -1.11], r: 0.33, belt: [[-2.35, 1.12], [1.2, 1.1], [2.35, 1.02]], top: [[-2.33, 1.14], [-2.2, 1.9], [0.0, 1.98], [1.32, 1.94], [2.1, 1.08]], front: 1.38, back: -2.18, roof: 0.72, corner: 0.2, lean: 0.03, tail: 0.0, glass: [0.42, 1.98], posts: [] },
}
/** A line through these places with its corners rounded off. */
export function along(line: Line, soft = 0.13) {
  const at = (x: number) => { let i = 0; while (i < line.length - 2 && x > line[i + 1][0]) i++; const [a, p] = line[i], [b, q] = line[i + 1]; return mix(p, q, clamp((x - a) / (b - a))) }
  return (x: number) => { let s = 0; for (let k = -3; k <= 3; k++) s += at(x + (k * soft) / 3); return s / 7 }
}

const COAT: Paint = { c: '#ffffff', r: 0.1, f: 1 }, PANE: Paint = { c: '#07090b', r: 0.04 }, TRIM: Paint = { c: '#101114', r: 0.5 }, SEAM: Paint = { c: '#050506', r: 0.9 }
const LAMP: Paint = { c: '#f3f6ff', e: 6, r: 0.1 }, STOP: Paint = { c: '#e00503', e: 0.55, f: 2, r: 0.1 }, AMBER: Paint = { c: '#d96a08', e: 0.25, f: 4, r: 0.1 }, PLATE: Paint = { c: '#fff', e: 0.35, f: -1 }

export function auto(kind: Auto): THREE.BufferGeometry {
  const k = new Kit(), S = SHAPES[kind], half = S.long / 2, w = S.wide / 2, belt = along(S.belt), top = along(S.top), tall = kind !== 'car', r = S.r + 0.045
  const wide = (y: number) => w - 0.055 * clamp((y - 0.7) / 0.4) ** 2 - 0.016 * Math.exp(-(((y - 0.5) / 0.1) ** 2)) - 0.05 * clamp((0.42 - y) / 0.25) ** 2
  const nose = belt(half), end = belt(-half)
  const sk = new Skin({ xf: (y) => half - S.lean * clamp((y - 0.5) / (nose - 0.45)) ** 2 - 0.07 * clamp((0.42 - y) / 0.2), xr: (y) => -half + S.tail * clamp((y - 0.55) / (end - 0.5)) ** 2 + 0.07 * clamp((0.42 - y) / 0.2), b: wide, rf: S.corner, rr: S.corner * 0.7, bow: 0.12, bowr: 0.05, y0: 0.6 })
  const H = sk.half, X = (s: number, x: number) => sk.x(s, x), low = tall ? 0.27 : 0.22
  const open = (x: number) => { let y = low; for (const a of S.axles) { const d = Math.abs(x - a); if (d < r) y = Math.max(y, 0.3 + Math.sqrt(r * r - d * d) * 0.98) } return y }
  // the body below the windows, all the way round
  const cuts = [-1, 1].flatMap((s) => [...round(sk, s, S.axles, r), ...span(-half + 0.5, half - 0.5, 10).map((x) => X(s, x))])
  panel(k, sk, -H, H, open, belt, COAT, { ys: 9, cuts })
  flares(k, S.axles, r, w - 0.03, 0.3, kind === 'suv' ? TRIM : COAT)
  // bonnet and tail: a sheet from side to side whose outer edge follows the outline
  const lid = (x0: number, dir: 1 | -1) => {
    const rr = dir > 0 ? S.corner : S.corner * 0.7, edge = (v: number, y: number) => { const b = wide(y), q = Math.abs(v) * b, c = Math.max(0, q - (b - rr)), p = dir > 0 ? sk.p.xf(y) - 0.12 * v * v : -sk.p.xr(y) - 0.05 * v * v; return p - (rr - Math.sqrt(Math.max(0, rr * rr - c * c))) }
    const vs = span(-1, 1, 16), g = grid(dir > 0 ? [...vs].reverse() : vs, span(0, 1, 9), (v, t) => {
      let x = dir * edge(v, dir > 0 ? nose : end); x = mix(x0, x, t); const y = belt(x)
      return [x, y + 0.05 * (1 - Math.abs(v) ** 3) * (1 - t ** 5) - 0.02 * Math.abs(v) ** 14, v * (wide(y) + 0.003)] // its edge laps over the wing
    })
    k.add(g, COAT)
  }
  const base = S.top[S.top.length - 1][0], rear = S.top[0][0]
  lid(base - 0.18, 1); lid(rear + 0.12, -1)
  // glass and roof: how wide it is at a height, and the sheet over the top
  const full = top((S.front + S.back) / 2), drop = 0.055, rise = (x: number) => Math.max(belt(x), top(x) - drop)
  const side = (x: number, y: number) => mix(wide(belt(x)) - 0.035, S.roof, clamp((y - belt(x)) / (full - drop - belt(x))) ** 1.25)
  const bow = (x: number) => -0.13 * clamp((x - S.front + 0.35) / (base - S.front + 0.35)) + 0.07 * clamp((S.back + 0.3 - x) / (S.back + 0.3 - rear))
  const sheet = (x0: number, x1: number, v0: number, v1: number, p: Paint, o = 0) => k.add(grid(span(v1, v0, v1 - v0 > 1 ? 14 : 2), span(x0, x1, Math.max(3, Math.ceil((x1 - x0) / 0.16))), (v, x) => {
    const y = rise(x); return [x + bow(x) * v * v, y + drop * (1 - Math.abs(v) ** 5) + o, v * side(x, y)]
  }), p)
  const post = kind === 'mpv' ? 0.95 : 0.93, x0 = rear + 0.02, x1 = base - 0.02
  for (const s of [-1, 1]) sheet(x0, x1, s > 0 ? post : -1, s > 0 ? 1 : -post, COAT)
  sheet(x0, S.back, -post, post, kind === 'van' ? COAT : PANE); sheet(S.back, S.front, -post, post, COAT); sheet(S.front, x1, -post, post, PANE)
  if (kind === 'van') sheet(mix(x0, S.back, 0.2), mix(x0, S.back, 0.85), -0.72, 0.72, PANE, 0.012)
  if (kind === 'mpv') sheet(-0.9, 0.35, -0.62, 0.62, PANE, 0.006)
  // the sides of it
  const wall = (a: number, b: number, p: Paint, o = 0, y0 = 0, y1 = 1) => {
    if (b - a < 0.005) return
    for (const s of [-1, 1]) k.add(grid(s > 0 ? span(y0, y1, 4).reverse() : span(y0, y1, 4), span(a, b, Math.max(1, Math.ceil((b - a) / 0.16))), (h, x) => { const y = mix(belt(x) - 0.01, rise(x), h); return [x + bow(x), y, s * (side(x, y) + o)] }), p)
  }
  wall(x0, S.glass[0], COAT); wall(S.glass[1], x1, COAT); wall(S.glass[0], S.glass[1], PANE)
  for (const q of S.posts) wall(q - 0.035, q + 0.035, TRIM, 0.004)
  wall(S.glass[0], S.glass[1], kind === 'van' || kind === 'suv' ? TRIM : CHROME, 0.006, 0, 0.045)
  if (kind === 'suv') for (const s of [-1, 1]) k.rod([-1.5, 1.665, s * 0.56], [0.1, 1.675, s * 0.56], 0.016, TRIM)
  // below: a dark sill and skirts
  const F = X(1, half - S.corner - 0.05), B = X(1, -half + S.corner)
  panel(k, sk, -F, F, low - 0.05, 0.36, TRIM, { o: 0.008, t: 0.02 }); for (const s of [-1, 1]) { panel(k, sk, X(s, S.axles[1] - r + 0.004), s * H, low - 0.05, tall ? 0.42 : 0.36, TRIM, { o: 0.01, t: 0.02 }); panel(k, sk, X(s, S.axles[0] - r + 0.004), X(s, S.axles[1] + r - 0.004), low - 0.06, kind === 'suv' ? 0.4 : 0.29, TRIM, { o: 0.008, t: 0.02 }) }
  const C = sk.x(1, half - S.corner), lampY = kind === 'car' ? 0.62 : kind === 'suv' ? 0.8 : kind === 'mpv' ? 0.79 : 0.84
  // the face
  if (kind === 'car') { panel(k, sk, -0.7, 0.7, 0.35, 0.43, TRIM, { o: 0.012, ys: 3 }); for (const s of [-1, 1]) panel(k, sk, s * 0.72, s * 0.8, 0.35, 0.52, TRIM, { o: 0.012, ys: 5 }) }
  if (kind === 'suv') { panel(k, sk, -0.52, 0.52, 0.56, 0.79, TRIM, { o: 0.008 }); for (let i = 0; i < 4; i++) panel(k, sk, -0.5, 0.5, 0.595 + i * 0.05, 0.605 + i * 0.05, CHROME, { o: 0.014 }); panel(k, sk, -0.6, 0.6, 0.36, 0.5, TRIM, { o: 0.006 }) }
  if (kind === 'mpv') { panel(k, sk, -0.62, 0.62, 0.4, 0.86, TRIM, { o: 0.008 }); for (let i = 0; i < 9; i++) panel(k, sk, -0.6 + (i > 5 ? (i - 5) * 0.03 : 0), 0.6 - (i > 5 ? (i - 5) * 0.03 : 0), 0.42 + i * 0.049, 0.443 + i * 0.049, CHROME, { o: 0.018 }) }
  if (kind === 'van') { panel(k, sk, -0.44, 0.44, 0.74, 0.86, TRIM, { o: 0.006 }); panel(k, sk, -0.44, 0.44, 0.79, 0.81, CHROME, { o: 0.012 }); panel(k, sk, -0.6, 0.6, 0.4, 0.52, TRIM, { o: 0.006 }) }
  k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 18).rotateZ(-Math.PI / 2).translate(...sk.at(0, kind === 'car' ? 0.63 : lampY - 0.05, 0.022)), CHROME)
  const deep = kind === 'van' ? 0.13 : 0.085
  for (const s of [-1, 1]) {
    // lamps drawn back round the corner, with a bright line in them
    panel(k, sk, s * (C - S.corner * 1.25), s * (C + S.corner * 0.35), lampY - deep / 2, lampY + deep / 2, { c: '#15171a', r: 0.05 }, { o: 0.006 })
    panel(k, sk, s * (C - S.corner * 1.1), s * (C + S.corner * 0.2), lampY + deep * 0.18, lampY + deep * 0.36, LAMP, { o: 0.012 }); panel(k, sk, s * (C - S.corner * 0.8), s * (C - S.corner * 0.35), lampY - deep * 0.34, lampY + deep * 0.05, LAMP, { o: 0.012 })
    panel(k, sk, s * (C - S.corner * 0.2), s * (C + S.corner * 0.25), lampY - deep * 0.34, lampY - deep * 0.08, AMBER, { o: 0.012 })
    // the back: a line of light right across, or lamps standing upright at the corners
    const ty = end - 0.12
    if (kind === 'car') { panel(k, sk, s * (B - 0.12), s * H, ty - 0.012, ty + 0.018, STOP, { o: 0.012 }); panel(k, sk, s * (B - 0.1), s * (H - w * 0.45), ty - 0.075, ty - 0.022, STOP, { o: 0.01 }); panel(k, sk, s * (H - w * 0.45), s * (H - w * 0.3), ty - 0.075, ty - 0.022, AMBER, { o: 0.01 }) }
    else if (kind === 'suv') { panel(k, sk, s * (B - 0.16), s * (H - w * 0.42), ty - 0.05, ty + 0.05, STOP, { o: 0.012 }); panel(k, sk, s * (B + 0.02), s * (H - w * 0.62), ty - 0.12, ty - 0.055, AMBER, { o: 0.012 }) }
    else { const yb = kind === 'mpv' ? 0.86 : 0.7; panel(k, sk, s * (B - 0.05), s * (H - w * 0.68), yb, kind === 'mpv' ? 1.1 : 1.0, STOP, { o: 0.012 }); panel(k, sk, s * (B - 0.02), s * (H - w * 0.68), yb - 0.07, yb - 0.005, AMBER, { o: 0.012 }); if (kind === 'mpv') panel(k, sk, s * (H - w * 0.68), s * H, 0.93, 0.965, CHROME, { o: 0.012 }) }
    // doors: the gaps between them, their handles, the mirrors
    const doors = kind === 'van' ? [1.14, 0.36, -0.62] : kind === 'mpv' ? [1.2, 0.42, -0.86] : [0.98, -0.32, -1.24]
    for (const d of doors) panel(k, sk, X(s, d) - 0.004, X(s, d) + 0.004, 0.34, belt(d) - 0.004, SEAM, { o: 0.002, ys: 5 })
    if (tall) panel(k, sk, X(s, doors[0]), X(s, doors[2]), 0.335, 0.343, SEAM, { o: 0.002 })
    for (const d of kind === 'van' ? [0.46, 0.2] : [doors[1] + 0.14, doors[2] + 0.18]) k.soft(0.2, 0.028, 0.03, d, belt(d) - 0.11, s * (wide(belt(d) - 0.11) + 0.012), kind === 'mpv' ? CHROME : COAT, 0.01)
    const mx = S.glass[1] - (kind === 'van' ? 0.32 : 0.2), my = belt(mx) + 0.1; k.soft(0.1, 0.13, 0.2, mx, my, s * (w + 0.09), COAT, 0.045); k.box(0.012, 0.1, 0.16, mx - 0.052, my, s * (w + 0.09), { c: '#3f4a55', r: 0.03, m: 1 }); k.box(0.05, 0.03, 0.16, mx, my - 0.06, s * (w - 0.01), TRIM)
    k.rod([base - 0.05, belt(base) + 0.05, s * 0.08], [base - 0.18, belt(base) + 0.12, s * 0.08 + 0.5], 0.007, BLACK, 4)
  }
  // plates, a sign writer's board on the van, and the dark underneath
  k.card(0.52, 0.13, [half + 0.02, kind === 'mpv' ? 0.5 : kind === 'suv' ? 0.52 : 0.44, 0], 'f', PLATE, R.white, true); k.card(0.52, 0.13, [-half - 0.012, kind === 'car' ? 0.74 : kind === 'van' ? 0.62 : 0.78, 0], 'b', PLATE, R.yellow, true)
  if (kind === 'van') for (const s of [-1, 1]) panel(k, sk, X(s, -1.95), X(s, 0.2), 0.8, 1.02, { c: '#fff', r: 0.3 }, { o: 0.004, uv: R.advert, rows: true })
  k.box(S.long - 0.5, 0.1, S.wide - 0.4, 0, low + 0.06, 0, DEEP); for (const a of S.axles) k.box(r * 2.1, 0.42, S.wide - 0.5, a, 0.56, 0, DEEP)
  return k.build()
}

/** An alloy wheel with five double spokes; its outer face looks along -z. */
export function alloy(r: number, w: number) {
  const k = new Kit(), h = w / 2, f = r * 0.72, metal: Paint = { c: '#9b9fa4', r: 0.3, m: 0.25 }, turn = (pts: [number, number][], p: Paint, n = 26) => k.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n).rotateX(-Math.PI / 2), p)
  turn([[f, -h], [r * 0.95, -h], [r, -h + 0.03], [r, h - 0.03], [r * 0.95, h], [f, h], [f, h - 0.05]], { c: '#0d0e10', r: 0.75 })
  turn([[f, h - 0.002], [f * 0.93, h - 0.012], [f * 0.9, h - 0.05]], metal); turn([[f * 0.24, h - 0.02], [f * 0.2, h - 0.008], [0, h - 0.006]], metal, 14)
  k.add(new THREE.CircleGeometry(f, 20).rotateY(Math.PI).translate(0, 0, -h + 0.075), { c: '#08090a', r: 0.8 }); k.add(new THREE.CircleGeometry(f * 0.62, 18).rotateY(Math.PI).translate(0, 0, -h + 0.07), { c: '#5d6064', r: 0.4, m: 0.3 })
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(f * 0.78, f * 0.1, 0.022).translate(f * 0.56, 0, 0).rotateZ(s * 0.17 + (i / 5) * Math.PI * 2).translate(0, 0, -h + 0.024), metal)
  k.add(new THREE.CircleGeometry(f, 14).translate(0, 0, h - 0.04), DEEP)
  return k.build()
}
