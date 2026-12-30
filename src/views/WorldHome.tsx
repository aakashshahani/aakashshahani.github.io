import { Component, lazy, Suspense, useLayoutEffect, useState, type ReactNode } from 'react'
import { profile } from '../data/content'
import { useSeo } from '../lib/useSeo'
import Nav from '../home/Nav'
import Hero from '../home/Hero'
import Work from '../home/Work'
import Experience from '../home/Experience'
import NewYork from '../home/NewYork'
import Contact from '../home/Contact'
import WorkPanel from '../home/WorkPanel'
import { Desk, Journey, Orbit, SatelliteLabels } from '../home/Globe'

// three.js and the textures load in their own chunk, after the text is on screen
const World = lazy(() => import('../world/World'))

/**
 * The front page. It opens on the planet, turning to the places the projects are about. What somebody hiring needs
 * comes next, on a plain page that rises over the planet like a horizon: the work with its measured numbers, then
 * experience. After that the page is on the planet again: the projects in orbit, New York, and the three cities.
 */
export default function WorldHome() {
  useSeo(`${profile.name}: software and ML engineer`, profile.intro)
  useLayoutEffect(() => { document.getElementById('front')?.remove() }, []) // index.html's own copy of the opening
  const [able] = useState(drawable)
  const [wide] = useState(() => window.innerWidth >= 760) // the ring of projects and the laptop need room
  return (
    <div className="relative min-h-screen bg-[#03050a] text-[#e9ecf0]">
      {able && <Quiet><Suspense fallback={null}><World /></Suspense></Quiet>}
      <div className="world-ui pointer-events-none relative z-10">
        <Nav />
        <main>
          <Hero />
          <div className="relative mt-[6vw] pointer-events-auto text-text">
            <Horizon />
            <div data-cover className="relative z-[1] bg-page px-4 pb-20 pt-10 sm:px-8">
              <div className="mx-auto max-w-[1240px]">
                <Work />
                <Experience />
              </div>
            </div>
            <Horizon foot />
          </div>
          {able && wide && <Orbit />}
          {able && <NewYork />}
          <Journey />
          {able && wide && <Desk />}
          <Contact />
        </main>
      </div>
      {able && wide && <SatelliteLabels />}
      <WorkPanel />
    </div>
  )
}

/** The edge of the written part, curved and lit like the edge of the planet. */
function Horizon({ foot = false }: { foot?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 1440 90" preserveAspectRatio="none" className={`block h-[6vw] w-full overflow-visible text-page ${foot ? '-mt-px -scale-y-100' : '-mb-px'}`}>
      <path d="M0 90C400 -30 1040 -30 1440 90Z" fill="currentColor" style={{ filter: 'drop-shadow(0 -3px 10px rgb(90 160 255 / .75))' }} />
    </svg>
  )
}

/** Can this browser draw the planet at all? Without it the page is complete, only without the stops on the planet. */
function drawable() {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

/** If the planet cannot be loaded, the page does without it. */
class Quiet extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() { return this.state.broken ? null : this.props.children }
}
