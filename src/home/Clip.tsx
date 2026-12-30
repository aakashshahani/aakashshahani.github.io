import { useEffect, useRef, useState } from 'react'
import { useInView } from '../live/useInView'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'

/** A silent film that runs only while it is on the screen. With reduced motion it is a still with a play button. */
export default function Clip({ src, poster, label, className = '', eager = false }: { src: string; poster: string; label: string; className?: string; eager?: boolean }) {
  const reduced = usePrefersReducedMotion()
  const { ref: box, inView, seen } = useInView<HTMLDivElement>('80px')
  const video = useRef<HTMLVideoElement>(null)
  const [want, setWant] = useState<boolean | null>(null) // what the visitor asked for, if anything
  const on = want ?? !reduced
  useEffect(() => {
    const v = video.current
    if (!v) return
    if (inView && on) v.play().catch(() => {}) // a phone that saves power may refuse: the picture stays
    else v.pause()
  }, [inView, on, seen])
  return (
    <div ref={box} className={`group/clip pointer-events-auto relative overflow-hidden bg-[#07090c] ${className}`}>
      <video ref={video} src={seen || eager ? src : undefined} poster={seen || eager ? poster : undefined} muted loop playsInline preload="none" aria-label={label} className="absolute inset-0 h-full w-full object-cover" />
      <button
        type="button"
        onClick={() => setWant(!on)}
        aria-label={`${on ? 'Pause' : 'Play'}: ${label}`}
        className={`absolute bottom-2.5 right-2.5 grid h-9 w-9 place-items-center rounded-full bg-black/60 text-white transition-opacity hover:bg-black/80 focus-visible:opacity-100 ${on ? 'opacity-0 group-hover/clip:opacity-100 [@media(hover:none)]:opacity-100' : ''}`}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>{on ? <path d="M2 1h3v10H2zM7 1h3v10H7z" /> : <path d="M2.5 1v10L11 6z" />}</svg>
      </button>
    </div>
  )
}
