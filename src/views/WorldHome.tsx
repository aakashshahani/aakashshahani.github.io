import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { education, experience, profile, projects, publications, resumes, skills, story } from '../data/content'
import { CITIES, localTime } from '../world/geo'
import { useSeo } from '../lib/useSeo'

// three.js and the textures load in their own chunk, after the text is on screen
const World = lazy(() => import('../world/World'))

const glass = 'rounded-2xl border border-white/10 bg-[#070b12]/60 backdrop-blur-md'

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
      <div className="relative z-10">
        <Nav />
        <Hero />
        <JourneyStops />
        <Work />
        <Experience />
        <Contact />
      </div>
    </div>
  )
}

function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-4 sm:px-8">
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
        <p className="tnum mt-6 text-[14px] text-white/55">
          Right now it is {localTime(CITIES[0].zone, now)} in Hong Kong and {localTime(CITIES[2].zone, now)} in Tampa. The light on
          the globe is the real daylight at this moment.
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

function JourneyStops() {
  const now = useNow()
  const ids = ['hk', 'hyd', 'tpa'] as const
  return (
    <div id="journey">
      {story.stops.map((stop, i) => (
        <section key={stop.place} data-station={ids[i]} className="flex min-h-[110svh] items-start px-4 pt-[22svh] sm:px-8 md:items-center md:pt-0">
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
    <section id="work" data-station="orbit" className="px-4 py-[18svh] sm:px-8">
      <div className="mx-auto max-w-[1240px]">
        <h2 className="font-display text-[clamp(40px,6vw,84px)] font-extrabold leading-none tracking-[-0.04em]">Work</h2>
        <p className="mt-4 max-w-[52ch] text-[17px] text-white/70">
          Nine projects, each tested on real data and each running live. Open any of them in your browser.
        </p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <li key={p.id} className={`${glass} flex flex-col p-5`}>
              <h3 className="font-display text-[22px] font-bold tracking-tight">{p.name}</h3>
              <p className="mt-1 text-[15px] leading-snug text-white/75">{p.tagline}</p>
              {p.metrics[0] && (
                <p className="mt-4 text-[13.5px] text-white/55">
                  <span className="tnum font-semibold text-[#ffb35c]">{p.metrics[0].value}</span> {p.metrics[0].label}
                </p>
              )}
              <div className="mt-auto flex gap-2 pt-5 text-[14px]">
                {p.demo && (
                  <a href={p.demo} target="_blank" rel="noreferrer" className="rounded-full bg-white/90 px-3.5 py-1.5 font-semibold text-[#05070b] hover:bg-white">
                    Open live
                  </a>
                )}
                <Link to={`/work/${p.id}`} className="rounded-full border border-white/15 px-3.5 py-1.5 text-white/80 hover:bg-white/10">
                  How it works
                </Link>
              </div>
            </li>
          ))}
        </ul>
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
    <section id="contact" data-station="contact" className="flex min-h-[90svh] items-center px-4 sm:px-8">
      <div className="mx-auto w-full max-w-[1240px]">
        <p className="text-[14px] text-white/60">{profile.availability}</p>
        <h2 className="mt-4 font-display text-[clamp(44px,7vw,104px)] font-extrabold leading-[0.92] tracking-[-0.04em]">Get in touch</h2>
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
          <Link to="/classic" className="rounded-full px-3 py-3 text-[14px] text-white/50 hover:text-white">
            Plain version
          </Link>
        </div>
      </div>
    </section>
  )
}
