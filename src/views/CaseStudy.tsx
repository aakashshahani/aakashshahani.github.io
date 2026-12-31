import { Link, useParams } from 'react-router-dom'
import { profile, projects } from '../data/content'
import { PAGES, word } from '../data/pages'
import { PLAIN } from '../data/plain'
import { useSeo } from '../lib/useSeo'
import NotFound from '../components/NotFound'
import LiveTile from '../live/LiveTile'
import Away from '../home/Away'
import Page from '../home/Page'
import { h2, link, plain, solid, wrap } from '../home/ui'

/** One project: what came of it, the facts at a glance, the thing itself, then the story in plain words and the details. */
export default function CaseStudy() {
  const { id } = useParams()
  const at = projects.findIndex((p) => p.id === id), p = projects[at]
  useSeo(p ? `${p.name}: ${p.tagline}` : `Not found: ${profile.name}`, p?.blurb)
  if (!p) return <NotFound />
  const page = PAGES[p.id], next = projects[(at + 1) % projects.length]
  const facts = [['When', p.period], ['Data', page.data], ['Built with', p.stack.join(', ')]]
  return (
    <Page>
      <div className={`${wrap} pt-9`}>
        <Link to="/work" className={`text-dim ${link}`}>All {word(projects.length)} projects</Link>
        <p className="mt-8 text-[19px] font-semibold text-accent">{p.name}</p>
        <h1 className="mt-2 max-w-[24ch] font-display text-[clamp(34px,4.2vw,56px)] leading-[1.08] tracking-[-0.02em]">{page.headline}</h1>
        <p className="mt-6 max-w-[58ch] text-[20px] leading-relaxed text-dim">{p.tagline}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          {p.demo && <Away href={p.demo} className={solid}>Open the live site</Away>}
          {p.repo && <Away href={p.repo} className={p.demo ? plain : solid}>Read the code</Away>}
          {p.feature && <Away href={p.feature.href} className={link}>{p.feature.label}</Away>}
        </div>
        <dl className="mt-12 grid gap-x-10 gap-y-5 border-t border-line pt-6 sm:grid-cols-[1fr_1.4fr_2fr]">
          {facts.map(([name, text]) => <div key={name}><dt className="text-[15.5px] text-dim">{name}</dt><dd className="mt-1 leading-snug">{text}</dd></div>)}
        </dl>
      </div>

      {p.id !== 'agent-review-skills' && <div className="mt-12 bg-surface py-10"><div className={wrap}><LiveTile id={p.id} className="h-[480px] sm:h-[560px]" /></div></div>}

      <div className={wrap}>
        <dl className="grid gap-x-10 gap-y-6 py-12 sm:grid-cols-3">
          {p.metrics.map((m) => (
            <div key={m.label} className="flex flex-col-reverse justify-end">
              <dt className="mt-2 max-w-[30ch] leading-snug text-dim">{PLAIN[m.label] ?? m.label}</dt>
              <dd className="tnum font-display text-[clamp(32px,3.6vw,46px)] leading-none tracking-[-0.02em]">{m.value}</dd>
            </div>
          ))}
        </dl>
        {page.parts.map(([title, text]) => (
          <section key={title} className="grid gap-x-16 gap-y-3 border-t border-line py-9 lg:grid-cols-[1fr_1.6fr]">
            <h2 className="font-display text-[26px] leading-tight tracking-[-0.01em]">{title}</h2>
            <p className="max-w-[62ch] text-[19px] leading-relaxed">{text}</p>
          </section>
        ))}
        <section className="grid gap-x-16 gap-y-4 border-t border-line py-9 lg:grid-cols-[1fr_1.6fr]">
          <h2 className="font-display text-[26px] leading-tight tracking-[-0.01em]">For engineers</h2>
          <ul className="space-y-4">{p.highlights.map((h) => <li key={h} className="max-w-[72ch] leading-relaxed text-dim">{h}</li>)}</ul>
        </section>
        <div className="border-t border-line pt-9">
          <p className="text-dim">Next project</p>
          <Link to={`/work/${next.id}`} className={`${h2} mt-1 inline-block hover:text-accent`}>{next.name}</Link>
          <p className="mt-1 max-w-[60ch] text-dim">{PAGES[next.id].headline}</p>
        </div>
      </div>
    </Page>
  )
}
