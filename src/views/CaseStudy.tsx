import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { profile, projects, type Project } from '../data/content'
import { PAGES, word } from '../data/pages'
import { PLAIN } from '../data/plain'
import { useSeo } from '../lib/useSeo'
import { useDrawn, type Stop } from '../stage/ask'
import Model from '../stage/Model'
import { inOrder } from '../stage/order'
import { alter, PLAYS } from '../stage/play'
import { useTheme } from '../stage/settings'
import { seen, STEPS } from '../stage/steps'
import { useWalk } from '../stage/walk'
import NotFound from '../components/NotFound'
import LiveTile from '../live/LiveTile'
import Away from '../home/Away'
import Control from '../home/Control'
import Page from '../home/Page'
import { CITY, CREDIT, wide } from '../home/ui'

const solid = 'inline-flex items-center rounded-md bg-solid px-5 py-3 font-semibold text-solid-ink hover:bg-solid-over'
const ring = 'inline-flex items-center rounded-md border border-line-strong px-5 py-3 font-semibold hover:border-accent'

/** One project: its bars with one control, the facts at a glance, the thing itself, then the story in plain words and the details. */
export default function CaseStudy() {
  const { id } = useParams(), p = projects.find((x) => x.id === id)
  useSeo(p ? `${p.name}: ${p.tagline}` : `Not found: ${profile.name}`, p?.blurb)
  if (!p) return <NotFound />
  return <Page tint={p.id} foot={false} flush><Story p={p} /></Page>
}

