/** News travels: something happens, those beside it look, and the ones next to them look because somebody looked. A
 * finger goes up, a telephone comes out, and a little later it is over. Only numbers here: who, when and what. */

export type Stirs = 'crash' | 'horn' | 'thunder' | 'surge' | 'fireworks' | 'basket' | 'bump' | 'hello'
/** What somebody does about it. `look` turns the head and goes on; all the rest stop for it. `near` goes a few steps closer. */
export type Role = 'look' | 'stop' | 'point' | 'photo' | 'gasp' | 'flinch' | 'near' | 'wave' | 'hail' | 'nod'

/** Somebody who may notice. `open`: 0 has other things to do, 1 may turn the head, 2 may stop as well. */
export interface Ear { body: object; x: number; z: number; bold: number; open: 0 | 1 | 2; /** who they are out with */ pal?: object }
export interface News {
  /** `met`: he stands before them; `asked`: he has greeted them */ kind: Stirs | 'met' | 'asked'; id: number; x: number; z: number; role: Role
  /** seconds from when it happened until they notice, and until it is over for them */ at: number; end: number; now: number
  /** where whoever they noticed it from was standing: that is where they look first */ from: { x: number; z: number } | null
  /** the crowd's own mark, how far they are with it: 0 have not noticed yet */ step: number
}

/** How far each is noticed, how near somebody notices without being told, which part of them do anything, how long it holds them, and
 * what they do with how much weight. `far`: up in the sky or out on the water, so that everybody has the same chance to see it first. */
interface Rule { reach: number; near: number; share: number; secs: number; far?: boolean; rest: number; does: Partial<Record<Role, number>> }
export const RULES: Record<Stirs, Rule> = {
  crash: { reach: 34, near: 10, share: 1 / 3, secs: 5.5, rest: 7, does: { look: 3, stop: 3, point: 2, photo: 2, gasp: 2, near: 2 } },
  horn: { reach: 16, near: 9, share: 0.2, secs: 1.6, rest: 9, does: { look: 5, stop: 1 } },
  thunder: { reach: 40, near: 0, share: 0.25, secs: 2.2, far: true, rest: 9, does: { look: 5, stop: 2, point: 1 } },
  surge: { reach: 45, near: 0, share: 1 / 3, secs: 6, far: true, rest: 20, does: { stop: 3, point: 3, photo: 2, gasp: 2, look: 1 } },
  fireworks: { reach: 45, near: 0, share: 1 / 3, secs: 6.5, far: true, rest: 20, does: { stop: 4, photo: 3, point: 2, look: 2 } },
  basket: { reach: 22, near: 12, share: 1 / 3, secs: 2.4, rest: 5, does: { hail: 3, stop: 2, look: 3 } },
  bump: { reach: 8, near: 6, share: 0.25, secs: 1.4, rest: 6, does: { look: 5, stop: 1 } },
  hello: { reach: 10, near: 10, share: 1 / 3, secs: 2.6, rest: 6, does: { wave: 4, hail: 1, nod: 2, look: 3 } },
}
/** metres a second from one person to the next, how far apart they may stand for that, seconds until all is over, and for how long
 * whoever has been through something is not to be impressed */
export const SPEED = 6, ACROSS = 13, OVER = 15, CALM = 20
/** at most this many at once do the same, however many there are */
const MOST: Partial<Record<Role, number>> = { point: 2, photo: 3, gasp: 2, near: 2, hail: 3 }
/** what a grown-up does with something behind them, a little later than the eyes */
const LAG = 0.25

export interface Told { kind: Stirs; id: number; x: number; z: number; way?: number; t: number }
export class Stir {
  private now = 0
  private n = 0
  private seed = 11
  private news = new Map<object, News>()
  private calm = new WeakMap<object, number>()
  private last: { kind: Stirs; x: number; z: number; t: number }[] = []
  private due: Told | null = null
  private ears: Ear[] = []
  /** Something has happened, and whoever is about says so with `hear`. */
  asking = false
  /** somebody he has met has a word for him; whoever deals with it takes it away again */
  word: { who: { file: string }; from: { x: number; z: number }; woman: boolean } | null = null

