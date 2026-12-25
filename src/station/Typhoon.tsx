import { useEffect, useRef, useState } from 'react'
import { SIGNALS, type Shape } from './city/gale'
import './typhoon.css'

const SAYS = ['', 'The wind comes from the land', 'The eye passes over, as the eye of Wanda did in 1962', '', 'The wind drops', 'It has passed']
/** the signals' shapes as the Observatory draws them, 24 by 24 */
const DRAWN: Record<Shape, string> = {
  T: 'M1 3h22v7h-7.500v12h-7V10H1z', upsideT: 'M8.500 2h7v12H23v7H1v-7h7.500z', up2: 'M12 1l10 11H2zM12 12l10 11H2z', down: 'M1 3h22L12 22z', glass: 'M2 1h20L12 12zM12 12l10 11H2z', cross: 'M8.500 1h7v7.500H23v7h-7.500V23h-7v-7.500H1v-7h7.500z',
}
interface Now { stage: number; reached: number; signal: string }
const FRESH: Now = { stage: 0, reached: 0, signal: '' }
/** The typhoon while it lasts. `now` reads how far on it is, which signal is up and what part of the waterfront the water has reached. */
export function Typhoon({ now, onAgain, onDone }: { now: () => Now; onAgain: () => void; onDone: () => void }) {
  const [so, setSo] = useState(FRESH), ask = useRef(now)
  useEffect(() => { ask.current = now })
  useEffect(() => { const t = setInterval(() => setSo(ask.current()), 250); return () => clearInterval(t) }, [])
  const q = SIGNALS[so.signal]
  return (
    <section className="st-shop st-storm" aria-label="A typhoon over the harbour">
      <h2 aria-live="polite">{q ? <><svg viewBox="0 0 24 24" aria-hidden="true"><path d={DRAWN[q.shape]} /></svg><span>{q.name} No.{'\u00a0'}{q.no}</span></> : so.stage === 5 ? 'All signals are down' : 'A typhoon is coming'}</h2>
      <p className="zh" lang="zh-HK">{q?.zh ?? '\u00a0'}</p>
      <p className="fig">{so.stage === 3 ? <>The wind turns, and the sea comes in: <b>{Math.round(so.reached * 100)}%</b> of this waterfront reached</> : SAYS[so.stage] || '\u00a0'}</p>
      <p className="note">highwater's equations work out the water, live: the drag of a wind of 118 km/h, the least for signal No. 10, and a sea that rises to the level measured at Quarry Bay in Typhoon Mangkhut in 2018. I chose the height of the waves and the depth of the harbour. The weather and the lights are staged, and most of a day passes in a minute.</p>
      <p className="brief">highwater's equations work out the water, live. The rest is staged.</p>
      {so.stage === 5 && <button className="act" onClick={() => { setSo(FRESH); onAgain() }}>Once more</button>}
      <p className="go"><button onClick={onDone}>Back to the street</button></p>
    </section>
  )
}
