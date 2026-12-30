import type { Engine } from '../engine'
import { beat, ISLE, MAIN, MARGIN, OVER } from './isle-map'
import { every, type Pt } from './quarter-map'
import { Streets, type Line, type Strips } from './quarter'

/** The streets on the island: rails down the middle of the main one, and signs over it. In public/city/isle; comes when somebody is on the way there. */
export class Isle extends Streets {
  constructor(e: Engine) { super(e, { from: '/city/isle', box: ISLE, edge: [MARGIN, MARGIN, MARGIN, MARGIN], turn: 0.639 }) }
  protected lanes() { return beat() }
  protected lines(lines: Line, s: Strips) {
    const { lanes, cross } = this.beat, over = (i: number) => cross.flatMap((c) => (c[i] ? [[c[i][0] - 1, c[i][1] + 1] as [number, number]] : [])), mid = (a: Pt[], by: number) => every(a, 3).map((q) => [q.x + q.dz * by, q.z - q.dx * by] as Pt)
    lanes.forEach((l, i) => {
      if (!l.tram) return
      for (const by of [-0.7125, -0.2375, 0.2375, 0.7125]) s.line(every(mid(l.p, by), 1), 0.24, 1, 0, 1e9, by)
      for (const by of [-0.5335, 0.5335]) s.line(every(mid(l.p, by), 1), 0.035, 2)
      lines(mid(l.p, 1.75), null, over(i))
    })
    // between the two lanes of each side of the wide road
    for (const i of [4, 6]) lines(mid(lanes[i].p, -1.7), [2, 4], over(i))
    lines(mid(lanes[8].p, -2), [3, 3], over(8))
  }
  protected hooks() { return [...this.walls(MAIN, 21, 330, 980), ...this.walls(OVER, 17, 640, 900)] }
}
