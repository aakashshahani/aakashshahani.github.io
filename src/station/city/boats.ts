import * as THREE from 'three'
import { DAYLIGHT, NOISE, sky } from './light'

/** What sails in the harbour: the green and white Star Ferry, which is the same at both ends and never turns round,
 * and a junk with red sails. */

type V = [number, number, number]
/** plain, a row of windows, a lamp, a sail */
const PLAIN = 0, PANES = 1, LAMP = 2, SAIL = 3
class Shape {
  p: number[] = []; c: number[] = []; k: number[] = []
  quad(a: V, b: V, c: V, d: V, tint: THREE.Color, kind = PLAIN, across = 1) {
    this.p.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let i = 0; i < 6; i++) this.c.push(tint.r, tint.g, tint.b)
    const u: [number, number][] = [[0, 0], [across, 0], [across, 1], [0, 0], [across, 1], [0, 1]]
    for (const [x, y] of u) this.k.push(kind, x, y)
  }
  box([x0, y0, z0]: V, [x1, y1, z1]: V, tint: THREE.Color, kind = PLAIN, pane = 1.25) {
    const n = Math.max(1, Math.round((x1 - x0) / pane)), m = Math.max(1, Math.round((z1 - z0) / pane))
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], tint, kind, n)
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], tint, kind, n)
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], tint, kind, m)
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], tint, kind, m)
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], tint)
  }
  pipe(x: number, z: number, r: number, y0: number, y1: number, tint: THREE.Color, kind = PLAIN, lean = 0) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.2832, b = ((i + 1) / 12) * 6.2832, q = (t: number, y: number): V => [x + Math.sin(t) * r + (y - y0) * lean, y, z + Math.cos(t) * r]
      this.quad(q(a, y0), q(b, y0), q(b, y1), q(a, y1), tint, kind)
      this.p.push(x + (y1 - y0) * lean, y1, z, ...q(a, y1), ...q(b, y1)); for (let j = 0; j < 3; j++) { this.c.push(tint.r * 0.4, tint.g * 0.4, tint.b * 0.4); this.k.push(kind, 0, 0) }
    }
  }
  /** a hull from end to end: half its width, and the height of its deck, along its length */
  hull(long: number, wide: (u: number) => number, deck: (u: number) => number, rows: [number, number, THREE.Color][], top: THREE.Color) {
    const N = 28
    for (let i = 0; i < N; i++) {
      const u = (i / N) * 2 - 1, v = ((i + 1) / N) * 2 - 1, x = u * long, y = v * long
      for (const s of [1, -1]) for (let r = 0; r + 1 < rows.length; r++) {
        const [h0, w0, c] = rows[r], [h1, w1] = rows[r + 1]
        const a: V = [x * (0.93 + 0.07 * h0), -1 + (deck(u) + 1) * h0, s * wide(u) * w0], b: V = [y * (0.93 + 0.07 * h0), -1 + (deck(v) + 1) * h0, s * wide(v) * w0], e: V = [y * (0.93 + 0.07 * h1), -1 + (deck(v) + 1) * h1, s * wide(v) * w1], d: V = [x * (0.93 + 0.07 * h1), -1 + (deck(u) + 1) * h1, s * wide(u) * w1]
        if (s > 0) this.quad(a, b, e, d, c); else this.quad(b, a, d, e, c)
      }
      this.quad([x, deck(u) - 0.5, wide(u)], [y, deck(v) - 0.5, wide(v)], [y, deck(v) - 0.5, -wide(v)], [x, deck(u) - 0.5, -wide(u)], top)
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('pane', new THREE.Float32BufferAttribute(this.k, 3))
    return g
  }
}
const C = (c: string) => new THREE.Color(c)

