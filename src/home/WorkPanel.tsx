import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { projects } from '../data/content'
import { PLAIN } from '../data/plain'
import { selection, useSelected } from '../world/select'
import LiveTile from '../live/LiveTile'
import { glass } from './ui'

/** The open project: its live demo plus the facts, docked at the side (a sheet on phones). */
export default function WorkPanel() {
  const id = useSelected()
  const p = projects.find((x) => x.id === id)
  useEffect(() => {
    if (!p) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && selection.open(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [p])
  // move the keyboard into the panel when it opens, and back to where it was when it closes
  const closeBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!id) return
    const from = document.activeElement as HTMLElement | null
    closeBtn.current?.focus({ preventScroll: true })
    return () => from?.focus?.({ preventScroll: true })
  }, [id])
  if (!p) return null
  return (
    <aside
      role="dialog"
      aria-label={p.name}
      className={`${glass} !bg-[#070b12]/97 text-[#e9ecf0] fixed inset-x-3 bottom-3 z-40 max-h-[82svh] overflow-y-auto p-5 sm:p-6 md:inset-x-auto md:right-6 md:top-24 md:bottom-6 md:w-[min(560px,44vw)]`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-[30px] font-extrabold leading-none tracking-[-0.03em]">{p.name}</h2>
          <p className="mt-2 text-[15.5px] leading-snug text-white/75">{p.tagline}</p>
        </div>
        <button ref={closeBtn} type="button" onClick={() => selection.open(null)} className="rounded-full border border-white/15 px-3 py-1.5 text-[13px] text-white/70 hover:bg-white/10">
          Close
        </button>
      </div>
      <LiveTile key={p.id} id={p.id} className="mt-5 h-[300px] w-full overflow-hidden" />
      <p className="mt-5 text-[15px] leading-relaxed text-white/80">{p.blurb}</p>
      <dl className="mt-5 grid grid-cols-2 gap-3">
        {p.metrics.slice(0, 4).map((m) => (
          <div key={m.label} className="rounded-xl border border-white/10 p-3">
            <dt className="tnum font-display text-[20px] font-bold text-[#ffb35c]">{m.value}</dt>
            <dd className="text-[13px] leading-snug text-white/60">{PLAIN[m.label] ?? m.label}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2 text-[14px]">
        {p.demo && (
          <a href={p.demo} target="_blank" rel="noreferrer" className="rounded-full bg-white px-4 py-2 font-semibold text-[#05070b] hover:bg-white/90">
            Open the full site
          </a>
        )}
        <Link to={`/work/${p.id}`} className="rounded-full border border-white/15 px-4 py-2 text-white/80 hover:bg-white/10">
          How it works
        </Link>
        {p.feature && (
          <a href={p.feature.href} target="_blank" rel="noreferrer" className="rounded-full border border-white/15 px-4 py-2 text-white/80 hover:bg-white/10">
            {p.feature.label}
          </a>
        )}
        {p.repo && (
          <a href={p.repo} target="_blank" rel="noreferrer" className="rounded-full border border-white/15 px-4 py-2 text-white/80 hover:bg-white/10">
            Code
          </a>
        )}
      </div>
    </aside>
  )
}
