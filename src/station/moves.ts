import * as THREE from 'three'
import { fetched } from './people'
import { GAIT, reachOf, type Feet, type Gait } from './feet'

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
/** as far as talking takes it: any further and the mouth gapes */
const OPEN: [string, number, number, number][] = [['Jaw', 0, -4, -0.8], ['UpperLip', 0, 0.4, 0], ['Upperlip', 0, 0.4, 0]]
/** Eyelids that blink, eyes that wander, a smile, and a mouth that moves while they speak. */
class Face {
  smile = Math.random() * 0.35
  /** seconds of laughing or waving left */
  joy = 0
  /** seconds of talking left */
  words = 0
  /** seconds of chewing left */
  chew = 0
  private parts: { o: THREE.Object3D; at: THREE.Vector3; smile: THREE.Vector3; shut: THREE.Vector3; open: THREE.Vector3 }[] = []
  private eyes: { o: THREE.Object3D; q: THREE.Quaternion; up: THREE.Vector3; side: THREE.Vector3 }[] = []
  /** where the eyes are turned within the head: to their left, and down */
  yaw = 0
  down = 0
  private y = 0
  private d = 0
  /** how far they look down while nothing holds them. Eyes held level stare into the camera */
  low = 0
  /** for a picture of somebody: no blinking */
  still = false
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
      if (/^Bip01_[LR]Eye$/.test(o.name)) this.eyes.push({ o, q: new THREE.Quaternion(...plain.q), up: new THREE.Vector3(0, 1, 0).transformDirection(boneInverses[bones.indexOf(o.parent as THREE.Bone)]), side: new THREE.Vector3(1, 0, 0).transformDirection(boneInverses[bones.indexOf(o.parent as THREE.Bone)]) })
    }
  }

  private static q = new THREE.Quaternion()
  step(dt: number) {
    this.t += dt
    this.joy -= dt
    this.s += ((this.joy > 0 ? 1.1 : this.smile) - this.s) * (1 - Math.exp(-dt * 5))
    if (!this.still && (this.blink -= dt) < -0.17) this.blink = Math.random() < 0.15 ? 0.12 : 1.8 + Math.random() * 4.2 // now and then twice
    if ((this.dart -= dt) < 0) { this.dart = 0.7 + Math.random() * 2.6; this.look = this.still ? 0 : (Math.random() - 0.5) * 0.26 }
    // eyes are quick; the lids come down with them
    const k = 1 - Math.exp(-dt * 22)
    this.y += (this.yaw + this.look * (this.yaw ? 0.3 : 1) - this.y) * k; this.d += (this.down - this.d) * k
    const shut = Math.max(this.blink < 0 ? Math.sin((-this.blink / 0.17) * Math.PI) : 0, THREE.MathUtils.clamp(this.d * 1.3, 0, 0.4))
    let open = 0
    if (this.words > 0) { this.words -= dt; open = Math.max(0, Math.sin(this.t * 17) * 0.5 + Math.sin(this.t * 11.3) * 0.45 + 0.25) * Math.min(1, this.words * 4) }
    if (this.chew > 0) { this.chew -= dt; open = Math.max(open, (0.2 + 0.2 * Math.sin(this.t * 9.5)) * Math.min(1, this.chew * 3)) }
    for (const p of this.parts) p.o.position.copy(p.at).addScaledVector(p.smile, this.s).addScaledVector(p.shut, shut).addScaledVector(p.open, open)
    for (const e of this.eyes) e.o.quaternion.copy(e.q).premultiply(Face.q.setFromAxisAngle(e.side, this.d)).premultiply(Face.q.setFromAxisAngle(e.up, this.y))
  }
}

/** Somebody at ease: the weight on one leg and now and then on the other, that hip out and the shoulders level against
 * it, elbows a little bent, breathing. It is laid over whatever the recording does, and the feet stay exactly where the
 * recording has them, so nothing slides. */
export class Stance {
  private body: THREE.Object3D
  private bones: Record<string, THREE.Object3D> = {}
  private was: [THREE.Object3D, THREE.Quaternion, THREE.Vector3][] = []
  private on = false
  private much = 0
  /** which leg: 1 is the left, -1 the right */
  private leg = 1
  private lean = 1
  private left = 7
  private t = 0

