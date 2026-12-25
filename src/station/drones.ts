import * as THREE from 'three'
import { lines } from './letter'

/**
 * A drone show over the harbour, as the city puts on: lights lift off the water, make a dragon that
 * flies through the skyline and close past the promenade, then Tia, then burst like a firework.
 * Every drone keeps its own place in each figure, and the graphics card flies them.
 */

const N = 8000
/** Which way you look across the water, and what is to the right of that. */
const AWAY = new THREE.Vector3(0.581, 0, -0.814), RIGHT = new THREE.Vector3(0.814, 0, 0.581)
const LOOP = 66, SPEED = 0.34, FROM = 2.35

const PATH = `
  vec3 path( float u ) {
    float n = cos( u );
    return RIGHT * ( 15.0 + 190.0 * sin( u ) ) + AWAY * ( 420.0 - 80.0 * n ) + vec3( 0.0, 110.0 - 12.0 * n + 8.0 * sin( u * 3.0 ) + 5.5 * sin( u * 8.0 - t * 1.6 ), 0.0 );
  }`

type V3 = [number, number, number]
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const GOLD: V3 = [1, 0.42, 0.045], RED: V3 = [1, 0.045, 0.02], PALE: V3 = [1, 0.68, 0.26], JADE: V3 = [0.12, 1, 0.55], WHITE: V3 = [1, 1, 1]

export class Drones {
  points: THREE.Points
  /** The dragon's light on the promenade. */
  lamp = new THREE.PointLight('#ffae4a', 0, 0, 2)
  private clock = -1
  private u = { t: { value: 0 }, u: { value: FROM }, k: { value: new THREE.Vector3() }, px: { value: 900 }, lit: { value: 0 }, glow: { value: 1 }, wag: { value: 1 } }
  /** the words they write instead of the show, how long they have been at it, and when they were told to stop */
  private said = ''; private at = 0; private end = Infinity

