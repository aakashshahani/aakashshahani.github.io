import { useEffect, useMemo, useState } from 'react'
import Tile from './Tile'
import { useInView } from './useInView'

// NewsRec's trained user encoder and item vectors, exported for its own site:
// the same attention pooling and dot-product scoring that serving/service.py runs,
// over a sample of one day of MIND news (the dataset's terms do not allow passing all of it on).
interface Catalog {
  ids: string[]
  titles: string[]
  categories: string[]
  menu: number[]
}
interface Model {
  dim: number
  Wp: number[]
  bp: number[]
  q: number[]
  mean: number[]
}
interface Engine {
  catalog: Catalog
  model: Model
  V: Float32Array
  N: number
}

const SECTION: Record<string, string> = {
  news: 'News',
  sports: 'Sports',
  finance: 'Finance',
  lifestyle: 'Lifestyle',
  foodanddrink: 'Food',
  travel: 'Travel',
  health: 'Health',
  autos: 'Autos',
  weather: 'Weather',
  entertainment: 'Entertainment',
  music: 'Music',
  movies: 'Movies',
  tv: 'TV',
  video: 'Video',
  kids: 'Kids',
}

// a_i = q . tanh(Wp h_i + bp); w = softmax(a); user = sum_i w_i h_i
function userVector(e: Engine, rows: number[]) {
  const { model, V } = e
  const D = model.dim
  if (!rows.length) return Float32Array.from(model.mean)
  const a = rows.map((r) => {
    let s = 0
    for (let j = 0; j < D; j++) {
      let p = model.bp[j]
      for (let k = 0; k < D; k++) p += V[r * D + k] * model.Wp[j * D + k]
      s += Math.tanh(p) * model.q[j]
    }
    return s
  })
  const m = Math.max(...a)
  const ex = a.map((x) => Math.exp(x - m))
  const z = ex.reduce((x, y) => x + y, 0)
  const u = new Float32Array(D)
  rows.forEach((r, i) => {
    for (let k = 0; k < D; k++) u[k] += (ex[i] / z) * V[r * D + k]
  })
  return u
}

function recommend(e: Engine, rows: number[], k = 6) {
  const t0 = performance.now()
  const D = e.model.dim
  const u = userVector(e, rows)
  const scores = new Float32Array(e.N)
  for (let i = 0; i < e.N; i++) {
    let s = 0
    for (let j = 0; j < D; j++) s += e.V[i * D + j] * u[j]
    scores[i] = s
  }
  const order = Array.from({ length: e.N }, (_, i) => i).sort((x, y) => scores[y] - scores[x])
  const read = new Set(rows)
  // MIND repeats some headlines under different ids; show each title once
  const seen = new Set(rows.map((r) => e.catalog.titles[r]))
  const top: number[] = []
  for (const i of order) {
    if (read.has(i) || seen.has(e.catalog.titles[i])) continue
    seen.add(e.catalog.titles[i])
    top.push(i)
    if (top.length === k) break
  }
  return { top, ms: performance.now() - t0 }
}

