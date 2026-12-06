import { useState } from 'react'
import Tile from './Tile'
import { useInView } from './useInView'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'

interface Props {
  id: string
  name: string
  what: string
  poster: string
  motion?: string // a short loop shown while the tile is on screen
  posterAlt: string
  src: string // what runs in the frame
  demo: string
  runLabel: string
  note: string // what the click costs, so nobody is surprised by a 3D scene loading
  metric: { value: string; label: string }
  className?: string
}

/**
 * For the projects too heavy to boot on page load (a WebGPU scene, Python in the
 * browser, a 1,300-claim graph): a real still from the live site, and one click
 * swaps it for the site itself, running inside the tile.
 */
export default function PosterTile({ id, name, what, poster, motion, posterAlt, src, demo, runLabel, note, metric, className = '' }: Props) {
  const [running, setRunning] = useState(false)
  const { ref, inView } = useInView<HTMLElement>('0px')
  const reduced = usePrefersReducedMotion()
  const image = motion && inView && !reduced ? motion : poster
  return (
    <Tile
      rootRef={ref}
      id={id}
      name={name}
      what={what}
      status={running ? 'live' : 'recorded'}
      statusText={running ? 'running here' : motion ? 'recorded from the live site' : 'still from the live site'}
      metric={metric}
      demo={demo}
      className={className}
    >
      {running ? (
        <iframe
          src={src}
          title={`${name}, running live`}
          className="absolute inset-0 h-full w-full border-0"
          allow="fullscreen; autoplay; gpu; xr-spatial-tracking"
        />
      ) : (
        <button
          type="button"
          onClick={() => setRunning(true)}
          className="group/run absolute inset-0 block h-full w-full overflow-hidden text-left"
        >
          <img
            src={image}
            alt={posterAlt}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover/run:scale-[1.03]"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden />
          <span className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-[#0e1116] shadow-lg transition-transform group-hover/run:-translate-y-0.5">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                <path d="M2 1.2v9.6L10.4 6z" fill="currentColor" />
              </svg>
              {runLabel}
            </span>
            <span className="text-[12px] text-white/80">{note}</span>
          </span>
        </button>
      )}
    </Tile>
  )
}
