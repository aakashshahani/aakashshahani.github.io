import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { experience, profile, projects, resumes } from '../data/content'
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

/** The big screen in the train: the project itself and nothing else. */
export function Screen({ s }: { s: Station }) {
  return (
    <div className="st-screen">
      <LiveTile id={s.id} className="st-live" />
    </div>
  )
}

/** Under the screen, like a film's caption: what this is, and where to go from here. */
export function Caption({ s, next, onNext, onMap }: { s: Station; next: Station; onNext: () => void; onMap: () => void }) {
  const p = projects.find((x) => x.id === s.id)!
  return (
    <section className="st-cap" style={paint(LINES[s.line].color)} aria-labelledby="st-title">
      <div className="what">
        <h2 id="st-title" tabIndex={-1}>{p.name} <span className="stop"><span lang="zh-Hant">{s.zh}</span> {s.en}</span></h2>
        <p>
          {p.tagline}{' '}
          {p.demo && <Out href={p.demo}>Full site</Out>}
          {p.repo && <Out href={p.repo}>Code</Out>}
        </p>
      </div>
      <button onClick={onMap}>Map</button>
      <button className="nx" onClick={onNext}>Next stop: {next.project}</button>
    </section>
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
        {Object.values(LINES).map((l) => (
          <section key={l.id} style={paint(l.color)} className="line" aria-label={l.en}>
            <ul>
              {STATIONS.filter((s) => s.line === l.id).map((s) => {
                const p = projects.find((x) => x.id === s.id)!
                return (
                  <li key={s.id}>
                    <h2>{p.name} <span><span lang="zh-Hant">{s.zh}</span> {s.en}</span></h2>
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
