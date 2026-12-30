/** The tide, the moon and the sun at the harbour, worked out for any moment. */

/** The parts the tide is made of: how many degrees each turns in an hour, and its size, in metres. Fitted by least squares to the
 * Hong Kong Observatory's hourly predictions for Quarry Bay for 2026 and 2027 (data.weather.gov.hk); over those two years the sum
 * is within 0.031 m of them on average and 0.14 m at worst. */
const MEAN = 1.4655
const PARTS: [string, number, number, number][] = [['K1', 15.0410686, 0.0930, -0.3810], ['M2', 28.9841042, -0.3450, -0.1371], ['O1', 13.9430356, -0.3111, -0.1197], ['S2', 30.0, 0.0657, -0.1366], ['SA', 0.0410686, 0.0745, -0.1008], ['P1', 14.9589314, 0.0628, -0.0946], ['N2', 28.4397295, -0.0780, -0.0171], ['SSA', 0.0821373, -0.0480, -0.0395], ['Q1', 13.3986609, -0.0615, -0.0072], ['K2', 30.0821373, 0.0059, 0.0571], ['M4', 57.9682084, -0.0410, 0.0030], ['MS4', 58.9841042, 0.0144, -0.0212], ['MU2', 27.9682084, 0.0028, 0.0194], ['J1', 15.5854433, 0.0065, -0.0141], ['M1', 14.4920521, -0.0126, -0.0076], ['MM', 0.5443747, 0.0124, 0.0075], ['MN4', 57.4238337, -0.0119, 0.0079], ['MK3', 44.0251729, 0.0107, -0.0084], ['NU2', 28.5125831, -0.0064, 0.0116], ['2N2', 27.8953548, -0.0119, 0.0001], ['OO1', 16.1391017, -0.0095, -0.0058], ['MO3', 42.9271398, -0.0053, -0.0088], ['SK3', 45.0410686, -0.0004, 0.0097], ['T2', 29.9589333, 0.0025, -0.0087]]
const ZERO = Date.UTC(2025, 11, 31, 16) // midnight in Hong Kong as 2026 began

/** Metres above chart datum. */
export function tide(when: number): number {
  const h = (when - ZERO) / 3.6e6; let s = MEAN
  for (const [, turn, a, b] of PARTS) { const q = ((turn * h) % 360) * (Math.PI / 180); s += a * Math.cos(q) + b * Math.sin(q) }
  return s
}
/** The next time it turns, and whether it is high water then. */
export function turns(when: number): { at: number; high: boolean; level: number } {
  const step = 6e4 * 5; let a = tide(when), b = tide(when + step); const up = b > a
  for (let t = when + step; ; t += step) { a = b; b = tide(t + step); if (b > a !== up || t > when + 1.8e8) return { at: t, high: up, level: a } }
}
/** How old the moon is, 0 new, 0.5 full, 1 new again, to about half a day. */
export const moon = (when: number) => { const d = (when - Date.UTC(2000, 0, 6, 18, 14)) / 8.64e7 / 29.530588853; return d - Math.floor(d) }
/** Sunrise and sunset in hours of Hong Kong time, to a couple of minutes. */
export function sun(when: number): [number, number] {
  const local = new Date(when + 2.88e7), n = Math.floor((Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - Date.UTC(local.getUTCFullYear(), 0, 0)) / 8.64e7), g = (2 * Math.PI * (n - 1)) / 365
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const lat = (22.302 * Math.PI) / 180, half = (Math.acos(Math.cos((90.833 * Math.PI) / 180) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) * 180) / Math.PI, noon = 720 - 4 * 114.174 - eq + 480
  return [(noon - 4 * half) / 60, (noon + 4 * half) / 60]
}
/** The usual temperature of each month at the Hong Kong Observatory, 1991 to 2020: the day's low, its mean and its high. */
export const USUAL: [number, number, number][] = [[14.6, 16.5, 18.7], [15.3, 17.1, 19.4], [17.6, 19.5, 21.9], [21.1, 23.0, 25.6], [24.5, 26.3, 28.8], [26.5, 28.3, 30.7], [26.9, 28.9, 31.6], [26.7, 28.7, 31.3], [26.1, 27.9, 30.5], [23.9, 25.7, 28.1], [20.3, 22.2, 24.5], [16.2, 18.2, 20.4]]
