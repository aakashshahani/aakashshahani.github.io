import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { profile, projects } from '../data/content'
import { KINDS, PAGES, Word } from '../data/pages'
import { PLAIN } from '../data/plain'
import { useSeo } from '../lib/useSeo'
import { load } from '../stage/load'
import Model from '../stage/Model'
import { inOrder } from '../stage/order'
import { LOOKS } from '../stage/shapes'
import Page from '../home/Page'
import { CREDIT, LEAD } from '../home/ui'

/** All the projects on one screen: the list, which can be cut down to one kind, and beside it the bars of the one that is pointed at. */
export default function Work() {
  useSeo(`Work: ${profile.name}`, `${Word(projects.length)} projects in systems, machine learning, AI applications and data engineering, with what was measured in each.`)
  const [ask, setAsk] = useSearchParams(), [on, setOn] = useState(inOrder[0].id), wait = useRef(0)
  const kind = KINDS.find((k) => k === ask.get('kind')), shown = inOrder.filter((p) => !kind || PAGES[p.id].kind.includes(kind))
  const seen = shown.some((p) => p.id === on) ? on : shown[0].id
  // a name that is only passed over does not call the bars
  const point = (id: string) => { window.clearTimeout(wait.current); load(id).catch(() => {}); wait.current = window.setTimeout(() => setOn(id), 130) }
  useEffect(() => () => window.clearTimeout(wait.current), [])
  return (
    <Page foot={false} flush>
      <div className="grid lg:min-h-[calc(100svh-65px)] lg:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)]">
        <div className="px-5 pb-6 pt-6 sm:px-10 2xl:pl-[max(40px,calc((100vw-1560px)/2+40px))]">
          <h1 data-title className="font-title text-[clamp(44px,4.4vw,64px)] leading-none tracking-[-0.025em]">Work</h1>
          <p className="mt-3 text-[17px] leading-snug text-dim">{Word(projects.length)} projects. {Word(projects.filter((p) => p.demo).length)} have a live site you can try, and the code for all of them is public.</p>
          <div role="group" aria-label="Show" className="mt-4 flex flex-wrap gap-2">
            {[undefined, ...KINDS].map((k) => (
              <button key={k ?? 'all'} type="button" aria-pressed={k === kind} onClick={() => setAsk(k ? { kind: k } : {}, { replace: true, preventScrollReset: true })}
                className={`rounded-md border px-3 py-1.5 text-[15.5px] ${k === kind ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong hover:border-accent hover:text-accent'}`}>{k ?? 'All'}</button>
            ))}
          </div>
          <ul className="mt-4 border-t border-line">
            {shown.map((p) => (
              <li key={p.id} className="border-b border-line">
                <Link to={`/work/${p.id}`} onPointerEnter={(e) => { if (e.pointerType !== 'touch') point(p.id) }} onFocus={() => point(p.id)}
                  className={`group grid grid-cols-[76px_1fr] items-center gap-x-4 py-3 sm:gap-x-6 lg:min-h-[clamp(40px,4.9svh,56px)] lg:grid-cols-[minmax(0,186px)_1fr] lg:gap-x-5 lg:py-0.5 ${seen === p.id ? 'lg:text-accent' : ''}`}>
                  <span aria-hidden className="relative row-span-2 h-[70px] overflow-clip rounded bg-surface [container-type:size] lg:hidden"><img src={`/stage/${p.id}.webp`} alt="" loading="lazy" width={1100} height={1100} className="still" /></span>
                  <h2 className="font-display text-[23px] leading-tight group-hover:text-accent lg:text-[22px]">{p.name}</h2>
                  <p className="text-[15.5px] leading-[1.22] text-dim lg:text-[15px]">{PAGES[p.id].headline}{p.id === 'hongkong' && <span className="mt-1 block text-[13.5px] lg:hidden">{CREDIT}</span>}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <Panel id={seen} />
      </div>
    </Page>
  )
}

/** The bars beside the list. On a narrow screen every line of the list has its own small picture. */
function Panel({ id }: { id: string }) {
  const hero = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), p = projects.find((x) => x.id === id)!, m = p.metrics[LEAD[id] ?? 0]
  const [large, setLarge] = useState(() => matchMedia('(min-width: 1024px)').matches)
  useEffect(() => { const q = matchMedia('(min-width: 1024px)'), on = () => setLarge(q.matches); q.addEventListener('change', on); return () => q.removeEventListener('change', on) }, [])
  if (!large) return null
  return (
    <section ref={hero} aria-label={p.name} className="stage relative flex cursor-grab touch-pan-y select-none flex-col overflow-clip p-10">
      <Model id={id} hero={hero} box={box} className="absolute inset-x-8 bottom-[215px] top-4" />
      <div key={id} className="come-in relative z-[3] mt-auto min-h-[150px]">
        <p className="tnum text-[17px] leading-snug"><b className="mr-1 font-title text-[44px] font-normal leading-none">{m.value}</b> {PLAIN[m.label] ?? m.label}</p>
        <p className="mt-3 max-w-[60ch] text-[16px] leading-snug text-dim">{LOOKS[id].says}{id === 'hongkong' && ` ${CREDIT}.`}</p>
      </div>
    </section>
  )
}
