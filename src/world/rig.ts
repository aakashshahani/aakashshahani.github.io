import * as THREE from 'three'
import { CITIES, NYC, latLng, subsolarPoint } from './geo'

/**
 * Scroll drives the camera. Sections mark themselves with data-station="<name>"; the rig
 * finds the two stations around the middle of the viewport and blends between them. This
 * lives outside React so scrolling never re-renders anything.
 */

export interface Station {
  lat: number
  lng: number
  dist: number
  /** where the planet sits on screen, as a fraction of the viewport (0 = centred) */
  shiftX: number
  shiftY: number
  /** look at this point on the surface instead of the planet's centre (0 = centre, 1 = the point) */
  look?: { lat: number; lng: number; amount: number }
}

const sun = subsolarPoint()

/**
 * The opening view: whichever of the three cities is closest to just past dusk right now
 * (about 110 degrees from the point under the sun), seen from a quarter of the way toward
 * the sun, so its lights are on and daylight still shows on the planet's edge.
 */
function heroView(): { lat: number; lng: number } {
  const s = latLng(sun.lat, sun.lng)
  let best: (typeof CITIES)[number] = CITIES[0], bestErr = Infinity
  for (const c of CITIES) {
    const sep = (latLng(c.lat, c.lng).angleTo(s) * 180) / Math.PI
    if (Math.abs(sep - 110) < bestErr) { bestErr = Math.abs(sep - 110); best = c }
  }
  const c = latLng(best.lat, best.lng)
  const angle = c.angleTo(s)
  const t = 0.25
  const v = c.clone().multiplyScalar(Math.sin((1 - t) * angle)).addScaledVector(s, Math.sin(t * angle)).normalize()
  return { lat: (Math.asin(v.y) * 180) / Math.PI, lng: (Math.atan2(v.x, v.z) * 180) / Math.PI }
}
const hero = heroView()

/** Where the laptop floats: above the Gulf just west of Tampa, clear of the arc coming in from the east. */
export const DESK = { lat: CITIES[2].lat + 1.5, lng: CITIES[2].lng - 6, r: 1.2 }

export function stationFor(name: string, narrow: boolean): Station {
  // on phones the text sits above the planet, so the planet moves down instead of right
  const side = (x: number, y: number) => (narrow ? { shiftX: 0, shiftY: y } : { shiftX: x, shiftY: 0 })
  switch (name) {
    case 'hero':
      // one of the three cities just after dusk, for the visitor's own moment (heroView)
      // phones: the name sits at the bottom, so the planet rides in the top half
      return { lat: hero.lat, lng: hero.lng, dist: narrow ? 5.4 : 3.3, ...side(0.22, 0.24) }
    case 'hk':
    case 'hyd':
    case 'tpa': {
      const c = CITIES.find((x) => x.id === name)!
      return { lat: c.lat - 6, lng: c.lng, dist: narrow ? 2.3 : 1.85, ...side(0.22, -0.2) }
    }
    case 'desk': {
      // close on the laptop floating over Tampa
      const c = CITIES[2]
      return { lat: c.lat - 3, lng: c.lng + 1.5, dist: narrow ? 2.15 : 1.75, ...side(0.2, 0.13), look: { lat: DESK.lat, lng: DESK.lng, amount: DESK.r } }
    }
    case 'orbit':
      // planet a little right of centre on desktop so the Work heading stays clear of the ring
      return { lat: 12, lng: -40, dist: narrow ? 6.4 : 5.3, ...side(0.11, 0.08) }
    case 'nyc-in':
      // the dive: high over the eastern seaboard, already looking at the city
      return { lat: NYC.lat - 4, lng: NYC.lng + 3, dist: narrow ? 1.6 : 1.45, ...side(0.24, -0.3), look: { lat: NYC.lat, lng: NYC.lng, amount: 1 } }
    case 'nyc':
      // low and oblique from the south-east, over the harbour, looking up Manhattan
      return { lat: NYC.lat - 0.3, lng: NYC.lng + 0.22, dist: narrow ? 1.04 : 1.022, ...side(0.26, -0.34), look: { lat: NYC.lat + 0.02, lng: NYC.lng, amount: 1 } }
    default:
      return { lat: 8, lng: -60, dist: narrow ? 6.8 : 5.2, ...side(0, 0) }
  }
}

