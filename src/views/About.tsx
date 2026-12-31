import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { contributions, education, experience, profile, publications, resumes, skills, story } from '../data/content'
import { useSeo } from '../lib/useSeo'
import Away from '../home/Away'
import Page from '../home/Page'
import { h2, wide } from '../home/ui'
import Model from '../stage/Model'
import { face } from '../stage/places'

export default function About() {
  useSeo(`About: ${profile.name}`, `Experience, education, paper and tools. ${profile.intro}`)
  const paper = publications[0]
  return (
    <Page>
      <Top />
      <div className={wide}>
        <Part title="Experience">
          {experience.map((e) => (
            <div key={e.role} className="border-t border-line py-7 first:border-0 first:pt-0">
              <h3 className="font-display text-[24px] leading-tight">{e.role}</h3>
              <p className="mt-1 text-dim">{e.org}, {e.location}</p>
              <p className="tnum text-dim">{e.period}</p>
              <ul className="mt-4 space-y-3">
                {e.bullets.map((b) => <li key={b} className="max-w-[68ch] leading-relaxed">{b}</li>)}
              </ul>
            </div>
          ))}
        </Part>
        <Part title="Paper">
          <p className="max-w-[60ch] font-display text-[21px] leading-snug">{paper.title}</p>
          <p className="mt-2 text-dim">{paper.authors}. <i>{paper.venue}</i>, {paper.year}. {paper.status}.</p>
        </Part>
        <Part title="Open source">
          {contributions.map((c) => (
            <div key={c.href}>
              <h3 className="font-display text-[24px] leading-tight">{c.project}</h3>
              <p className="mt-1 text-dim">{c.what[0].toUpperCase() + c.what.slice(1)}. {c.when}.</p>
              <p className="mt-3 max-w-[68ch] leading-relaxed">{c.did}</p>
              <p className="mt-3"><Away href={c.href} className="underline underline-offset-4">See the change on GitHub</Away></p>
            </div>
          ))}
        </Part>
        <Part title="Education">
          <h3 className="font-display text-[24px] leading-tight">{education.school}</h3>
          <p className="mt-1 text-dim">{education.degree}. {education.period}.</p>
          <p className="mt-3 max-w-[68ch] leading-relaxed">{education.coursework.join(', ')}</p>
        </Part>
        <Part title="Tools">
          <dl>
            {skills.map((s) => (
              <div key={s.group} className="grid gap-x-8 border-t border-line py-3 first:border-0 first:pt-0 sm:grid-cols-[190px_1fr]">
                <dt className="font-semibold">{s.group}</dt>
                <dd className="leading-relaxed text-dim">{s.items.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </Part>
        <Part title="Languages"><p>{story.languages.map((l) => l.name).join(', ')}</p></Part>
      </div>
    </Page>
  )
}

/** The Earth of the front page, turned to the three places I have lived in. */
function Top() {
  const hero = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), [at, setAt] = useState(story.stops.length - 1)
  const { look, ring, alter } = useMemo(() => face(story.stops[at].at), [at])
  return (
    <section ref={hero} className="stage relative cursor-grab touch-pan-y select-none overflow-clip">
      <div className={`${wide} flex flex-col pb-7 md:min-h-[calc(min(100svh,900px)-150px)]`}>
        <h1 data-title className="relative z-[1] mt-[clamp(16px,6svh,64px)] w-fit cursor-text select-text font-title text-[clamp(54px,7.6vw,128px)] leading-[0.95] tracking-[-0.03em]">About</h1>
        <div className="relative z-[3] mt-6 md:max-w-[42%]">
          <p className="cursor-text select-text font-display text-[clamp(20px,1.6vw,25px)] leading-[1.34]">{story.narrative}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Away href={resumes[0].file} className="inline-flex items-center rounded-md bg-solid px-5 py-3 font-semibold text-solid-ink hover:bg-solid-over">Resume (PDF, one page)</Away>
            <Link to="/work" className="inline-flex items-center rounded-md border border-line-strong px-5 py-3 font-semibold hover:border-accent">See my work</Link>
          </div>
        </div>
        <Model id="globe" look={look} ring={ring} alter={alter} hero={hero} box={box} className="relative -mx-5 mt-4 h-[84vw] max-h-[520px] md:absolute md:bottom-[20px] md:left-[46%] md:right-0 md:top-[56px] md:mx-0 md:mt-0 md:h-auto md:max-h-none" />
        <div className="relative z-[3] mt-auto grid gap-x-8 gap-y-3 pt-8 md:max-w-[46%]">
          <div role="group" aria-label="Places" className="flex flex-wrap gap-2">
            {story.stops.map((s, i) => <button key={s.place} type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={`rounded-md border px-3.5 py-2 text-[16px] ${i === at ? 'border-solid bg-solid font-semibold text-solid-ink' : 'border-line-strong hover:border-accent'}`}>{s.place}</button>)}
          </div>
          <p key={at} className="come-in min-h-[2.8em] max-w-[52ch] text-[17px] leading-snug text-dim">{story.stops[at].note}</p>
        </div>
      </div>
    </section>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 grid gap-x-16 gap-y-5 border-t border-line pt-8 first:border-0 lg:grid-cols-[1fr_2.4fr]">
      <h2 className={h2}>{title}</h2>
      <div>{children}</div>
    </section>
  )
}
