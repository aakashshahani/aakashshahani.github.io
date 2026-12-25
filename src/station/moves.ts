import * as THREE from 'three'
import { fetched } from './people'

/**
 * Everyone's movements, from one set of recordings. A walk is played at the pace it was recorded at:
 * the page moves a person by exactly as much as their feet push back, so a planted foot stays put.
 */

/** Metres a second at which each travelling loop was recorded. */
const PACE: Record<string, number> = { slow: 1.012, walk: 1.348, run: 2.539, fslow: 0.88, fwalk: 1.322 }
const ARMS = /(Clavicle|UpperArm|Forearm|Hand|Finger|Neck|Head)/

let clips: Map<string, THREE.AnimationClip> | null = null
/** how far into each travelling loop the left foot is furthest forward, so loops can be blended in step */
const lead: Record<string, number> = {}

export async function loadMoves() {
  if (clips) return
  const gltf = await fetched('/station/people/moves.glb')
  const all = new Map<string, THREE.AnimationClip>()
  for (const c of gltf.animations) {
    // every body has its own bone lengths, so only turning is shared, and the height of the hips
    c.tracks = c.tracks.filter((t) => t.name.endsWith('.quaternion') || t.name === 'body.position')
    const from = Math.min(...c.tracks.map((t) => t.times[0]))
    for (const t of c.tracks) t.shift(-from)
    c.resetDuration()
    all.set(c.name, c)
  }
  const mixer = new THREE.AnimationMixer(gltf.scene)
  const foot = (n: string) => gltf.scene.getObjectByName(n)!
  const l = foot('Bip01_L_Foot'), r = foot('Bip01_R_Foot'), a = new THREE.Vector3(), b = new THREE.Vector3()
  for (const n of Object.keys(PACE)) {
    const c = all.get(n)!, act = mixer.clipAction(c).play()
    let best = -9
    for (let i = 0; i < 32; i++) {
      act.time = (i / 32) * c.duration
      mixer.update(0)
      gltf.scene.updateMatrixWorld(true)
      const d = l.getWorldPosition(a).z - r.getWorldPosition(b).z
      if (d > best) { best = d; lead[n] = i / 32 }
    }
    act.stop()
  }
  clips = all
}

const turnTo = (a: number, b: number) => ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI
export { turnTo }

/** What a face can do, as how far each point of it moves, in millimetres: out from the middle, up, forward. */
const SMILE: [string, number, number, number][] = [['MouthCorner', 4.5, 7, -3.5], ['Cheek', 2, 4.5, 2], ['EyeBlinkBottom', 0, 0.9, 0]]
const SHUT: [string, number, number, number][] = [['EyeBlinkTop', 0, -9.5, 1], ['EyeBlinkBottom', 0, 1.6, 0]]
const OPEN: [string, number, number, number][] = [['Jaw', 0, -11, -2], ['UpperLip', 0, 1, 0], ['Upperlip', 0, 1, 0]]
/** Eyelids that blink, eyes that wander, a smile, and a mouth that moves while they speak. */
class Face {
  smile = Math.random() * 0.35
  /** seconds of laughing or waving left */
  joy = 0
  /** seconds of talking left */
  words = 0
  private parts: { o: THREE.Object3D; at: THREE.Vector3; smile: THREE.Vector3; shut: THREE.Vector3; open: THREE.Vector3 }[] = []
  private eyes: { o: THREE.Object3D; q: THREE.Quaternion; up: THREE.Vector3 }[] = []
  private s = 0
  private blink = Math.random() * 4
  private dart = Math.random() * 3
  private look = 0
  private t = Math.random() * 9

