import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { profile, resumes } from '../data/content'
import Away from './Away'
import { CITY, h2, link, wrap } from './ui'

const MENU = [['/work', 'Work'], ['/about', 'About'], ['/contact', 'Contact']] as const

/** What is around every written page: the menu at the top and how to reach me at the foot. */
export default function Page({ children, foot = true }: { children: ReactNode; foot?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-page text-text">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-page focus:px-4 focus:py-2">Skip to the page</a>
      <Nav />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
      <Foot full={foot} />
    </div>
  )
}

function Nav() {
  const menu = MENU.map(([to, name]) => (
    <NavLink key={to} to={to} className={({ isActive }) => `py-2 ${isActive ? 'font-semibold text-accent' : 'hover:text-accent'}`}>{name}</NavLink>
  ))
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page">
      <div className={`${wrap} flex h-16 items-center gap-2 sm:gap-3`}>
        <Link to="/" className="mr-auto whitespace-nowrap font-display text-[18px] sm:text-[20px] tracking-[-0.01em]">{profile.name}</Link>
        <nav aria-label="Pages" className="mr-2 hidden items-center gap-7 text-[16px] md:flex">{menu}</nav>
        <Link to={CITY} className="flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-line-strong pl-1 pr-2.5 text-[15px] font-semibold hover:border-accent hover:text-accent">
          <img src="/world/hongkong-small.webp" alt="" width={200} height={160} className="h-8 w-8 rounded object-cover sm:w-11" />
          <span><span className="hidden sm:inline">Explore </span>Hong Kong</span>
        </Link>
        <Away href={resumes[0].file} className="flex h-10 shrink-0 items-center rounded-md bg-accent px-3 sm:px-4 text-[15px] font-semibold text-accent-ink hover:bg-accent-deep">Resume</Away>
      </div>
      <nav aria-label="Pages" className={`${wrap} flex gap-7 border-t border-line text-[16px] md:hidden`}>{menu}</nav>
    </header>
  )
}

function Foot({ full }: { full: boolean }) {
  const links = [[profile.linkedin, 'LinkedIn'], [profile.github, 'GitHub'], [resumes[0].file, 'Resume']] as const
  return (
    <footer className="mt-24 bg-surface">
      <div className={`${wrap} ${full ? 'grid gap-x-16 gap-y-8 py-16 lg:grid-cols-[1.3fr_1fr] lg:items-end' : 'py-8'}`}>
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
