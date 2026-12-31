/**
 * Reads the words that are on the screen and cuts them into small upright bars, which can then leave as this page and
 * land as the next. The words themselves stay in the document: this only looks at them.
 */
export interface Ink { /** x, y, half width, half height, color, stays (1) or folds away (0): six numbers a bar, those of the title first */ bars: Float32Array; title: number; count: number; /** large enough that its letters look well when they stay built of bars */ stays: boolean }
const MOST = 26000
const spare: (CanvasRenderingContext2D | null)[] = [null, null]

const hex = new Map<string, number>()
function packed(css: string) {
  let v = hex.get(css)
  if (v === undefined) { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!; c.fillStyle = css; c.fillRect(0, 0, 1, 1); const [r, g, b] = c.getImageData(0, 0, 1, 1).data; hex.set(css, (v = r * 65536 + g * 256 + b)) }
  return v
}

/** All of it at once. */
export function ink(root: HTMLElement, down: number, only = false): Ink { return finish(reading(root, down, only)) }
export function finish(r: Generator<void, Ink>): Ink { for (;;) { const n = r.next(); if (n.done) return n.value } }

/** Bit by bit, so that a page that moves has no picture that waits for it. `down` is added to every height, see Stage. With `only` the title is all that is read. */
export function* reading(root: HTMLElement, down: number, only = false): Generator<void, Ink> {
  const W = window.innerWidth, H = window.innerHeight, S = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio))), big: number[] = [], small: number[] = []
  // two in turn, as one page may be read while another is not finished
  spare.reverse(); const c = (spare[0] ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!); c.canvas.width = W * S; c.canvas.height = H * S; c.scale(S, S); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'
  const found: { x: number; y: number; w: number; h: number; size: number; color: number; title: boolean }[] = [], span = document.createRange()
  const walk = document.createTreeWalker(only ? root.querySelector('[data-title]') ?? root : root, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    const text = n.data, of = n.parentElement
    if (!of || !text.trim() || of.closest('[aria-hidden=true], .sr-only, [data-plain]')) continue
    const all = of.getBoundingClientRect()
    if (all.bottom < 0 || all.top > H || !all.width) continue
    const title = of.closest<HTMLElement>('[data-title]'); if (only && !title) continue
    const s = getComputedStyle(of), size = parseFloat(s.fontSize), color = packed(title ? getComputedStyle(title.parentElement!).getPropertyValue('--title') || s.color : s.color)
    c.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
    const m = c.measureText('x'), up = m.fontBoundingBoxAscent
    for (const word of text.matchAll(/\S+/g)) {
      span.setStart(n, word.index); span.setEnd(n, word.index + word[0].length); const r = span.getBoundingClientRect()
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W || !r.width) continue
      // large letters one by one, as the page has them closer together than a canvas would
      if (title || size > 40) for (let i = 0; i < word[0].length; i++) { span.setStart(n, word.index + i); span.setEnd(n, word.index + i + 1); const q = span.getBoundingClientRect(); c.fillText(word[0][i], q.left, q.top + up) }
      else c.fillText(word[0], r.left, r.top + up)
      const over = size * 0.06; found.push({ x: r.left - over, y: r.top, w: r.width + over * 2, h: r.height, size, color, title: Boolean(title) })
    }
    yield
  }
  if (!found.length) return { bars: new Float32Array(0), title: 0, count: 0, stays: false }
  const px = c.getImageData(0, 0, W * S, H * S).data, at = (x: number, y: number) => px[(y * W * S + x) * 4 + 3] / 255
  yield
  let k = 0
  for (const f of found) {
    if (f.size > 40 || ++k % 6 === 0) yield
    const large = f.title || f.size > 40, step = large ? Math.max(2, Math.round((f.size * S) / 56)) : S + 1, long = large ? f.size * S * 0.13 : 99, out = f.title ? big : small
    const x0 = Math.max(0, Math.floor(f.x * S)), x1 = Math.min(W * S - step, Math.ceil((f.x + f.w) * S)), y0 = Math.max(0, Math.floor(f.y * S)), y1 = Math.min(H * S, Math.ceil((f.y + f.h) * S))
    for (let x = x0; x < x1; x += step) {
      let from = -1, cut = long * (0.55 + ((x * 0.618) % 1) * 0.9)
      for (let y = y0; y <= y1; y++) {
        let a = 0
        if (y < y1) for (let k = 0; k < step; k++) a = large ? a + at(x + k, y) / step : Math.max(a, at(x + k, y))
        const on = a > (large ? 0.5 : 0.42)
        if (on && from < 0) from = y
        if (from >= 0 && (!on || y - from >= cut)) {
          const end = y, gap = large && on ? 0.3 : 0
          out.push((x + step / 2) / S, (from + end) / 2 / S + down, large ? (step / S) * (step > 2 ? 0.41 : 0.47) : 0.8, Math.max(0.5, ((end - from) / 2 - gap) / S), f.color, f.title ? 1 : 0)
          from = on ? y : -1; cut = long * (0.7 + (((x + y) * 0.618) % 1) * 0.6)
        }
      }
    }
  }
  if (!only) for (const e of root.querySelectorAll<HTMLElement>('.border-t')) {
    const r = e.getBoundingClientRect(); if (r.top < 0 || r.top > H || small.length > MOST * 6) continue
    const color = packed(getComputedStyle(e).borderTopColor); for (let x = Math.max(0, r.left); x < Math.min(W, r.right) - 8; x += 18) small.push(x + 9, r.top + 0.5 + down, 9, 0.5, color, 0)
  }
  yield
  const bars = new Float32Array(big.length + small.length); bars.set(big); bars.set(small, big.length)
  return { bars: order(bars, big.length / 6), title: big.length / 6, count: bars.length / 6, stays: found.some((f) => f.title && f.size * S >= 150) }
}

/** From left to right, the title and the rest each for itself, so that a bar does not have to cross the whole page. */
function order(b: Float32Array, title: number) {
  const n = b.length / 6, o = new Float32Array(b.length), put = (from: number, to: number) => {
    const by = Array.from({ length: to - from }, (_, i) => from + i).sort((p, q) => b[p * 6] - b[q * 6])
    by.forEach((j, i) => o.set(b.subarray(j * 6, j * 6 + 6), (from + i) * 6))
  }
  put(0, title); put(title, n)
  return o
}
