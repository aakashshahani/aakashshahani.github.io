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

/** The hour the New York towers are showing, written by the 3D scene, read by the page. */
export const nycClock = { hour: 8 }
