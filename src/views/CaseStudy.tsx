import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { profile, projects, type Project } from '../data/content'
import { PAGES, word } from '../data/pages'
import { PLAIN } from '../data/plain'
import { useSeo } from '../lib/useSeo'
import { useDrawn } from '../stage/ask'
import Model from '../stage/Model'
import { inOrder } from '../stage/order'
import { alter, PLAYS } from '../stage/play'
import NotFound from '../components/NotFound'
import LiveTile from '../live/LiveTile'
import Away from '../home/Away'
import Control from '../home/Control'
import Page from '../home/Page'
import { Tile } from '../home/Wall'
import { CITY, CREDIT, wide } from '../home/ui'

const bone = 'inline-flex items-center rounded-md bg-bone px-5 py-3 font-semibold text-lacquer hover:bg-white'
const ring = 'inline-flex items-center rounded-md border border-rose/50 px-5 py-3 font-semibold hover:border-bone'

/** One project: its bars with one control, the facts at a glance, the thing itself, then the story in plain words and the details. */
export default function CaseStudy() {
  const { id } = useParams(), p = projects.find((x) => x.id === id)
  useSeo(p ? `${p.name}: ${p.tagline}` : `Not found: ${profile.name}`, p?.blurb)
  if (!p) return <NotFound />
  const page = PAGES[p.id], next = inOrder[(inOrder.indexOf(p) + 1) % inOrder.length]
  const facts = [['When', p.period], ['Data', page.data], ['Built with', p.stack.join(', ')]]
  return (
    <Page stage flush>
      <Top key={p.id} p={p} />
      <div className={wide}>
        <dl className="grid gap-x-10 gap-y-7 pb-10 pt-12 sm:grid-cols-3">
          {p.metrics.map((m) => (
            <div key={m.label} className="flex flex-col-reverse justify-end">
              <dt className="mt-2 max-w-[32ch] leading-snug text-dim">{PLAIN[m.label] ?? m.label}</dt>
              <dd className="tnum font-title text-[clamp(38px,4.4vw,64px)] leading-none tracking-[-0.02em]">{m.value}</dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-x-16 border-t border-line md:grid-cols-2">
          {page.parts.map(([title, text]) => (
            <section key={title} className="pt-9">
              <h2 className="font-display text-[26px] leading-tight tracking-[-0.01em]">{title}</h2>
              <p className="mt-3 max-w-[60ch] text-[18.5px] leading-relaxed">{text}</p>
            </section>
          ))}
        </div>
      </div>

      {p.id === 'hongkong' ? (
        <div className={`${wide} mt-14`}>
          <Link to={CITY} className="group relative block overflow-clip rounded-md">
            <img src="/world/hongkong.webp" alt="The harbour of Hong Kong at night in the 3D city" loading="lazy" className="aspect-[16/8] w-full object-cover" />
            <span className="absolute bottom-5 left-5 rounded-md bg-bone px-5 py-3 font-semibold text-lacquer group-hover:bg-white">Explore Hong Kong</span>
          </Link>
          <p className="mt-3 text-[15.5px] text-dim">{CREDIT}</p>
        </div>
      ) : p.id !== 'agent-review-skills' && <div className="mt-14 bg-surface py-10"><div className={wide}><LiveTile id={p.id} className="h-[480px] sm:h-[560px]" /></div></div>}

      <div className={`${wide} pb-16`}>
        <h2 className="pt-12 font-display text-[26px] leading-tight tracking-[-0.01em]">For engineers</h2>
        <ul className="mt-6 grid gap-x-16 gap-y-5 md:grid-cols-2">{p.highlights.map((h) => <li key={h} className="max-w-[72ch] leading-relaxed text-dim">{h}</li>)}</ul>
        <dl className="mt-10 grid gap-x-10 gap-y-5 border-t border-line pt-6 sm:grid-cols-[1fr_1.4fr_2fr]">
          {facts.map(([name, text]) => <div key={name}><dt className="text-[15.5px] text-dim">{name}</dt><dd className="mt-1 leading-snug">{text}</dd></div>)}
        </dl>
      </div>
      <Tile p={next} next />
    </Page>
  )
}

/** The project's name, what came of it, and its bars, which one control changes. */
function Top({ p }: { p: Project }) {
  const hero = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), play = PLAYS[p.id], drawn = useDrawn()
  const [v, setV] = useState<number | null>(null), [ready, setReady] = useState(!play.needs), change = useMemo(() => (v === null || !ready ? undefined : alter(play, v)), [play, v, ready])
  const set = useMemo(() => (n: number) => { setV(n); play.needs?.().then(() => setReady(true), () => {}) }, [play])
  const long = p.name.length > 12
  return (
    <section ref={hero} className="stage relative -mt-[108px] cursor-grab touch-pan-y select-none overflow-clip pt-[108px] md:-mt-16 md:pt-16">
      <div className={`${wide} flex flex-col pb-6 md:min-h-[calc(min(100svh,960px)-120px)]`}>
        <Link to="/work" className="relative z-[3] mt-5 w-fit py-1 text-[16px] text-rose underline decoration-rose/50 underline-offset-[5px] hover:text-bone">All {word(projects.length)} projects</Link>
        <h1 className={`relative z-[1] mt-[clamp(10px,3svh,36px)] w-fit cursor-text select-text font-title leading-[0.95] tracking-[-0.03em] ${long ? 'text-[clamp(38px,5vw,84px)] md:max-w-[9ch]' : 'text-[clamp(54px,7.6vw,128px)]'}`}>{p.name}</h1>
        <div className="relative z-[3] mt-5 md:max-w-[38%]">
          <p className="cursor-text select-text font-display text-[clamp(21px,1.75vw,28px)] leading-[1.26]">{PAGES[p.id].headline}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {p.id === 'hongkong' ? <Link to={CITY} className={bone}>Explore Hong Kong</Link> : p.demo && <Away href={p.demo} className={bone}>Open the live site</Away>}
            {p.repo && <Away href={p.repo} className={p.demo ? ring : bone}>Read the code</Away>}
            {p.feature && <Away href={p.feature.href} className="px-2 py-3 underline decoration-rose/50 underline-offset-[5px] hover:decoration-bone">{p.feature.label}</Away>}
          </div>
        </div>
        <Model id={p.id} alter={change} hero={hero} box={box} className="relative -mx-5 mt-3 h-[84vw] max-h-[520px] md:absolute md:bottom-[96px] md:left-[40%] md:right-0 md:top-[56px] md:mx-0 md:mt-0 md:h-auto md:max-h-none" />
        <div className={`relative z-[3] mt-auto border-t border-rose/30 pt-4 ${drawn ? '' : 'invisible'}`}>
          <Control id={p.id} play={play} v={ready ? v : null} set={set} />
          {p.id === 'hongkong' && <p className="mt-2 text-[15px] text-rose">{CREDIT}</p>}
        </div>
      </div>
    </section>
  )
}