export const rig = {
  /** continuous station index: 2.5 = halfway from station 2 to 3 */
  stationFloat: 0,
  names: [] as string[],
  positions: [] as number[], // document y of each station's anchor
  narrow: false,
}

export function measureStations() {
  const els = Array.from(document.querySelectorAll<HTMLElement>('[data-station]'))
  rig.names = els.map((e) => e.dataset.station!)
  rig.positions = els.map((e) => {
    const r = e.getBoundingClientRect()
    return r.top + window.scrollY + Math.min(r.height, window.innerHeight) / 2
  })
  rig.narrow = window.innerWidth < 760
}

export function updateStationFloat() {
  const c = window.scrollY + window.innerHeight / 2
  const p = rig.positions
  if (!p.length) return
  if (c <= p[0]) { rig.stationFloat = 0; return }
  for (let i = 0; i < p.length - 1; i++) {
    if (c < p[i + 1]) {
      const t = (c - p[i]) / (p[i + 1] - p[i])
      rig.stationFloat = i + t * t * (3 - 2 * t)
      return
    }
  }
  rig.stationFloat = p.length - 1
}

const a = new THREE.Vector3(), b = new THREE.Vector3(), la = new THREE.Vector3(), lb = new THREE.Vector3()

function lookPoint(s: Station, out: THREE.Vector3) {
  return s.look ? latLng(s.look.lat, s.look.lng, 1, out).multiplyScalar(s.look.amount) : out.set(0, 0, 0)
}

/** Camera position, what it looks at, and the screen shift for the current scroll. */
export function cameraAt(pos: THREE.Vector3, look: THREE.Vector3): { shiftX: number; shiftY: number } {
  const n = rig.names.length
  if (!n) { latLng(hero.lat, hero.lng, 3.3, pos); look.set(0, 0, 0); return { shiftX: 0.22, shiftY: 0 } }
  const i = Math.min(n - 1, Math.floor(rig.stationFloat))
  const j = Math.min(n - 1, i + 1)
  const t = rig.stationFloat - i
  const s0 = stationFor(rig.names[i], rig.narrow), s1 = stationFor(rig.names[j], rig.narrow)
  latLng(s0.lat, s0.lng, 1, a)
  latLng(s1.lat, s1.lng, 1, b)
  // spherical blend of the viewing direction, so the camera swings around the planet
  const angle = a.angleTo(b)
  if (angle > 1e-5) {
    const s = Math.sin(angle)
    pos.copy(a).multiplyScalar(Math.sin((1 - t) * angle) / s).addScaledVector(b, Math.sin(t * angle) / s)
  } else pos.copy(a)
  // pull back a little mid-flight on long hops so the arc reads
  const lift = Math.sin(Math.PI * t) * Math.min(1.2, angle * 0.6)
  pos.normalize().multiplyScalar(THREE.MathUtils.lerp(s0.dist, s1.dist, t) + lift)
  look.lerpVectors(lookPoint(s0, la), lookPoint(s1, lb), t)
  return { shiftX: THREE.MathUtils.lerp(s0.shiftX, s1.shiftX, t), shiftY: THREE.MathUtils.lerp(s0.shiftY, s1.shiftY, t) }
}

export const sunDirection = latLng(sun.lat, sun.lng, 1).normalize()

/**
 * 1 while the camera is at any of the named stations (or between two of them), fading to 0
 * by `width` stations away. A stop can span several anchors, like the New York hold.
 */
export function nearStation(names: string | string[], width = 0.8) {
  const list = typeof names === 'string' ? [names] : names
  let lo = Infinity, hi = -Infinity
  rig.names.forEach((n, i) => { if (list.includes(n)) { lo = Math.min(lo, i); hi = Math.max(hi, i) } })
  if (lo === Infinity) return 0
  const f = rig.stationFloat
  const d = f < lo ? lo - f : f > hi ? f - hi : 0
  return 1 - THREE.MathUtils.smoothstep(d, width * 0.3, width)
}

/** First index of a station, or -1. */
export const stationIndex = (name: string) => rig.names.indexOf(name)
