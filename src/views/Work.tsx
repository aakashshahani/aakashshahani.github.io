import { Link, useSearchParams } from 'react-router-dom'
import { profile, projects } from '../data/content'
import { KINDS, PAGES, Word } from '../data/pages'
import { PLAIN } from '../data/plain'
import { useSeo } from '../lib/useSeo'
import Page from '../home/Page'
import { h1, LEAD, wrap } from '../home/ui'

/** All the projects in one list, which can be cut down to one kind. */
export default function Work() {
  useSeo(`Work: ${profile.name}`, `${Word(projects.length)} projects in systems, machine learning, AI applications and data engineering, with what was measured in each.`)
  const [ask, setAsk] = useSearchParams()
  const kind = KINDS.find((k) => k === ask.get('kind')), shown = projects.filter((p) => !kind || PAGES[p.id].kind.includes(kind))
  return (
    <Page>
      <div className={`${wrap} pt-14`}>
        <h1 className={h1}>Work</h1>
        <p className="mt-4 max-w-[56ch] text-[19px] leading-relaxed text-dim">{Word(projects.length)} projects. {Word(projects.filter((p) => p.demo).length)} have a live site you can try, and the code for all of them is public.</p>
        <div role="group" aria-label="Show" className="mt-8 flex flex-wrap gap-2">
          {[undefined, ...KINDS].map((k) => (
            <button key={k ?? 'all'} type="button" aria-pressed={k === kind} onClick={() => setAsk(k ? { kind: k } : {}, { replace: true, preventScrollReset: true })}
              className={`rounded-md border px-3.5 py-2 text-[16px] ${k === kind ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong hover:border-accent hover:text-accent'}`}>{k ?? 'All'}</button>
          ))}
        </div>
        <ul className="mt-9 border-t border-line">
          {shown.map((p) => {
            const m = p.metrics[LEAD[p.id] ?? 0]
            return (
              <li key={p.id} className="border-b border-line">
                <Link to={`/work/${p.id}`} className="group grid items-center gap-x-8 gap-y-3 py-6 sm:grid-cols-[176px_1fr] lg:grid-cols-[176px_minmax(0,1.7fr)_minmax(0,1fr)]">
                  <img src={`/station/live/small/${p.id}.webp`} alt="" loading="lazy" width={256} height={144} className="hidden aspect-video w-full rounded bg-surface object-cover sm:block" />
                  <div>
                    <h2 className="font-display text-[24px] leading-tight group-hover:text-accent">{p.name}</h2>
                    <p className="mt-1.5 max-w-[58ch] leading-snug text-dim">{PAGES[p.id].headline}</p>
                  </div>
                  <div className="sm:col-start-2 lg:col-start-auto">
                    <p className="tnum text-[16px] leading-snug text-dim"><b className="font-semibold text-text">{m.value}</b> {PLAIN[m.label] ?? m.label}</p>
                    <p className="mt-1 text-[15px] text-faint">{PAGES[p.id].kind.join(', ')}</p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </Page>
  )
}
