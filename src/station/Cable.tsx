import { useEffect, useState } from 'react'
import type { Cabin } from './cabin'
import './cable.css'

/** What the visitor can do while the cable car goes up. */
export default function Cable({ cabin, onSkip }: { cabin: Cabin; onSkip: () => void }) {
  const [down, setDown] = useState(false), [out, setOut] = useState(false), [fresh, setFresh] = useState(true)
  useEffect(() => {
    const hint = setTimeout(() => setFresh(false), 7000)
    const look = setInterval(() => { setDown(cabin.looksDown); setOut(cabin.outside) }, 250) // a drag changes it as well
    return () => { clearTimeout(hint); clearInterval(look) }
  }, [cabin])
  return <div className="st-cabin">
    <p className="st-cabin-hint" data-on={fresh || undefined} role="status">{fresh ? 'Drag to look round. The floor is glass.' : ''}</p>
    <div className="st-cabin-acts">
      <button aria-pressed={down} onClick={() => { cabin.down(); setDown(cabin.looksDown); setOut(false) }}>{down ? 'Look up' : 'Look down'}</button>
      <button aria-pressed={out} onClick={() => { cabin.out(); setOut(cabin.outside); setDown(false) }}>{out ? 'Back inside' : 'From outside'}</button>
      <button className="go" onClick={onSkip}>Skip to the top</button>
    </div>
    <small>Terrain: Lands Department, HKSAR Government. Map data: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></small>
  </div>
}
