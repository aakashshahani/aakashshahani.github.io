import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { projects } from '../data/content'
import { PLAIN } from '../data/plain'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import Clip from './Clip'
import Planet from './Planet'
import { FILM } from './stops'
import { CITY, CREDIT, LEAD, link } from './ui'

const SECS = 8 // how long each place stays

/** The opening's picture: the globe turns to four places, and a silent film shows what was made about each. */
export default function Film() {
  const reduced = usePrefersReducedMotion()
  const [at, setAt] = useState(0)
  const [going, setGoing] = useState(!reduced)
  const [seen, setSeen] = useState(true) // it rests while it is off the screen
  const box = useRef<HTMLDivElement>(null), pin = useRef<HTMLDivElement>(null)
  const run = going && seen
  useEffect(() => { if (reduced) setGoing(false) }, [reduced])
  useEffect(() => {
    if (!run) return
    const t = window.setTimeout(() => setAt((at + 1) % FILM.length), SECS * 1000)
    return () => window.clearTimeout(t)
  }, [run, at])
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.2 })
    io.observe(box.current!)
    return () => io.disconnect()
  }, [])
  const s = FILM[at], p = projects.find((x) => x.id === s.id), m = p?.metrics[LEAD[p.id] ?? 0]
  return (
    <div ref={box} className="relative mx-auto w-full max-w-[640px]">
      <div className="relative aspect-square w-full">
        <img src="/world/globe.webp" alt="" width={1280} height={1280} fetchPriority="high" className="pointer-events-none absolute inset-0 h-full w-full" />
        <Planet at={at} pin={pin} />
        <div ref={pin} aria-hidden className="pointer-events-none absolute left-0 top-0 opacity-0">
          <span className="absolute -left-[7px] -top-[7px] h-[14px] w-[14px] rounded-full border-[3px] border-white bg-mark shadow-[0_0_0_1.5px_var(--mark)]" />
          <span className="absolute bottom-3.5 left-0 -translate-x-1/2 whitespace-nowrap rounded bg-white px-2 py-0.5 text-[14px] font-semibold shadow-[0_1px_4px_rgb(14_40_32/.25)]">{s.place}</span>
        </div>
      </div>
      <div className="relative z-10 -mt-[38%] ml-auto w-full max-w-[400px] rounded-lg border border-line bg-page p-3 shadow-[0_12px_32px_-12px_rgb(14_40_32/.35)] sm:-mt-[46%] sm:w-[62%]">
        <Clip key={s.id} eager src={p ? `/station/live/${p.id}.mp4` : '/world/hongkong.mp4'} poster={p ? `/station/live/${p.id}.webp` : '/world/hongkong.webp'} label={s.name} className="aspect-video rounded" />
        <div className="min-h-[104px] px-1 pt-3">
          <p className="text-[16px] font-semibold leading-snug">{p?.tagline ?? 'Hong Kong harbour as a 3D city that you can walk, drive and fly through.'}</p>
          <p className="tnum mt-1 text-[14.5px] leading-snug text-dim">{m ? <><b className="font-semibold text-text">{m.value}</b> {PLAIN[m.label] ?? m.label}</> : CREDIT}</p>
          <Link to={p ? `/work/${p.id}` : CITY} className={`mt-1 inline-block text-[15px] font-semibold ${link}`}>{p ? `About ${p.name}` : 'Go to Hong Kong'}</Link>
        </div>
        <div className="mt-1 flex items-center gap-3 px-1">
          <ul className="flex flex-1 gap-2">
            {FILM.map((f, i) => (
              <li key={f.id} className="min-w-0 flex-1">
                <button type="button" aria-current={i === at} onClick={() => { setAt(i); setGoing(false) }} aria-label={f.name} title={f.name} className="group/stop block w-full py-3.5">
                  <span className="block h-[4px] overflow-hidden rounded bg-line-strong/60 group-hover/stop:bg-line-strong">
                    {i === at && <span key={`${at}${run}`} className="block h-full bg-accent" style={run ? { animation: `film-bar ${SECS}s linear both` } : undefined} />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setGoing(!going)} aria-label={going ? 'Pause the film' : 'Play the film'} className="grid h-8 w-8 shrink-0 place-items-center rounded border border-line-strong hover:border-accent hover:text-accent">
            <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden>{going ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M2.5 1v10L11 6z" />}</svg>
          </button>
        </div>
      </div>
    </div>
  )
}
