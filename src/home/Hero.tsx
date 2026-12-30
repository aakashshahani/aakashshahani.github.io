import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { education, experience, profile, projects, resumes } from '../data/content'
import { PLAIN } from '../data/plain'
import { useTradeStats } from '../world/trades'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { FILM, film, pin, useFilm } from '../world/film'
import Away from './Away'
import { CITY, CREDIT, LEAD } from './ui'
import Clip from './Clip'

const SECS = 8 // how long each place stays

export default function Hero() {
  const now = experience.find((e) => e.current)
  return (
    <section id="top" data-station="hero" className="relative flex min-h-[100svh] flex-col justify-end px-4 pb-10 pt-[44svh] sm:px-8 lg:justify-center lg:pb-16 lg:pt-20">
      <div className="max-w-[560px]">
        <h1 className="font-display text-[clamp(50px,min(8.2vw,15svh),118px)] font-extrabold leading-[0.88] tracking-[-0.045em]">
          Aakash
          <br />
          Shahani
        </h1>
        <p className="mt-5 max-w-[36ch] text-[clamp(18px,1.6vw,22px)] leading-snug text-white/90">{profile.intro}</p>
        {now && (
          <p className="mt-4 max-w-[48ch] text-[15.5px] leading-relaxed text-white/70">
            Now {now.role} at the {now.org}. {education.degree}, {education.period.replace('Graduated', 'graduated')}.
          </p>
        )}
        <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-4 text-[15.5px] sm:gap-x-6">
          <a href="#work" className="rounded-full bg-white px-5 py-3 font-semibold text-[#05070b] hover:bg-white/85 sm:px-6">See the work</a>
          {([[resumes[0].file, 'Resume'], [profile.github, 'GitHub'], [profile.linkedin, 'LinkedIn']] as const).map(([href, name]) => (
            <Away key={name} href={href} className="py-1 underline decoration-white/35 underline-offset-[6px] hover:decoration-white">{name}</Away>
          ))}
        </div>
      </div>
      <Film />
      <Tape />
    </section>
  )
}

/** What is live in the picture, in one line: real Coinbase trades, counted over the last minute. */
function Tape() {
  const { price, perMinute } = useTradeStats()
  return (
    <p className="tnum mt-8 text-[13.5px] leading-relaxed text-white/60 lg:absolute lg:bottom-6 lg:left-8 lg:mt-0">
      Day and night on the globe are as they are now. The ring is Bitcoin trading on Coinbase
      {price === null ? '.' : `: ${perMinute} trades in the last minute, at $${price.toLocaleString('en-US', { maximumFractionDigits: 0 })}.`}
    </p>
  )
}

