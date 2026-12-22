import { useEffect, useRef, useState } from 'react'
import { dropWhenSilent } from './silence'
import { useCanvasSize } from './useInView'

// Coinbase's public Advanced Trade feed: level-2 book and trades, no account needed.
const WS_URL = 'wss://advanced-trade-ws.coinbase.com'
const PRODUCT = 'BTC-USD'
export const TICK_MS = 250
const COL_PX = 3
const ROWS = 64

interface Column {
  sizes: Float32Array // resting size per price row (both sides)
  lo: number // price at the bottom of row 0 when this column was sampled
  bid: number
  ask: number
}
interface Trade {
  t: number
  price: number
  size: number
  buy: boolean // a buyer crossed the spread (Coinbase reports the maker's side)
}
export type Level = [price: number, size: number]

/** Heat ramp for resting size: deep teal through amber to white. */
function heat(v: number): string {
  const stops = [
    [10, 22, 30],
    [17, 94, 108],
    [43, 160, 150],
    [232, 190, 80],
    [255, 246, 220],
  ]
  const x = Math.max(0, Math.min(0.999, v)) * (stops.length - 1)
  const i = Math.floor(x)
  const f = x - i
  const a = stops[i]
  const b = stops[i + 1]
  return `rgb(${a.map((c, k) => Math.round(c + (b[k] - c) * f)).join(',')})`
}

/**
 * Bitcoin's live order book, sampled four times a second into heatmap columns.
 * Connects only while `active`, reconnects with jittered backoff like tickforge's recorder.
 */
export function useOrderBook(active: boolean) {
  const [status, setStatus] = useState<'connecting' | 'live' | 'paused' | 'offline'>('paused')
  const [last, setLast] = useState<{ price: number; up: boolean } | null>(null)
  const [ladder, setLadder] = useState<{ asks: Level[]; bids: Level[] }>({ asks: [], bids: [] })
  const book = useRef({ bids: new Map<number, number>(), asks: new Map<number, number>() })
  const cols = useRef<Column[]>([])
  const trades = useRef<Trade[]>([])
  const view = useRef<{ center: number; step: number } | null>(null)
  const scale = useRef(1)

  useEffect(() => {
    if (!active) {
      setStatus((s) => (s === 'offline' ? s : 'paused'))
      return
    }
    setStatus('connecting')
    let ws: WebSocket | null = null
    let closed = false
    let retry = 0
    let timer: number | undefined

    const connect = () => {
      ws = new WebSocket(WS_URL)
      ws.onopen = () => {
        retry = 0
        for (const channel of ['level2', 'market_trades', 'heartbeats']) {
          ws?.send(JSON.stringify({ type: 'subscribe', product_ids: [PRODUCT], channel }))
        }
      }
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data)
        if (msg.channel === 'l2_data') {
          for (const ev of msg.events ?? []) {
            if (ev.type === 'snapshot') {
              book.current.bids.clear()
              book.current.asks.clear()
            }
            for (const u of ev.updates ?? []) {
              const side = u.side === 'bid' ? book.current.bids : book.current.asks
              const p = Number(u.price_level)
              const q = Number(u.new_quantity)
              if (q === 0) side.delete(p)
              else side.set(p, q)
            }
          }
          setStatus('live')
        } else if (msg.channel === 'market_trades') {
          for (const ev of msg.events ?? []) {
            if (ev.type !== 'update') continue
            for (const t of ev.trades ?? []) {
              const price = Number(t.price)
              trades.current.push({ t: Date.now(), price, size: Number(t.size), buy: t.side === 'SELL' })
              setLast((prev) => ({ price, up: prev ? price >= prev.price : true }))
            }
          }
        }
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

    const sampler = window.setInterval(() => {
      const { bids, asks } = book.current
      if (!bids.size || !asks.size) return
      let bid = -Infinity
      for (const p of bids.keys()) if (p > bid) bid = p
      let ask = Infinity
      for (const p of asks.keys()) if (p < ask) ask = p
      const mid = (bid + ask) / 2
      if (!view.current || Math.abs(mid - view.current.center) > view.current.step * ROWS * 0.3) {
        const raw = mid * 0.00004
        const mag = 10 ** Math.floor(Math.log10(raw))
        const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
        view.current = { center: Math.round(mid / step) * step, step }
      }
      const { center, step } = view.current
      const lo = center - (ROWS / 2) * step
      const sizes = new Float32Array(ROWS)
      for (const side of [bids, asks]) {
        for (const [p, q] of side) {
          const r = Math.floor((p - lo) / step)
          if (r >= 0 && r < ROWS) sizes[r] += q
        }
      }
      cols.current.push({ sizes, lo, bid, ask })
      if (cols.current.length > 800) cols.current.shift()
      // calibrate: the median nonzero level sits mid-ramp, like tickforge's terminal
      const nz = Array.from(sizes)
        .filter((v) => v > 0)
        .sort((a, b) => a - b)
      if (nz.length) scale.current = scale.current * 0.9 + nz[Math.floor(nz.length / 2)] * 0.1
      const sortedAsks = [...asks.entries()].sort((a, b) => a[0] - b[0]).slice(0, 6).reverse()
      const sortedBids = [...bids.entries()].sort((a, b) => b[0] - a[0]).slice(0, 6)
      setLadder({ asks: sortedAsks, bids: sortedBids })
    }, TICK_MS)

    return () => {
      closed = true
      window.clearInterval(sampler)
      window.clearTimeout(timer)
      ws?.close()
    }
  }, [active])

  return { status, last, ladder, cols, trades, view, scale }
}

