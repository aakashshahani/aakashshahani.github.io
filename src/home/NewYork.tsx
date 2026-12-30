import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { hourLabel, nycClock } from '../world/places'
import { selection } from '../world/select'
import { glass } from './ui'

/**
 * The UrbanFlow stop. The camera dives (nyc-in), then holds low over the city (nyc). The card stays pinned and only fades in once the camera
 * has arrived, so it never sits over the city while the city is still flying in.
 */
export default function NewYork() {
  const card = useRef<HTMLDivElement>(null)
  const hold = useRef<HTMLDivElement>(null)
  const [hour, setHour] = useState(nycClock.hour)
  const [playing, setPlaying] = useState(nycClock.playing)
  const [day, setDay] = useState(nycClock.day)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      setHour(nycClock.hour)
      // card opacity from how far the first hold anchor is past the middle of the screen
      const el = hold.current, c = card.current
      if (el && c) {
        const r = el.getBoundingClientRect()
        const t = Math.min(1, Math.max(0, (innerHeight / 2 - r.top) / (innerHeight * 0.35)))
        c.style.opacity = String(t * t * (3 - 2 * t))
        c.style.pointerEvents = t > 0.5 ? 'auto' : 'none'
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  const h = Math.floor(hour)
  return (
    <section id="new-york" className="relative">
      <div data-station="nyc-in" className="h-[60svh]" />
      <div ref={hold} data-station="nyc" className="h-[95svh]" />
      <div data-station="nyc" className="h-[40svh]" />
      <div className="pointer-events-none absolute inset-0 px-4 sm:px-8">
        <div ref={card} className={`${glass} sticky top-[12svh] mt-[60svh] max-w-[440px] p-6 sm:p-7`} style={{ opacity: 0 }}>
          <h2 className="font-display text-[clamp(30px,3.8vw,46px)] font-extrabold leading-none tracking-[-0.03em]">New York, one day</h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-white/80">
            Every taxi zone, standing where it really is. Each tower is the average number of pickups in that zone at this hour, from
            the 2.87 million January 2024 trips my UrbanFlow pipeline cleaned. Point at a tower to see the zone.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="tnum w-[92px] shrink-0 whitespace-nowrap font-display text-[26px] font-bold text-[#ffb35c]">{hourLabel(h)}</p>
            <button
              type="button"
              onClick={() => { nycClock.playing = !nycClock.playing; setPlaying(nycClock.playing) }}
              className="rounded-full border border-white/15 px-3 py-1.5 text-[13px] text-white/80 hover:bg-white/10"
            >
              {playing ? 'Pause' : 'Play'}
            </button>
            <div className="ml-auto flex rounded-full border border-white/15 p-0.5 text-[13px]" role="group" aria-label="Day of the week">
              {(['wd', 'we'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={day === d}
                  onClick={() => { nycClock.day = d; setDay(d) }}
                  className={`rounded-full px-3 py-1 ${day === d ? 'bg-white text-[#05070b]' : 'text-white/70 hover:text-white'}`}
                >
                  {d === 'wd' ? 'Weekday' : 'Weekend'}
                </button>
              ))}
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={23.75}
            step={0.25}
            value={hour}
            aria-label="Hour of the day"
            onChange={(e) => { nycClock.hour = Number(e.target.value); nycClock.playing = false; setPlaying(false) }}
            className="mt-3 w-full accent-[#ffb35c]"
          />
          <div className="mt-5 flex flex-wrap gap-2 text-[14px]">
            <button type="button" onClick={() => selection.open('urbanflow')} className="rounded-full bg-white/90 px-3.5 py-1.5 font-semibold text-[#05070b] hover:bg-white">
              Explore the full map
            </button>
            <Link to="/work/urbanflow" className="rounded-full border border-white/15 px-3.5 py-1.5 text-white/80 hover:bg-white/10">
              How the pipeline works
            </Link>
          </div>
        </div>
      </div>
      <NycTooltip />
    </section>
  )
}

/** Name and pickups of the zone under the pointer, following the pointer. */
function NycTooltip() {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const d = el.current, h = nycClock.hover
      if (d) {
        if (h) {
          d.style.opacity = '1'
          d.style.transform = `translate(${h.x + 16}px, ${h.y + 16}px)`
          d.firstElementChild!.textContent = h.name
          d.lastElementChild!.textContent = `${h.borough}: about ${Math.round(h.pickups)} pickups an hour, ${nycClock.day === 'wd' ? 'weekday' : 'weekend'} ${hourLabel(Math.floor(nycClock.hour))}`
        } else d.style.opacity = '0'
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div ref={el} aria-hidden className={`${glass} pointer-events-none fixed left-0 top-0 z-40 max-w-[280px] px-3 py-2`} style={{ opacity: 0 }}>
      <p className="font-display text-[14px] font-bold" />
      <p className="text-[12.5px] text-white/70" />
    </div>
  )
}
