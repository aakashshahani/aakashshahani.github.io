/**
 * The journey's cities and local time. No three.js here: the page text imports this,
 * and anything that imports three.js would drag the whole 3D library into the first load.
 */

export const CITIES = [
  { id: 'hk', name: 'Hong Kong', lat: 22.3193, lng: 114.1694, zone: 'Asia/Hong_Kong' },
  { id: 'hyd', name: 'Hyderabad', lat: 17.385, lng: 78.4867, zone: 'Asia/Kolkata' },
  { id: 'tpa', name: 'Tampa', lat: 28.0587, lng: -82.4139, zone: 'America/New_York' }, // USF
] as const

export const NYC = { lat: 40.7306, lng: -73.9352 }

/** Local time in an IANA zone, e.g. "3:12 am". */
export function localTime(zone: string, date = new Date()) {
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone }).format(date).toLowerCase()
}

/**
 * The New York stop's state, shared by the 3D scene and the page: the hour the towers show,
 * whether the day plays by itself, weekday or weekend, and the zone under the pointer.
 */
export const nycClock = {
  hour: 8,
  playing: true,
  day: 'wd' as 'wd' | 'we',
  hover: null as null | { name: string; borough: string; pickups: number; x: number; y: number },
}

export const hourLabel = (h: number) => (h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} am` : `${h - 12} pm`)
