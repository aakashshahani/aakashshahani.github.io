import { useCallback, useEffect, useRef, useState } from 'react'
import { able, facts, MOST, record, type Recording, type Source, type Taken } from './record'
import * as sound from './sound'
import './clip.css'

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
const curtain = () => !!document.querySelector('.st-dark.on')

/** One button that records what is on the canvas, and the clip it made. `show`: this is a place to start one from;
 * a recording that has begun, and the finished clip, stay wherever the visitor goes. */
export default function Clip({ source, show }: { source: Source | undefined; show: boolean }) {
  const [can] = useState(able)
  const [left, setLeft] = useState(-1) // seconds still to go; -1: not recording
  const [clip, setClip] = useState<Taken | null>(null)
  const [soon, setSoon] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [send, setSend] = useState(false)
  const [calm] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const rec = useRef<Recording | null>(null), busy = useRef(false), gone = useRef(false), saved = useRef(false)
  const button = useRef<HTMLButtonElement>(null), save = useRef<HTMLAnchorElement>(null), card = useRef<HTMLElement>(null)
  const back = useRef(false) // the keyboard was on the button that has gone: it goes on where that led

  useEffect(() => { gone.current = false; return () => { gone.current = true; rec.current?.cancel(); rec.current = null } }, [])
  useEffect(() => () => {
    // the file goes when its card does; a browser may still be copying it to the disk
    if (clip) setTimeout(() => URL.revokeObjectURL(clip.url), saved.current ? 20000 : 0)
  }, [clip])
  const going = left >= 0
  useEffect(() => {
    if (!going) return
    const t = setInterval(() => { if (rec.current) setLeft(Math.ceil(rec.current.left())) }, 200)
    return () => clearInterval(t)
  }, [going])
  useEffect(() => {
    if (!wrong) return
    const t = setTimeout(() => setWrong(false), 6000)
    return () => clearTimeout(t)
  }, [wrong])
  useEffect(() => { if (back.current) { back.current = false; (clip ? save : button).current?.focus() } }, [clip])

  const start = async () => {
    if (!source || busy.current) return
    busy.current = true
    setWrong(false)
    // the first press on the page is also what starts the sound: give it a moment
    if (sound.on && !sound.heard()) {
      setSoon(true)
      for (let i = 0; i < 40 && sound.on && !sound.heard(); i++) await wait(50)
      if (gone.current) return
      setSoon(false)
    }
    try {
      rec.current = record(source, {
        sound: sound.heard(), dark: curtain,
        done: (c) => {
          rec.current = null; busy.current = false; saved.current = false
          back.current = document.activeElement === button.current
          if (c) try { setSend(!!navigator.canShare?.({ files: [c.file] })) } catch { setSend(false) }
          setLeft(-1); setClip(c); setWrong(!c)
        },
      })
      setLeft(MOST)
    } catch { busy.current = false; setWrong(true) }
  }
  const close = useCallback(() => { back.current = !!card.current?.contains(document.activeElement); setClip(null) }, [])
  const share = async () => {
    try { await navigator.share({ files: [clip!.file] }) } catch (why) { if ((why as Error).name !== 'AbortError') setSend(false) }
  }

  if (!can) return null
  return (
    <>
      {!clip && (going || (show && source)) && (
        <button
          ref={button} className={`st-clip ${going ? 'on' : ''}`}
          // the space bar belongs to the visit again after a press with the mouse
          onClick={(ev) => { if (ev.detail) ev.currentTarget.blur(); if (rec.current) rec.current.stop(); else void start() }}
        >
          <i aria-hidden />{going ? <>Stop <span aria-hidden>{left} s</span></> : soon ? 'One moment' : 'Save a clip'}
        </button>
      )}
      <p className="sr-only" role="status">{going ? `Recording, up to ${MOST} seconds` : clip ? 'The clip is ready' : ''}</p>
      {wrong && <p className="st-clip-wrong" role="alert">This browser could not record the clip.</p>}
      {clip && (
        <section ref={card} className="st-clip-card" aria-label="Your clip" onKeyDown={(ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); close() } }}>
          <video src={clip.url} muted loop playsInline autoPlay={!calm} controls={calm} aria-label="The clip, playing without sound" />
          <p>{facts(clip.secs, clip.file.size, clip.sound)}</p>
          <div>
            <a ref={save} className="main" href={clip.url} download={clip.file.name} onClick={() => { saved.current = true }}>Save</a>
            {send && <button onClick={() => void share()}>Share</button>}
            <button onClick={close}>Close</button>
          </div>
        </section>
      )}
    </>
  )
}