export type OrderBookFeed = ReturnType<typeof useOrderBook>

/** The heatmap itself: resting size by price over time, best bid and ask, trades as dots. */
export function Heatmap({
  feed,
  active,
  className = '',
  background = '#07090c',
  axis = false,
  bottomPad = 0,
  topPad = 0,
}: {
  feed: OrderBookFeed
  active: boolean
  className?: string
  background?: string
  axis?: boolean // price scale and a last-price tag on the right edge
  bottomPad?: number // keep the price range clear of anything laid over the bottom
  topPad?: number // and of anything laid over the top
}) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const size = useCanvasSize(canvas)
  const { cols, trades, view, scale } = feed

  useEffect(() => {
    if (!active || !canvas) return
    let raf = 0
    const draw = () => {
      const ctx = canvas.getContext('2d')
      if (!ctx || !view.current) {
        raf = requestAnimationFrame(draw)
        return
      }
      const { w, h: fullH, dpr } = size
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = background
      ctx.fillRect(0, 0, w, fullH)
      const h = fullH - bottomPad - topPad
      ctx.translate(0, topPad)
      const n = Math.floor(w / COL_PX)
      const list = cols.current.slice(-n)
      // columns start wide and narrow to 3 px as history builds, so the screen is never half empty
      const cw = Math.max(COL_PX, w / Math.max(1, list.length))
      const rowH = h / ROWS
      const { center, step } = view.current
      const lo = center - (ROWS / 2) * step
      const y = (p: number) => h - ((p - lo) / step) * rowH
      const s = Math.max(scale.current, 1e-9)
      list.forEach((c, i) => {
        const x = w - (list.length - i) * cw
        for (let r = 0; r < ROWS; r++) {
          const v = c.sizes[r]
          if (!v) continue
          ctx.fillStyle = heat(Math.log1p(v / s) / Math.log1p(40))
          ctx.fillRect(x, y(c.lo + (r + 1) * step), cw + 0.5, rowH + 0.5)
        }
      })
      for (const [key, color] of [
        ['ask', 'rgba(255,107,91,0.9)'],
        ['bid', 'rgba(43,212,143,0.9)'],
      ] as const) {
        ctx.strokeStyle = color
        ctx.lineWidth = axis ? 2.2 : 1.4
        ctx.beginPath()
        list.forEach((c, i) => {
          const x = w - (list.length - i - 0.5) * cw
          const yy = y(c[key])
          if (i === 0) ctx.moveTo(x, yy)
          else ctx.lineTo(x, yy)
        })
        ctx.stroke()
      }
      const now = Date.now()
      const span = Math.max(n, list.length) * TICK_MS
      trades.current = trades.current.filter((t) => now - t.t < span)
      for (const t of trades.current) {
        const x = w - ((now - t.t) / TICK_MS) * cw
        const r = axis ? Math.min(16, 3 + Math.sqrt(t.size) * 11) : Math.min(11, 1.6 + Math.sqrt(t.size) * 7)
        ctx.fillStyle = t.buy ? 'rgba(43,212,143,0.9)' : 'rgba(255,107,91,0.9)'
        ctx.beginPath()
        ctx.arc(x, y(t.price), r, 0, Math.PI * 2)
        ctx.fill()
        if (axis) {
          ctx.strokeStyle = 'rgba(5,7,10,0.9)'
          ctx.lineWidth = 1.5
          ctx.stroke()
        }
      }
      if (axis && list.length) {
        // price scale: a few round prices, labelled on the right
        ctx.font = '600 12px "Bricolage Grotesque", system-ui, sans-serif'
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        const span = ROWS * step
        const tick = [1, 2, 5, 10, 20, 50, 100].map((m) => m * 10 ** Math.floor(Math.log10(span / 6))).find((t) => span / t <= 6) ?? span / 5
        for (let p = Math.ceil(lo / tick) * tick; p < lo + span; p += tick) {
          const yy = y(p)
          if (yy < (topPad ? 14 : 70) || yy > h - 10) continue
          ctx.fillStyle = 'rgba(255,255,255,0.14)'
          ctx.fillRect(w - 86, yy, 86, 1)
          ctx.fillStyle = 'rgba(255,255,255,0.62)'
          ctx.fillText(`$${p.toLocaleString('en-US', { maximumFractionDigits: 2 })}`, w - 10, yy - 9)
        }
        // last price tag at the newest column
        const lastTrade = trades.current[trades.current.length - 1]
        const c = list[list.length - 1]
        const px = lastTrade ? lastTrade.price : (c.bid + c.ask) / 2
        const yy = Math.max(topPad ? 14 : 80, Math.min(h - 14, y(px)))
        const label = `$${px.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        ctx.font = '700 14px "Bricolage Grotesque", system-ui, sans-serif'
        const tw = ctx.measureText(label).width + 16
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.roundRect(w - tw - 8, yy - 13, tw, 26, 6)
        ctx.fill()
        ctx.fillStyle = '#05070a'
        ctx.fillText(label, w - 16, yy + 1)
        ctx.fillStyle = 'rgba(255,255,255,0.7)'
        ctx.font = '500 12px "Bricolage Grotesque", system-ui, sans-serif'
        ctx.fillText('now', w - tw - 16, yy + 1)
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [active, canvas, size, background, axis, bottomPad, topPad, cols, trades, view, scale])

  return (
    <canvas
      ref={setCanvas}
      className={className}
      aria-label="Heatmap of resting bitcoin orders by price over time, with trades as dots"
    />
  )
}

export const fmtPrice = (p: number) =>
  p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