  constructor(body: THREE.Object3D) {
    let sk: THREE.Skeleton | undefined
    body.traverse((o) => { if (o instanceof THREE.SkinnedMesh) sk ??= o.skeleton })
    if (!sk) return
    const { bones, boneInverses } = sk
    // a movement as the head would name it, in the terms of the bone the part hangs from
    const local = (o: THREE.Object3D, list: [string, number, number, number][]) => {
      const name = o.name.slice(6), row = list.find(([n]) => name.slice(1) === n), v = new THREE.Vector3()
      if (!row) return v
      const inv = boneInverses[bones.indexOf(o.parent as THREE.Bone)]
      const side = name[0] === 'L' ? 1 : name[0] === 'R' ? -1 : 0
      return v.set(row[1] * side, row[2], row[3]).multiplyScalar(0.001).applyMatrix4(inv).sub(new THREE.Vector3().applyMatrix4(inv))
    }
    for (const o of bones) {
      if (!bones.includes(o.parent as THREE.Bone)) continue
      // a copy may be made of somebody in the middle of a blink: it starts from the face as it was modelled
      const plain = (o.userData.plain ??= { at: o.position.toArray(), q: o.quaternion.toArray() }) as { at: THREE.Vector3Tuple; q: THREE.QuaternionTuple }
      const p = { o, at: new THREE.Vector3(...plain.at), smile: local(o, SMILE), shut: local(o, SHUT), open: local(o, OPEN) }
      if (p.smile.lengthSq() + p.shut.lengthSq() + p.open.lengthSq() > 0) this.parts.push(p)
      if (/^Bip01_[LR]Eye$/.test(o.name)) this.eyes.push({ o, q: new THREE.Quaternion(...plain.q), up: new THREE.Vector3(0, 1, 0).transformDirection(boneInverses[bones.indexOf(o.parent as THREE.Bone)]) })
    }
  }

  private static q = new THREE.Quaternion()
  step(dt: number) {
    this.t += dt
    this.joy -= dt
    this.s += ((this.joy > 0 ? 1.1 : this.smile) - this.s) * (1 - Math.exp(-dt * 5))
    if ((this.blink -= dt) < -0.17) this.blink = Math.random() < 0.15 ? 0.12 : 1.8 + Math.random() * 4.2 // now and then twice
    if ((this.dart -= dt) < 0) { this.dart = 0.7 + Math.random() * 2.6; this.look = (Math.random() - 0.5) * 0.26 }
    const shut = this.blink < 0 ? Math.sin((-this.blink / 0.17) * Math.PI) : 0
    let open = 0
    if (this.words > 0) { this.words -= dt; open = Math.max(0, Math.sin(this.t * 17) * 0.5 + Math.sin(this.t * 11.3) * 0.45 + 0.25) * Math.min(1, this.words * 4) }
    for (const p of this.parts) p.o.position.copy(p.at).addScaledVector(p.smile, this.s).addScaledVector(p.shut, shut).addScaledVector(p.open, open)
    for (const e of this.eyes) e.o.quaternion.copy(e.q).premultiply(Face.q.setFromAxisAngle(e.up, this.look))
  }
}

/** One moving person: legs that match their speed, a resting pose, gestures, and a head that can look at things. */
export class Mover {
  mixer: THREE.AnimationMixer
  pos = new THREE.Vector3()
  heading = 0
  speed = 0
  /** against the body the walks were recorded on: longer legs take longer steps */
  size = 1
  /** how fast they are turning, radians a second */
  spin = 0
  private body: THREE.Object3D
  face: Face
  private legs: { a: THREE.AnimationAction; n: string; pace: number }[]
  private base!: THREE.AnimationAction
  private once: THREE.AnimationAction | null = null
  private onceLeft = 0
  private calm = 1
  private phase = Math.random()
  /** how far through a pair of steps they are */
  get stride() { return this.phase }
  private neck: THREE.Object3D | undefined
  private head: THREE.Object3D | undefined
  private shoulders: THREE.Object3D[] = []
  /** the bones as the recording left them, before the head was turned */
  private plain: [THREE.Object3D, THREE.Quaternion, THREE.Vector3][] = []
  private turned = false
  private look = 0
  private nod = 0
  /** what they are looking at, in the world, or nothing */
  gaze: THREE.Vector3 | null = null
  /** which way the face points */
  get facing() { return this.heading + this.look }
  /** how fast the head comes round */
  quick = 4
  onStep: (() => void) | null = null

