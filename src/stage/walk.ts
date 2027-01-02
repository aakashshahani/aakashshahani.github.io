import { useEffect, useMemo, useState, type RefObject } from 'react'

/** Where a reader is among the parts of a column marked with data-step: 1.5 is half way from the middle of the second to the middle of the third. */
export function useWalk(column: RefObject<HTMLElement | null>, moved?: () => void) {
  const [at, setAt] = useState(0)
  const where = useMemo(() => () => {
    const mids = [...column.current?.querySelectorAll('[data-step]') ?? []].map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 }), here = window.innerHeight / 2 + 1, next = mids.findIndex((m) => m > here)
    return next < 0 ? Math.max(0, mids.length - 1) : next === 0 ? 0 : next - 1 + (here - mids[next - 1]) / (mids[next] - mids[next - 1])
  }, [column])
  useEffect(() => {
    let was = -1
    const look = () => { const n = Math.round(where()); if (n !== was) { if (was >= 0) moved?.(); was = n; setAt(n) } }
    look(); addEventListener('scroll', look, { passive: true }); addEventListener('resize', look)
    return () => { removeEventListener('scroll', look); removeEventListener('resize', look) }
  }, [where, moved])
  return { at, where }
}
