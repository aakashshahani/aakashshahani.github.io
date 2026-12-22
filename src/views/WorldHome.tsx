import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { education, experience, profile, projects, publications, resumes, skills, story } from '../data/content'
import { CITIES, hourLabel, localTime, nycClock } from '../world/places'
import { useSeo } from '../lib/useSeo'
import { labelEls, selection, useSelected } from '../world/select'
import { useTradeStats } from '../world/trades'
import LiveTile from '../live/LiveTile'
import GlassCursor from '../components/GlassCursor'

// three.js and the textures load in their own chunk, after the text is on screen
const World = lazy(() => import('../world/World'))

// pointer-events-auto: the page above the canvas lets clicks through to the 3D scene except on its panels
const glass = 'pointer-events-auto rounded-2xl border border-white/10 bg-[#070b12]/60 backdrop-blur-md'

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

export default function WorldHome() {
  useSeo(`${profile.name}, software and ML engineer`, profile.intro)
  return (
    <div className="relative min-h-screen bg-[#03050a] text-[#e9ecf0]">
      <Suspense fallback={null}>
        <World />
      </Suspense>
      <div className="world-ui pointer-events-none relative z-10">
        <Nav />
        <main>
          <Hero />
          <Work />
          <NewYork />
          <JourneyStops />
          <Desk />
          <Experience />
          <Contact />
        </main>
      </div>
      <SatelliteLabels />
      <GlassCursor />
      <WorkPanel />
    </div>
  )
}

function Nav() {
  // once the page scrolls, text passes under the header, so it gets a dark backing
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header className="pointer-events-auto fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-4 sm:px-8">
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-24 bg-gradient-to-b from-[#03050a] from-45% to-transparent transition-opacity duration-200 ${scrolled ? 'opacity-100' : 'opacity-0'}`}
      />
      <a href="#top" className="font-display text-[17px] font-bold tracking-tight">
        {profile.name}
      </a>
      <nav className={`${glass} hidden items-center gap-1 px-2 py-1.5 text-[14px] text-white/75 md:flex`}>
        {[
          ['#journey', 'Journey'],
          ['#work', 'Work'],
          ['#experience', 'Experience'],
          ['#contact', 'Contact'],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full px-3 py-1.5 hover:bg-white/10 hover:text-white">
            {label}
          </a>
        ))}
        <a href={resumes[0].file} className="rounded-full bg-white px-3.5 py-1.5 font-semibold text-[#05070b] hover:bg-white/90">
          Resume
        </a>
      </nav>
      <nav aria-label="Sections" className="flex items-center gap-1 text-[14px] text-white/80 md:hidden">
        <a href="#work" className="px-2 py-1.5">Work</a>
        <a href="#contact" className="px-2 py-1.5">Contact</a>
        <a href={resumes[0].file} className="ml-1 rounded-full bg-white px-3.5 py-1.5 font-semibold text-[#05070b]">
          Resume
        </a>
      </nav>
    </header>
  )
}

function Hero() {
  const now = useNow()
  return (
    <section id="top" data-station="hero" className="flex min-h-[100svh] items-end px-4 pb-16 sm:px-8 md:items-center md:pb-0">
      <div className="max-w-[640px] pt-28">
        <h1 className="font-display text-[clamp(52px,9vw,128px)] font-extrabold leading-[0.88] tracking-[-0.045em]">
          Aakash
          <br />
          Shahani
        </h1>
        <p className="mt-6 max-w-[34ch] text-[clamp(18px,1.7vw,22px)] leading-snug text-white/80">{profile.intro}</p>
        <p className="tnum mt-6 max-w-[52ch] text-[14px] leading-relaxed text-white/55">
          Right now it is {localTime(CITIES[0].zone, now)} in Hong Kong and {localTime(CITIES[2].zone, now)} in Tampa, and the
          daylight on the globe is the real daylight at this moment. <LiveTape />
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#work" className="rounded-full bg-white px-5 py-3 font-semibold text-[#05070b] hover:bg-white/90">
            See the work
          </a>
          <a href="#journey" className="rounded-full border border-white/20 px-5 py-3 text-white/85 hover:bg-white/10">
            Where I am from
          </a>
        </div>
      </div>
    </section>
  )
}