  constructor() {
    let seed = 7
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    const body = new Float32Array(N * 4), col = new Float32Array(N * 3), own = new Float32Array(N * 4), pad = new Float32Array(N * 3)
    let i = 0
    /** s: how far down the body (0 head, 1 tail); then metres forward, sideways and up from there. */
    const put = (s: number, a: number, b: number, c: number, color: V3, flex = 0, glow = 1) => {
      if (i >= N) return
      body.set([s, a, b, c], i * 4); col.set(color.map((v) => v * glow), i * 3); own[i * 4 + 1] = flex; i++
    }
    const curve = (n: number, pts: V3[], color: V3, to: V3, flex = 0, s = 0) => {
      const line = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)))
      for (let j = 0; j < n; j++) { const k = j / (n - 1), p = line.getPoint(k); put(s, p.x, p.y, p.z, mix(color, to, k), flex * k * k) }
    }
    const shell = (n: number, at: V3, r: V3, color: V3, to: V3) => {
      for (let j = 0; j < n; j++) { const y = 1 - (2 * (j + 0.5)) / n, q = Math.sqrt(1 - y * y), f = j * 2.39996; put(0, at[0] + Math.cos(f) * q * r[0], at[1] + Math.sin(f) * q * r[1], at[2] + y * r[2], mix(to, color, y * 0.5 + 0.5)) }
    }
    // the pearl it chases
    for (let j = 0; j < 150; j++) { const y = 1 - (2 * (j + 0.5)) / 150, q = Math.sqrt(1 - y * y), f = j * 2.39996; put(-0.16, Math.cos(f) * q * 4.4, Math.sin(f) * q * 4.4, y * 4.4, WHITE, 0, 1.5) }
    // head: skull, long upper jaw, open lower jaw, nose
    shell(430, [2, 0, 1.5], [10, 7.6, 7], GOLD, RED)
    shell(420, [15, 0, 2.6], [11, 5, 3.1], GOLD, PALE)
    shell(260, [12, 0, -7.6], [10, 4, 1.4], PALE, RED)
    for (const s of [-1, 1]) {
      shell(46, [24.5, s * 2.3, 4.6], [2.2, 2, 1.9], RED, RED)
      shell(60, [9, s * 5.4, 7.2], [2.3, 1.7, 2], JADE, JADE)
      curve(40, [[14, s * 5, 8.2], [8, s * 6.8, 11], [1, s * 7.4, 10.4]], PALE, GOLD)
      // antlers, with a branch each
      curve(110, [[-1, s * 4, 8], [-8, s * 7, 15], [-19, s * 9.5, 19], [-27, s * 9, 26]], WHITE, PALE)
      curve(44, [[-11, s * 7.6, 16.4], [-13, s * 11, 23], [-12, s * 12.5, 28]], WHITE, PALE)
      // whiskers stream back
      curve(130, [[24, s * 4, 2], [28, s * 13, 3], [14, s * 21, 6], [-12, s * 24, 3], [-34, s * 20, -2]], PALE, RED, 5)
      for (let j = 0; j < 7; j++) put(0, 11 + j * 2, s * (4.6 - j * 0.3), -1.6, WHITE, 0, 1.3)
    }
    for (let j = 0; j < 46; j++) { // mane
      const f = (j / 46) * Math.PI * 2, y = Math.cos(f), z = Math.sin(f), l = 0.75 + rnd() * 0.55
      curve(19, [[-4, y * 7.6, z * 7.4 + 1], [-13 * l, y * 13, z * 12 + 2], [-27 * l, y * 15.5, z * 13.5 + 1], [-41 * l, y * 13, z * 12 - 1]], RED, GOLD, 3.2)
    }
    for (let j = 0; j < 9; j++) curve(11, [[17 - j * 1.7, (j % 3) - 1, -8.6], [13 - j * 1.7, ((j % 3) - 1) * 2, -14], [6 - j * 1.7, ((j % 3) - 1) * 3, -18]], PALE, RED, 2.4)
    const girth = (s: number) => 7.4 * (0.72 + 0.28 * Math.sin(Math.min(1, s * 2.4) * Math.PI * 0.5)) * Math.pow(1 - s, 0.62) + 0.7
    // legs with four claws
    for (const s of [0.17, 0.52]) for (const d of [-1, 1]) {
      curve(64, [[0, d * 5.5, -3], [-6, d * 11, -8], [1, d * 14, -14], [6, d * 14.5, -17]], GOLD, RED, 0, s); curve(64, [[2.4, d * 5.5, -4], [-3.4, d * 11.6, -9], [3, d * 14.6, -14]], GOLD, RED, 0, s)
      for (const c of [-1.5, -0.5, 0.5, 1.5]) curve(9, [[6, d * 14.5, -17], [10, d * 14.5 + c * 2.6, -17.5], [13, d * 14.5 + c * 3.6, -21]], PALE, WHITE, 0, s)
    }
    // tail
    for (let j = 0; j < 22; j++) { const f = (j / 22) * Math.PI * 2; curve(16, [[0, 0, 0], [-14, Math.cos(f) * 5, Math.sin(f) * 7], [-30 - rnd() * 12, Math.cos(f) * 7, Math.sin(f) * 11]], RED, GOLD, 4, 1) }
    // fins along the back
    for (let j = 0; j < 66; j++) { const s = 0.03 + (j / 66) * 0.95, h = girth(s); for (let q = 0; q < 8; q++) put(s, -q * 0.75, 0, h + q * 1.05 * (0.45 + 0.55 * (h / 8)), mix(RED, PALE, q / 7), 0.12 * q) }
    // the body, in rows of scales, each row half a step round from the last
    const left = N - i, round = 30, rows = Math.floor(left / round)
    for (let j = 0; i < N; j++) {
      const row = Math.floor(j / round), s = 0.012 + (Math.min(row, rows) / rows) * 0.985, f = ((j % round) + (row % 2) * 0.5) * ((Math.PI * 2) / round), h = girth(s), up = Math.sin(f)
      put(s, 0, Math.cos(f) * h, up * h, up < -0.45 ? PALE : mix(GOLD, RED, THREE.MathUtils.clamp(up * 0.75 + (row % 6 < 2 ? 0.3 : -0.1), 0, 1)))
    }
    for (let j = 0; j < N; j++) {
      own[j * 4] = rnd(); own[j * 4 + 2] = rnd(); own[j * 4 + 3] = rnd()
      // waiting on the water, in ranks
      const c = j % 100, r = Math.floor(j / 100)
      pad.set([(c - 49.5) * 3.1, 0, r * 2.6], j * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pad, 3))
    g.setAttribute('body', new THREE.BufferAttribute(body, 4))
    g.setAttribute('col', new THREE.BufferAttribute(col, 3))
    g.setAttribute('own', new THREE.BufferAttribute(own, 4))
    g.setAttribute('dog', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    g.setAttribute('dogCol', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    const vec = (v: THREE.Vector3) => `vec3( ${v.toArray().map((x) => x.toFixed(3)).join(', ')} )`
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      defines: { AWAY: vec(AWAY), RIGHT: vec(RIGHT) },
      vertexShader: `
        uniform float t, u, px, lit, glow, wag; uniform vec3 k;
        attribute vec4 body, own; attribute vec3 col, dog, dogCol; varying vec3 c; varying float soft;
        ${PATH}
        float turn( float v, float r ) { return smoothstep( r * 0.62, r * 0.62 + 0.38, v ); } // each leaves in its own time
        void main() {
          vec3 rest = RIGHT * position.x + AWAY * ( 215.0 + position.z ) + vec3( 0.0, -1.7, 0.0 );
          // its place on the dragon: a point on the path, and the way the path runs there
          float at = u - body.x * 0.86;
          vec3 p = path( at ), T = normalize( path( at + 0.012 ) - path( at - 0.012 ) ), B = normalize( cross( T, vec3( 0.0, 1.0, 0.0 ) ) ), U = cross( B, T );
          vec3 q = body.yzw * 0.5;
          q.y += own.y * sin( t * 3.1 + body.y * 0.13 + body.w * 0.2 ); q.z += own.y * 0.7 * sin( t * 2.6 + body.y * 0.16 + body.z * 0.3 );
          vec3 dragon = p + T * q.x + B * q.y + U * q.z;
          // Tia, facing you, her tail going
          vec2 d = dog.xy; float tail = wag * smoothstep( -32.0, -57.0, d.x ); float w = 0.30 * sin( t * 7.0 ) * tail; vec2 o = d - vec2( -32.0, -2.5 ); d += tail * ( vec2( o.x * cos( w ) - o.y * sin( w ), o.x * sin( w ) + o.y * cos( w ) ) - o );
          vec3 tia = AWAY * ( 430.0 + dog.z ) + RIGHT * ( d.x - 6.0 ) + vec3( 0.0, 121.0 + d.y, 0.0 );
          float a = turn( k.x, own.x ), b = turn( k.y, own.z ), e = clamp( k.z, 0.0, 1.0 );
          vec3 swirl = vec3( sin( own.x * 40.0 + t ), 0.6 + sin( own.z * 50.0 + t * 0.8 ), cos( own.w * 60.0 + t * 0.9 ) );
          vec3 z = mix( rest, dragon, a ) + swirl * 16.0 * sin( 3.14159 * a );
          z = mix( z, tia, b ) + swirl * 20.0 * sin( 3.14159 * b );
          // the burst: out from the middle, then down
          float th = own.x * 6.2832, ph = own.z * 2.0 - 1.0; vec3 out_ = vec3( sqrt( 1.0 - ph * ph ) * cos( th ), ph, sqrt( 1.0 - ph * ph ) * sin( th ) );
          float go = 1.0 - pow( 1.0 - e, 3.0 );
          z += out_ * go * ( 70.0 + 60.0 * own.w ) - vec3( 0.0, 78.0 * e * e, 0.0 );
          z += 0.35 * sin( vec3( 1.3, 1.7, 1.1 ) * t + own.xzw * 40.0 ); // the air is never quite still
          vec3 scale = col * ( 0.62 + 0.55 * pow( max( 0.0, 0.5 + 0.5 * sin( body.x * 58.0 + t * 4.2 + body.z * 0.12 ) ), 2.0 ) );
          c = mix( mix( vec3( 0.30, 0.55, 1.0 ) * ( 0.35 + 0.65 * step( 0.5, fract( position.z * 0.055 - t * 0.9 ) ) ), scale, a ), dogCol, b );
          c = mix( c, 0.5 + 0.5 * cos( vec3( 0.0, 2.1, 4.2 ) + own.w * 2.2 + 0.2 ), smoothstep( 0.0, 0.12, e ) ) * ( 1.0 - smoothstep( 0.45, 1.0, e ) );
          c *= lit * glow * ( 0.92 + 0.08 * sin( t * 11.0 + own.x * 90.0 ) );
          vec4 v = viewMatrix * vec4( z, 1.0 );
          float s = px * projectionMatrix[1][1] * 0.5 * 1.75 / max( 1.0, -v.z );
          gl_PointSize = clamp( s, 2.6, 26.0 ); c *= min( 1.0, s / 2.6 + 0.25 ) * smoothstep( 14.0, 40.0, -v.z ); soft = smoothstep( 4.0, 12.0, s );
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying vec3 c; varying float soft; void main() {
        float d = length( gl_PointCoord - 0.5 ) * 2.0; if ( d > 1.0 ) discard;
        float core = smoothstep( mix( 0.75, 0.34, soft ), mix( 0.15, 0.20, soft ), d ), halo = pow( 1.0 - d, 2.2 ) * 0.34;
        gl_FragColor = vec4( ( c + core * soft * 0.12 * max( c.r, max( c.g, c.b ) ) ) * ( core * 1.75 + halo ), 1.0 ); }`,
    })
    this.points = new THREE.Points(g, m)
    this.points.frustumCulled = false
    this.points.renderOrder = 5
    const size = new THREE.Vector2()
    this.points.onBeforeRender = (r) => { const to = r.getRenderTarget(); const mirror = !!to && to.height < r.getDrawingBufferSize(size).y * 0.6; this.u.px.value = to ? to.height : size.y; this.u.glow.value = mirror ? 0.12 : 0.6; m.uniformsNeedUpdate = true }
    void this.sit().catch(() => {})
  }

  /** Give each drone a place and a colour in Tia's picture. */
  private async sit() {
    const im = new Image()
    im.src = '/station/tia.webp'
    await im.decode()
    if (this.said) return
    const el = document.createElement('canvas')
    el.width = im.width; el.height = im.height
    const x = el.getContext('2d', { willReadFrequently: true })!
    x.drawImage(im, 0, 0)
    this.form(x.getImageData(0, 0, im.width, im.height), 126, 1.9)
  }

  /** Write something over the water, and leave it there until `hush`. `wide` is how many metres of sky are in the picture. */
  async say(text: string, wide: number, at_once = false) {
    this.said = text
    const font = "600 120px StationSans, 'Segoe UI', 'PingFang HK', 'Microsoft JhengHei', sans-serif", el = document.createElement('canvas'), x = el.getContext('2d', { willReadFrequently: true })!
    await document.fonts.load(font, text).catch(() => {})
    if (this.said !== text) return
    const rows = lines(text, wide > 330 ? 16 : 9); x.font = font
    const w = rows.map((r) => x.measureText(r).width), high = 132
    el.width = Math.ceil(Math.max(...w)) + 24; el.height = rows.length * high + 24 // which forgets the font
    x.font = font; x.textBaseline = 'middle'
    const tint = x.createLinearGradient(0, 0, 0, el.height); tint.addColorStop(0.1, '#fff0cc'); tint.addColorStop(0.9, '#ffc861'); x.fillStyle = tint
    rows.forEach((r, i) => x.fillText(r, (el.width - w[i]) / 2, 12 + (i + 0.54) * high))
    // no letter higher than 34 m, however short the text is
    this.form(x.getImageData(0, 0, el.width, el.height), Math.min(wide * (wide > 330 ? 0.66 : 0.84), (el.width / high) * 44), 1.5, 14 + rows.length * 9)
    this.at = at_once ? 60 : 0; this.end = Infinity; this.u.wag.value = 0; this.clock = -1; this.step(0)
  }
  get saying() { return this.said }
  /** Enough read: they burst, and the usual show begins again. */
  hush() { if (this.said && this.end === Infinity) this.end = this.at }

  /** Spread them over what is solid in a picture, `across` metres wide in the sky and `lift` higher than the dog. */
  private form(im: ImageData, across: number, glow: number, lift = 0) {
    const px = im.data, g = this.points.geometry
    const solid = (a: number, b: number) => a >= 0 && b >= 0 && a < im.width && b < im.height && px[(b * im.width + a) * 4 + 3] > 140
    let area = 0, x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0
    for (let b = 0; b < im.height; b++) for (let a = 0; a < im.width; a++) if (solid(a, b)) { area++; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b) }
    const step = Math.sqrt((area / N) * 1.1547) * 1.004, spots: [number, number][] = []
    for (let r = 0, b = y0; b <= y1; r++, b += step * 0.866) for (let a = x0 + (r % 2) * step * 0.5; a <= x1; a += step) if (solid(Math.round(a), Math.round(b))) spots.push([a, b])
    const at = g.getAttribute('dog') as THREE.BufferAttribute, col = g.getAttribute('dogCol') as THREE.BufferAttribute
    if (!area) return
    const k = across / (x1 - x0), c = new THREE.Color()
    for (let i = 0; i < N; i++) {
      // stepping by a prime sends neighbours on the dragon to different parts of her
      const j = (i * 4801) % N, [a, b] = spots[j % spots.length], o = (Math.round(b) * im.width + Math.round(a)) * 4
      at.setXYZ(i, (a - (x0 + x1) / 2) * k, ((y0 + y1) / 2 - b) * k + lift, 0)
      c.setRGB(px[o] / 255, px[o + 1] / 255, px[o + 2] / 255, THREE.SRGBColorSpace)
      const l = Math.pow(Math.max(c.r, c.g, c.b), 1.15) * (j < spots.length ? glow : 0)
      const m = Math.max(c.r, c.g, c.b, 0.02)
      col.setXYZ(i, Math.pow(c.r / m, 1.7) * l, Math.pow(c.g / m, 1.7) * l, Math.pow(c.b / m, 1.7) * l)
    }
    at.needsUpdate = col.needsUpdate = true
  }

  start(at = 0) { if (this.clock < 0) this.clock = at }

  step(dt: number) {
    if (this.said) {
      this.at += dt
      const s = THREE.MathUtils.smoothstep, over = this.at - this.end, u = this.u
      u.t.value = this.at; u.k.value.set(0, THREE.MathUtils.clamp((this.at - 0.6) / 5, 0, 1), THREE.MathUtils.clamp(over / 6, 0, 1)); u.lit.value = s(this.at, 0, 0.8) * (1 - s(over, 5.5, 6.4)); this.lamp.intensity = 0
      if (over > 6.5) { this.said = ''; u.wag.value = 1; this.clock = 0; void this.sit().catch(() => {}) }
      return
    }
    if (this.clock < 0) return
    this.clock += dt
    if (this.clock > LOOP) this.clock = 0
    this.draw()
  }

  /** The show at one moment, in seconds from the start. */
  draw(at = this.clock) {
    const s = THREE.MathUtils.smoothstep, ramp = (a: number, b: number) => THREE.MathUtils.clamp((at - a) / (b - a), 0, 1)
    this.u.t.value = at
    this.u.u.value = FROM + at * SPEED
    this.u.k.value.set(ramp(1.2, 7.5), ramp(33, 38.5), ramp(51, 57))
    this.u.lit.value = s(at, 0, 1.2) * (1 - s(at, 57, 58))
    const u = this.u.u.value, hot = s(at, 5, 8) * (1 - s(at, 33, 36))
    this.lamp.position.set(0, 140, 0).addScaledVector(RIGHT, 15 + 190 * Math.sin(u)).addScaledVector(AWAY, 340)
    this.lamp.intensity = 52000 * hot
  }
}
