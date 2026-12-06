import { Link, useParams } from 'react-router-dom'
import { projects, profile, breaks } from '../data/content'
import { useSeo } from '../lib/useSeo'
import ResumeButton from '../components/ResumeButton'
import SocialLinks from '../components/SocialLinks'
import NotFound from '../components/NotFound'
import LiveTile from '../live/LiveTile'
import { ArrowLeft, ArrowRight, GitHubIcon } from '../components/Icons'

export default function CaseStudy() {
  const { id } = useParams()
  const idx = projects.findIndex((p) => p.id === id)
  const p = projects[idx]

  useSeo(p ? `${p.name}: ${p.tagline}` : `Not found: ${profile.name}`, p?.blurb)

  if (!p) return <NotFound />
  const next = projects[(idx + 1) % projects.length]
  const broke = breaks.find((b) => b.id === p.id)

  return (
    <main className="min-h-screen bg-page text-text">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-line/70 bg-page/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/#work" className="inline-flex items-center gap-2 text-[14px] text-dim hover:text-text">
            <ArrowLeft width={16} height={16} /> All nine projects
          </Link>
          <ResumeButton />
        </div>
      </header>

      <div className="mx-auto max-w-[1120px] px-4 pt-28 sm:px-6 md:pt-32">
        <p className="text-[14px] text-faint">{p.period}</p>
        <h1 className="mt-2 font-display text-[clamp(48px,8vw,104px)] font-extrabold leading-[0.92] tracking-[-0.035em]">
          {p.name}
        </h1>
        <p className="mt-4 max-w-[46ch] text-[21px] leading-snug text-dim">{p.tagline}</p>

        <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-line pt-6">
          {p.metrics.map((m) => (
            <div key={m.label}>
              <dt className="sr-only">{m.label}</dt>
              <dd className="tnum font-display text-[clamp(26px,4vw,44px)] font-extrabold leading-none tracking-tight">
                {m.value}
              </dd>
              <dd className="mt-1.5 text-[13.5px] leading-snug text-dim">{m.label}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 grid">
          <LiveTile id={p.id} className="h-[480px] sm:h-[560px]" />
        </div>

        <section className="mt-16 grid gap-6 md:grid-cols-[220px_1fr]">
          <h2 className="font-display text-[22px] font-bold tracking-tight">What it is</h2>
          <p className="max-w-[64ch] text-[19px] leading-relaxed">{p.blurb}</p>
        </section>

        <section className="mt-14 grid gap-6 md:grid-cols-[220px_1fr]">
          <h2 className="font-display text-[22px] font-bold tracking-tight">What I built</h2>
          <ul className="max-w-[70ch] space-y-4">
            {p.highlights.map((h) => (
              <li key={h} className="border-l-2 border-line-strong pl-4 text-[16px] leading-relaxed text-dim">
                {h}
              </li>
            ))}
          </ul>
        </section>

        {broke && (
          <section className="mt-14 grid gap-6 md:grid-cols-[220px_1fr]">
            <h2 className="font-display text-[22px] font-bold tracking-tight">What I got wrong</h2>
            <div className="max-w-[70ch] rounded-xl border border-line bg-surface p-5">
              <dl className="space-y-4 text-[16px] leading-relaxed">
                <div>
                  <dt className="text-[13px] text-faint">What I believed</dt>
                  <dd className="text-dim">{broke.believed}</dd>
                </div>
                <div>
                  <dt className="text-[13px] text-faint">What I found</dt>
                  <dd>{broke.found}</dd>
                </div>
                <div>
                  <dt className="text-[13px] text-faint">What changed</dt>
                  <dd className="text-dim">{broke.after}</dd>
                </div>
              </dl>
            </div>
          </section>
        )}

        <section className="mt-14 grid gap-6 md:grid-cols-[220px_1fr]">
          <h2 className="font-display text-[22px] font-bold tracking-tight">Built with</h2>
          <div>
            <p className="max-w-[70ch] text-[16px] leading-relaxed text-dim">{p.stack.join(', ')}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {p.demo && (
                <a
                  href={p.demo}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full bg-accent px-5 py-2.5 text-[14px] font-semibold text-accent-ink hover:opacity-90"
                >
                  Open the live site ↗
                </a>
              )}
              {p.repo && (
                <a
                  href={p.repo}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-[14px] font-semibold hover:border-line-strong"
                >
                  <GitHubIcon width={16} height={16} /> Read the code
                </a>
              )}
            </div>
          </div>
        </section>

        <footer className="mt-24 border-t border-line pb-16 pt-10">
          <p className="text-[14px] text-faint">Next project</p>
          <Link to={`/work/${next.id}`} className="group mt-2 inline-flex items-center gap-4">
            <span className="font-display text-[clamp(36px,6vw,64px)] font-extrabold tracking-[-0.03em] group-hover:underline group-hover:underline-offset-8">
              {next.name}
            </span>
            <ArrowRight width={28} height={28} className="text-dim transition-transform group-hover:translate-x-2" />
          </Link>
          <p className="mt-1 text-dim">{next.tagline}</p>
          <div className="mt-12">
            <SocialLinks />
          </div>
        </footer>
      </div>
    </main>
  )
}
