import { useEffect, useState } from 'react'
import Tile from './Tile'
import { useInView } from './useInView'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { NycMap, hourLabel as label, useHourStats, useNycData, type Day } from './nyc'

export default function NycMapTile({ className = '' }: { className?: string }) {
  const { ref, inView, seen } = useInView<HTMLElement>()
  const reduced = usePrefersReducedMotion()
  const data = useNycData(seen)
  const [hour, setHour] = useState(18)
  const [day, setDay] = useState<Day>('wd')
  const [held, setHeld] = useState(false)

  // the day plays itself while on screen, unless someone is holding the slider
  useEffect(() => {
    if (!inView || reduced || held || !data) return
    const t = window.setInterval(() => setHour((h) => (h + 1) % 24), 1100)
    return () => window.clearInterval(t)
  }, [inView, reduced, held, data])

  const { busiest, city } = useHourStats(data, day, hour)

  return (
    <Tile
      rootRef={ref}
      id="urbanflow"
      name="UrbanFlow"
      what="Where New York hails a cab, hour by hour"
      status={data ? 'idle' : 'connecting'}
      statusText={data ? (held || reduced ? 'drag the hour' : 'playing the day') : 'loading'}
      metric={{ value: '2.6%', label: 'of the fact table read by a one-day query' }}
      demo="https://urbanflow-nyc.vercel.app"
      className={className}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-end justify-between gap-3 px-4 pt-3">
          <p className="font-display text-[34px] font-bold leading-none tracking-tight tnum">{label(hour)}</p>
          <div className="flex overflow-hidden rounded-md border border-screen-line text-[12px]">
            {(['wd', 'we'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDay(d)}
                aria-pressed={day === d}
                className={`px-2.5 py-1 ${day === d ? 'bg-screen-text text-screen' : 'text-screen-dim hover:text-screen-text'}`}
              >
                {d === 'wd' ? 'Weekday' : 'Weekend'}
              </button>
            ))}
          </div>
        </div>
        <NycMap data={data} day={day} hour={hour} reduced={reduced} className="min-h-0 w-full flex-1" />
        <div className="px-4 pb-2">
          <input
            type="range"
            min={0}
            max={23}
            value={hour}
            aria-label="Hour of day"
            onChange={(e) => setHour(Number(e.target.value))}
            onPointerDown={() => setHeld(true)}
            onFocus={() => setHeld(true)}
            className="w-full accent-[#ecb21a]"
          />
          <p className="tnum text-[12px] text-screen-dim">
            {Math.round(city).toLocaleString()} pickups an hour citywide; busiest:{' '}
            <span className="text-screen-text">{busiest?.zone_name ?? '…'}</span>
          </p>
        </div>
      </div>
    </Tile>
  )
}
