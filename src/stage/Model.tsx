import { useEffect, type CSSProperties, type RefObject } from 'react'
import { stage, useDrawn, type Ask } from './ask'
import { LOOKS } from './shapes'

type Props = Pick<Ask, 'id' | 'alter' | 'look' | 'ring' | 'path' | 'where'> & { hero: RefObject<HTMLElement | null>; box: RefObject<HTMLDivElement | null>; className?: string }

/**
 * The part of a page that a shape stands in. Until the bars are there, and where they cannot be, a still picture of the
 * same shape is in the same place (scripts/stills.mjs makes them).
 */
export default function Model({ id, alter, look, ring, path, where, hero, box, className = '' }: Props) {
  const drawn = useDrawn()
  useEffect(() => { if (hero.current && box.current) stage.set({ id, alter, look, ring, path, where, hero: hero.current, box: box.current }) }, [id, alter, look, ring, path, where, hero, box])
  useEffect(() => () => stage.set(null), [])
  return (
    <div ref={box} aria-hidden className={`pointer-events-none [container-type:size] ${className}`}>
      {!drawn && <img src={`/stage/${id}.webp`} alt="" width={1100} height={1100} style={{ '--k': LOOKS[id].open ?? 1 } as CSSProperties} className="still" />}
    </div>
  )
}
