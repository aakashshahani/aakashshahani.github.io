import { useRef, useState } from 'react'
import { profile, resumes } from '../data/content'
import { useSeo } from '../lib/useSeo'
import Away from '../home/Away'
import MessageForm from '../home/MessageForm'
import Page from '../home/Page'
import Model from '../stage/Model'
import { face } from '../stage/places'

const link = 'underline decoration-line-strong decoration-1 underline-offset-[5px] hover:decoration-accent hover:text-accent', tampa = face([27.95, -82.46])

export default function Contact() {
  useSeo(`Contact: ${profile.name}`, profile.availability)
  const [copied, setCopied] = useState(false), hero = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null)
  const row = 'grid grid-cols-[72px_1fr] sm:grid-cols-[110px_1fr] items-baseline gap-4 border-t border-line py-3.5'
  return (
    <Page foot={false} flush>
      <div className="grid lg:min-h-[calc(100svh-65px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <section ref={hero} aria-label="Contact" className="stage relative cursor-grab touch-pan-y select-none overflow-clip px-5 pb-10 pt-10 sm:px-10 2xl:pl-[max(40px,calc((100vw-1560px)/2+40px))]">
          <Model id="globe" look={tampa.look} ring={tampa.ring} alter={tampa.alter} hero={hero} box={box} className="absolute bottom-6 left-[600px] right-0 top-24 hidden xl:block" />
          <h1 data-title className="relative z-[1] w-fit cursor-text select-text font-title text-[clamp(54px,7vw,112px)] leading-[0.95] tracking-[-0.03em]">Contact</h1>
          <p className="relative z-[3] mt-5 max-w-[40ch] cursor-text select-text font-display text-[clamp(20px,1.6vw,25px)] leading-[1.34]">{profile.availability}</p>
          <dl className="relative z-[3] mt-8 max-w-[520px] select-text border-b border-line">
            <div className={row}><dt className="text-dim">Email</dt>
              <dd className="flex flex-wrap items-baseline gap-x-5 gap-y-1"><a href={`mailto:${profile.email}`} className={`break-all font-semibold ${link}`}>{profile.email}</a>
                <button type="button" aria-live="polite" onClick={() => { navigator.clipboard?.writeText(profile.email); setCopied(true); window.setTimeout(() => setCopied(false), 1800) }} className={`text-[15.5px] text-dim ${link}`}>{copied ? 'Copied' : 'Copy'}</button></dd></div>
            <div className={row}><dt className="text-dim">LinkedIn</dt><dd><Away href={profile.linkedin} className={link}>{profile.linkedin.replace('https://', '')}</Away></dd></div>
            <div className={row}><dt className="text-dim">GitHub</dt><dd><Away href={profile.github} className={link}>{profile.github.replace('https://', '')}</Away></dd></div>
            <div className={row}><dt className="text-dim">Resume</dt><dd><Away href={resumes[0].file} className={link}>One page, PDF</Away></dd></div>
            <div className={row}><dt className="text-dim">Based in</dt><dd>{profile.location}</dd></div>
          </dl>
        </section>
        <div className="px-5 py-10 sm:px-10 lg:max-w-[640px] lg:self-center"><MessageForm /></div>
      </div>
    </Page>
  )
}
