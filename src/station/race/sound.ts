/** What the race sounds like, made here and now like everything else on this page (see ../sound.ts): an engine with gears, tyres, rain
 * and wind, whatever is passed, the lamps of the start. */

const noise = (ctx: AudioContext, secs = 2) => { const b = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate), d = b.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1 } return b }
export interface Heard { v: number; revs: number; gas: number; slip: number; rub: number; dry: number; wet: boolean; /** the others: how near each is, 0 to 1, and its engine */ others: { near: number; side: number; revs: number }[]; run: boolean }

export class RaceSound {
  private ctx: AudioContext
  private out: GainNode; private all: GainNode; private echo: GainNode
  private osc: { o: OscillatorNode; k: number }[] = []; private low: BiquadFilterNode; private engine: GainNode; private breath: GainNode; private whistle: OscillatorNode; private whistleG: GainNode
  private tyre: GainNode; private tyreF: BiquadFilterNode; private hiss: GainNode; private wind: GainNode; private windF: BiquadFilterNode; private rain: GainNode; private scrape: GainNode
  private rivals: { o: OscillatorNode; p: StereoPannerNode; g: GainNode }[] = []
  private buf: AudioBuffer; private live: AudioScheduledSourceNode[] = []
  constructor(ctx: AudioContext, room: AudioNode) {
    this.ctx = ctx; const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g }
    this.out = gain(0, room); this.all = gain(1, this.out); this.buf = noise(ctx)
    // a tunnel answers: two short echoes that feed themselves
    this.echo = gain(0, this.out); const send = gain(1, this.echo); void send; const d1 = ctx.createDelay(0.3), d2 = ctx.createDelay(0.3), f = gain(0.42, d1), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600; d1.delayTime.value = 0.061; d2.delayTime.value = 0.097
    this.all.connect(lp); lp.connect(d1); d1.connect(d2); d2.connect(f); d1.connect(this.echo); d2.connect(this.echo)
    const loop = (rate = 1) => { const s = ctx.createBufferSource(); s.buffer = this.buf; s.loop = true; s.playbackRate.value = rate; s.start(ctx.currentTime, 0.37 * this.live.length); this.live.push(s); return s }
    const filter = (type: BiquadFilterType, hz: number, q: number, to: AudioNode) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = q; b.connect(to); return b }
    // the engine: a few saws a little apart, bent and closed by how hard it works
    this.engine = gain(0, this.all); this.low = filter('lowpass', 600, 0.9, this.engine); const bend = ctx.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.4); bend.curve = c; bend.connect(this.low)
    for (const [k, v, t] of [[1, 0.42, 'sawtooth'], [1.006, 0.34, 'sawtooth'], [0.5, 0.5, 'square'], [1.5, 0.16, 'sawtooth'], [3.01, 0.07, 'sawtooth']] as [number, number, OscillatorType][]) { const o = ctx.createOscillator(); o.type = t; o.frequency.value = 50 * k; o.connect(gain(v, bend)); o.start(); this.osc.push({ o, k }); this.live.push(o) }
    this.breath = gain(0, this.engine); loop(0.8).connect(filter('bandpass', 420, 0.8, this.breath))
    this.whistleG = gain(0, this.all); this.whistle = ctx.createOscillator(); this.whistle.type = 'sine'; this.whistle.frequency.value = 3000; this.whistle.connect(this.whistleG); this.whistle.start(); this.live.push(this.whistle)
    // tyres: a cry when they slide, and water torn up all the time
    this.tyre = gain(0, this.all); this.tyreF = filter('bandpass', 1050, 5, this.tyre); loop(1).connect(this.tyreF); const second = filter('bandpass', 1630, 8, gain(0.6, this.tyre)); loop(1.1).connect(second)
    this.hiss = gain(0, this.all); loop(1.3).connect(filter('highpass', 2600, 0.5, this.hiss))
    this.wind = gain(0, this.all); this.windF = filter('bandpass', 380, 0.6, this.wind); loop(0.7).connect(this.windF)
    this.rain = gain(0, this.out); loop(1.17).connect(filter('highpass', 1900, 0.4, this.rain)); const drum = filter('bandpass', 700, 0.8, gain(0.8, this.rain)); loop(0.9).connect(drum)
    this.scrape = gain(0, this.all); loop(1.6).connect(filter('bandpass', 2900, 1.6, this.scrape)); loop(0.5).connect(filter('bandpass', 310, 2, this.scrape))
    for (let i = 0; i < 2; i++) { const p = ctx.createStereoPanner(); p.connect(this.all); const g = gain(0, p), l = filter('lowpass', 900, 0.8, g), o = ctx.createOscillator(); o.type = 'sawtooth'; o.connect(l); o.start(); this.live.push(o); this.rivals.push({ o, p, g }) }
  }
  private to(p: AudioParam, v: number, k = 0.05) { p.setTargetAtTime(v, this.ctx.currentTime, k) }
  step(h: Heard) {
    const u = Math.min(1, h.v / 64), r = h.revs, hz = 34 + r * 118, load = 0.25 + 0.75 * h.gas
    for (const { o, k } of this.osc) this.to(o.frequency, hz * k, 0.03)
    this.to(this.out.gain, h.run ? 0.8 : 0.55, 0.3); this.to(this.engine.gain, 0.055 + 0.085 * load * (0.4 + 0.6 * r)); this.to(this.low.frequency, 260 + 2300 * r * load + 300 * r, 0.04); this.to(this.breath.gain, 0.16 * load * r)
    this.to(this.whistle.frequency, 1500 + 3600 * r, 0.12); this.to(this.whistleG.gain, 0.0035 * h.gas * r * r, 0.1)
    this.to(this.tyre.gain, h.slip * 0.14 * Math.min(1, h.v / 14)); this.to(this.tyreF.frequency, 820 + 420 * u + 140 * h.slip, 0.08); this.to(this.hiss.gain, (0.012 + 0.03 * h.slip) * u * (1 - h.dry), 0.1)
    this.to(this.wind.gain, 0.10 * u * u, 0.15); this.to(this.windF.frequency, 260 + 620 * u, 0.15); this.to(this.rain.gain, 0.034 * (1 - h.dry), 0.12); this.to(this.scrape.gain, h.rub * 0.12, 0.03); this.to(this.echo.gain, 0.5 * h.dry, 0.1)
    this.rivals.forEach((q, i) => { const o = h.others[i]; this.to(q.g.gain, o ? 0.075 * o.near * o.near : 0, 0.08); if (o) { this.to(q.o.frequency, 40 + o.revs * 128, 0.05); this.to(q.p.pan, Math.max(-0.9, Math.min(0.9, o.side)), 0.08) } })
  }
  private burst(hz: number, q: number, vol: number, secs: number, pan = 0, slide = 1, type: BiquadFilterType = 'bandpass') {
    const { ctx } = this, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = this.buf; f.type = type; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, hz * slide), t + secs); f.Q.value = q
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, secs * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + secs); p.pan.value = pan; s.connect(f); f.connect(g); g.connect(p); p.connect(this.all); s.start(t, (t * 0.7) % 1.5); s.stop(t + secs + 0.05)
  }
  private tone(hz: number, secs: number, vol: number, type: OscillatorType = 'sine', slide = 1, after = 0) { const { ctx } = this, t = ctx.currentTime + after, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * slide, t + secs); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + secs); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + secs + 0.05) }
  light(last: boolean) { this.tone(last ? 880 : 440, last ? 0.7 : 0.24, 0.16, 'square'); this.tone(last ? 1320 : 660, last ? 0.6 : 0.2, 0.07) }
  hit(hard: number, mine: boolean) { const v = (mine ? 0.55 : 0.16) * (0.3 + 0.7 * hard); this.burst(150, 0.8, v, 0.32, 0, 0.4, 'lowpass'); this.burst(1700, 1.2, v * 0.45, 0.16); this.tone(70, 0.22, v * 0.5, 'sine', 0.5) }
  /** past something: close and quick */
  by(side: number, near: number, speed: number) { this.burst(700 + speed * 9, 0.8, 0.10 + 0.22 * near, 0.42, side * 0.8, 0.35) }
  shift() { this.burst(1200, 0.8, 0.045, 0.10, 0, 0.5); this.tone(95, 0.08, 0.10, 'triangle', 0.7) }
  /** out of the exhaust when the foot comes off */
  pop() { for (let i = 0; i < 2; i++) this.tone(120 - i * 25, 0.07, 0.12, 'square', 0.4, i * 0.09); this.burst(500, 0.7, 0.12, 0.09) }
  good(n: number) { this.tone(660 * 2 ** ((n * 2) / 12), 0.16, 0.05, 'triangle'); this.tone(990 * 2 ** ((n * 2) / 12), 0.22, 0.035, 'triangle', 1, 0.06) }
  end(first: boolean) { for (const [i, k] of (first ? [0, 4, 7, 12] : [0, 3, 7]).entries()) this.tone(330 * 2 ** (k / 12), 0.7, 0.07, 'triangle', 1, i * 0.12) }
  quiet() { this.to(this.out.gain, 0, 0.12) }
  stop() { this.quiet(); const l = this.live; this.live = []; window.setTimeout(() => { for (const s of l) try { s.stop() } catch { /* it has stopped */ } this.out.disconnect() }, 700) }
}