function starFerry() {
  const s = new Shape(), green = C('#0f5236'), white = C('#d9d6c8'), black = C('#15181a'), wood = C('#6b5138')
  s.hull(17, (u) => 4.3 * (1 - Math.abs(u) ** 3.4) + 0.12, (u) => 2.2 + 0.7 * u * u, [[0, 0.5, black], [0.36, 0.86, black], [0.46, 0.93, white], [0.50, 0.95, green], [1, 1, green]], wood)
  s.box([-13.4, 1.7, -3.9], [13.4, 2.6, 3.9], green); s.box([-13.4, 2.6, -3.9], [13.4, 4.1, 3.9], green, PANES, 1.5); s.box([-14.4, 4.1, -4.25], [14.4, 4.4, 4.25], white)
  s.box([-12.4, 4.4, -3.8], [12.4, 5.2, 3.8], white); s.box([-12.4, 5.2, -3.8], [12.4, 6.6, 3.8], white, PANES, 1.35); s.box([-13.6, 6.6, -4.3], [13.6, 6.85, 4.3], C('#b9b8ab'))
  for (const e of [-1, 1]) {
    const x = e * 9.6
    s.box([x - 1.5, 6.85, -1.9], [x + 1.5, 7.6, 1.9], white); s.box([x - 1.5, 7.6, -1.9], [x + 1.5, 8.5, 1.9], white, PANES, 0.75); s.box([x - 1.8, 8.5, -2.2], [x + 1.8, 8.7, 2.2], green)
    s.pipe(e * 12.6, 0, 0.09, 6.8, 11.2, white); s.box([e * 12.6 - 0.16, 11.2, -0.16], [e * 12.6 + 0.16, 11.5, 0.16], C('#fff6dd'), LAMP)
    for (let i = 0; i < 4; i++) for (const z of [-4.35, 4.35]) s.pipe(e * (3 + i * 3.2), z, 0.36, 3.0, 3.3, C('#d1572b'))
  }
  s.pipe(0, 0, 1.05, 6.85, 9.3, C('#d8cfa8')); s.pipe(0, 0, 1.08, 9.3, 10.4, black)
  return s.geometry()
}
function junk() {
  const s = new Shape(), wood = C('#5a2f17'), dark = C('#3a1e10'), red = C('#a3180e')
  s.hull(12.5, (u) => 2.9 * (1 - Math.abs(u * 0.96) ** 2.6), (u) => 2.1 + 1.5 * Math.max(-u, 0) ** 2 + 0.9 * Math.max(u, 0) ** 3, [[0, 0.4, dark], [0.45, 0.85, dark], [0.55, 0.92, wood], [1, 1, wood]], C('#7a5432'))
  s.box([-10.2, 2.2, -1.9], [-3.6, 4.2, 1.9], wood, PANES, 1.1); s.box([-10.8, 4.2, -2.2], [-3.2, 4.4, 2.2], C('#7d4a22'))
  for (let i = 0; i < 12; i++) for (const z of [-2.75, 2.75]) s.box([-9.6 + i * 1.7, 3.15, z * (1 - Math.abs((-9.6 + i * 1.7) / 13) ** 2.6) - 0.07], [-9.45 + i * 1.7, 3.3, z * (1 - Math.abs((-9.6 + i * 1.7) / 13) ** 2.6) + 0.07], C('#ffb95e'), LAMP)
  for (const [x, w, h] of [[-7.5, 5.6, 9.5], [-1.6, 8.2, 14], [6.6, 5.0, 8.8]]) {
    s.pipe(x + 0.4, 0, 0.17, 1.8, h + 5.4, dark)
    // battens fanning out from the foot of the mast, the cloth between them a little full of wind
    const N = 6, edge = (i: number, k: number): V => { const v = i / N; return [x + (k - 0.12) * w * (1 - 0.42 * v * v) , 3.9 + h * (v * 0.86 + k * v * 0.20 + k * 0.05), Math.sin(k * 3.1) * 0.75 + 0.2] }
    for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) s.quad(edge(i, j / 6), edge(i, (j + 1) / 6), edge(i + 1, (j + 1) / 6), edge(i + 1, j / 6), red, SAIL)
  }
  return s.geometry()
}

