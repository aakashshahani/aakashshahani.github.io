import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { onward, PLACES, type Sight } from './places'
import './places.css'

/** these have buttons of their own on the screen */
const BUTTONS = ['taxi', 'heli', 'back']

/** The line along the bottom: every place is a stop, and the train stands where he is. Over the stop he is at,
 * a list of what there is to do there. On a phone the same thing opens from one button. */
export default function Places({ now, been, sights, done, moving, quiet, onGo }: { now: string; been: ReadonlySet<string>; sights: Sight[]; done: ReadonlySet<string>; moving: boolean; quiet: boolean; onGo: (id: string) => void }) {
  const [open, setOpen] = useState(false), [here, setHere] = useState(false), [hint, setHint] = useState(false), shown = useRef(new Set<string>()), box = useRef<HTMLElement>(null)
  const at = Math.max(0, PLACES.findIndex((p) => p.id === now)), next = onward(now, been), left = sights.filter((s) => !done.has(s.id)).length
  // the first time somewhere, a few things to do show themselves in a row for a while, clear of the view
  const some = sights.length > 1
  useEffect(() => {
    setHere(false); setHint(false)
    if (moving || !now || !some || now === 'harbour' || innerWidth < 820 || innerHeight < 520 || shown.current.has(now)) return
    const a = setTimeout(() => { shown.current.add(now); setHint(true) }, 900), b = setTimeout(() => setHint(false), 9500)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [now, moving, some])
  useEffect(() => { if (quiet) { setHere(false); setHint(false) } }, [quiet])
  // on a narrow window the list stands above the card and the buttons instead of over them; the card changes as he walks
  useLayoutEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('.here, .hint')
    if (!el) return
    const clear = () => {
      if (getComputedStyle(el).position === 'fixed') { el.style.translate = ''; return } // a phone has it at the top
      const q = el.getBoundingClientRect(), up = -(parseFloat(el.style.translate.split(' ')[1]) || 0), foot = q.bottom + up
      const tops = [...document.querySelectorAll('.st-shop:not(.st-peek), .st-acts, .st-credit, .st-tale')].map((o) => o.getBoundingClientRect()).filter((o) => o.width && o.left < q.right && o.right > q.left && o.top < foot && o.bottom > foot - q.height).map((o) => o.top)
      const to = tops.length ? Math.min(foot - Math.min(...tops) + 10, foot - q.height - 10) : 0
      if (Math.abs(to - up) > 1) el.style.translate = `0 ${-Math.max(0, to)}px`
    }
    clear()
    const t = setInterval(clear, 300)
    return () => clearInterval(t)
  }, [here, hint])
  useEffect(() => {
    if (!open && !here) return
    const out = (ev: PointerEvent) => { if (!box.current?.contains(ev.target as Node)) { setOpen(false); setHere(false) } }
    addEventListener('pointerdown', out)
    return () => removeEventListener('pointerdown', out)
  }, [open, here])
  const row = sights.filter((s) => !done.has(s.id) && !BUTTONS.includes(s.id)).slice(0, 3)
  const go = (id: string) => { setOpen(false); setHint(false); if (id === now && !moving) { setHere(!here); return } setHere(false); onGo(id) }
  return (
    <nav ref={box} className="st-line" aria-label="Places" style={{ '--n': PLACES.length } as React.CSSProperties} data-open={open || undefined} onKeyDown={(ev) => { if (ev.key === 'Escape' && (open || here)) { ev.stopPropagation(); setOpen(false); setHere(false) } }}>
      <button className="all" aria-expanded={open} onClick={() => { setHere(false); setHint(false); setOpen(!open) }}>{PLACES[at].name}<small>{moving ? 'On the way' : left ? `${left} to see here` : 'Places'}</small></button>
      {hint && !here && !open && some && !moving && row.length > 0 && (
        <section className="hint" aria-label={`To see at ${PLACES[at].name}`}>
          {row.map((s) => <button key={s.id} onClick={(ev) => { ev.currentTarget.blur(); setHint(false); s.go() }}>{s.name}</button>)}
          {sights.length > row.length && <button className="rest" onClick={() => { setHint(false); setHere(true) }}>All {sights.length}</button>}
        </section>
      )}
      {here && some && !moving && (
        <section className={sights.length > 5 ? 'here two' : 'here'} style={{ '--i': at } as React.CSSProperties} aria-label={`To see at ${PLACES[at].name}`}>
          <h2>Here</h2>
          <ul>{sights.map((s) => <li key={s.id}><button className={done.has(s.id) ? 'done' : undefined} onClick={(ev) => { ev.currentTarget.blur(); setHere(false); s.go() }}>{s.name}{done.has(s.id) && <span className="sr-only">, seen</span>}</button></li>)}</ul>
        </section>
      )}
      <ol style={{ '--at': at } as React.CSSProperties}>
        <li className="train" aria-hidden />
        {PLACES.map((p) => (
          <li key={p.id} className={been.has(p.id) ? 'been' : undefined} data-next={(p.id === next?.id && !moving) || undefined}>
            <button aria-current={p.id === now ? 'location' : undefined} aria-expanded={p.id === now && some ? here : undefined} onClick={() => go(p.id)}>
              <img src={`/station/cards/${p.pic}.webp`} alt="" width={360} height={224} loading="lazy" />
              <i />
              <b>{p.name}</b>
              <small>{p.id === now && !moving && sights.length ? (left ? `${left} to see here` : 'All seen here') : p.what}</small>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
