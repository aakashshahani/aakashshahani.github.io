import * as THREE from 'three'
import { type ReelId } from './data'
import { LESSONS } from './lessons'
import { match } from './match'
import { COLOURS, RUNNERS } from './runners'
import { moon, sun, tide, turns, USUAL } from './tide'
import { FACE, NAME } from './xiangqi'

/** What is on the big walls, on the platforms, in the trains and on the television. No film files: every one is drawn while it is
 * being watched, at some twelve pictures a second, and stands still when nobody looks. */

type C = CanvasRenderingContext2D
export const REEL_W = 800, REEL_H = 450
const W = REEL_W, H = REEL_H, SONG = '"StationSong", serif', SANS = '"StationSans", sans-serif'
const put = (c: C, s: string, x: number, y: number, px: number, ink: string, font = SANS, align: CanvasTextAlign = 'left', weight = 700, room = 1e4) => { c.font = `${weight} ${px}px ${font}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = ink; c.fillText(s, x, y, room) }
const dice = (seed: number) => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647 }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const soft = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

// ---------------------------------------------------------------- Chinese chess
/** The board, seen from above, in a square of `s` a field with its first crossing at x, y. */
export function grid(c: C, x: number, y: number, s: number, ink: string, w = 2) {
  c.strokeStyle = ink; c.lineWidth = w; c.lineCap = 'square'; c.beginPath()
  const l = (a: number, b: number, d: number, e: number) => { c.moveTo(x + a * s, y + b * s); c.lineTo(x + d * s, y + e * s) }
  for (let r = 0; r < 10; r++) l(0, r, 8, r)
  for (let f = 0; f < 9; f++) if (f % 8) { l(f, 0, f, 4); l(f, 5, f, 9) } else l(f, 0, f, 9)
  for (const r of [0, 7]) { l(3, r, 5, r + 2); l(5, r, 3, r + 2) }
  const nook = (f: number, r: number) => { for (const a of [-1, 1]) for (const b of [-1, 1]) if (f + a * 0.1 > 0 && f + a * 0.1 < 8) { l(f + a * 0.1, r + b * 0.26, f + a * 0.1, r + b * 0.1); l(f + a * 0.26, r + b * 0.1, f + a * 0.1, r + b * 0.1) } }
  for (const [f, r] of [[1, 2], [7, 2], [1, 7], [7, 7], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3], [0, 6], [2, 6], [4, 6], [6, 6], [8, 6]]) nook(f, r)
  c.stroke(); c.lineWidth = w * 2; c.strokeRect(x - s * 0.12, y - s * 0.12, s * 8.24, s * 9.24)
}
export function disc(c: C, v: number, x: number, y: number, r: number, up = 1) {
  c.fillStyle = 'rgba(30,14,4,.45)'; c.beginPath(); c.arc(x + r * 0.07, y + r * 0.13, r, 0, 7); c.fill()
  c.fillStyle = '#e9c98d'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#8a5a26'; c.lineWidth = r * 0.07; c.stroke()
  const ink = v > 0 ? '#b3161c' : '#1c1a18'; c.strokeStyle = ink; c.lineWidth = r * 0.06; c.beginPath(); c.arc(x, y, r * 0.8, 0, 7); c.stroke()
  c.save(); c.translate(x, y); c.scale(up, up); c.font = `700 ${r * 1.18}px ${SONG}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(FACE[v], 0, r * 0.05); c.restore()
}
function chess(c: C, t: number) {
  match.tick(); const g = match.game, s = 42, x = 34 + s * 0.3, y = 36
  c.fillStyle = '#5b2414'; c.fillRect(0, 0, W, H); const p = c.createLinearGradient(0, 0, 0, H); p.addColorStop(0, '#d9a863'); p.addColorStop(1, '#c08a47'); c.fillStyle = p; c.fillRect(14, 10, s * 8 + 66, H - 20)
  grid(c, x, y, s, '#4a2310'); put(c, '楚河', x + s * 2, y + s * 4.72, 28, '#5a2d14', SONG, 'center'); put(c, '漢界', x + s * 6, y + s * 4.72, 28, '#5a2d14', SONG, 'center')
  const last = g.moves.at(-1), k = last ? soft(0, 420, performance.now() - match.at) : 1, at = (q: number): [number, number] => [x + (q % 9) * s, y + Math.floor(q / 9) * s]
  if (last) { const [a, b] = at(last.m.from); c.strokeStyle = '#1f6fb5'; c.lineWidth = 3; c.strokeRect(a - 12, b - 12, 24, 24) }
  for (let q = 0; q < 90; q++) if (g.board[q] && q !== last?.m.to) { const [a, b] = at(q); disc(c, g.board[q], a, b, s * 0.45) }
  if (last) { const [a, b] = at(last.m.from), [d, e] = at(last.m.to); disc(c, g.board[last.m.to], mix(a, d, k), mix(b, e, k) - Math.sin(k * Math.PI) * 8, s * 0.45 * (1 + Math.sin(k * Math.PI) * 0.16)) }
  const X = 440; c.fillStyle = '#2a0f0a'; c.fillRect(X - 16, 10, W - X + 4, H - 20)
  const say = g.over ? (g.over === 'draw' ? ['和棋', 'A draw'] : g.over === 'red' ? ['紅勝', 'Red wins'] : ['黑勝', 'Black wins']) : g.check ? ['將軍', 'Check'] : g.red ? ['紅先', 'Red to move'] : ['黑先', 'Black to move']
  if (!g.moves.length && !g.over) say[0] = '開局'
  if (!g.over && !g.check && g.moves.length) say[0] = g.red ? '輪到紅方' : '輪到黑方'
  put(c, say[0], X + 6, 78, 48, g.check && !g.over ? (Math.sin(t * 7) > -0.3 ? '#ffb43a' : '#a8641a') : g.red ? '#ff6a5a' : '#f3e2c0', SONG); put(c, say[1], X + 8, 116, 29, '#e9d3ad', SANS, 'left', 600)
  g.moves.slice(-7).forEach((q, i, l) => {
    const n = g.moves.length - l.length + i, yy = 166 + i * 38, now = i === l.length - 1
    if (now) { c.fillStyle = 'rgba(255,200,110,.16)'; c.fillRect(X - 2, yy - 28, W - X - 20, 36) }
    put(c, String(n + 1), X + 38, yy, 22, '#9a7350', SANS, 'right', 600); put(c, q.text, X + 56, yy, 28, n % 2 ? '#f3e2c0' : '#ff7a68', SONG); if (q.took) put(c, `takes a ${NAME[Math.abs(q.took)]}`, X + 186, yy - 1, 21, '#c9a878', SANS, 'left', 500)
  })
}

