import * as THREE from 'three'
import type { Pose } from './engine'
import type { Far } from './abroad'
import { experience } from '../data/content'
import { byId } from './data'

/** The whole city in a little over a minute, for people who would rather watch than walk: a list of shots, each
 * a way for the camera to go. He is in most of them. */

export interface Shot {
  room: 'harbour' | 'hall' | 'platform' | Far
  secs: number
  /** the camera goes along these, evenly */
  path: Pose[]
  /** where he stands, and where he walks while it lasts */
  him?: [x: number, z: number, heading: number]
  walk?: [number, number][]
  pace?: number
  /** the project playing on the wall across the platform */
  stop?: string
  /** in the city: what happens there while the camera looks on. Those with a view of their own need no path */
  act?: 'taxi' | 'flood' | 'table' | 'truck' | 'heli'
  /** where the helicopter is, how high and which way it heads; then from which side it is seen, at first and at the end, and from how high */
  fly?: [x: number, z: number, y: number, a: number, from: number, to: number, high: number, low: number]
  dusk?: number
  rain?: boolean
  /** a line in the corner: what it is, and a few words about it */
  say?: [string, string]
}

/** A job, as a caption. */
const job = (i: number): [string, string] => [experience[i].role, `${experience[i].org}, ${experience[i].current ? 'now' : experience[i].period}`]
const shot = (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov = 46): Pose => ({ p: [px, py, pz], t: [tx, ty, tz], fov })

/** A project, as a caption. */
const made = (id: string): [string, string] => { const s = byId(id)!; return [s.project, s.what] }
const none: Pose[] = [shot(0, 9, 0, 1, 9, 0), shot(0, 9, 0, 1, 9, 0)]