/** One live sentence about the ring: real Coinbase trades, counted over the last minute. */
function LiveTape() {
  const { price, perMinute } = useTradeStats()
  if (price === null) return <>The ring around it is Bitcoin trading on Coinbase, connecting now.</>
  return (
    <>
      The ring around it is Bitcoin trading on Coinbase, live: {perMinute} trades in the last minute, the latest at $
      {price.toLocaleString('en-US', { maximumFractionDigits: 0 })}.
    </>
  )
}

function JourneyStops() {
  const now = useNow()
  const ids = ['hk', 'hyd', 'tpa'] as const
  return (
    <div id="journey">
      {story.stops.map((stop, i) => (
        <section key={stop.place} data-station={ids[i]} className="flex min-h-[85svh] items-start px-4 pt-[18svh] sm:px-8 md:items-center md:pt-0">
          <div className={`${glass} max-w-[460px] p-6 sm:p-7`}>
            <p className="text-[13px] text-[#5fe3c8]">
              {i + 1} of 3 · {stop.label}
            </p>
            <h2 className="mt-2 font-display text-[clamp(34px,4.5vw,54px)] font-extrabold leading-none tracking-[-0.03em]">{stop.place}</h2>
            <p className="mt-4 text-[16.5px] leading-relaxed text-white/80">{stop.note}</p>
            <p className="tnum mt-4 text-[13px] text-white/50">
              {localTime(CITIES[i].zone, now)} there now
            </p>
            {i === 2 && (
              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-[13px] text-white/55">Six languages along the way</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {story.languages.map((l) => (
                    <li key={l.name} className="rounded-full border border-white/12 px-3 py-1 text-[13.5px]">
                      {l.native === l.name ? l.name : `${l.native} · ${l.name}`}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      ))}
    </div>
  )
}

function Work() {
  return (
    <div id="work">
      {/* the camera is in orbit here: this section is mostly open space for the satellites */}
      <section data-station="orbit" className="flex min-h-[115svh] items-start px-4 pt-[14svh] sm:px-8">
        <div className="relative max-w-[460px]">
          {/* the glyphs pass behind this text, so it sits on its own patch of dark */}
          <div aria-hidden className="absolute -inset-x-4 -inset-y-10 -z-10 bg-[radial-gradient(closest-side,rgba(3,5,10,.94)_70%,transparent)] sm:-inset-x-8 md:-right-20" />
          <h2 className="font-display text-[clamp(44px,6vw,84px)] font-extrabold leading-none tracking-[-0.04em]">Work</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-white/75">
            Eleven projects in orbit, each showing what it actually produces. Tap one to open it and run it right here, or grab one and
            pull. The same projects are listed below.
          </p>
        </div>
      </section>
      <section data-station="orbit" className="px-4 pb-[12svh] sm:px-8">
        <div className="mx-auto max-w-[1240px]">
          <h3 className="font-display text-[22px] font-bold">All projects</h3>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <li key={p.id} className={`${glass} flex flex-col p-5`}>
                <h4 className="font-display text-[22px] font-bold tracking-tight">{p.name}</h4>
                <p className="mt-1 text-[15px] leading-snug text-white/75">{p.tagline}</p>
                {p.metrics[0] && (
                  <p className="mt-4 text-[13.5px] text-white/55">
                    <span className="tnum font-semibold text-[#ffb35c]">{p.metrics[0].value}</span> {p.metrics[0].label}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap gap-2 pt-5 text-[14px]">
                  <button type="button" onClick={() => selection.open(p.id)} className="rounded-full bg-white/90 px-3.5 py-1.5 font-semibold text-[#05070b] hover:bg-white">
                    Run it here
                  </button>
                  <Link to={`/work/${p.id}`} className="rounded-full border border-white/15 px-3.5 py-1.5 text-white/80 hover:bg-white/10">
                    How it works
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}

/** The open project: its live demo plus the facts, docked at the side (a sheet on phones). */
function WorkPanel() {
  const id = useSelected()
  const p = projects.find((x) => x.id === id)
  useEffect(() => {
    if (!p) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && selection.open(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [p])
  // move the keyboard into the panel when it opens, and back to where it was when it closes
  const closeBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!id) return
    const from = document.activeElement as HTMLElement | null
    closeBtn.current?.focus({ preventScroll: true })
    return () => from?.focus?.({ preventScroll: true })
  }, [id])
  if (!p) return null
  return (
    <aside
      role="dialog"
      aria-label={p.name}
      className={`${glass} fixed inset-x-3 bottom-3 z-40 max-h-[82svh] overflow-y-auto p-5 sm:p-6 md:inset-x-auto md:right-6 md:top-24 md:bottom-6 md:w-[min(560px,44vw)]`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-[30px] font-extrabold leading-none tracking-[-0.03em]">{p.name}</h2>
          <p className="mt-2 text-[15.5px] leading-snug text-white/75">{p.tagline}</p>
        </div>
        <button ref={closeBtn} type="button" onClick={() => selection.open(null)} className="rounded-full border border-white/15 px-3 py-1.5 text-[13px] text-white/70 hover:bg-white/10">
          Close
        </button>
      </div>
      <LiveTile key={p.id} id={p.id} className="mt-5 h-[300px] w-full overflow-hidden" />
      <p className="mt-5 text-[15px] leading-relaxed text-white/80">{p.blurb}</p>
      <dl className="mt-5 grid grid-cols-2 gap-3">
        {p.metrics.slice(0, 4).map((m) => (
          <div key={m.label} className="rounded-xl border border-white/10 p-3">
            <dt className="tnum font-display text-[20px] font-bold text-[#ffb35c]">{m.value}</dt>
            <dd className="text-[13px] leading-snug text-white/60">{m.label}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2 text-[14px]">
        {p.demo && (
          <a href={p.demo} target="_blank" rel="noreferrer" className="rounded-full bg-white px-4 py-2 font-semibold text-[#05070b] hover:bg-white/90">
            Open the full site
          </a>
        )}
        <Link to={`/work/${p.id}`} className="rounded-full border border-white/15 px-4 py-2 text-white/80 hover:bg-white/10">
          How it works
        </Link>
        {p.feature && (
          <a href={p.feature.href} target="_blank" rel="noreferrer" className="rounded-full border border-white/15 px-4 py-2 text-white/80 hover:bg-white/10">
            {p.feature.label}
          </a>
        )}
        {p.repo && (
          <a href={p.repo} target="_blank" rel="noreferrer" className="rounded-full border border-white/15 px-4 py-2 text-white/80 hover:bg-white/10">
            Code
          </a>
        )}
      </div>
    </aside>
  )
}

/**
 * The UrbanFlow stop. Three scroll anchors: the camera dives (nyc-in), then holds low over the
 * city for two screens (nyc, nyc). The card stays pinned and only fades in once the camera
 * has arrived, so it never sits over the city while the city is still flying in.
 */
function NewYork() {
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
      <div data-station="nyc-in" className="h-[75svh]" />
      <div ref={hold} data-station="nyc" className="h-[95svh]" />
      <div data-station="nyc" className="h-[95svh]" />
      <div className="pointer-events-none absolute inset-0 px-4 sm:px-8">
        <div ref={card} className={`${glass} sticky top-[12svh] mt-[75svh] max-w-[440px] p-6 sm:p-7`} style={{ opacity: 0 }}>
          <p className="text-[13px] text-[#5fe3c8]">UrbanFlow, on the planet</p>
          <h2 className="mt-2 font-display text-[clamp(30px,3.8vw,46px)] font-extrabold leading-none tracking-[-0.03em]">New York, one day</h2>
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

/** The laptop over Tampa. The 3D scene draws it; this is its caption. */
function Desk() {
  return (
    <section data-station="desk" className="flex min-h-[90svh] items-end px-4 pb-[3svh] sm:px-8 md:items-center md:pb-0">
      <div className={`${glass} max-w-[420px] p-6 sm:p-7`}>
        <p className="text-[13px] text-[#5fe3c8]">Where it all runs</p>
        <h2 className="mt-2 font-display text-[clamp(30px,3.8vw,44px)] font-extrabold leading-none tracking-[-0.03em]">The laptop</h2>
        <p className="mt-4 text-[16px] leading-relaxed text-white/80">
          An ASUS ROG Zephyrus G14 with a 4 GB GTX 1650. Every project here was built on it, and splatforge trained on its GPU.
          The screen shows bitcoin trades on Coinbase as they happen. Drag it to turn it around.
        </p>
      </div>
    </section>
  )
}

function Experience() {
  const pub = publications[0]
  return (
    <section id="experience" data-station="exp" className="px-4 py-[14svh] sm:px-8">
      <div className={`${glass} mx-auto grid max-w-[1240px] gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]`}>
        <div>
          <h2 className="font-display text-[clamp(32px,4.2vw,54px)] font-extrabold leading-none tracking-[-0.03em]">Research and work</h2>
          <div className="mt-7 rounded-xl border border-white/10 p-5">
            <p className="text-[13px] text-white/50">Paper, {pub.status.toLowerCase()} ({pub.year})</p>
            <p className="mt-2 font-display text-[19px] font-bold leading-snug">{pub.title}</p>
            <p className="mt-2 text-[14px] text-white/65">
              {pub.authors}. <span className="italic">{pub.venue}</span>.
            </p>
          </div>
          <div className="mt-4 rounded-xl border border-white/10 p-5">
            <p className="text-[13px] text-white/50">Education</p>
            <p className="mt-1 font-semibold">
              {education.degree}, {education.school}
            </p>
            <p className="text-[14px] text-white/65">{education.period}</p>
          </div>
        </div>
        <ol className="space-y-9">
          {experience.map((e) => (
            <li key={e.role + e.org}>
              <p className="tnum text-[13.5px] text-white/50">{e.period}</p>
              <h3 className="mt-1 font-display text-[22px] font-bold leading-tight">{e.role}</h3>
              <p className="text-white/65">
                {e.org}, {e.location}
              </p>
              <ul className="mt-3 space-y-2">
                {e.bullets.map((b) => (
                  <li key={b} className="border-l-2 border-white/15 pl-4 text-[15px] leading-relaxed text-white/85">
                    {b}
                  </li>
                ))}
              </ul>
            </li>
          ))}
          <li>
            <p className="text-[13.5px] text-white/50">Tools I use</p>
            <dl className="mt-2 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {skills.map((s) => (
                <div key={s.group}>
                  <dt className="text-[13px] font-semibold">{s.group}</dt>
                  <dd className="text-[14px] leading-relaxed text-white/65">{s.items.join(', ')}</dd>
                </div>
              ))}
            </dl>
          </li>
        </ol>
      </div>
    </section>
  )
}

function Contact() {
  const [copied, setCopied] = useState(false)
  return (
    <section id="contact" data-station="contact" className="flex min-h-[100svh] items-center px-4 py-24 sm:px-8">
      <div className="mx-auto grid w-full max-w-[1240px] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
        <div>
          <p className="text-[14px] text-white/60">{profile.availability}</p>
          <h2 className="mt-4 font-display text-[clamp(44px,6.5vw,96px)] font-extrabold leading-[0.92] tracking-[-0.04em]">Contact</h2>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <a href={`mailto:${profile.email}`} className="rounded-full bg-white px-6 py-3 font-semibold text-[#05070b] hover:bg-white/90">
              {profile.email}
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(profile.email)
                setCopied(true)
                window.setTimeout(() => setCopied(false), 1800)
              }}
              className="rounded-full border border-white/20 px-5 py-3 text-[14px] text-white/75 hover:bg-white/10"
              aria-live="polite"
            >
              {copied ? 'Copied' : 'Copy email'}
            </button>
            <a href={profile.linkedin} target="_blank" rel="noreferrer" className="rounded-full border border-white/20 px-5 py-3 text-[14px] text-white/75 hover:bg-white/10">
              LinkedIn
            </a>
            <a href={profile.github} target="_blank" rel="noreferrer" className="rounded-full border border-white/20 px-5 py-3 text-[14px] text-white/75 hover:bg-white/10">
              GitHub
            </a>
          </div>
        </div>
        <MessageForm />
      </div>
    </section>
  )
}

/**
 * A message box that emails me. The site is static, so FormSubmit relays the message to my
 * inbox (no account or key; the first message ever sent triggers a one-time activation email).
 */
function MessageForm() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const field = 'mt-2 w-full rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-[15.5px] text-white placeholder:text-white/35 outline-none focus:border-[#5fe3c8]/70 focus:bg-white/[0.06]'
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    if (form.get('_honey')) return // a bot filled the hidden field
    setState('sending')
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${profile.email}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: form.get('name'),
          email: form.get('email'),
          message: form.get('message'),
          _subject: `Portfolio message from ${form.get('name')}`,
          _template: 'table',
          _captcha: 'false',
        }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setState('sent')
    } catch {
      setState('error')
    }
  }
  return (
    <form onSubmit={send} className={`${glass} overflow-hidden`}>
      <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 text-[14px] text-white/70">
        <span className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-[#5fe3c8] shadow-[0_0_10px_#5fe3c8]" aria-hidden />
          Send a message
        </span>
        <span aria-hidden className="text-white/40">↗</span>
      </div>
      {state === 'sent' ? (
        <div className="px-6 py-12" role="status">
          <p className="font-display text-[32px] font-extrabold leading-none tracking-[-0.03em]">Message sent.</p>
          <p className="mt-3 text-[15.5px] text-white/70">Thank you for reaching out. I have received your message and will reply by email.</p>
          <button type="button" onClick={() => setState('idle')} className="mt-6 rounded-full border border-white/15 px-4 py-2 text-[14px] text-white/75 hover:bg-white/10">
            Send another message
          </button>
        </div>
      ) : (
        <div className="px-6 pb-6 pt-7">
          <p className="font-display text-[clamp(30px,3.4vw,40px)] font-extrabold leading-[1] tracking-[-0.03em]">I welcome your message.</p>
          <p className="mt-2 text-[15px] text-white/60">Whether it concerns a role, a collaboration or a question about my work, I will reply personally by email.</p>
          <label className="mt-6 block text-[14px] text-white/80">
            Full name
            <input name="name" required maxLength={120} autoComplete="name" placeholder="Full name" className={field} />
          </label>
          <label className="mt-4 block text-[14px] text-white/80">
            Email address
            <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" className={field} />
          </label>
          <label className="mt-4 block text-[14px] text-white/80">
            Message
            <textarea name="message" required maxLength={4000} rows={4} placeholder="Please share a few details about the role or topic" className={`${field} resize-y`} />
          </label>
          {/* bots fill every field; people never see this one */}
          <input name="_honey" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={state === 'sending'} className="rounded-full bg-white px-6 py-3 font-semibold text-[#05070b] hover:bg-white/90 disabled:opacity-60">
              {state === 'sending' ? 'Sending' : 'Send message'}
            </button>
            {state === 'error' && (
              <p className="text-[14px] text-[#ffb35c]" role="alert">
                Your message could not be sent. Please email me directly at{' '}
                <a href={`mailto:${profile.email}`} className="underline">
                  {profile.email}
                </a>
                .
              </p>
            )}
          </div>
        </div>
      )}
    </form>
  )
}

/** Names under the satellites. Plain HTML above the canvas; the 3D scene positions them each frame. */
function SatelliteLabels() {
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
