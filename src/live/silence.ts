/**
 * A connection can die without closing (sleep, a change of network), leaving old prices on
 * screen as if they were live. These feeds send a heartbeat every second, so silence means
 * it is gone: drop it and call `lost`, which reconnects.
 */
export function dropWhenSilent(ws: WebSocket, lost: () => void, ms = 15_000) {
  let last = performance.now()
  ws.addEventListener('message', () => (last = performance.now()))
  const timer = setInterval(() => {
    if (performance.now() - last < ms) return
    clearInterval(timer)
    ws.onopen = ws.onmessage = ws.onclose = null // its close may take minutes to arrive
    ws.close()
    lost()
  }, 1000)
  ws.addEventListener('close', () => clearInterval(timer))
}
