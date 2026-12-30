import { useState } from 'react'
import { profile } from '../data/content'

/**
 * A message box that emails me. The site is static, so FormSubmit relays the message to my
 * inbox (no account or key; the first message ever sent triggers a one-time activation email).
 */
export default function MessageForm() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const field = 'mt-1.5 w-full rounded-md border border-line-strong bg-page px-4 py-3 text-[17px] placeholder:text-faint outline-none focus:border-accent focus:ring-1 focus:ring-accent'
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
    <form onSubmit={send} className="rounded-lg bg-surface">
      {state === 'sent' ? (
        <div className="px-6 py-12" role="status">
          <p className="font-display text-[28px] leading-none">Message sent.</p>
          <p className="mt-3 text-dim">Thank you. I will reply by email.</p>
          <button type="button" onClick={() => setState('idle')} className="mt-6 rounded-md border border-line-strong px-4 py-2 hover:border-accent hover:text-accent">
            Send another message
          </button>
        </div>
      ) : (
        <div className="p-6 sm:p-8">
          <h2 className="font-display text-[26px] leading-tight">Send a message</h2>
          <p className="mt-1.5 text-dim">It goes to my inbox and I reply by email.</p>
          <label className="mt-6 block text-[16px] font-semibold">
            Name
            <input name="name" required maxLength={120} autoComplete="name" placeholder="Your name" className={`${field} font-normal`} />
          </label>
          <label className="mt-4 block text-[16px] font-semibold">
            Email
            <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" className={`${field} font-normal`} />
          </label>
          <label className="mt-4 block text-[16px] font-semibold">
            Message
            <textarea name="message" required maxLength={4000} rows={4} placeholder="The role, or what you would like to know" className={`${field} resize-y font-normal`} />
          </label>
          {/* bots fill every field; people never see this one */}
          <input name="_honey" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={state === 'sending'} className="rounded-md bg-accent px-6 py-3 font-semibold text-accent-ink hover:bg-accent-deep disabled:opacity-60">
              {state === 'sending' ? 'Sending' : 'Send message'}
            </button>
            {state === 'error' && (
              <p className="text-warn" role="alert">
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
