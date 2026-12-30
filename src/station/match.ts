import { Game, think, type Board, type Move } from './xiangqi'

/** The game of Chinese chess that is always going on at the table by the water. The table, the big wall and the screens all
 * show this one. Two computers play until a visitor sits down on Red's side. */
class Match {
  game = new Game()
  /** a visitor has Red */
  yours = false
  hard = false
  /** when the last move was made, in ms */
  at = -1e9
  n = 0
  private due = 0
  private busy = 0
  private asks = 0
  private help: Worker | null | undefined
  private reply = new Map<number, (m: Move | null) => void>()
  /** Called as often as anybody likes, by whoever is showing the game: it goes by the clock. */
  tick() {
    const now = performance.now(), g = this.game
    if (g.over) { if (!this.yours && now - this.at > 9000) this.fresh(); return }
    if ((this.yours && g.red) || this.busy) return
    if (now - this.at > 60000) { this.at = now - 420; this.due = now + 900 } // nobody has been looking for a while: on from where it stopped
    if (now < this.due) return
    const n = (this.busy = ++this.asks)
    void this.ask(g.board, g.red, g.seen, this.yours ? (this.hard ? { nodes: 90000, slack: 1 } : { nodes: 1500, slack: 26 }) : { nodes: 9000, slack: 7 }).then((m) => { if (this.busy !== n) return; this.busy = 0; if (m && !g.over) this.play(m) })
  }
  play(m: Move) {
    this.busy = 0; this.game.play(m); this.at = performance.now(); this.n++
    this.due = this.at + (this.yours ? 700 : 2100 + Math.random() * 2200)
  }
  fresh() { this.busy = 0; this.game = new Game(); this.at = performance.now(); this.n++; this.due = this.at + 1800 }
  sit(on: boolean) { if (on === this.yours) return; this.yours = on; this.fresh() }
  /** Take back your last move and the answer to it. */
  back() {
    const all = this.game.moves.map((q) => q.m), keep = all.length - (this.game.red ? 2 : 1); if (keep < 0) return
    const g = new Game(); for (const m of all.slice(0, keep)) g.play(m)
    this.busy = 0; this.game = g; this.n++; this.at = performance.now()
  }
  /** Thinking is done beside the page, so that the picture never waits for it. */
  private ask(b: Board, red: boolean, seen: Map<string, number>, o: { nodes: number; slack: number }) {
    const all = { ...o, dice: Math.random(), seen }
    if (this.help === undefined) try {
      const w = (this.help = new Worker(new URL('./chessworker.ts', import.meta.url), { type: 'module' }))
      w.onmessage = (ev: MessageEvent<{ n: number; m: Move | null }>) => { this.reply.get(ev.data.n)?.(ev.data.m); this.reply.delete(ev.data.n) }
      w.onerror = () => { this.help = null; for (const ok of this.reply.values()) ok(think(this.game.board, this.game.red, { nodes: 800 })); this.reply.clear() }
    } catch { this.help = null }
    if (!this.help) return Promise.resolve(think(b, red, { ...all, nodes: Math.min(o.nodes, 1500) }))
    const n = this.busy
    return new Promise<Move | null>((ok) => { this.reply.set(n, ok); this.help!.postMessage({ n, b, red, o: all }) })
  }
}
export const match = new Match()
