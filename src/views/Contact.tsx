import { useState } from 'react'
import { profile, resumes } from '../data/content'
import { useSeo } from '../lib/useSeo'
import Away from '../home/Away'
import MessageForm from '../home/MessageForm'
import Page from '../home/Page'
import { h1, link, wrap } from '../home/ui'

export default function Contact() {
  useSeo(`Contact: ${profile.name}`, profile.availability)
  const [copied, setCopied] = useState(false)
  const row = 'grid grid-cols-[72px_1fr] sm:grid-cols-[110px_1fr] items-baseline gap-4 border-t border-line py-4'
  return (
    <Page foot={false}>
      <div className={`${wrap} grid items-start gap-x-16 gap-y-12 pt-14 lg:grid-cols-[1fr_minmax(0,520px)]`}>
        <div>
          <h1 className={h1}>Contact</h1>
          <p className="mt-5 max-w-[46ch] text-[20px] leading-relaxed text-dim">{profile.availability}</p>
          <dl className="mt-10 border-b border-line">
            <div className={row}><dt className="text-dim">Email</dt>
              <dd className="flex flex-wrap items-baseline gap-x-5 gap-y-1"><a href={`mailto:${profile.email}`} className={`break-all font-semibold ${link}`}>{profile.email}</a>
                <button type="button" aria-live="polite" onClick={() => { navigator.clipboard?.writeText(profile.email); setCopied(true); window.setTimeout(() => setCopied(false), 1800) }} className={`text-[15.5px] text-dim ${link}`}>{copied ? 'Copied' : 'Copy'}</button></dd></div>
            <div className={row}><dt className="text-dim">LinkedIn</dt><dd><Away href={profile.linkedin} className={link}>{profile.linkedin.replace('https://', '')}</Away></dd></div>
            <div className={row}><dt className="text-dim">GitHub</dt><dd><Away href={profile.github} className={link}>{profile.github.replace('https://', '')}</Away></dd></div>
            <div className={row}><dt className="text-dim">Resume</dt><dd><Away href={resumes[0].file} className={link}>One page, PDF</Away></dd></div>
            <div className={row}><dt className="text-dim">Based in</dt><dd>{profile.location}</dd></div>
          </dl>
        </div>
        <MessageForm />
      </div>
    </Page>
  )
}
