import * as THREE from 'three'
import type { Engine, Pose } from './engine'
import type { Room } from './materials'
import { Passers, type Crowd, type Walker } from './people'
import { Bag } from './night'
import { arm, Cableway, HALF, shell, SHINE, SOLID_F, WORLD } from './island'
import { along, BUDDHA, LEGS, look, MARKS, POSTS, RIDE, veil } from './cableway'
import { SEAT } from './dawn'
import { SOLID } from './placing'
import * as sound from './sound'

const EYE = new THREE.Vector3(-0.16, 1.62, -1.12)

/** The way up to the Buddha: a glass cabin, he and a few others in it, and the island going by outside. The visitor
 * looks round freely, down through the floor as well; left alone, the view turns to what there is to see. */
export class Cabin {
  root = new THREE.Group()
  world = new Cableway()
  on = false
  /** seconds since it left */
  t = 0
  /** seen from outside, beside the ropes */
  outside = false
  calm = false
  private box = { turn: { value: new THREE.Matrix3() }, at: { value: new THREE.Vector3() }, dew: { value: 0 }, own: { value: new THREE.Vector3(0, -1e6, 0) } }
  private people!: Passers
  private e: Engine
  private man: Walker | null = null
  private pose: Pose = { p: [0, 1.6, 0], t: [0, 1.6, 1], fov: 62 }
  private clock = 0
  private yaw = 0
  private pitch = 0
  /** how much of the view is the visitor's own: 1 while they steer, 0 when it runs by itself */
  private own = 0
  private idle = 9
  private low = false
  private kick = 0
  private zoom = 0
  private q = new THREE.Quaternion()
  private eye = new THREE.Vector3()
  private ended: ((there: boolean) => void) | null = null
  private near = 0
  /** turns the lamps of the place he is in: which way the sun stands, the hour, and how much of it gets through */
  shine: (s: THREE.Vector3, up: number, k: number) => void = () => {}
  constructor(e: Engine) { this.e = e; this.root.add(this.world.root); this.root.visible = false }

