import * as THREE from 'three'
import type { Pose } from './engine'
import type { Far } from './abroad'
import { byId, REELS, type ReelId } from './data'

/** The city in half a minute, for people who would rather watch than walk: a list of shots, each a way for the camera
 * to go. First the wave, then one thing after another, and at the end the harbour. */

export interface Shot {
  room: 'harbour' | 'hall' | 'platform' | Far
  secs: number
  /** the camera goes along these, evenly */
  path: Pose[]
  /** where he stands, and where he walks while it lasts */
  him?: [x: number, z: number, heading: number]
  walk?: [number, number][]
  pace?: number
  /** which stop, for what is on across the platform */
  stop?: string
  /** in the city: what happens there while the camera looks on. Those with a view of their own need no path */
  act?: 'taxi' | 'wave' | 'table' | 'truck' | 'heli'
  /** where the helicopter is, how high and which way it heads; then from which side it is seen, at first and at the end, and from how high */
  fly?: [x: number, z: number, y: number, a: number, from: number, to: number, high: number, low: number]
  dusk?: number
  rain?: boolean
  /** a line in the corner: what it is, and a few words about it */
  say?: [string, string]
}

const shot = (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov = 46): Pose => ({ p: [px, py, pz], t: [tx, ty, tz], fov })

const stop = (id: string): [string, string] => { const s = byId(id)!; return [s.name, s.what] }, wall = (id: ReelId): [string, string] => [REELS[id].name, REELS[id].what]
const none: Pose[] = [shot(0, 9, 0, 1, 9, 0), shot(0, 9, 0, 1, 9, 0)]

export const TOUR: Shot[] = [
  { room: 'city', secs: 9, dusk: 0.42, act: 'wave', say: ['Typhoon', 'The sea comes over the sea wall'], path: none },
  { room: 'city', secs: 3.6, dusk: 0.7, act: 'truck', say: ['The old lorry', 'Rebuilt from photographs, dot by dot'], path: none },
  { room: 'city', secs: 3.6, dusk: 0.85, act: 'table', say: ['Chinese chess', 'Watch, or take a seat'], path: none },
  { room: 'city', secs: 3.4, dusk: 0.6, him: [-88, -9.5, -0.5], say: wall('lesson'), path: [shot(-83.6, 8.6, -17.4, -101, 16.5, 20, 54), shot(-85.8, 8.1, -14.2, -103, 17.5, 20, 50)] },
  { room: 'city', secs: 4, dusk: 1, rain: true, act: 'taxi', say: ['Red taxi', 'Pick people up, mind the traffic'], path: none },
  { room: 'floor', secs: 4, him: [2.6, 7.4, Math.PI - 0.35], say: stop('exchange'), path: [shot(-2.6, 2.5, 9.6, 0.4, 3.2, -6, 52), shot(-1.2, 2.2, 7.4, 0.4, 3.4, -6, 48)] },
  { room: 'harbour', secs: 5, him: [0, -1.55, Math.PI - 0.62], say: ['Hong Kong', 'Now have a walk yourself'], path: [shot(-3.4, 1.0, 1.7, 26, 9, -60, 50), shot(-2.0, 1.9, 2.0, 26, 11, -60, 48), shot(-1.1, 2.3, 2.5, 26, 9.5, -60, 46)] },
]

const A = new THREE.Vector3()
/** Where the camera is along a shot, 0 to 1. It is never quite still, and starts and stops softly. */
export function along(s: Shot): (k: number) => Pose {
  const line = (of: 'p' | 't') => new THREE.CatmullRomCurve3(s.path.map((q) => new THREE.Vector3(...q[of])), false, 'centripetal')
  const p = line('p'), t = line('t'), n = s.path.length - 1
  return (k) => {
    const e = 0.7 * k + 0.3 * k * k * (3 - 2 * k), i = Math.min(n - 1, Math.floor(e * n)), f = e * n - i
    const at = p.getPoint(e, A).toArray() as Pose['p']
    return { p: at, t: t.getPoint(e, A).toArray() as Pose['t'], fov: s.path[i].fov + (s.path[i + 1].fov - s.path[i].fov) * f }
  }
}
