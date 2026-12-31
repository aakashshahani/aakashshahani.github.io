import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { profile, projects, type Project } from '../data/content'
import { PAGES, word } from '../data/pages'
import { PLAIN } from '../data/plain'
import { useSeo } from '../lib/useSeo'
import { useDrawn } from '../stage/ask'
import Model from '../stage/Model'
import { inOrder } from '../stage/order'
import { alter, PLAYS } from '../stage/play'
import { useTheme } from '../stage/settings'
import { seen, STEPS } from '../stage/steps'
import NotFound from '../components/NotFound'
import LiveTile from '../live/LiveTile'
import Away from '../home/Away'
import Control from '../home/Control'
import Page from '../home/Page'
import { Tile } from '../home/Wall'
import { CITY, CREDIT, wide } from '../home/ui'

const solid = 'inline-flex items-center rounded-md bg-solid px-5 py-3 font-semibold text-solid-ink hover:bg-solid-over'
const ring = 'inline-flex items-center rounded-md border border-line-strong px-5 py-3 font-semibold hover:border-accent'

/** One project: its bars with one control, the facts at a glance, the thing itself, then the story in plain words and the details. */
export default function CaseStudy() {
  const { id } = useParams(), p = projects.find((x) => x.id === id)
  useSeo(p ? `${p.name}: ${p.tagline}` : `Not found: ${profile.name}`, p?.blurb)
  if (!p) return <NotFound />
  const page = PAGES[p.id], next = inOrder[(inOrder.indexOf(p) + 1) % inOrder.length]
  const facts = [['When', p.period], ['Data', page.data], ['Built with', p.stack.join(', ')]]
  return (
    <Page tint={p.id} flush>
      <Story p={p} />
      {p.id === 'hongkong' ? (
        <div className={`${wide} relative z-[3] bg-page pt-4`}>
          <Link to={CITY} className="group relative block overflow-clip rounded-md">
            <img src="/world/hongkong.webp" alt="The harbour of Hong Kong at night in the 3D city" loading="lazy" className="aspect-[16/8] w-full object-cover" />
            <span className="absolute bottom-5 left-5 rounded-md bg-solid px-5 py-3 font-semibold text-solid-ink group-hover:bg-solid-over">Explore Hong Kong</span>
          </Link>
          <p className="mt-3 text-[15.5px] text-dim">{CREDIT}</p>
        </div>
      ) : p.id !== 'agent-review-skills' && <div className="relative z-[3] bg-page py-8"><div className={wide}><LiveTile id={p.id} className="h-[480px] sm:h-[560px]" /></div></div>}

      <div className="relative z-[3] bg-page"><div className={`${wide} pb-16`}>
        <h2 className="pt-10 font-display text-[26px] leading-tight tracking-[-0.01em]">For engineers</h2>
        <ul className="mt-6 grid gap-x-16 gap-y-5 md:grid-cols-2">{p.highlights.map((h) => <li key={h} className="max-w-[72ch] leading-relaxed text-dim">{h}</li>)}</ul>
        <dl className="mt-10 grid gap-x-10 gap-y-5 border-t border-line pt-6 sm:grid-cols-[1fr_1.4fr_2fr]">
          {facts.map(([name, text]) => <div key={name}><dt className="text-[15.5px] text-dim">{name}</dt><dd className="mt-1 leading-snug">{text}</dd></div>)}
        </dl>
      </div></div>
      <div className="relative z-[3]"><Tile p={next} next /></div>
    </Page>
  )
}

/** The project in plain words, and beside them its bars, which change with every paragraph and can be changed by hand. */
function Story({ p }: { p: Project }) {
  const hero = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), text = useRef<HTMLDivElement>(null), play = PLAYS[p.id], drawn = useDrawn(), theme = useTheme()
  const [at, setAt] = useState(0), [hand, setHand] = useState<number | null>(null), [ready, setReady] = useState(!play.needs)
  const step = at ? STEPS[p.id][at - 1] : null, v = hand ?? step?.v ?? null
  // `theme`: what fades does so into the ground
  const change = useMemo(() => (v === null || !ready || !theme ? undefined : alter(play, v)), [play, v, ready, theme]), look = useMemo(() => (step ? seen(p.id, step) : undefined), [p.id, step])
  const set = useMemo(() => (n: number) => setHand(n), [])
  useEffect(() => { if (v !== null && !ready) play.needs!().then(() => setReady(true), () => {}) }, [v, ready, play])
  // the paragraph that the middle of the window is on
  useEffect(() => {
    const parts = [...text.current!.children], io = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { setAt(parts.indexOf(e.target)); setHand(null) } }, { rootMargin: '-52% 0px -47% 0px' })
    parts.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])
  const long = p.name.length > 12, page = PAGES[p.id]
  return (
    <div className={`${wide} flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-x-10`}>
      <div aria-hidden className="fixed inset-0 -z-[1] bg-page lg:hidden" />
      <div ref={text} className="contents lg:col-start-1 lg:row-start-1 lg:block">
        <div className="flex flex-col pb-6 lg:min-h-[calc(100svh-64px)] lg:pb-10">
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
          <section key={title} className="order-2 flex min-h-[34svh] flex-col justify-center py-6 lg:min-h-[46svh]">
            <h2 className={`w-fit font-display text-[27px] leading-tight tracking-[-0.01em] underline decoration-2 underline-offset-[8px] lg:text-[30px] ${at === i + 1 ? 'decoration-flame' : 'decoration-transparent'}`}>{title}</h2>
            <p className="mt-4 max-w-[52ch] text-[18.5px] leading-relaxed">{words}</p>
          </section>
        ))}
      </div>
      {/* on a narrow screen it stays at the top and the words go by under it */}
      <div ref={hero} className="sticky top-16 z-[1] order-1 -mx-5 h-[40svh] touch-pan-y select-none bg-[linear-gradient(var(--page)_90%,transparent)] sm:-mx-10 lg:top-0 lg:z-auto lg:col-start-2 lg:row-start-1 lg:mx-0 lg:-mt-16 lg:h-svh lg:cursor-grab lg:bg-none">
        <Model id={p.id} alter={change} look={look} hero={hero} box={box} className="absolute inset-x-0 bottom-2 top-0 lg:bottom-[170px] lg:top-[72px]" />
        <div className={`absolute inset-x-0 bottom-0 hidden border-t border-line pb-6 pt-4 lg:block ${drawn ? '' : 'invisible'}`}><Says p={p} v={ready ? v : null} set={set} /></div>
      </div>
      <div className={`order-3 py-6 lg:hidden ${drawn ? '' : 'hidden'}`}><Says p={p} v={ready ? v : null} set={set} /></div>
    </div>
  )
}
const Says = ({ p, v, set }: { p: Project; v: number | null; set: (v: number) => void }) => (
  <>
    <Control id={p.id} play={PLAYS[p.id]} v={v} set={set} />
    {p.id === 'hongkong' && <p className="mt-2 text-[15px] text-dim">{CREDIT}</p>}
  </>
)
