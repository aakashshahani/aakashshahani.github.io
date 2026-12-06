import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { profile } from '../data/content'
import { useInView, usePageVisible } from '../live/useInView'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { Heatmap, fmtPrice, useOrderBook } from '../live/orderbook'
import { NycMap, hourLabel, useHourStats, useNycData } from '../live/nyc'
import { ProteinViewer, useProteins } from '../live/protein'
import ResumeButton from '../components/ResumeButton'

const DWELL_MS = 13_000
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
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(90deg, ${BG}f2 0%, ${BG}b3 34%, ${BG}00 66%), linear-gradient(0deg, ${BG} 0%, ${BG}00 30%)`,
        }}
        aria-hidden
      />

      <div className="pointer-events-none relative mx-auto flex h-full max-w-[1400px] flex-col justify-end px-4 pb-[132px] sm:px-8 md:pb-[150px]">
        <div className="pointer-events-auto max-w-[760px]">
          <h1 className="font-display text-[clamp(60px,10.5vw,168px)] font-extrabold leading-[0.84] tracking-[-0.045em]">
            Aakash
            <br />
            Shahani
          </h1>
          <p className="mt-6 max-w-[30ch] text-[clamp(22px,2.3vw,32px)] font-semibold leading-tight tracking-[-0.01em]">
            Software and ML engineer in Tampa, Florida.
          </p>
          <p className="mt-3 max-w-[52ch] text-[16px] leading-relaxed text-white/70">
            I build trading systems, machine learning models and data pipelines. The background shows four of my
            projects; pick one at the bottom.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a href="#work" className="rounded-full bg-white px-5 py-2.5 text-[15px] font-semibold text-[#05070a] hover:bg-white/90">
              See the work
            </a>
            <ResumeButton />
            <a
              href={`mailto:${profile.email}`}
              className="rounded-full border border-white/25 px-5 py-2.5 text-[15px] font-semibold hover:border-white/60"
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

      {/* channels */}
      <nav
        aria-label="Projects running on this stage"
        className="absolute inset-x-0 bottom-0 border-t border-white/10 bg-black/35 backdrop-blur-md"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        <ul className="mx-auto flex max-w-[1400px] overflow-x-auto px-2 sm:px-6">
          {SCENES.map((s, i) => {
            const on = i === idx
            return (
              <li key={s.id} className="min-w-[150px] flex-1">
                <button
                  type="button"
                  onClick={() => go(i, true)}
                  aria-current={on}
                  className={`relative block w-full px-3 py-4 text-left transition-colors ${on ? 'text-white' : 'text-white/55 hover:text-white/85'}`}
                >
                  <span className="absolute inset-x-3 top-0 h-[2px] bg-white/15" aria-hidden>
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
                  <span className="block font-display text-[17px] font-bold tracking-tight">{s.name}</span>
                  <span className="block truncate text-[13px] text-white/55">{s.short}</span>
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
  const { last, ladder } = feed
  const maxQ = Math.max(1e-9, ...ladder.asks.map((l) => l[1]), ...ladder.bids.map((l) => l[1]))
  return (
    <>
      <Heatmap feed={feed} active={live && shown} background={BG} className="absolute inset-0 h-full w-full" />
      <div className="ladder-tall tnum absolute bottom-[118px] right-4 hidden w-[210px] text-[12.5px] sm:right-8">
        <p className="mb-2 text-right">
          <span className="text-white/60">BTC-USD </span>
          <span className={`text-[20px] font-bold ${last ? (last.up ? 'text-up' : 'text-down') : ''}`}>{last ? fmtPrice(last.price) : '…'}</span>
        </p>
        {ladder.asks.map(([p, q]) => (
          <LadderRow key={`a${p}`} price={fmtPrice(p)} q={q} frac={q / maxQ} side="ask" />
        ))}
        <div className="my-1 border-t border-white/15" />
        {ladder.bids.map(([p, q]) => (
          <LadderRow key={`b${p}`} price={fmtPrice(p)} q={q} frac={q / maxQ} side="bid" />
        ))}
      </div>
    </>
  )
}

function LadderRow({ price, q, frac, side }: { price: string; q: number; frac: number; side: 'ask' | 'bid' }) {
  return (
    <div className="relative flex justify-between rounded-sm bg-black/40 px-2 py-[1px]">
      <span
        className={`absolute inset-y-0 right-0 ${side === 'ask' ? 'bg-down/25' : 'bg-up/25'}`}
        style={{ width: `${Math.max(2, frac * 100)}%` }}
        aria-hidden
      />
      <span className={`relative ${side === 'ask' ? 'text-down' : 'text-up'}`}>{price}</span>
      <span className="relative text-white/70">{q < 0.0001 ? '<0.0001' : q.toFixed(4)}</span>
    </div>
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
        className="absolute right-[-4%] top-1/2 h-[118%] -translate-y-1/2 md:right-[2%]"
      />
      <div className="tnum absolute bottom-[118px] right-4 text-right sm:right-8">
        <p className="font-display text-[clamp(56px,7vw,112px)] font-extrabold leading-none tracking-[-0.04em]">{hourLabel(hour)}</p>
        <p className="mt-1 text-[14px] text-white/70">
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
        className="absolute inset-y-0 right-0 w-full md:w-[68%]"
      />
      {p && (
        <p className="absolute bottom-[118px] right-4 max-w-[300px] text-right text-[14px] text-white/70 sm:right-8">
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
    metric: { value: '~110 ns', label: 'to match an order in the C++ engine' },
    demo: 'https://tickforge-exchange.vercel.app/live',
    badge: 'Live from Coinbase',
    Scene: OrderBookScene,
  },
  {
    id: 'urbanflow',
    name: 'UrbanFlow',
    short: 'New York by the hour',
    caption: 'Taxi pickups in New York by hour on a typical weekday, from 2.87 million trips processed by UrbanFlow.',
    metric: { value: '97%', label: 'less data scanned per query after partitioning' },
    demo: 'https://urbanflow-nyc.vercel.app',
    badge: 'Real data, drawn in your browser',
    Scene: NycScene,
  },
  {
    id: 'proteinbind',
    name: 'ProteinBind',
    short: 'Where drugs bind',
    caption: 'A protein the model never saw in training. Colour shows predicted binding sites; amber spheres show the real ones.',
    metric: { value: '46%', label: 'of the standard test set overlaps with training data, so I also report results without it' },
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