// ---------------------------------------------------------------- stock prices
/** Made-up shares, as the old exchange's boards had them: a number, a name, what is paid now. */
const SHARES: [string, string, number][] = [['0008', '獅山紡織', 6.4], ['0018', '海港船務', 14.2], ['0028', '金橋銀行', 88.5], ['0038', '大利膠花', 3.15], ['0068', '新月米業', 22.8], ['0088', '龍珠戲院', 9.7], ['0118', '長堤貨倉', 31.6], ['0168', '明月茶樓', 5.05]]
const walk = (n: number, t: number) => Math.sin(t * 0.013 + n * 1.9) * 0.035 + Math.sin(t * 0.047 + n * 4.1) * 0.014 + Math.sin(t * 0.171 + n * 7.7) * 0.005 + Math.sin(t * 0.53 + n * 2.3) * 0.0015
function prices(c: C, t: number) {
  c.fillStyle = '#0d1a14'; c.fillRect(0, 0, W, H); c.fillStyle = '#5d1712'; c.fillRect(0, 0, W, 52)
  put(c, '股價', 24, 39, 34, '#ffe0a0', SONG); put(c, 'Invented shares, made-up prices', 112, 37, 24, '#ffe0a0', SANS, 'left', 600)
  put(c, clock(), W - 24, 38, 30, '#ffe0a0', SANS, 'right')
  const sum = SHARES.reduce((s, _, n) => s + walk(n, t), 0) / SHARES.length
  SHARES.forEach(([no, name, base], n) => {
    const y = 90 + n * 34, now = base * (1 + walk(n, t)), was = base * (1 + walk(n, Math.floor(t / 2.5) * 2.5 - 2.5)), price = Math.round(now * 100) / 100, d = walk(n, t) * 100, up = d >= 0, flash = 1 - soft(0, 1.1, t % 2.5)
    if (n % 2) { c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(12, y - 25, 448, 34) }
    c.fillStyle = `rgba(${now > was ? '40,220,130' : '255,80,60'},${(flash * 0.35).toFixed(2)})`; c.fillRect(262, y - 24, 90, 32)
    put(c, no, 24, y, 22, '#7d9a8a', SANS, 'left', 600); put(c, name, 88, y, 27, '#f2ead2', SONG); put(c, price.toFixed(2), 344, y, 26, '#fff', SANS, 'right'); put(c, `${up ? '+' : '−'}${Math.abs(d).toFixed(1)}%`, 452, y, 24, up ? '#2fe08a' : '#ff6a58', SANS, 'right')
  })
  // the whole board as one line, and the last two hours of it in candles
  const X = 486, Y = 78, w = W - X - 20, h = 250; c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(X, Y, w, h); const N = 26, all = (q: number) => SHARES.reduce((s, _, n) => s + walk(n, q), 0) / SHARES.length, T = Math.floor(t / 4), v0 = all((T - N / 2) * 4)
  for (let i = 0; i < N; i++) {
    const a = (T - N + 1 + i) * 4, pts = [0, 1, 2, 3, 4].map((k) => all(Math.min(t, a + k))), o = pts[0], e = pts[4], y = (v: number) => Math.max(Y + 6, Math.min(Y + h - 6, Y + h / 2 - (v - v0) * h * 34)), x = X + 8 + ((w - 16) * (i + 0.5)) / N, ink = e >= o ? '#2fe08a' : '#ff5a48'
    c.fillStyle = ink; c.fillRect(x - 1, y(Math.max(...pts) + 0.0008), 2, y(Math.min(...pts) - 0.0008) - y(Math.max(...pts) + 0.0008)); c.fillRect(x - 3.4, y(Math.max(o, e)), 6.8, Math.max(2, Math.abs(y(o) - y(e))))
  }
  put(c, '大市', X, 366, 28, '#ffe0a0', SONG); put(c, 'All eight', X + 66, 364, 23, '#c9d6cb', SANS, 'left', 600); put(c, `${sum >= 0 ? '+' : '−'}${Math.abs(sum * 100).toFixed(2)}%`, W - 22, 366, 30, sum >= 0 ? '#2fe08a' : '#ff6a58', SANS, 'right')
  c.fillStyle = '#04100a'; c.fillRect(0, H - 60, W, 60); let x = W - ((t * 70) % 2100); c.save(); for (let k = 0; k < 2; k++, x += 2100) SHARES.forEach(([, name, base], n) => { const v = base * (1 + walk(n, t)), a = x + n * 262; if (a > -260 && a < W) { put(c, name, a, H - 20, 26, '#ffcf6a', SONG); put(c, v.toFixed(2), a + 122, H - 20, 27, walk(n, t) >= 0 ? '#2fe08a' : '#ff6a58') } }); c.restore()
}
const clock = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Hong_Kong', hour: '2-digit', minute: '2-digit' })
const hm = (h: number) => { const m = Math.round(h * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }

// ---------------------------------------------------------------- tides
function tides(c: C, t: number) {
  const now = Date.now(), day = now + 2.88e7, zero = day - (day % 8.64e7) - 2.88e7, hour = (now - zero) / 3.6e6, [up, down] = sun(now), X = 40, w = W - 80, y = (m: number) => 372 - m * 64, month = new Date(day).getUTCMonth(), light = soft(up - 0.8, up + 0.6, hour) * (1 - soft(down - 0.6, down + 0.8, hour))
  const g = c.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, light > 0.5 ? '#2c6ea6' : '#0a1430'); g.addColorStop(1, light > 0.5 ? '#9cc7dd' : '#27406e'); c.fillStyle = g; c.fillRect(0, 0, W, H)
  put(c, '潮汐', 40, 62, 46, '#fff', SONG); put(c, 'Tides today', 148, 58, 34, '#fff'); put(c, clock(), W - 40, 60, 46, '#ffd37a', SANS, 'right')
  const next = turns(now), at = (next.at - zero) / 3.6e6 % 24
  put(c, next.high ? '潮漲' : '潮退', 40, 112, 30, '#dfeefa', SONG); put(c, `Next ${next.high ? 'high' : 'low'} water ${hm(at)}, ${next.level.toFixed(1)} m`, 110, 110, 27, '#dfeefa', SANS, 'left', 600)
  // the moon as it is tonight
  const m = moon(now), mx = W - 72, my = 118, r = 28; c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(mx, my, r, 0, 7); c.fill(); c.fillStyle = '#fbf3d6'; c.beginPath(); const k = Math.cos(m * 2 * Math.PI), wax = m < 0.5; c.arc(mx, my, r, -Math.PI / 2, Math.PI / 2, !wax); c.ellipse(mx, my, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, wax ? k > 0 : k <= 0); c.fill()
  // the water through the whole day, moving a little
  for (const [ink, lag, low] of [['rgba(120,190,225,.35)', 0.9, 6], ['#1f6f9c', 0, 0]] as const) { c.fillStyle = ink; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) { const h = ((x - X) / w) * 24; c.lineTo(x, y(tide(zero + h * 3.6e6)) - low + Math.sin(x * 0.035 + t * 1.4 + lag) * 2.6 + Math.sin(x * 0.012 - t * 0.9) * 2) } c.lineTo(W, H); c.fill() }
  c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1; for (const v of [1, 2, 3]) { c.beginPath(); c.moveTo(X, y(v)); c.lineTo(X + w, y(v)); c.stroke(); put(c, `${v} m`, X - 4, y(v) - 6, 18, 'rgba(255,255,255,.7)', SANS, 'left', 600) }
  for (let h = 0; h <= 24; h += 6) put(c, `${h}:00`, X + (w * h) / 24, 434, 20, '#dcebf5', SANS, h === 0 ? 'left' : h === 24 ? 'right' : 'center', 600)
  const px = X + (w * hour) / 24, lvl = tide(now), py = y(lvl); c.strokeStyle = '#ffd37a'; c.lineWidth = 3; c.beginPath(); c.moveTo(px, 150); c.lineTo(px, 412); c.stroke()
  // a sampan that rides on it
  c.save(); c.translate(px, py - 3 + Math.sin(t * 1.4 + px * 0.035) * 2.6); c.rotate(Math.sin(t * 1.1) * 0.05); c.fillStyle = '#3a1a10'; c.beginPath(); c.moveTo(-34, -9); c.quadraticCurveTo(0, 14, 34, -12); c.lineTo(28, 5); c.quadraticCurveTo(0, 16, -28, 5); c.fill(); c.fillStyle = '#c33a26'; c.beginPath(); c.moveTo(-14, -8); c.quadraticCurveTo(0, -34, 16, -8); c.fill(); c.restore()
  const right = px > W * 0.62; put(c, `${lvl.toFixed(2)} m now`, px + (right ? -14 : 14), 182, 32, '#ffd37a', SANS, right ? 'right' : 'left')
  put(c, `Sun ${hm(up)} to ${hm(down)}`, 40, 146, 23, '#dfeefa', SANS, 'left', 600); const [lo, , hi] = USUAL[month]; put(c, `Usual this month: ${Math.round(lo)} to ${Math.round(hi)}°C`, 262, 146, 23, '#dfeefa', SANS, 'left', 600)
}

