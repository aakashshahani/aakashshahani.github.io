import type { Look } from './load'
import { PLAYS } from './play.ts'
import { LOOKS } from './shapes.ts'

/** What the shape does beside each paragraph of a project's page: how its control stands, and from where it is seen (added to its own yaw and pitch, and how much nearer). */
interface Step { /** left out: the whole shape, as at the top of the page */ v?: number; yaw?: number; pitch?: number; near?: number }
const end = (id: string) => PLAYS[id].range![1], part = (id: string, k: number) => Math.round(end(id) * k)

/** One for each paragraph in PAGES, in the same order. */
export const STEPS: Record<string, Step[]> = {
  tickforge: [{ v: end('tickforge'), yaw: 0.35, near: 1.12 }, { v: part('tickforge', 0.6), yaw: 0.9 }, { v: part('tickforge', 0.85), yaw: 0.6, pitch: -0.3 }, { v: end('tickforge'), yaw: -0.5, pitch: 0.25 }],
  highwater: [{ v: 1 }, { v: 0, yaw: -0.5, pitch: 0.3 }, { v: 0, yaw: -0.2, pitch: -0.3, near: 1.12 }, { v: 2, yaw: 0.2, pitch: 0.3 }],
  splatforge: [{ v: 6 }, { v: 25, yaw: 0.9 }, { v: 100, yaw: -1.1 }, { v: 55, yaw: -0.2, near: 1.1 }],
  scholarlens: [{ v: 0, pitch: 0.35 }, { v: 1, yaw: 0.5, near: 1.1 }, { v: 2, yaw: -0.5, pitch: -0.15 }],
  proteinbind: [{ v: 36, yaw: 0.5 }, { v: 15 }, { v: 70, yaw: -0.5, near: 1.1 }],
  jobhunt: [{ v: 0, pitch: 0.2 }, { v: 1, yaw: 0.6 }, { v: 2, yaw: -0.2, pitch: -0.25, near: 1.1 }],
  pokersim: [{ v: 30, yaw: 0.5 }, { v: 50 }, { v: 65, yaw: -0.5, pitch: -0.2 }],
  urbanflow: [{ v: 17, pitch: 0.2 }, { v: 4 }, { v: 8, yaw: 0.35, pitch: -0.2, near: 1.1 }, { v: 22, yaw: -0.35 }],
  tradepulse: [{ v: end('tradepulse'), near: 1.1 }, { v: part('tradepulse', 0.45), yaw: 0.35 }, { v: end('tradepulse'), yaw: -0.4, pitch: 0.1 }],
  fraudguard: [{ v: 15 }, { v: 45, yaw: 0.4 }, { yaw: 0.9 }, { v: 22, yaw: 0.3, pitch: 0.2 }],
  newsrec: [{ v: 0 }, { v: 2, yaw: 0.8 }, { v: 1, yaw: -0.7, near: 1.1 }],
  'agent-review-skills': [{ v: 8 }, { v: 1, yaw: 0.5 }, { v: 5, pitch: -0.2, near: 1.08 }, { v: 3, yaw: -0.5, pitch: 0.2 }],
  hongkong: [{ v: 0, near: 1.12 }, { v: 100, yaw: 0.6 }, { v: 50, yaw: 1.2, pitch: 0.3 }, { v: 0, yaw: -0.4, pitch: -0.3, near: 1.12 }],
}
export function seen(id: string, s: Step): Look {
  const l = LOOKS[id].look
  return { ...l, yaw: l.yaw + (s.yaw ?? 0), pitch: Math.max(0.05, Math.min(1.2, l.pitch + (s.pitch ?? 0))), r: l.r / (s.near ?? 1) }
}