  async load(crowd: Crowd, room: Room | undefined, statue: THREE.BufferGeometry[]) {
    await this.world.load(); await this.world.build(statue)
    this.frame(); this.glass()
    this.people = new Passers(crowd, [
      { who: 8, stops: [[-0.82, -0.04, 'stand', 0, Math.PI / 2]], rest: 'sit2', does: ['think'] },
      { who: 9, stops: [[-0.82, 0.78, 'stand', 0, Math.PI / 2]], rest: 'sit', does: ['scratch', 'think'] },
    ])
    for (const p of this.people.all) { p.who.move.animate(1); p.who.body.position.y = 0 } // the sitting poses are made for a seat, not for soles on the ground
    this.root.add(this.people.root)
    if (room) this.e.wear(this.people.mats, room)
  }
  private solid(b: Bag, order: number) {
    const u = { ...this.world.box, cab: this.box.own, ...this.box }
    const m = b.mesh(new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, fragmentShader: SOLID_F,
      vertexShader: 'attribute vec3 color; attribute vec4 look; uniform mat3 turn; uniform vec3 at; varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; void main() { w = turn * position + at; n = turn * normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }' }))
    m.frustumCulled = false; m.renderOrder = order; m.layers.set(SOLID); this.root.add(m)
  }
  private frame() { const b = new Bag(); shell(b, 1); arm(b); this.solid(b, -10) }
  private glass() {
    const [X, H, Z] = HALF, B = new Bag(), c: [number, number, number] = [1, 1, 1], x = X - 0.01, z = Z - 0.01, f = 0.03
    B.quad([-x, f, z], [x, f, z], [x, f, -z], [-x, f, -z], [0, 1, 0], c, 1)
    B.quad([x, f, z], [-x, f, z], [-x, H, z], [x, H, z], [0, 0, -1], c, 0); B.quad([-x, f, -z], [x, f, -z], [x, H, -z], [-x, H, -z], [0, 0, 1], c, 0)
    B.quad([x, f, -z], [x, f, z], [x, H, z], [x, H, -z], [-1, 0, 0], c, 0); B.quad([-x, f, z], [-x, f, -z], [-x, H, -z], [-x, H, z], [1, 0, 0], c, 0)
    const m = B.mesh(new THREE.ShaderMaterial({ uniforms: { ...this.world.box, ...this.box }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 look; uniform mat3 turn; uniform vec3 at; varying vec3 o; varying vec3 l; varying vec3 w; varying float floor_; void main() { o = position; l = normal; floor_ = look.x; w = turn * position + at; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `varying vec3 o; varying vec3 l; varying vec3 w; varying float floor_; uniform mat3 turn; uniform float dew; ${WORLD} ${SHINE}
        // what the pane shows of the room behind it, and of the sky through the windows across
        vec3 room( vec3 p, vec3 r ) {
          vec3 b = vec3( ${X.toFixed(2)}, ${(H / 2).toFixed(2)}, ${Z.toFixed(2)} ), q = p - vec3( 0.0, b.y, 0.0 ), k = ( sign( r ) * b - q ) / ( r + sign( r ) * 1e-4 ); float m = min( k.x, min( k.y, k.z ) ); vec3 h = q + r * m; h.y += b.y;
          vec3 lamp = vec3( 1.0, 0.76, 0.46 ) * ( 0.35 + 1.0 * dark() ), day = fill( vec3( 0.0, 1.0, 0.0 ) );
          if ( m == k.y ) return r.y > 0.0 ? ( abs( abs( h.x ) - 0.42 ) < 0.05 && abs( h.z ) < 0.95 ? lamp * 1.6 : day * 0.35 + lamp * 0.05 ) : vec3( 0.02 );
          vec2 e = m == k.x ? vec2( abs( h.z ) - b.z, h.y ) : vec2( abs( h.x ) - b.x, h.y ); if ( e.x > -0.07 || e.y > 2.12 || e.y < 0.08 ) return day * 0.55 + lamp * 0.05;
          if ( m == k.x && h.y < 0.85 && h.y > 0.42 ) return day * 0.40 + lamp * 0.04; return sky( turn * r ) * 0.75 + sun() * 1.5 * pow( max( dot( turn * r, S ), 0.0 ), 90.0 );
        }
        void main() {
          vec3 E = normalize( transpose( turn ) * ( eye - at_() ) - o ), N = normalize( l ); if ( dot( N, E ) < 0.0 ) N = -N; float cs = max( dot( N, E ), 0.0 ), fr = ( floor_ > 0.5 ? 0.012 : 0.030 ) + 0.80 * pow( 1.0 - cs, 5.0 );
          vec3 R = reflect( -E, N ), c = room( o + N * 0.01, R ) * fr; float a = fr * 0.7 + 0.015;
          vec2 q = abs( N.y ) > 0.5 ? o.xz : abs( N.x ) > 0.5 ? o.zy : o.xy;
          if ( floor_ > 0.5 ) { // three sheets thick: a breath of green, scuffs, and a dotted edge
            float s = texture2D( grain, q * 0.9 ).b * texture2D( grain, q * 0.23 + 0.2 ).r, wear = smoothstep( 0.30, 0.50, s ) * 0.022; c += ( fill( vec3( 0.0, 1.0, 0.0 ) ) + sun() * 0.12 ) * wear + vec3( 0.0004, 0.0012, 0.0010 ); a += wear * 0.8 + 0.02;
            vec2 e = vec2( ${X.toFixed(2)}, ${Z.toFixed(2)} ) - abs( o.xz ); float rim = min( e.x, e.y ), dots = smoothstep( 0.42, 0.34, length( fract( q * 46.0 ) - 0.5 ) + smoothstep( 0.05, 0.13, rim ) * 0.45 ); c = mix( c, vec3( 0.03 ), dots * 0.8 ); a = mix( a, 1.0, dots * 0.8 );
          }
          if ( dew > 0.01 ) { // the cloud left drops on the outside; they run off in the sun
            vec2 g = q * vec2( 21.0, 17.0 ), i = floor( g ), j = fract( g ) - 0.5; float h = h1( i ), b = h1( i + 9.0 ); j -= ( vec2( h, b ) - 0.5 ) * 0.55; float r = ( 0.05 + 0.20 * b * b ) * smoothstep( 1.0 - dew, 1.0 - dew + 0.25, h ); float d = length( j ), in_ = smoothstep( r, r * 0.75, d ) * step( 0.02, r );
            c += in_ * ( sky( normalize( vec3( S.x, 0.25, S.z ) ) ) * ( 0.16 + 0.5 * smoothstep( 0.0, -r, j.y ) ) ); a = mix( a, 0.42, in_ );
          }
          gl_FragColor = vec4( c, a );
        }`.replace('void main() {', 'uniform vec3 at; vec3 at_() { return at; }\n        void main() {') }))
    m.frustumCulled = false; m.renderOrder = 9; m.layers.set(SOLID); this.root.add(m)
  }

  /** Off it goes. Resolves with true when it has come in at the top, or somebody has had enough of it; with false when he was taken elsewhere. */
  start(man: Walker, calm = false) {
    this.on = true; this.t = 0; this.clock = 20; this.calm = calm; this.outside = this.low = false; this.own = this.kick = this.zoom = 0; this.idle = 9; this.man = man
    man.stop(); man.orbit = man.tilt = 0; man.keys.clear(); man.watch = null; man.root.visible = true
    man.move.pos.set(0.40, 0.035, 0.92); man.move.heading = 0.12; man.move.speed = 0
    man.carried = () => this.pose
    this.root.visible = true; this.near = this.e.camera.near; this.e.camera.near = 0.2
    this.e.eyes = (c) => { if (c === this.e.camera) this.see(c as THREE.PerspectiveCamera) }
    this.step(0.001)
    return new Promise<boolean>((ok) => { this.ended = ok })
  }
  /** Enough: straight to the top. */
  skip(there = true) { const f = this.ended; this.ended = null; f?.(there) }
  /** Out of the cabin again. The walker has to be put somewhere after this. */
  leave() {
    if (!this.on) return
    this.skip(false); this.on = false; this.root.visible = false; this.e.eyes = null; this.e.shake = 0; this.e.camera.near = this.near; this.hush()
    if (this.man) { this.man.carried = null; this.man.move.gaze = null; this.man.orbit = this.man.tilt = 0 }
    this.man = null
  }
  /** Down through the floor, or up again. */
  down(v = !this.low) { this.take(); this.low = v; this.outside = false }
  get looksDown() { return this.low }
  private take() { this.own = 1; this.idle = 0 }

  /** Where the picture is really taken from, out there: he may have leant a little. */
  private see(c: THREE.PerspectiveCamera) { const b = this.world.box.eye.value; b.setFromMatrixPosition(c.matrixWorld).applyQuaternion(this.q).add(this.box.at.value) }

  step(dt: number) {
    const { man } = this; if (!this.on || !man) return
    const was = along(this.t); this.t = Math.min(RIDE, this.t + dt); this.clock += dt
    const s = along(this.t), jump = s - was > 40, k = this.calm ? 0 : 1
    if (!jump) POSTS.forEach((p, i) => { if (p.kind === 'tower' && was < MARKS[i] && s >= MARKS[i]) { this.kick = 1; this.thump() } })
    this.kick *= Math.exp(-dt * 1.5)
    // the cabin hangs still in the page: it is the world that goes by, and leans when the cabin swings
    const c = this.world.at(this.t, this.clock, this.world.box.eye.value), sway = k * (0.006 * Math.sin(this.clock * 1.05) + 0.004 * Math.sin(this.clock * 0.47 + 1) + this.kick * 0.011 * Math.sin(this.clock * 4.2)), nod = k * (0.004 * Math.sin(this.clock * 0.8 + 2) + this.kick * 0.012 * Math.sin(this.clock * 5.3))
    this.q.setFromEuler(new THREE.Euler(nod, c.a, sway, 'YXZ')); this.box.at.value.set(c.x, c.y, c.z)
    this.box.turn.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.q))
    const back = this.q.clone().invert(), w = this.world.root; w.quaternion.copy(back); w.position.set(-c.x, -c.y, -c.z).applyQuaternion(back)
    this.box.dew.value = LEGS.slice(1).reduce((v, q) => Math.max(v, this.t > q.t ? Math.exp(-(this.t - q.t) / 3.2) : 0), 0) * 0.55
    if (k) this.e.shake = this.kick * 0.35
    this.view(dt, c)
    this.e.camera.near = 0.2
    this.see(this.e.camera)
    // the light in the cabin
    const u = this.world.box, S = u.S.value.clone().applyQuaternion(back); this.shine(S, u.up.value, this.world.sunlit() * (1 - veil(this.t)))
    // he looks where the visitor looks
    man.move.pos.set(0.40, 0.035, 0.92); man.move.gaze = this.eye.set(man.pos.x + this.pose.t[0] - this.pose.p[0], man.pos.y + 1.68 + this.pose.t[1] - this.pose.p[1], man.pos.z + this.pose.t[2] - this.pose.p[2]).clone()
    if (Math.abs(this.now.yaw - 0.12) > 1.5 || this.outside) man.move.gaze = null
    man.move.animate(Math.min(0.1, dt)); man.place()
    this.people.step(dt, man)
    this.hear()
    if (this.t >= RIDE) this.skip()
  }
  private now = { yaw: 0, pitch: 0, fov: 62 }
  private view(dt: number, c: { x: number; y: number; z: number; a: number }) {
    const man = this.man!, l = look(this.calm ? Math.min(this.t, 48) : this.t)
    // where it turns by itself: ahead, or to the Buddha
    const bx = BUDDHA.x - c.x, by = BUDDHA.y + SEAT[1] + 8 - c.y - EYE.y, bz = BUDDHA.z + SEAT[2] - c.z, b = Math.atan2(bx, bz) - c.a, to = Math.atan2(Math.sin(b), Math.cos(b))
    const auto = { yaw: l.yaw * (1 - l.to) + to * l.to, pitch: l.pitch * (1 - l.to) + Math.atan2(by, Math.hypot(bx, bz)) * l.to, fov: l.fov }
    // the visitor's hand
    const turn = man.orbit, tip = man.settled < 0.1 ? man.tilt : 0; man.orbit = man.tilt = 0 // taken and set back, so that neither runs into its limit
    const x = Number(man.keys.has('a')) - Number(man.keys.has('d')), y = Number(man.keys.has('w')) - Number(man.keys.has('s'))
    if (Math.abs(turn) > 1e-5 || Math.abs(tip) > 1e-5 || x || y) {
      if (this.own < 0.02) { this.yaw = this.now.yaw; this.pitch = this.now.pitch }
      this.take(); if (tip || y) this.low = false
      this.yaw += turn + x * dt * 1.3; this.pitch = THREE.MathUtils.clamp(this.pitch - tip * 2.0 + y * dt * 1.1, -1.5, 0.7)
    } else this.idle += dt
    if (this.low) this.pitch += (-1.36 - this.pitch) * (1 - Math.exp(-dt * 3))
    else if (this.idle > 8 && !this.outside) this.own = Math.max(0, this.own - dt / 2.6)
    const k = this.own * this.own * (3 - 2 * this.own), d = Math.atan2(Math.sin(this.yaw - auto.yaw), Math.cos(this.yaw - auto.yaw)), out = this.outside
    this.zoom += ((k > 0.5 || out ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * 3)) // steering by hand is done with a wide view
    this.now = { yaw: auto.yaw + d * k, pitch: auto.pitch + (this.pitch - auto.pitch) * k, fov: auto.fov + (66 - auto.fov) * this.zoom }
    const n = this.now, cp = Math.cos(n.pitch), dir = [Math.sin(n.yaw) * cp, Math.sin(n.pitch), Math.cos(n.yaw) * cp]
    if (out) { const p = [0 - dir[0] * 7.4, 1.5 - dir[1] * 7.4 + 0.8, 0 - dir[2] * 7.4]; this.pose = { p: p as Pose['p'], t: [p[0] + dir[0] * 6, p[1] + dir[1] * 6, p[2] + dir[2] * 6], fov: 56 }; return }
    // looking down he leans in over the middle of the floor
    const lean = THREE.MathUtils.smoothstep(-n.pitch, 0.5, 1.3), near = l.to * (1 - k) * THREE.MathUtils.smoothstep(to, 0.8, 1.05), p = [EYE.x + lean * 0.10 + near * 0.95, EYE.y + lean * 0.16, EYE.z + lean * 0.42 + near * 1.34] // and up to the glass for the Buddha
    this.pose = { p: p as Pose['p'], t: [p[0] + dir[0] * 6, p[1] + dir[1] * 6, p[2] + dir[2] * 6], fov: n.fov }
  }
  /** Step outside and look at it hanging there, or back in. */
  out(v = !this.outside) { if (this.own < 0.02) { this.yaw = this.now.yaw; this.pitch = this.now.pitch } this.take(); this.low = false; this.outside = v; if (v) { this.pitch = -0.10; this.yaw = this.t < LEGS[1].t ? -0.5 : this.t < LEGS[2].t ? 0.9 : 0.55 } }

  // -------------------------------------------------------------- what it sounds like: air round the cabin, a low hum from the rope, and the wheels over each tower
  private ear: { wind: GainNode; tone: BiquadFilterNode; hum: GainNode; jet: GainNode; bus: GainNode; stop: () => void } | null = null
  private hear() {
    const g = sound.graph(); if (!g) return
    if (!this.ear) {
      const { ctx, room } = g, bus = ctx.createGain(), b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { v = v * 0.97 + (Math.random() * 2 - 1) * 0.12; d[i] = v }
      const n = ctx.createBufferSource(); n.buffer = b; n.loop = true
      const tone = ctx.createBiquadFilter(), wind = ctx.createGain(), low = ctx.createBiquadFilter(), jet = ctx.createGain(), hum = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator()
      tone.type = 'bandpass'; tone.frequency.value = 420; tone.Q.value = 0.6; low.type = 'lowpass'; low.frequency.value = 260; o.frequency.value = 57; o2.frequency.value = 114.6; wind.gain.value = hum.gain.value = jet.gain.value = 0
      n.connect(tone).connect(wind).connect(bus); n.connect(low).connect(jet).connect(bus); o.connect(hum); o2.connect(hum); hum.connect(bus); bus.gain.value = 0; bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2); bus.connect(room); n.start(); o.start(); o2.start()
      this.ear = { wind, tone, hum, jet, bus, stop: () => { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(() => { n.stop(); o.stop(); o2.stop(); bus.disconnect() }, 1400) } }
    }
    const { ctx } = g, q = this.ear, now = ctx.currentTime, gust = 0.5 + 0.5 * Math.sin(this.clock * 0.7) * Math.sin(this.clock * 0.31 + 1)
    q.wind.gain.setTargetAtTime((this.outside ? 0.55 : 0.20) * (0.6 + 0.6 * gust), now, 0.3); q.tone.frequency.setTargetAtTime(300 + 260 * gust, now, 0.4); q.hum.gain.setTargetAtTime(0.008, now, 0.4); q.jet.gain.setTargetAtTime(this.world.roar(this.t) * 0.9, now, 0.3)
  }
  private thump() {
    const g = sound.graph(); if (!g || !this.ear) return
    const { ctx } = g, now = ctx.currentTime
    for (let i = 0; i < 9; i++) { const o = ctx.createOscillator(), a = ctx.createGain(), at = now + i * 0.085 + Math.random() * 0.012, k = 0.10 * Math.sin(((i + 1) / 10) * Math.PI); o.type = 'triangle'; o.frequency.setValueAtTime(96 - (i % 2) * 18, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.07); a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(k, at + 0.004); a.gain.exponentialRampToValueAtTime(0.0006, at + 0.12); o.connect(a).connect(this.ear.bus); o.start(at); o.stop(at + 0.14) }
  }
  private hush() { this.ear?.stop(); this.ear = null }
}