export const TOUR: Shot[] = [
  { room: 'harbour', secs: 3.4, him: [0, -1.55, Math.PI - 0.62], say: ['Aakash Shahani', 'Software and ML engineer'], path: [shot(1.05, 1.66, -3.0, -0.35, 1.6, -1.1, 40), shot(0.72, 1.7, -2.75, -0.25, 1.63, -1.2, 38)] },
  { room: 'harbour', secs: 3.2, him: [0, -1.55, Math.PI - 0.62], say: ['Aakash Shahani', 'Software and ML engineer'], path: [shot(-3.4, 1.0, 1.7, 26, 9, -60, 50), shot(-2.0, 1.9, 2.0, 26, 11, -60, 48), shot(-1.1, 2.3, 2.5, 26, 9.5, -60, 46)] },
  { room: 'hall', secs: 3.2, him: [0.35, 9.2, Math.PI], walk: [[0, 4.6]], pace: 1.35, path: [shot(-2.6, 2.7, 13.2, 0.4, 1.7, -4, 50), shot(-1.0, 2.1, 10.4, 0.2, 1.7, -8, 48)] },
  { room: 'platform', stop: 'tickforge', secs: 3.4, him: [-6, 2.7, 0.7], say: made('tickforge'), path: [shot(0.9, 2.15, 2.05, 0.2, 1.75, 5.1, 60), shot(0.2, 2.1, 1.8, 0.02, 1.75, 5.1, 56)] },
  { room: 'city', secs: 4.6, dusk: 0.42, him: [-187, 166, -0.62], say: ['A real city', 'from Hong Kong\u2019s open 3D map'], path: [shot(-330, 46, 262, -120, 16, 60, 50), shot(-262, 30, 246, -100, 20, 40, 50), shot(-214, 20, 214, -80, 22, 20, 52)] },
  { room: 'city', secs: 3.6, dusk: 0.42, him: [-189, 168.6, 0.76], walk: [[-182, 176]], pace: 1.3, path: [shot(-185.8, 10.35, 170.6, -189, 10.62, 168.7, 44), shot(-181.6, 10.55, 175.0, -185, 10.66, 172.8, 42)] },
  { room: 'city', secs: 4.8, dusk: 0.5, act: 'flood', say: made('highwater'), path: none },
  { room: 'city', secs: 4, dusk: 0.85, act: 'table', say: made('pokersim'), path: none },
  { room: 'city', secs: 3.6, dusk: 0.7, act: 'truck', say: made('splatforge'), path: none },
  { room: 'city', secs: 4.6, dusk: 0.42, act: 'heli', fly: [91, 128, 60, Math.PI / 2, 0.28, -0.05, -0.04, -0.02], path: none },
  { room: 'city', secs: 3.8, dusk: 0.6, him: [-88, -9.5, -0.5], say: made('scholarlens'), path: [shot(-83.6, 8.6, -17.4, -101, 16.5, 20, 54), shot(-85.8, 8.1, -14.2, -103, 17.5, 20, 50)] },
  { room: 'city', secs: 3.6, dusk: 1, path: [shot(196, 22, 262, 262, 32, 150, 50), shot(238, 13, 238, 284, 34, 150, 50)] }, // the pictures in bulbs along the water
  { room: 'city', secs: 4.6, dusk: 1, rain: true, act: 'taxi', say: made('urbanflow'), path: none },
  { room: 'city', secs: 3.6, dusk: 1, rain: true, him: [96, 17.5, 3.1], walk: [[95.6, 7]], pace: 1.3, path: [shot(97.6, 5.7, 24, 95.6, 7.0, 0, 50), shot(96.9, 6.2, 19.4, 95.4, 7.3, -6, 48)] },
  { room: 'ferry', secs: 3.7, him: [-1.1, -9.6, Math.PI], walk: [[-1.5, -10.7]], pace: 0.9, say: job(0), path: [shot(0.35, 1.95, 1.2, -0.2, 1.7, -14, 52), shot(0.25, 1.85, -4.6, -0.6, 2.2, -16, 50)] },
  { room: 'ferry', secs: 3.7, him: [-1.5, -10.7, Math.PI], say: job(1), path: [shot(-0.5, 1.75, -6.9, -2.6, 2.5, -17, 48), shot(-1.0, 1.9, -7.7, -3.2, 3.0, -17, 46)] },
  { room: 'night', secs: 3.2, him: [-9, 8.3, Math.PI / 2], walk: [[4, 8.4]], pace: 1.4, path: [shot(-27, 5.6, 1.6, 0, 3.2, 5.4, 46), shot(-17, 3.0, 4.2, 6, 2.6, 6.2, 48)] },
  { room: 'night', secs: 4, him: [-13.6, 8.5, Math.PI / 2], walk: [[1.5, 8.5]], pace: 1.75, say: ['Four more projects', 'in the shop windows'], path: [shot(-19.4, 2.75, 7.55, -12.5, 2.5, 9.2, 52), shot(-4.4, 2.6, 7.5, 3.0, 2.35, 9.2, 52)] },
  { room: 'market', secs: 3.2, him: [-15.2, 0.1, Math.PI / 2], walk: [[-4.5, 0.2]], pace: 1.4, path: [shot(-19.6, 2.3, -0.5, -4, 1.9, 0.3, 50), shot(-9.6, 1.9, -0.7, 6, 1.8, 0.4, 48)] },
  { room: 'cafe', secs: 3.2, him: [-2.4, 0, Math.PI / 2], walk: [[0.9, -0.1]], pace: 0.9, say: ['Skills', 'are on the menu'], path: [shot(-5.0, 1.75, -0.35, 3, 1.75, 0.1, 48), shot(-3.0, 1.75, 0.45, 6, 2.0, 0, 44)] },
  { room: 'court', secs: 3.0, him: [1.1, -3.4, Math.PI], path: [shot(4.2, 0.9, 2.4, 0.2, 2.6, -8, 50), shot(2.8, 1.7, 0.6, 0, 2.7, -8, 48)] },
  { room: 'races', secs: 3.0, him: [1.3, -1.7, Math.PI], path: [shot(4.4, 1.9, 2.6, -6, 1.2, -14, 48), shot(2.4, 2.1, 1.4, 5, 1.2, -14, 48)] },
  { room: 'peak', secs: 4, him: [0.4, -2.0, Math.PI], path: [shot(2.6, 2.3, 1.5, 0.4, 0.75, -8, 42), shot(1.3, 3.1, 0.7, 0.9, 0.1, -8, 40)] },
  { room: 'dawn', secs: 4.4, him: [0.4, -14.4, Math.PI], path: [shot(-4.4, 10.3, -8.6, -4.0, 14.5, -52, 56), shot(1.2, 11.2, -8.2, -2, 15.5, -52, 54)] },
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