  constructor(body: THREE.Object3D) {
    this.body = body
    for (const n of ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', ...['L', 'R'].flatMap((s) => ['Thigh', 'Calf', 'Foot', 'UpperArm', 'Forearm'].map((q) => `${s}_${q}`))]) {
      const o = body.getObjectByName(`Bip01_${n}`)
      if (o) { this.bones[n] = o; this.was.push([o, new THREE.Quaternion(), new THREE.Vector3()]) }
    }
  }
  /** As the recording left them, for the recording to go on from. */
  off() { if (this.on) for (const [o, q, p] of this.was) { o.quaternion.copy(q); o.position.copy(p) } this.on = false }

  private static v = Array.from({ length: 9 }, () => new THREE.Vector3())
  private static q = Array.from({ length: 6 }, () => new THREE.Quaternion())
  private turn(o: THREE.Object3D, axis: THREE.Vector3, by: number) {
    const [q, p, i] = Stance.q
    o.parent!.getWorldQuaternion(p); i.copy(p).invert()
    o.quaternion.premultiply(q.setFromAxisAngle(axis, by).premultiply(i).multiply(p))
    o.updateMatrixWorld(true)
  }
  private aim(o: THREE.Object3D, from: THREE.Vector3, now: THREE.Vector3, to: THREE.Vector3) {
    const [q, p, i] = Stance.q, a = Stance.v[7], b = Stance.v[8]
    q.setFromUnitVectors(a.copy(now).sub(from).normalize(), b.copy(to).sub(from).normalize())
    o.parent!.getWorldQuaternion(p); i.copy(p).invert()
    o.quaternion.premultiply(q.premultiply(i).multiply(p))
    o.updateMatrixWorld(true)
  }

  step(dt: number, want: number, most: number) {
    this.much += THREE.MathUtils.clamp(want - this.much, -dt * 3, dt * 0.9)
    this.t += dt
    if ((this.left -= dt) < 0) { this.leg = -this.leg; this.left = 9 + Math.random() * 9 }
    this.lean += THREE.MathUtils.clamp(this.leg - this.lean, -dt * 1.1, dt * 1.1) // the weight goes over in two seconds
    const e = Math.min(this.much, 1), k = e * e * (3 - 2 * e) * most, b = this.bones
    if (k < 0.002 || !b.Pelvis || !b.L_Foot || !b.R_Foot) return
    for (const [o, q, p] of this.was) { q.copy(o.quaternion); p.copy(o.position) }
    this.on = true
    this.body.updateWorldMatrix(true, true)
    const m = this.body.parent!.matrixWorld, [side, ahead, down, hip, knee, foot, out] = Stance.v, [, , , heelL, heelR, spare] = Stance.q
    side.setFromMatrixColumn(m, 0).normalize(); ahead.setFromMatrixColumn(m, 2).normalize()
    // where the feet are, and which way the knees point
    const feet = [b.L_Foot, b.R_Foot].map((o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld))
    const bends = [[b.L_Thigh, b.L_Calf], [b.R_Thigh, b.R_Calf]].map(([o, c], i) => {
      hip.setFromMatrixPosition(o.matrixWorld); down.copy(feet[i]).sub(hip).normalize()
      const v = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld).sub(hip); return v.addScaledVector(down, -v.dot(down)).addScaledVector(ahead, 0.02)
    })
    b.L_Foot.getWorldQuaternion(heelL); b.R_Foot.getWorldQuaternion(heelR)
    const s = this.lean * (1.5 - 0.5 * this.lean * this.lean) * k, breath = Math.sin(this.t * 1.55) * k, sway = Math.sin(this.t * 0.53) * k
    // the hips: over the leg that carries, a little lower, and lower still on the other side
    hip.setFromMatrixPosition(b.Pelvis.matrixWorld).addScaledVector(side, s * 0.036 + sway * 0.004).addScaledVector(ahead, 0.008 * k); hip.y -= 0.009 * k
    b.Pelvis.position.copy(b.Pelvis.parent!.worldToLocal(hip)); b.Pelvis.updateMatrixWorld(true)
    this.turn(b.Pelvis, ahead, s * 0.058)
    this.turn(b.Spine1, ahead, -s * 0.062); this.turn(b.Spine2, ahead, -s * 0.034); this.turn(b.Neck, ahead, s * 0.034)
    this.turn(b.Spine2, side, breath * -0.011)
    // elbows bent, not both the same, and the arms a little back so that the hands stay by the hips
    for (const [n, i, bend] of [['L', 1, 0.44], ['R', -1, 0.33]] as const) {
      this.turn(b[`${n}_UpperArm`], side, (0.10 + bend * 0.24) * k + breath * 0.006)
      this.turn(b[`${n}_UpperArm`], ahead, i * (-0.05 * k + breath * 0.006) + s * 0.012)
      this.turn(b[`${n}_Forearm`], side, -(bend + 0.03 * sway * i) * k)
    }
    // and the legs reach from there to where the feet were
    for (const [n, i] of [['L', 0], ['R', 1]] as const) {
      const thigh = b[`${n}_Thigh`], calf = b[`${n}_Calf`], sole = b[`${n}_Foot`], to = feet[i]
      hip.setFromMatrixPosition(thigh.matrixWorld); knee.setFromMatrixPosition(calf.matrixWorld); foot.setFromMatrixPosition(sole.matrixWorld)
      const l1 = hip.distanceTo(knee), l2 = knee.distanceTo(foot), d = Math.min(l1 + l2 - 0.001, hip.distanceTo(to))
      down.copy(to).sub(hip).normalize()
      out.copy(bends[i]); out.addScaledVector(down, -out.dot(down)); if (out.lengthSq() < 1e-6) out.copy(ahead)
      out.normalize()
      const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along))
      out.multiplyScalar(off).add(hip).addScaledVector(down, along)
      this.aim(thigh, hip, knee, out)
      knee.setFromMatrixPosition(calf.matrixWorld); foot.setFromMatrixPosition(sole.matrixWorld)
      this.aim(calf, knee, foot, to)
      sole.parent!.getWorldQuaternion(spare).invert()
      sole.quaternion.copy(spare.multiply(i ? heelR : heelL)); sole.updateMatrixWorld(true)
    }
  }
}

