import { useEffect, useRef, useState } from 'react'
import { LONGEST, tidy, written } from './letter'
import './skynote.css'

/** Words for the drones: somebody's from a link, or the visitor's own to send on. */
export default function SkyNote({ from, onFly, onDone }: { from: string; onFly: (text: string) => void; onDone: () => void }) {
  const [text, setText] = useState(''), [flown, setFlown] = useState(from), [mine, setMine] = useState(!from), [copied, setCopied] = useState<'' | 'yes' | 'no'>('')
  const box = useRef<HTMLInputElement>(null), good = tidy(text)
  useEffect(() => { if (mine && !flown) box.current?.focus({ preventScroll: true }) }, [mine, flown])
  const address = () => `${location.origin}${location.pathname}#${written(flown)}`
  const copy = async () => { try { await navigator.clipboard.writeText(address()); setCopied('yes') } catch { setCopied('no') } }
  const other = () => { setMine(true); setFlown(''); setText(''); setCopied('') }
  if (flown && !mine) return (
    <section className="st-shop st-letter" aria-label="A message in the sky">
      <h2>A message for you</h2>
      <p role="status">“{flown}”</p>
      <p className="note">Written by whoever sent you this link, and flown by 8,000 drones over the harbour.</p>
      <button className="act" onClick={other}>Write one back</button>
      <p className="go"><button onClick={onDone}>Look around the harbour</button></p>
    </section>
  )
  if (flown) return (
    <section className="st-shop st-letter" aria-label="Your message in the sky">
      <h2>Send it to a friend</h2>
      <p>The link opens this harbour with your message in the sky.</p>
      <button className="act" onClick={() => void copy()}>{copied === 'yes' ? 'Link copied' : 'Copy the link'}</button>
      {copied === 'no' && <input readOnly type="text" value={address()} aria-label="The link" onFocus={(ev) => ev.target.select()} />}
      <p className="go"><button onClick={other}>Write another</button><button onClick={onDone}>Done</button></p>
      <span className="sr-only" role="status">{copied === 'yes' ? 'Link copied' : ''}</span>
    </section>
  )
  return (
    <form className="st-shop st-letter" aria-label="Write in the sky" onSubmit={(ev) => { ev.preventDefault(); if (good) { setFlown(good); onFly(good) } }}>
      <h2>Write in the sky</h2>
      <p id="st-letter-how">8,000 drones fly your message over the harbour. You get a link to send to a friend.</p>
      <input ref={box} type="text" value={text} maxLength={LONGEST} autoComplete="off" spellCheck={false} placeholder="Happy birthday Sam" aria-label="Your message" aria-describedby="st-letter-how" onChange={(ev) => setText(ev.target.value)} />
      <button className="act" disabled={!good}>Fly it</button>
      <p className="go"><button type="button" onClick={onDone}>Back to the harbour</button></p>
    </form>
  )
}
