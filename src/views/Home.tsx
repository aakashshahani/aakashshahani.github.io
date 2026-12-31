import { useLayoutEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { currentWork, experience, profile, projects, publications } from '../data/content'
import { Word } from '../data/pages'
import { useSeo } from '../lib/useSeo'
import Opening from '../home/Opening'
import Page from '../home/Page'
import Through from '../home/Through'
import Wall from '../home/Wall'
import { h2, link, wide } from '../home/ui'

export default function Home() {
  useSeo(`${profile.name}: software and ML engineer`, profile.intro)
  useLayoutEffect(() => { document.getElementById('front')?.remove() }, []) // index.html's own copy of the opening
  const now = experience.find((e) => e.current)!, paper = publications[0]
  const [ask] = useSearchParams(), through = ask.get('opening') === 'work' // the second proposal for the opening, to be compared
  return (
    <Page named>
      {through ? <Through /> : <><Opening />

      <section id="projects" className="relative z-[3] scroll-mt-16 bg-page">
        <div className={`${wide} flex flex-wrap items-end justify-between gap-x-10 gap-y-3 pb-10 pt-16`}>
          <h2 className="font-title text-[clamp(38px,5vw,72px)] leading-[1] tracking-[-0.025em]">{Word(projects.length)} projects</h2>
          <p className="max-w-[46ch] text-[18px] leading-relaxed text-dim">Every picture is made of that project’s own data. Open one for the story, the live site and the code.</p>
        </div>
        <Wall />
      </section></>}

      <section className={`${wide} mt-20`}>
        <div className="grid gap-x-16 gap-y-6 pt-4 lg:grid-cols-[1fr_1.5fr]">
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
