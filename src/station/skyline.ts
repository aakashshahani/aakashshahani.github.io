import * as THREE from 'three'
import * as sound from './sound'

/** The five notes of a Chinese scale, from the D below middle C upwards. */
const STEPS = [0, 2, 4, 7, 9]
const pitch = (n: number) => 146.83 * 2 ** (Math.floor(n / 5) + STEPS[n % 5] / 12)
const COLOURS = ['#ff5a5a', '#ffb04a', '#ffe27a', '#5affa0', '#5ad0ff', '#8a8cff', '#ff7ad8']

/** A struck bar with a little air in it: the note, two overtones that die sooner, and the same again more softly, late, from across the water. */
function ring(n: number, side: number) {
  const g = sound.graph(); if (!g) return
  const { ctx, room } = g, f = pitch(n), pan = ctx.createStereoPanner(); pan.pan.value = THREE.MathUtils.clamp(side, -0.8, 0.8); pan.connect(room)
  for (const [late, loud] of [[0, 1], [0.34, 0.28], [0.68, 0.1]]) for (const [k, v, secs] of [[1, 0.13, 2.4], [2.01, 0.045, 1.1], [3.98, 0.022, 0.35]]) {
    const o = ctx.createOscillator(), a = ctx.createGain(), t = ctx.currentTime + late
    o.frequency.value = f * k; o.type = k === 1 ? 'triangle' : 'sine'
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(v * loud * (1 - n * 0.026), t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + secs)
    o.connect(a).connect(pan); o.start(t); o.stop(t + secs + 0.05); if (k === 1 && late > 0.5) o.onended = () => setTimeout(() => pan.disconnect(), 200)
  }
}

interface Key { name: string; x: number; lit: number; beam: THREE.Mesh; tint: THREE.Color; glow: (k: number) => void }
/** The skyline as an instrument: every building that has a name is a key, low notes on the left. */
export class Skyline {
  root = new THREE.Group()
  private keys: Key[] = []
  /** `beam` makes a searchlight of a colour, the same kind the roofs have already */
  private beam: (c: THREE.Color) => THREE.Mesh
  constructor(beam: (c: THREE.Color) => THREE.Mesh) { this.beam = beam }
  add(name: string, at: { x: number; y: number; z: number }, colour?: THREE.Color, glow: (k: number) => void = () => {}) {
    const tint = colour ?? new THREE.Color(COLOURS[this.keys.length % COLOURS.length]), beam = this.beam(new THREE.Color(0, 0, 0))
    beam.position.set(at.x, at.y, at.z); this.root.add(beam)
    this.keys.push({ name, x: at.x / Math.hypot(at.x, at.z), lit: 0, beam, tint, glow }); this.keys.sort((a, b) => a.x - b.x)
  }
  get size() { return this.keys.length }
  /** `which` is a name, or one of ten spread over the whole row */
  play(which: string | number) {
    const i = typeof which === 'number' ? Math.round((which * (this.keys.length - 1)) / 9) : this.keys.findIndex((k) => k.name === which), k = this.keys[i]; if (!k) return
    k.lit = 1; ring(i, k.x * 1.2)
  }
  step(dt: number, eye: THREE.Vector3, t: number) {
    this.keys.forEach((k, i) => {
      if (!k.lit && k.beam.userData.out) return
      k.lit = k.lit < 0.004 ? 0 : k.lit * Math.exp(-dt * 1.5); k.beam.userData.out = !k.lit
      const b = k.beam, on = Math.min(1, k.lit * 1.6)
      ;((b.material as THREE.ShaderMaterial).uniforms.c.value as THREE.Color).copy(k.tint).multiplyScalar(on * 26)
      b.scale.set(46 + 34 * on, 900, 1); b.rotation.set(0, Math.atan2(eye.x - b.position.x, eye.z - b.position.z), Math.sin(t * 0.7 + i) * 0.05); b.visible = k.lit > 0
      k.glow(k.lit)
    })
  }
}
