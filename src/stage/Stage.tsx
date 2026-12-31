import { useEffect, useRef } from 'react'
import { square, stage, type Ask } from './ask'
import { Engine } from './engine'
import { flight } from './flight'
import { load } from './load'
import { settings } from './settings'
import { LOOKS } from './shapes'
import { ground, numbers } from './tints'
import { ink } from './type'
import { Words } from './words'

/**
 * The one canvas of the whole site. It lies behind the words of whatever page is open and stays when the page changes:
 * the bars of a shape go on to the next shape, those of a page's words to the next page's words. It draws only while
 * something in it moves and can be seen, and takes no clicks itself.
 */
export default function Stage() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!, root = document.documentElement
    let e: Engine, words: Words
    try { e = new Engine(c); words = new Words(e.gl, (a, b, d) => e.program(a, b, d)) } catch { return } // the still pictures do it then
    let was: Ask | null = null, raf = 0, last = 0, shown = '', wanted = '', held = false, hero: HTMLElement | null = null, box: HTMLElement | null = null, gone = false, still = settings.still()
    /** how far down the words are, counted on over all pages so that a new page's jump to its top does not move them */
    let down = 0, scroll = window.scrollY, top = 0, titled = false, again = 0, quick = false, jumping = false, entering: HTMLElement | null = null, alone = 0, clicked: [number, number] = [innerWidth / 2, innerHeight / 2], waiting = 0
    /** the canvas is asked to come up, and has: read off the page, because a busy start holds the fade up. Until then the page keeps its own title and still picture: nothing goes before its other half is there */
    let asked = false, whole = false, pictured = false, greet = false
    const appear = () => { if (asked) return; asked = true; c.style.opacity = '1'; wake() }
    const colors = () => {
      const s = getComputedStyle(root), of = (n: string) => numbers(s.getPropertyValue(n).trim()), line = (v: number[]) => v.map((x) => x / 255)
      e.ground(`#${ground.now.map((v) => v.toString(16).padStart(2, '0')).join('')}`); e.glow = line(of('--flame')).map((x) => x ** 2.2); e.depth = Number(s.getPropertyValue('--shade')) || 0.6
      words.colors = { line: line(of('--text')), glow: line(of('--flame')), faint: window.innerWidth < 1024 ? 0 : Number(s.getPropertyValue('--faintest')) || 0.1 }
    }
    const size = () => { const w = c.clientWidth, h = c.clientHeight; e.size(w, h, e.place) }
    /** where the shape is to be, or nothing if its page has no room for it or it is not in the window */
    const spot = () => {
      if (!box?.isConnected) return performance.now() - alone < 700 ? e.place : null // between two pages it stays where it is
      const b = box.getBoundingClientRect()
      return b.width && b.bottom > -b.height * 0.25 && b.top < window.innerHeight * 1.1 ? { x: b.left + b.width / 2, y: b.top + b.height / 2, size: square(b.width, b.height) * (LOOKS[wanted]?.open ?? 1) } : null
    }
    const frame = (t: number) => {
      raf = 0
      if (document.hidden || gone) { last = 0; return }
      const at = shown ? spot() : null, up = (whole ||= asked && Number(getComputedStyle(c).opacity) > 0.98), title = titled && up && Math.abs(down - top) < 3
      if (up && shown && !pictured) { pictured = true; stage.drawn(true) }
      if (title && greet) { greet = false; words.wave = 0 }
      if (at) { e.place = at; if (box?.isConnected) alone = t }
      root.classList.toggle('bars', title && !still)
      const dt = last ? (t - last) / 1000 : 1 / 60, w = c.clientWidth, h = c.clientHeight
      e.tick(dt, held, still, still ? { shape: Boolean(at), under: () => {}, over: () => {} } : { shape: Boolean(at), under: () => { words.step(Math.min(dt, 1 / 24), down); words.ground(w, h, down) }, over: () => words.write(w, h, down, title) }); last = t
      if (e.lost) { lose(); return }
      if ((asked && !up) || (!still && (at || words.moving))) raf = requestAnimationFrame(frame); else last = 0
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(frame) }
    const lose = () => { e.lost = true; c.style.opacity = '0'; asked = whole = pictured = false; stage.drawn(false); root.classList.remove('bars', 'arriving'); flight.leave = flight.enter = undefined }

    const take = () => {
      const a = stage.get()
      if (a?.hero !== hero || a?.box !== box) {
        sizes.disconnect(); drop(); hero = a?.hero ?? null; box = a?.box ?? null
        if (!a) { wake(); return }
        sizes.observe(a.box); grab(a.hero)
      }
      if (!a) return
      const same = a.id === wanted, turned = a.look !== was?.look, rung = a.ring !== was?.ring, id = (wanted = a.id), moved = a.box !== was?.box
      if (moved) quick = shown !== ''; if (moved && shown) { const p = spot(); if (p && !still) e.glide(p); wake() }
      if (same && !turned && !rung && a.alter === was?.alter) { was = a; return }
      was = a
      load(id).then((s) => {
        // the page may have asked again while this was on its way: what it asks for now counts
        const a = stage.get()
        if (gone || e.lost || a?.id !== id) return
        const to = a.alter ? a.alter(s) : s, side = () => { if (a.look) e.face(a.look); else if (same && turned) e.face(s.look); if (a.ring && rung && !still) e.ring(a.ring) }
        if (same && shown === id) { e.show(to, still, true); side(); wake(); return }
        const first = shown === ''; e.show(to, still); e.rate = quick ? 1.7 : 1; quick = false; side(); shown = id
        wake(); if (first) requestAnimationFrame(() => requestAnimationFrame(() => { if (!gone && !e.lost) appear() }))
      }, () => { if (wanted === id) wanted = '' })
    }
    const sizes = new ResizeObserver(wake)

    // from page to page
    const settle = (page: HTMLElement, wave: boolean) => { const k = ink(page, down, true); titled = k.count > 0; top = down - window.scrollY; if (titled) { words.put(k); greet = wave; if (!stage.get()) appear() /* a page without a shape */ } wake() }
    flight.leave = (page) => {
      if (still || entering === page) return // React's strict mode puts every page up twice
      window.clearTimeout(waiting); root.classList.add('arriving'); jumping = true
      if (words.since > 0.9) words.put(ink(page, down)) // otherwise they are on their way already, and go on from where they are
    }
    flight.enter = (page) => {
      if (still) { root.classList.remove('arriving'); return }
      if (entering === page) return
      const came = root.classList.contains('arriving'); entering = page
      requestAnimationFrame(() => {
        scroll = window.scrollY; jumping = false; if (entering === page) entering = null
        if (gone || !page.isConnected) return
        colors()
        if (!came) { document.fonts.ready.then(() => { if (page.isConnected) settle(page, true) }); return }
        const k = ink(page, down); titled = k.title > 0; top = down - scroll; words.send(k, clicked); wake()
        waiting = window.setTimeout(() => root.classList.remove('arriving'), 560)
      })
    }
    const press = (x: MouseEvent) => {
      const r = (x.target as Element).getBoundingClientRect?.(), by = x.clientX || x.clientY ? [x.clientX, x.clientY] : r ? [r.left + r.width / 2, r.top + r.height / 2] : clicked
      clicked = [by[0], by[1] + down]
    }
    const scrolled = () => { const y = window.scrollY; if (!jumping) down += y - scroll; scroll = y; wake() }
    const resized = () => { size(); wake(); window.clearTimeout(again); again = window.setTimeout(() => { const p = document.querySelector<HTMLElement>('main'); if (p && !still && window.scrollY < 4) settle(p, false) }, 160) }
    const set = () => {
      const now = settings.still(), p = document.querySelector<HTMLElement>('main'); colors()
      if (now !== still) { still = now; if (still) { root.classList.remove('bars', 'arriving') } }
      if (p && !still) settle(p, false); was = null; take(); wake()
    }

    // the hand: a drag turns the shape, and the pointer alone pushes and lights the bars it passes
    let px = 0, py = 0, moved = 0
    const down_ = (x: PointerEvent) => { if (x.button || (x.target as Element).closest('a, button, h1, h2, p, dl, label, input, form')) return; held = true; moved = 0; px = x.clientX; py = x.clientY; if (x.pointerType === 'mouse') x.preventDefault(); hero?.style.setProperty('cursor', 'grabbing') }
    const move = (x: PointerEvent) => {
      if (held) { const dx = x.clientX - px, dy = x.clientY - py; e.turn(dx, x.pointerType === 'touch' ? 0 : dy); moved += Math.abs(dx); px = x.clientX; py = x.clientY; if (still) wake() }
      else if (x.pointerType !== 'touch' && !still) { const h = words.hand; if (h.want) { h.dx += x.clientX - h.x; h.dy += x.clientY - h.y } h.x = x.clientX; h.y = x.clientY; h.want = 1; window.clearTimeout(rest); rest = window.setTimeout(() => { h.want = 0 }, 1600); e.point(x.clientX, x.clientY); wake() }
    }
    let rest = 0
    const up = (x?: PointerEvent) => { if (held && x?.type === 'pointerup' && moved < 5 && !still) e.touch(x.clientX, x.clientY); held = false; hero?.style.removeProperty('cursor') }, leave = () => { e.leave(); words.hand.want = 0 }
    const grab = (h: HTMLElement) => h.addEventListener('pointerdown', down_), drop = () => hero?.removeEventListener('pointerdown', down_)
    const lost = (x: Event) => { x.preventDefault(); lose() }, stop = new AbortController(), on = { signal: stop.signal }
    window.addEventListener('pointerup', up, on); window.addEventListener('pointercancel', up, on); window.addEventListener('pointermove', move, { ...on, passive: true }); root.addEventListener('pointerleave', leave, on); window.addEventListener('blur', leave, on)
    window.addEventListener('scroll', scrolled, { ...on, passive: true }); window.addEventListener('resize', resized, on); window.addEventListener('click', press, { ...on, capture: true }); document.addEventListener('visibilitychange', wake, on); c.addEventListener('webglcontextlost', lost, on)
    const off = [stage.listen(take), settings.listen(set)]
    size(); colors(); take()
    const first = document.querySelector<HTMLElement>('main'); if (first) flight.enter(first)
    if (import.meta.env.DEV) Object.assign(window, { STAGE: e, WORDS: words })
    return () => { gone = true; stop.abort(); off.forEach((f) => f()); drop(); cancelAnimationFrame(raf); sizes.disconnect(); stage.drawn(false); root.classList.remove('bars', 'arriving'); flight.leave = flight.enter = undefined }
  }, [])
  return <canvas ref={ref} aria-hidden className="stage-canvas" />
}
