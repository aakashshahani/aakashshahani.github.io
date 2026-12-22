import { useEffect, useRef, useState } from 'react'
import Tile from './Tile'
import { dropWhenSilent } from './silence'
import { useInView, usePageVisible } from './useInView'

// TradePulse's Spark job, run in the browser on the same public feed: one-minute
// event-time windows, 5-second micro-batches, a watermark one minute behind the
// latest trade, each window emitted once when the watermark passes it.
const PRODUCT = 'ETH-USD'
const WINDOW = 60_000
const DELAY = 60_000
const BATCH = 5_000

interface Candle {
  start: number
  o: number
  h: number
  l: number
  c: number
  kind: 'seed' | 'final' | 'open'
}
interface Building {
  start: number
  o: { ts: number; id: number; p: number }
  c: { ts: number; id: number; p: number }
  h: number
  l: number
}

export default function CandlesTile({ className = '' }: { className?: string }) {
  const { ref, inView } = useInView<HTMLElement>('0px')
  const pageVisible = usePageVisible()
  const active = inView && pageVisible
  const [status, setStatus] = useState<'connecting' | 'live' | 'paused' | 'offline'>('paused')
  const [candles, setCandles] = useState<Candle[]>([])
  const [clock, setClock] = useState<{ maxTs: number | null; wm: number | null; late: number; open: number }>({
    maxTs: null,
    wm: null,
    late: 0,
    open: 0,
  })
  const seed = useRef<Candle[]>([])
  const final = useRef<Candle[]>([])
  const open = useRef(new Map<number, Building>())
  const pending = useRef<{ ts: number; id: number; p: number }[]>([])
  const wm = useRef<number | null>(null)
  const maxTs = useRef<number | null>(null)
  const late = useRef(0)

  useEffect(() => {
    if (!active) {
      setStatus((s) => (s === 'offline' ? s : 'paused'))
      return
    }
    setStatus('connecting')
    // earlier minutes: Coinbase's own candles, labelled as such
    if (!seed.current.length) {
      fetch(`https://api.exchange.coinbase.com/products/${PRODUCT}/candles?granularity=60`)
        .then((r) => r.json())
        .then((rows: number[][]) => {
          seed.current = rows
            .slice(0, 24)
            .reverse()
            .map(([t, l, h, o, c]) => ({ start: t * 1000, o, h, l, c, kind: 'seed' as const }))
        })
        .catch(() => {})
    }
    let ws: WebSocket | null = null
    let closed = false
    let retry = 0
    let timer: number | undefined
    const connect = () => {
      ws = new WebSocket('wss://ws-feed.exchange.coinbase.com')
      ws.onopen = () => {
        retry = 0
        ws?.send(JSON.stringify({ type: 'subscribe', product_ids: [PRODUCT], channels: ['matches', 'heartbeat'] }))
      }
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data)
        if (m.type !== 'match') return
        const p = Number(m.price)
        const ts = Date.parse(m.time)
        if (!(p > 0) || !Number.isFinite(ts)) return
        pending.current.push({ ts, id: Number(m.trade_id), p })
        setStatus('live')
      }
      const lost = () => {
        if (closed) return
        setStatus('offline')
        retry += 1
        timer = window.setTimeout(connect, Math.random() * Math.min(30_000, 1000 * 2 ** retry))
      }
      ws.onclose = lost
      dropWhenSilent(ws, lost)
    }
    connect()

    const batch = window.setInterval(() => {
      const rows = pending.current
      pending.current = []
      for (const t of rows) {
        const start = Math.floor(t.ts / WINDOW) * WINDOW
        if (wm.current !== null && start + WINDOW <= wm.current) {
          late.current += 1
          continue
        }
        let b = open.current.get(start)
        if (!b) {
          b = { start, o: t, c: t, h: t.p, l: t.p }
          open.current.set(start, b)
        }
        const before = (a: typeof t, z: typeof t) => a.ts < z.ts || (a.ts === z.ts && a.id < z.id)
        if (before(t, b.o)) b.o = t
        if (before(b.c, t)) b.c = t
        b.h = Math.max(b.h, t.p)
        b.l = Math.min(b.l, t.p)
        if (maxTs.current === null || t.ts > maxTs.current) maxTs.current = t.ts
      }
      if (maxTs.current !== null) wm.current = Math.max(wm.current ?? -Infinity, maxTs.current - DELAY)
      for (const [start, b] of [...open.current]) {
        if (wm.current !== null && start + WINDOW <= wm.current) {
          open.current.delete(start)
          final.current.push({ start, o: b.o.p, h: b.h, l: b.l, c: b.c.p, kind: 'final' })
        }
      }
      const finals = new Set(final.current.map((c) => c.start))
      const opens = [...open.current.values()].map((b) => ({
        start: b.start,
        o: b.o.p,
        h: b.h,
        l: b.l,
        c: b.c.p,
        kind: 'open' as const,
      }))
      const firstLive = Math.min(...[...final.current, ...opens].map((c) => c.start), Infinity)
      setCandles(
        [...seed.current.filter((c) => !finals.has(c.start) && c.start < firstLive), ...final.current, ...opens]
          .sort((a, b) => a.start - b.start)
          .slice(-22),
      )
      setClock({ maxTs: maxTs.current, wm: wm.current, late: late.current, open: open.current.size })
    }, BATCH)

    return () => {
      closed = true
      window.clearInterval(batch)
      window.clearTimeout(timer)
      ws?.close()
    }
  }, [active])

  const W = 520
  const H = 250
  const m = { t: 10, r: 52, b: 22, l: 6 }
  const lo = Math.min(...candles.map((c) => c.l))
  const hi = Math.max(...candles.map((c) => c.h))
  const pad = (hi - lo) * 0.08 || 1
  const y = (v: number) => m.t + ((hi + pad - v) / (hi - lo + 2 * pad)) * (H - m.t - m.b)
  const slot = (W - m.l - m.r) / 22
  const hhmm = (t: number) => new Date(t).toISOString().slice(11, 16)
  const fmtT = (t: number | null) => (t === null ? '…' : new Date(t).toISOString().slice(11, 19))

  return (
    <Tile
      rootRef={ref}
      id="tradepulse"
      name="TradePulse"
      what="Live ether trades aggregated into one-minute candles"
      status={status}
      metric={{ value: '0', label: 'duplicate or missing minutes after killing Spark' }}
      demo="https://tradepulse-live.vercel.app"
      className={className}
    >
      <div className="flex h-full flex-col">
        <div className="tnum grid grid-cols-3 gap-2 px-4 pt-3 text-[11.5px]">
          <p>
            <span className="block text-screen-dim">latest trade</span>
            {fmtT(clock.maxTs)}
          </p>
          <p>
            <span className="block text-screen-dim">watermark</span>
            <span className="text-[#a99bff]">{fmtT(clock.wm)}</span>
          </p>
          <p>
            <span className="block text-screen-dim">open windows, late</span>
            {clock.open}, {clock.late}
          </p>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="min-h-0 w-full flex-1" role="img" aria-label="One-minute ether candles">
          {candles.length > 0 &&
            candles.map((c, i) => {
              const x = m.l + i * slot + slot / 2
              const up = c.c >= c.o
              const color = c.kind === 'seed' ? '#4a5260' : up ? '#2bd48f' : '#ff6b5b'
              const top = y(Math.max(c.o, c.c))
              const h = Math.max(1.5, y(Math.min(c.o, c.c)) - top)
              return (
                <g key={c.start}>
                  <line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth={1.2} />
                  <rect
                    x={x - slot * 0.32}
                    width={slot * 0.64}
                    y={top}
                    height={h}
                    fill={c.kind === 'open' || (up && c.kind === 'final') ? 'none' : color}
                    stroke={c.kind === 'open' ? '#c8ced8' : color}
                    strokeDasharray={c.kind === 'open' ? '3 2' : undefined}
                    strokeWidth={1.3}
                  />
                  {i % 5 === 0 && (
                    <text x={x} y={H - 6} textAnchor="middle" fontSize={10} fill="#8c94a1">
                      {hhmm(c.start)}
                    </text>
                  )}
                </g>
              )
            })}
          {candles.length > 0 &&
            [hi, (hi + lo) / 2, lo].map((v) => (
              <text key={v} x={W - m.r + 6} y={y(v) + 3} fontSize={10} fill="#8c94a1" className="tnum">
                {v.toFixed(2)}
              </text>
            ))}
        </svg>
        <p className="px-4 pb-2 text-[11.5px] text-screen-dim">
          Grey: Coinbase's own candles. Colour: closed here from live trades. Dashed: still open, waiting for the
          watermark.
        </p>
      </div>
    </Tile>
  )
}
