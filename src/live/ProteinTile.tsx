import { useEffect, useRef, useState } from 'react'
import Tile from './Tile'
import { useInView } from './useInView'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'

// Three held-out proteins with no relative in training, from the binding-site
// project's site: its best prediction, a middling one and a poor one.
interface Protein {
  id: string
  name: string
  organism?: string
  seq: string
  labels: string
  probs: number[]
  structure: string
  auprc: number
  found: number
  true_sites: number
  false_alarms: number
}

declare global {
  interface Window {
    $3Dmol?: any // eslint-disable-line @typescript-eslint/no-explicit-any
  }
}

let loader: Promise<void> | null = null
function load3Dmol() {
  if (window.$3Dmol) return Promise.resolve()
  loader ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/3Dmol/2.4.2/3Dmol-min.js'
    s.onload = () => resolve()
    s.onerror = reject
    document.head.appendChild(s)
  })
  return loader
}

function ramp(t: number) {
  // slate grey for unlikely residues, through violet, to hot pink for the likeliest
  const stops = [
    [92, 98, 114],
    [118, 104, 196],
    [178, 128, 255],
    [255, 170, 238],
  ]
  const x = Math.max(0, Math.min(0.999, t)) * (stops.length - 1)
  const i = Math.floor(x)
  const f = x - i
  const c = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

export default function ProteinTile({ className = '' }: { className?: string }) {
  const { ref, inView, seen } = useInView<HTMLElement>()
  const reduced = usePrefersReducedMotion()
  const host = useRef<HTMLDivElement | null>(null)
  const viewer = useRef<any>(null) // eslint-disable-line @typescript-eslint/no-explicit-any
  const pdbs = useRef(new Map<string, string>())
  const [proteins, setProteins] = useState<Protein[]>([])
  const [pick, setPick] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    if (!seen || proteins.length) return
    Promise.all([fetch('/demos/protein/proteins.json').then((r) => r.json()), load3Dmol()])
      .then(([d]) => setProteins(d.proteins))
      .catch(() => setState('error'))
  }, [seen, proteins.length])

  useEffect(() => {
    const p = proteins[pick]
    if (!p || !host.current || !window.$3Dmol) return
    let cancelled = false
    setState('loading')
    ;(async () => {
      try {
        if (!pdbs.current.has(p.id)) pdbs.current.set(p.id, await fetch(p.structure).then((r) => r.text()))
        if (cancelled) return
        viewer.current ??= window.$3Dmol.createViewer(host.current, { backgroundColor: '#07090c' })
        const v = viewer.current
        v.clear()
        v.addModel(pdbs.current.get(p.id), 'pdb')
        v.setStyle({}, { cartoon: { colorfunc: (a: { resi: number }) => ramp(p.probs[a.resi - 1] ?? 0) } })
        const sites = [...p.labels].flatMap((c, i) => (c === '1' ? [i + 1] : []))
        v.addStyle({ resi: sites, atom: 'CA' }, { sphere: { radius: 1.5, color: '#f2b92a' } })
        // frame the confidently modelled core, not AlphaFold's floppy tails
        const core = [
          ...new Set(
            v
              .getModel()
              .selectedAtoms({})
              .filter((a: { b: number }) => a.b >= 50)
              .map((a: { resi: number }) => a.resi),
          ),
        ]
        v.zoomTo(core.length > 20 ? { resi: core } : {})
        v.render()
        setState('ready')
      } catch {
        if (!cancelled) setState('error')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [proteins, pick])

  useEffect(() => {
    const v = viewer.current
    if (!v || state !== 'ready') return
    if (inView && !reduced) v.spin('y', 0.4)
    else v.spin(false)
  }, [inView, reduced, state])

  const p = proteins[pick]
  return (
    <Tile
      rootRef={ref}
      id="proteinbind"
      name="ProteinBind"
      what="Where drugs bind, from sequence alone"
      status={state === 'error' ? 'offline' : 'idle'}
      statusText={state === 'loading' ? 'loading structure' : state === 'error' ? 'structure unavailable' : 'drag to turn'}
      metric={{ value: '46%', label: 'of the benchmark leaked; I re-measured' }}
      demo="https://protein-binding-sites.vercel.app"
      className={className}
    >
      <div className="flex h-full flex-col">
        <div className="relative min-h-0 flex-1">
          <div ref={host} className="absolute inset-0" aria-label="3D protein structure coloured by predicted binding probability" />
          {p && (
            <div className="pointer-events-none absolute left-3 top-3 max-w-[75%] rounded-md bg-black/55 px-2.5 py-1.5 text-[12px] leading-snug backdrop-blur">
              <p className="font-semibold">{p.name}</p>
              <p className="text-screen-dim">
                {p.found} of {p.true_sites} real sites found, {p.false_alarms} false alarm{p.false_alarms === 1 ? '' : 's'}
              </p>
            </div>
          )}
        </div>
        <div className="border-t border-screen-line px-4 py-2.5">
          <div className="flex gap-1.5" role="group" aria-label="Choose a protein">
            {proteins.map((q, i) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setPick(i)}
                aria-pressed={pick === i}
                className={`tnum flex-1 rounded-md border px-2 py-1 text-[12px] ${pick === i ? 'border-screen-text text-screen-text' : 'border-screen-line text-screen-dim hover:text-screen-text'}`}
              >
                {['best', 'middling', 'poor'][i]} {q.auprc.toFixed(2)}
              </button>
            ))}
          </div>
          <p className="mt-1.5 flex items-center gap-3 text-[11.5px] text-screen-dim">
            <span className="inline-block h-2 w-14 rounded-full" style={{ background: `linear-gradient(90deg, ${ramp(0)}, ${ramp(1)})` }} />
            predicted
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#f2b92a]" /> real binding residue
          </p>
        </div>
      </div>
    </Tile>
  )
}
