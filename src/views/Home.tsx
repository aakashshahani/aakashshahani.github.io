import { useLayoutEffect } from 'react'
import { Link } from 'react-router-dom'
import { currentWork, experience, profile, projects, publications, resumes } from '../data/content'
import { PAGES } from '../data/pages'
import { PLAIN } from '../data/plain'
import { useSeo } from '../lib/useSeo'
import Away from '../home/Away'
import Clip from '../home/Clip'
import Film from '../home/Film'
import Page from '../home/Page'
import { h1, h2, LEAD, link, plain, solid, wrap } from '../home/ui'

/** The four on the front page, strongest first. */
const CHOSEN = ['tickforge', 'highwater', 'splatforge', 'scholarlens']

export default function Home() {
  useSeo(`${profile.name}: software and ML engineer`, profile.intro)
  useLayoutEffect(() => { document.getElementById('front')?.remove() }, []) // index.html's own copy of the opening
  const now = experience.find((e) => e.current)!, paper = publications[0]
  return (
    <Page>
      <section className={`${wrap} grid items-center gap-x-12 gap-y-10 pb-16 pt-10 lg:min-h-[calc(100svh-64px)] lg:grid-cols-[1fr_minmax(0,min(560px,64svh))] lg:py-10`}>
        <div>
          <h1 className={h1}>{profile.headline}</h1>
          <p className="mt-6 max-w-[46ch] text-[20px] leading-relaxed text-dim">{profile.intro}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link to="/work" className={solid}>See my work</Link>
            <Away href={resumes[0].file} className={plain}>Resume</Away>
            <span className="flex gap-6"><Away href={profile.linkedin} className={link}>LinkedIn</Away><Away href={profile.github} className={link}>GitHub</Away></span>
          </div>
        </div>
        <Film />
      </section>

      <section className={wrap}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3 border-t border-line pt-14">
          <h2 className={h2}>Selected work</h2>
          <Link to="/work" className={`text-[17px] font-semibold ${link}`}>All eleven projects</Link>
        </div>
        <ul className="mt-9 grid gap-x-10 gap-y-14 md:grid-cols-2">
          {CHOSEN.map((id) => {
            const p = projects.find((x) => x.id === id)!, m = p.metrics[LEAD[id] ?? 0]
            return (
              <li key={id}>
                <Clip src={`/station/live/${id}.mp4`} poster={`/station/live/${id}.webp`} label={`${p.name}, recorded from the live site`} className="aspect-video rounded-lg" />
                <h3 className="mt-5 max-w-[34ch] font-display text-[25px] leading-[1.2] tracking-[-0.01em]"><Link to={`/work/${id}`} className="hover:text-accent">{PAGES[id].headline}</Link></h3>
                <p className="mt-2.5 max-w-[56ch] leading-relaxed text-dim"><b className="font-semibold text-text">{p.name}.</b> {p.tagline}</p>
                <p className="tnum mt-3 text-[16px] text-dim"><b className="font-semibold text-accent">{m.value}</b> {PLAIN[m.label] ?? m.label}</p>
              </li>
            )
          })}
        </ul>
      </section>

      <section className={`${wrap} mt-20`}>
        <div className="grid gap-x-16 gap-y-6 border-t border-line pt-14 lg:grid-cols-[1fr_1.5fr]">
          <h2 className={h2}>What I do now</h2>
          <div>
            <p className="font-display text-[23px] leading-snug">{now.role}, {now.org}</p>
            <p className="mt-3 max-w-[64ch] text-[18px] leading-relaxed text-dim">{currentWork.plain}</p>
            <p className="mt-3 max-w-[64ch] text-[18px] leading-relaxed text-dim">Co-author of a paper on how people change their strategy in a negotiation, under review at <i>{paper.venue.replace(' (Elsevier)', '')}</i>.</p>
            <Link to="/about" className={`mt-5 inline-block text-[17px] font-semibold ${link}`}>Experience, education and tools</Link>
          </div>
        </div>
      </section>
    </Page>
  )
}
