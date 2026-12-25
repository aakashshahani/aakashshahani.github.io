const FULL = Math.PI * 2
const turn = (a: number, b: number) => ((((b - a + Math.PI) % FULL) + FULL) % FULL) - Math.PI
const ease = (x: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

/** What the camera needs to know about him to come round behind him. */
export type Steps = {
  /** where it looks, and where he is facing */
  view: number; heading: number; speed: number
  /** seconds since the visitor last turned it by hand */
  settled: number
  /** walked with the keys */
  led: boolean
  /** he stands for a picture: it stays where it is */
  posed: boolean
  /** nobody has the keys, or he is being filmed: it stops when he does */
  staged: boolean
}

/** Swings the camera round behind him, whichever way he walks, and finishes the turn after he has stopped. */
export class Follow {
  private swing = 0
  private owed = false
  reset() { this.swing = 0; this.owed = false }
  /** How far to turn in this step. */
  step(dt: number, q: Steps) {
    let t = turn(q.view, q.heading)
    if (Math.abs(t) > 2 && t * this.swing < 0) t += Math.sign(this.swing) * FULL // half way round: keep going the same way
    if (q.posed || q.staged) this.owed = false
    else if (q.speed > 0.3) this.owed = true
    else if (q.settled < 0.1 || Math.abs(t) < 0.03) this.owed = false // turned by hand while he stands: it stays there
    const walking = ease(q.settled, 0.7, 1.9) * ease(q.speed, 0.1, 1.1), sharp = q.led ? ease(Math.abs(t), 0.7, 1.1) : 0
    const k = q.posed ? 0 : Math.max(walking, sharp, this.owed ? ease(q.settled, 0.7, 1.9) * 0.8 : 0)
    const ask = Math.min(3.2, Math.max(-3.2, t * 2.8)) * k
    this.swing += (ask - this.swing) * (1 - Math.exp(-dt * 6))
    return this.swing * dt
  }
}