  private r() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647 }
  /** Is there anything at all to look up? */
  get live() { return this.news.size > 0 }
  /** What this one has heard about and is not done with. */
  of(body: object) { return this.news.get(body) }
  /** Done with it, or something better to do. */
  drop(body: object) { this.news.delete(body) }

  /** Something happens at x, z. `way`: only for those in front of somebody who faces this way. Says whether it was news: the same again within
   * a few seconds, or while the last thing is still going round, is not. */
  tell(kind: Stirs, x: number, z: number, way?: number) {
    const rule = RULES[kind]
    this.last = this.last.filter((l) => this.now - l.t < 30)
    if (this.last.some((l) => l.kind === kind && this.now - l.t < rule.rest && (rule.far || Math.hypot(l.x - x, l.z - z) < 40))) return false
    if (this.due && RULES[this.due.kind].share > rule.share) return false // one thing at a time, the bigger one first
    this.last.push({ kind, x, z, t: this.now })
    this.due = { kind, x, z, way, t: this.now, id: ++this.n }; this.asking = false; this.ears.length = 0
    return true
  }
  /** While `asking`: this one is near enough to be told. */
  hear(e: Ear) { this.ears.push(e) }

  /** Before anybody moves. */
  step(dt: number) {
    this.now += dt
    if (this.news.size) for (const [b, n] of this.news) if ((n.now += dt) > n.end) this.news.delete(b)
    const d = this.due; if (!d) return
    if (!this.asking) { this.asking = true; return } // they are asked once, during the frame that follows
    this.asking = false; this.due = null
    for (const { body, news } of this.spread(d, this.ears)) { this.news.set(body, news); this.calm.set(body, this.now + news.end) }
    this.ears.length = 0
  }

  /** Who of these notices, from whom, and what they do about it. */
  spread(d: Told, ears: readonly Ear[]) {
    const rule = RULES[d.kind], out: { body: object; ear: Ear; news: News }[] = []
    const all = ears.map((e) => ({ e, d: Math.hypot(e.x - d.x, e.z - d.z) })).filter((q) => (rule.far || q.d <= rule.reach) && (d.way === undefined || (Math.abs(off(d.way, Math.atan2(q.e.x - d.x, q.e.z - d.z))) < 1.1 && q.d > 0.3)))
    let most = Math.max(1, Math.floor(all.length * rule.share + 1e-9))
    const open = all.filter(({ e }) => e.open && this.now - (this.calm.get(e.body) ?? -99) > CALM)
    // whoever is close is more likely to be one of them, and so is somebody who is easily interested
    let some = open.filter((q) => this.r() < rule.share * (rule.far ? 1.3 : q.d < rule.near ? 1.9 : 1.15) * (0.6 + 0.8 * q.e.bold))
    if (!some.length) { const first = open.filter((q) => rule.far || q.d < rule.near).sort((a, b) => a.d - b.d)[0]; if (!first) return out; some = [first] }
    // by themselves, or else from the first one near them who has turned round: 6 metres take a second
    const know = some.map((q) => ({ ...q, t: rule.far ? (1 - q.e.bold) * 5 + 0.3 : q.d < rule.near ? 0.12 + (1 - q.e.bold) * 0.4 + q.d / 25 : Infinity, by: null as Ear | null, done: false }))
    if (rule.far) know.sort((a, b) => a.t - b.t).forEach((q, i) => { if (i >= Math.max(1, know.length / 4)) q.t += 2 })
    if (know.every((q) => q.t === Infinity)) { const q = know.reduce((a, b) => (b.d < a.d ? b : a)); q.t = 0.3 + q.d / SPEED } // nobody beside it: the nearest one hears it
    const used: Partial<Record<Role, number>> = {}
    while (most > 0) {
      let q: (typeof know)[number] | null = null
      for (const o of know) if (!o.done && o.t < Infinity && (!q || o.t < q.t)) q = o
      if (!q || q.t > OVER * 0.42) break
      q.done = true; most--
      for (const o of know) if (!o.done) { const l = Math.hypot(o.e.x - q.e.x, o.e.z - q.e.z), t = q.t + LAG + l / SPEED; if (l <= ACROSS && t < o.t) { o.t = t; o.by = q.e } }
      const pal = q.e.pal && open.find((o) => o.e.body === q.e.pal && !out.some((p) => p.body === o.e.body))
      // two who are out together stop together or not at all
      let role = this.role(rule, q.e, q.d, used, out); if (role !== 'look' && q.e.pal && (!pal || most < 1)) role = 'look'
      const secs = role === 'look' ? 1 + this.r() * 0.9 : rule.secs * (0.75 + 0.5 * this.r()), news = (at: number, role: Role, by: Ear | null): News => ({ kind: d.kind, id: d.id, x: d.x, z: d.z, role, at, end: Math.min(OVER, at + secs), now: 0, from: by && { x: by.x, z: by.z }, step: 0 })
      used[role] = (used[role] ?? 0) + 1; out.push({ body: q.e.body, ear: q.e, news: news(q.t, role, q.by) })
      if (role !== 'look' && pal) { most--; const o = know.find((k) => k.e === pal.e); if (o) o.done = true; out.push({ body: pal.e.body, ear: pal.e, news: news(q.t + 0.35, 'stop', q.e) }) }
    }
    return out
  }
  /** What somebody does: not what the one beside them does already, and nobody goes closer who is close. */
  private role(rule: Rule, e: Ear, d: number, used: Partial<Record<Role, number>>, out: { ear: Ear; news: News }[]): Role {
    if (e.open < 2) return 'look'
    const by = new Set(out.filter((o) => Math.hypot(o.ear.x - e.x, o.ear.z - e.z) < 3.5).map((o) => o.news.role))
    if (rule === RULES.crash && d < 6 && !by.has('flinch') && (used.flinch ?? 0) < 2) return 'flinch' // right beside it: a start, before anything else
    let sum = 0; const list: [Role, number][] = []
    for (const [r, w] of Object.entries(rule.does) as [Role, number][]) {
      if ((used[r] ?? 0) >= (MOST[r] ?? 99) || (r !== 'look' && r !== 'stop' && by.has(r)) || (r === 'near' && (d < 8 || d > 18 || e.pal || e.bold < 0.4))) continue
      // the bold ones point and come closer, the shy ones hold a hand before their mouth or only nod
      const k = w * (r === 'point' || r === 'near' || r === 'hail' ? 0.3 + 1.4 * e.bold : r === 'gasp' || r === 'nod' ? 1.7 - 1.4 * e.bold : 1); list.push([r, k]); sum += k
    }
    let k = this.r() * sum; for (const [r, w] of list) if ((k -= w) <= 0) return r
    return 'look'
  }
  private known = new WeakMap<object, number>()
  /** Between him and one of them: he has greeted them, whatever else is going on, or stands before them, which is nothing new to somebody he
   * has just met or who is looking at something. */
  meet(body: object, him: { x: number; z: number }, role: Role, secs: number, kind: 'met' | 'asked' = 'asked', at = 0) {
    if (kind === 'met' && (this.news.has(body) || this.now - (this.known.get(body) ?? -99) < 40)) return false
    this.known.set(body, this.now)
    this.news.set(body, { kind, id: ++this.n, x: him.x, z: him.z, role, at, end: at + secs, now: 0, from: null, step: 0 })
    return true
  }
}
export const stir = new Stir()

