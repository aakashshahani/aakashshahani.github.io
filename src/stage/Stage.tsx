import { useEffect, useRef } from 'react'
import { square, stage, type Ask, type Stop } from './ask'
import { Engine, laid } from './engine'
import { fit, type Fit } from './fit'
import { flight } from './flight'
import { load, type Look, type Shape } from './load'
import { settings } from './settings'
import { LOOKS } from './shapes'
import { ground, numbers } from './tints'
import { Turns } from './steady'
import { finish, ink, reading, type Ink } from './type'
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
    const turns = new Turns()
    let was: Ask | null = null, halt: Stop | null = null, raf = 0, last = 0, shown = '', wanted = '', held = false, hero: HTMLElement | null = null, box: HTMLElement | null = null, gone = false, still = settings.still()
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
    /** the shape that is on, and how it fits into its box: worked out again only when one of them changes */
    let now: Shape | null = null, snug: Fit = { k: 1, x: 0, y: 0 }, key = '', changed = 0
    /** where the shape is to be, or nothing if its page has no room for it or it is not in the window */
    const spot = () => {
      if (!box?.isConnected) return performance.now() - alone < 700 ? e.place : null // between two pages it stays where it is
      const b = box.getBoundingClientRect()
      if (!b.width || b.bottom < 0 || b.top > window.innerHeight) return null
      const W = c.clientWidth, H = c.clientHeight, all = square(b.width, b.height), size = all * (LOOKS[wanted]?.open ?? 1), ask = stage.get(), look = (ask?.path ? halt?.look : ask?.look) ?? LOOKS[wanted]?.look
      e.room = [((b.left - 6) / W) * 2 - 1, 1 - ((b.bottom + 6) / H) * 2, ((b.right + 6) / W) * 2 - 1, 1 - ((b.top - 6) / H) * 2]
      const on = along(all, b.width, b.height)
      if (on) { key = ''; return { x: b.left + b.width / 2 + on.x, y: b.top + b.height / 2 + on.y, size: on.k } }
      if (now && look && wanted === shown) {
        const k = [shown, look.yaw, look.pitch, look.r, b.width, b.height].join()
        if (k !== key) { const before = key; key = k; snug = fit(now, look, size, b.width, b.height); if (before.startsWith(shown) && !still) e.glide(e.place) }
      }
      return { x: b.left + b.width / 2 + snug.x, y: b.top + b.height / 2 + snug.y, size: size * snug.k }
    }
    // what the scroll goes through: the two shapes that it is between, each seen from its own side and fitted into the box
    const made = new WeakMap<Stop, Made | 'coming'>(), place = (a: Ask) => Math.max(0, Math.min(a.path!.length - 1, a.where!()))
    const sight = (s: Stop) => s.look ?? LOOKS[s.id].look
    type Made = { s: Shape; box: string; fit: Fit }
    const measure = (m: Made, s: Stop, all: number, w: number, h: number) => { if (m.box !== `${w} ${h}`) { m.box = `${w} ${h}`; m.fit = fit(m.s, sight(s), all * (LOOKS[s.id].open ?? 1), w, h) } }
    const make = (stop?: Stop, ...size: [number, number, number] | []) => {
      if (!stop) return null
      const m = made.get(stop); if (m) return m === 'coming' ? null : m
      // one thing at a time, each in a picture of its own, long before the bars are asked to go there
      const rest = () => new Promise((go) => setTimeout(go, 24))
      made.set(stop, 'coming'); load(stop.id).then(async (s) => {
        await rest(); const to = stop.alter ? stop.alter(s) : s
        await rest(); laid(to)
        await rest(); if (gone || e.lost) return
        const m = { s: to, box: '', fit: { k: 1, x: 0, y: 0 } }; if (size.length) measure(m, stop, ...size)
        await rest(); e.keep(to); made.set(stop, m); wake()
      }, () => made.delete(stop))
      return null
    }
    const along = (all: number, w: number, h: number) => {
      const a = stage.get(); if (!a?.path || !a.where || still || !shown) return null
      const pos = place(a), i = Math.min(Math.floor(pos), a.path.length - 2), f = Math.max(0, Math.min(1, (pos - i - 0.16) / 0.68)), part = f * f * (3 - 2 * f), from = a.path[i], to = a.path[i + 1], one = make(from, all, w, h), two = make(to, all, w, h)
      if (!one || !two) return null
      make(a.path[i + 2], all, w, h); make(a.path[i - 1], all, w, h)
      measure(one, from, all, w, h); measure(two, to, all, w, h)
      const mix = (p: number, q: number) => p + (q - p) * part, p = sight(from), q = sight(to), look: Look = { yaw: mix(p.yaw, q.yaw), pitch: mix(p.pitch, q.pitch), r: mix(p.r, q.r), mid: mix(p.mid, q.mid), spin: 0 }
      e.between(one.s, two.s, part, look); shown = wanted = part < 0.5 ? from.id : to.id
      return { x: mix(one.fit.x, two.fit.x), y: mix(one.fit.y, two.fit.y), k: mix(all * (LOOKS[from.id].open ?? 1) * one.fit.k, all * (LOOKS[to.id].open ?? 1) * two.fit.k) }
    }
    const frame = (t: number) => {
      raf = 0
      if (document.hidden || gone) { last = 0; return }
      if (!turns.next(t) && last) { wake(); return }
      if (!last && !still) e.crisp(false)
      const at = shown ? spot() : null, up = (whole ||= asked && Number(getComputedStyle(c).opacity) > 0.98), title = (titled || words.since < 0.62) && up && Math.abs(down - top) < 3
      if (up && shown && !pictured) { pictured = true; stage.drawn(true) }
      if (title && greet) { greet = false; words.wave = 0 }
      if (at) { e.place = at; if (box?.isConnected) alone = t }
      root.classList.toggle('bars', title && !still)
      { const s = (t - changed) / 1000; e.strict = Math.max(0, Math.min(1, (s - 0.12) / 0.24)); e.loose = Math.max(0, Math.min(1, (1.7 - s) / 0.8)) }
      const dt = last ? (t - last) / 1000 : 1 / 60, w = c.clientWidth, h = c.clientHeight, draw = (dt: number) => e.tick(dt, held, still, still ? { shape: Boolean(at), under: () => {}, over: () => {} } : { shape: Boolean(at), under: () => { words.step(Math.min(dt, 1 / 24), down); words.ground(w, h, down) }, over: () => words.write(w, h, down, title) })
      draw(dt); last = t
      if (e.lost) { lose(); return }
      if ((asked && !up) || (!still && ((at && !e.resting) || words.moving))) wake(); else { last = 0; e.pause(); if (at && !still && e.crisp(true)) draw(0) }
    }
    // never two at once: what is asked for while a picture is being drawn is that picture's own next turn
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
      const want: Stop = a.path && a.where ? a.path[Math.round(place(a))] : a, stopped = want !== halt && Boolean(a.path && (still || !was?.path)); halt = want
      const same = want.id === wanted, turned = a.look !== was?.look || (stopped && still), rung = a.ring !== was?.ring, id = (wanted = want.id), moved = a.box !== was?.box
      if (moved) { quick = shown !== ''; if (quick) changed = performance.now() } if (moved && shown) { const p = spot(); if (p && !still) e.glide(p); wake() }
      if (same && !turned && !rung && !stopped && a.alter === was?.alter) { was = a; wake(); return }
      was = a
      const soon = quick // the words first: the new page, its words and the new shape in one picture would be too much
      load(id).then(async (s) => {
        if (soon) { laid(s); await new Promise((go) => setTimeout(go, 34)) }
        // the page may have asked again while this was on its way: what it asks for now counts
        const a = stage.get()
        if (gone || e.lost || !a || wanted !== id) return
        const { alter, look } = a.path ? halt! : a
        now = s; const to = alter ? alter(s) : s, side = () => { if (look) e.face(look); else if (same && turned) e.face(s.look); if (a.ring && rung && !still) e.ring(a.ring) }
        if (same && shown === id) { e.show(to, still, true); side(); wake(); return }
        const first = shown === ''; e.show(to, still); e.rate = quick ? 1.7 : 1; quick = false; side(); shown = id
        wake(); if (first) requestAnimationFrame(() => requestAnimationFrame(() => { if (!gone && !e.lost) appear() }))
      }, () => { if (wanted === id) wanted = '' })
    }
    const sizes = new ResizeObserver(wake)

    // from page to page
    const settle = (page: HTMLElement, wave: boolean) => { const k = ink(page, down, true); titled = k.stays; top = down - window.scrollY; if (titled) { words.put(k); greet = wave } if (!stage.get()) appear() /* a page without a shape */; wake(); prepare(900) }
    flight.leave = (page) => {
      if (still || entering === page) return // React's strict mode puts every page up twice
      window.clearTimeout(waiting); root.classList.add('arriving'); jumping = true
      if (words.since > 0.7) words.put(fits(ready, page) ? ready!.ink! : fits(busy, page) ? finish(busy!.work) : ink(page, down)) // otherwise they are on their way already, and go on from where they are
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
        const work = reading(page, down), from = down, more = () => {
          if (gone || still || !page.isConnected) return
          const k = part(work, 8); if (!k) { requestAnimationFrame(more); return }
          titled = k.stays; top = from - scroll; words.send(k, clicked); wake()
          waiting = window.setTimeout(() => { root.classList.remove('arriving'); prepare(500) }, 500)
        }
        more()
      })
    }
    // What would have to leave is read while nothing happens, and the shape behind a link is fetched when somebody points at it,
    // so that nothing is left to do at the click.
    interface Read { page: HTMLElement; down: number; at: number; work: Generator<void, Ink>; ink?: Ink }
    let ready: Read | null = null, busy: Read | null = null, later = 0
    const fits = (r: Read | null, page: HTMLElement) => r?.page === page && r.down === down
    /** a few milliseconds of it, and what was read once it is done */
    const part = (work: Read['work'], ms: number) => { const t = performance.now(); do { const n = work.next(); if (n.done) return n.value } while (performance.now() - t < ms); return null }
    const prepare = (wait: number) => {
      window.clearTimeout(later)
      later = window.setTimeout(() => {
        const page = document.querySelector<HTMLElement>('main'); if (!page || still || gone || document.hidden || words.since < 0.7) return
        const mine: Read = (busy = { page, down, at: performance.now(), work: reading(page, down) }), more = () => {
          if (busy !== mine || !fits(mine, page) || !page.isConnected) return
          const k = part(mine.work, 3); if (k) { mine.ink = k; ready = mine; busy = null } else later = window.setTimeout(more, 18)
        }
        more()
      }, wait)
    }
    const near = (x: Event) => {
      const a = (x.target as Element).closest?.('a[href^="/"]'), page = document.querySelector<HTMLElement>('main'); if (!a || !page || still || a.getAttribute('href')!.startsWith('/hk')) return
      const id = a.getAttribute('href')!.split('/work/')[1] ?? 'globe'; if (id in LOOKS) load(id).then(laid, () => {})
      if (!fits(busy, page) && !(fits(ready, page) && performance.now() - ready!.at < 1500)) prepare(0)
    }
    const press = (x: MouseEvent) => {
      const r = (x.target as Element).getBoundingClientRect?.(), by = x.clientX || x.clientY ? [x.clientX, x.clientY] : r ? [r.left + r.width / 2, r.top + r.height / 2] : clicked
      clicked = [by[0], by[1] + down]
    }
    const scrolled = () => { const y = window.scrollY; if (!jumping) down += y - scroll; scroll = y; if (still && was?.path) take(); wake(); prepare(260) }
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
    window.addEventListener('scroll', scrolled, { ...on, passive: true }); window.addEventListener('resize', resized, on); for (const what of ['pointerover', 'pointerdown', 'focusin']) window.addEventListener(what, near, { ...on, passive: true }); window.addEventListener('click', press, { ...on, capture: true }); document.addEventListener('visibilitychange', wake, on); c.addEventListener('webglcontextlost', lost, on)
    const off = [stage.listen(take), settings.listen(set)]
    e.onHopeless = settings.tooSlow
    size(); colors(); take()
    const first = document.querySelector<HTMLElement>('main'); if (first) flight.enter(first)
    if (import.meta.env.DEV) Object.assign(window, { STAGE: e, WORDS: words })
    return () => { gone = true; window.clearTimeout(later); stop.abort(); off.forEach((f) => f()); drop(); cancelAnimationFrame(raf); sizes.disconnect(); stage.drawn(false); root.classList.remove('bars', 'arriving'); flight.leave = flight.enter = undefined }
  }, [])
  return <canvas ref={ref} aria-hidden className="stage-canvas" />
}
