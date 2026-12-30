import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import type { ChessTable } from './city/table'
import { match } from './match'
import * as sound from './sound'
import { NAME } from './xiangqi'
import './chess.css'

const HOW: [string, string, string][] = [
  ['帥 將', 'General', 'One step, never out of the palace'], ['仕 士', 'Advisor', 'One step slantwise in the palace'], ['相 象', 'Elephant', 'Two steps slantwise, never over the river'],
  ['傌 馬', 'Horse', 'One straight, one slantwise. A piece beside it blocks it'], ['俥 車', 'Chariot', 'Straight, as far as you like'], ['炮 砲', 'Cannon', 'Moves like the chariot. To take, it jumps over one piece'], ['兵 卒', 'Soldier', 'One step forward, and sideways once over the river'],
]

/** The chess table: the game two people play there, until the visitor sits down and has Red himself. */
export function Chess({ table, camera, onTap, onDone, children }: { table: ChessTable | undefined; camera: () => THREE.Camera; onTap: () => void; onDone: () => void; children?: ReactNode }) {
  const [, again] = useState(0), [mine, setMine] = useState(match.yours), [rules, setRules] = useState(false), first = useRef<HTMLButtonElement>(null)
  // the game goes on by itself: look at it a few times a second
  useEffect(() => { let was = ''; const id = setInterval(() => { const now = `${match.n} ${match.yours} ${match.game.over}`; if (now !== was) { was = now; again((n) => n + 1) } }, 150); return () => clearInterval(id) }, [])
  useEffect(() => () => { if (match.yours) table?.sit(false) }, [table])
  const over = match.game.over
  useEffect(() => { if (mine && over) (over === 'red' ? sound.applause : sound.groan)() }, [mine, over])
  // fingers and the mouse on the board itself; the arrow keys and Enter for those who have neither
  useEffect(() => {
    if (!mine || !table) return
    const ray = new THREE.Raycaster(), at = new THREE.Vector2(); let from = [0, 0]
    const down = (ev: PointerEvent) => { from = [ev.clientX, ev.clientY] }
    const up = (ev: PointerEvent) => {
      if (!(ev.target instanceof HTMLCanvasElement) || Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) > 14) return
      at.set((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2); ray.setFromCamera(at, camera()); if (!table.touch(table.over(ray.ray))) onTap()
    }
    const key = (ev: KeyboardEvent) => {
      const step = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[ev.key]
      if (step) { const q = table.mark < 0 ? 76 : table.mark, f = q % 9; ev.preventDefault(); ev.stopPropagation(); if (!((step === -1 && f === 0) || (step === 1 && f === 8) || q + step < 0 || q + step > 89)) table.mark = table.mark < 0 ? q : q + step; again((n) => n + 1) }
      else if ((ev.key === 'Enter' || ev.key === ' ') && table.mark >= 0 && !(document.activeElement instanceof HTMLButtonElement)) { ev.preventDefault(); ev.stopPropagation(); table.touch(table.mark); again((n) => n + 1) }
    }
    addEventListener('pointerdown', down, true); addEventListener('pointerup', up, true); addEventListener('keydown', key, true)
    return () => { removeEventListener('pointerdown', down, true); removeEventListener('pointerup', up, true); removeEventListener('keydown', key, true) }
  }, [mine, table, camera, onTap])
  const seat = (on: boolean) => { onTap(); if (table) table.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; table?.sit(on); setMine(on); first.current?.focus({ preventScroll: true }) }
  const g = match.game, last = g.moves.at(-1), on = table && table.mark >= 0 ? g.board[table.mark] : 0
  const say = over ? (over === 'draw' ? 'A draw' : mine ? (over === 'red' ? 'You win' : 'You lose') : over === 'red' ? 'Red wins' : 'Black wins') : g.check ? (g.red ? (mine ? 'You are in check' : 'Red is in check') : 'Black is in check') : mine ? (g.red ? 'Your move' : 'She is thinking') : g.red ? 'Red to move' : 'Black to move'
  return (
    <section className={`st-shop st-chess${mine ? ' play' : ''}`} aria-label="Chinese chess">
      <h2><span lang="zh-Hant-HK">象棋</span> Chinese chess</h2>
      <p className="say" role="status">{say}{last && <> · <span lang="zh-Hant-HK">{last.text}</span>{last.took ? `, takes a ${NAME[Math.abs(last.took)]}` : ''}</>}</p>
      {!mine && <p className="fig">Two old rivals, one table by the water. Corner the other side’s general to win. {rules ? '' : 'You can take over the red side.'}</p>}
      {mine && !over && <p className="fig">Tap a red piece, then where it goes. Green is free, red takes.{on ? ` Here: ${NAME[Math.abs(on)]}.` : ''}</p>}
      {rules && <ul className="how">{HOW.map(([zh, en, how]) => <li key={en}><b lang="zh-Hant-HK">{zh}</b><span><i>{en}</i>{how}</span></li>)}</ul>}
      <p className="go">
        {!mine && <button ref={first} onClick={() => seat(true)}>Sit down and play</button>}
        {mine && over && <button ref={first} onClick={() => { onTap(); match.fresh() }}>Play again</button>}
        {mine && !over && <button ref={first} disabled={g.moves.length < 2 || !g.red} onClick={() => { onTap(); match.back(); if (table) table.held = -1 }}>Take back</button>}
        {mine && <button aria-pressed={match.hard} onClick={() => { onTap(); match.hard = !match.hard; again((n) => n + 1) }}>{match.hard ? 'Strong opponent' : 'Easy opponent'}</button>}
        <button aria-expanded={rules} onClick={() => { onTap(); setRules(!rules) }}>{rules ? 'Hide the rules' : 'How it is played'}</button>
        {mine ? <button onClick={() => seat(false)}>Get up</button> : <button onClick={onDone}>Step back</button>}
      </p>
      {children}
    </section>
  )
}
