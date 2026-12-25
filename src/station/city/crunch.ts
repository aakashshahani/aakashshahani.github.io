/** The sounds of a crash, made from noise and a few tones: steel folding, glass, a scrape along a wall, a car horn, water, a tin box
 * on stone. Louder with the blow. Everything runs through the room it is given, so the site's own switch turns it off too. */
export type Heard = 'crash' | 'glass' | 'post' | 'thing' | 'splash' | 'horn' | 'blade' | 'thud'
type Graph = { ctx: AudioContext; room: AudioNode } | null

export class Crunch {
  /** where the sound goes; nothing while it is switched off */
  graph: () => Graph = () => null
  private rush: AudioBuffer | null = null
  private scraping: { src: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode } | null = null
  private last = new Map<Heard, number>()

  private noise(ctx: AudioContext) {
    if (!this.rush) { const b = (this.rush = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
    const s = ctx.createBufferSource(); s.buffer = this.rush; s.loop = true; return s
  }
  private burst(ctx: AudioContext, to: AudioNode, at: number, type: BiquadFilterType, from: number, down: number, q: number, loud: number, long: number) {
    const s = this.noise(ctx), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; f.type = type; f.Q.value = q
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(down, t + long); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, loud), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long)
    s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 0.9); s.stop(t + long + 0.02)
  }
  private ring(ctx: AudioContext, to: AudioNode, at: number, hz: number, loud: number, long: number, type: OscillatorType = 'sine', bend = 1) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(hz, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(hz * bend, t + long)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(to); o.start(t); o.stop(t + long + 0.02)
  }
  /** `hard` from nothing to 1; `far` in metres */
  play(what: Heard, hard: number, far = 0) {
    const q = this.graph(); if (!q) return
    const { ctx, room } = q, now = ctx.currentTime; if (now - (this.last.get(what) ?? -1) < 0.09) return
    this.last.set(what, now); const v = Math.min(1, hard) / (1 + far * far * 0.0016), r = Math.random
    if (what === 'crash') {
      this.burst(ctx, room, 0, 'lowpass', 900 + 1600 * v, 90, 0.6, 1.1 * v, 0.24 + 0.2 * v); this.burst(ctx, room, 0.012, 'bandpass', 2300, 500, 1.4, 0.5 * v, 0.2)
      for (const hz of [173, 311, 547, 839]) this.ring(ctx, room, r() * 0.02, hz * (0.92 + r() * 0.16), 0.055 * v, 0.12 + r() * 0.22, 'triangle', 0.8)
      if (v > 0.5) for (let i = 0; i < 4; i++) this.burst(ctx, room, 0.12 + i * 0.07 + r() * 0.06, 'bandpass', 1400 + r() * 1800, 700, 5, 0.12 * v, 0.07)
    } else if (what === 'glass') {
      this.burst(ctx, room, 0, 'highpass', 5200, 3600, 0.7, 0.3 * v, 0.16); for (let i = 0; i < 9; i++) this.ring(ctx, room, 0.02 + r() * 0.5, 2600 + r() * 4200, 0.022 * v, 0.05 + r() * 0.09)
    } else if (what === 'post') { for (const hz of [212, 389, 702, 1130]) this.ring(ctx, room, 0, hz, 0.075 * v, 0.7 + r() * 0.5, 'sine', 0.985); this.burst(ctx, room, 0, 'lowpass', 1500, 140, 0.7, 0.7 * v, 0.2) }
    else if (what === 'thing') { this.burst(ctx, room, 0, 'bandpass', 520 + r() * 420, 220, 1.6, 0.55 * v, 0.11); this.ring(ctx, room, 0, 190 + r() * 130, 0.06 * v, 0.09, 'triangle', 0.7) }
    else if (what === 'thud') this.burst(ctx, room, 0, 'lowpass', 420, 60, 0.7, 1.0 * v, 0.3)
    else if (what === 'splash') { this.burst(ctx, room, 0, 'lowpass', 1500, 260, 0.5, 0.9 * v, 0.9); this.burst(ctx, room, 0.08, 'highpass', 2400, 1700, 0.5, 0.28 * v, 1.3) }
    else if (what === 'blade') for (let i = 0; i < 5; i++) { this.burst(ctx, room, i * 0.045, 'bandpass', 3100 - i * 300, 1500, 7, 0.42 * v * (1 - i * 0.16), 0.05); this.ring(ctx, room, i * 0.045, 1270 + r() * 500, 0.04 * v, 0.09, 'triangle') }
    else if (what === 'horn') for (const at of r() < 0.5 ? [0, 0.32] : [0]) for (const hz of [415, 523]) { // two notes, held
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), t = now + 0.28 + at, long = at ? 0.7 : 0.2 + r() * 0.5; o.type = 'sawtooth'; o.frequency.value = hz * (0.97 + 0.01 * Math.round(far)); f.type = 'lowpass'; f.frequency.value = 1900
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07 * v, t + 0.02); g.gain.setValueAtTime(0.07 * v, t + long); g.gain.linearRampToValueAtTime(0.0001, t + long + 0.04); o.connect(f).connect(g).connect(room); o.start(t); o.stop(t + long + 0.06)
    }
  }
  /** Steel along stone, for as long as it lasts: `v` from nothing to 1. */
  scrape(v: number) {
    const q = this.graph(); if (!q) { this.scraping = null; return }
    if (!this.scraping) { if (v < 0.03) return; const src = this.noise(q.ctx), f = q.ctx.createBiquadFilter(), g = q.ctx.createGain(); f.type = 'bandpass'; f.Q.value = 3.5; g.gain.value = 0; src.connect(f).connect(g).connect(q.room); src.start(); this.scraping = { src, g, f } }
    const { g, f } = this.scraping, t = q.ctx.currentTime; g.gain.setTargetAtTime(v * 0.34, t, 0.03); f.frequency.setTargetAtTime(1300 + 1500 * v + Math.random() * 500, t, 0.03)
  }
  hush() { if (this.scraping) { try { this.scraping.src.stop() } catch { /* it had stopped */ } this.scraping = null } }
}
