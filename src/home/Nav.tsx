import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { profile, resumes } from '../data/content'
import { CITY } from './ui'

const SECTIONS = [['#work', 'Work'], ['#experience', 'Experience'], ['#journey', 'Journey'], ['#contact', 'Contact']]

export default function Nav() {
  // once the page scrolls, text passes under the header, so it gets a backing
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header className={`pointer-events-auto fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-1.5 px-4 text-white transition-colors duration-200 sm:px-8 ${scrolled ? 'bg-[#03050a]/95' : ''}`}>
      <a href="#top" className="mr-auto whitespace-nowrap font-display text-[16px] font-bold tracking-tight sm:text-[17px]">{profile.name}</a>
      <nav aria-label="Sections" className="hidden items-center text-[15px] text-white/80 md:flex">
        {SECTIONS.map(([href, label]) => <a key={href} href={href} className="px-3 py-2 hover:text-white">{label}</a>)}
      </nav>
      <Link to={CITY} className="flex h-10 items-center gap-2.5 whitespace-nowrap rounded-full border border-white/25 bg-[#03050a]/60 pl-1 pr-3.5 text-[14.5px] font-semibold hover:border-white/60 md:ml-2">
        <img src="/world/hongkong-small.webp" alt="" width={100} height={80} className="h-8 w-8 rounded-full object-cover sm:w-10" />
        <span><span className="hidden sm:inline">Explore </span>Hong Kong</span>
      </Link>
      <a href={resumes[0].file} target="_blank" rel="noreferrer" className="flex h-10 items-center rounded-full bg-white px-4 text-[14.5px] font-semibold text-[#05070b] hover:bg-white/85">Resume</a>
    </header>
  )
}
