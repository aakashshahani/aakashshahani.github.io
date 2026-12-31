import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { profile, resumes } from '../data/content'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { useDrawn } from '../stage/ask'
import { load } from '../stage/load'
import Model from '../stage/Model'
import { inOrder, ORDER } from '../stage/order'
import { LOOKS } from '../stage/shapes'
import Away from './Away'
import { CREDIT } from './ui'

const FILM = ['globe', ...ORDER], SECS = 7
const light = 'underline decoration-rose/50 decoration-1 underline-offset-[5px] hover:decoration-bone'

/** The front page's first screen: who, what, and the bars, which go from project to project until somebody picks one. */
export default function Opening() {
  const hero = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), reduced = usePrefersReducedMotion()
  const drawn = useDrawn(), [at, setAt] = useState(0), [going, setGoing] = useState(true), [rest, setRest] = useState(false), [seen, setSeen] = useState(true)
  const run = going && !rest && seen && !reduced, id = FILM[at], p = inOrder[at - 1], wait = useRef(0)
  useEffect(() => {
    if (!run) return
    const t = window.setTimeout(() => setAt((at + 1) % FILM.length), SECS * 1000), soon = window.setTimeout(() => { load(FILM[(at + 1) % FILM.length]).catch(() => {}) }, 2500)
    return () => { window.clearTimeout(t); window.clearTimeout(soon) }
  }, [run, at])
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 })
    io.observe(hero.current!)
    return () => { io.disconnect(); window.clearTimeout(wait.current) }
  }, [])
  // a name that is only passed over on the way to another does not call the bars
  const pick = (i: number, ms: number) => { window.clearTimeout(wait.current); setRest(true); load(FILM[i]).catch(() => {}); wait.current = window.setTimeout(() => setAt(i), ms) }
  const leave = () => { window.clearTimeout(wait.current); setRest(false) }
  return (
    <section ref={hero} aria-label="Aakash Shahani" className="stage relative -mt-[108px] cursor-grab touch-pan-y select-none overflow-clip pt-[108px] md:-mt-16 md:pt-16">
      <div className="mx-auto flex w-full max-w-[1560px] flex-col px-5 pb-6 sm:px-10 md:min-h-[calc(100svh-64px)]">
        <h1 className="relative z-[1] mt-[clamp(12px,5svh,56px)] w-fit cursor-text select-text font-title text-[clamp(76px,23.5vw,132px)] leading-[0.84] tracking-[-0.035em] md:text-[min(12.4vw,25svh,216px)]">Aakash<br />Shahani</h1>
        <div className="relative z-[3] mt-7 w-fit md:mt-[3.6svh]">
          <p className="max-w-[28ch] cursor-text select-text font-display text-[clamp(21px,1.75vw,28px)] leading-[1.28] lg:max-w-[33ch]">{profile.headline}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-[18px] gap-y-3 text-[16px] sm:gap-x-6 sm:text-[17px]">
            <a href="#work" onClick={(e) => { e.preventDefault(); document.getElementById('projects')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }) }} className="inline-flex items-center rounded-md bg-bone px-4 py-3 sm:px-5 font-semibold text-lacquer hover:bg-white">See my work</a>
            <Away href={resumes[0].file} className={light}>Resume</Away><Away href={profile.linkedin} className={light}>LinkedIn</Away><Away href={profile.github} className={light}>GitHub</Away>
          </div>
        </div>

        <Model id={id} hero={hero} box={box} className="relative -mx-5 mt-2 h-[92vw] max-h-[560px] md:absolute md:bottom-[72px] md:left-[41%] md:right-0 md:top-[52px] md:mx-0 md:mt-0 md:h-auto md:max-h-none" />

        <div className="relative z-[3] mt-auto md:pt-6">
          <div className="min-h-[122px] md:w-[320px] md:min-h-[118px]">
            <div key={id} className="come-in">
              <p className="font-display text-[22px] leading-tight">{p ? p.name : !drawn ? 'The Earth at night' : reduced ? 'Drag to turn it' : 'Drag to turn it, click to shake it'}</p>
              <p className="mt-1.5 text-[16px] leading-snug text-rose">{LOOKS[id].says}{id === 'hongkong' && ` ${CREDIT}.`}</p>
            </div>
          </div>
          <div className="mt-4 flex items-start gap-4 border-t border-rose/30 pt-3">
            <button type="button" onClick={() => setGoing(!going)} hidden={reduced} aria-label={going ? 'Stop changing the picture' : 'Go through the projects'} className="-ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-md text-rose hover:text-bone">
              <svg width="13" height="13" viewBox="0 0 12 12" fill="currentColor" aria-hidden>{going ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M2.5 1v10L11 6z" />}</svg>
            </button>
            <nav aria-label="Projects" onPointerLeave={leave} onBlur={leave} className="min-w-0 flex-1">
              <ul className="flex flex-wrap gap-x-5 xl:justify-between xl:gap-x-3">
                {inOrder.map((q, i) => (
                  <li key={q.id}>
                    <Link to={`/work/${q.id}`} onPointerEnter={(e) => { if (e.pointerType !== 'touch') pick(i + 1, 140) }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) pick(i + 1, 140) }} className={`relative block whitespace-nowrap py-1.5 text-[16px] ${i + 1 === at ? 'text-bone' : 'text-rose hover:text-bone'}`}>
                      {q.name}
                      {i + 1 === at && <span key={`${run}`} aria-hidden className="absolute inset-x-0 bottom-0.5 h-[2px] origin-left bg-flame" style={run ? { animation: `stage-bar ${SECS}s linear both` } : undefined} />}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </div>
    </section>
  )
}
