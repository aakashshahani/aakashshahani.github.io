import { useEffect, useState } from 'react'
import { projects } from '../data/content'
import LiveTile from '../live/LiveTile'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'

/** What running each project here means: its own site in the screen, or for the two whose sites do not
 * allow that, the part of it built into this page. */
const RUN: Record<string, { src?: string; label: string; note?: string; port?: number }> = {
  tickforge: { label: 'See the order book live' },
  pokersim: { src: 'https://pokersim-ai.vercel.app/', label: 'Sit at the table' },
  urbanflow: { label: 'Use the map' },
  splatforge: { src: 'https://splatforge3d.vercel.app/viewer.html#truck', label: 'Fly through the scene', note: '35 MB, needs WebGPU', port: 5192 },
  scholarlens: { src: 'https://scholarlens-research.vercel.app/', label: 'Explore the claims', port: 5193 },
  highwater: { src: 'https://highwater-brown.vercel.app/?story', label: 'Run the storm', note: 'Runs on your graphics card, needs WebGPU', port: 5191 },
}

/** The measurements that only an engineer in that field would follow, said for everybody else. */
const PLAIN: Record<string, string> = {
  'game environments': 'games on one engine: poker and sealed-bid auctions',
  'tests in CI': 'tests, run on every change',
  'data scanned by a one-day query': 'data read by a one-day query, once partitioned by day',
  'splats rendered in the browser': 'points of light drawn in the browser',
  'ITCH messages replayed': 'real Nasdaq messages replayed',
  'peak error in Idalia (no surge: 1.21 m)': 'off the measured peak in Hurricane Idalia',
  'scenes above the paper on PSNR and SSIM': 'scenes beat the original paper on two image-quality scores',
  'nDCG@5 on a 25-query test': 'out of 1 for search quality, on a small 25-query test',
  'tests, on a real pgvector database': 'tests, run on a real database',
}

/** Some of the sites only allow the published portfolio to frame them. While this is being built on
 * a laptop, the dev server passes them through (see vite.config.ts), so they work here too. */
const here = (id: string) => {
  const r = RUN[id]
  if (!import.meta.env.DEV || !r.port) return r.src
  const u = new URL(r.src!)
  return `http://localhost:${r.port}${u.pathname}${u.search}${u.hash}`
}

/** The train's screen: a film of the project at work, what it measured, and the project itself one click away. */
export function Show({ id, live, onLive }: { id: string; live: boolean; onLive: () => void }) {
  const p = projects.find((x) => x.id === id)!
  const run = RUN[id]
  const [n, setN] = useState(0)
  const calm = usePrefersReducedMotion()
  useEffect(() => {
    if (live) return
    const t = setInterval(() => setN((v) => (v + 1) % p.metrics.length), 5200)
    return () => clearInterval(t)
  }, [live, p])
  if (live) return (
    <div className="st-show">
      {run.src ? <iframe src={here(id)} title={`${p.name}, running live`} allow="fullscreen; autoplay; gpu; xr-spatial-tracking" /> : <LiveTile id={id} className="st-live" />}
    </div>
  )
  const m = p.metrics[n]
  return (
    <div className="st-show">
      <video key={String(calm)} src={`/station/live/${id}.mp4`} poster={`/station/live/${id}.webp`} autoPlay={!calm} controls={calm} muted loop playsInline aria-label={`A recording of ${p.name} running`} />
      <div className="fact" key={n}><b>{m.value}</b><span>{PLAIN[m.label] ?? m.label}</span></div>
      <button className="run" onClick={onLive}>{run.label}{run.note && <small>{run.note}</small>}</button>
    </div>
  )
}
