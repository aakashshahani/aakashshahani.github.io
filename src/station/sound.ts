/** Station sounds, all made here: no recordings. Off until the visitor turns them on. */

let ctx: AudioContext | null = null
let out: GainNode
let room: GainNode
export let on = false

function start() {
  ctx = new AudioContext()
  out = ctx.createGain()
  out.gain.value = 0
  out.connect(ctx.destination)
  // a tiled hall: a short, bright echo
  const len = ctx.sampleRate * 1.7
  const ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2
  }
  const verb = ctx.createConvolver()
  verb.buffer = ir
  room = ctx.createGain()
  const wet = ctx.createGain()
  wet.gain.value = 0.22
  room.connect(out)
  room.connect(verb).connect(wet).connect(out)
  // air handling: a low, soft hiss
  const n = noise(true)
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 240
  const g = ctx.createGain()
  g.gain.value = 0.11
  n.connect(f).connect(g).connect(out)
  n.start()
}

function noise(loop = false) {
  const b = ctx!.createBuffer(1, ctx!.sampleRate * 2, ctx!.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const s = ctx!.createBufferSource()
  s.buffer = b
  s.loop = loop
  return s
}

export function setSound(v: boolean) {
  on = v
  if (v && !ctx) start()
  if (!ctx) return
  void ctx.resume()
  out.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.08)
  if (!v) speechSynthesis?.cancel()
}

function tone(freq: number, at: number, dur: number, vol = 0.2, type: OscillatorType = 'sine') {
  const t = ctx!.currentTime + at
  const o = ctx!.createOscillator()
  const g = ctx!.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.006)
  g.gain.setValueAtTime(vol, t + dur * 0.7)
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
  o.connect(g).connect(room)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export function tap() {
  if (!on) return
  tone(1318, 0, 0.16, 0.22, 'triangle')
  tone(2636, 0, 0.12, 0.05)
}
export function doorChime() {
  if (!on) return
  for (let i = 0; i < 6; i++) tone(i % 2 ? 988 : 1175, i * 0.13, 0.12, 0.12, 'triangle')
}
export function chime() {
  if (!on) return
  ;[784, 988, 1175].forEach((f, i) => tone(f, i * 0.24, 0.6, 0.12))
}

/** A train coming in (or pulling away): wheels, wind and a motor whose pitch follows its speed. */
export function train(secs: number, leaving = false) {
  if (!on) return
  const t = ctx!.currentTime
  const n = noise(true)
  const f = ctx!.createBiquadFilter()
  f.type = 'bandpass'
  f.Q.value = 0.6
  const g = ctx!.createGain()
  const o = ctx!.createOscillator()
  o.type = 'sawtooth'
  const og = ctx!.createGain()
  const of = ctx!.createBiquadFilter()
  of.type = 'lowpass'
  of.frequency.value = 900
  const [a, b] = leaving ? [0.02, 1] : [1, 0.02]
  f.frequency.setValueAtTime(140 + a * 620, t)
  f.frequency.linearRampToValueAtTime(140 + b * 620, t + secs)
  o.frequency.setValueAtTime(90 + a * 420, t)
  o.frequency.linearRampToValueAtTime(90 + b * 420, t + secs)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(0.5, t + secs * (leaving ? 0.55 : 0.4))
  g.gain.linearRampToValueAtTime(0.0001, t + secs)
  og.gain.setValueAtTime(0.0001, t)
  og.gain.linearRampToValueAtTime(0.028, t + secs * 0.45)
  og.gain.linearRampToValueAtTime(0.0001, t + secs)
  n.connect(f).connect(g).connect(room)
  o.connect(of).connect(og).connect(room)
  n.start()
  o.start()
  n.stop(t + secs + 0.1)
  o.stop(t + secs + 0.1)
}

export function woof() {
  if (!on) return
  for (const at of [0, 0.24]) {
    const t = ctx!.currentTime + at
    const o = ctx!.createOscillator()
    const g = ctx!.createGain()
    const f = ctx!.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 900
    f.Q.value = 1.1
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(420, t)
    o.frequency.exponentialRampToValueAtTime(760, t + 0.04)
    o.frequency.exponentialRampToValueAtTime(300, t + 0.14)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.42, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
    o.connect(f).connect(g).connect(room)
    o.start(t)
    o.stop(t + 0.18)
  }
}

/** Announcements in Cantonese, Mandarin and English, with whichever voices this computer has. */
export function announce(lines: { yue?: string; cmn?: string; en: string }) {
  if (!on || !('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const voices = speechSynthesis.getVoices()
  const say = (text: string | undefined, tags: string[]) => {
    if (!text) return
    const v = voices.find((x) => tags.some((t) => x.lang.replace('_', '-').toLowerCase().startsWith(t)))
    if (!v) return // a wrong-language voice would only spell it out
    const u = new SpeechSynthesisUtterance(text)
    u.voice = v
    u.lang = v.lang
    u.rate = 0.98
    u.volume = 0.9
    speechSynthesis.speak(u)
  }
  say(lines.yue, ['zh-hk', 'yue'])
  say(lines.cmn, ['zh-cn', 'cmn'])
  say(lines.en, ['en-gb', 'en'])
}

/** One shoe on stone. */
export function step(place: 'out' | 'in' = 'in') {
  if (!on || !ctx) return
  const t = ctx.currentTime
  const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  f.type = 'bandpass'
  f.frequency.value = 240 + Math.random() * 160
  f.Q.value = 0.9
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(place === 'in' ? 0.34 : 0.22, t + 0.006)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.13)
  n.connect(f).connect(g).connect(place === 'in' ? room : out)
  n.start(t, Math.random())
  n.stop(t + 0.15)
}

/** Water against the sea wall, rising and falling, and a ferry's horn now and then. */
let sea: GainNode | null = null
export function harbour(v: boolean) {
  if (!ctx) return
  if (!sea) {
    if (!v) return
    sea = ctx.createGain()
    sea.gain.value = 0
    const n = noise(true), f = ctx.createBiquadFilter(), swell = ctx.createOscillator(), k = ctx.createGain(), a = ctx.createGain()
    f.type = 'lowpass'
    f.frequency.value = 620
    a.gain.value = 0.16
    swell.frequency.value = 0.17
    k.gain.value = 0.09
    swell.connect(k).connect(a.gain)
    n.connect(f).connect(a).connect(sea).connect(out)
    n.start()
    swell.start()
  }
  sea.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.6)
}
export function horn() {
  if (!on || !ctx) return
  for (const [f, v] of [[138, 0.05], [174, 0.035]]) tone(f, 0, 2.2, v, 'sawtooth')
}
/** Under the harbour: a long low chord. Under Nathan Road: a mains hum with a flicker. */
export function deep(what: 'sea' | 'neon', secs: number) {
  if (!on || !ctx) return
  const t = ctx.currentTime
  const notes = what === 'sea' ? [65.4, 98, 146.8, 220, 329.6] : [50, 100, 150, 200]
  notes.forEach((f, i) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain(), lp = ctx!.createBiquadFilter()
    o.type = what === 'sea' ? 'triangle' : 'sawtooth'
    o.frequency.value = f
    o.detune.value = (i % 2 ? 5 : -5)
    lp.type = 'lowpass'
    lp.frequency.value = what === 'sea' ? 700 : 420
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime((what === 'sea' ? 0.075 : 0.03) / (1 + i * 0.35), t + secs * 0.35)
    g.gain.linearRampToValueAtTime(0.0001, t + secs)
    o.connect(lp).connect(g).connect(room)
    o.start(t)
    o.stop(t + secs + 0.05)
  })
}
