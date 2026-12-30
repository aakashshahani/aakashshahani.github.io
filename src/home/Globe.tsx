import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { projects, story } from '../data/content'
import { CITIES, localTime } from '../world/places'
import { labelEls } from '../world/select'
import { CITY, CREDIT, glass } from './ui'
import Clip from './Clip'

/** The stops on the planet after the written part: the projects in orbit, the three cities and the laptop. */
export function Orbit() {
  return (
    <section data-station="orbit" className="flex min-h-[105svh] items-start px-4 pt-[16svh] sm:px-8">
      <div className="max-w-[400px]">
        <h2 className="font-display text-[clamp(34px,4.4vw,60px)] font-extrabold leading-[0.95] tracking-[-0.04em]">Eleven projects in orbit</h2>
        <p className="mt-4 text-[17px] leading-relaxed text-white/80">Each shape is what that project puts out. Tap one to run it here.</p>
      </div>
    </section>
  )
}

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

export function Journey() {
  const now = useNow()
  return (
    <div id="journey">
      {story.stops.map((stop, i) => (
        <section key={stop.place} data-station={CITIES[i].id} className="flex min-h-[90svh] items-start px-4 pt-[14svh] sm:px-8 md:items-center md:pt-0">
          <div className={`${glass} w-full max-w-[460px] overflow-hidden`}>
            {i === 0 && <Clip src="/world/hongkong.mp4" poster="/world/hongkong.webp" label="The 3D city" className="aspect-video" />}
            <div className="p-6 sm:p-7">
              <h2 className="font-display text-[clamp(32px,4vw,48px)] font-extrabold leading-none tracking-[-0.03em]">{stop.place}</h2>
              <p className="mt-4 text-[17px] leading-relaxed text-white/85">{stop.note}</p>
              <p className="tnum mt-3 text-[14.5px] text-white/65">It is {localTime(CITIES[i].zone, now)} there now.</p>
              {i === 0 && (
                <>
                  <p className="mt-4 text-[17px] leading-relaxed text-white/85">I rebuilt the harbour front as a 3D city that runs in the browser. You can walk it, drive it and fly over it.</p>
                  <Link to={CITY} className="mt-5 inline-block rounded-full bg-white px-6 py-3 text-[15.5px] font-semibold text-[#05070b] hover:bg-white/85">Go to Hong Kong</Link>
                  <p className="mt-4 text-[13px] text-white/65">{CREDIT}</p>
                </>
              )}
            </div>
          </div>
        </section>
      ))}
    </div>
  )
}

/** The laptop over Tampa. The 3D scene draws it; this is its caption. */
export function Desk() {
  return (
    <section data-station="desk" className="flex min-h-[80svh] items-end px-4 pb-[3svh] sm:px-8 md:items-center md:pb-0">
      <div className={`${glass} max-w-[420px] p-6 sm:p-7`}>
        <h2 className="font-display text-[clamp(28px,3.4vw,40px)] font-extrabold leading-none tracking-[-0.03em]">Built on one laptop</h2>
        <p className="mt-4 text-[17px] leading-relaxed text-white/85">
          An ASUS ROG Zephyrus G14 with a 4 GB GTX 1650. splatforge trained on its GPU. The screen shows Bitcoin trades on Coinbase as they happen.
        </p>
      </div>
    </section>
  )
}

/** Names under the satellites. Plain HTML above the canvas; the 3D scene positions them each frame. */
export function SatelliteLabels() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[5] overflow-hidden">
      {projects.map((p) => (
        <div
          key={p.id}
          ref={(el) => {
            if (el) labelEls.set(p.id, el)
            else labelEls.delete(p.id)
          }}
          className="absolute left-0 top-0 whitespace-nowrap font-display text-[13px] font-semibold tracking-tight text-white/90"
          style={{ opacity: 0 }}
        >
          {p.name}
        </div>
      ))}
    </div>
  )
}
