/** What the wind does to everything in the city that can move: read by the rain, the plants, the sea and the neon. All
 * nought in ordinary weather, and then nothing looks any different. */
export const gale = {
  /** 0 to 1 */
  uGale: { value: 0 },
  /** the way it blows: x, z. It only turns while there is no wind at all */
  uBlow: { value: { x: -0.6, y: 0.8 } },
  /** seconds that the rain has gained on the clock by falling faster */
  uMore: { value: 0 },
  /** how far the clouds have been driven on */
  uScud: { value: 0 },
  /** 0 to 1: how many of the neon signs have lost their power */
  uOut: { value: 0 },
  /** 0 to 1: the eye is overhead, a wall of cloud all round it */
  uEye: { value: 0 },
}
/** Before the eye it comes down from the north-east, off the land; after it from the south-west, in over the harbour. */
export const FIRST = { x: -0.6, y: 0.8 }, THEN = { x: 0.31, y: -0.951 }
/** The least sustained wind for the Hurricane Signal No. 10: 118 km/h, in m/s. */
export const HURRICANE = 118 / 3.6
/** How hard wind of `w` m/s drags on water, over the water's density, in m2/s2: highwater's law (Garratt 1977, capped at 0.002). */
export const drag = (w: number) => (1.15 * Math.min((0.75 + 0.067 * w) * 1e-3, 0.002) * w * w) / 1025

/** How far the sea is pushed up, in metres: from this city's still sea at 1.25 m to the level the tide gauge at Quarry Bay
 * stood at in Mangkhut, on 16 September 2018. That was 3.88 m over Chart Datum, which lies 0.146 m under the Principal
 * Datum that the city's heights are measured from. */
export const SURGE = 3.88 - 0.146 - 1.25
/** The waves on top of it, from the middle to the crest: chosen, not measured. */
export const CREST = 2.4

/** The signals in the order they go up, with the Observatory's names, their shapes and, from the top, the lamps of the night
 * signal: white, green or red. When the wind drops they come down again by way of the 8 for the wind there is then. */
export type Shape = 'T' | 'upsideT' | 'up2' | 'down' | 'glass' | 'cross'
export interface Signal { no: string; name: string; zh: string; shape: Shape; lamps: string }
export const SIGNALS: Record<string, Signal> = {
  1: { no: '1', name: 'Standby Signal', zh: '一號戒備信號', shape: 'T', lamps: 'www' },
  3: { no: '3', name: 'Strong Wind Signal', zh: '三號強風信號', shape: 'upsideT', lamps: 'gwg' },
  '8ne': { no: '8', name: 'Northeast Gale or Storm Signal', zh: '八號東北烈風或暴風信號', shape: 'up2', lamps: 'ggw' },
  '8sw': { no: '8', name: 'Southwest Gale or Storm Signal', zh: '八號西南烈風或暴風信號', shape: 'down', lamps: 'gww' },
  9: { no: '9', name: 'Increasing Gale or Storm Signal', zh: '九號烈風或暴風風力增強信號', shape: 'glass', lamps: 'ggg' },
  10: { no: '10', name: 'Hurricane Signal', zh: '十號颶風信號', shape: 'cross', lamps: 'rgr' },
}
/** from when each of them is up; '' is none */
export const HOISTS: [number, string][] = [[1.5, '1'], [4.6, '3'], [6.1, '8ne'], [7.6, '9'], [9.1, '10'], [55, '8sw'], [59, '3'], [63, '']]

/** when it strikes, in seconds from the start; each time the light flares up twice, and never more than that within a second */
export const STRIKES = [13.6, 18.4, 30.2, 34.6, 38.8, 43.4, 47.6]
export const WHOLE = 68
/** when the water starts to run off */
export const EBB = 55.5
const up = (a: number, b: number, s: number) => { const c = Math.min(1, Math.max(0, (s - a) / (b - a))); return c * c * (3 - 2 * c) }
/** The whole storm by the second: most of a day of one, in about a minute. */
export function course(s: number) {
  let light = 0, k = 0
  for (const q of STRIKES) for (const [late, much] of [[0, 1], [0.42, 0.65]]) { const a = s - q - late; if (a >= 0 && a < 0.6) light = Math.max(light, much * (1 - a / 0.6) ** 2) }
  while (k < HOISTS.length && HOISTS[k][0] <= s) k++
  const since = k ? s - HOISTS[k - 1][0] : 0
  return {
    signal: k ? HOISTS[k - 1][1] : '',
    /** how far up the mast it is */
    hoist: k ? up(0, 0.9, since) : 0,
    blow: Math.max((0.3 * up(1, 8, s) + 0.55 * up(9, 14, s)) * (1 - up(20.5, 24.4, s)), up(27, 32.5, s) * (1 - up(49, 57, s))),
    /** the eye is over by the time the wind has turned */
    turned: s > 25.6,
    eye: up(20.5, 24, s) * (1 - up(26.8, 29.5, s)),
    rain: (s > 3 && s < 20.5) || (s > 26.4 && s < 52.5),
    rise: (0.5 * up(8.5, 17, s) + 0.5 * up(19, 27, s)) * (1 - up(50, EBB, s)),
    crest: (0.4 * up(10, 18, s) + 0.6 * up(21, 28, s)) * (1 - up(49, 55, s)),
    out: up(12.5, 20, s) * (1 - up(57, 64, s)),
    /** how wet the ground stays after the rain */
    wet: s > 4 ? 1 : 0,
    light,
  }
}
/** what is going on: 0 the signals go up, 1 the wind from the land, 2 the eye, 3 the wind turns and the sea comes, 4 it dies down, 5 it has passed */
export const stage = (s: number) => (s < 10 ? 0 : s < 21.5 ? 1 : s < 27.5 ? 2 : s < 49.5 ? 3 : s < 60 ? 4 : 5)
