import { useEffect, type CSSProperties, type RefObject } from 'react'
import { stage, useDrawn } from './ask'
import { LOOKS } from './shapes'

/**
 * The part of a page's top that a shape stands in. Until the bars are there, and where they cannot be, a still
 * picture of the same shape is in the same place (scripts/stills.mjs makes them).
 */
export default function Model({ id, hero, box, className = '' }: { id: string; hero: RefObject<HTMLElement | null>; box: RefObject<HTMLDivElement | null>; className?: string }) {
  const drawn = useDrawn()
  useEffect(() => { if (hero.current && box.current) stage.set({ id, hero: hero.current, box: box.current }) }, [id, hero, box])
  useEffect(() => () => stage.set(null), [])
  return (
    <div ref={box} aria-hidden className={`pointer-events-none [container-type:size] ${className}`}>
      {!drawn && <img src={`/stage/${id}.webp`} alt="" width={1100} height={1100} style={{ '--k': LOOKS[id].open ?? 1 } as CSSProperties} className="still" />}
    </div>
  )
}
