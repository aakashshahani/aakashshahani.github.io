import { useEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { Project } from '../data/content'
import { PAGES } from '../data/pages'
import { PLAIN } from '../data/plain'
import { inOrder } from '../stage/order'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { CREDIT, LEAD } from './ui'

type Wide = 'half' | 'third' | 'full'
/** The ground of each, and how much of a row it takes: 5 + 7, 4 + 4 + 4 or all of it. */
const HOW: Record<string, { span: string; wide: Wide; ground: string; dark: boolean; /** how much of its place the picture takes: over 1 it may run off the edge */ k: number; /** and where it stands, in % of its place to the right and down, clear of the words */ x: number; y: number }> = {
  tickforge: { span: 'lg:col-span-7', wide: 'half', ground: '#5A0B1C', dark: true, k: 1.28, x: 7, y: 9 },
  highwater: { span: 'lg:col-span-5', wide: 'half', ground: '#D3E9EE', dark: false, k: 1.12, x: 9, y: 10 },
  splatforge: { span: 'lg:col-span-5', wide: 'half', ground: '#F0512F', dark: false, k: 1.25, x: 3, y: 5 },
  scholarlens: { span: 'lg:col-span-7', wide: 'half', ground: '#1C0E12', dark: true, k: 1.2, x: 8, y: 5 },
  proteinbind: { span: 'lg:col-span-4', wide: 'third', ground: '#D3E9EE', dark: false, k: 1.08, x: 0, y: 2 },
  jobhunt: { span: 'lg:col-span-4', wide: 'third', ground: '#5A0B1C', dark: true, k: 1.2, x: 0, y: 4 },
  pokersim: { span: 'lg:col-span-4', wide: 'third', ground: '#F3E6E0', dark: false, k: 1.02, x: 0, y: 7 },
  hongkong: { span: 'lg:col-span-12', wide: 'full', ground: '#8A1A30', dark: true, k: 1.28, x: 2, y: 5 },
  urbanflow: { span: 'lg:col-span-7', wide: 'half', ground: '#D3E9EE', dark: false, k: 1.2, x: 15, y: 8 },
  tradepulse: { span: 'lg:col-span-5', wide: 'half', ground: '#1C0E12', dark: true, k: 1.08, x: 2, y: 7 },
  fraudguard: { span: 'lg:col-span-4', wide: 'third', ground: '#F3E6E0', dark: false, k: 1.12, x: 1, y: 1 },
  newsrec: { span: 'lg:col-span-4', wide: 'third', ground: '#5A0B1C', dark: true, k: 1.12, x: 0, y: 2 },
  'agent-review-skills': { span: 'lg:col-span-4', wide: 'third', ground: '#D3E9EE', dark: false, k: 1.05, x: 0, y: 5 },
}

/** All the projects as one wall of colour. Each picture is made of the project's own data, and moves when it is pointed at. */
export default function Wall() {
  const reduced = usePrefersReducedMotion(), wall = useRef<HTMLUListElement>(null)
  // with a finger nothing is pointed at: the picture nearest to the middle of the screen moves
  useEffect(() => {
    if (reduced || !matchMedia('(hover: none)').matches) return
    let t = 0
    const look = () => {
      window.clearTimeout(t)
      t = window.setTimeout(async () => {
        const live = await import('../stage/live'), mid = innerHeight / 2
        const near = [...wall.current!.querySelectorAll<HTMLElement>('[data-shape]')].map((b) => { const r = b.getBoundingClientRect(); return { b, d: Math.abs(r.top + r.height / 2 - mid) } }).sort((x, y) => x.d - y.d)[0]
        if (near.d < innerHeight * 0.4) live.wake(near.b, near.b.dataset.shape!, near.b.dataset.ground!, Number(near.b.dataset.k)); else live.rest()
      }, 220)
    }
    addEventListener('scroll', look, { passive: true })
    return () => { window.clearTimeout(t); removeEventListener('scroll', look) }
  }, [reduced])
  useEffect(() => () => { import('../stage/live').then((l) => l.rest()) }, [])
  return <ul ref={wall} className="grid md:grid-cols-2 lg:grid-cols-12">{inOrder.map((p) => <Tile key={p.id} p={p} still={reduced} />)}</ul>
}

function Tile({ p, still }: { p: Project; still: boolean }) {
  const { span, wide, ground, dark, k, x, y } = HOW[p.id], box = useRef<HTMLDivElement>(null), m = p.metrics[LEAD[p.id] ?? 0]
  const on = () => { if (!still) import('../stage/live').then((l) => box.current && l.wake(box.current, p.id, ground, k)) }
  const off = () => { import('../stage/live').then((l) => box.current && l.rest(box.current)) }
  const soft = dark ? 'text-rose' : ground === '#F0512F' ? 'text-night' : 'text-night/80'
  return (
    <li className={`${span} ${wide === 'full' ? 'md:col-span-2' : ''} ${p.id === 'agent-review-skills' ? 'md:max-lg:col-span-2' : ''}`} style={{ background: ground }}>
      <Link to={`/work/${p.id}`} onPointerEnter={(e) => { if (e.pointerType !== 'touch') on() }} onPointerLeave={(e) => { if (e.pointerType !== 'touch') off() }} onPointerMove={(e) => { if (box.current && e.pointerType !== 'touch') import('../stage/live').then((l) => box.current && l.point(box.current, e.clientX, e.clientY)) }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) on() }} onBlur={off}
        className={`group relative flex h-full flex-col overflow-clip px-5 pt-9 outline-offset-[-6px] sm:px-8 ${dark ? 'text-bone focus-visible:outline-bone' : 'text-night focus-visible:outline-night'} ${wide === 'full' ? 'md:min-h-[560px] lg:px-10' : wide === 'third' ? 'justify-between lg:min-h-[600px]' : 'lg:min-h-[600px] lg:px-10'}`}>
        <div className={`relative z-[1] ${wide === 'full' ? 'md:max-w-[360px]' : ''}`}>
          <h3 className={`font-title leading-[1] tracking-[-0.02em] ${wide === 'third' ? 'text-[38px] xl:text-[44px]' : 'text-[44px] xl:text-[62px]'}`}><span className="decoration-2 underline-offset-[0.14em] group-hover:underline">{p.name}</span></h3>
          <p className="mt-3.5 max-w-[40ch] text-[18px] leading-snug">{PAGES[p.id].headline}</p>
          <p className={`tnum mt-3 max-w-[44ch] text-[16px] leading-snug ${soft}`}><b className={`font-semibold ${dark ? 'text-bone' : 'text-night'}`}>{m.value}</b> {PLAIN[m.label] ?? m.label}</p>
          {p.id === 'hongkong' && <p className={`mt-3 max-w-[44ch] text-[15px] leading-snug ${soft}`}>{CREDIT}</p>}
        </div>
        <div className={wide === 'full' ? 'relative -mx-5 mt-2 h-[88vw] max-h-[460px] md:absolute md:inset-y-0 md:left-[30%] md:right-0 md:mx-0 md:mt-0 md:h-auto md:max-h-none' : `relative -mx-5 h-[80vw] max-h-[420px] sm:-mx-8 ${wide === 'half' ? 'lg:absolute lg:inset-x-0 lg:bottom-0 lg:top-[110px] lg:mx-0 lg:h-auto lg:max-h-none' : 'lg:h-[400px] lg:max-h-none'}`}>
          <div ref={box} data-shape={p.id} data-ground={ground} data-k={k} style={{ '--k': k, transform: `translate(${x}%, ${y}%)` } as CSSProperties} className="absolute inset-0 [container-type:size]">
            <img src={`/stage/${p.id}.webp`} alt="" loading="lazy" width={1100} height={1100} className="still" />
          </div>
        </div>
      </Link>
    </li>
  )
}
