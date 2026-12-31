import { useEffect, useId, useState } from 'react'
import { useStill } from '../stage/settings'
import type { Play } from '../stage/play'
import { LOOKS } from '../stage/shapes'

/** A slider or a few buttons under a project's bars, and in words what they show just now. `v` is null until somebody touches it. */
export default function Control({ id, play, v, set }: { id: string; play: Play; v: number | null; set: (v: number) => void }) {
  const name = useId(), at = v ?? play.start, reduced = useStill(), [running, setRunning] = useState(false)
  const [from, to, step] = play.range ?? [0, 0, 1]
  useEffect(() => {
    if (!running) return
    // from one end to the other in about eight seconds, and not faster than the bars can follow
    const every = Math.max(60, 8000 / ((to - from) / step)), jump = Math.max(step, Math.ceil((to - from) / (8000 / every) / step) * step)
    let now = from
    set(now)
    const t = window.setInterval(() => { now = Math.min(to, now + jump); set(now); if (now >= to) setRunning(false) }, every)
    return () => window.clearInterval(t)
  }, [running, from, to, step, set])
  return (
    <div className="grid gap-x-12 gap-y-4 md:grid-cols-2 md:items-center lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-x-8">
      {play.range ? (
        <div>
          <label className="flex items-baseline justify-between gap-4 text-[16px]"><span id={name} className="text-dim">{play.ask}</span><output className="tnum font-semibold">{play.at(at)}</output></label>
          <div className="mt-1 flex items-center gap-3">
            {play.runs && !reduced && (
              <button type="button" onClick={() => setRunning(!running)} aria-label={running ? 'Stop' : `Play: ${play.ask}`} className="-ml-1 grid h-10 w-10 shrink-0 place-items-center rounded-md hover:text-accent">
                <svg width="15" height="15" viewBox="0 0 12 12" fill="currentColor" aria-hidden>{running ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M2.5 1v10L11 6z" />}</svg>
              </button>
            )}
            <input type="range" min={from} max={to} step={step} value={at} aria-labelledby={name} aria-valuetext={play.at(at)} onChange={(e) => { setRunning(false); set(Number(e.target.value)) }} className="slider" />
          </div>
        </div>
      ) : (
        <div role="group" aria-label={play.ask} className="flex flex-wrap gap-2">
          {play.picks!.map((pick, i) => (
            <button key={pick} type="button" aria-pressed={i === at} onClick={() => set(i)} className={`rounded-md border px-3.5 py-2 text-[16px] ${i === at ? 'border-solid bg-solid font-semibold text-solid-ink' : 'border-line-strong hover:border-accent'}`}>{pick}</button>
          ))}
        </div>
      )}
      <p className="min-h-[3.9em] max-w-[64ch] text-[17px] leading-snug text-dim md:min-h-0">{v === null ? LOOKS[id].says : play.says(at)}</p>
    </div>
  )
}