  constructor(body: THREE.Object3D, woman = false) {
    this.body = body
    this.face = new Face(body)
    this.mixer = new THREE.AnimationMixer(body)
    this.neck = body.getObjectByName('Bip01_Neck')
    this.head = body.getObjectByName('Bip01_Head')
    // on these skeletons the collarbones hang from the neck
    this.shoulders = this.neck?.children.filter((o) => o.name.includes('Clavicle')) ?? []
    this.plain = [this.neck, this.head, ...this.shoulders].filter((o) => !!o).map((o) => [o, new THREE.Quaternion(), new THREE.Vector3()])
    this.legs = (woman ? ['fslow', 'fwalk'] : ['slow', 'walk', 'run']).map((n) => {
      const a = this.get(n)
      a.play().setEffectiveWeight(0)
      a.timeScale = 0
      return { a, n, pace: PACE[n] }
    })
    this.rest(woman ? 'fidle' : 'idle')
    this.mixer.update(0)
  }

  /** `part` takes only the arms and head of a movement, or everything but them. */
  get(name: string, part?: 'arms' | 'rest') {
    const key = `${name}${part ?? ''}`
    let c = clips!.get(`${key}:${this.body.name}`)
    if (!c) {
      const src = clips!.get(name)!
      const tracks = src.tracks.filter((t) => !part || ARMS.test(t.name) === (part === 'arms')).map((t) => {
        if (!t.name.startsWith('body.')) return t
        const q = t.clone()
        q.name = t.name.replace('body', this.body.name)
        return q
      })
      c = new THREE.AnimationClip(key, src.duration, tracks)
      clips!.set(`${key}:${this.body.name}`, c)
    }
    return this.mixer.clipAction(c)
  }

  /** What they do when they are not walking. */
  rest(name: string, arms?: string) {
    const was = this.base
    const a = arms ? this.get(name, 'rest') : this.get(name)
    if (was === a) return
    a.reset().play()
    a.time = Math.random() * a.getClip().duration
    this.base = a
    if (was) { this.onceLeft = 0; was.crossFadeTo(a, 0.4, false) }
    if (arms) { const b = this.get(arms, 'arms').reset().play(); b.time = Math.random() * b.getClip().duration }
  }

  /** Do something once, then go back to resting. */
  /** `now`: whatever else they were doing makes way. */
  gesture(name: string, now = false) {
    if (now && this.once) { this.once.fadeOut(0.3); this.base.play(); this.once = null }
    if (this.once || this.speed > 0.2 || !clips!.has(name)) return
    const a = this.get(name).reset().setLoop(THREE.LoopOnce, 1)
    a.clampWhenFinished = true
    a.play().fadeIn(0.45)
    this.base.fadeOut(0.45)
    this.once = a
    this.onceLeft = a.getClip().duration
    if (/laugh|excited|wave/.test(name)) this.face.joy = this.onceLeft
  }

  /** Legs and arms for this much time at the present speed. */
  animate(dt: number) {
    const v = this.speed / this.size, legs = this.legs
    const go = THREE.MathUtils.smoothstep(v, 0.03, 0.55)
    // between which two recordings does this speed fall?
    let stride = 0
    const w = legs.map(() => 0)
    // each recording is used on its own over a range of speeds, and only mixed on the way to the next,
    // because two gaits at once make feet slide
    const [a, b, c, d] = legs.length > 2 ? [0.95, 1.2, 1.9, 2.5] : [0.85, 1.1, 90, 99]
    const up = THREE.MathUtils.smoothstep(v, a, b), on = THREE.MathUtils.smoothstep(v, c, d)
    w[0] = 1 - up
    w[1] = up * (1 - on)
    if (legs.length > 2) w[2] = on
    legs.forEach((l, j) => { stride += w[j] * l.pace * l.a.getClip().duration })
    const was = this.phase
    this.phase = (this.phase + (v * dt) / stride) % 1
    if (go > 0.5 && this.onStep && Math.floor(was * 2) !== Math.floor(this.phase * 2)) this.onStep()
    legs.forEach((l, j) => {
      l.a.setEffectiveWeight(w[j] * go)
      l.a.time = ((this.phase + lead[l.n]) % 1) * l.a.getClip().duration
    })
    if (this.once) {
      this.onceLeft -= dt
      if (this.onceLeft < 0.5 || v > 0.2) { this.once.fadeOut(0.45); this.base.reset().play().fadeIn(0.45); this.once = null }
    }
    if (go !== this.calm && !this.once) { this.calm = go; if (go > 0) this.base.stopFading().setEffectiveWeight(1 - go); else this.base.setEffectiveWeight(1) }
    // the mixer leaves a bone alone while its recording holds still, so last frame's turn has to come
    // off first or the turns add up
    if (this.turned) for (const [o, q, at] of this.plain) { o.quaternion.copy(q); o.position.copy(at) }
    this.turned = false
    this.mixer.update(dt)
    this.turnHead(dt)
    this.face.step(dt)
  }

