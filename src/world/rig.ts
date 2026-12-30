import * as THREE from 'three'
import { CITIES, NYC, latLng, subsolarPoint } from './geo'
import { FILM, film } from './film'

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
 * The opening looks at one place after another (film.ts). The camera stands a little south and east of it, so the
 * place is up and to the left of the planet's middle, clear of the film that runs beside it, and then a little
 * towards the sun, so that daylight or its edge is in the picture at any hour.
 */
function heroDir(i: number, out: THREE.Vector3) {
  const s = FILM[i]
  latLng(s.lat - 13, s.lng + 14, 1, out)
  const sunward = latLng(sun.lat, sun.lng, 1)
  return out.applyAxisAngle(sunward.crossVectors(out, sunward).normalize(), 0.16)
}
const hero = { from: heroDir(0, new THREE.Vector3()), to: heroDir(0, new THREE.Vector3()), now: heroDir(0, new THREE.Vector3()), stop: 0, t: 1, secs: 1, axis: new THREE.Vector3(), angle: 0, lift: 0 }

/** Turns the opening's camera towards the place that is on, around the planet and never through it. */
export function turnHero(dt: number, calm: boolean) {
  const stop = film.get()
  if (stop !== hero.stop) {
    hero.stop = stop
    hero.from.copy(hero.now); heroDir(stop, hero.to)
    hero.angle = hero.from.angleTo(hero.to)
    hero.axis.crossVectors(hero.from, hero.to)
    if (hero.axis.lengthSq() < 1e-8) hero.axis.set(0, 1, 0)
    hero.axis.normalize()
    hero.secs = calm ? 0.01 : 1.1 + hero.angle * 0.75
    hero.t = 0
  }
  if (hero.t >= 1) return
  hero.t = Math.min(1, hero.t + dt / hero.secs)
  const k = THREE.MathUtils.smootherstep(hero.t, 0, 1)
  hero.now.copy(hero.from).applyAxisAngle(hero.axis, hero.angle * k)
  hero.lift = Math.sin(Math.PI * k) * Math.min(0.9, hero.angle * 0.4)
}

/** Where the laptop floats: above the Gulf just west of Tampa, clear of the arc coming in from the east. */
export const DESK = { lat: CITIES[2].lat + 1.5, lng: CITIES[2].lng - 6, r: 1.2 }

const facing = (v: THREE.Vector3) => ({ lat: Math.asin(v.y) * DEG, lng: Math.atan2(v.x, v.z) * DEG })
const DEG = 180 / Math.PI

export function stationFor(name: string, narrow: boolean): Station {
  // on phones the text sits above the planet, so the planet moves down instead of right
  const side = (x: number, y: number) => (narrow ? { shiftX: 0, shiftY: y } : { shiftX: x, shiftY: 0 })
  switch (name) {
    case 'hero':
      // phones: the name is at the bottom, so the planet rides in the top half
      return { ...facing(hero.now), dist: (narrow ? 5.2 : 3.15) + hero.lift, ...side(0.2, 0.25) }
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
  if (!n) { pos.copy(hero.now).multiplyScalar(3.15); look.set(0, 0, 0); return { shiftX: 0.2, shiftY: 0 } }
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
