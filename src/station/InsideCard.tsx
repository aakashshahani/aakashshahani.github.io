import { useEffect, useRef, useState } from 'react'
import type { Engine } from './engine'
import type { Inside, View } from './city/inside'

const CODE = 'https://github.com/aakashshahani/aakashshahani.github.io/blob/main/ARCHITECTURE.md'
/** What the graphics card is doing, read off the renderer itself four times a second. */
export default function InsideCard({ engine, inside, onClose }: { engine: Engine; inside: () => Inside | null; onClose: () => void }) {
  const [view, setView] = useState<View>('triangles'), el = useRef<HTMLDListElement>(null)
  useEffect(() => {
    const { info } = engine.renderer, was = info.autoReset, times: number[] = []; let raf = 0, last = performance.now(), told = 0
    info.autoReset = false; info.reset() // one picture takes several passes: they are added up here
    const put = (k: string, v: string) => { const q = el.current?.querySelector(`[data-k=${k}]`); if (q) q.textContent = v }
    const look = (now: number) => {
      raf = requestAnimationFrame(look); times.push(now - last); last = now; if (times.length > 60) times.shift()
      const { calls, triangles } = info.render; info.reset()
      if (!calls || now - told < 250) return
      told = now; const mid = [...times].sort((a, b) => a - b)[times.length >> 1], i = inside(), c = i?.census
      put('rate', String(Math.round(1000 / mid))); put('calls', calls.toLocaleString('en-US')); put('tris', `${(triangles / 1e6).toFixed(2)} million`)
      if (i?.high) put('high', `about ${Math.round(i.high)} m`)
      if (c) { put('full', String(c.full)); put('plain', String(c.simple)); put('coming', String(c.coming)) }
    }
    raf = requestAnimationFrame(look)
    return () => { cancelAnimationFrame(raf); info.autoReset = was; info.reset() }
  }, [engine, inside])
  const pick = (v: View) => { setView(v); const i = inside(); if (i) i.view = v }
  return (
    <section className="st-shop st-done st-inside" aria-label="How the city is drawn">
      <h2>How the city is drawn</h2>
      <p>{view === 'triangles' ? 'Real map data of Hong Kong, streamed in blocks of 125 metres. Every triangle has a colour of its own.' : 'Close blocks are drawn in full. Those further off have a quarter of the triangles. Walk, and they change over.'}</p>
      <div className="pick" role="group" aria-label="What to show">{([['triangles', 'Triangles'], ['detail', 'Blocks']] as const).map(([v, name]) => <button key={v} aria-pressed={view === v} onClick={() => pick(v)}>{name}</button>)}</div>
      <dl ref={el}>
        <dt>Pictures a second</dt><dd data-k="rate">–</dd>
        <dt>Draw calls in one</dt><dd data-k="calls">–</dd>
        <dt>Triangles in one</dt><dd data-k="tris">–</dd>
        <dt><i className="full" />Blocks in full</dt><dd data-k="full">–</dd>
        <dt><i />Blocks simplified</dt><dd data-k="plain">–</dd>
        <dt>On their way</dt><dd data-k="coming">–</dd>
        <dt>Roof above the sea</dt><dd data-k="high">press a building</dd>
      </dl>
      <p className="go"><a href={CODE} target="_blank" rel="noreferrer">How it works</a><button onClick={onClose}>Close</button></p>
    </section>
  )
}