const VERT = `attribute vec3 tint, pane; varying vec3 w, c, k; varying float up; void main() { c = tint; k = pane; up = position.y; w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = `varying vec3 w, c, k; varying float up; ${NOISE} ${DAYLIGHT}
  void main() {
    vec3 E = normalize( cameraPosition - w ), n = normalize( cross( dFdx( w ), dFdy( w ) ) ); if ( dot( n, E ) < 0.0 ) n = -n;
    float night = smoothstep( 0.1, 0.45, uDusk ), grime = 0.86 + 0.14 * ns( w.xy * 3.0 + w.z ); vec3 a = c * c * 0.9 * grime, l = light( w, n ), g = vec3( 0.0 );
    // the deck lamps shine on whatever white paint is under them
    l += vec3( 1.0, 0.74, 0.46 ) * night * 0.16 * smoothstep( 9.0, 2.0, up );
    if ( k.x > 0.5 && k.x < 1.5 ) { vec2 q = vec2( fract( k.y ), k.z ), px = fwidth( vec2( k.y, k.z ) ); float in_ = smoothstep( 0.08, 0.08 + px.x, q.x ) * smoothstep( 0.92, 0.92 - px.x, q.x ) * smoothstep( 0.10, 0.10 + px.y, q.y ) * smoothstep( 0.95, 0.95 - px.y, q.y ); in_ = mix( in_, 0.72, smoothstep( 0.4, 1.0, px.x ) );
      float who = step( 0.55, h2( vec2( floor( k.y ), c.g * 90.0 ) ) ) * smoothstep( 0.24, 0.16, length( ( q - vec2( 0.5, 0.42 ) ) * vec2( 1.0, 1.5 ) ) + max( q.y - 0.42, 0.0 ) * 0.2 ); // somebody by the window
      vec3 in2 = vec3( 1.0, 0.70, 0.36 ) * ( 0.10 + 0.95 * night ) * mix( 0.55, 1.15, q.y ) * ( 1.0 - who * 0.8 ); a = mix( a, vec3( 0.01 ), in_ ); g += in2 * in_ * 0.9; }
    if ( k.x > 1.5 && k.x < 2.5 ) g += c * ( 0.4 + 5.0 * night );
    if ( k.x > 2.5 ) { float b = smoothstep( 0.06, 0.02, min( k.z, 1.0 - k.z ) ); a *= 1.0 - 0.6 * b; vec3 through = sunlight() * max( -dot( n, uSun ), 0.0 ) * 0.5; l += through; g += a * vec3( 1.0, 0.62, 0.36 ) * night * 1.5 * exp( -max( up - 4.0, 0.0 ) * 0.09 ); } // lamps on deck light the sails from below
    gl_FragColor = vec4( air( a * l + g, w ), 1.0 );
  }`
/** A boat's wash: two lines of foam that part and fade. */
const WASH = `varying vec2 q; varying vec3 w; uniform float uFast; ${NOISE} ${DAYLIGHT}
  void main() { float s = abs( q.y ), d = q.x, arm = 0.10 + d * 0.75; float foam = ns( w.xz * 1.1 + t * 0.3 ) * 0.6 + ns( w.xz * 3.1 ) * 0.4;
    float a = smoothstep( 0.13 + d * 0.08, 0.0, abs( s - arm ) ) * 0.55 + smoothstep( 0.26 + d * 0.2, 0.0, s ) * 0.8 * ( 1.0 - d ); a *= smoothstep( 0.30, 0.72, foam + 0.22 * ( 1.0 - d ) ) * ( 1.0 - d ) * smoothstep( 0.0, 0.05, d ) * uFast;
    gl_FragColor = vec4( air( vec3( 0.62, 0.68, 0.70 ) * ( heaven( vec3( 0.0, 1.0, 0.0 ) ) * 1.3 + sunlight() * 0.14 + 0.012 ), w ), a * 0.85 ); }`

interface Boat { o: THREE.Group; wash: THREE.Mesh; at: (t: number) => [number, number]; roll: number }
/** To and fro between two piers, slowing at each and waiting there a while. */
const between = (a: [number, number], b: [number, number], secs: number, wait: number, from: number) => (t: number): [number, number] => {
  const whole = secs + wait, p = (((t + from) % (whole * 2)) + whole * 2) % (whole * 2), back = p > whole, u = Math.min(1, (back ? p - whole : p) / secs)
  // speeds up and slows down over the first and last tenth
  const e = 0.1, v = 1 / (1 - e), k = u < e ? (v * u * u) / (2 * e) : u > 1 - e ? 1 - (v * (1 - u) * (1 - u)) / (2 * e) : v * (u - e / 2), f = back ? 1 - k : k
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
}

export class Boats {
  root = new THREE.Group()
  private all: Boat[] = []
  sea: number
  constructor(sea: number) {
    this.sea = sea
    const paint = new THREE.ShaderMaterial({ uniforms: { ...sky }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }), ferry = starFerry(), J = junk()
    const add = (g: THREE.BufferGeometry, at: Boat['at'], long: number, wide: number, roll: number) => {
      const o = new THREE.Group(); o.add(new THREE.Mesh(g, paint))
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 2, 1, 1).translate(0.5, 0, 0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...sky, uFast: { value: 1 } }, vertexShader: 'varying vec2 q; varying vec3 w; void main() { q = vec2( position.x, position.z ); w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: WASH, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }))
      w.scale.set(long, 1, wide); w.renderOrder = 1
      this.root.add(o, w); this.all.push({ o, wash: w, at, roll })
    }
    add(ferry, between([-352, 262], [-1130, 905], 165, 22, 14), 85, 12, 0.012)
    add(ferry, between([-352, 262], [-1130, 905], 165, 22, 206), 85, 12, 0.012)
    add(ferry, between([-330, 292], [190, 1190], 170, 26, 96), 85, 12, 0.012)
    add(J, (t) => { const a = (t + 249) * 0.00416; return [-195 + 625 * Math.cos(a), 292 + 26 * Math.sin(a)] }, 34, 6, 0.03) // out and back, for ever
    this.step()
  }
  step() {
    const t = sky.t.value
    this.all.forEach((b, i) => {
      const [x, z] = b.at(t), [u, v] = b.at(t + 0.5), dx = u - x, dz = v - z, fast = Math.hypot(dx, dz) * 2
      b.o.position.set(x, this.sea + Math.sin(t * 0.8 + i) * 0.10, z)
      // the ferries lie along their line whichever way they go
      if (fast > 0.05) { const turn = Math.atan2(-dz, dx); b.o.rotation.y = i < 3 && dx > 0 !== (i < 2 ? false : true) ? turn + Math.PI : turn; b.wash.rotation.y = turn + Math.PI; b.wash.position.set(x, this.sea + 0.10, z).add(new THREE.Vector3(-dx, 0, -dz).setLength(i < 3 ? 13 : 9)) }
      b.o.rotation.x = Math.sin(t * 0.7 + i * 2) * b.roll; b.o.rotation.z = Math.sin(t * 0.55 + i) * b.roll * 0.5
      ;(b.wash.material as THREE.ShaderMaterial).uniforms.uFast.value = Math.min(1, fast / 4)
    })
  }
}
