import { useState } from 'react'
import Tile from './Tile'
import { useInView } from './useInView'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { ProteinViewer, ramp, useProteins } from './protein'

export default function ProteinTile({ className = '' }: { className?: string }) {
  const { ref, inView, seen } = useInView<HTMLElement>()
  const reduced = usePrefersReducedMotion()
  const { proteins, failed } = useProteins(seen)
  const [pick, setPick] = useState(0)
  const [view, setView] = useState<'loading' | 'ready' | 'error'>('loading')
  const state = failed ? 'error' : view

  const p = proteins[pick]
  return (
    <Tile
      rootRef={ref}
      id="proteinbind"
      name="ProteinBind"
      what="Binding-site prediction from protein sequence"
      status={state === 'error' ? 'offline' : 'idle'}
      statusText={state === 'loading' ? 'loading structure' : state === 'error' ? 'structure unavailable' : 'drag to turn'}
      metric={{ value: '46%', label: 'of the standard test set overlaps with training data' }}
      demo="https://protein-binding-sites.vercel.app"
      className={className}
    >
      <div className="flex h-full flex-col">
        <div className="relative min-h-0 flex-1">
          <ProteinViewer protein={p} spin={inView && !reduced} onState={setView} className="absolute inset-0" />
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
