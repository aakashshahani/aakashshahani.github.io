import { useEffect, useRef, useState } from 'react'

// Three held-out proteins with no relative in training, from the binding-site
// project's site: its best prediction, a middling one and a poor one.
export interface Protein {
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
    s.integrity = 'sha512-hMLvWa58N20AYqzvAVgf4Utdz0jGshnzaknHRzQSm3I7TUeN6ehikRsICUbDB8JIt625tPV3a3s6I9BMrxT0Gg=='; s.crossOrigin = 'anonymous' // only this very file is run
    s.onload = () => resolve()
    s.onerror = reject
    document.head.appendChild(s)
  })
  return loader
}

/** Slate grey for unlikely residues, through violet, to hot pink for the likeliest. */
export function ramp(t: number) {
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

/** The three proteins plus the 3Dmol library, fetched once `load` turns true. */
export function useProteins(load: boolean) {
  const [proteins, setProteins] = useState<Protein[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!load || proteins.length) return
    Promise.all([fetch('/demos/protein/proteins.json').then((r) => r.json()), load3Dmol()])
      .then(([d]) => setProteins(d.proteins))
      .catch(() => setFailed(true))
  }, [load, proteins.length])
  return { proteins, failed }
}

/** AlphaFold's structure, cartoon coloured by predicted binding probability, real sites as spheres. */
export function ProteinViewer({
  protein,
  spin,
  className = '',
  background = '#07090c',
  onState,
}: {
  protein: Protein | undefined
  spin: boolean
  className?: string
  background?: string
  onState?: (s: 'loading' | 'ready' | 'error') => void
}) {
  const host = useRef<HTMLDivElement | null>(null)
  const viewer = useRef<any>(null) // eslint-disable-line @typescript-eslint/no-explicit-any
  const pdbs = useRef(new Map<string, string>())
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const p = protein
    if (!p || !host.current || !window.$3Dmol) return
    let cancelled = false
    setReady(false)
    onState?.('loading')
    ;(async () => {
      try {
        if (!pdbs.current.has(p.id)) pdbs.current.set(p.id, await fetch(p.structure).then((r) => r.text()))
        if (cancelled) return
        viewer.current ??= window.$3Dmol.createViewer(host.current, { backgroundColor: background })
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
        setReady(true)
        onState?.('ready')
      } catch {
        if (!cancelled) onState?.('error')
      }
    })()
    return () => {
      cancelled = true
    }
    // onState is a notifier; re-running the load when its identity changes would refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [protein, background])

  useEffect(() => {
    const v = viewer.current
    if (!v || !ready) return
    if (spin) v.spin('y', 0.4)
    else v.spin(false)
  }, [spin, ready])

  // 3Dmol sizes its canvas once; follow the box when the layout changes
  useEffect(() => {
    const el = host.current
    if (!el) return
    const ro = new ResizeObserver(() => viewer.current?.resize())
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div
      ref={host}
      className={className}
      aria-label="3D protein structure coloured by predicted binding probability"
    />
  )
}
