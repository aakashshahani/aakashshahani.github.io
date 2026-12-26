import { useCallback, useEffect, useRef, useState } from 'react'
import { lean } from '../reins.ts'
import { projects } from '../../data/content'
import { picture } from '../data'
import { placing } from './words'
import { NAMES, type Card, type NightRace } from './race'
import { N, X, Z } from './track'
import './race.css'

/** What is written over the race, and the hands on the wheel: keys, a finger, or a gamepad. */

const KEYS: Record<string, 'gas' | 'brake' | 'left' | 'right' | 'hand' | 'nitro'> = { n: 'nitro', w: 'gas', arrowup: 'gas', s: 'brake', arrowdown: 'brake', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', ' ': 'hand' }
const BOX = [-1640, 780, 1140, 740], ROAD = (() => { let s = ''; for (let i = 0; i < N; i += 12) s += `${i ? 'L' : 'M'}${X[i].toFixed(0)} ${Z[i].toFixed(0)}`; return `${s}Z` })()
const touchy = () => matchMedia('(pointer: coarse)').matches

export default function Hud({ race, shut, open, onLeave, onProject }: { race: NightRace; /** something lies over it, which has the keys */ shut: boolean; /** a project is open: '' closes it */ open: boolean; onLeave: () => void; onProject: (id: string) => void }) {
  const [card, setCard] = useState<Card | null>(race.card), [hint, setHint] = useState(true), [thumbs, setThumbs] = useState(touchy), [word, setWord] = useState<{ text: string; kind: string; n: number } | null>(null)
  const el = useRef<HTMLDivElement>(null), down = useRef(new Set<string>()), finger = useRef({ id: -1, x: 0, steer: 0, hand: false, brake: false, nitro: false }), pad = useRef(0), mouse = useRef({ on: !touchy(), x: innerWidth / 2, far: 0, hand: false, brake: false, nitro: false })
  const [copied, setCopied] = useState('')
  const again = useCallback((laps?: number) => { race.ready(laps); setCard(null); setCopied('') }, [race])
  // on a phone its own sheet for sending things, elsewhere the address is copied
  const share = async (c: Card) => { const url = `${location.origin}${location.pathname}${c.link}`; try { if (touchy() && navigator.share) { await navigator.share({ title: 'Night race', text: `My time is ${c.time}. Beat it:`, url }); return } await navigator.clipboard.writeText(url); setCopied('Copied. Whoever opens it races your ghost.') } catch (why) { if ((why as Error).name !== 'AbortError') setCopied(url) } }

  useEffect(() => {
    const held = down.current, set = () => { const f = finger.current, m = mouse.current, on = (k: string) => held.has(k), auto = race.game.phase !== 'grid', brake = Math.max(on('brake') ? 1 : 0, f.brake || m.brake ? 1 : 0); const p = gamepad(), keyed = Number(on('left')) - Number(on('right')), by = m.on && !keyed ? -lean(m.x, innerWidth, 0.015, 0.3) : 0; el.current?.style.setProperty('--wheel', String(-(keyed || by)))
      race.keys = { gas: Math.max(on('gas') ? 1 : 0, p?.gas ?? 0, auto && !brake && !p?.brake ? 1 : 0), brake: Math.max(brake, p?.brake ?? 0), steer: Math.max(-1, Math.min(1, keyed + by + f.steer + (p?.steer ?? 0))), hand: on('hand') || f.hand || m.hand || !!p?.hand, nitro: on('nitro') || f.nitro || m.nitro || !!p?.nitro } }
    const gamepad = () => { const g = navigator.getGamepads?.().find((q) => q?.connected && q.mapping === 'standard'); if (!g) return null; const x = g.axes[0], b = (i: number) => g.buttons[i]?.value ?? 0, now = (b(3) > 0.5 ? 1 : 0) | (b(9) > 0.5 ? 2 : 0) | (b(2) > 0.5 ? 4 : 0), new_ = now & ~pad.current; pad.current = now; if (new_ & 1) race.view = 1 - race.view; if (new_ & 2 && race.card) again(); if (new_ & 4) race.rescue()
      return { gas: Math.max(b(7), 0), brake: b(6), steer: Math.abs(x) > 0.12 ? -Math.sign(x) * ((Math.abs(x) - 0.12) / 0.88) ** 1.3 : 0, hand: b(0) > 0.5 || b(5) > 0.5, nitro: b(1) > 0.5 } }
    const key = (ev: KeyboardEvent, on: boolean) => {
      if (open && ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (on) onProject(''); return }
      if (shut || open || ev.metaKey || ev.ctrlKey || ev.altKey) return
      const l = ev.key.toLowerCase(), k = KEYS[l], onButton = (ev.target as HTMLElement).closest?.('button,a,input,dialog,[role=dialog]')
      if (l === 'enter' && race.card && !onButton) { ev.preventDefault(); ev.stopPropagation(); again(); return }
      if (l === ' ' && onButton) return
      if (k) { ev.preventDefault(); ev.stopPropagation(); if (on) held.add(k); else held.delete(k); if (on) { setThumbs(false); if (k === 'left' || k === 'right') Object.assign(mouse.current, { on: false, far: 0 }) } return }
      if (on && !ev.repeat && (l === 'c' || l === 'r')) { ev.stopPropagation(); if (l === 'c') race.view = 1 - race.view; else race.rescue() }
    }
    const dn = (ev: KeyboardEvent) => key(ev, true), up = (ev: KeyboardEvent) => key(ev, false), clear = () => { held.clear(); Object.assign(mouse.current, { hand: false, brake: false, nitro: false }); Object.assign(finger.current, { id: -1, steer: 0, hand: false, brake: false, nitro: false }) }, touch = () => { mouse.current.on = false; setThumbs(true) }
    // the mouse steers by where it is; after the arrow keys it has to be moved on purpose to take over again
    const move = (ev: PointerEvent) => { if (ev.pointerType !== 'mouse') return; const m = mouse.current; m.far += Math.abs(ev.clientX - m.x); m.x = ev.clientX; if (m.far > 60) m.on = true }
    const click = (ev: PointerEvent) => { if (ev.pointerType !== 'mouse') return; const m = mouse.current, free = !shut && !open && !race.card && !(ev.target as HTMLElement).closest?.('button,a,input,dialog,[role=dialog]'); m.hand = free && !!(ev.buttons & 1); m.nitro = free && !!(ev.buttons & 2); m.brake = free && !!(ev.buttons & 4); if (m.brake) ev.preventDefault() }
    const lift = (ev: PointerEvent) => { if (ev.pointerType === 'mouse') { mouse.current.hand &&= !!(ev.buttons & 1); mouse.current.nitro &&= !!(ev.buttons & 2); mouse.current.brake &&= !!(ev.buttons & 4) } }, menu = (ev: Event) => { if (!shut && !open && !race.card) ev.preventDefault() }
    // with both buttons in play the second one is only a move for the browser
    const both = (ev: PointerEvent) => { move(ev); if (ev.pointerType === 'mouse' && ev.button >= 0) click(ev) }
    window.addEventListener('pointermove', both); window.addEventListener('pointerdown', click); window.addEventListener('pointerup', lift); window.addEventListener('contextmenu', menu)
    window.addEventListener('keydown', dn, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', clear); window.addEventListener('touchstart', touch, { passive: true })
    let raf = 0
    // written straight into the page, sixty times a second
    const q = (s: string) => el.current?.querySelector<HTMLElement>(s), put = (s: string, v: string) => { const e = q(s); if (e && e.textContent !== v) e.textContent = v }
    const draw = () => {
      raf = requestAnimationFrame(draw); set(); const d = race.dial, e = el.current; if (!e) return
      put('.nr-speed b', String(d.speed)); put('.nr-gear', String(d.gear)); put('.nr-place b', String(d.place)); put('.nr-lap', d.laps > 1 ? `Lap ${d.lap} of ${d.laps}` : 'One lap'); put('.nr-time', d.time); e.style.setProperty('--revs', d.revs.toFixed(3))
      e.style.setProperty('--bottle', d.bottle.toFixed(3)); e.classList.toggle('full', d.bottle > 0.1); e.classList.toggle('open', d.open); put('.nr-next', d.next)
      const live = d.pot > 0 || d.slide > 0; e.classList.toggle('sliding', live); put('.nr-drift b', d.slide ? `${Math.round(d.slide)} m` : ''); put('.nr-drift i', d.slide ? `${d.angle}°` : ''); put('.nr-drift span', d.pot ? `${d.pot}${d.chain > 1 ? ` × ${d.chain}` : ''}` : ''); put('.nr-score', d.score ? `${d.score} points` : '')
      put('.nr-ghost', d.ghost === null || Math.abs(d.ghost) < 1 ? '' : `${d.sent ? 'The sent run' : 'Your best run'}: ${Math.abs(Math.round(d.ghost))} m ${d.ghost > 0 ? 'ahead' : 'behind'}`)
      const shown: { x: number; y: number }[] = [], W = e.clientWidth, H = e.clientHeight, names = e.querySelectorAll<HTMLElement>('.nr-tag')
      // the nearest first: a name that would lie over another waits
      const near = d.tags.map((_, i) => i).sort((a, b) => d.tags[b].k - d.tags[a].k); near.forEach((i) => { const n = names[i], o = d.tags[i]; if (!n) return; const free = o.k > 0 && !shown.some((s) => Math.abs(s.x - o.x) * W < 104 && Math.abs(s.y - o.y) * H < 30); if (free) shown.push(o); n.style.opacity = free ? o.k.toFixed(2) : '0'; if (free) n.style.transform = `translate(${(o.x * W).toFixed(1)}px, ${(o.y * H).toFixed(1)}px) translate(-50%, -100%)` })
      const dots = e.querySelectorAll<SVGCircleElement>('.nr-map circle'); dots.forEach((c, i) => { const o = i ? d.others[i - 1] : d; c.setAttribute('cx', o.x.toFixed(0)); c.setAttribute('cy', o.z.toFixed(0)) })
      e.dataset.lights = d.go ? 'go' : String(d.lights)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); race.keys = { gas: 0, brake: 0, steer: 0, hand: false, nitro: false }; window.removeEventListener('keydown', dn, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', clear); window.removeEventListener('touchstart', touch); window.removeEventListener('pointermove', both); window.removeEventListener('pointerdown', click); window.removeEventListener('pointerup', lift); window.removeEventListener('contextmenu', menu) }
  }, [race, thumbs, again, shut, open, onProject])

  useEffect(() => {
    let n = 0, t = 0
    race.onWord = (text, kind) => { setWord({ text, kind, n: ++n }); clearTimeout(t); t = window.setTimeout(() => setWord(null), 1500) }
    race.onCard = () => setCard(race.card); const h = window.setTimeout(() => setHint(false), 9000)
    return () => { race.onWord = race.onCard = null; clearTimeout(t); clearTimeout(h) }
  }, [race])

  const steer = { onPointerDown: (ev: React.PointerEvent) => { ev.currentTarget.setPointerCapture(ev.pointerId); Object.assign(finger.current, { id: ev.pointerId, x: ev.clientX, steer: 0 }) }, onPointerMove: (ev: React.PointerEvent) => { const f = finger.current; if (f.id !== ev.pointerId) return; const d = (f.x - ev.clientX) / 46; f.steer = Math.max(-1, Math.min(1, d)); if (Math.abs(d) > 1.3) f.x = ev.clientX + Math.sign(d) * 1.3 * 46; (ev.currentTarget as HTMLElement).style.setProperty('--turn', String(-f.steer)) },
    onPointerUp: (ev: React.PointerEvent) => { Object.assign(finger.current, { id: -1, steer: 0 }); (ev.currentTarget as HTMLElement).style.setProperty('--turn', '0') }, onPointerCancel: () => { finger.current.steer = 0 } }
  const hold = (what: 'hand' | 'brake' | 'nitro') => ({ onPointerDown: (ev: React.PointerEvent) => { ev.currentTarget.setPointerCapture(ev.pointerId); finger.current[what] = true }, onPointerUp: () => { finger.current[what] = false }, onPointerCancel: () => { finger.current[what] = false }, onContextMenu: (ev: React.MouseEvent) => ev.preventDefault() })
  const p = card && projects.find((q) => q.id === card.project)
  return (
    <div ref={el} className={`nr${card ? ' over' : ''}${thumbs ? ' touch' : ''}`} data-lights="0">
      {!thumbs && !card && <div className="nr-wheel" aria-hidden="true"><i /></div>}
      {thumbs && !card && <div className="nr-steer" {...steer} aria-hidden="true"><i /></div>}
      <div className="nr-tags" aria-hidden="true">{NAMES.slice(1).map((n, i) => <span key={n} className={`nr-tag t${i + 1}`}>{n}</span>)}</div>
      <div className="nr-top" aria-hidden="true"><div className="nr-place"><b>5</b><small>of {race.dial.of}</small></div><div><div className="nr-lap" /><div className="nr-time" /><div className="nr-next" /></div></div>
      <svg className="nr-map" viewBox={BOX.join(' ')} aria-hidden="true"><path d={ROAD} />{[0, 1, 2, 3, 4].map((i) => <circle key={i} r={i ? 15 : 22} className={i ? `c${i}` : 'me'} />)}</svg>
      {!card && <button type="button" className="nr-out" onClick={onLeave}>Leave{!thumbs && <kbd>Esc</kbd>}</button>}
      <div className="nr-lights" aria-hidden="true"><i /><i /><i /></div>
      <div className="nr-drift" aria-hidden="true"><b /><i /><span /></div>
      <div className="nr-word" role="status">{word && <span key={word.n} className={word.kind}>{word.text}</span>}</div>
      <div className="nr-dial" aria-hidden="true"><div className="nr-speed"><b>0</b><small>km/h</small></div><div className="nr-revs"><i /></div><div className="nr-bottle"><i /><small>Nitro{!thumbs && <kbd>N</kbd>}</small></div><div className="nr-gear">1</div><div className="nr-score" /><div className="nr-ghost" /></div>
      {hint && !card && <div className="nr-hint">{thumbs ? <><span>Slide a thumb on the left to steer.</span><span>The gas is on by itself.</span><span>Hold <b>Drift</b> into a bend.</span><span>Drifts fill <b>Nitro</b>.</span></> : <><span>Steer with the mouse or <kbd>←</kbd><kbd>→</kbd></span><span>Hold the button or <kbd>Space</kbd> to drift</span><span>Drifts fill the nitro: right button or <kbd>N</kbd></span><span>Gas is automatic</span></>}</div>}
      {thumbs && !card && <div className="nr-pads"><button type="button" className="nitro" {...hold('nitro')}>Nitro</button><button type="button" {...hold('brake')}>Brake</button><button type="button" className="drift" {...hold('hand')}>Drift</button></div>}
      {card && p && !open && (
        <section className="nr-card" aria-label="Your run">
          <h2>{placing(card.place)}</h2>
          <p className="nr-big">{card.time}{card.best ? <em>{card.gap === null ? 'Kept as your best run' : `Your best yet, ${Math.abs(card.gap).toFixed(2)} s faster`}</em> : card.gap !== null && <em>{card.gap.toFixed(2)} s behind your best run</em>}</p>
          <p className="nr-far">{card.far}{card.sent && <><br />{card.sent}</>}</p>
          <dl>{card.laps > 1 ? <div><dt>Best lap</dt><dd>{card.lap}</dd></div> : <div><dt>Close passes</dt><dd>{card.nears}</dd></div>}<div><dt>Best drift</dt><dd>{card.drift} m{card.drift ? `, ${card.steep}°` : ''}</dd></div><div><dt>Points</dt><dd>{card.score}</dd></div></dl>
          {card.again && <p className="nr-again">{card.again}</p>}
          <div className="nr-go"><button type="button" className="main" autoFocus={false} onClick={() => again()}>Again <kbd>Enter</kbd></button><button type="button" onClick={() => again(card.laps > 1 ? 1 : 2)}>{card.laps > 1 ? 'One lap' : 'Two laps'}</button><button type="button" title="Send this run to a friend, who then races your ghost" onClick={() => void share(card)}>Share</button><button type="button" onClick={onLeave}>Leave</button></div>
          {copied && <p className="nr-send" role="status">{copied}</p>}
          <button type="button" className="nr-project" onClick={() => onProject(p.id)}><img src={picture(p)} alt="" /><small>You drove past this one</small><b>{p.name}</b><span>{p.tagline}</span>{p.metrics[0] && <span className="nr-num"><b>{p.metrics[0].value}</b> {p.metrics[0].label}</span>}</button>
        </section>
      )}
    </div>
  )
}
