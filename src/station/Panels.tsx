import { useEffect, useRef, type ReactNode } from 'react'
import { currentWork, education, experience, profile, projects, publications, resumes, skills, story } from '../data/content'
import LiveTile from '../live/LiveTile'
import { LINES, STATIONS, type Station } from './data'

const ink = (s: Station) => ({ '--line-c': LINES[s.line].color }) as React.CSSProperties

function Links({ children }: { children: ReactNode }) {
  return <p className="st-links">{children}</p>
}
const Out = ({ href, children, main }: { href: string; children: ReactNode; main?: boolean }) => (
  <a href={href} target="_blank" rel="noreferrer" className={main ? 'main' : ''}>{children}</a>
)

/** What the big screen in the train shows for a station. */
export function Screen({ s }: { s: Station }) {
  return (
    <article className="st-screen" style={ink(s)} aria-labelledby="st-title">
      <header>
        <span className="st-dot" />
        <span className="zh" lang="zh-Hant">{s.zh}</span>
        <h2 id="st-title" tabIndex={-1}>{s.kind === 'project' ? projects.find((p) => p.id === s.id)!.name : s.en}</h2>
        <span className="st-line">{LINES[s.line].en}</span>
      </header>
      {s.kind === 'project' ? <ProjectBody id={s.id} /> : <CityBody id={s.id} />}
    </article>
  )
}

function ProjectBody({ id }: { id: string }) {
  const p = projects.find((x) => x.id === id)!
  return (
    <div className="st-body two">
      <LiveTile id={id} className="st-live" />
      <div className="st-text" data-lenis-prevent>
        <p className="lead">{p.tagline}</p>
        <p>{p.blurb}</p>
        <dl>
          {p.metrics.slice(0, 3).map((m) => (
            <div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>
          ))}
        </dl>
        <p className="stack">{p.stack.join(', ')}</p>
        <Links>
          {p.demo && <Out href={p.demo} main>Open the live site</Out>}
          {p.feature && <Out href={p.feature.href}>{p.feature.label}</Out>}
          <a href={`/work/${id}`}>Read how it works</a>
          {p.repo && <Out href={p.repo}>Code</Out>}
        </Links>
      </div>
    </div>
  )
}

function Job({ i }: { i: number }) {
  const x = experience[i]
  return (
    <section>
      <h3>{x.role}</h3>
      <p className="where">{x.org}. {x.period}</p>
      <ul>{x.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
    </section>
  )
}

function CityBody({ id }: { id: string }) {
  if (id === 'tampa')
    return (
      <div className="st-body cols" data-lenis-prevent>
        <div><p className="lead">{story.stops[2].note}</p><Job i={0} /><Job i={1} /></div>
        <div>
          <section>
            <h3>{education.degree}</h3>
            <p className="where">{education.school}. {education.period}</p>
          </section>
          <section>
            <h3>Paper under review</h3>
            <p className="where">{publications[0].title}. {publications[0].authors}. {publications[0].venue}</p>
            <p>{currentWork.blurb}</p>
          </section>
          <section>
            <h3>Hiring?</h3>
            <p>{profile.availability}</p>
            <Links>
              <a className="main" href={`mailto:${profile.email}`}>Email me</a>
              <Out href={resumes[0].file}>Resume</Out>
              <Out href={profile.linkedin}>LinkedIn</Out>
              <Out href={profile.github}>GitHub</Out>
            </Links>
          </section>
        </div>
      </div>
    )
  const hk = id === 'hongkong'
  return (
    <div className="st-body city">
      <p className="big">{story.stops[hk ? 0 : 1].note}</p>
      {hk ? (
        <>
          <p>This station is modelled on the ones I grew up with: a different colour of tile at every stop, the name in big letters on the columns, and a train every couple of minutes.</p>
          <ul className="langs" aria-label="Languages I speak">
            {story.languages.map((l) => <li key={l.name}><b>{l.native}</b>{l.native !== l.name && <span>{l.name}</span>}</li>)}
          </ul>
        </>
      ) : (
        <p>{story.narrative}</p>
      )}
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
            <p>{profile.intro}</p>
          </div>
          {onClose && <button onClick={onClose}>Back to the station</button>}
        </div>
        {Object.values(LINES).filter((l) => l.id !== 'airport').map((l) => (
          <section key={l.id} style={{ '--line-c': l.color } as React.CSSProperties} className="line">
            <h2><span lang="zh-Hant">{l.zh}</span> {l.en}</h2>
            <ul>
              {STATIONS.filter((s) => s.line === l.id).map((s) => {
                const p = projects.find((x) => x.id === s.id)!
                return (
                  <li key={s.id}>
                    <h3><span className="zh" lang="zh-Hant">{s.zh}</span> {p.name}</h3>
                    <p>{p.tagline}</p>
                    <p className="num"><b>{p.metrics[0].value}</b> {p.metrics[0].label}</p>
                    <Links>
                      {onRide && <button onClick={() => onRide(s.id)}>Ride there</button>}
                      {p.demo && <Out href={p.demo}>Live site</Out>}
                      <a href={`/work/${s.id}`}>How it works</a>
                      {p.repo && <Out href={p.repo}>Code</Out>}
                    </Links>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        <div className="cv">
          <div><h2>Experience</h2><Job i={0} /><Job i={1} /></div>
          <div>
            <h2>Education</h2>
            <h3>{education.degree}</h3>
            <p className="where">{education.school}. {education.period}</p>
            <h2>Tools</h2>
            {skills.map((g) => <p key={g.group}><b>{g.group}:</b> {g.items.join(', ')}</p>)}
            <h2>Contact</h2>
            <p>{profile.availability}</p>
            <Links>
              <a href={`mailto:${profile.email}`}>{profile.email}</a>
              <Out href={resumes[0].file}>Resume</Out>
              <Out href={profile.linkedin}>LinkedIn</Out>
              <Out href={profile.github}>GitHub</Out>
            </Links>
          </div>
        </div>
      </div>
    </div>
  )
}