  private static q = new THREE.Quaternion()
  private static p = new THREE.Quaternion()
  private static up = new THREE.Vector3(0, 1, 0)
  private static side = new THREE.Vector3()
  /** Turn the neck and head towards whatever has caught their eye. */
  private turnHead(dt: number) {
    let want = 0, lift = 0
    if (this.gaze && this.head) {
      const e = this.head.matrixWorld.elements
      const dx = this.gaze.x - e[12], dy = this.gaze.y - e[13], dz = this.gaze.z - e[14]
      want = turnTo(this.heading, Math.atan2(dx, dz))
      if (Math.abs(want) > 1.9) want = 0
      else { want = THREE.MathUtils.clamp(want, -1.05, 1.05); lift = THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.35, 0.35) }
    }
    const k = 1 - Math.exp(-dt * this.quick)
    this.look += (want - this.look) * k
    this.nod += (lift - this.nod) * k
    if (Math.abs(this.look) < 0.004 && Math.abs(this.nod) < 0.004) return
    for (const [o, q, at] of this.plain) { q.copy(o.quaternion); at.copy(o.position) }
    this.turned = true
    const { q, p, up, side } = Mover
    for (const [b, share] of [[this.neck, 0.4], [this.head, 0.6]] as const) {
      if (!b) continue
      b.parent!.updateWorldMatrix(true, false)
      b.parent!.getWorldQuaternion(p)
      side.set(-Math.cos(this.heading + this.look), 0, Math.sin(this.heading + this.look))
      const inv = p.clone().invert()
      q.setFromAxisAngle(up, this.look * share).premultiply(inv).multiply(p)
      b.quaternion.premultiply(q)
      q.setFromAxisAngle(side, this.nod * share).premultiply(inv).multiply(p)
      b.quaternion.premultiply(q)
      if (b !== this.neck) continue
      // the neck turns, the shoulders stay where they were
      q.copy(b.quaternion).invert().multiply(this.plain[0][1])
      for (const o of this.shoulders) { o.quaternion.premultiply(q); o.position.applyQuaternion(q) }
    }
  }

  /**
   * Turn towards a direction and get up to a speed, the way a person does: ease into the turn, slow
   * down to come about, lean a little into a bend.
   */
  steer(dt: number, aim: number, want: number, brisk = 1) {
    const off = turnTo(this.heading, aim), far = Math.abs(off)
    const top = (this.speed > 1.9 ? 4.6 : 6.4) * brisk
    const ask = THREE.MathUtils.clamp(off * 9 * brisk, -top, top)
    this.spin += (ask - this.spin) * (1 - Math.exp(-dt * 13 * brisk))
    if (far < 0.004 && Math.abs(this.spin) < 0.02) this.spin = 0
    this.heading += this.spin * dt
    want *= 1 - 0.8 * THREE.MathUtils.smoothstep(far, 0.5, 2.3)
    const gain = (want > this.speed ? 4.2 : 6.5) * brisk * dt
    this.speed += THREE.MathUtils.clamp(want - this.speed, -gain, gain)
    if (this.speed < 0.01 && want === 0) this.speed = 0
  }
}