export default function RecommenderTile({ className = '' }: { className?: string }) {
  const { ref, seen } = useInView<HTMLElement>()
  const [engine, setEngine] = useState<Engine | null>(null)
  const [read, setRead] = useState<number[]>([])
  const [cat, setCat] = useState<string>('all')
  const [before, setBefore] = useState<number[]>([])

  useEffect(() => {
    if (!seen || engine) return
    Promise.all([
      fetch('/demos/newsrec/catalog.json').then((r) => r.json()),
      fetch('/demos/newsrec/model.json').then((r) => r.json()),
      fetch('/demos/newsrec/vectors.bin').then((r) => r.arrayBuffer()),
    ]).then(([catalog, model, buf]: [Catalog, Model, ArrayBuffer]) => {
      const V = new Float32Array(buf)
      setEngine({ catalog, model, V, N: V.length / model.dim })
    })
  }, [seen, engine])

  const result = useMemo(() => (engine ? recommend(engine, read) : null), [engine, read])
  const moved = new Set((result?.top ?? []).filter((i) => !before.includes(i)))

  const cats = useMemo(
    () => (engine ? [...new Set(engine.catalog.menu.map((i) => engine.catalog.categories[i]))].slice(0, 6) : []),
    [engine],
  )
  const menu = engine ? engine.catalog.menu.filter((i) => cat === 'all' || engine.catalog.categories[i] === cat) : []
  const toggle = (i: number) => {
    setBefore(result?.top ?? [])
    setRead((r) => (r.includes(i) ? r.filter((x) => x !== i) : [...r, i].slice(-8)))
  }
  const t = engine?.catalog

  return (
    <Tile
      rootRef={ref}
      id="newsrec"
      name="NewsRec"
      what="News recommendations based on what you click"
      status={engine ? 'idle' : 'connecting'}
      statusText={engine ? (result ? `re-ranked ${engine.N} articles in ${result.ms.toFixed(1)} ms` : 'ready') : 'loading the model'}
      metric={{ value: '+0.139', label: 'AUC over the best classical recommender' }}
      demo="https://newsrec.vercel.app"
      className={className}
    >
      <div className="grid h-full grid-rows-[auto_1fr] sm:grid-cols-2 sm:grid-rows-1">
        <div className="flex min-h-0 flex-col border-b border-screen-line sm:border-b-0 sm:border-r">
          <p className="px-4 pt-3 text-[13px] font-semibold">Click what you'd read</p>
          <div className="flex flex-wrap gap-1.5 px-4 pt-2" role="group" aria-label="Filter by section">
            {['all', ...cats].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={`rounded-full border px-2.5 py-0.5 text-[11.5px] ${cat === c ? 'border-screen-text bg-screen-text text-screen' : 'border-screen-line text-screen-dim hover:text-screen-text'}`}
              >
                {c === 'all' ? 'All' : (SECTION[c] ?? c)}
              </button>
            ))}
          </div>
          <ul className="mt-2 max-h-[180px] min-h-0 flex-1 overflow-y-auto px-2 pb-2 sm:max-h-none">
            {t &&
              menu.map((i) => {
                const on = read.includes(i)
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => toggle(i)}
                      aria-pressed={on}
                      className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-[13px] leading-snug transition-colors ${on ? 'bg-[#2a2f6e] text-screen-text' : 'text-screen-dim hover:bg-screen-2 hover:text-screen-text'}`}
                    >
                      <span
                        className={`mt-[3px] grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[4px] border text-[10px] ${on ? 'border-[#8a94ff] bg-[#8a94ff] text-screen' : 'border-screen-dim/60'}`}
                        aria-hidden
                      >
                        {on ? '✓' : ''}
                      </span>
                      {t.titles[i]}
                    </button>
                  </li>
                )
              })}
          </ul>
        </div>
        <div className="flex min-h-0 flex-col">
          <p className="px-4 pt-3 text-[13px] font-semibold">
            {read.length ? `Picked for you from ${read.length} click${read.length > 1 ? 's' : ''}` : 'Before any clicks: the average reader'}
          </p>
          <ol tabIndex={0} aria-label="Recommended articles" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-4 py-2">
            {t &&
              result?.top.map((i, rank) => (
                <li
                  key={i}
                  className={`rounded-md border px-2.5 py-1.5 text-[13px] leading-snug transition-colors duration-700 ${moved.has(i) && read.length ? 'border-[#8a94ff]/70 bg-[#8a94ff]/10' : 'border-screen-line'}`}
                >
                  <span className="tnum mr-1.5 text-screen-dim">{rank + 1}</span>
                  {t.titles[i]}
                  <span className="ml-1.5 text-[11px] text-screen-dim">{SECTION[t.categories[i]] ?? t.categories[i]}</span>
                </li>
              ))}
          </ol>
          {read.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setBefore([])
                setRead([])
              }}
              className="mx-4 mb-2 self-start text-[12px] text-screen-dim underline underline-offset-4 hover:text-screen-text"
            >
              Clear my clicks
            </button>
          )}
        </div>
      </div>
    </Tile>
  )
}
