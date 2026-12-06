import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { profile, projects, experience, education, publications, skills, story, breaks } from '../data/content'
import { useSeo } from '../lib/useSeo'
import ResumeButton from '../components/ResumeButton'
import SocialLinks from '../components/SocialLinks'
import type { FlightStatus } from '../components/GlobeScene'
import LiveTile from '../live/LiveTile'
import { usePageVisible } from '../live/useInView'

// three.js lives in its own chunk, fetched only when someone opens the globe
const GlobeScene = lazy(() => import('../components/GlobeScene'))

// the wall's layout: rows of 12 columns on wide screens, one column on phones
const WALL: [string, string][] = [
  ['tickforge', 'h-[440px] lg:col-span-7'],
  ['tradepulse', 'h-[440px] lg:col-span-5'],
  ['splatforge', 'h-[520px] lg:col-span-8'],
  ['proteinbind', 'h-[520px] lg:col-span-4'],
  ['scholarlens', 'h-[560px] lg:col-span-5'],
  ['newsrec', 'h-[560px] lg:col-span-7'],
  ['urbanflow', 'h-[560px] lg:col-span-4'],
  ['fraudguard', 'h-[560px] lg:col-span-4'],
  ['pokersim', 'h-[560px] lg:col-span-4'],
]

const LIVE_SITES = projects.flatMap((p) => (p.demo ? [p.demo] : []))
const dash = (s: string) => s

export default function Home() {
  useSeo(
    `${profile.name}: nine systems, all of them running`,
    'Software and ML engineer. Nine projects, each running live on this page: a C++ exchange on Bitcoin’s real order book, Gaussian splatting in WebGPU, a streaming pipeline, a recommender, and more.',
  )
  return (
    <main id="top" className="min-h-screen bg-page text-text">
      <Nav />
      <Hero />
      <Wall />
      <Breaks />
      <ExperienceSection />
      <Journey />
      <Contact />
    </main>
  )
}

/* ---- theme -------------------------------------------------------------- */

function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const set = document.documentElement.dataset.theme
    if (set === 'light' || set === 'dark') return set
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })
  useEffect(() => {
    const flip = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
    window.addEventListener('toggle-theme', flip)
    return () => window.removeEventListener('toggle-theme', flip)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      /* private mode: the choice just won't persist */
    }
  }, [theme])
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))] as const
}

/* ---- nav ---------------------------------------------------------------- */

function Nav() {
  const [theme, toggle] = useTheme()
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line/70 bg-page/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-3 sm:px-6" aria-label="Main">
        <a href="#top" className="font-display text-[19px] font-extrabold tracking-tight">
          Aakash Shahani
        </a>
        <div className="hidden items-center gap-6 text-[14px] text-dim lg:flex">
          <a href="#work" className="hover:text-text">
            Work
          </a>
          <a href="#breaking" className="hover:text-text">
            Breaking things
          </a>
          <a href="#experience" className="hover:text-text">
            Experience
          </a>
          <a href="#journey" className="hover:text-text">
            Journey
          </a>
          <a href="#contact" className="hover:text-text">
            Contact
          </a>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('open-palette'))}
            className="hidden items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[13px] text-dim hover:border-line-strong hover:text-text sm:inline-flex"
          >
            Search
            <kbd className="rounded bg-text/[0.07] px-1.5 font-sans text-[11px]">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <button
            type="button"
            onClick={toggle}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-dim hover:border-line-strong hover:text-text"
          >
            {theme === 'dark' ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="12" cy="12" r="4.5" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
              </svg>
            )}
          </button>
          <ResumeButton />
        </div>
      </nav>
    </header>
  )
}

/* ---- hero --------------------------------------------------------------- */

/** How many of the live sites answer right now (no-cors: reachable is all we learn). */
function useSitesUp() {
  const [up, setUp] = useState<number | null>(null)
  useEffect(() => {
    let cancelled = false
    Promise.all(
      LIVE_SITES.map((u) =>
        fetch(u, { mode: 'no-cors', cache: 'no-store' })
          .then(() => 1)
          .catch(() => 0),
      ),
    ).then((r) => !cancelled && setUp(r.reduce<number>((a, b) => a + b, 0)))
    return () => {
      cancelled = true
    }
  }, [])
  return up
}

