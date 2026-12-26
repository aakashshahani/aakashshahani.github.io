/** What the race sounds like, made here and now like everything else on this page (see ../sound.ts): an engine with gears, tyres, rain
 * and wind, whatever is passed, the lamps of the start. */

const noise = (ctx: BaseAudioContext, secs = 2) => { const b = ctx.createBuffer(1, ctx.sampleRate * secs, ctx.sampleRate), d = b.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1 } return b }
export interface Heard { v: number; revs: number; gas: number; slip: number; rub: number; dry: number; wet: boolean; /** the others: how near each is, 0 to 1, and its engine */ others: { near: number; side: number; revs: number; /** coming at us: metres a second */ rush: number }[]; run: boolean; /** the bottle is open, 0 to 1 */ boost: number; /** off the road, 0 or 1 */ air: number; /** how fast time goes */ rate: number }

export class RaceSound {
  private ctx: BaseAudioContext
  private out: GainNode; private all: GainNode; private echo: GainNode
  private osc: { o: OscillatorNode; k: number }[] = []; private low: BiquadFilterNode; private engine: GainNode; private breath: GainNode; private whistle: OscillatorNode; private whistleG: GainNode
  private tyre: GainNode; private tyreF: BiquadFilterNode; private hiss: GainNode; private wind: GainNode; private windF: BiquadFilterNode; private rain: GainNode; private scrape: GainNode
  private rivals: { o: OscillatorNode; p: StereoPannerNode; g: GainNode }[] = []
  private jet: GainNode; private growl: GainNode; private dull: BiquadFilterNode; private spool = 0; private dip = 0
  private buf: AudioBuffer; private live: AudioScheduledSourceNode[] = []
  constructor(ctx: BaseAudioContext, room: AudioNode) {
    this.ctx = ctx; const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g }
    this.out = gain(0, room); const press = ctx.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 6; press.attack.value = 0.004; press.release.value = 0.16; press.connect(this.out); this.dull = ctx.createBiquadFilter(); this.dull.type = 'lowpass'; this.dull.frequency.value = 18000; this.dull.connect(press); this.all = gain(1, this.dull); this.buf = noise(ctx)
    // a tunnel answers: two short echoes that feed themselves
    this.echo = gain(0, this.out); const send = gain(1, this.echo); void send; const d1 = ctx.createDelay(0.3), d2 = ctx.createDelay(0.3), f = gain(0.42, d1), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600; d1.delayTime.value = 0.061; d2.delayTime.value = 0.097
    this.all.connect(lp); lp.connect(d1); d1.connect(d2); d2.connect(f); d1.connect(this.echo); d2.connect(this.echo)
    const loop = (rate = 1) => { const s = ctx.createBufferSource(); s.buffer = this.buf; s.loop = true; s.playbackRate.value = rate; s.start(ctx.currentTime, 0.37 * this.live.length); this.live.push(s); return s }
    const filter = (type: BiquadFilterType, hz: number, q: number, to: AudioNode) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = q; b.connect(to); return b }
    // the engine: six cylinders, so the third order is the loudest, and the halves between make it rough; two of them a little apart, bent and closed by how hard it works
    this.engine = gain(0, this.all); this.low = filter('lowpass', 600, 0.9, this.engine); const bend = ctx.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.4); bend.curve = c; bend.connect(this.low)
    const orders = new Float32Array(41); for (let n = 1; n <= 40; n++) orders[n] = n % 6 === 0 ? 1.25 / (n / 6) ** 0.8 : n % 3 === 0 ? 0.42 / (n / 3) ** 0.55 : 0.10 / (1 + n * 0.05)
    const wave = ctx.createPeriodicWave(new Float32Array(41), orders), phase = (k: number, v: number) => { const o = ctx.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = 9 * k; o.connect(gain(v, bend)); o.start(); this.osc.push({ o, k }); this.live.push(o) }; phase(1, 0.62); phase(1.007, 0.46)
    this.growl = gain(0, this.engine); const under = ctx.createOscillator(); under.type = 'triangle'; under.connect(this.growl); under.start(); this.osc.push({ o: under, k: 3 }); this.live.push(under)
    this.breath = gain(0, this.engine); loop(0.8).connect(filter('bandpass', 420, 0.8, this.breath))
    this.whistleG = gain(0, this.all); this.whistle = ctx.createOscillator(); this.whistle.type = 'sine'; this.whistle.frequency.value = 3000; this.whistle.connect(this.whistleG); this.whistle.start(); this.live.push(this.whistle)
    // tyres: a cry when they slide, and water torn up all the time
    this.tyre = gain(0, this.all); this.tyreF = filter('bandpass', 1050, 5, this.tyre); loop(1).connect(this.tyreF); const second = filter('bandpass', 1630, 8, gain(0.6, this.tyre)); loop(1.1).connect(second)
    this.hiss = gain(0, this.all); loop(1.3).connect(filter('highpass', 2600, 0.5, this.hiss))
    this.wind = gain(0, this.all); this.windF = filter('bandpass', 380, 0.6, this.wind); loop(0.7).connect(this.windF)
    this.rain = gain(0, this.out); loop(1.17).connect(filter('highpass', 1900, 0.4, this.rain)); const drum = filter('bandpass', 700, 0.8, gain(0.8, this.rain)); loop(0.9).connect(drum)
    this.scrape = gain(0, this.all); loop(1.6).connect(filter('bandpass', 2900, 1.6, this.scrape)); loop(0.5).connect(filter('bandpass', 310, 2, this.scrape))
    // the bottle: a jet of gas, and what it does to the note
    this.jet = gain(0, this.all); loop(1.45).connect(filter('highpass', 3300, 0.6, this.jet)); loop(0.6).connect(filter('bandpass', 240, 0.9, gain(1.5, this.jet)))
    for (let i = 0; i < 2; i++) { const p = ctx.createStereoPanner(); p.connect(this.all); const g = gain(0, p), l = filter('lowpass', 900, 0.8, g), o = ctx.createOscillator(); o.type = 'sawtooth'; o.connect(l); o.start(); this.live.push(o); this.rivals.push({ o, p, g }) }
  }
  private to(p: AudioParam, v: number, k = 0.05) { p.setTargetAtTime(v, this.ctx.currentTime, k) }
  step(h: Heard) {
    const u = Math.min(1, h.v / 64), r = h.revs, slow = 0.55 + 0.45 * h.rate, hz = (7.5 + r * 57) * slow, load = 0.25 + 0.75 * h.gas, now = this.ctx.currentTime
    for (const { o, k } of this.osc) this.to(o.frequency, hz * k * (1 + 0.03 * h.boost), 0.028)
    // the turbo takes a moment to come up, and is gone with the gas
    this.spool += (h.gas * r - this.spool) * (h.gas * r > this.spool ? 0.035 : 0.16)
    const cut = now < this.dip ? 0.35 : 1
    this.to(this.out.gain, h.run ? 0.8 : 0.55, 0.3); this.to(this.engine.gain, (0.085 + 0.115 * load * (0.4 + 0.6 * r) + 0.03 * h.boost) * cut, cut < 1 ? 0.012 : 0.04); this.to(this.growl.gain, 0.5 * load * (1 - 0.5 * r)); this.to(this.low.frequency, 320 + 3300 * r * load + 400 * r + 900 * h.boost, 0.04); this.to(this.breath.gain, 0.16 * load * r)
    this.to(this.whistle.frequency, (2300 + 5200 * this.spool) * slow, 0.05); this.to(this.whistleG.gain, 0.011 * this.spool * this.spool, 0.06); this.to(this.jet.gain, 0.085 * h.boost, 0.05)
    this.to(this.tyre.gain, h.slip * 0.14 * Math.min(1, h.v / 14) * (1 - h.air)); this.to(this.tyreF.frequency, (820 + 420 * u + 140 * h.slip) * slow, 0.08); this.to(this.hiss.gain, (0.016 + 0.03 * h.slip) * u * (1 - h.dry) * (1 - h.air), 0.05)
    this.to(this.wind.gain, 0.12 * u * u + 0.05 * h.air, 0.15); this.to(this.windF.frequency, 260 + 620 * u, 0.15); this.to(this.rain.gain, 0.034 * (1 - h.dry), 0.12); this.to(this.scrape.gain, h.rub * 0.12, 0.03); this.to(this.echo.gain, 0.62 * h.dry, 0.1); this.to(this.dull.frequency, h.rate < 0.9 ? 700 + 2500 * h.rate : 18000, 0.05)
    this.rivals.forEach((q, i) => { const o = h.others[i]; this.to(q.g.gain, o ? 0.085 * o.near * o.near : 0, 0.08); if (o) { this.to(q.o.frequency, ((24 + o.revs * 168) * slow * 343) / (343 - Math.max(-60, Math.min(60, o.rush))), 0.05); this.to(q.p.pan, Math.max(-0.9, Math.min(0.9, o.side)), 0.08) } })
  }
  private burst(hz: number, q: number, vol: number, secs: number, pan = 0, slide = 1, type: BiquadFilterType = 'bandpass') {
    const { ctx } = this, t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = this.buf; f.type = type; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, hz * slide), t + secs); f.Q.value = q
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, secs * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + secs); p.pan.value = pan; s.connect(f); f.connect(g); g.connect(p); p.connect(this.all); s.start(t, (t * 0.7) % 1.5); s.stop(t + secs + 0.05)
  }
  private tone(hz: number, secs: number, vol: number, type: OscillatorType = 'sine', slide = 1, after = 0, pan = 0) { const { ctx } = this, t = ctx.currentTime + after, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * slide, t + secs); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + secs); o.connect(g); if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.out) } else g.connect(this.out); o.start(t); o.stop(t + secs + 0.05) }
  light(last: boolean) { this.tone(last ? 880 : 440, last ? 0.7 : 0.24, 0.16, 'square'); this.tone(last ? 1320 : 660, last ? 0.6 : 0.2, 0.07) }
  hit(hard: number, mine: boolean) { const v = (mine ? 0.55 : 0.16) * (0.3 + 0.7 * hard); this.burst(150, 0.8, v, 0.32, 0, 0.4, 'lowpass'); this.burst(1700, 1.2, v * 0.45, 0.16); this.tone(70, 0.22, v * 0.5, 'sine', 0.5) }
  /** past something: close and quick */
  by(side: number, near: number, speed: number) { this.burst(700 + speed * 9, 0.8, 0.10 + 0.22 * near, 0.42, side * 0.8, 0.35) }
  /** the next gear: the note breaks off for a moment, a crack out of the pipes, and the turbo lets go */
  shift() { this.dip = this.ctx.currentTime + 0.11; this.burst(1200, 0.8, 0.05, 0.10, 0, 0.5); this.tone(95, 0.08, 0.12, 'triangle', 0.7); this.burst(420, 0.6, 0.13, 0.07, 0, 0.6); if (this.spool > 0.45) this.sigh(0.5) }
  /** the turbo lets its air go */
  private sigh(k: number) { this.burst(5200, 0.7, 0.10 * k, 0.26, 0, 0.35); this.spool *= 0.4 }
  open() { this.burst(900, 0.7, 0.24, 0.35, 0, 5, 'bandpass'); this.tone(58, 0.5, 0.20, 'sine', 1.9) }
  splash(k: number) { this.burst(1500, 0.5, 0.10 + 0.10 * k, 0.34, 0, 0.4) }
  land(hard: number) { this.burst(110, 0.8, 0.30 + 0.35 * hard, 0.24, 0, 0.45, 'lowpass'); this.burst(900, 0.8, 0.10, 0.14); this.tone(62, 0.18, 0.22, 'sine', 0.6) }
  /** a taxi that was passed too close: two notes, falling as it is left behind */
  horn(side: number) { for (const hz of [392, 494]) this.tone(hz, 0.55, 0.045, 'sawtooth', 0.86, 0.06, side) }
  /** out of the exhaust when the foot comes off */
  pop() { this.sigh(Math.min(1, this.spool * 1.4)); for (let i = 0; i < 2; i++) this.tone(120 - i * 25, 0.07, 0.12, 'square', 0.4, i * 0.09); this.burst(500, 0.7, 0.12, 0.09) }
  good(n: number) { this.tone(660 * 2 ** ((n * 2) / 12), 0.16, 0.05, 'triangle'); this.tone(990 * 2 ** ((n * 2) / 12), 0.22, 0.035, 'triangle', 1, 0.06) }
  end(first: boolean) { for (const [i, k] of (first ? [0, 4, 7, 12] : [0, 3, 7]).entries()) this.tone(330 * 2 ** (k / 12), 0.7, 0.07, 'triangle', 1, i * 0.12) }
  quiet() { this.to(this.out.gain, 0, 0.12) }
  stop() { this.quiet(); const l = this.live; this.live = []; window.setTimeout(() => { for (const s of l) try { s.stop() } catch { /* it has stopped */ } this.out.disconnect() }, 700) }
}
