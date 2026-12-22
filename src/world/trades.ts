import { useEffect, useState } from 'react'
import { dropWhenSilent } from '../live/silence'

/**
 * Live BTC-USD trades from Coinbase's public feed (the same one tickforge and TradePulse
 * use; no key needed). Connected only while the tab is visible. Coinbase reports the
 * maker's side, so a trade marked SELL means a buyer crossed the spread.
 */

export interface Trade {
  at: number // performance.now() when it arrived
  price: number
  size: number
  buy: boolean
}

const WS_URL = 'wss://advanced-trade-ws.coinbase.com'
const listeners = new Set<(t: Trade) => void>()
const recent: Trade[] = [] // last 60 s, for the counter
let ws: WebSocket | null = null
let retry = 0
let timer: number | undefined
let users = 0

function connect() {
  if (document.hidden || ws) return
  // handlers use their own socket, never the module's current one: after a quick reconnect
  // an old socket's events must not touch the new socket
  const sock = new WebSocket(WS_URL)
  ws = sock
  sock.onopen = () => {
    retry = 0
    for (const channel of ['market_trades', 'heartbeats']) sock.send(JSON.stringify({ type: 'subscribe', product_ids: ['BTC-USD'], channel }))
  }
  sock.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    if (msg.channel !== 'market_trades') return
    for (const ev of msg.events ?? []) {
      if (ev.type !== 'update') continue // skip the snapshot of old trades sent on subscribe
      for (const t of ev.trades ?? []) {
        const trade = { at: performance.now(), price: Number(t.price), size: Number(t.size), buy: t.side === 'SELL' }
        recent.push(trade)
        listeners.forEach((f) => f(trade))
      }
    }
    const cutoff = performance.now() - 60_000
    while (recent.length && recent[0].at < cutoff) recent.shift()
  }
  const lost = () => {
    if (ws !== sock) return // replaced already
    ws = null
    if (!users || document.hidden) return
    retry += 1
    timer = window.setTimeout(connect, Math.random() * Math.min(30_000, 1000 * 2 ** retry))
  }
  sock.onclose = lost
  dropWhenSilent(sock, lost)
}

function disconnect() {
  window.clearTimeout(timer)
  const s = ws
  ws = null
  s?.close()
}

function onVisibility() {
  if (document.hidden) disconnect()
  else if (users) connect()
}

/** Subscribe to trades as they arrive; the feed runs while anyone is listening. */
export function onTrade(f: (t: Trade) => void) {
  listeners.add(f)
  if (users++ === 0) {
    document.addEventListener('visibilitychange', onVisibility)
    connect()
  }
  return () => {
    listeners.delete(f)
    if (--users === 0) {
      document.removeEventListener('visibilitychange', onVisibility)
      disconnect()
    }
  }
}

/** Last price and trades in the past minute, refreshed once a second. */
export function useTradeStats() {
  const [stats, setStats] = useState<{ price: number | null; perMinute: number }>({ price: null, perMinute: 0 })
  useEffect(() => {
    const off = onTrade(() => {})
    const t = window.setInterval(() => {
      const cutoff = performance.now() - 60_000
      const n = recent.filter((x) => x.at >= cutoff).length
      setStats({ price: recent.length ? recent[recent.length - 1].price : null, perMinute: n })
    }, 1000)
    return () => { off(); window.clearInterval(t) }
  }, [])
  return stats
}
