import { graph } from './sound'

/** The small sounds of eating. All made from noise, nothing is loaded, and nothing is heard while the sound is off. */
let hiss: AudioBuffer | null = null
export type Munch = 'soft' | 'crisp' | 'sip' | 'last' | 'paper' | 'bin'

export function munch(what: Munch, vol = 1) {
  const g = graph(); if (!g) return
  const { ctx, room } = g, now = ctx.currentTime + 0.01, r = Math.random
  if (!hiss || hiss.sampleRate !== ctx.sampleRate) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1 }
  /** a puff of noise around `freq`, `at` seconds from now */
  const puff = (at: number, long: number, freq: number, q: number, loud: number, to = freq) => {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(), t = now + at
    n.buffer = hiss; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.linearRampToValueAtTime(to, t + long)
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(loud * vol, t + Math.min(0.03, long * 0.3)); a.gain.exponentialRampToValueAtTime(0.0001, t + long)
    n.connect(f).connect(a).connect(room); n.start(t, r() * 0.2); n.stop(t + long + 0.02)
  }
  if (what === 'crisp') for (let i = 0; i < 9; i++) puff(i * 0.022 + r() * 0.015, 0.03, 2200 + r() * 2600, 2.5, 0.16 * (1 - i / 12))
  if (what === 'soft') puff(0, 0.09, 700, 1.2, 0.12, 420)
  if (what === 'crisp' || what === 'soft') for (let i = 0; i < 4; i++) puff(0.45 + i * 0.36 + r() * 0.05, 0.1, what === 'crisp' ? 1300 : 520, 1.4, 0.05) // chewing
  if (what === 'sip' || what === 'last') { puff(0, 0.75, 900, 5, 0.09, 1500); for (let i = 0; i < (what === 'last' ? 16 : 5); i++) puff(0.12 + i * 0.05 + r() * 0.02, 0.045, 380 + r() * 500, 9, what === 'last' ? 0.3 : 0.1) }
  if (what === 'paper') for (let i = 0; i < 14; i++) puff(r() * 0.4, 0.025 + r() * 0.03, 2600 + r() * 3800, 1.5, 0.05 + r() * 0.06)
  if (what === 'bin') { puff(0, 0.12, 240, 1.5, 0.35, 150); puff(0.02, 0.06, 1500, 1, 0.08) }
}
