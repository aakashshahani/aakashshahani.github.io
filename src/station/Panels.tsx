import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { experience, profile, projects, publications, resumes, story } from '../data/content'
import LiveTile from '../live/LiveTile'
import { LINES, STATIONS, type Station } from './data'

const paint = (color: string) => ({ '--line-c': color }) as CSSProperties

const Out = ({ href, children, main }: { href: string; children: ReactNode; main?: boolean }) => (
  <a href={href} target="_blank" rel="noreferrer" className={main ? 'main' : ''}>{children}</a>
)
const Reach = () => (
  <p className="st-links">
    <a className="main" href={`mailto:${profile.email}`}>Email me</a>
    <Out href={resumes[0].file}>Resume</Out>
    <Out href={profile.linkedin}>LinkedIn</Out>
    <Out href={profile.github}>GitHub</Out>
  </p>
)

/** What the big screen in the train shows: the project running, one sentence, and a way in. */
export function Screen({ s, next, onNext, onMap }: { s: Station; next: Station; onNext: () => void; onMap: () => void }) {
  const p = projects.find((x) => x.id === s.id)
  return (
    <article className="st-screen" style={paint(LINES[s.line].color)} aria-labelledby="st-title">
      <header>
        <span className="zh" lang="zh-Hant">{s.zh}</span>
        <h2 id="st-title" tabIndex={-1}>{p ? p.name : s.en}</h2>
        <button onClick={onMap}>Map</button>
        <button className="nx" onClick={onNext}>Next stop: {next.en}</button>
      </header>
      {p ? (
        <>
          <LiveTile id={p.id} className="st-live" />
          <footer>
            <p>{p.tagline}</p>
            <div className="st-links">
              {p.demo ? <Out href={p.demo} main>Open it</Out> : <a className="main" href={`/work/${p.id}`}>How it works</a>}
              {p.repo && <Out href={p.repo}>Code</Out>}
            </div>
          </footer>
        </>
      ) : (
        <City id={s.id} />
      )}
    </article>
  )
}

function City({ id }: { id: string }) {
  if (id === 'hongkong')
    return (
      <div className="st-city">
        <p>{story.stops[0].note}</p>
        <ul aria-label="Languages I speak">
          {story.languages.map((l) => <li key={l.name}>{l.native}</li>)}
        </ul>
      </div>
    )
  if (id === 'hyderabad') return <div className="st-city"><p>{story.stops[1].note}</p></div>
  return (
    <div className="st-city">
      <p>{story.stops[2].note}</p>
      <p className="small">I have a paper under review at {publications[0].venue}. I am looking for my next role.</p>
      <Reach />
    </div>
  )
}

/** Everything on one page, for people in a hurry and for browsers without 3D. */
export function Directory({ onRide, onClose }: { onRide?: (id: string) => void; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (onClose) ref.current?.focus() }, [onClose])
  return (
    <div className="st-dir" ref={ref} tabIndex={-1} role={onClose ? 'dialog' : undefined} aria-label="All projects" data-lenis-prevent onKeyDown={(e) => { if (e.key === 'Escape') onClose?.() }}>
      <div className="inner">
        <div className="top">
          <div>
            <p className="name">{profile.name}</p>
            <p>{profile.tagline}</p>
          </div>
          {onClose && <button onClick={onClose}>Back to the station</button>}
        </div>
        <Reach />
        {Object.values(LINES).filter((l) => l.id !== 'airport').map((l) => (
          <section key={l.id} style={paint(l.color)} className="line" aria-label={l.en}>
            <ul>
              {STATIONS.filter((s) => s.line === l.id).map((s) => {
                const p = projects.find((x) => x.id === s.id)!
                return (
                  <li key={s.id}>
                    <h2>{p.name} <span lang="zh-Hant">{s.zh}</span></h2>
                    <p>{p.tagline}</p>
                    <p className="st-links">
                      {onRide && <button onClick={() => onRide(s.id)}>Ride there</button>}
                      {p.demo && <Out href={p.demo}>Open it</Out>}
                      <a href={`/work/${s.id}`}>How it works</a>
                    </p>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        <section id="experience" className="cv" aria-label="Experience">
          {experience.map((x) => <p key={x.role}><b>{x.role}</b>, {x.org}. {x.period}</p>)}
        </section>
      </div>
    </div>
  )
}
