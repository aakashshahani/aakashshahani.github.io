import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { square, stage, type Ask } from './ask'
import { Engine } from './engine'
import { load } from './load'
import { LOOKS } from './shapes'

/**
 * The one canvas of the bars. It lies over the top of whatever page is open and stays when the page changes, so the bars
 * go from one project to the next. It draws only while its part of the page is in view, and takes no clicks itself.
 */
export default function Stage() {
  const ref = useRef<HTMLCanvasElement>(null), reduced = usePrefersReducedMotion(), still = useRef(reduced)
  useEffect(() => { still.current = reduced }, [reduced])
  useEffect(() => {
    const c = ref.current!
    let e: Engine
    try { e = new Engine(c) } catch { return } // the still pictures do it then
    e.ground('#5A0B1C')
    let was: Ask | null = null, raf = 0, last = 0, seen = false, shown = '', wanted = '', held = false, none = false, hero: HTMLElement | null = null, box: HTMLElement | null = null, gone = false
    const fit = (glide: boolean) => {
      if (!hero || !box) return
      const h = hero.getBoundingClientRect(), b = box.getBoundingClientRect(), top = h.top + window.scrollY
      c.style.top = `${top}px`; c.style.left = `${h.left}px`; c.style.width = `${h.width}px`; c.style.height = `${h.height}px`
      none = !b.width; if (none) { c.style.visibility = 'hidden'; return } if (shown) c.style.visibility = 'visible'
      e.size(h.width, h.height, { x: b.left - h.left + b.width / 2, y: b.top - h.top + b.height / 2, size: square(b.width, b.height) * (LOOKS[wanted]?.open ?? 1) }, glide && shown !== '' && !still.current)
    }
    const frame = (t: number) => {
      raf = 0
      if (!seen || none || document.hidden || !shown || gone) { last = 0; return }
      e.tick(last ? (t - last) / 1000 : 1 / 60, held, still.current); last = t
      if (e.lost) { stage.drawn(false); c.style.opacity = '0'; return }
      if (!still.current) raf = requestAnimationFrame(frame)
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame) }
    const take = () => {
      const a = stage.get()
      if (a?.hero !== hero || a?.box !== box) {
        eyes.disconnect(); sizes.disconnect(); drop(); hero = a?.hero ?? null; box = a?.box ?? null
        if (!a) { seen = false; c.style.visibility = 'hidden'; return }
        eyes.observe(a.hero); sizes.observe(a.hero); sizes.observe(a.box); grab(a.hero); fit(true)
      }
      if (!a) return
      if (shown && !none) c.style.visibility = 'visible'
      const same = a.id === wanted, turned = a.look !== was?.look, rung = a.ring !== was?.ring, id = (wanted = a.id)
      if (same && !turned && !rung && a.alter === was?.alter) { was = a; return }
      was = a
      load(id).then((s) => {
        // the page may have asked again while this was on its way: what it asks for now counts
        const a = stage.get()
        if (gone || a?.id !== id) return
        const to = a.alter ? a.alter(s) : s, side = () => { if (a.look) e.face(a.look); else if (same && turned) e.face(s.look); if (a.ring && rung && !still.current) e.ring(a.ring) }
        if (same && shown === id) { e.show(to, still.current, true); side(); wake(); return }
        const first = shown === ''; e.show(to, still.current); side(); shown = id
        c.style.visibility = 'visible'; fit(!first); wake(); requestAnimationFrame(() => requestAnimationFrame(() => { if (!gone && !e.lost) { c.style.opacity = '1'; stage.drawn(true) } }))
      }, () => { if (wanted === id) wanted = '' })
    }
    const eyes = new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake() })
    const sizes = new ResizeObserver(() => { fit(false); wake() })

    // the hand: a drag turns the shape, and the pointer alone pushes the bars it passes
    const at = (x: PointerEvent): [number, number] => { const r = c.getBoundingClientRect(); return [x.clientX - r.left, x.clientY - r.top] }
    let px = 0, py = 0, moved = 0
    const down = (x: PointerEvent) => { if (x.button || (x.target as Element).closest('a, button, h1, p, label, input')) return; held = true; moved = 0; px = x.clientX; py = x.clientY; if (x.pointerType === 'mouse') x.preventDefault(); hero?.style.setProperty('cursor', 'grabbing') }
    const move = (x: PointerEvent) => {
      if (held) { const dx = x.clientX - px, dy = x.clientY - py; e.turn(dx, x.pointerType === 'touch' ? 0 : dy); moved += Math.abs(dx); px = x.clientX; py = x.clientY; if (still.current) wake() } else if (x.pointerType !== 'touch') e.point(...at(x))
    }
    const up = (x?: PointerEvent) => { if (held && x?.type === 'pointerup' && moved < 5 && !still.current) e.touch(...at(x)); held = false; hero?.style.removeProperty('cursor') }, leave = () => e.leave()
    const grab = (h: HTMLElement) => { h.addEventListener('pointerdown', down); h.addEventListener('pointermove', move); h.addEventListener('pointerleave', leave) }
    const drop = () => { if (!hero) return; hero.removeEventListener('pointerdown', down); hero.removeEventListener('pointermove', move); hero.removeEventListener('pointerleave', leave) }
    const lost = (x: Event) => { x.preventDefault(); e.lost = true; c.style.opacity = '0'; stage.drawn(false) }
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); window.addEventListener('pointermove', move0); document.addEventListener('visibilitychange', wake); c.addEventListener('webglcontextlost', lost)
    // a hand that leaves the page's top part while it turns the shape
    function move0(x: PointerEvent) { if (held && !hero?.contains(x.target as Node)) move(x) }
    const off = stage.listen(take); take()
    if (import.meta.env.DEV) (window as unknown as { STAGE: Engine }).STAGE = e
    return () => {
      gone = true; off(); drop(); cancelAnimationFrame(raf); eyes.disconnect(); sizes.disconnect(); stage.drawn(false)
      window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('pointermove', move0); document.removeEventListener('visibilitychange', wake); c.removeEventListener('webglcontextlost', lost)
    }
  }, [])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute left-0 top-0 z-[2] opacity-0" />
}
