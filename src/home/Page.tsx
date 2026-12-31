import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { profile, resumes } from '../data/content'
import Away from './Away'
import { CITY, h2, link, wide } from './ui'

const MENU = [['/work', 'Work'], ['/about', 'About'], ['/contact', 'Contact']] as const

/** What is around every written page: the menu at the top and how to reach me at the foot. */
export default function Page({ children, foot = true, stage = false, named = false, flush = false }: { children: ReactNode; foot?: boolean; /** the page opens with the bars, and the menu lies on them */ stage?: boolean; /** with my name so large that the menu need not say it too */ named?: boolean; /** nothing between the page and the foot */ flush?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-page text-text">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-page focus:px-4 focus:py-2">Skip to the page</a>
      <Nav stage={stage} named={named} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
      <Foot full={foot} flush={flush} />
    </div>
  )
}

function Nav({ stage, named }: { stage: boolean; named: boolean }) {
  const { pathname } = useLocation(), [over, setOver] = useState(stage), [down, setDown] = useState(false)
  useEffect(() => {
    if (!stage) { setOver(false); return }
    const top = document.querySelector('.stage')
    if (!top) return
    const io = new IntersectionObserver(([e]) => setOver(e.isIntersecting), { rootMargin: '0px 0px -90% 0px' })
    const moved = () => setDown(window.scrollY > 6)
    io.observe(top); addEventListener('scroll', moved, { passive: true }); moved()
    return () => { io.disconnect(); removeEventListener('scroll', moved) }
  }, [stage, pathname])
  const menu = MENU.map(([to, name]) => (
    <NavLink key={to} to={to} className={({ isActive }) => `py-2 ${isActive ? (over ? 'font-semibold underline decoration-flame decoration-2 underline-offset-[7px]' : 'font-semibold text-accent') : over ? 'hover:text-white' : 'hover:text-accent'}`}>{name}</NavLink>
  ))
  return (
    <header className={`sticky top-0 z-30 ${over ? `text-bone ${down ? 'bg-lacquer' : ''}` : 'border-b border-line bg-page'}`}>
      <div className={`${wide} flex h-16 items-center gap-2 sm:gap-3`}>
        <Link to="/" className={`mr-auto whitespace-nowrap font-display text-[18px] tracking-[-0.01em] transition-opacity duration-300 sm:text-[20px] ${named && over && !down ? 'opacity-0 focus-visible:opacity-100' : ''}`}>{profile.name}</Link>
        <nav aria-label="Pages" className="mr-2 hidden items-center gap-7 text-[16px] md:flex">{menu}</nav>
        <Link to={CITY} className={`flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border pl-1 pr-2.5 text-[15px] font-semibold ${over ? 'border-rose/50 hover:border-bone' : 'border-line-strong hover:border-accent hover:text-accent'}`}>
          <img src="/world/hongkong-small.webp" alt="" width={200} height={160} className="h-8 w-8 rounded object-cover sm:w-11" />
          <span><span className="hidden sm:inline">Explore </span>Hong Kong</span>
        </Link>
        <Away href={resumes[0].file} className={`flex h-10 shrink-0 items-center rounded-md px-3 sm:px-4 text-[15px] font-semibold ${over ? 'bg-bone text-lacquer hover:bg-white' : 'bg-accent text-accent-ink hover:bg-accent-deep'}`}>Resume</Away>
      </div>
      <nav aria-label="Pages" className={`${wide} flex gap-7 border-t text-[16px] md:hidden ${over ? 'border-rose/30' : 'border-line'}`}>{menu}</nav>
    </header>
  )
}

function Foot({ full, flush }: { full: boolean; flush: boolean }) {
  const links = [[profile.linkedin, 'LinkedIn'], [profile.github, 'GitHub'], [resumes[0].file, 'Resume']] as const
  return (
    <footer className={`bg-surface ${flush ? '' : 'mt-20'}`}>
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