/** How far down the head is `t` seconds into a nod: down quickly, up again slowly. */
export const nodding = (t: number) => (t <= 0 || t >= 0.72 ? 0 : t < 0.24 ? 0.5 - 0.5 * Math.cos((t / 0.24) * Math.PI) : 0.5 + 0.5 * Math.cos(((t - 0.24) / 0.48) * Math.PI))

/** the recordings with nothing in the hands, and how far the arms come in, in radians */
const LOOSE = /^f?(slow|walk|run|idle|listen|look)$/, TUCK = 0.115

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
  get rig() { return this.body }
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
  /** the chest turned to their left, and bent forward, on top of whatever else they do */
  twist = 0
  bow = 0
  private spine: [THREE.Object3D, THREE.Quaternion][] = []
  private bent = false
  /** hands that hold something: they let go before the recording goes on */
  grips: { off(): void }[] = []
  private nod = 0
  /** a nod to somebody: seconds since it began, less than nothing before */
  bob = 9
  private pitch = 0
  /** where the head is, in the world */
  headAt(v: THREE.Vector3) { return this.head ? v.setFromMatrixPosition(this.head.matrixWorld) : v.copy(this.pos).setY(this.pos.y + 1.6) }
  /** what they are looking at, in the world, or nothing */
  gaze: THREE.Vector3 | null = null
  /** which way the face points */
  get facing() { return this.heading + this.look }
  /** how fast the head comes round */
  quick = 4
  onStep: (() => void) | null = null
  /** feet that stay where they were put, for whoever is near enough to look at */
  feet: Feet | null = null
  /** how much of this is walking, and how far through a pair of steps: what the feet go by */
  readonly gait = { go: 0, phase: 0, gaits: [] as Gait[], much: [] as number[], reach: 1 }
  /** how far they still have to turn */
  private yet = 0

  /** `close`: these bodies were recorded with their arms held off, as if they had been swimming. The recordings of walking and standing
   * are turned in a little at the shoulder for them, once and for all. */
  constructor(body: THREE.Object3D, woman = false, close = false) {
    this.body = body
    if (close) {
      let sk: THREE.Skeleton | undefined; body.traverse((o) => { if (o instanceof THREE.SkinnedMesh) sk ??= o.skeleton })
      if (sk) for (const [side, way] of [['L', -1], ['R', 1]] as const) {
        const up = sk.bones.find((b) => b.name === `Bip01_${side}_Clavicle`), arm = `Bip01_${side}_UpperArm.quaternion`
        if (up) this.tuck.set(arm, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1).transformDirection(sk.boneInverses[sk.bones.indexOf(up)]), way * TUCK))
      }
    }
    this.face = new Face(body)
    this.mixer = new THREE.AnimationMixer(body)
    this.neck = body.getObjectByName('Bip01_Neck')
    this.head = body.getObjectByName('Bip01_Head')
    // on these skeletons the collarbones hang from the neck
    this.shoulders = this.neck?.children.filter((o) => o.name.includes('Clavicle')) ?? []
    this.plain = [this.neck, this.head, ...this.shoulders].filter((o) => !!o).map((o) => [o, new THREE.Quaternion(), new THREE.Vector3()])
    this.spine = ['Spine1', 'Spine2'].map((n) => body.getObjectByName(`Bip01_${n}`)).filter((o) => !!o).map((o) => [o, new THREE.Quaternion()])
    this.legs = (woman ? ['fslow', 'fwalk'] : ['slow', 'walk', 'run']).map((n) => {
      const a = this.get(n)
      a.play().setEffectiveWeight(0)
      a.timeScale = 0
      return { a, n, pace: PACE[n] }
    })
    this.gait.gaits = this.legs.map((l) => GAIT[l.n])
    this.rest(woman ? 'fidle' : 'idle')
    this.mixer.update(0)
  }

  private tuck = new Map<string, THREE.Quaternion>()
  /** `part` takes only the arms and head of a movement, or everything but them. */
  get(name: string, part?: 'arms' | 'rest') {
    const key = `${name}${part ?? ''}`
    let c = clips!.get(`${key}:${this.body.name}`)
    if (!c) {
      const src = clips!.get(name)!
      const tracks = src.tracks.filter((t) => !part || ARMS.test(t.name) === (part === 'arms')).map((t) => {
        const in_ = LOOSE.test(name) ? this.tuck.get(t.name) : undefined
        if (in_) { const c = t.clone(), v = c.values, q = new THREE.Quaternion(); for (let i = 0; i < v.length; i += 4) q.fromArray(v, i).premultiply(in_).toArray(v, i); return c }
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

  /** what they stood as, and what they sit as, while on a seat */
  private chair: { up: THREE.AnimationAction; down: THREE.AnimationAction } | null = null
  /** Between standing, 0, and sitting, 1. */
  sit(k: number, name = 'sit2') {
    if (!this.chair) {
      if (k <= 0) return
      this.chair = { up: this.base, down: this.get(name).reset().play() }
    }
    const { up, down } = this.chair
    if (this.once) { this.once.fadeOut(0.3); this.once = null }
    up.play().stopFading().setEffectiveWeight(1 - k); down.stopFading().setEffectiveWeight(k)
    this.base = k > 0.5 ? down : up
    if (k <= 0) { down.stop(); this.chair = null }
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
    const v = Math.abs(this.speed) / this.size, back = this.speed < 0 ? -1 : 1, legs = this.legs // a step back is a step forward, played backwards
    const feet = this.feet, go = feet ? THREE.MathUtils.clamp(THREE.MathUtils.smoothstep(v, 0.03, 0.3), this.calm - dt / 0.12, this.calm + dt / 0.12) : THREE.MathUtils.smoothstep(v, 0.03, 0.55)
    // from standing: the first foot is already on its way
    if (feet && !this.calm && go > 0) this.phase = feet.first(this.yet) ? 0.165 : 0.665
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
    const reach = feet ? reachOf(v, feet.steep) : 1; stride *= reach
    const was = this.phase
    this.phase = (((this.phase + (back * v * dt) / stride) % 1) + 1) % 1
    if (go > 0.5 && this.onStep && Math.floor(was * 2) !== Math.floor(this.phase * 2)) this.onStep()
    this.gait.go = go; this.gait.phase = this.phase; this.gait.much = w; this.gait.reach = reach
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
    for (const g of this.grips) g.off()
    if (this.turned) for (const [o, q, at] of this.plain) { o.quaternion.copy(q); o.position.copy(at) }
    this.turned = false
    if (this.bent) for (const [o, q] of this.spine) o.quaternion.copy(q)
    this.bent = false
    if (this.stance) this.stance.off()
    this.mixer.update(dt)
    if (this.stance) this.stance.step(dt, v < 0.02 && !this.once && !this.chair ? 1 : 0, 1 - go)
    if (Math.abs(this.twist) + Math.abs(this.bow) > 0.002) this.chest()
    this.turnHead(dt)
    this.face.step(dt)
  }

  private chest() {
    this.bent = true
    const { q, p, up, side } = Mover; side.set(Math.cos(this.heading), 0, -Math.sin(this.heading))
    for (const [o, was] of this.spine) {
      was.copy(o.quaternion); o.parent!.updateWorldMatrix(true, false); o.parent!.getWorldQuaternion(p); const inv = p.clone().invert()
      o.quaternion.premultiply(q.setFromAxisAngle(up, this.twist / this.spine.length).premultiply(inv).multiply(p))
      o.quaternion.premultiply(q.setFromAxisAngle(side, this.bow / this.spine.length).premultiply(inv).multiply(p))
      o.updateMatrixWorld(true)
    }
  }

  /** stands at ease, not to attention */
  stance: Stance | null = null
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
      else { want = THREE.MathUtils.clamp(want, -1.05, 1.05); this.pitch = Math.atan2(dy, Math.hypot(dx, dz)); lift = THREE.MathUtils.clamp(this.pitch, -0.35, 0.35) }
    }
    // the eyes get there first and the head follows; what the head does not do is left to them
    this.face.yaw = this.gaze ? THREE.MathUtils.clamp(want - this.look, -0.4, 0.4) : 0
    this.face.down = this.gaze ? THREE.MathUtils.clamp(this.nod - (this.gaze && want ? this.pitch : lift), -0.2, 0.4) : this.face.low
    const k = 1 - Math.exp(-dt * this.quick)
    this.look += (want - this.look) * k
    this.nod += (lift - this.nod) * k; this.bob += dt
    const yaw = this.look - this.twist, tip = this.nod + this.bow * 0.7 - 0.26 * nodding(this.bob) // the head stays where it was while the chest turns under it
    if (Math.abs(yaw) < 0.004 && Math.abs(tip) < 0.004) return
    for (const [o, q, at] of this.plain) { q.copy(o.quaternion); at.copy(o.position) }
    this.turned = true
    const { q, p, up, side } = Mover
    for (const [b, share] of [[this.neck, 0.4], [this.head, 0.6]] as const) {
      if (!b) continue
      b.parent!.updateWorldMatrix(true, false)
      b.parent!.getWorldQuaternion(p)
      side.set(-Math.cos(this.heading + this.look), 0, Math.sin(this.heading + this.look))
      const inv = p.clone().invert()
      q.setFromAxisAngle(up, yaw * share).premultiply(inv).multiply(p)
      b.quaternion.premultiply(q)
      q.setFromAxisAngle(side, tip * share).premultiply(inv).multiply(p)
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
    const off = turnTo(this.heading, aim), far = Math.abs(off); this.yet = off
    const top = (this.speed > 1.9 ? 4.6 : 6.4) * brisk
    const ask = THREE.MathUtils.clamp(off * 9 * brisk, -top, top)
    this.spin += (ask - this.spin) * (1 - Math.exp(-dt * 13 * brisk))
    if (far < 0.004 && Math.abs(this.spin) < 0.02) this.spin = 0
    this.heading += this.spin * dt
    want *= 1 - 0.8 * THREE.MathUtils.smoothstep(far, 0.5, 2.3)
    // off at once and into the full pace gently, and the last bit of a stop gently too; to come about at a run he brakes hard
    const lack = Math.abs(want - this.speed), gain = (far > 2.1 && this.speed > 1.9 ? 11 : want > this.speed ? THREE.MathUtils.clamp(lack * 9, 0.8, 5.5) : THREE.MathUtils.clamp(lack * 9, 1.5, 8)) * brisk * dt
    this.speed += THREE.MathUtils.clamp(want - this.speed, -gain, gain)
    if (Math.abs(this.speed) < 0.01 && want === 0) this.speed = 0
  }
}
