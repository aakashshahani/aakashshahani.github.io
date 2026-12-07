import { useEffect, useRef } from 'react'

/**
 * A small glass ring that trails the pointer, with an exact dot at its centre. It widens over
 * links and buttons, and turns into a teal grab ring over anything in the 3D scene you can
 * pull (the scene sets the body's cursor to grab or grabbing). Desktop pointers only, and
 * off for reduced motion: phones and keyboards keep their normal behaviour.
 */
export default function GlassCursor() {
  const ring = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fine = matchMedia('(pointer: fine)').matches
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!fine || calm) return
    document.documentElement.classList.add('glass-cursor')
    let x = -100, y = -100, rx = x, ry = y, down = false, seen = false, raf = 0
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      x = e.clientX
      y = e.clientY
      if (!seen) { rx = x; ry = y; seen = true }
    }
    const press = () => { down = true }
    const release = () => { down = false }
    const leave = () => { seen = false; x = y = -100 }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', press)
    window.addEventListener('pointerup', release)
    document.documentElement.addEventListener('pointerleave', leave)
    const tick = () => {
      rx += (x - rx) * 0.22
      ry += (y - ry) * 0.22
      const under = document.elementFromPoint(x, y)
      const grab = document.body.style.cursor === 'grab' || document.body.style.cursor === 'grabbing'
      const link = !!under?.closest('a, button, label, select, [role="button"]')
      const text = !!under?.closest('input, textarea')
      const size = grab ? 52 : link ? 44 : text ? 0 : 30
      const r = ring.current, d = dot.current
      if (r && d) {
        r.style.transform = `translate(${rx - size / 2}px, ${ry - size / 2}px) scale(${down ? 0.82 : 1})`
        r.style.width = r.style.height = `${size}px`
        r.style.borderColor = grab ? 'rgba(95, 227, 200, 0.9)' : link ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 255, 255, 0.45)'
        r.style.opacity = seen ? '1' : '0'
        d.style.transform = `translate(${x - 3}px, ${y - 3}px)`
        d.style.opacity = seen && !text ? '1' : '0'
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', press)
      window.removeEventListener('pointerup', release)
      document.documentElement.removeEventListener('pointerleave', leave)
      document.documentElement.classList.remove('glass-cursor')
    }
  }, [])
  return (
    <>
      <div
        ref={ring}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[60] rounded-full border bg-white/[0.04] backdrop-blur-[2px] transition-[width,height,border-color] duration-200"
        style={{ opacity: 0 }}
      />
      <div ref={dot} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[61] h-1.5 w-1.5 rounded-full bg-white" style={{ opacity: 0 }} />
    </>
  )
}
