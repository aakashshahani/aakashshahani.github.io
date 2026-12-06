import { useEffect, useMemo, useState } from 'react'
import Tile from './Tile'
import { useInView } from './useInView'

// FraudGuard's validation sweep, exported for its own site: at each threshold,
// how many of 88,581 held-out transactions get flagged and how many are fraud.
interface Table {
  thresholds: number[]
  tp: number[]
  fp: number[]
  positives: number
  n: number
}

const FN_COST = 10 // a missed fraud costs ten blocked good customers

export default function FraudTile({ className = '' }: { className?: string }) {
  const { ref, seen } = useInView<HTMLElement>()
  const [T, setT] = useState<Table | null>(null)
  const [chosen, setChosen] = useState(0.0783)
  const [i, setI] = useState<number | null>(null)

  useEffect(() => {
    if (!seen || T) return
    fetch('/demos/fraudguard/results.json')
      .then((r) => r.json())
      .then((d) => {
        setT(d.validation.table)
        setChosen(d.threshold.threshold)
      })
  }, [seen, T])

  const at = useMemo(
    () => (k: number) => {
      if (!T) return null
      const tp = T.tp[k]
      const fp = T.fp[k]
      const fn = T.positives - tp
      return { tp, fp, fn, cost: (FN_COST * fn + fp) / T.n, recall: tp / T.positives, precision: tp + fp ? tp / (tp + fp) : 1 }
    },
    [T],
  )
  const best = useMemo(() => {
    if (!T) return 0
    let b = 0
    T.thresholds.forEach((_, k) => {
      if (at(k)!.cost < at(b)!.cost) b = k
    })
    return b
  }, [T, at])
  const nearest = useMemo(
    () => (T ? T.thresholds.reduce((b, t, k) => (Math.abs(t - chosen) < Math.abs(T.thresholds[b] - chosen) ? k : b), 0) : 0),
    [T, chosen],
  )
  const k = i ?? nearest
  const r = T ? at(k) : null
  const per = (x: number) => (T ? Math.round((x / T.n) * 10_000).toLocaleString() : '…')

  // cost curve, log threshold on x
  // draw in real pixels so labels stay the same size however wide the tile is
  const [box, setBox] = useState<SVGSVGElement | null>(null)
  const [{ W, H }, setDims] = useState({ W: 380, H: 150 })
  useEffect(() => {
    if (!box) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      if (width > 0 && height > 0) setDims({ W: Math.round(width), H: Math.round(height) })
    })
    ro.observe(box)
    return () => ro.disconnect()
  }, [box])
  const path = useMemo(() => {
    if (!T) return { d: '', x: (_q: number) => 0, y: (_c: number) => 0, none: 0 }
    const lx = T.thresholds.map((t) => Math.log10(t))
    const x0 = Math.min(...lx)
    const x1 = Math.max(...lx)
    const costs = T.thresholds.map((_, q) => at(q)!.cost)
    const none = (FN_COST * T.positives) / T.n
    const ymax = Math.max(...costs.filter((c) => c < none * 1.6), none) * 1.05
    const x = (q: number) => 8 + ((lx[q] - x0) / (x1 - x0)) * (W - 16)
    const y = (c: number) => 8 + (1 - Math.min(c, ymax) / ymax) * (H - 24)
    const d = costs.map((c, q) => `${q ? 'L' : 'M'}${x(q).toFixed(1)},${y(c).toFixed(1)}`).join('')
    return { d, x, y, none: y(none) }
  }, [T, at, W, H])

  return (
    <Tile
      rootRef={ref}
      id="fraudguard"
      name="FraudGuard"
      what="Where to draw the line on a suspicious card payment"
      status={T ? 'idle' : 'connecting'}
      statusText={T ? 'drag the threshold' : 'loading'}
      metric={{ value: '2.3 ms', label: 'per decision, down from 64 after profiling' }}
      demo="https://fraudguard-ml.vercel.app"
      className={className}
    >
      <div className="flex h-full flex-col px-4 py-3">
        <p className="text-[13px] text-screen-dim">Out of every 10,000 payments, at this setting the model</p>
        <div className="tnum mt-2 grid grid-cols-3 gap-2">
          {[
            { v: r ? per(r.tp) : '…', l: 'frauds caught', c: 'text-up' },
            { v: r ? per(r.fn) : '…', l: 'frauds missed', c: 'text-down' },
            { v: r ? per(r.fp) : '…', l: 'good customers blocked', c: 'text-[#f2b92a]' },
          ].map((s) => (
            <div key={s.l} className="rounded-lg bg-screen-2 px-3 py-2.5">
              <p className={`font-display text-[30px] font-bold leading-none ${s.c}`}>{s.v}</p>
              <p className="mt-1 text-[12px] leading-tight text-screen-dim">{s.l}</p>
            </div>
          ))}
        </div>
        <label className="mt-4 block text-[13px]">
          <span className="flex justify-between">
            <span>
              Flag a payment when risk is above <span className="tnum font-semibold">{T ? T.thresholds[k].toFixed(4) : '…'}</span>
            </span>
            <span className="text-screen-dim">{r ? `${(r.recall * 100).toFixed(0)}% of fraud caught` : ''}</span>
          </span>
          <input
            type="range"
            min={0}
            max={T ? T.thresholds.length - 1 : 0}
            value={k}
            onChange={(e) => setI(Number(e.target.value))}
            className="mt-2 w-full accent-[#f2b92a]"
            aria-label="Decision threshold"
          />
        </label>
        <svg ref={setBox} viewBox={`0 0 ${W} ${H}`} className="mt-2 min-h-[110px] w-full flex-1" role="img" aria-label="Expected cost by threshold">
          {T && (
            <>
              <line x1={8} x2={W - 8} y1={path.none} y2={path.none} stroke="#3a414d" strokeDasharray="4 3" />
              <text x={W - 8} y={(path.none ?? 0) - 5} textAnchor="end" fontSize={11} fill="#8c94a1">
                cost of flagging nothing
              </text>
              <path d={path.d} fill="none" stroke="#e7eaef" strokeWidth={2} />
              <circle cx={path.x(best)} cy={path.y(at(best)!.cost)} r={7} fill="none" stroke="#2bd48f" strokeWidth={1.5} />
              <circle cx={path.x(k)} cy={path.y(r!.cost)} r={5} fill="#f2b92a" />
              <text x={8} y={H - 2} fontSize={11} fill="#8c94a1">
                lower threshold: block more
              </text>
              <text x={W - 8} y={H - 2} textAnchor="end" fontSize={11} fill="#8c94a1">
                higher: let more through
              </text>
            </>
          )}
        </svg>
        <p className="text-[12px] leading-snug text-screen-dim">
          A missed fraud is priced at ten blocked customers. The green ring is the cheapest setting, picked on
          validation before the test set was opened.{' '}
          {i !== null && (
            <button type="button" onClick={() => setI(null)} className="underline underline-offset-4 hover:text-screen-text">
              Back to it
            </button>
          )}
        </p>
      </div>
    </Tile>
  )
}