/** The project in plain words, and beside them its bars, which change with every paragraph and can be changed by hand. */
function Story({ p }: { p: Project }) {
  const hero = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), text = useRef<HTMLDivElement>(null), play = PLAYS[p.id], drawn = useDrawn(), theme = useTheme()
  const [hand, setHand] = useState<number | null>(null), letGo = useMemo(() => () => setHand(null), []), { at, where } = useWalk(text, letGo), [ready, setReady] = useState(!play.needs)
  const step = at ? STEPS[p.id][at - 1] : null, v = hand ?? step?.v ?? null
  // `theme`: what fades does so into the ground
  const change = useMemo(() => (v === null || !ready || !theme ? undefined : alter(play, v)), [play, v, ready, theme]), look = useMemo(() => (step ? seen(p.id, step) : undefined), [p.id, step])
  // the scroll takes the bars from each paragraph's picture to the next, unless a hand is on the control
  const path = useMemo<Stop[]>(() => [{ id: p.id }, ...STEPS[p.id].map((s) => ({ id: p.id, alter: s.v === undefined || !ready || !theme ? undefined : alter(play, s.v), look: seen(p.id, s) }))], [p.id, play, ready, theme])
  const set = useMemo(() => (n: number) => setHand(n), [])
  useEffect(() => { if (v !== null && !ready) play.needs!().then(() => setReady(true), () => {}) }, [v, ready, play])
  const long = p.name.length > 12, page = PAGES[p.id], next = inOrder[(inOrder.indexOf(p) + 1) % inOrder.length]
  const facts = [['When', p.period], ['Data', page.data], ['Built with', p.stack.join(', ')]]
  return (
    <div className={`${wide} flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-x-10`}>
      <div aria-hidden className="fixed inset-0 -z-[1] bg-page lg:hidden" />
      <div ref={text} className="contents lg:col-start-1 lg:row-start-1 lg:block">
        <div data-step className="flex flex-col pb-6 lg:min-h-[calc(100svh-64px)] lg:pb-10">
          <Link to="/work" className="mt-4 w-fit py-1 text-[16px] text-dim underline decoration-line-strong underline-offset-[5px] hover:text-accent">All {word(projects.length)} projects</Link>
          <h1 data-title className={`mt-[clamp(8px,2.5svh,28px)] w-fit font-title leading-[0.95] tracking-[-0.03em] ${long ? 'text-[clamp(40px,4.6vw,76px)] lg:max-w-[9ch]' : 'text-[clamp(54px,7vw,116px)]'}`}>{p.name}</h1>
          <p className="mt-5 max-w-[30ch] font-display text-[clamp(21px,1.75vw,28px)] leading-[1.26]">{page.headline}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {p.id === 'hongkong' ? <Link to={CITY} className={solid}>Explore Hong Kong</Link> : p.demo && <Away href={p.demo} className={solid}>Open the live site</Away>}
            {p.repo && <Away href={p.repo} className={p.demo ? ring : solid}>Read the code</Away>}
            {p.feature && <Away href={p.feature.href} className="py-3 underline decoration-line-strong underline-offset-[5px] hover:text-accent">{p.feature.label}</Away>}
          </div>
          <dl className="mt-8 grid grid-cols-3 gap-x-5 border-t border-line pt-5 lg:mt-auto">
            {p.metrics.map((m) => (
              <div key={m.label} className="flex flex-col-reverse justify-end">
                <dt className="mt-1.5 text-[15px] leading-snug text-dim">{PLAIN[m.label] ?? m.label}</dt>
                <dd className="tnum font-title text-[clamp(26px,2.5vw,40px)] leading-none tracking-[-0.02em]">{m.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {page.parts.map(([title, words], i) => (
          <section key={title} data-step className="order-2 flex min-h-[30svh] flex-col justify-center py-5 lg:min-h-[max(33svh,270px)]">
            <h2 className={`w-fit font-display text-[27px] leading-tight tracking-[-0.01em] underline decoration-2 underline-offset-[8px] lg:text-[30px] ${at === i + 1 ? 'decoration-flame' : 'decoration-transparent'}`}>{title}</h2>
            <p className="mt-4 max-w-[52ch] text-[18.5px] leading-relaxed">{words}</p>
          </section>
        ))}
        <div className="order-4 pb-10 pt-4 lg:pb-16">
          {p.id !== 'hongkong' && p.id !== 'agent-review-skills' && <Fold title="Try it on this page"><LiveTile id={p.id} className="h-[500px]" /></Fold>}
          <Fold title="For engineers">
            <ul className="space-y-4">{p.highlights.map((h) => <li key={h} className="max-w-[66ch] text-[17px] leading-relaxed text-dim">{h}</li>)}</ul>
            <dl className="mt-7 space-y-4">
              {facts.map(([name, words]) => <div key={name} className="gap-x-6 sm:grid sm:grid-cols-[110px_1fr]"><dt className="text-dim">{name}</dt><dd className="leading-snug">{words}</dd></div>)}
            </dl>
          </Fold>
          <Link to={`/work/${next.id}`} className="group block border-t border-line pt-6">
            <p className="text-dim">Next project</p>
            <p className="mt-1 font-title text-[clamp(34px,3vw,46px)] leading-[1.05] tracking-[-0.02em] group-hover:text-accent">{next.name}</p>
            <p className="mt-2 max-w-[44ch] leading-snug text-dim">{PAGES[next.id].headline}</p>
          </Link>
        </div>
        <i aria-hidden className="blinds" />
      </div>
      {/* on a narrow screen it stays at the top and the words go by under it */}
      <div ref={hero} className="sticky top-16 z-[1] overflow-x-clip order-1 -mx-5 h-[40svh] touch-pan-y select-none bg-[linear-gradient(var(--page)_92%,transparent)] sm:-mx-10 lg:top-0 lg:z-auto lg:col-start-2 lg:row-start-1 lg:mx-0 lg:-mt-16 lg:h-svh lg:cursor-grab lg:bg-none">
        <Model id={p.id} alter={change} look={look} path={hand === null ? path : undefined} where={where} hero={hero} box={box} className="absolute inset-x-3 bottom-9 top-1 lg:inset-x-0 lg:bottom-[164px] lg:top-[76px]" />
        <div className={`absolute inset-x-0 bottom-0 hidden border-t border-line pb-6 pt-4 lg:block ${drawn ? '' : 'invisible'}`}><Says p={p} v={ready ? v : null} set={set} /></div>
      </div>
      <div className={`order-3 py-6 lg:hidden ${drawn ? '' : 'hidden'}`}><Says p={p} v={ready ? v : null} set={set} /></div>
    </div>
  )
}
/** The long parts are there for those who want them. */
const Fold = ({ title, children }: { title: string; children: ReactNode }) => (
  <details className="group/fold border-t border-line">
    <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-display text-[23px] hover:text-accent [&::-webkit-details-marker]:hidden">{title}
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden className="transition-transform group-open/fold:rotate-45"><path d="M8 1v14M1 8h14" /></svg>
    </summary>
    <div className="pb-8 pt-2">{children}</div>
  </details>
)
const Says = ({ p, v, set }: { p: Project; v: number | null; set: (v: number) => void }) => (
  <>
    <Control id={p.id} play={PLAYS[p.id]} v={v} set={set} />
    {p.id === 'hongkong' && <p className="mt-2 text-[15px] text-dim">{CREDIT}</p>}
  </>
)