// ---------------------------------------------------------------- an old film
const wavy = (c: C, y: number, a: number, k: number, t: number, ink: string) => { c.fillStyle = ink; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) c.lineTo(x, y + Math.sin(x * k + t) * a + Math.sin(x * k * 2.7 - t * 1.3) * a * 0.4); c.lineTo(W, H); c.fill() }
const hills = (c: C, base: number, tall: number, seed: number, ink: string, by = 0) => { c.fillStyle = ink; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 10) c.lineTo(x, base - tall * (0.5 + 0.5 * Math.sin((x + by) * 0.008 + seed)) * (0.7 + 0.3 * Math.sin((x + by) * 0.021 + seed * 3)) - Math.sin((x + by) * 0.09) * 3); c.lineTo(W, H); c.fill() }
const grey = (v: number) => `rgb(${v},${Math.round(v * 0.97)},${Math.round(v * 0.9)})`
const heaven = (c: C, a: number, b: number) => { const g = c.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, grey(a)); g.addColorStop(1, grey(b)); c.fillStyle = g; c.fillRect(0, 0, W, H) }
/** a sail of a junk: ribs of bamboo fanned out from the mast's foot */
function sail(c: C, x: number, y: number, w: number, h: number, ink: number) { c.fillStyle = grey(ink); c.beginPath(); c.moveTo(x, y); c.lineTo(x - w * 0.16, y - h * 0.92); c.quadraticCurveTo(x + w * 0.5, y - h * 1.12, x + w * 0.92, y - h * 0.62); c.quadraticCurveTo(x + w * 1.08, y - h * 0.3, x + w * 0.95, y - h * 0.02); c.fill(); c.strokeStyle = grey(ink * 0.55); c.lineWidth = 2; for (let i = 1; i < 7; i++) { const k = i / 7; c.beginPath(); c.moveTo(x - w * 0.16 * k, y - h * 0.92 * k); c.lineTo(x + w * (0.95 - 0.02 * k), y - h * (0.02 + 0.62 * k)); c.stroke() } }
function junk(c: C, x: number, y: number, s: number, ink: number) { c.save(); c.translate(x, y); c.scale(s, s); for (const [a, b, h] of [[-66, 54, 96], [-14, 84, 150], [62, 44, 84]]) { c.fillStyle = grey(ink * 0.4); c.fillRect(a - 2, -h * 1.1 - 12, 4, h * 1.1); sail(c, a, -14, b, h, ink) } c.fillStyle = grey(ink * 0.32); c.beginPath(); c.moveTo(-104, -34); c.lineTo(-92, 8); c.quadraticCurveTo(0, 24, 92, 6); c.lineTo(118, -26); c.quadraticCurveTo(0, 2, -104, -34); c.fill(); c.restore() }
const SCENES: { say: [string, string]; draw: (c: C, k: number, t: number) => void }[] = [
  { say: ['維多利亞港', 'Junks in the harbour'], draw: (c, k, t) => { heaven(c, 150, 226); c.fillStyle = grey(244); c.beginPath(); c.arc(560, 120, 30, 0, 7); c.fill(); hills(c, 300, 130, 1.2, grey(168)); hills(c, 306, 74, 4.4, grey(136), k * 30); wavy(c, 300, 3, 0.03, t, grey(120)); c.fillStyle = 'rgba(255,250,235,.35)'; for (let i = 0; i < 26; i++) c.fillRect(560 + Math.sin(i * 7.1 + t * 1.5) * (14 + i * 2.6), 306 + i * 5.4, 20 + i, 2); junk(c, 640 - k * 120, 322, 0.5, 120); junk(c, 160 + k * 170, 378 + Math.sin(t * 1.3) * 3, 1.22, 92); wavy(c, 398, 6, 0.018, t * 1.2, 'rgba(48,46,42,.62)') } },
  { say: ['電車', 'The trams'], draw: (c, k, t) => { heaven(c, 196, 236); const r = dice(9); for (const side of [-1, 1]) for (let i = 6; i >= 0; i--) { const z = i + 1 - ((k * 2.4) % 1), s = 1 / z, x = W / 2 + side * 330 * s, h = (430 + r() * 120) * s, v = 60 + i * 18; c.fillStyle = grey(v); c.fillRect(side < 0 ? x - 420 * s : x, 250 - h, 420 * s, h + 200 * s); c.fillStyle = grey(v * 0.55); for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) c.fillRect(x + side * (30 + a * 74) * s - (side < 0 ? 40 * s : 0), 250 - h + (24 + b * 92) * s, 40 * s, 52 * s); if (i < 6) { const words = ['茶樓', '大押', '洋服', '金舖', '藥房', '當舖', '酒家'][(i + (side > 0 ? 3 : 0) + Math.floor(k * 2.4)) % 7]; c.fillStyle = grey(232); c.fillRect(x - side * 78 * s - 34 * s, 250 - 260 * s, 68 * s, 150 * s); [...words].forEach((w, n) => put(c, w, x - side * 78 * s, 250 - (196 - n * 66) * s, 58 * s, grey(26), SONG, 'center')) } }
      c.fillStyle = grey(112); c.beginPath(); c.moveTo(W / 2 - 4, 250); c.lineTo(W / 2 + 4, 250); c.lineTo(W, 440); c.lineTo(W, H); c.lineTo(0, H); c.lineTo(0, 440); c.fill(); c.strokeStyle = grey(60); c.lineWidth = 3; for (const q of [-60, -14, 14, 60]) { c.beginPath(); c.moveTo(W / 2 + q * 0.06, 252); c.lineTo(W / 2 + q * 5.2, H); c.stroke() }
      const s = 0.42 + k * 0.72, x = W / 2 - 60 * s, y = 262 + 120 * s + Math.sin(t * 9) * 0.8; c.fillStyle = grey(46); c.fillRect(x - 58 * s, y - 250 * s, 116 * s, 236 * s); c.fillStyle = grey(206); for (const [a, b] of [[-238, 62], [-132, 66]]) for (const q of [-50, -15, 20]) c.fillRect(x + q * s, y + a * s, 30 * s, b * s); c.fillStyle = grey(228); c.fillRect(x - 40 * s, y - 166 * s, 80 * s, 24 * s); put(c, '天星碼頭', x, y - 146 * s, 19 * s, grey(20), SONG, 'center'); c.fillStyle = grey(250); c.beginPath(); c.arc(x, y - 40 * s, 9 * s, 0, 7); c.fill() } },
  { say: ['啟德機場', 'Low over the rooftops'], draw: (c, k, t) => { heaven(c, 176, 232); hills(c, 330, 120, 2.6, grey(178)); const r = dice(4); for (let i = 0; i < 15; i++) { const x = i * 58 - 20, h = 90 + r() * 120, v = 70 + r() * 40; c.fillStyle = grey(v); c.fillRect(x, H - h, 54, h); c.fillStyle = grey(v * 0.55); for (let a = 0; a < 3; a++) for (let b = 0; b < h / 26 - 1; b++) c.fillRect(x + 6 + a * 16, H - h + 12 + b * 26, 10, 14); c.strokeStyle = grey(40); c.lineWidth = 1.5; for (let a = 0; a < 3; a++) { const q = x + 8 + a * 16; c.beginPath(); c.moveTo(q, H - h); c.lineTo(q, H - h - 22 - r() * 14); c.moveTo(q - 7, H - h - 20); c.lineTo(q + 7, H - h - 20); c.stroke() } }
      const s = 0.5 + k * 1.15, x = -240 + k * 1240, y = 110 + k * 66; c.save(); c.translate(x, y + Math.sin(t * 3) * 1.4); c.rotate(0.05); c.scale(s, s); c.fillStyle = grey(222); c.beginPath(); c.ellipse(0, 0, 150, 15, 0, 0, 7); c.fill(); c.fillStyle = grey(58); c.beginPath(); c.moveTo(10, 4); c.lineTo(-60, 58); c.lineTo(-34, 60); c.lineTo(52, 6); c.fill(); c.fillStyle = grey(120); c.beginPath(); c.moveTo(-118, -6); c.lineTo(-160, -56); c.lineTo(-136, -56); c.lineTo(-86, -8); c.fill(); c.fillStyle = grey(44); for (const [a, b] of [[4, 22], [-22, 40]]) { c.beginPath(); c.ellipse(a, b, 20, 7, 0, 0, 7); c.fill() } for (let i = 0; i < 16; i++) c.fillRect(-96 + i * 13, -4, 6, 4); c.fillRect(126, -7, 12, 5); c.strokeStyle = grey(50); c.lineWidth = 3; for (const a of [-30, 100]) { c.beginPath(); c.moveTo(a, 8); c.lineTo(a, 30); c.stroke(); c.beginPath(); c.arc(a, 32, 5, 0, 7); c.fill() } c.restore() } },
  { say: ['天星小輪', 'The ferry comes in'], draw: (c, k, t) => { heaven(c, 128, 218); hills(c, 292, 150, 0.4, grey(152)); const r = dice(21); for (let i = 0; i < 22; i++) { const h = 24 + r() * 60; c.fillStyle = grey(112 + r() * 34); c.fillRect(i * 38, 296 - h, 32, h) } wavy(c, 294, 2, 0.04, t, grey(110)); c.fillStyle = grey(66); c.fillRect(640, 130, 62, 200); c.beginPath(); c.moveTo(634, 132); c.arc(671, 132, 34, Math.PI, 0); c.fill(); c.fillStyle = grey(226); c.beginPath(); c.arc(671, 170, 20, 0, 7); c.fill(); c.strokeStyle = grey(30); c.lineWidth = 3; c.beginPath(); c.moveTo(671, 170); c.lineTo(671, 156); c.moveTo(671, 170); c.lineTo(682, 176); c.stroke(); c.fillStyle = grey(74); c.fillRect(590, 322, 210, 128)
      const x = -60 + k * 480, s = 1.1 + k * 0.4, y = 372 + Math.sin(t * 1.2) * 2; c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = grey(36); c.beginPath(); c.moveTo(-150, -34); c.quadraticCurveTo(-140, 8, -100, 14); c.lineTo(100, 14); c.quadraticCurveTo(140, 8, 150, -34); c.fill(); c.fillStyle = grey(236); c.fillRect(-126, -66, 252, 32); c.fillRect(-108, -98, 216, 30); c.fillStyle = grey(70); for (let i = 0; i < 14; i++) { c.fillRect(-120 + i * 17.4, -60, 12, 18); if (i < 12) c.fillRect(-102 + i * 17.4, -92, 12, 17) } c.fillStyle = grey(50); c.fillRect(-14, -136, 28, 38); c.fillStyle = grey(206); c.fillRect(-14, -128, 28, 8); c.restore(); for (let i = 0; i < 6; i++) { c.fillStyle = `rgba(60,58,54,${0.26 - i * 0.04})`; c.beginPath(); c.arc(x - i * 34 - 4, y - 150 * s - i * 9 + Math.sin(t + i) * 4, 12 + i * 8, 0, 7); c.fill() } wavy(c, 402, 5, 0.02, t * 1.4, 'rgba(56,54,50,.72)') } },
]
const LEAD = 4, SCENE = 8.5
function oldfilm(c: C, t: number) {
  const all = LEAD + SCENES.length * SCENE, q = t % all, f = Math.floor(t * 12), r = dice(f * 97 + 13)
  c.save(); c.translate((r() - 0.5) * 2.2, (r() - 0.5) * 2.6 + (r() < 0.02 ? 14 : 0))
  if (q < LEAD) { // the leader that is wound on before the picture: a hand goes round, a number for every second
    const n = Math.max(1, 5 - Math.floor(q) - 1), a = (q % 1) * 2 * Math.PI; c.fillStyle = grey(196); c.fillRect(-9, -9, W + 18, H + 18); c.fillStyle = grey(160); c.beginPath(); c.moveTo(W / 2, H / 2); c.arc(W / 2, H / 2, 600, -Math.PI / 2, a - Math.PI / 2); c.fill()
    c.strokeStyle = grey(24); c.lineWidth = 4; for (const s of [150, 172]) { c.beginPath(); c.arc(W / 2, H / 2, s, 0, 7); c.stroke() } c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(W / 2, H / 2); c.lineTo(W / 2 + Math.sin(a) * 600, H / 2 - Math.cos(a) * 600); c.stroke(); put(c, String(n), W / 2, H / 2 + 84, 240, grey(22), SANS, 'center')
  } else {
    const i = Math.floor((q - LEAD) / SCENE), u = q - LEAD - i * SCENE, s = SCENES[i]
    s.draw(c, u / SCENE, t)
    c.globalAlpha = soft(0.4, 1, u) * (1 - soft(3.4, 4, u)); c.fillStyle = 'rgba(20,18,15,.66)'; c.fillRect(0, 26, W, 74); put(c, s.say[0], 34, 78, 40, grey(240), SONG); const a = c.measureText(s.say[0]).width; put(c, s.say[1], 34 + a + 24, 75, 30, grey(240), SANS, 'left', 600); c.globalAlpha = 1
    const dark = Math.max(1 - soft(0, 0.35, u), soft(SCENE - 0.35, SCENE, u)); if (dark > 0) { c.fillStyle = `rgba(16,14,12,${dark})`; c.fillRect(-9, -9, W + 18, H + 18) }
  }
  c.restore()
  // what sixty years in a tin do to it
  for (let i = 0; i < 240; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,250,235,.10)' : 'rgba(0,0,0,.12)'; c.fillRect(r() * W, r() * H, 1 + r() * 2.4, 1 + r() * 2.4) }
  c.strokeStyle = 'rgba(255,250,235,.34)'; c.lineWidth = 1; for (let i = 0; i < 2; i++) if (r() < 0.55) { const x = ((Math.floor(f / 9) * 131 + i * 370) % W) + r() * 3; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + r() * 4, H); c.stroke() }
  if (r() < 0.3) { c.strokeStyle = 'rgba(10,8,6,.7)'; c.lineWidth = 1.6; const x = r() * W, y = r() * H; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + r() * 30, y - r() * 40, x + r() * 46 - 10, y + r() * 20); c.stroke() }
  const v = c.createRadialGradient(W / 2, H / 2, 190, W / 2, H / 2, 480); v.addColorStop(0, `rgba(20,16,10,${(0.02 + r() * 0.05).toFixed(3)})`); v.addColorStop(1, 'rgba(14,10,6,.72)'); c.fillStyle = v; c.fillRect(0, 0, W, H)
}

