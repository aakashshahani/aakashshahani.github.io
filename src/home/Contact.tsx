import { useState } from 'react'
import { profile, resumes } from '../data/content'
import Away from './Away'
import { glass } from './ui'

export default function Contact() {
  const [copied, setCopied] = useState(false)
  const quiet = 'py-1 underline decoration-white/35 underline-offset-[6px] hover:decoration-white'
  return (
    <section id="contact" data-station="contact" className="flex min-h-[100svh] items-center px-4 py-24 sm:px-8">
      <div className="mx-auto grid w-full max-w-[1240px] items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)]">
        <div>
          <h2 className="font-display text-[clamp(44px,6.5vw,92px)] font-extrabold leading-[0.92] tracking-[-0.04em]">Contact</h2>
          <p className="mt-6 max-w-[42ch] text-[18px] leading-relaxed text-white/85">{profile.availability}</p>
          <a href={`mailto:${profile.email}`} className="mt-7 inline-block break-all font-display text-[clamp(20px,2.2vw,30px)] font-bold tracking-tight underline decoration-[#ffb35c] decoration-2 underline-offset-[8px]">{profile.email}</a>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-[15.5px]">
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(profile.email); setCopied(true); window.setTimeout(() => setCopied(false), 1800) }}
              className={quiet}
              aria-live="polite"
            >
              {copied ? 'Copied' : 'Copy the address'}
            </button>
            <Away href={profile.linkedin} className={quiet}>LinkedIn</Away>
            <Away href={profile.github} className={quiet}>GitHub</Away>
            <Away href={resumes[0].file} className={quiet}>Resume</Away>
          </div>
        </div>
        <MessageForm />
      </div>
    </section>
  )
}

/**
 * A message box that emails me. The site is static, so FormSubmit relays the message to my
 * inbox (no account or key; the first message ever sent triggers a one-time activation email).
 */
function MessageForm() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const field = 'mt-2 w-full rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-[15.5px] text-white placeholder:text-white/35 outline-none focus:border-[#5fe3c8]/70 focus:bg-white/[0.06]'
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    if (form.get('_honey')) return // a bot filled the hidden field
    setState('sending')
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${profile.email}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: form.get('name'),
          email: form.get('email'),
          message: form.get('message'),
          _subject: `Portfolio message from ${form.get('name')}`,
          _template: 'table',
          _captcha: 'false',
        }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setState('sent')
    } catch {
      setState('error')
    }
  }
  return (
    <form onSubmit={send} className={`${glass} overflow-hidden`}>
      {state === 'sent' ? (
        <div className="px-6 py-12" role="status">
          <p className="font-display text-[32px] font-extrabold leading-none tracking-[-0.03em]">Message sent.</p>
          <p className="mt-3 text-[15.5px] text-white/70">Thank you. I will reply by email.</p>
          <button type="button" onClick={() => setState('idle')} className="mt-6 rounded-full border border-white/15 px-4 py-2 text-[14px] text-white/75 hover:bg-white/10">
            Send another message
          </button>
        </div>
      ) : (
        <div className="px-6 pb-6 pt-7">
          <h3 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em]">Send a message</h3>
          <p className="mt-1.5 text-[15px] text-white/70">It goes to my inbox and I reply by email.</p>
          <label className="mt-6 block text-[14px] text-white/80">
            Name
            <input name="name" required maxLength={120} autoComplete="name" placeholder="Your name" className={field} />
          </label>
          <label className="mt-4 block text-[14px] text-white/80">
            Email
            <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" className={field} />
          </label>
          <label className="mt-4 block text-[14px] text-white/80">
            Message
            <textarea name="message" required maxLength={4000} rows={4} placeholder="The role, or what you would like to know" className={`${field} resize-y`} />
          </label>
          {/* bots fill every field; people never see this one */}
          <input name="_honey" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={state === 'sending'} className="rounded-full bg-white px-6 py-3 font-semibold text-[#05070b] hover:bg-white/90 disabled:opacity-60">
              {state === 'sending' ? 'Sending' : 'Send message'}
            </button>
            {state === 'error' && (
              <p className="text-[14px] text-[#ffb35c]" role="alert">
                Your message could not be sent. Please email me directly at{' '}
                <a href={`mailto:${profile.email}`} className="underline">
                  {profile.email}
                </a>
                .
              </p>
            )}
          </div>
        </div>
      )}
    </form>
  )
}
