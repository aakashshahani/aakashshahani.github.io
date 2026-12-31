import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { profile, resumes } from '../data/content'
import { flight } from '../stage/flight'
import { settings, useStill, useTheme } from '../stage/settings'
import { ground, numbers, tint } from '../stage/tints'
import Away from './Away'
import { CITY, h2, link, wide } from './ui'

const MENU = [['/work', 'Work'], ['/about', 'About'], ['/contact', 'Contact']] as const

/** What is around every written page: the menu at the top and how to reach me at the foot. `tint` is whose color the ground has a little of. */
export default function Page({ children, tint: id = 'globe', foot = true, named = false, flush = false }: { children: ReactNode; tint?: string; foot?: boolean; /** with my name so large that the menu need not say it too */ named?: boolean; /** nothing between the page and the foot */ flush?: boolean }) {
  const page = useRef<HTMLElement>(null), theme = useTheme()
  useLayoutEffect(() => {
    const color = tint(id, theme)
    ground.now = numbers(color); document.documentElement.style.setProperty('--page', color); document.querySelector('meta[name=theme-color]')?.setAttribute('content', color)
  }, [id, theme])
  // the bars take the words from the page that goes to the one that comes
  useLayoutEffect(() => { const p = page.current!; flight.enter?.(p); return () => flight.leave?.(p) }, [])
  return (
    <div className="flex min-h-screen flex-col text-text">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-page focus:px-4 focus:py-2">Skip to the page</a>
      <Nav named={named} />
      <main id="main" ref={page} tabIndex={-1} className="flex-1 outline-none">{children}</main>
      <Foot full={foot} flush={flush} />
    </div>
  )
}

function Nav({ named }: { named: boolean }) {
  const [down, setDown] = useState(false)
  useEffect(() => {
    const moved = () => { const d = window.scrollY > 8; setDown(d); document.documentElement.classList.toggle('down', d) }
    addEventListener('scroll', moved, { passive: true }); moved()
    return () => removeEventListener('scroll', moved)
  }, [])
  return (
    <>
      <header className={`sticky top-0 z-30 border-b transition-colors duration-300 ${down ? 'border-line bg-page' : 'border-transparent bg-[linear-gradient(var(--page)_35%,transparent)]'}`}>
        <div className={`${wide} flex h-16 items-center gap-1.5 min-[375px]:gap-2 sm:gap-3`}>
          <Link to="/" className={`mr-auto whitespace-nowrap font-display text-[17px] min-[375px]:text-[18px] tracking-[-0.01em] transition-opacity duration-300 sm:text-[20px] ${named && !down ? 'opacity-0 focus-visible:opacity-100' : ''}`}>{profile.name}</Link>
          <nav aria-label="Pages" className="relative mr-2 hidden items-center gap-7 text-[16px] lg:flex"><Menu id="wide" /></nav>
          <div className="mr-1 hidden gap-5 border-l border-line pl-6 text-[16px] md:flex"><Switches /></div>
          <Link to={CITY} className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line-strong pl-1 pr-2 sm:gap-2 sm:pr-2.5 text-[15px] font-semibold hover:border-accent hover:text-accent">
            <img src="/world/hongkong-small.webp" alt="" width={200} height={160} className="h-8 w-8 rounded object-cover sm:w-11" />
            <span><span className="hidden sm:inline">Explore </span>Hong Kong</span>
          </Link>
          <Away href={resumes[0].file} className="flex h-10 shrink-0 items-center rounded-md bg-solid px-2.5 text-[15px] font-semibold text-solid-ink hover:bg-solid-over sm:px-4">Resume</Away>
        </div>
      </header>
      <nav aria-label="Pages" className={`${wide} relative z-[3] flex items-center gap-5 text-[16px] sm:gap-7 lg:hidden`}><Menu id="narrow" /><span className="ml-auto flex gap-4 md:hidden"><Switches /></span></nav>
    </>
  )
}

/** The three pages, and a bar under the open one, which goes there from under the one before. */
const mark: Record<string, [left: number, width: number]> = {}
function Menu({ id }: { id: string }) {
  const bar = useRef<HTMLSpanElement>(null), { pathname } = useLocation()
  useLayoutEffect(() => {
    const b = bar.current!, on = b.parentElement!.querySelector<HTMLElement>('[data-page].active'), put = ([left, width]: [number, number]) => { b.style.transform = `translateX(${left}px) scaleX(${width / 100})` }
    if (!on?.offsetWidth) { b.style.opacity = '0'; delete mark[id]; return }
    const to: [number, number] = [on.offsetLeft, on.offsetWidth], from = mark[id]; mark[id] = to; b.style.opacity = '1'
    b.style.transition = 'none'; put(from ?? [to[0], 0]); void b.offsetWidth; b.style.transition = ''; put(to)
  }, [id, pathname])
  return <>{MENU.map(([to, name]) => <NavLink key={to} to={to} data-page className={({ isActive }) => `py-2 ${isActive ? 'active font-semibold' : 'hover:text-accent'}`}>{name}</NavLink>)}<span ref={bar} aria-hidden className="absolute bottom-0.5 left-0 h-[2px] w-[100px] origin-left bg-flame transition-transform duration-500 ease-out motion-reduce:transition-none" /></>
}

/** Each says what it will do. */
function Switches() {
  const theme = useTheme(), still = useStill(), to = theme === 'dark' ? 'light' : 'dark'
  const look = 'whitespace-nowrap py-2 text-dim hover:text-accent'
  return (
    <>
      <button type="button" onClick={() => settings.setTheme(to)} aria-label={`Change to ${to} colors`} className={look}>{to === 'light' ? 'Light' : 'Dark'}</button>
      <button type="button" onClick={() => settings.setStill(!still)} aria-label={still ? 'Let the pictures move' : 'Stop all motion'} className={look}>{still ? 'Motion' : 'Still'}</button>
    </>
  )
}

function Foot({ full, flush }: { full: boolean; flush: boolean }) {
  const links = [[profile.linkedin, 'LinkedIn'], [profile.github, 'GitHub'], [resumes[0].file, 'Resume']] as const
  return (
    <footer className={`relative z-[3] border-t border-line bg-page ${flush ? '' : 'mt-20'}`}>
      <div className={`${wide} ${full ? 'grid gap-x-16 gap-y-8 py-12 lg:grid-cols-[1.3fr_1fr] lg:items-end' : 'py-8'}`}>
        {full && (
          <div>
            <h2 className={h2}>Contact</h2>
            <p className="mt-4 max-w-[54ch] text-[18px] leading-relaxed text-dim">{profile.availability}</p>
          </div>
        )}
        <div className={full ? 'lg:text-right' : 'flex flex-wrap items-center gap-x-6 gap-y-2'}>
          <a href={`mailto:${profile.email}`} className={`${link} break-all ${full ? 'text-[20px] font-semibold' : ''}`}>{profile.email}</a>
          <p className={`flex flex-wrap gap-x-6 gap-y-2 ${full ? 'mt-4 lg:justify-end' : ''}`}>{links.map(([href, name]) => <Away key={name} href={href} className={link}>{name}</Away>)}</p>
        </div>
      </div>
    </footer>
  )
}
