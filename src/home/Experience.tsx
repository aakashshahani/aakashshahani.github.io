import { education, experience, publications, resumes, skills, story } from '../data/content'
import Away from './Away'

const head = 'font-display text-[21px] font-bold tracking-tight'

export default function Experience() {
  const paper = publications[0]
  return (
    <section id="experience" className="mt-32 scroll-mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-[clamp(40px,5.4vw,76px)] font-extrabold leading-none tracking-[-0.04em]">Experience</h2>
        <Away href={resumes[0].file} className="rounded-full bg-text px-5 py-2.5 text-[15.5px] font-semibold text-page hover:opacity-85">Resume (PDF, one page)</Away>
      </div>
      <ol className="mt-10">
        {experience.map((e) => (
          <li key={e.role} className="grid gap-x-12 gap-y-4 border-t border-line py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
            <div>
              <h3 className="font-display text-[24px] font-bold leading-tight tracking-tight">{e.role}</h3>
              <p className="mt-1.5 max-w-[34ch] text-[16px] leading-snug text-dim">{e.org}, {e.location}</p>
              <p className="tnum mt-1.5 text-[15px] text-dim">{e.period}</p>
            </div>
            <ul className="space-y-3">
              {e.bullets.map((b) => <li key={b} className="max-w-[68ch] text-[17px] leading-relaxed">{b}</li>)}
            </ul>
          </li>
        ))}
      </ol>
      <div className="grid gap-x-12 gap-y-10 border-t border-line pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
        <div>
          <h3 className={head}>Education</h3>
          <p className="mt-2 text-[17px]">{education.degree}</p>
          <p className="text-[16px] text-dim">{education.school}</p>
          <p className="text-[15px] text-dim">{education.period}</p>
          <h3 className={`${head} mt-8`}>Languages</h3>
          <p className="mt-2 max-w-[30ch] text-[16px] leading-relaxed text-dim">{story.languages.map((l) => l.name).join(', ')}</p>
        </div>
        <div>
          <h3 className={head}>Paper</h3>
          <p className="mt-2 max-w-[60ch] text-[18px] leading-snug">{paper.title}</p>
          <p className="mt-1.5 text-[15.5px] text-dim">{paper.authors}. <i>{paper.venue}</i>, {paper.year}. {paper.status}.</p>
          <h3 className={`${head} mt-8`}>Tools</h3>
          <dl className="mt-2">
            {skills.map((s) => (
              <div key={s.group} className="grid gap-x-6 py-1.5 sm:grid-cols-[180px_1fr]">
                <dt className="text-[15.5px]">{s.group}</dt>
                <dd className="text-[15.5px] leading-relaxed text-dim">{s.items.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
