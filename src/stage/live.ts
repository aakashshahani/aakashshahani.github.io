import { square } from './ask'
import { Engine } from './engine'
import { load } from './load'

/** One more set of bars for the list of projects: it moves into the picture that is pointed at, and only that one moves. */
let e: Engine | null = null, c: HTMLCanvasElement | null = null, raf = 0, last = 0, on: HTMLElement | null = null, turn = 0

/** `box` is where the shape stands, `k` how much larger than it. The bars may go anywhere in the tile around it. */
export function wake(box: HTMLElement, id: string, ground: string, k: number) {
  if (on === box) return
  rest(); on = box
  const mine = ++turn // after rest(), which calls off whatever was on its way
  load(id).then((s) => {
    if (mine !== turn) return
    if (e?.lost) { c?.remove(); e = null }
    if (!e) {
      c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
      try { e = new Engine(c) } catch { on = null; return }
    }
    const tile = box.closest('a')!; tile.prepend(c!); e.ground(ground); e.leave(); e.show(s, true)
    const t = tile.getBoundingClientRect(), b = box.getBoundingClientRect(), still = box.querySelector('img')!
    e.size(t.width, t.height, { x: b.left - t.left + b.width / 2, y: b.top - t.top + b.height / 2, size: square(b.width, b.height) * k })
    e.touch(b.left - t.left + b.width / 2, b.top - t.top + b.height / 2); last = 0
    const frame = (t: number) => {
      if (mine !== turn || !e) return
      e.tick(last ? (t - last) / 1000 : 0.001, false); if (last) still.style.opacity = '0'
      last = t; raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
  }, () => { if (mine === turn) on = null })
}
export function rest(box?: HTMLElement) {
  if (box && box !== on) return
  turn++; cancelAnimationFrame(raf)
  if (on) { on.querySelector('img')!.style.opacity = '1'; c?.remove() }
  on = null
}
export function point(box: HTMLElement, x: number, y: number) { if (on === box && e) { const r = c!.getBoundingClientRect(); e.point(x - r.left, y - r.top); e.follow(((x - r.left) / r.width) * 2 - 1, ((y - r.top) / r.height) * 2 - 1) } }
