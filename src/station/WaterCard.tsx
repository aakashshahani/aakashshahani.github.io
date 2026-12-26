import { useEffect, useRef, useState } from 'react'
import type { WebGLRenderer } from 'three'
import { CHANNEL, channel, exact, off, type Dam } from './city/proof'
import { Water } from './city/swe'
import './watercard.css'

const GRIDS = [100, 200, 400, 800], TOP = 2.6 // metres of height in the drawing
const WHOSE: Record<Dam, string> = { wet: 'Stoker, 1957', dry: 'Ritter, 1892' }
const millimetres = (m: number) => `${(m * 1000).toFixed(m < 0.01 ? 1 : 0)} mm`

/** What was worked out, one block of water for each cell, and the exact surface as a line over it. */
function draw(el: HTMLCanvasElement, cells: Float32Array, n: number, answer: (x: number, t: number) => number, t: number) {
  const c = el.getContext('2d'), W = el.clientWidth, H = el.clientHeight, dpr = Math.min(3, devicePixelRatio || 1); if (!c || !W) return
  if (el.width !== Math.round(W * dpr) || el.height !== Math.round(H * dpr)) { el.width = Math.round(W * dpr); el.height = Math.round(H * dpr) }
  const y = (m: number) => H - 1 - (m / TOP) * (H - 1)
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H)
  c.fillStyle = '#3b8ee0'; c.beginPath(); c.moveTo(0, H)
  for (let i = 0; i < n; i++) { const k = (n + i) * 4, h = y(cells[k] - cells[k + 3]); c.lineTo((i / n) * W, h); c.lineTo(((i + 1) / n) * W, h) }
  c.lineTo(W, H); c.fill()
  c.strokeStyle = 'rgb(255 255 255 / .22)'; c.lineWidth = 1; c.fillStyle = '#cfd6e2'; c.font = "13px StationSans, 'Segoe UI', sans-serif"
  for (const m of [1, 2]) { c.beginPath(); c.moveTo(0, Math.round(y(m)) + 0.5); c.lineTo(W, Math.round(y(m)) + 0.5); c.stroke(); c.textAlign = 'right'; c.fillText(`${m} m`, W - 4, y(m) - 4) }
  c.strokeStyle = '#ffc35a'; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath()
  for (let p = 0; p <= W * 2; p++) c.lineTo(p / 2, y(answer((p / 2 / W - 0.5) * CHANNEL.long, Math.max(t, 1e-6))))
  c.stroke()
}

/** The wave's own shader, given a flow whose answer is known exactly: four grids at once, on the visitor's graphics card. */
export default function WaterCard({ renderer, onClose }: { renderer: WebGLRenderer; onClose: () => void }) {
  const [dam, setDam] = useState<Dam>('wet'), [shown, setShown] = useState(0), [go, setGo] = useState(0)
  const [so, setSo] = useState<{ t: number; off: number[]; over: boolean }>({ t: 0, off: [], over: false })
  const canvas = useRef<HTMLCanvasElement>(null), pick = useRef(shown), again = useRef(() => {})
  useEffect(() => { pick.current = shown; again.current() }, [shown])
  useEffect(() => {
    const answer = exact(dam), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const waters = GRIDS.map((n) => new Water(renderer, channel(dam, n), CHANNEL.fast)); let raf = 0, alive = true, busy = false, last = 0, told = 0
    let cells: Float32Array[] = [], times: number[] = []
    again.current = () => { const k = pick.current; if (canvas.current && cells[k]) draw(canvas.current, cells[k], GRIDS[k], answer, times[k]) }
    const fit = () => again.current(); addEventListener('resize', fit)
    const look = async (over: boolean) => {
      busy = true
      try {
        const at = waters.map((w) => w.time), got = await Promise.all(waters.map((w) => w.readSoon())); if (!alive) return
        cells = got as Float32Array[]; times = at
        if (!calm || over) again.current()
        if (over || performance.now() - told > 250) { told = performance.now(); setSo({ t: Math.min(...at), off: cells.map((c, i) => off(c, GRIDS[i], answer, at[i])), over }) }
      } catch { if (over && alive) setSo((v) => ({ ...v, over })) } finally { busy = false }
    }
    const frame = (now: number) => {
      // 20 seconds of water in 8; one after another is all right, since each is compared at its own time
      const dt = Math.min(now - last, 100) / 1000; last = now; let over = true
      for (const w of waters) if (w.time < CHANNEL.secs) { w.step(calm ? 1 : dt * 2.5, undefined, 16); over = false }
      if (over && !busy) { void look(true); return }
      if (!busy && !over) void look(false)
      raf = requestAnimationFrame(frame)
    }
    setSo({ t: 0, off: [], over: false })
    void Promise.all(waters.map((w) => w.ready)).then(() => { if (!alive) return; for (const w of waters) w.start(); last = performance.now(); raf = requestAnimationFrame(frame) })
    return () => { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', fit); for (const w of waters) w.dispose() }
  }, [renderer, dam, go])
  return (
    <section className="st-shop st-done st-inside st-water" aria-label="Check the water" data-off={so.over ? so.off.map((v) => v.toFixed(6)).join(' ') : undefined}>
      <h2>Check the water</h2>
      <p className="long">{CHANNEL.high} metres of still water are let go at once. How it then moves is known exactly ({WHOSE[dam]}). The wave's own shader works it out here, on your graphics card, to compare the two.</p>
      <p className="fig brief">{CHANNEL.high} metres of water let go at once: the wave's shader against the exact answer.</p>
      <div className="pick" role="group" aria-label="What the water runs on to">{([['wet', 'Into shallow water'], ['dry', 'On to a dry street']] as const).map(([v, name]) => <button key={v} aria-pressed={dam === v} onClick={() => setDam(v)}>{name}</button>)}</div>
      <canvas ref={canvas} role="img" aria-label={`The water ${so.t.toFixed(0)} seconds after it was let go, worked out with ${GRIDS[shown]} cells, with the exact surface over it`} />
      <p className="fig key"><span><i />Worked out</span><span><i className="line" />Exact</span><span className="t">{so.t.toFixed(0)} s</span></p>
      <table>
        <thead><tr><th>Cells along {CHANNEL.long} m</th><th>Off by, on average</th></tr></thead>
        <tbody>{GRIDS.map((n, i) => <tr key={n}><td><button aria-pressed={shown === i} aria-label={`Draw the one with ${n} cells`} onClick={() => setShown(i)}>{n}</button></td><td>{so.off[i] === undefined ? '–' : millimetres(so.off[i])}</td></tr>)}</tbody>
      </table>
      <p className="fig end" role="status">{so.over && so.off.length ? `${GRIDS[3] / GRIDS[0]} times the cells, ${(so.off[0] / so.off[3]).toFixed(1)} times less error.` : '\u00a0'}</p>
      <p className="go"><button onClick={() => setGo((n) => n + 1)}>Once more</button><a href="https://highwater-brown.vercel.app/proof.html" target="_blank" rel="noreferrer">More checks in highwater</a><button onClick={onClose}>Close</button></p>
    </section>
  )
}
