/** Station sounds, all made here: no recordings. They start with the visitor's first click or key. */

let ctx: AudioContext | null = null
let out: GainNode
let room: GainNode
/** what belongs to the place he is in: it fades when he leaves, whatever was still to come */
let here: GainNode
/** the last step before the loudspeaker */
let last: GainNode
export let on = false

function start() {
  ctx = new AudioContext()
  out = ctx.createGain()
  out.gain.value = 0
  // everything goes through a limiter, so a train, a voice and thunder at once never crackle
  const roof = ctx.createDynamicsCompressor(), trim = ctx.createGain()
  roof.threshold.value = -8; roof.knee.value = 6; roof.ratio.value = 20; roof.attack.value = 0.002; roof.release.value = 0.18
  trim.gain.value = 0.74 // the limiter turns itself up; this turns it back
  out.connect(roof).connect(trim).connect(ctx.destination)
  last = trim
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
  here = ctx.createGain()
  here.connect(room)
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

/** Which of the places' own sounds are on. When that changes he is somewhere else, and voices, bells and tunes stay behind. */
const beds = { sea: false, road: false, hill: false, fair: false }
function bed(which: keyof typeof beds, v: boolean) {
  if (!ctx || beds[which] === v) return
  beds[which] = v
  hush()
  here.gain.setTargetAtTime(0, ctx.currentTime, 0.07)
  here = ctx.createGain()
  here.connect(room)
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

/** Get everything ready, silently, so that the first click does not have to wait for it. */
export function ready() { if (!ctx) try { start() } catch { ctx = null } }
export function setSound(v: boolean) {
  if (!ctx && 'AudioContext' in window === false) return // no sound here; the visit goes on without it
  if (v) ready()
  on = v && !!ctx
  if (!ctx) return
  void ctx.resume()
  out.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.08)
  if (!v) hush()
  else crowd(around)
}

/** Nothing plays in a tab nobody is looking at, or on a page that has no way to turn it off. */
export function sleep(v: boolean) { if (ctx) void (v ? ctx.suspend() : ctx.resume()) }
export const awake = () => ctx?.state === 'running'
/** All there is to hear, for a clip to listen in on; nothing while the sound is off. */
export const heard = () => (on && awake() ? last : null)

function tone(freq: number, at: number, dur: number, vol = 0.2, type: OscillatorType = 'sine', to = room) {
  const t = ctx!.currentTime + at
  const o = ctx!.createOscillator()
  const g = ctx!.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.006)
  g.gain.setValueAtTime(vol, t + dur * 0.7)
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
  o.connect(g).connect(to)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export function tap(vol = 1) {
  if (!on) return
  tone(1318, 0, 0.16, 0.22 * vol, 'triangle')
  tone(2636, 0, 0.12, 0.05 * vol)
}
export function doorChime() {
  if (!on) return
  for (let i = 0; i < 6; i++) tone(i % 2 ? 988 : 1175, i * 0.13, 0.12, 0.12, 'triangle')
}
/** The tune Hong Kong's ice cream vans play: The Blue Danube (Strauss, 1866), as a music box. One phrase of
 * four; each is an upbeat and then three beats to the bar. */
const BEAT = 0.3
export const PHRASE = BEAT * 12
export function danube(phrase: number, vol: number) {
  if (!on || !ctx) return
  // midi notes: the climb, then the two answering pairs
  const [a, b, c, d, hi, lo] = [[62, 66, 69, 69, 81, 78], [62, 66, 69, 69, 81, 79], [61, 64, 71, 71, 83, 79], [61, 64, 71, 71, 83, 78]][phrase]
  const notes: [number, number, number][] = [[a, 0, 1], [a, 1, 1], [b, 2, 1], [c, 3, 1], [d, 4, 2], [hi, 6, 1], [hi, 7, 1.6], [lo, 9, 1], [lo, 10, 1.6]]
  for (const [n, at, len] of notes) {
    const f = 440 * 2 ** ((n + 12 - 69) / 12)
    tone(f, at * BEAT, len * BEAT * 1.5, 0.075 * vol, 'triangle', here)
    tone(f * 3, at * BEAT, 0.12, 0.014 * vol, 'sine', here)
  }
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

const clips = new Map<string, Promise<AudioBuffer | null>>()
const clip = (name: string) => {
  let c = clips.get(name)
  if (!c) clips.set(name, (c = fetch(`/station/voice/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer() }).then((b) => ctx!.decodeAudioData(b)).catch(() => { clips.delete(name); return null })))
  return c
}
/** How much to turn a clip up or down so that every voice is as loud as the next. */
const levels = new WeakMap<AudioBuffer, number>()
function level(b: AudioBuffer) {
  let g = levels.get(b)
  if (g) return g
  const d = b.getChannelData(0), n = Math.floor(b.sampleRate * 0.05), loud: number[] = []
  for (let i = 0; i + n <= d.length; i += n) { let q = 0; for (let j = i; j < i + n; j++) q += d[j] * d[j]; loud.push(q / n) }
  loud.sort((x, y) => y - x)
  const top = loud.slice(0, Math.max(1, loud.length >> 1))
  g = Math.max(0.5, Math.min(2.4, 0.15 / Math.sqrt(top.reduce((x, y) => x + y, 0) / top.length + 1e-9)))
  levels.set(b, g)
  return g
}

/** A clip, levelled. Many begin or end in the middle of a sound, so each is eased in and out or it would click. */
function voice(b: AudioBuffer, t: number, vol: number, rate = 1) {
  const s = ctx!.createBufferSource(), g = ctx!.createGain(), v = vol * level(b), end = t + Math.max(0.05, b.duration - 0.12) / rate // each file has 0.12 s of silence after the last sound
  s.buffer = b
  s.playbackRate.value = rate
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(v, t + 0.004)
  g.gain.setValueAtTime(v, end - 0.03)
  g.gain.linearRampToValueAtTime(0, end + 0.004)
  s.connect(g)
  s.start(t)
  return { s, g }
}

/** The murmur of other people: the passers' own lines from far off, dulled, overlapping, too soft to follow. */
const FAR = ['eaten', 'yumcha', 'rush', 'octopus', 'tea', 'late', 'fares', 'supper', 'tired', 'photo']
let murmur: { bus: GainNode; timer: number } | null = null, around = 0
export function crowd(vol: number) {
  around = vol
  if (!ctx) return
  if (!murmur) {
    if (!vol) return
    const bus = ctx.createGain(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter()
    bus.gain.value = 0
    lp.type = 'lowpass'; lp.frequency.value = 1150
    hp.type = 'highpass'; hp.frequency.value = 170
    bus.connect(hp).connect(lp).connect(room)
    const speak = async () => {
      if (!on || !ctx || document.hidden || ctx.state !== 'running') return
      const b = await clip(`say-${FAR[Math.floor(Math.random() * FAR.length)]}`)
      if (!b || !on) return
      const p = ctx.createStereoPanner()
      p.pan.value = Math.random() * 1.8 - 0.9
      voice(b, ctx.currentTime + 0.012, 0.35 + Math.random() * 0.65, 0.82 + Math.random() * 0.3).g.connect(p).connect(bus)
    }
    murmur = { bus, timer: window.setInterval(() => { if (murmur && murmur.bus.gain.value > 0.004) void speak() }, 620) }
  }
  murmur.bus.gain.setTargetAtTime(vol, ctx.currentTime, 0.5)
}
/** The soft tock that tells people who cannot see it that an escalator is running. */
/** A camera. */
export function shutter() {
  if (!on || !ctx) return
  tone(2350, 0, 0.03, 0.09, 'square')
  tone(1480, 0.075, 0.045, 0.07, 'square')
}
export function tock() {
  if (!on || !ctx) return
  tone(880, 0, 0.05, 0.018, 'triangle')
  tone(660, 0.01, 0.06, 0.014)
}

let calling: AudioBufferSourceNode[] = [], horns: GainNode | null = null, call = 0
/** Stop the announcement, quickly but not in mid-wave: that clicks. */
function hush() {
  call++
  if (!ctx || !horns) return
  const t = ctx.currentTime
  horns.gain.setTargetAtTime(0, t, 0.025)
  for (const s of calling) s.stop(t + 0.2)
  calling = []
  horns = null
}

/** An announcement over the station's speakers, in Cantonese, then Putonghua, then English. */
export async function announce(name: string, after = 0) {
  if (!on || !ctx) return
  hush()
  const mine = call
  const parts = await Promise.all(['yue', 'cmn', 'en'].map((l) => clip(`${name}.${l}`)))
  if (mine !== call || !on) return
  // a ceiling speaker: no depth, no sparkle
  const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain()
  hp.type = 'highpass'; hp.frequency.value = 280
  lp.type = 'lowpass'; lp.frequency.value = 5200
  g.gain.value = 1.15
  hp.connect(lp).connect(g).connect(here)
  horns = g
  let t = ctx.currentTime + 0.05 + after
  for (const b of parts) {
    if (!b) continue
    const { s, g } = voice(b, t, 1)
    g.connect(hp)
    calling.push(s)
    t += b.duration + 0.3
  }
}

/** Someone nearby says something. Side is -1 for his left, 1 for his right. */
export async function talk(name: string, side = 0) {
  if (!on || !ctx) return
  const b = await clip(`say-${name}`)
  if (!b) return
  const p = ctx.createStereoPanner()
  p.pan.value = side * 0.6
  voice(b, ctx.currentTime + 0.012, 0.95).g.connect(p).connect(here)
}

/** A shell bursting over the harbour, the sound arriving after the light. */
/** Far off, it comes seconds later and only the low part of it. */
export function bang(far = false) {
  if (!on || !ctx) return
  const t = ctx.currentTime + (far ? 5.4 : 0.5) + Math.random() * 0.35, n = noise(true), f = ctx.createBiquadFilter(), g = ctx.createGain()
  f.type = 'lowpass'
  f.frequency.setValueAtTime(far ? 260 : 1100, t)
  f.frequency.exponentialRampToValueAtTime(90, t + 0.7)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(far ? 0.6 : 0.42, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1)
  n.connect(f).connect(g).connect(here)
  n.start(t); n.stop(t + 1.2)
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

/** Where the places further off plug in their own sounds. */
export const graph = () => (on && ctx ? { ctx, room } : null)

/** A road at night: a low roar that never stops, and whatever is passing, louder and brighter as it comes by. */
let road: { bus: GainNode; pass: GainNode; tone: BiquadFilterNode; motor: GainNode; note: OscillatorNode; pan: StereoPannerNode } | null = null
export function street(v: boolean) {
  if (!ctx) return
  bed('road', v)
  if (!road) {
    if (!v) return
    const bus = ctx.createGain(), pass = ctx.createGain(), tone = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), far = ctx.createGain(), motor = ctx.createGain(), note = ctx.createOscillator(), dull = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(), n = noise(true)
    bus.gain.value = pass.gain.value = motor.gain.value = 0
    low.type = 'lowpass'; low.frequency.value = 170; far.gain.value = 0.2
    tone.type = 'bandpass'; tone.frequency.value = 500; tone.Q.value = 0.5
    note.type = 'sawtooth'; note.frequency.value = 52; dull.type = 'lowpass'; dull.frequency.value = 210
    n.connect(low).connect(far).connect(bus)
    n.connect(tone).connect(pass).connect(pan)
    note.connect(dull).connect(motor).connect(pan)
    pan.connect(bus)
    bus.connect(out)
    n.start(); note.start()
    road = { bus, pass, tone, motor, note, pan }
  }
  road.bus.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.5)
}
export function passing(q: { x: number; speed: number; distance: number } | undefined, x: number) {
  if (!ctx || !road) return
  const t = ctx.currentTime, near = q ? 1 / (1 + (q.distance / 4.5) ** 2) : 0, fast = q ? Math.min(1, q.speed / 9) : 0
  road.pass.gain.setTargetAtTime(near * fast * 0.3, t, 0.12)
  road.tone.frequency.setTargetAtTime(380 + 900 * near * fast, t, 0.12)
  road.motor.gain.setTargetAtTime(near * (0.05 + 0.07 * fast), t, 0.15)
  road.note.frequency.setTargetAtTime(44 + 34 * fast, t, 0.2)
  if (q) road.pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, (q.x - x) / 9)), t, 0.15)
}
/** The crossing's signal for people who cannot see it: slow while the light is red for them, quick on green. */
export function tick(vol: number) { if (on && ctx && vol > 0.004) tone(1750, 0, 0.028, vol * 0.1, 'square') }

/** An airliner low over the roofs: a whine while it comes, a roar as it passes, a rumble as it goes. */
let jet: { bus: GainNode; roar: BiquadFilterNode; whine: GainNode; note: OscillatorNode } | null = null
export function overhead(near: number, ahead: number) {
  if (!ctx || (!jet && near < 0.02)) return
  if (!jet) {
    const bus = ctx.createGain(), roar = ctx.createBiquadFilter(), whine = ctx.createGain(), note = ctx.createOscillator(), n = noise(true)
    bus.gain.value = whine.gain.value = 0
    roar.type = 'lowpass'; roar.frequency.value = 200; roar.Q.value = 0.3
    note.type = 'triangle'; note.frequency.value = 2100
    n.connect(roar).connect(bus); note.connect(whine).connect(bus); bus.connect(out)
    n.start(); note.start()
    jet = { bus, roar, whine, note }
  }
  const t = ctx.currentTime, to = within(ahead / 160)
  jet.bus.gain.setTargetAtTime(near < 0.02 ? 0 : 0.5 * near, t, 0.25)
  jet.roar.frequency.setTargetAtTime(160 + near * 900 * (1 + 0.5 * to), t, 0.2)
  jet.whine.gain.setTargetAtTime(0.012 * Math.max(0, to), t, 0.3)
  jet.note.frequency.setTargetAtTime(1900 + 420 * to, t, 0.25) // higher coming than going
}
const within = (v: number) => Math.max(-1, Math.min(1, v))

/** A market: a crowd too far off to make out, and a wok that hisses as he comes near. */
let fair: { bus: GainNode; pan: GainNode } | null = null
export function bazaar(v: boolean, wok = 0) {
  if (!ctx) return
  bed('fair', v)
  if (!fair) {
    if (!v) return
    const bus = ctx.createGain(), pan = ctx.createGain(), hiss = ctx.createBiquadFilter(), n = noise(true)
    bus.gain.value = pan.gain.value = 0
    // talk is noise through a mouth, opening and closing a few times a second: five of them, none in step
    for (const [hz, beat, vol] of [[430, 3.1, 0.05], [560, 3.9, 0.045], [720, 2.6, 0.03], [980, 4.4, 0.02], [310, 2.2, 0.05]]) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), k = ctx.createGain(), slow = ctx.createOscillator(), q = ctx.createGain()
      f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 3.2
      g.gain.value = vol; lfo.frequency.value = beat; k.gain.value = vol * 0.8; slow.frequency.value = beat * 0.11; q.gain.value = hz * 0.22
      lfo.connect(k).connect(g.gain); slow.connect(q).connect(f.frequency)
      n.connect(f).connect(g).connect(bus)
      lfo.start(); slow.start()
    }
    hiss.type = 'highpass'; hiss.frequency.value = 3200
    n.connect(hiss).connect(pan).connect(bus)
    bus.connect(out)
    n.start()
    fair = { bus, pan }
  }
  fair.bus.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.5)
  fair.pan.gain.setTargetAtTime(v ? 0.05 * wok : 0, ctx.currentTime, 0.25)
}
/** The lion dance: the skin of a big drum, its rim, or a pair of cymbals. */
export function drum(what: number, near: number) {
  if (!on || !ctx || near < 0.03) return
  const t = ctx.currentTime, g = ctx.createGain()
  g.connect(room)
  if (what < 2) {
    const o = ctx.createOscillator(), n = noise(), f = ctx.createBiquadFilter(), k = ctx.createGain(), low = what === 0
    o.frequency.setValueAtTime(low ? 168 : 520, t); o.frequency.exponentialRampToValueAtTime(low ? 72 : 380, t + 0.09)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime((low ? 0.5 : 0.16) * near, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + (low ? 0.34 : 0.07))
    f.type = 'bandpass'; f.frequency.value = low ? 900 : 2600; k.gain.value = 0.35
    o.connect(g); n.connect(f).connect(k).connect(g)
    o.start(t); n.start(t); o.stop(t + 0.36); n.stop(t + 0.05)
  } else {
    const n = noise(), f = ctx.createBiquadFilter()
    f.type = 'highpass'; f.frequency.value = 5200
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2 * near, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42)
    n.connect(f).connect(g)
    for (const hz of [2130, 3170, 4410]) { const o = ctx.createOscillator(), k = ctx.createGain(); o.type = 'square'; o.frequency.value = hz; k.gain.value = 0.05; o.connect(k).connect(g); o.start(t); o.stop(t + 0.42) }
    n.start(t); n.stop(t + 0.45)
  }
}
/** A basketball: on the ground, the rim, the board, or through the net. */
export function ball(what: 'floor' | 'rim' | 'board' | 'net', how: number) {
  if (!on || !ctx) return
  const t = ctx.currentTime, g = ctx.createGain(), v = 0.12 + how * 0.55
  g.connect(room)
  if (what === 'net') {
    const n = noise(), q = ctx.createBiquadFilter()
    q.type = 'bandpass'; q.Q.value = 0.8; q.frequency.setValueAtTime(5200, t); q.frequency.exponentialRampToValueAtTime(1500, t + 0.24)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    n.connect(q).connect(g); n.start(t); n.stop(t + 0.32)
    return
  }
  const notes = { floor: [[118, 1, 0.13], [232, 0.4, 0.07]], board: [[176, 0.9, 0.12], [410, 0.35, 0.08]], rim: [[528, 0.4, 0.5], [1290, 0.2, 0.36], [2210, 0.1, 0.22]] }[what]
  for (const [hz, k, secs] of notes) {
    const o = ctx.createOscillator(), a = ctx.createGain()
    o.frequency.setValueAtTime(hz * (what === 'floor' ? 1.5 : 1), t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.03)
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(k * v, t + 0.003); a.gain.exponentialRampToValueAtTime(0.0001, t + secs)
    o.connect(a).connect(g); o.start(t); o.stop(t + secs + 0.02)
  }
  const n = noise(), q = ctx.createBiquadFilter(), a = ctx.createGain()
  q.type = 'lowpass'; q.frequency.value = what === 'rim' ? 3400 : 1300; a.gain.setValueAtTime(v * 0.5, t); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
  n.connect(q).connect(a).connect(g); n.start(t); n.stop(t + 0.04)
}
/** At the races: people talking, the ground shaking as the field goes by, and the stands on their feet. */
let turf: { hooves: GainNode; pan: StereoPannerNode; roar: GainNode; open: BiquadFilterNode } | null = null
export function field(v: boolean, near = 0, side = 0, loud = 0) {
  if (!ctx) return
  bazaar(v)
  if (!turf) {
    if (!v) return
    // ten horses, four beats to a stride, all a little apart: two seconds of it, round and round
    const secs = 2.2, len = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0)
    for (let h = 0; h < 10; h++) for (let s = 0; s < 5; s++) for (const beat of [0, 0.12, 0.42, 0.54]) {
      const at = Math.floor(((s + beat + h * 0.37) / 5) * len + Math.random() * 260), hz = 62 + Math.random() * 38, vol = 0.16 + Math.random() * 0.12
      for (let i = 0; i < 5200; i++) { const t = i / ctx.sampleRate; d[(at + i) % len] += vol * Math.exp(-t * 34) * (Math.sin(6.2832 * hz * t * (1 - t)) + 0.5 * (Math.random() * 2 - 1) * Math.exp(-t * 90)) }
    }
    const src = ctx.createBufferSource(), hooves = ctx.createGain(), pan = ctx.createStereoPanner(), roar = ctx.createGain(), open = ctx.createBiquadFilter(), n = noise(true), wide = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), k = ctx.createGain()
    src.buffer = b; src.loop = true; hooves.gain.value = roar.gain.value = 0
    open.type = 'lowpass'; open.frequency.value = 400
    src.connect(open).connect(hooves).connect(pan).connect(out); src.start()
    wide.type = 'bandpass'; wide.frequency.value = 820; wide.Q.value = 0.7; lfo.frequency.value = 0.7; k.gain.value = 170; lfo.connect(k).connect(wide.frequency); lfo.start()
    n.connect(wide).connect(roar).connect(out); n.start()
    turf = { hooves, pan, roar, open }
  }
  const t = ctx.currentTime
  turf.hooves.gain.setTargetAtTime(v ? near * 1.1 : 0, t, 0.12)
  turf.open.frequency.setTargetAtTime(220 + near * 2600, t, 0.12)
  turf.pan.pan.setTargetAtTime(side * 0.8, t, 0.1)
  turf.roar.gain.setTargetAtTime(v ? loud * 0.24 : 0, t, 0.3)
}
/** A big bronze temple bell, struck once, some way off. */
export function bell() {
  if (!on || !ctx) return
  const t = ctx.currentTime
  for (const [hz, vol, secs] of [[98, 0.20, 9], [99.1, 0.12, 8], [196.5, 0.10, 6], [247, 0.07, 4.5], [331, 0.05, 3.2], [512, 0.022, 1.8], [803, 0.012, 0.8]]) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = hz
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + secs)
    o.connect(g).connect(here); o.start(t); o.stop(t + secs + 0.05)
  }
}
/** Sticks shaken in a bamboo cup, then one on the floor. */
export function rattle() {
  if (!on || !ctx) return
  const n = noise(true), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime
  f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 1.6
  g.gain.setValueAtTime(0.0001, t)
  for (let i = 0; i < 13; i++) { const at = t + 0.05 + i * 0.115; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.2 + 0.08 * (i % 2), at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.075) }
  for (const [at, v] of [[1.72, 0.26], [1.82, 0.12], [1.88, 0.06]]) { g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(v, t + at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.06) }
  n.connect(f).connect(g).connect(room)
  n.start(t); n.stop(t + 2.1)
}

/** Up on the hill: wind in the trees, and crickets. */
let breeze: GainNode | null = null
export function hill(v: boolean) {
  if (!ctx) return
  bed('hill', v)
  if (!breeze) {
    if (!v) return
    breeze = ctx.createGain()
    breeze.gain.value = 0
    const n = noise(true), f = ctx.createBiquadFilter(), gust = ctx.createOscillator(), k = ctx.createGain(), a = ctx.createGain()
    f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.4
    a.gain.value = 0.13; gust.frequency.value = 0.09; k.gain.value = 0.07
    gust.connect(k).connect(a.gain)
    n.connect(f).connect(a).connect(breeze)
    n.start(); gust.start()
    for (const [hz, beat, vol] of [[4150, 17, 0.007], [4620, 13.4, 0.005]]) { // a cricket is a high note, chopped quickly, in bursts
      const c = ctx.createOscillator(), chop = ctx.createOscillator(), burst = ctx.createOscillator(), g = ctx.createGain(), h = ctx.createGain(), dc = ctx.createGain(), dh = ctx.createGain()
      c.frequency.value = hz; chop.frequency.value = beat; burst.frequency.value = 0.31 + beat * 0.01
      g.gain.value = vol; h.gain.value = 0.5; dc.gain.value = vol; dh.gain.value = 0.5
      chop.connect(dc).connect(g.gain); burst.connect(dh).connect(h.gain)
      c.connect(g).connect(h).connect(breeze)
      c.start(); chop.start(); burst.start()
    }
    breeze.connect(out)
  }
  breeze.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.7)
}

/** Water against the sea wall, rising and falling, and a ferry's horn now and then. */
let sea: GainNode | null = null
export function harbour(v: boolean) {
  if (!ctx) return
  bed('sea', v)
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
  for (const [f, v] of [[138, 0.05], [174, 0.035]]) tone(f, 0, 2.2, v, 'sawtooth', here)
}
/** Tyres sliding: `v` from nothing to all of it; on a wet road it is more of a hiss. */
let squeal: { g: GainNode; f: BiquadFilterNode; h: GainNode } | null = null
export function skid(v: number, wet: number) {
  if (!ctx || (!squeal && v < 0.05)) return
  if (!squeal) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(), h = ctx.createGain(), hp = ctx.createBiquadFilter(), n = noise(true)
    g.gain.value = h.gain.value = 0; f.type = 'bandpass'; f.Q.value = 9; f.frequency.value = 900; hp.type = 'highpass'; hp.frequency.value = 2600
    n.connect(f).connect(g).connect(out); n.connect(hp).connect(h).connect(out); n.start(); squeal = { g, f, h }
  }
  const t = ctx.currentTime, k = on ? Math.max(0, v - 0.1) : 0
  squeal.g.gain.setTargetAtTime(k * (1 - 0.8 * wet) * 0.5, t, 0.05); squeal.h.gain.setTargetAtTime(k * (0.03 + 0.09 * wet), t, 0.06); squeal.f.frequency.setTargetAtTime(780 + 420 * k, t, 0.08)
}
/** The car against a kerb, or another car. */
export function bump(hard: number) {
  if (!on || !ctx) return
  const t = ctx.currentTime, n = noise(true), f = ctx.createBiquadFilter(), g = ctx.createGain()
  f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(80, t + 0.18)
  g.gain.setValueAtTime(1.4 * hard, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
  n.connect(f).connect(g).connect(out); n.start(); n.stop(t + 0.3)
}
/** A card sliding over felt. */
export function card() {
  if (!on || !ctx) return
  const t = ctx.currentTime, n = noise(true), f = ctx.createBiquadFilter(), g = ctx.createGain()
  f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(5200, t + 0.09)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13)
  n.connect(f).connect(g).connect(out); n.start(); n.stop(t + 0.15)
}
/** A few chips put down on others. */
export function chips() {
  if (!on || !ctx) return
  for (let i = 0; i < 4; i++) {
    const t = ctx.currentTime + 0.12 + i * 0.045 + Math.random() * 0.02, o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'triangle'; o.frequency.setValueAtTime(3100 + Math.random() * 1500, t)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045)
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.06)
  }
}
/** A rubber stamp coming down on a ticket. */
export function thunk() {
  if (!on || !ctx) return
  const t = ctx.currentTime
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.frequency.setValueAtTime(190, t)
  o.frequency.exponentialRampToValueAtTime(62, t + 0.09)
  g.gain.setValueAtTime(0.5, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
  o.connect(g).connect(room)
  o.start(t)
  o.stop(t + 0.22)
  step('in')
}
/** Wind and rain against the side of a train. */
function gale(secs: number) {
  const t = ctx!.currentTime
  for (const [f, q, v, wob] of [[420, 0.5, 0.34, 0.31], [2600, 0.4, 0.1, 0.9], [760, 5, 0.12, 0.23]]) {
    const n = noise(true), b = ctx!.createBiquadFilter(), g = ctx!.createGain(), l = ctx!.createOscillator(), k = ctx!.createGain()
    b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q
    l.frequency.value = wob; k.gain.value = f * 0.35
    l.connect(k).connect(b.frequency)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(v, t + 1.2)
    g.gain.setValueAtTime(v, t + secs - 1.2)
    g.gain.linearRampToValueAtTime(0.0001, t + secs)
    n.connect(b).connect(g).connect(room)
    n.start(); l.start(); n.stop(t + secs); l.stop(t + secs)
  }
}
/** Rain all around: a wide hiss, and nearer drops on stone. `under` a roof it is duller and further off. */
let pour: { all: GainNode; tone: BiquadFilterNode } | null = null
export function downpour(v: number, under = false) {
  if (!ctx || (!pour && v < 0.01)) return
  if (!pour) {
    const all = ctx.createGain(), tone = ctx.createBiquadFilter(); all.gain.value = 0; tone.type = 'lowpass'; tone.frequency.value = 7000
    for (const [type, f, q, g] of [['highpass', 1800, 0.3, 0.055], ['bandpass', 620, 0.6, 0.10], ['bandpass', 3400, 1.4, 0.05]] as [BiquadFilterType, number, number, number][]) {
      const n = noise(true), b = ctx.createBiquadFilter(), k = ctx.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; k.gain.value = g; n.connect(b).connect(k).connect(tone); n.start()
    }
    tone.connect(all).connect(out); pour = { all, tone }
  }
  pour.all.gain.setTargetAtTime(on ? v * (under ? 0.6 : 1) : 0, ctx.currentTime, 0.4); pour.tone.frequency.setTargetAtTime(under ? 1300 : 7000, ctx.currentTime, 0.25)
}
/** A typhoon's wind, 0 to 1: a low roar, and a whistle round the corners that climbs with it. It rises and falls in gusts. */
let blast: { all: GainNode; whistle: BiquadFilterNode } | null = null
export function howl(v: number) {
  if (!ctx || (!blast && v < 0.01)) return
  if (!blast) {
    const all = ctx.createGain(), gust = ctx.createGain(); all.gain.value = 0; gust.gain.value = 0.75
    for (const [hz, k] of [[0.13, 0.16], [0.31, 0.1]]) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = hz; g.gain.value = k; l.connect(g).connect(gust.gain); l.start() }
    const part = (type: BiquadFilterType, f: number, q: number, g: number) => { const n = noise(true), b = ctx!.createBiquadFilter(), k = ctx!.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; k.gain.value = g; n.connect(b).connect(k).connect(gust); n.start(); return b }
    part('lowpass', 210, 0.4, 0.42); part('bandpass', 430, 0.6, 0.13); const whistle = part('bandpass', 620, 9, 0.10)
    gust.connect(all).connect(out); blast = { all, whistle }
  }
  blast.all.gain.setTargetAtTime(on ? v * v : 0, ctx.currentTime, 0.5); blast.whistle.frequency.setTargetAtTime(480 + 420 * v, ctx.currentTime, 0.8)
}
/** A roll of thunder, a moment after the flash. */
export function thunder() {
  if (!on || !ctx) return
  const t = ctx.currentTime + 0.25 + Math.random() * 0.5
  const n = noise(true), f = ctx.createBiquadFilter(), g = ctx.createGain()
  f.type = 'lowpass'
  f.frequency.setValueAtTime(900, t)
  f.frequency.exponentialRampToValueAtTime(70, t + 1.8)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.55, t + 0.05)
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.5)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4)
  n.connect(f).connect(g).connect(room)
  n.start(t); n.stop(t + 2.5)
}
/** Under the harbour: a long low chord. Under Nathan Road: a mains hum with a flicker. */
export function deep(what: 'sea' | 'neon' | 'storm', secs: number) {
  if (!on || !ctx) return
  if (what === 'storm') { gale(secs); return }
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

/** The taxi's horn: two notes that do not quite agree. */
export function honk() { if (on && ctx) { tone(415, 0, 0.42, 0.1, 'sawtooth'); tone(523, 0, 0.42, 0.09, 'sawtooth') } }
/** A few people calling out at once, the pitch going from one note to another: a cheer goes up, a groan goes down. */
function voices(from: number, to: number, secs: number, vol: number, mouth: number) {
  if (!on || !ctx) return
  const t = ctx.currentTime, f = ctx.createBiquadFilter(), g = ctx.createGain()
  f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.value = mouth
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.09); g.gain.setValueAtTime(vol, t + secs * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + secs)
  f.connect(g).connect(room)
  for (const [k, late] of [[1, 0], [1.26, 0.04], [1.52, 0.02], [2.03, 0.07]]) {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'; o.frequency.setValueAtTime(from * k, t + late); o.frequency.exponentialRampToValueAtTime(to * k, t + secs)
    o.connect(f); o.start(t + late); o.stop(t + secs + 0.02)
  }
}
export function shout() { voices(175, 262, 0.75, 0.2, 1100) }
export function groan() { voices(190, 104, 1.3, 0.22, 520) }
/** Some hands clapping, none quite together. */
export function applause() {
  if (!on || !ctx) return
  for (let i = 0; i < 22; i++) {
    const t = ctx.currentTime + i * 0.055 + Math.random() * 0.04, n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.value = 1100 + Math.random() * 900
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
    n.connect(f).connect(g).connect(room); n.start(t); n.stop(t + 0.06)
  }
}
/** The bell that closes a market: struck hard, several times over. */
export function closing() {
  if (!on || !ctx) return
  for (let i = 0; i < 7; i++) for (const [hz, v] of [[830, 0.11], [2075, 0.045], [3320, 0.02]]) tone(hz, i * 0.13, i < 6 ? 0.14 : 0.9, v, 'triangle')
}
/** An answer: two notes up when it is right, two flat ones down when it is not. */
export function answer(right: boolean) {
  if (!on || !ctx) return
  if (right) { tone(880, 0, 0.12, 0.14, 'triangle'); tone(1319, 0.11, 0.3, 0.14, 'triangle') }
  else { tone(233, 0, 0.16, 0.09, 'square'); tone(175, 0.17, 0.34, 0.09, 'square') }
}
/** A can falling through a drinks machine into the tray, and its ring pull. */
export function vended() {
  if (!on || !ctx) return
  tone(96, 0, 0.14, 0.3); tone(430, 0.34, 0.07, 0.12, 'square'); tone(980, 0.36, 0.2, 0.06, 'triangle'); tone(148, 0.34, 0.16, 0.22)
}
export function opened() {
  if (!on || !ctx) return
  const t = ctx.currentTime, n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  f.type = 'highpass'; f.frequency.value = 3800
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
  n.connect(f).connect(g).connect(room); n.start(t); n.stop(t + 0.5)
}

/** A short burst of hiss through a filter: knocks, clicks and sizzles are made of it. */
function hiss(type: BiquadFilterType, hz: number, at: number, dur: number, vol: number, q = 1, to = room) {
  const t = ctx!.currentTime + at, n = noise(), f = ctx!.createBiquadFilter(), g = ctx!.createGain()
  f.type = type; f.frequency.value = hz; f.Q.value = q
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  n.connect(f).connect(g).connect(to)
  n.start(t); n.stop(t + dur + 0.02)
}
/** Mahjong tiles knocked together, `n` of them one after another. */
export function clack(vol = 1, n = 1) {
  if (!on || !ctx || vol < 0.02) return
  for (let i = 0; i < n; i++) { const at = i * 0.055 + Math.random() * 0.03; hiss('bandpass', 2600 + Math.random() * 1400, at, 0.05, 0.3 * vol, 3); tone(1900 + Math.random() * 500, at, 0.03, 0.04 * vol, 'triangle') }
}
/** The wok tossed: the ladle on iron, then a rush of sizzle. */
export function wokToss(vol: number) {
  if (!on || !ctx || vol < 0.02) return
  tone(742, 0, 0.14, 0.06 * vol, 'triangle'); tone(1185, 0, 0.1, 0.035 * vol, 'triangle')
  hiss('highpass', 3400, 0.03, 0.7, 0.16 * vol, 0.7)
}
/** A small temple bowl struck once, close by. */
export function softBell() {
  if (!on) return
  for (const [f, v, d] of [[523, 0.09, 3.2], [1409, 0.03, 1.8], [2644, 0.012, 0.9]]) tone(f, 0, d, v)
}
/** The hand bell on an ice cream van. */
export function vanBell() {
  if (!on) return
  for (let i = 0; i < 5; i++) { tone(2093, i * 0.14, 0.3, 0.07, 'sine', here); tone(3322, i * 0.14, 0.18, 0.025, 'sine', here) }
}
/** A tower clock: the four notes of the quarter chime. */
export function towerChime() {
  if (!on) return
  ;[659, 523, 587, 392].forEach((f, i) => { tone(f, i * 0.85, 2.4, 0.11, 'sine', here); tone(f * 2.4, i * 0.85, 0.9, 0.022, 'sine', here) })
}
/** The brass bell at the front of a ferry: two strokes. */
export function shipBell() {
  if (!on) return
  for (const at of [0, 0.42]) for (const [f, v, d] of [[1046, 0.13, 1.8], [2217, 0.06, 1.1], [3136, 0.025, 0.6]]) tone(f, at, d, v, 'sine', here)
}
/** A wooden bench back going over, and coming down. */
export function benchClack() {
  if (!on || !ctx) return
  for (const [at, v] of [[0, 0.12], [0.34, 0.4], [0.42, 0.16]]) { hiss('lowpass', 900, at, 0.08, v); tone(170, at, 0.07, v * 0.5, 'triangle') }
}
/** The button at a crossing. */
export function pushTick() {
  if (!on || !ctx) return
  hiss('bandpass', 1800, 0, 0.04, 0.3, 4); tone(980, 0.05, 0.09, 0.08, 'square')
}
/** Coat hangers on a rail. */
export function hangers(vol = 1) {
  if (!on || !ctx) return
  for (let i = 0; i < 6; i++) tone(2400 + Math.random() * 1600, i * 0.07 + Math.random() * 0.05, 0.12, 0.018 * vol, 'triangle')
}
/** A switch on the wall. */
export function switchClick() {
  if (!on || !ctx) return
  hiss('highpass', 2500, 0, 0.03, 0.25)
}
/** Coins: what the gold cat is there to bring in. */
export function coins() {
  if (!on) return
  ;[2637, 3520, 2960, 3951].forEach((f, i) => tone(f, i * 0.07, 0.22, 0.04, 'triangle'))
}
/** Leaves crunched up. */
export function munch(vol = 1) {
  if (!on || !ctx || vol < 0.02) return
  for (let i = 0; i < 5; i++) hiss('bandpass', 1500 + Math.random() * 900, i * 0.13, 0.08, 0.22 * vol, 1.5)
}
/** A plate set down. */
export function plate() {
  if (!on) return
  tone(1568, 0, 0.09, 0.05, 'triangle'); tone(2489, 0.012, 0.07, 0.03)
}