/** How somebody waves back, by what they are like: one only nods, most lift a hand, a few throw up both arms. `asked`: he waved at them
 * and nobody else, which nobody leaves at a nod. */
export const answers = (bold: number, asked = true): Role => (bold > 0.72 ? 'hail' : bold < 0.3 && !asked ? 'nod' : 'wave')

const off = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
interface Him { pos: { x: number; z: number }; heading: number; speed: number }
/** He stands in front of somebody, and after a second they notice. Once each, until he has been well away for a while. */
export class Regard {
  private who: object | null = null
  private t = 0
  private now = 0
  private met = new Map<object, number>()
  /** Returns whoever has just noticed him. `lists`: everybody about, with how fast they go. */
  step(dt: number, him: Him, ...lists: (readonly { x: number; z: number; u: number; v: number }[])[]) {
    this.now += dt
    if (him.speed > 0.15) { this.who = null; this.t = 0; return null }
    let best: (typeof lists)[number][number] | null = null, near = 2.3
    for (const list of lists) for (const q of list) {
      const x = q.x - him.pos.x, z = q.z - him.pos.z; if (x > near || x < -near || z > near || z < -near) continue
      const d = Math.hypot(x, z); if (d >= near || d < 0.2 || Math.abs(off(him.heading, Math.atan2(x, z))) > 0.62 || Math.abs(q.u) + Math.abs(q.v) > 0.5) continue
      near = d; best = q
    }
    if (best !== this.who) { this.who = best; this.t = 0 }
    if (!best || (this.t += dt) < 1.05) return null
    const was = this.met.get(best) ?? -99; this.met.set(best, this.now) // for as long as he stays it is the same meeting
    if (this.met.size > 40) for (const [b, t] of this.met) if (this.now - t > 45) this.met.delete(b)
    return this.now - was > 40 ? best : null
  }
}