/** Bitcoin's last trade from Coinbase's public ticker, while the tab is visible. */
function useBtc() {
  const visible = usePageVisible()
  const [px, setPx] = useState<{ p: number; up: boolean } | null>(null)
  useEffect(() => {
    if (!visible) return
    const ws = new WebSocket('wss://ws-feed.exchange.coinbase.com')
    ws.onopen = () => ws.send(JSON.stringify({ type: 'subscribe', product_ids: ['BTC-USD'], channels: ['ticker'] }))
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data)
      if (m.type !== 'ticker') return
      const p = Number(m.price)
      setPx((prev) => ({ p, up: prev ? p >= prev.p : true }))
    }
    return () => ws.close()
  }, [visible])
  return px
}

function Hero() {
  const up = useSitesUp()
  const btc = useBtc()
  return (
    <section className="mx-auto max-w-[1320px] px-4 pb-14 pt-28 sm:px-6 md:pt-36">
      <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-dim">
        <span className="inline-flex items-center gap-2">
          <span className="live-dot" aria-hidden />
          {up === null ? `Checking my ${LIVE_SITES.length} live sites` : `${up} of ${LIVE_SITES.length} live sites up right now`}
        </span>
        <span className="tnum">
          Bitcoin{' '}
          <span className={`font-semibold ${btc ? (btc.up ? 'text-live' : 'text-warn') : 'text-text'}`}>
            {btc ? `$${btc.p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '…'}
          </span>{' '}
          on Coinbase, the feed tickforge records
        </span>
      </p>
      <h1 className="mt-6 font-display text-[clamp(48px,8.2vw,118px)] font-extrabold leading-[0.92] tracking-[-0.035em]">
        I build systems,
        <br className="hidden sm:block" /> then I try to break them.
      </h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,640px)_1fr] lg:items-end">
        <p className="text-[19px] leading-relaxed text-dim">
          I'm Aakash, a software and ML engineer in Tampa. Below are nine things I've built, and none of them are
          screenshots. The order book is Bitcoin's, as you read this. The recommender is the trained model, ranking
          5,369 articles in your browser. Scroll down and use them.
        </p>
        <div className="flex flex-wrap items-center gap-3 lg:justify-end">
          <a
            href="#work"
            className="inline-flex items-center gap-2 rounded-full border border-text px-5 py-2.5 text-sm font-semibold hover:bg-text hover:text-page"
          >
            See them running
          </a>
          <SocialLinks />
        </div>
      </div>
      <dl className="mt-12 grid gap-x-8 gap-y-4 border-t border-line pt-6 text-[14px] sm:grid-cols-3">
        <div>
          <dt className="text-faint">Now</dt>
          <dd className="mt-0.5">AI/ML researcher, CSSAI Lab at USF</dd>
        </div>
        <div>
          <dt className="text-faint">Paper</dt>
          <dd className="mt-0.5">Under review at Computers in Human Behavior</dd>
        </div>
        <div>
          <dt className="text-faint">Looking for</dt>
          <dd className="mt-0.5">Software, ML and data roles</dd>
        </div>
      </dl>
    </section>
  )
}

/* ---- the wall ----------------------------------------------------------- */

function Wall() {
  return (
    <section id="work" className="scroll-mt-16 mx-auto max-w-[1320px] px-4 pb-24 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h2 className="font-display text-[clamp(32px,4.4vw,56px)] font-extrabold leading-none tracking-[-0.03em]">
          Nine projects, running
        </h2>
        <p className="max-w-[46ch] text-[14px] text-dim">
          Each screen connects when you scroll to it and lets go when you scroll past. "How it works" opens the case
          study; "Full site" opens the project's own site.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {WALL.map(([id, cls]) => (
          <LiveTile key={id} id={id} className={cls} />
        ))}
      </div>
    </section>
  )
}

/* ---- breaking things ---------------------------------------------------- */

function Breaks() {
  return (
    <section id="breaking" className="scroll-mt-16 border-y border-line bg-surface">
      <div className="mx-auto max-w-[1320px] px-4 py-20 sm:px-6 md:py-28">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-end">
          <h2 className="font-display text-[clamp(40px,6vw,88px)] font-extrabold leading-[0.92] tracking-[-0.035em]">
            I break my own work
          </h2>
          <p className="max-w-[60ch] text-[17px] leading-relaxed text-dim">
            Every project above had a moment where a number I was proud of turned out to be wrong, or a part I trusted
            failed the first real test. Finding those is most of the job. Here are six, with the numbers before and
            after.
          </p>
        </div>
        <div className="mt-12 hidden grid-cols-[150px_1fr_1fr_1fr] gap-6 border-b border-line-strong pb-2 text-[13px] text-faint md:grid">
          <span>Project</span>
          <span>What I believed</span>
          <span>What I found</span>
          <span>What changed</span>
        </div>
        <ol className="mt-4 md:mt-0">
          {breaks.map((b) => (
            <li
              key={b.id}
              className="grid gap-x-6 gap-y-3 border-b border-line py-6 md:grid-cols-[150px_1fr_1fr_1fr]"
            >
              <Link
                to={`/work/${b.id}`}
                className="font-display text-[22px] font-bold leading-tight tracking-tight underline-offset-4 hover:underline"
              >
                {b.project}
              </Link>
              <Cell label="What I believed" text={b.believed} />
              <Cell label="What I found" text={b.found} strong />
              <Cell label="What changed" text={b.after} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Cell({ label, text, strong }: { label: string; text: string; strong?: boolean }) {
  return (
    <div>
      <p className="mb-1 text-[12px] text-faint md:hidden">{label}</p>
      <p className={`text-[15px] leading-relaxed ${strong ? 'text-text' : 'text-dim'}`}>{text}</p>
    </div>
  )
}

/* ---- experience --------------------------------------------------------- */

function ExperienceSection() {
  const pub = publications[0]
  return (
    <section id="experience" className="scroll-mt-16 mx-auto max-w-[1320px] px-4 py-20 sm:px-6 md:py-28">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div>
          <h2 className="font-display text-[clamp(32px,4.4vw,56px)] font-extrabold leading-none tracking-[-0.03em]">
            Research and work
          </h2>
          <div className="mt-8 rounded-xl border border-line bg-surface p-5">
            <p className="text-[13px] text-faint">
              Paper, {pub.status.toLowerCase()} ({pub.year})
            </p>
            <p className="mt-2 font-display text-[20px] font-bold leading-snug tracking-tight">{pub.title}</p>
            <p className="mt-2 text-[14px] text-dim">
              {pub.authors}. <span className="italic">{pub.venue}</span>.
            </p>
          </div>
          <div className="mt-4 rounded-xl border border-line p-5">
            <p className="text-[13px] text-faint">Education</p>
            <p className="mt-1 font-semibold">
              {education.degree}, {education.school}
            </p>
            <p className="text-[14px] text-dim">{education.period}</p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-dim">{education.coursework.join(', ')}</p>
          </div>
        </div>
        <ol className="space-y-10">
          {experience.map((e) => (
            <li key={e.role + e.org} className="grid gap-2 sm:grid-cols-[170px_1fr] sm:gap-6">
              <p className="tnum pt-1 text-[14px] text-faint">{dash(e.period)}</p>
              <div>
                <h3 className="font-display text-[24px] font-bold leading-tight tracking-tight">{e.role}</h3>
                <p className="mt-1 text-dim">
                  {e.org}, {e.location}
                </p>
                <ul className="mt-4 space-y-3">
                  {e.bullets.map((b) => (
                    <li key={b} className="max-w-[70ch] border-l-2 border-line-strong pl-4 text-[15.5px] leading-relaxed">
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
          <li className="grid gap-2 sm:grid-cols-[170px_1fr] sm:gap-6">
            <p className="pt-1 text-[14px] text-faint">Tools I reach for</p>
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {skills.map((s) => (
                <div key={s.group}>
                  <dt className="text-[13px] font-semibold">{s.group}</dt>
                  <dd className="text-[14px] leading-relaxed text-dim">{s.items.join(', ')}</dd>
                </div>
              ))}
            </dl>
          </li>
        </ol>
      </div>
    </section>
  )
}

/* ---- journey ------------------------------------------------------------ */

function Journey() {
  const [showGlobe, setShowGlobe] = useState(false)
  const [flight, setFlight] = useState<FlightStatus | null>(null)
  return (
    <section id="journey" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center">
        <div className="relative h-[360px] overflow-hidden rounded-xl bg-screen text-screen-text sm:h-[480px]">
          {showGlobe ? (
            <Suspense fallback={<p className="grid h-full place-items-center text-[14px] text-screen-dim">Loading the globe</p>}>
              <GlobeScene onStatus={setFlight} />
            </Suspense>
          ) : (
            <button
              type="button"
              onClick={() => setShowGlobe(true)}
              className="screen-grid grid h-full w-full place-items-center content-center gap-4"
            >
              <span className="font-display text-[28px] font-bold tracking-tight">Hong Kong, Hyderabad, Tampa</span>
              <span className="rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-[#0e1116]">
                Fly the route on a globe
              </span>
              <span className="text-[12.5px] text-screen-dim">Loads a 3D globe, about 1 MB</span>
            </button>
          )}
          <p className="pointer-events-none absolute inset-x-4 bottom-3 flex justify-between text-[13px] text-screen-dim">
            <span className="text-screen-text">
              {flight ? (flight.flying ? `Flying ${flight.from} to ${flight.to}` : `In ${flight.at}`) : ''}
            </span>
            <span>{showGlobe ? 'Drag to spin' : ''}</span>
          </p>
        </div>
        <div>
          <h2 className="font-display text-[clamp(32px,4.4vw,56px)] font-extrabold leading-none tracking-[-0.03em]">
            Three cities, six languages
          </h2>
          <ol className="mt-8 space-y-6">
            {story.stops.map((s, i) => {
              const active = flight?.index === i
              return (
                <li
                  key={s.place}
                  className={`border-l-2 pl-5 transition-colors duration-500 ${active ? 'border-accent' : 'border-line-strong'}`}
                >
                  <p className="text-[13px] text-faint">{s.label.replace(' → ', ' to ')}</p>
                  <h3 className={`font-display text-[22px] font-bold tracking-tight ${active ? 'text-accent' : ''}`}>
                    {s.place}
                  </h3>
                  <p className="mt-1 max-w-[56ch] text-[15px] leading-relaxed text-dim">{s.note}</p>
                </li>
              )
            })}
          </ol>
          <ul className="mt-8 flex flex-wrap gap-2" aria-label="Languages I speak">
            {story.languages.map((l) => (
              <li key={l.name} className="rounded-full border border-line px-3.5 py-1.5" lang={langCode(l.name)}>
                <span className="text-[17px]">{l.native}</span>
                {l.native !== l.name && <span className="ml-1.5 text-[12.5px] text-faint">{l.name}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function langCode(name: string) {
  return (
    { English: 'en', Cantonese: 'yue', Mandarin: 'zh', Hindi: 'hi', Sindhi: 'sd', French: 'fr' } as Record<string, string>
  )[name]
}

/* ---- contact ------------------------------------------------------------ */

function Contact() {
  const [copied, setCopied] = useState(false)
  return (
    <section id="contact" className="scroll-mt-16 bg-screen text-screen-text">
      <div className="mx-auto max-w-[1320px] px-4 py-20 sm:px-6 md:py-28">
        <p className="flex items-center gap-2 text-[14px] text-screen-dim">
          <span className="live-dot" aria-hidden />
          {profile.availability}
        </p>
        <h2 className="mt-5 max-w-[16ch] font-display text-[clamp(44px,7vw,104px)] font-extrabold leading-[0.92] tracking-[-0.035em]">
          Want to break something together?
        </h2>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <a
            href={`mailto:${profile.email}`}
            className="rounded-full bg-white px-6 py-3 text-[16px] font-semibold text-[#0e1116] hover:bg-white/90"
          >
            {profile.email}
          </a>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(profile.email)
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1800)
            }}
            className="rounded-full border border-screen-line px-5 py-3 text-[14px] text-screen-dim hover:text-screen-text"
            aria-live="polite"
          >
            {copied ? 'Copied' : 'Copy email'}
          </button>
          <a
            href={profile.linkedin}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-screen-line px-5 py-3 text-[14px] text-screen-dim hover:text-screen-text"
          >
            LinkedIn
          </a>
          <a
            href={profile.github}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-screen-line px-5 py-3 text-[14px] text-screen-dim hover:text-screen-text"
          >
            GitHub
          </a>
        </div>
        <footer className="mt-20 flex flex-wrap justify-between gap-4 border-t border-screen-line pt-6 text-[13px] text-screen-dim">
          <p>
            {profile.name}, {profile.location}. The tiles above talk to Coinbase, AlphaFold and my own trained models,
            straight from your browser.
          </p>
          <p>{new Date().getFullYear()}</p>
        </footer>
      </div>
    </section>
  )
}
