/** The streets on the island that can be walked and driven: what is known about their ground, and where the cars go. From the Lands
 * Department's open 3D map, made by station/city/big/isle.py. No three.js here, so it can be tested. */

import { beside, every, length, meets, round, within as in_, off as off_, type Beat, type Lane, type Pt } from './quarter-map.ts'

/** Corner and size in metres, in the city's own measure. */
export const ISLE = { x: -1760, z: 880, w: 800, d: 740 } as const
/** Nobody goes nearer to the edge of it than this. */
export const MARGIN = 14
export const within = (x: number, z: number, edge = 0) => in_(ISLE, x, z, edge)
/** The tunnel: the middle of its road, where it begins, how long it is, and how high it hangs, clear of masts and boats. `from` and `to` is as much of
 * it as is driven: the open air at its ends is only painted. */
export const TUBE = { x: -900, z: 330, long: 480, y: 60, from: 390, to: 750 } as const
export const inTube = (x: number, z: number) => Math.abs(x - TUBE.x) < 8 && z >= TUBE.z && z <= TUBE.z + TUBE.long
/** What drives there with the taxi: in the other of its two lanes, so that his own is free. Both go his way: 1 to the island, -1 back. */
export const bore = (way: 1 | -1): Beat => {
  const [a, b] = way > 0 ? [TUBE.z + 4, TUBE.z + TUBE.long - 4] : [TUBE.z + TUBE.long - 4, TUBE.z + 4]
  return { lanes: [{ p: [[TUBE.x - 1.95 * way, a], [TUBE.x - 1.95 * way, (a + b) / 2], [TUBE.x - 1.95 * way, b]], stop: [] }], cross: [], zebra: [], stand: { x: TUBE.x + 1.95 * way, z: way > 0 ? TUBE.from + 6 : TUBE.to - 6, a: (-Math.PI / 2) * way } }
}
/** how far a spot is from it, 0 inside */
export const off = (x: number, z: number) => off_(ISLE, x, z)

// The middle of each road, traced from the map's own kerbs.
/** the main street, from the west to the east */
export const MAIN: Pt[] = [[-1880, 940], [-1760, 995], [-1706, 1023], [-1655, 1060], [-1614, 1113], [-1593, 1139], [-1572, 1168], [-1533, 1218], [-1439, 1343], [-1402, 1395], [-1372, 1433], [-1329, 1492], [-1312, 1513], [-1289, 1525], [-1254, 1533], [-1168, 1557], [-1135, 1567], [-1116, 1584], [-1108, 1620], [-1095, 1680]]
/** the wide road between it and the piers: the side that goes east, and the side that goes west */
export const EAST: Pt[] = [[-1585, 780], [-1572, 880], [-1562, 934], [-1550, 1005], [-1533, 1047], [-1502, 1101], [-1468, 1149], [-1437, 1192], [-1404.5, 1228], [-1376.5, 1248], [-1350, 1280], [-1318, 1309], [-1281, 1322], [-1235, 1336], [-1202, 1349], [-1168, 1368], [-1110, 1388], [-1052, 1404], [-960, 1428], [-860, 1452]]
export const WEST: Pt[] = [[-860, 1468], [-960, 1442], [-1052, 1420], [-1110, 1403], [-1168, 1386], [-1218, 1372], [-1264, 1361], [-1302, 1346], [-1343, 1322], [-1379, 1295], [-1408, 1268], [-1435, 1234], [-1454, 1203], [-1472, 1177], [-1495, 1142], [-1516, 1107], [-1533, 1076], [-1552, 1038], [-1562, 1005], [-1572, 963], [-1581, 922], [-1587, 880], [-1597, 780]]
/** from the piers across both of them, up to the first street under the hill and along it to the west */
export const OVER: Pt[] = [[-1420, 805], [-1340, 820], [-1260, 850], [-1187, 907], [-1154, 917], [-1134, 928], [-1134, 949], [-1141, 980], [-1160, 1015], [-1177, 1047], [-1202, 1086], [-1222, 1126], [-1245, 1151], [-1260, 1178], [-1275, 1199], [-1295, 1238], [-1325, 1284], [-1343, 1322], [-1360, 1342], [-1381, 1372], [-1402, 1395], [-1443, 1426], [-1483, 1458], [-1495, 1463], [-1508, 1453], [-1529, 1424], [-1564, 1376], [-1595, 1334], [-1631, 1280], [-1666, 1232], [-1691, 1213], [-1714, 1192], [-1739, 1177], [-1760, 1160], [-1790, 1135], [-1840, 1090], [-1890, 1050]]

export const TRACK = 1.75
/** where people cross the main street: how far along it, and how far it is to the pavement on the left and on the right */
export const WALKS = [[660, 11.8, 8.2], [702, 9.3, 8.4]] as const
/** the open ground by the piers, where a helicopter comes down */
export const LANDING: Pt = [-1090, 1040]
/** at the kerb of the main street, its nose to the west */
export const STAND = { x: -1352, z: 1468, a: 0 }
/** Where the taxi comes up out of the tunnel: on the main street, in the lane that goes down its length to the crossing. */
export const MOUTH = 440
/** The lanes of the streets here. Hong Kong keeps left; the trams run down the middle of the main street. */
export function beat(): Beat {
  const back = (p: Pt[]) => [...p].reverse(), lane = (p: Pt[], by: number, tram = false): Lane => ({ p: round(beside(p, by)), stop: [], ...(tram ? { tram } : {}) })
  const lanes = [lane(MAIN, 5.4), lane(back(MAIN), 5.4), lane(MAIN, TRACK, true), lane(back(MAIN), TRACK, true), lane(EAST, 1.7), lane(EAST, -1.7), lane(WEST, 1.7), lane(WEST, -1.7), lane(OVER, 2), lane(back(OVER), 2)]
  const cross: Beat['cross'] = []
  for (const [road, way, back] of [[[0, 1, 2, 3], [8, 9], 30], [[4, 5, 6, 7], [8, 9], 9]] as [number[], number[], number][]) { // where people cross, the cars wait further back
    const at: Beat['cross'][number] = {}, span = (a: number, others: number[], side: number) => { let lo = 1e9, hi = -1e9; for (const b of others) { const m = meets(lanes[a].p, lanes[b].p); if (m) { lo = Math.min(lo, m[0]); hi = Math.max(hi, m[1]) } } if (lo < hi) { at[a] = [Math.max(0, lo - 2), hi + 2, side]; lanes[a].stop.push(Math.max(0, lo - back)) } }
    for (const a of road) span(a, way, 0); for (const b of way) span(b, road, 1)
    cross.push(at)
  }
  for (const l of lanes) { l.stop.sort((a, b) => a - b); if (length(l.p) < 100) throw new Error('a lane that goes nowhere') }
  // over the main street, on both sides of where the other one comes through
  const zebra = WALKS.map(([s, l, r]) => { const q = every(MAIN, 1, s)[0]; return [[q.x + q.dz * l, q.z - q.dx * l], [q.x - q.dz * r, q.z + q.dx * r]] as Pt[] })
  return { lanes, cross, zebra, stand: STAND }
}
