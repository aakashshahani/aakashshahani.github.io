import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { profile, projects, experience, education, publications, skills, story, breaks } from '../data/content'
import { useSeo } from '../lib/useSeo'
import ResumeButton from '../components/ResumeButton'
import type { FlightStatus } from '../components/GlobeScene'
import LiveTile from '../live/LiveTile'
import Stage from '../stage/Stage'
import Chapters from '../stage/Chapters'

// three.js lives in its own chunk, fetched only when someone opens the globe
const GlobeScene = lazy(() => import('../components/GlobeScene'))

const dash = (s: string) => s

export default function Home() {
  useSeo(
    `${profile.name}: I build systems, then I try to break them`,
    'Software and ML engineer. My projects run live on this page: a C++ exchange on Bitcoin’s real order book, Gaussian splatting in WebGPU, a streaming pipeline, a recommender in your browser, and the bugs I found in each.',
  )
  return (
    <main className="min-h-screen bg-page text-text">
      <Nav />
      <Stage />
      <Intro />
      <Chapters />
      <MoreWork />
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

/** Clear over the stage, paper once you scroll past it. */
function Nav() {
  const [theme, toggle] = useTheme()
  const [onStage, setOnStage] = useState(true)
  useEffect(() => {
    const check = () => setOnStage(window.scrollY < window.innerHeight - 72)
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [])
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  const quiet = onStage ? 'text-white/70 hover:text-white' : 'text-dim hover:text-text'
  const ring = onStage ? 'border-white/20 hover:border-white/50' : 'border-line hover:border-line-strong'
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        onStage ? 'border-b border-transparent text-white' : 'border-b border-line/70 bg-page/85 text-text backdrop-blur-md'
      }`}
    >
      <nav className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3 sm:px-8" aria-label="Main">
        <a href="#top" className={`font-display text-[19px] font-extrabold tracking-tight transition-opacity ${onStage ? 'opacity-0' : ''}`}>
          Aakash Shahani
        </a>
        <div className="hidden items-center gap-6 text-[14px] lg:flex">
          {[
            ['#work', 'Work'],
            ['#breaking', 'Breaking things'],
            ['#experience', 'Experience'],
            ['#journey', 'Journey'],
            ['#contact', 'Contact'],
          ].map(([href, label]) => (
            <a key={href} href={href} className={quiet}>
              {label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('open-palette'))}
            className={`hidden items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] sm:inline-flex ${ring} ${quiet}`}
          >
            Search
            <kbd className={`rounded px-1.5 font-sans text-[11px] ${onStage ? 'bg-white/10' : 'bg-text/[0.07]'}`}>
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          </button>
          <button
            type="button"
            onClick={toggle}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`grid h-9 w-9 place-items-center rounded-full border ${ring} ${quiet}`}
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
          {!onStage && <ResumeButton />}
        </div>
      </nav>
    </header>
  )
}

/* ---- intro -------------------------------------------------------------- */

function Intro() {
  const facts: [string, string][] = [
    ['Now', 'AI/ML engineer at USF’s CSSAI Lab'],
    ['Paper', 'Under review at Computers in Human Behavior'],
    ['Before', 'Software intern at Premium Toys; ML research intern at USF'],
    ['Degree', 'B.S. Computer Science, USF, December 2025'],
    ['Open to', 'Software, quant and trading systems, ML and data roles'],
  ]
  return (
    <section
      id="about"
      className="scroll-mt-16 mx-auto grid max-w-[1240px] gap-12 px-4 pt-24 sm:px-8 md:pt-32 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"
    >
      <p className="font-display text-[clamp(26px,3vw,40px)] font-semibold leading-[1.18] tracking-[-0.02em]">
        I’m Aakash. I write C++ matching engines, CUDA kernels, streaming pipelines and ML models, and then I go looking
        for what’s wrong with them.{' '}
        <span className="text-dim">
          Sometimes it’s a 46% leak in a published benchmark. Sometimes it’s my own hash map missing the cache. I’d rather
          find it than ship it.
        </span>
      </p>
      <div>
        {profile.photo && (
          <img src={profile.photo} alt={profile.name} className="mb-8 aspect-[4/5] w-full max-w-[340px] rounded-2xl object-cover" />
        )}
        <dl className="divide-y divide-line border-y border-line">
          {facts.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[92px_1fr] gap-4 py-3 text-[15.5px]">
              <dt className="text-faint">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

/* ---- the other six ------------------------------------------------------ */

const MORE = ['newsrec', 'tradepulse', 'fraudguard', 'proteinbind', 'urbanflow', 'pokersim']

function MoreWork() {
  const [open, setOpen] = useState<string | null>(null)
  const list = MORE.flatMap((id) => projects.filter((p) => p.id === id))
  return (
    <section className="mx-auto max-w-[1240px] px-4 pt-28 sm:px-8 md:pt-36">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-[clamp(34px,4.4vw,60px)] font-extrabold leading-none tracking-[-0.035em]">
          Six more, all running
        </h2>
        <p className="max-w-[44ch] text-[15px] text-dim">Open any of them right here, or go to its own site.</p>
      </div>
      <ul className="mt-10 border-t border-line-strong">
        {list.map((p) => {
          const on = open === p.id
          return (
            <li key={p.id} className="border-b border-line">
              <div className="grid items-baseline gap-x-8 gap-y-2 py-6 md:grid-cols-[220px_minmax(0,1fr)_auto]">
                <h3 className="font-display text-[28px] font-bold tracking-[-0.02em]">{p.name}</h3>
                <p className="text-[16px] leading-relaxed text-dim">
                  {p.tagline}{' '}
                  <span className="whitespace-nowrap text-text">
                    <span className="tnum font-semibold">{p.metrics[0].value}</span> {p.metrics[0].label}
                  </span>
                </p>
                <p className="flex flex-wrap items-center gap-2 text-[14px]">
                  <button
                    type="button"
                    onClick={() => setOpen(on ? null : p.id)}
                    aria-expanded={on}
                    className={`rounded-full px-4 py-2 font-semibold ${on ? 'bg-surface text-text' : 'bg-text text-page hover:opacity-90'}`}
                  >
                    {on ? 'Close' : 'Try it here'}
                  </button>
                  <Link to={`/work/${p.id}`} className="rounded-full px-3 py-2 text-dim hover:text-text">
                    How it works
                  </Link>
                  {p.demo && (
                    <a href={p.demo} target="_blank" rel="noreferrer" className="rounded-full px-3 py-2 text-dim hover:text-text">
                      Site ↗
                    </a>
                  )}
                </p>
              </div>
              {on && (
                <div className="scene-in grid pb-8">
                  <LiveTile id={p.id} className="h-[560px]" />
                </div>
              )}
            </li>
          )
        })}
      </ul>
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