// ---------------------------------------------------------------- the races
/** one galloping horse, its nose at x, its feet at y; `p` where in the stride */
function horse(c: C, x: number, y: number, s: number, p: number, coat: string, silk: string, n: number) {
  c.save(); c.translate(x, y - Math.abs(Math.sin(p)) * 5 * s); c.scale(s, s); c.fillStyle = c.strokeStyle = coat; c.lineCap = c.lineJoin = 'round'
  const leg = (hx: number, ph: number, back: number) => { const a = Math.sin(p + ph), b = Math.cos(p + ph), kx = hx + a * 17, ky = -24 - Math.max(0, b) * 8; c.lineWidth = 7; c.beginPath(); c.moveTo(hx, -42); c.lineTo(kx, ky); c.lineWidth = 7; c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(kx, ky); c.lineTo(kx + a * 14 - back * Math.max(0, b) * 14, ky + 24 - Math.max(0, b) * 12); c.stroke() }
  c.globalAlpha = 0.75; leg(-26, 0.5, 1); leg(-88, 3.4, -1); c.globalAlpha = 1
  c.beginPath(); c.ellipse(-56, -50, 42, 16, -0.03, 0, 7); c.fill(); c.beginPath(); c.moveTo(-36, -62); c.quadraticCurveTo(-14, -76, -4, -92); c.lineTo(8, -82); c.quadraticCurveTo(-4, -60, -20, -42); c.fill(); c.lineWidth = 11; c.beginPath(); c.moveTo(-1, -84); c.lineTo(17, -73); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(-96, -56); c.quadraticCurveTo(-116, -62 + Math.sin(p) * 6, -128, -50); c.stroke()
  leg(-22, 0, 1); leg(-84, 2.9, -1)
  c.fillStyle = '#fbfaf4'; c.fillRect(-66, -62, 22, 16); put(c, String(n), -55, -49, 14, '#111', SANS, 'center'); c.strokeStyle = '#f4f0e4'; c.lineWidth = 6; c.beginPath(); c.moveTo(-58, -66); c.lineTo(-44, -76); c.stroke(); c.strokeStyle = silk; c.lineWidth = 13; c.beginPath(); c.moveTo(-60, -80); c.lineTo(-38, -92); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(-40, -90); c.lineTo(-20, -78); c.stroke(); c.fillStyle = silk; c.beginPath(); c.arc(-28, -98, 8, 0, 7); c.fill(); c.restore()
}
const COATS = ['#5a3218', '#3a2214', '#7a4a24', '#241712', '#8f8a84', '#4a2a18', '#6a3a1c', '#1d1512', '#9a6a3a', '#55301a'], RACE = 26, REST = 7
function racing(c: C, t: number) {
  const no = Math.floor(t / (RACE + REST)), q = t % (RACE + REST), k = Math.min(1, q / RACE), r = dice(no * 31 + 7), form = RUNNERS.map(() => [r(), r() * 6, r()] as const)
  const run = (i: number, u: number) => u * 1.04 + (form[i][0] - 0.5) * 0.2 * u * u + Math.sin(u * 7 + form[i][1]) * 0.018 * (1 - u) * (u * 4 > 1 ? 1 : u * 4), at = RUNNERS.map((_, i) => run(i, k)), end = RUNNERS.map((_, i) => run(i, 1)), order = [...at.keys()].sort((a, b) => at[b] - at[a]), eye = at[order[0]] * 0.7 + at[order[4]] * 0.3
  const g = c.createLinearGradient(0, 0, 0, 230); g.addColorStop(0, '#070d22'); g.addColorStop(1, '#24376a'); c.fillStyle = g; c.fillRect(0, 0, W, H)
  const far = eye * 900; const b = dice(3); for (let i = 0; i < 46; i++) { const w = 30 + b() * 34, h = 60 + b() * 110, x = i * 44 - (far * 0.35) % 1100; b(); if (x < -70 || x > W) { b(); continue } c.fillStyle = '#131c38'; c.fillRect(x, 214 - h, w, h); const l = dice(i * 17 + 5); for (let y = 0; y < h / 12 - 1; y++) for (let z = 0; z < w / 9 - 1; z++) if (l() < 0.45) { c.fillStyle = l() < 0.7 ? '#ffd98a' : '#bcd8ff'; c.fillRect(x + 4 + z * 9, 220 - h + y * 12, 4, 6) } }
  c.fillStyle = '#1c5a2c'; c.fillRect(0, 210, W, 240); for (let i = 0; i < 12; i++) { const x = i * 150 - (far * 2.2) % 300; c.fillStyle = 'rgba(255,255,255,.05)'; c.beginPath(); c.moveTo(x + 60, 236); c.lineTo(x + 135, 236); c.lineTo(x + 95, H); c.lineTo(x - 30, H); c.fill() }
  c.strokeStyle = '#eef2ee'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 232); c.lineTo(W, 232); c.stroke(); for (let i = 0; i < 12; i++) { const x = i * 90 - (far * 2) % 90; c.fillStyle = '#eef2ee'; c.fillRect(x, 232, 4, 18) }
  const wire = 470 + (1.0 - eye) * 1980; if (wire > -20 && wire < W + 20) { c.fillStyle = '#fff'; c.fillRect(wire - 4, 170, 8, 250); c.fillStyle = '#d3202a'; c.beginPath(); c.arc(wire, 164, 20, 0, 7); c.fill(); put(c, '終點', wire, 134, 26, '#fff', SONG, 'center') }
  for (const i of [...at.keys()]) horse(c, 470 + (at[i] - eye) * 1980 + (q > RACE ? (q - RACE) * 240 : 0), 292 + i * 14.5, 0.62 + i * 0.036, t * 15 + i * 2.1, COATS[i], COLOURS[i], i + 1)
  // who leads, along the top; then who has won
  c.fillStyle = 'rgba(8,12,24,.82)'; c.fillRect(0, 0, W, 62); put(c, '賽馬', 22, 43, 34, '#ffd36a', SONG); put(c, `Race ${no % 8 + 1}`, 104, 41, 26, '#fff')
  order.slice(0, 4).forEach((i, n) => { const x = 214 + n * 74; c.fillStyle = COLOURS[i]; c.beginPath(); c.arc(x + 20, 31, 20, 0, 7); c.fill(); c.lineWidth = 5; c.strokeStyle = 'rgba(8,12,24,.9)'; c.lineJoin = 'round'; c.font = `700 25px ${SANS}`; c.textAlign = 'center'; c.strokeText(String(i + 1), x + 20, 40); put(c, String(i + 1), x + 20, 40, 25, '#fff', SANS, 'center') })
  put(c, k < 1 ? `${Math.max(0, Math.round((1 - Math.max(...at)) * 1200 / 10) * 10)} m to go` : 'Finished', W - 22, 41, 28, '#ffd36a', SANS, 'right')
  if (q > RACE + 0.8) { const won = [...end.keys()].sort((a, z) => end[z] - end[a]); c.fillStyle = 'rgba(8,12,24,.9)'; c.fillRect(150, 96, 500, 264); put(c, '賽果', 178, 148, 40, '#ffd36a', SONG); put(c, 'Result', 272, 145, 32, '#fff'); won.slice(0, 4).forEach((i, n) => { const y = 202 + n * 44; put(c, String(n + 1), 184, y, 30, '#ffd36a'); c.fillStyle = COLOURS[i]; c.fillRect(214, y - 24, 28, 28); put(c, `${i + 1}  ${RUNNERS[i].name}`, 258, y, 30, '#fff', SANS, 'left', 600) }) }
}

