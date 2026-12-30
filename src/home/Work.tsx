import { Link } from 'react-router-dom'
import { projects, type Project } from '../data/content'
import { PLAIN } from '../data/plain'
import { selection } from '../world/select'
import Away from './Away'
import { LEAD, underlined } from './ui'
import Clip from './Clip'

/** The four that are shown large, strongest first. */
const LARGE = ['tickforge', 'highwater', 'splatforge', 'scholarlens']

export default function Work() {
  const large = LARGE.map((id) => projects.find((p) => p.id === id)!), rest = projects.filter((p) => !LARGE.includes(p.id))
  return (
    <section id="work" className="scroll-mt-20">
      <h2 className="font-display text-[clamp(40px,5.4vw,76px)] font-extrabold leading-none tracking-[-0.04em]">Work</h2>
      <p className="mt-4 max-w-[56ch] text-[18px] leading-relaxed text-dim">All of it is running online or can be read on GitHub. The films are recordings of the live sites.</p>
      {large.map((p) => <Large key={p.id} p={p} />)}
      <h3 className="mt-24 font-display text-[clamp(26px,2.8vw,38px)] font-bold tracking-[-0.03em]">Seven more</h3>
      <ul className="mt-5 border-t border-line">
        {rest.map((p) => <Row key={p.id} p={p} />)}
      </ul>
    </section>
  )
}

function Large({ p }: { p: Project }) {
  return (
    <article className="mt-16 grid items-center gap-x-12 gap-y-6 first-of-type:mt-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <Clip src={`/station/live/${p.id}.mp4`} poster={`/station/live/${p.id}.webp`} label={`${p.name}, recorded from the live site`} className="aspect-video rounded-xl" />
      <div>
        <h3 className="font-display text-[clamp(32px,3.4vw,48px)] font-extrabold leading-none tracking-[-0.035em]">{p.name}</h3>
        <p className="mt-3 max-w-[40ch] text-[19px] leading-snug">{p.tagline}</p>
        <dl className="mt-6">
          {p.metrics.map((m) => (
            <div key={m.label} className="grid grid-cols-[minmax(92px,auto)_1fr] items-baseline gap-4 border-t border-line py-2.5">
              <dt className="order-2 text-[15px] leading-snug text-dim">{PLAIN[m.label] ?? m.label}</dt>
              <dd className="tnum order-1 font-display text-[21px] font-bold tracking-tight">{m.value}</dd>
            </div>
          ))}
        </dl>
        <Links p={p} main />
      </div>
    </article>
  )
}

function Row({ p }: { p: Project }) {
  const m = p.metrics[LEAD[p.id] ?? 0]
  return (
    <li className="grid items-center gap-x-6 gap-y-3 border-b border-line py-5 sm:grid-cols-[128px_1fr] lg:grid-cols-[128px_minmax(0,1.2fr)_minmax(0,1fr)_auto]">
      <img src={`/station/live/small/${p.id}.webp`} alt="" loading="lazy" width={256} height={144} className="hidden aspect-video w-full rounded-md bg-surface object-cover sm:block" />
      <div>
        <h4 className="font-display text-[22px] font-bold leading-tight tracking-tight">{p.name}</h4>
        <p className="mt-0.5 max-w-[46ch] text-[16px] leading-snug text-dim">{p.tagline}</p>
      </div>
      <p className="tnum text-[15px] leading-snug text-dim sm:col-start-2 lg:col-start-auto"><b className="font-semibold text-text">{m.value}</b> {PLAIN[m.label] ?? m.label}</p>
      <div className="sm:col-start-2 lg:col-start-auto"><Links p={p} /></div>
    </li>
  )
}

function Links({ p, main }: { p: Project; main?: boolean }) {
  const quiet = `${underlined} py-1`
  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 text-[15.5px] ${main ? 'mt-6' : ''}`}>
      {p.demo && <Away href={p.demo} className={main ? 'rounded-full bg-text px-5 py-2.5 font-semibold text-page hover:opacity-85' : quiet}>{main ? 'Open the site' : 'Site'}</Away>}
      {main && <button type="button" onClick={() => selection.open(p.id)} className={quiet}>Try it here</button>}
      <Link to={`/work/${p.id}`} className={quiet}>How it works</Link>
      {p.repo && <Away href={p.repo} className={quiet}>Code</Away>}
    </div>
  )
}
