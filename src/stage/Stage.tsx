import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { profile } from '../data/content'
import { useInView, usePageVisible } from '../live/useInView'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { Heatmap, useOrderBook } from '../live/orderbook'
import { NycMap, hourLabel, useHourStats, useNycData } from '../live/nyc'
import { ProteinViewer, useProteins } from '../live/protein'
import ResumeButton from '../components/ResumeButton'

const DWELL_MS = 13_000

/** Phones put the text on top, so scenes draw into the lower part of the screen. */
function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return narrow
}
const BG = '#05070a'

interface SceneProps {
  shown: boolean // the scene on screen right now
  live: boolean // the stage is on screen and the tab is visible
}

/**
 * The first screen: whatever project is selected runs full-bleed behind the
 * name. Scenes stay mounted once visited so the order book keeps its history.
 */
export default function Stage() {
  const { ref, inView } = useInView<HTMLElement>('0px')
  const visible = usePageVisible()
  const reduced = usePrefersReducedMotion()
  const live = inView && visible
  const [idx, setIdx] = useState(0)
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]))
  const [held, setHeld] = useState(false) // pointer or focus is on the channel bar
  const [chosen, setChosen] = useState(false) // someone picked a channel: stop advancing for good
  const [tick, setTick] = useState(0) // restarts the progress bar

  const go = (i: number, picked = false) => {
    if (picked) setChosen(true)
    setIdx(i)
    setVisited((v) => new Set(v).add(i))
    setTick((t) => t + 1)
  }

  // channels advance on their own until someone takes over
  useEffect(() => {
    if (!live || reduced || held || chosen) return
    const t = window.setTimeout(() => go((idx + 1) % SCENES.length), DWELL_MS)
    return () => window.clearTimeout(t)
  }, [live, reduced, held, chosen, idx, tick])

  const scene = SCENES[idx]
  return (
    <section ref={ref} id="top" className="relative isolate h-[100svh] min-h-[620px] overflow-hidden text-white" style={{ background: BG }}>
      {SCENES.map((s, i) =>
        visited.has(i) ? (
          <div
            key={s.id}
            className="absolute inset-0 transition-opacity duration-700"
            style={{ opacity: i === idx ? 1 : 0 }}
            aria-hidden={i !== idx}
          >
            <s.Scene shown={i === idx} live={live} />
          </div>
        ) : null,
      )}

      {/* scrims so the type reads over any scene */}
      <div
        className="pointer-events-none absolute inset-0 hidden md:block"
        style={{
          background: `linear-gradient(90deg, ${BG}f2 0%, ${BG}b3 34%, ${BG}00 66%), linear-gradient(0deg, ${BG} 0%, ${BG}00 30%)`,
        }}
        aria-hidden
      />
      {/* on a phone the text sits on top, so the scene shows underneath it */}
      <div
        className="pointer-events-none absolute inset-0 md:hidden"
        style={{ background: `linear-gradient(180deg, ${BG}f5 0%, ${BG}d9 46%, ${BG}00 70%), linear-gradient(0deg, ${BG} 0%, ${BG}00 22%)` }}
        aria-hidden
      />

      <div className="pointer-events-none relative mx-auto flex h-full max-w-[1400px] flex-col justify-start px-4 pt-20 sm:px-8 md:justify-end md:pb-[150px] md:pt-0">
        <div className="pointer-events-auto max-w-[760px]">
          <h1 className="font-display text-[clamp(46px,10.5vw,168px)] font-extrabold leading-[0.84] tracking-[-0.045em]">
            Aakash
            <br />
            Shahani
          </h1>
          <p className="mt-4 max-w-[30ch] text-[clamp(19px,2.3vw,32px)] font-semibold leading-tight tracking-[-0.01em] md:mt-6">
            Software and ML engineer in Tampa, Florida.
          </p>
          <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-white/70 md:mt-3 md:text-[16px]">
            I build trading systems, machine learning models and data pipelines. The background shows four of my
            projects; pick one at the bottom.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2 md:mt-6 md:gap-3">
            <a href="#work" className="rounded-full bg-white px-5 py-2.5 text-[15px] font-semibold text-[#05070a] hover:bg-white/90">
              See the work
            </a>
            <ResumeButton />
            <a
              href={`mailto:${profile.email}`}
              className="hidden rounded-full border border-white/25 px-5 py-2.5 text-[15px] font-semibold hover:border-white/60 sm:inline-block"
            >
              Email me
            </a>
          </div>
        </div>
      </div>

      {/* what you're looking at */}
      <aside
        key={scene.id}
        className="scene-in absolute right-4 top-20 hidden max-w-[340px] rounded-xl bg-black/45 p-4 backdrop-blur-md sm:right-8 md:block"
      >
        <p className="flex items-center gap-2 text-[13px] text-white/60">
          {scene.badge === 'Live from Coinbase' ? (
            <span className="live-dot" aria-hidden />
          ) : (
            <span className="inline-block h-2 w-2 rounded-full bg-white/50" aria-hidden />
          )}
          {scene.badge}
        </p>
        <p className="mt-1.5 text-[16px] font-semibold leading-snug">{scene.caption}</p>
        <p className="mt-2 text-[14px] text-white/70">
          <span className="tnum font-semibold text-white">{scene.metric.value}</span> {scene.metric.label}
        </p>
        <p className="mt-3 flex gap-4 text-[14px]">
          <Link to={`/work/${scene.id}`} className="underline underline-offset-4 hover:text-white/80">
            How it works
          </Link>
          <a href={scene.demo} target="_blank" rel="noreferrer" className="text-white/70 underline-offset-4 hover:text-white hover:underline">
            Full site ↗
          </a>
        </p>
      </aside>

      <p key={`m${scene.id}`} className="scene-in absolute inset-x-4 bottom-[74px] text-[13px] leading-snug text-white/75 md:hidden">
        <span className="font-semibold text-white">{scene.badge}.</span> {scene.short}
      </p>

      {/* channels */}
      <nav
        aria-label="Projects running on this stage"
        className="absolute inset-x-0 bottom-0 border-t border-white/10 bg-black/35 backdrop-blur-md"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        <ul className="mx-auto grid max-w-[1400px] grid-cols-4 px-1 sm:px-6">
          {SCENES.map((s, i) => {
            const on = i === idx
            return (
              <li key={s.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => go(i, true)}
                  aria-current={on}
                  className={`relative block w-full px-2 py-3.5 text-left transition-colors sm:px-3 sm:py-4 ${on ? 'text-white' : 'text-white/55 hover:text-white/85'}`}
                >
                  <span className="absolute inset-x-2 top-0 h-[2px] bg-white/15 sm:inset-x-3" aria-hidden>
                    {on && (
                      <span
                        key={tick}
                        className="block h-full bg-white"
                        style={{
                          animation: live && !reduced && !held && !chosen ? `stage-progress ${DWELL_MS}ms linear forwards` : undefined,
                          width: live && !reduced && !held && !chosen ? undefined : '100%',
                        }}
                      />
                    )}
                  </span>
                  <span className="block truncate font-display text-[14px] font-bold tracking-tight sm:text-[17px]">{s.name}</span>
                  <span className="hidden truncate text-[13px] text-white/55 sm:block">{s.short}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </section>
  )
}

/* ---- scenes -------------------------------------------------------------- */

function OrderBookScene({ shown, live }: SceneProps) {
  // the feed runs while the stage is up, even behind another scene, so coming back shows history
  const feed = useOrderBook(live)
  const narrow = useNarrow()
  return (
    <Heatmap
      feed={feed}
      active={live && shown}
      background={BG}
      axis
      bottomPad={narrow ? 104 : 76}
      topPad={narrow ? Math.round(window.innerHeight * 0.46) : 0}
      className="absolute inset-0 h-full w-full"
    />
  )
}

function NycScene({ shown, live }: SceneProps) {
  const reduced = usePrefersReducedMotion()
  const data = useNycData(true)
  const [hour, setHour] = useState(17)
  const { busiest, city } = useHourStats(data, 'wd', hour)
  useEffect(() => {
    if (!shown || !live || reduced || !data) return
    const t = window.setInterval(() => setHour((h) => (h + 1) % 24), 900)
    return () => window.clearInterval(t)
  }, [shown, live, reduced, data])
  return (
    <div className="absolute inset-0">
      <NycMap
        data={data}
        day="wd"
        hour={hour}
        reduced={reduced}
        size={600}
        stroke={BG}
        className="absolute bottom-[96px] left-1/2 h-[54%] -translate-x-1/2 md:bottom-auto md:left-auto md:right-[2%] md:top-1/2 md:h-[118%] md:translate-x-0 md:-translate-y-1/2"
      />
      <div className="tnum absolute bottom-[118px] right-4 text-right sm:right-8">
        <p className="font-display text-[clamp(56px,7vw,112px)] font-extrabold leading-none tracking-[-0.04em]">{hourLabel(hour)}</p>
        <p className="mt-1 hidden text-[14px] text-white/70 md:block">
          a typical weekday: {Math.round(city).toLocaleString()} pickups an hour
          {busiest ? `, busiest in ${busiest.zone_name}` : ''}
        </p>
      </div>
    </div>
  )
}

function ProteinScene({ shown, live }: SceneProps) {
  const reduced = usePrefersReducedMotion()
  const { proteins } = useProteins(true)
  const p = proteins[0]
  return (
    <>
      <ProteinViewer
        protein={p}
        spin={shown && live && !reduced}
        background={BG}
        className="absolute inset-x-0 bottom-[96px] top-[44%] md:inset-x-auto md:bottom-0 md:right-0 md:top-0 md:w-[68%]"
      />
      {p && (
        <p className="absolute bottom-[118px] right-4 hidden max-w-[300px] text-right text-[14px] text-white/70 sm:right-8 md:block">
          <span className="block font-semibold text-white">{p.name}</span>
          AlphaFold structure. Colour shows where the model predicts a small molecule binds; amber spheres show the
          real binding sites.
        </p>
      )}
    </>
  )
}

function SplatScene({ shown }: SceneProps) {
  const reduced = usePrefersReducedMotion()
  const video = useRef<HTMLVideoElement | null>(null)
  useEffect(() => {
    const v = video.current
    if (!v) return
    if (shown && !reduced) v.play().catch(() => {})
    else v.pause()
  }, [shown, reduced])
  return (
    <video
      ref={video}
      src="/demos/posters/splatforge-fly.mp4"
      poster="/demos/posters/splatforge-fly.jpg"
      muted
      loop
      playsInline
      preload="metadata"
      className="absolute inset-0 h-full w-full object-cover"
      aria-label="Flying through a 3D scene reconstructed from photos with Gaussian splatting"
    />
  )
}

const SCENES: {
  id: string
  name: string
  short: string
  caption: ReactNode
  metric: { value: string; label: string }
  demo: string
  badge: string
  Scene: (p: SceneProps) => ReactNode
}[] = [
  {
    id: 'tickforge',
    name: 'tickforge',
    short: 'Bitcoin’s order book, live',
    caption: 'Bitcoin’s order book on Coinbase, drawn by my exchange. Brighter means more waiting at that price; dots are trades.',
    metric: { value: '12 to 14M', label: 'orders matched per second on one core' },
    demo: 'https://tickforge-exchange.vercel.app/live',
    badge: 'Live from Coinbase',
    Scene: OrderBookScene,
  },
  {
    id: 'urbanflow',
    name: 'UrbanFlow',
    short: 'New York by the hour',
    caption: 'Taxi pickups in New York by hour on a typical weekday, from the trips in UrbanFlow’s warehouse.',
    metric: { value: '2.87M', label: 'trips, loaded with no duplicates on re-runs' },
    demo: 'https://urbanflow-nyc.vercel.app',
    badge: 'Real data, drawn in your browser',
    Scene: NycScene,
  },
  {
    id: 'proteinbind',
    name: 'ProteinBind',
    short: 'Where drugs bind',
    caption: 'A protein the model never saw in training. Colour shows predicted binding sites; amber spheres show the real ones.',
    metric: { value: '0.715', label: 'AUPRC on the standard test set' },
    demo: 'https://protein-binding-sites.vercel.app',
    badge: 'Real predictions, rendered in your browser',
    Scene: ProteinScene,
  },
  {
    id: 'splatforge',
    name: 'splatforge',
    short: '3D scenes from photos',
    caption: 'A street corner reconstructed from photos as 1.87 million Gaussian splats, rendered by splatforge.',
    metric: { value: '4 of 4', label: 'benchmark scenes score higher than the original paper' },
    demo: 'https://splatforge3d.vercel.app',
    badge: 'Recorded from the live viewer',
    Scene: SplatScene,
  },
]
