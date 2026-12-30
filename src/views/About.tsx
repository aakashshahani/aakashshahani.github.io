import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { education, experience, profile, publications, resumes, skills, story } from '../data/content'
import { useSeo } from '../lib/useSeo'
import Away from '../home/Away'
import Page from '../home/Page'
import { h1, h2, plain, solid, wrap } from '../home/ui'

export default function About() {
  useSeo(`About: ${profile.name}`, `Experience, education, paper and tools. ${profile.intro}`)
  const paper = publications[0]
  return (
    <Page>
      <div className={`${wrap} pt-14`}>
        <h1 className={h1}>About</h1>
        <p className="mt-5 max-w-[60ch] text-[20px] leading-relaxed text-dim">{story.narrative}</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Away href={resumes[0].file} className={solid}>Resume (PDF, one page)</Away>
          <Link to="/work" className={plain}>See my work</Link>
        </div>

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

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-14 grid gap-x-16 gap-y-5 border-t border-line pt-9 lg:grid-cols-[1fr_2.4fr]">
      <h2 className={h2}>{title}</h2>
      <div>{children}</div>
    </section>
  )
}