// ---------------------------------------------------------------- a line of Cantonese
function lesson(c: C, t: number) {
  const n = Math.floor(t / 8) % LESSONS.length, u = t % 8, l = LESSONS[n], tint = ['#0f6b57', '#8a2f1f', '#1f4f8a', '#7a4a10'][n % 4]
  c.fillStyle = tint; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(((i * 173 + t * 14) % (W + 200)) - 100, 60 + ((i * 97) % 340), 46 + (i % 3) * 30, 0, 7); c.fill() }
  put(c, '廣東話', 36, 60, 34, '#ffe3a0', SONG); put(c, 'Say it in Cantonese', 154, 57, 27, '#ffe3a0', SANS, 'left', 600)
  const text = l.yue, chars = [...text], shown = Math.floor(soft(0.2, 2.2, u) * chars.length + 0.001); c.font = `700 100px ${SONG}`; const px = Math.min(112, (100 * (W - 80)) / c.measureText(text).width)
  c.font = `700 ${px}px ${SONG}`; const whole = c.measureText(text).width; let x = (W - whole) / 2; chars.forEach((q, i) => { c.font = `700 ${px}px ${SONG}`; const w = c.measureText(q).width; put(c, q, x, 214, px, i < shown ? '#fff' : 'rgba(255,255,255,.22)', SONG); x += w })
  c.globalAlpha = soft(1.2, 2, u); put(c, l.jyut, W / 2, 282, 38, '#ffe3a0', SANS, 'center', 600, W - 60); c.globalAlpha = soft(2.8, 3.6, u); put(c, l.en, W / 2, 358, 46, '#fff', SANS, 'center', 700, W - 60); c.globalAlpha = 1
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, H - 12, W, 12); c.fillStyle = '#ffe3a0'; c.fillRect(0, H - 12, (W * u) / 8, 12)
}

