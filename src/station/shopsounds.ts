import { graph } from './sound'

/** What the shops and signs sound like: a shutter going up, a door, a tube that gives up. */

function noise(ctx: AudioContext, secs: number) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * secs), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const n = ctx.createBufferSource(); n.buffer = b; return n
}
/** A sign: the transformer hums louder, a crack as it goes, two tries, and it is there again. The whole street goes with a thump. */
export function buzz(_x: number, street = false) {
  const q = graph(); if (!q) return
  const { ctx, room } = q, t = ctx.currentTime, hum = ctx.createOscillator(), over = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter()
  hum.type = over.type = 'sawtooth'; hum.frequency.value = 100; over.frequency.value = 201.5; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.10, t + 0.05); g.gain.linearRampToValueAtTime(0.16, t + 0.5); g.gain.linearRampToValueAtTime(0.0001, t + (street ? 0.8 : 1.45))
  if (!street) { g.gain.setValueAtTime(0.11, t + 2.7); g.gain.linearRampToValueAtTime(0.0001, t + 2.9); g.gain.setValueAtTime(0.0001, t + 3.9); g.gain.linearRampToValueAtTime(0.09, t + 4.0); g.gain.exponentialRampToValueAtTime(0.0005, t + 5.4) }
  hum.connect(f); over.connect(f); f.connect(g).connect(room); hum.start(t); over.start(t); hum.stop(t + 5.5); over.stop(t + 5.5)
  for (const at of street ? [0.75] : [0.55, 0.82, 1.09, 1.36, 2.7, 3.95]) click(ctx, room, t + at, 3200, 0.10, 0.03)
  if (street) { click(ctx, room, t + 0.75, 140, 0.5, 0.35); for (let i = 0; i < 8; i++) click(ctx, room, t + 2.5 + i * 0.28, 2600 - i * 120, 0.09 - i * 0.007, 0.04) }
}
function click(ctx: AudioContext, to: AudioNode, at: number, freq: number, vol: number, secs: number) {
  const n = noise(ctx, secs), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = freq < 400 ? 'lowpass' : 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + secs); n.connect(f).connect(g).connect(to); n.start(at)
}
/** A shutter over its roller, up or down, `near` 1 at the shop and less further off. */
export function roller(up: boolean, near = 1) {
  const q = graph(); if (!q) return
  const { ctx, room } = q, t = ctx.currentTime, secs = up ? 2.4 : 2.9
  for (let k = 0, i = 0; k < secs; k += 0.062 + 0.02 * Math.random(), i++) { click(ctx, room, t + k, 900 + 700 * Math.random(), 0.09 * near * (0.6 + 0.6 * Math.random()), 0.05); if (i % 3 === 0) click(ctx, room, t + k, 2700, 0.035 * near, 0.03) }
  click(ctx, room, t + secs, up ? 420 : 170, 0.32 * near, 0.18)
}
