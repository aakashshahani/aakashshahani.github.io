import * as THREE from 'three'

/**
 * Earth coordinates for the world scene. The globe has radius 1. Longitude 0 faces +z
 * once the Earth mesh is rotated by -90 degrees about y, which is how the day and night
 * textures (equirectangular, Greenwich in the middle) line up with these positions.
 */

export const D2R = Math.PI / 180

export function latLng(lat: number, lng: number, r = 1, out = new THREE.Vector3()) {
  const phi = (90 - lat) * D2R
  const theta = (90 - lng) * D2R
  return out.set(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta))
}

/** Points along the great circle from a to b, lifted into an arc of the given peak height. */
export function arcPoints(a: { lat: number; lng: number }, b: { lat: number; lng: number }, peak: number, n = 96) {
  const va = latLng(a.lat, a.lng), vb = latLng(b.lat, b.lng)
  const angle = va.angleTo(vb)
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const p = new THREE.Vector3()
    if (angle < 1e-6) p.copy(va)
    else {
      // slerp on the unit sphere
      const s = Math.sin(angle)
      p.copy(va).multiplyScalar(Math.sin((1 - t) * angle) / s).add(vb.clone().multiplyScalar(Math.sin(t * angle) / s))
    }
    p.multiplyScalar(1 + peak * Math.sin(Math.PI * t))
    pts.push(p)
  }
  return pts
}

/**
 * Where the sun is overhead right now (the subsolar point), from the date alone:
 * declination from the day of the year, longitude from UTC time with the equation of time.
 * Good to about half a degree, plenty for drawing day and night.
 */
export function subsolarPoint(date = new Date()) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0)
  const day = (date.getTime() - start) / 86_400_000
  const g = (2 * Math.PI * (day - 1)) / 365
  const decl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const eqTimeMin =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60
  const lng = -((utcMin + eqTimeMin) / 4 - 180)
  return { lat: decl / D2R, lng: ((lng + 540) % 360) - 180 }
}

/** Local time at a longitude-free place, by IANA zone, e.g. "3:12 am". */
export function localTime(zone: string, date = new Date()) {
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone }).format(date).toLowerCase()
}

export const CITIES = [
  { id: 'hk', name: 'Hong Kong', lat: 22.3193, lng: 114.1694, zone: 'Asia/Hong_Kong' },
  { id: 'hyd', name: 'Hyderabad', lat: 17.385, lng: 78.4867, zone: 'Asia/Kolkata' },
  { id: 'tpa', name: 'Tampa', lat: 28.0587, lng: -82.4139, zone: 'America/New_York' }, // USF
] as const

export const NYC = { lat: 40.7306, lng: -73.9352 }
