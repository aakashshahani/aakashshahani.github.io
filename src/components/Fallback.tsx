import { Component, type ReactNode } from 'react'
import { profile, projects, resumes } from '../data/content'

/** If a page cannot be shown at all, what somebody came for is still here. */
export default class Fallback extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidCatch(err: unknown) { console.error(err); document.getElementById('front')?.remove() }
  render() {
    if (!this.state.broken) return this.props.children
    const link = { display: 'inline-block', marginRight: 18, padding: '8px 0', color: '#ffc15a' }
    return (
      <main style={{ minHeight: '100vh', boxSizing: 'border-box', padding: '9vh 6vw', background: '#0a0d13', color: '#fff', font: '18px/1.5 system-ui, sans-serif' }}>
        <h1 style={{ margin: 0, fontSize: 40 }}>{profile.name}</h1>
        <p style={{ margin: '4px 0 18px' }}>{profile.tagline}</p>
        <p>
          <a style={link} href={resumes[0].file}>Resume</a><a style={link} href={`mailto:${profile.email}`}>Email</a>
          <a style={link} href={profile.linkedin}>LinkedIn</a><a style={link} href={profile.github}>GitHub</a>
          <a style={link} href="/">Load the page again</a>
        </p>
        <ul style={{ padding: 0, listStyle: 'none' }}>
          {projects.map((p) => <li key={p.id} style={{ margin: '14px 0' }}><b>{p.name}</b><br />{p.tagline} {(p.demo ?? p.repo) && <a style={link} href={p.demo ?? p.repo}>Open</a>}</li>)}
        </ul>
      </main>
    )
  }
}