const DRAW: Record<ReelId, (c: C, t: number) => void> = { chess, prices, tides, oldfilm, racing, lesson }
interface Roll { el: HTMLCanvasElement; c: C; last: number; maps: (THREE.CanvasTexture | null)[] }
const rolls = new Map<ReelId, Roll>()
const roll = (id: ReelId) => {
  let q = rolls.get(id)
  if (!q) { const el = document.createElement('canvas'); el.width = W; el.height = H; rolls.set(id, (q = { el, c: el.getContext('2d')!, last: -1e9, maps: [null, null] })); play(id, 0) }
  return q
}
/** Draw the next picture of one if it is time for it. True when there is a new one. */
export function play(id: ReelId, every = 80): boolean {
  const q = roll(id), now = performance.now(); if (now - q.last < every) return false
  q.last = now; DRAW[id](q.c, now / 1000 + 40); for (const m of q.maps) if (m) m.needsUpdate = true
  return true
}
/** The canvas it is drawn on. */
export const screen = (id: ReelId) => roll(id).el
/** It as a texture. `raw` is for shaders of our own, which do the colours themselves. */
export function reel(id: ReelId, raw = false): THREE.CanvasTexture {
  const q = roll(id), k = raw ? 1 : 0
  if (!q.maps[k]) { const t = (q.maps[k] = new THREE.CanvasTexture(q.el)); t.anisotropy = 8; if (!raw) t.colorSpace = THREE.SRGBColorSpace }
  return q.maps[k]!
}
