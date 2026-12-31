import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { profile, projects, resumes } from '../data/content'
import { PAGES, Word } from '../data/pages'
import { PLAIN } from '../data/plain'
import { useDrawn, type Stop } from '../stage/ask'
import { load } from '../stage/load'
import Model from '../stage/Model'
import { inOrder } from '../stage/order'
import { alter, PLAYS } from '../stage/play'
import { useStill } from '../stage/settings'
import { LOOKS } from '../stage/shapes'
import { useWalk } from '../stage/walk'
import Away from './Away'
import { CREDIT, LEAD, link, wide } from './ui'

/** The projects that have a part of the way to themselves; the list after them has all. */
const FIRST = inOrder.slice(0, 4), SECS = 11
const near = (id: string, yaw: number, pitch = 0) => ({ ...LOOKS[id].look, yaw: LOOKS[id].look.yaw + yaw, pitch: LOOKS[id].look.pitch + pitch })
const PATH: Stop[] = [{ id: FIRST[0].id }, { id: FIRST[0].id, look: near(FIRST[0].id, 0.55, 0.12) }, ...FIRST.slice(1).map((p) => ({ id: p.id })), { id: inOrder[4].id }]

/** The front page without the globe: the bars are my projects from the first moment, and the scroll takes them from one to the next. */
export default function Through() {
  const hero = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), text = useRef<HTMLDivElement>(null), still = useStill(), drawn = useDrawn()
  const [picked, setPicked] = useState<string | null>(null), letGo = useMemo(() => () => setPicked(null), []), { at, where } = useWalk(text, letGo), wait = useRef(0)
  // while the first screen is open the market of that morning runs once, after everybody has seen the whole of it
  const play = PLAYS[FIRST[0].id], end = play.range![1], [time, setTime] = useState<number | null>(null), first = at === 0 && !still && drawn
  useEffect(() => {
    if (!first) return
    let now = end * 0.25, t = window.setTimeout(() => { t = window.setInterval(() => { now += end / (SECS * 9); if (now >= end) { window.clearInterval(t); setTime(null) } else setTime(Math.floor(now)) }, 1000 / 9) }, 2600)
    return () => { window.clearTimeout(t); window.clearInterval(t); setTime(null) }
  }, [first, end])
  const change = useMemo(() => (time === null ? undefined : alter(play, time)), [play, time])
  const point = (id: string) => { window.clearTimeout(wait.current); load(id).catch(() => {}); wait.current = window.setTimeout(() => setPicked(id), 130) }
  useEffect(() => () => window.clearTimeout(wait.current), [])
  const id = picked ?? PATH[Math.min(at, PATH.length - 1)].id, p = projects.find((x) => x.id === id)!, m = p.metrics[LEAD[id] ?? 0]
  return (
    <div className={`${wide} flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-x-10`}>
      <div aria-hidden className="fixed inset-0 -z-[1] bg-page lg:hidden" />
      <div ref={text} className="contents lg:col-start-1 lg:row-start-1 lg:block">
        <section data-step aria-label={profile.name} className="flex flex-col pb-6 lg:min-h-[calc(100svh-64px)] lg:pb-10">
          <h1 data-title className="mt-[clamp(12px,5svh,56px)] w-fit font-title text-[clamp(76px,21vw,132px)] leading-[0.84] tracking-[-0.035em] lg:text-[min(10.6vw,24svh,190px)]">Aakash<br />Shahani</h1>
          <p className="mt-7 max-w-[30ch] font-display text-[clamp(21px,1.9vw,30px)] leading-[1.26]">{profile.headline}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-[18px] gap-y-3 text-[16px] sm:gap-x-6 sm:text-[17px]">
            <Link to="/work" className="inline-flex items-center rounded-md bg-solid px-4 py-3 sm:px-5 font-semibold text-solid-ink hover:bg-solid-over">See my work</Link>
            <Away href={resumes[0].file} className={link}>Resume</Away><Away href={profile.linkedin} className={link}>LinkedIn</Away><Away href={profile.github} className={link}>GitHub</Away>
          </div>
          <p className="mt-auto hidden max-w-[44ch] pt-8 text-[16px] leading-snug text-dim lg:block">{Word(projects.length)} projects. Scroll, and the bars go from one to the next: each shape is made of that project’s own data.</p>
        </section>
        {FIRST.map((q) => {
          const n = q.metrics[LEAD[q.id] ?? 0]
          return (
            <section key={q.id} data-step className="order-2 flex min-h-[44svh] flex-col justify-center py-6 lg:min-h-[70svh]">
              <Link to={`/work/${q.id}`} className="group w-fit">
                <h2 className="font-title text-[clamp(44px,5.2vw,84px)] leading-[0.98] tracking-[-0.03em] group-hover:text-accent">{q.name}</h2>
                <p className="mt-4 max-w-[32ch] font-display text-[clamp(20px,1.7vw,27px)] leading-[1.28]">{PAGES[q.id].headline}</p>
                <p className="tnum mt-5 text-[17px] text-dim"><b className="mr-1.5 font-title text-[34px] font-normal text-text">{n.value}</b>{PLAIN[n.label] ?? n.label}</p>
              </Link>
            </section>
          )
        })}
        <section data-step id="projects" className="order-4 flex min-h-[calc(100svh-64px)] flex-col justify-center py-10">
          <h2 className="font-title text-[clamp(36px,3.6vw,56px)] leading-none tracking-[-0.025em]">All {projects.length} projects</h2>
          <ul className="mt-6 border-t border-line">
            {inOrder.map((q) => (
              <li key={q.id} className="border-b border-line">
                <Link to={`/work/${q.id}`} onPointerEnter={(e) => { if (e.pointerType !== 'touch') point(q.id) }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) point(q.id) }}
                  className={`grid gap-x-5 py-2 hover:text-accent sm:grid-cols-[172px_1fr] sm:items-center lg:min-h-[clamp(38px,5svh,52px)] lg:py-0.5 ${id === q.id && at > FIRST.length ? 'lg:text-accent' : ''}`}>
                  <span className="font-display text-[21px] leading-tight">{q.name}</span><span className="text-[15px] leading-[1.2] text-dim">{PAGES[q.id].headline}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <i aria-hidden className="blinds" />
      </div>
      <div ref={hero} className="sticky top-16 z-[1] overflow-x-clip order-1 -mx-5 h-[42svh] touch-pan-y select-none bg-[linear-gradient(var(--page)_92%,transparent)] sm:-mx-10 lg:top-0 lg:z-auto lg:col-start-2 lg:row-start-1 lg:mx-0 lg:-mt-16 lg:h-svh lg:cursor-grab lg:bg-none">
        <Model id={id} alter={change} path={picked || change ? undefined : PATH} where={where} hero={hero} box={box} className="absolute inset-x-3 bottom-9 top-1 lg:inset-x-0 lg:bottom-[150px] lg:top-[76px]" />
        <div className="absolute inset-x-0 bottom-0 hidden min-h-[128px] border-t border-line pb-6 pt-4 lg:block">
          <div key={id} className="come-in flex items-baseline justify-between gap-6">
            <p className="font-display text-[22px] leading-tight">{p.name}</p><p className="tnum text-[17px]">{change ? play.at(time!) : <><b className="font-semibold">{m.value}</b> <span className="text-dim">{PLAIN[m.label] ?? m.label}</span></>}</p>
          </div>
          <p className="tnum mt-1.5 max-w-[70ch] text-[16px] leading-snug text-dim">{change ? play.says(time!) : LOOKS[id].says}{id === 'hongkong' && ` ${CREDIT}.`}</p>
        </div>
      </div>
    </div>
  )
}
