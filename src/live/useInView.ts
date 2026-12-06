import { useEffect, useRef, useState } from 'react'

/**
 * Whether an element is on screen, and whether it has ever been. Tiles use the
 * first to pause sockets and animation while scrolled away, and the second to
 * load their data only once someone gets near them.
 */
export function useInView<T extends Element>(rootMargin = '200px') {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting)
        if (entry.isIntersecting) setSeen(true)
      },
      { rootMargin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [rootMargin])
  return { ref, inView, seen }
}

/** True while the tab is visible: sockets close when it isn't. */
export function usePageVisible() {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)
  useEffect(() => {
    const on = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return visible
}

/** Canvas sized to its box at device pixel ratio, redrawn on resize. */
export function useCanvasSize(canvas: HTMLCanvasElement | null) {
  const [size, setSize] = useState({ w: 0, h: 0, dpr: 1 })
  useEffect(() => {
    if (!canvas) return
    const ro = new ResizeObserver(() => {
      const r = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(r.width * dpr))
      canvas.height = Math.max(1, Math.round(r.height * dpr))
      setSize({ w: r.width, h: r.height, dpr })
    })
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [canvas])
  return size
}
