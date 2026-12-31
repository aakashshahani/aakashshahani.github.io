import { useEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { Project } from '../data/content'
import { PAGES } from '../data/pages'
import { PLAIN } from '../data/plain'
import { inOrder } from '../stage/order'
import { useStill, useTheme } from '../stage/settings'
import { CREDIT, LEAD } from './ui'

interface How {
  /** dark, light */
  ground: [string, string]
  /** the first four are large, the rest are half as wide and hold the words beside the picture */
  span?: string
  /** how much of its place the picture takes: over 1 it may run off the edge; and where it stands, in % of its place to the right and down */
  k: number; x?: number; y?: number
}
const NIGHT = '#1C0E12', ICE = '#D3E9EE', LACQUER = '#5A0B1C', SHELL = '#F3E6E0', FLAME = '#F0512F'
/** In this order no two tiles of one ground touch, whether they stand in one, two or three columns. */
const HOW: Record<string, How> = {
  tickforge: { ground: ['#3b0813', LACQUER], span: 'xl:col-span-7', k: 1.42, x: 14, y: 6 },
  highwater: { ground: ['#0d222b', ICE], span: 'xl:col-span-5', k: 1.22, x: 17, y: 16 },
  splatforge: { ground: ['#3a140a', FLAME], span: 'xl:col-span-5', k: 1.12, x: 7, y: 15 },
  hongkong: { ground: ['#4a0b1c', '#8A1A30'], span: 'xl:col-span-7', k: 1.45, x: 15, y: 10 },
  scholarlens: { ground: ['#180b0f', NIGHT], k: 1.18, x: 9, y: 6 },
  proteinbind: { ground: ['#0e1f28', ICE], k: 1.2, x: 14 },
  jobhunt: { ground: ['#2e0910', LACQUER], k: 1.4, x: 21, y: 4 },
  pokersim: { ground: ['#33101c', SHELL], k: 1.3, x: 23, y: 6 },
  tradepulse: { ground: ['#130a0e', NIGHT], k: 1.12, x: 3, y: 6 },
  urbanflow: { ground: ['#10212a', ICE], k: 1.35, x: 14 },
  newsrec: { ground: ['#280c1e', LACQUER], k: 1.15, x: 5 },
  fraudguard: { ground: ['#35110a', SHELL], k: 1.2, x: 14, y: 6 },
  'agent-review-skills': { ground: ['#1c0c10', NIGHT], k: 1.3, x: 20, y: 6 },
}

/** All the projects as one wall of colour. Each picture is made of the project's own data, and moves when it is pointed at. */
export default function Wall() {
  const wall = useRef<HTMLUListElement>(null)
  useNearest(wall)
  return <ul ref={wall} className="relative z-[3] grid md:grid-cols-2 xl:grid-cols-12">{inOrder.map((p, i) => <li key={p.id} className={`${HOW[p.id].span ?? 'xl:col-span-4'} ${i === inOrder.length - 1 && i % 2 === 0 ? 'md:max-xl:col-span-2' : ''}`}><Tile p={p} /></li>)}</ul>
}

/** With a finger nothing is pointed at: the picture nearest to the middle of the screen moves. */
function useNearest(wall: React.RefObject<HTMLElement | null>) {
  const reduced = useStill()
  useEffect(() => {
    if (reduced || !matchMedia('(hover: none)').matches) return
    let t = 0
    const look = () => {
      window.clearTimeout(t)
      t = window.setTimeout(async () => {
        const live = await import('../stage/live'), mid = innerHeight / 2
        const near = [...(wall.current?.querySelectorAll<HTMLElement>('[data-shape]') ?? [])].map((b) => { const r = b.getBoundingClientRect(); return { b, d: Math.abs(r.top + r.height / 2 - mid) } }).sort((x, y) => x.d - y.d)[0]
        if (near && near.d < innerHeight * 0.4) live.wake(near.b, near.b.dataset.shape!, near.b.dataset.ground!, Number(near.b.dataset.k)); else live.rest()
      }, 220)
    }
    addEventListener('scroll', look, { passive: true })
    return () => { window.clearTimeout(t); removeEventListener('scroll', look) }
  }, [reduced, wall])
}

/** One project. `next`: as the last thing on another project's page, over its whole width. */
export function Tile({ p, next = false }: { p: Project; next?: boolean }) {
  const { ground: grounds, span, k, x = 0, y = 0 } = HOW[p.id], ground = grounds[useTheme() === 'dark' ? 0 : 1], box = useRef<HTMLDivElement>(null), m = p.metrics[LEAD[p.id] ?? 0], still = useStill()
  const large = Boolean(span) || next, dark = ![ICE, SHELL, FLAME].includes(ground), ink = dark ? '#F4ECE6' : NIGHT, soft = dark ? '#E6BDB7' : ground === FLAME ? NIGHT : '#43343A'
  const on = () => { if (!still) import('../stage/live').then((l) => box.current && l.wake(box.current, p.id, ground, k)) }
  const off = () => { import('../stage/live').then((l) => box.current && l.rest(box.current)) }
  useEffect(() => { const b = box.current; return () => { import('../stage/live').then((l) => b && l.rest(b)) } }, [])
  return (
    <Link to={`/work/${p.id}`} style={{ background: ground, color: ink, outlineColor: ink }} onPointerEnter={(e) => { if (e.pointerType !== 'touch') on() }} onPointerLeave={(e) => { if (e.pointerType !== 'touch') off() }} onPointerMove={(e) => { if (box.current && e.pointerType !== 'touch') import('../stage/live').then((l) => box.current && l.point(box.current, e.clientX, e.clientY)) }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) on() }} onBlur={off}
      className={`group relative block h-full overflow-clip px-5 outline-offset-[-6px] sm:px-10 ${large ? 'min-h-[410px] pb-8 pt-8 md:min-h-[430px]' : 'min-h-[212px] py-7 md:min-h-[296px]'}`}>
      <div className={`relative z-[1] ${large ? 'max-w-[360px]' : 'max-w-[55%] md:max-w-[50%]'}`}>
        {next && <p className="mb-2" style={{ color: soft }}>Next project</p>}
        <h3 className={`font-title leading-[1.02] tracking-[-0.02em] ${large ? 'text-[44px] xl:text-[60px]' : p.name.length > 12 ? 'text-[28px] xl:text-[32px]' : 'text-[32px] xl:text-[38px]'}`}><span className="decoration-2 underline-offset-[0.14em] group-hover:underline">{p.name}</span></h3>
        <p className={`mt-3 leading-snug ${large ? 'text-[18px]' : 'text-[16px] md:text-[17px]'}`}>{PAGES[p.id].headline}</p>
        <p className={`tnum mt-3 leading-snug ${large ? 'text-[16px]' : 'hidden text-[15.5px] md:block'}`} style={{ color: soft }}><b className="font-semibold" style={{ color: ink }}>{m.value}</b> {PLAIN[m.label] ?? m.label}</p>
        {p.id === 'hongkong' && <p className="mt-3 max-w-[260px] text-[15px] leading-snug" style={{ color: soft }}>{CREDIT}</p>}
      </div>
      <div className={`absolute ${large ? 'inset-x-0 bottom-0 top-[170px] sm:left-[30%] sm:top-[80px] xl:top-0' : 'inset-y-0 left-[57%] right-0 md:left-[52%]'}`}>
        <div ref={box} data-shape={p.id} data-ground={ground} data-k={k} style={{ '--k': k, transform: `translate(${x}%, ${y}%)` } as CSSProperties} className="absolute inset-0 [container-type:size]">
          <img src={`/stage/${p.id}.webp`} alt="" loading="lazy" width={1100} height={1100} className="still" />
        </div>
      </div>
    </Link>
  )
}