/** The silent film beside the planet: four places, and what was made about each. The planet turns to the one that is on. */
function Film() {
  const reduced = usePrefersReducedMotion()
  const at = useFilm()
  const [going, setGoing] = useState(!reduced)
  const [seen, setSeen] = useState(true) // the film rests while the opening is off the screen
  const card = useRef<HTMLDivElement>(null)
  const run = going && seen
  useEffect(() => { film.show(0); if (reduced) setGoing(false) }, [reduced])
  useEffect(() => {
    if (!run) return
    const t = window.setTimeout(() => film.show(at + 1), SECS * 1000)
    return () => window.clearTimeout(t)
  }, [run, at])
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 })
    io.observe(card.current!)
    return () => io.disconnect()
  }, [])

  const s = FILM[at], p = projects.find((x) => x.id === s.id)
  const m = p?.metrics[LEAD[p.id] ?? 0]
  return (
    <>
      <Pointer card={card} place={s.place} />
      <div ref={card} className="pointer-events-auto mt-9 w-full max-w-[440px] lg:absolute lg:bottom-14 lg:right-8 lg:mt-0 lg:w-[clamp(320px,28vw,420px)]">
        <Clip key={s.id} eager src={p ? `/station/live/${p.id}.mp4` : '/world/hongkong.mp4'} poster={p ? `/station/live/${p.id}.webp` : '/world/hongkong.webp'} label={s.name} className="aspect-video rounded-t-xl" />
        <div className="rounded-b-xl bg-[#070b12]/95 px-5 pb-4 pt-4">
          <div className="min-h-[112px]">
            <p className="text-[16.5px] font-semibold leading-snug">{p?.tagline ?? 'Hong Kong harbour as a 3D city that you can walk, drive and fly through.'}</p>
            <p className="tnum mt-1.5 text-[14px] leading-snug text-white/70">
              {m ? <><b className="font-semibold text-[#ffb35c]">{m.value}</b> {PLAIN[m.label] ?? m.label}</> : CREDIT}
            </p>
            <Link to={p ? `/work/${p.id}` : CITY} className="mt-2 inline-block text-[14.5px] font-semibold underline decoration-white/35 underline-offset-[5px] hover:decoration-white">{p ? `How ${p.name} works` : 'Go to Hong Kong'}</Link>
          </div>
          <div className="mt-3 flex items-end gap-3">
            <ul className="flex flex-1 gap-2">
              {FILM.map((f, i) => (
                <li key={f.id} className="min-w-0 flex-1">
                  <button type="button" aria-current={i === at} onClick={() => { film.show(i); setGoing(false) }} className={`block w-full pb-1 pt-1 text-left text-[12.5px] ${i === at ? 'text-white' : 'text-white/60 hover:text-white'}`}>
                    <span className="mb-1.5 block h-[3px] overflow-hidden rounded bg-white/20">
                      {i === at && <span key={`${at}${run}`} className="block h-full bg-[#ffb35c]" style={run ? { animation: `film-bar ${SECS}s linear both` } : undefined} />}
                    </span>
                    <span className="block truncate">{f.name}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setGoing(!going)} aria-label={going ? 'Pause the film' : 'Play the film'} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/25 hover:border-white/60">
              <svg width="11" height="11" viewBox="0 0 12 12" fill="currentColor" aria-hidden>{going ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M2.5 1v10L11 6z" />}</svg>
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

/** The line from the film to its place on the planet, moved with the 3D picture. */
function Pointer({ card, place }: { card: React.RefObject<HTMLDivElement | null>; place: string }) {
  const all = useRef<SVGGElement>(null), line = useRef<SVGPathElement>(null), dot = useRef<SVGGElement>(null), name = useRef<SVGTextElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!all.current || !card.current) return
      const away = window.scrollY / window.innerHeight
      const show = away > 0.35 ? 0 : pin.seen * (1 - away / 0.35)
      all.current.style.opacity = String(show)
      if (show < 0.01) return
      dot.current!.setAttribute('transform', `translate(${pin.x} ${pin.y})`)
      const left = pin.x > 150 // room for the name on that side
      name.current!.setAttribute('x', left ? '-16' : '16'); name.current!.setAttribute('text-anchor', left ? 'end' : 'start')
      if (window.innerWidth < 1024) { line.current!.setAttribute('d', ''); return } // the film is under the text there
      const r = card.current.getBoundingClientRect(), x = Math.max(r.left + 24, Math.min(r.right - 24, pin.x + 40))
      line.current!.setAttribute('d', `M${pin.x} ${pin.y} L${x} ${pin.y + (x - pin.x) * 0.35} V${r.top}`)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [card])
  return (
    <svg aria-hidden className="pointer-events-none fixed inset-0 -z-[1] h-full w-full">
      <g ref={all} style={{ opacity: 0 }}>
        <path ref={line} fill="none" stroke="#ffb35c" strokeWidth="1.25" />
        <g ref={dot}>
          <circle r="4" fill="#ffb35c" />
          <circle r="9" fill="none" stroke="#ffb35c" strokeWidth="1.25" />
          <text ref={name} x="-16" y="5" textAnchor="end" fill="#fff" fontSize="14.5" fontWeight="600" stroke="#03050a" strokeWidth="4" paintOrder="stroke">{place}</text>
        </g>
      </g>
    </svg>
  )
}
