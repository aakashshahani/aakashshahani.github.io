import { reins } from '../reins.ts'
import * as THREE from 'three'
import { Spring } from './impact.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { DAYLIGHT, NOISE, sky } from './light.ts'

/** The helicopter on the roof of the grand hotel, which in the real city has two pads up there too. It is flown like
 * the taxi is driven: forwards, round, up and down. Walls stop it, and it can come down on any roof. */

export const PAD = { x: 55, z: -84.3 }
const SEA = 1.25, NORTH = -99, WEST = -1700, EAST = 900, HIGH = 250, FAST = 46
/** how far over to the other shore it may go: up to the water's edge there, which is not straight */
const SHORE: [number, number][] = [[-1700, 420], [-1400, 540], [-1100, 660], [-850, 790], [-600, 1000], [0, 1000], [300, 930], [900, 850]]
const south = (x: number) => { let i = 0; while (i < SHORE.length - 2 && x > SHORE[i + 1][0]) i++; const [a, b] = SHORE[i], [c, d] = SHORE[i + 1]; return b + (d - b) * THREE.MathUtils.clamp((x - a) / (c - a), 0, 1) }
/** west of the ferry pier only over the water: the map of heights ends there */
const north = (x: number) => (x > -545 ? NORTH : 170)
const over = (x: number, z: number) => x > WEST && x < EAST && z > north(x) && z < south(x)

export interface Air { top(x: number, z: number): number; level(x: number, z: number): number }

const VERT = 'attribute float part; varying vec3 w, n, b; varying float k; void main() { b = position; k = part; vec4 q = modelMatrix * vec4( position, 1.0 ); w = q.xyz; n = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * q; }'
const FRAG = `varying vec3 w, n, b; varying float k; ${NOISE} ${DAYLIGHT}
  float pane( vec2 p, vec2 c, vec2 h, float r ) { vec2 q = abs( p - c ) - h + r; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r; }
  void main() {
    vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; float night = smoothstep( 0.12, 0.6, uDusk ), px = fwidth( b.y ) + 0.004;
    vec3 green = vec3( 0.010, 0.070, 0.044 ), cream = vec3( 0.66, 0.60, 0.47 ), gold = vec3( 0.62, 0.38, 0.09 ), a = green; float gloss = 1.0, glass = 0.0, metal = 0.0;
    if ( k < 0.5 ) { // the hull: green below, cream above, a gold line between them that climbs towards the tail
      float line = mix( 1.16, 2.06, smoothstep( -0.6, -3.3, b.x ) ); a = mix( green, cream, smoothstep( -px, px, b.y - line ) ); a = mix( gold, a, smoothstep( 0.022, 0.022 + px, abs( b.y - line + 0.05 ) ) );
      float side = step( 0.45, abs( b.z ) ), d = min( pane( b.xy, vec2( 0.42, 1.72 ), vec2( 0.46, 0.33 ), 0.12 ), pane( b.xy, vec2( -0.66, 1.72 ), vec2( 0.50, 0.33 ), 0.12 ) ); glass = side * smoothstep( px, -px, d );
      float front = smoothstep( -px, px, b.x - 1.02 - 0.10 * ( b.y - 1.6 ) ) * smoothstep( -px, px, b.y - 1.20 + 0.10 * ( b.x - 1.0 ) ) * smoothstep( 0.028, 0.028 + px, abs( b.z ) ); glass = max( glass, front );
      float chin = smoothstep( px, -px, pane( b.xy, vec2( 2.15, 0.98 ), vec2( 0.34, 0.12 ), 0.08 ) ) * smoothstep( 0.1, 0.13, abs( b.z ) ); glass = max( glass, chin );
      float seam = min( abs( b.x + 0.12 ), min( abs( b.x - 0.95 ), abs( b.x + 1.24 ) ) ); a *= 1.0 - 0.55 * smoothstep( 0.012 + px, 0.0, seam ) * step( 0.72, b.y ) * step( b.y, 2.2 ) * step( 0.4, abs( b.z ) );
      float vent = step( abs( b.x + 0.75 ), 0.42 ) * step( 2.40, b.y ) * step( 0.34, abs( b.z ) ); a = mix( a, vec3( 0.02 ), vent * step( 0.5, fract( b.x * 14.0 ) ) );
    } else if ( k < 1.5 ) { a = vec3( 0.030 ); gloss = 0.35; } // skids, mast
    else if ( k < 2.5 ) { a = mix( cream, green, smoothstep( 3.05 - px, 3.05 + px, b.y ) ); a = mix( gold, a, smoothstep( 0.03, 0.03 + px, abs( b.y - 3.05 ) ) ); } // the tail
    else { a = vec3( 0.012 ); gloss = 0.1; }
    a = mix( a, vec3( 0.006, 0.008, 0.010 ), glass );
    vec3 r = reflect( -E, N ); float f = mix( 0.045, 0.09, glass ) + 0.91 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 );
    vec3 o = a * light( w, N ); float down = smoothstep( 0.05, -0.12, r.y );
    // in the paint: the sky, and below it the lit city
    vec2 q = vec2( atan( r.x, r.z ) * 9.0, r.y * 12.0 ); float win = step( 0.72, h2( floor( q ) ) ) * night * smoothstep( 0.10, 0.0, abs( r.y + 0.04 ) );
    vec3 sk = mix( heaven( vec3( r.x, abs( r.y ), r.z ) ), mix( vec3( 0.10, 0.075, 0.07 ), vec3( 0.050, 0.034, 0.028 ), night ), down ) + win * vec3( 0.9, 0.62, 0.36 ) * 0.7;
    o += sk * f * gloss * 1.25 + sunlight() * pow( max( dot( r, uSun ), 0.0 ), 110.0 ) * gloss * 1.6;
    o += glass * night * vec3( 0.20, 0.13, 0.06 ) * smoothstep( 2.1, 1.2, b.y ) * 0.5; // the cabin's small lamp
    gl_FragColor = vec4( air( o, w ), 1.0 );
  }`

/** Rings from front to back, each a rounded square, joined into a skin: x, the middle's height, half the width, half the height. */
function loft(rings: [number, number, number, number][], e = 2.7, n = 36) {
  const p: number[] = [], id: number[] = []
  for (const [x, y, hw, hh] of rings) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / e); p.push(x, y + q(s) * hh, q(c) * hw) }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), c = a + n, d = b + n; id.push(a, b, c, b, d, c) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g
}
/** More rings between the given ones, on a smooth line. */
function fair(rings: [number, number, number, number][], n: number) {
  const a = new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r[0], r[1], 0)), false, 'centripetal'), b = new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r[0], r[2], r[3])), false, 'centripetal')
  return Array.from({ length: n + 1 }, (_, i) => { const q = a.getPoint(i / n), w = b.getPoint(i / n); return [q.x, q.y, Math.max(0.01, w.y), Math.max(0.01, w.z)] as [number, number, number, number] })
}
const plain = (g: THREE.BufferGeometry, part: number) => { const q = g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]); q.deleteAttribute('uv'); q.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count).fill(part), 1)); return q }
const tube = (p: [number, number, number][], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)), false, 'centripetal'), 40, r, 10)
const wing = (pts: [number, number][], deep: number, at: [number, number, number], flat = false) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((q) => new THREE.Vector2(...q))), { depth: deep, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }).translate(0, 0, -deep / 2)
  if (flat) g.rotateX(Math.PI / 2); return g.translate(...at)
}

function hull() {
  const parts: THREE.BufferGeometry[] = [
    plain(loft(fair([[3.02, 0.98, 0.02, 0.02], [2.9, 1.0, 0.26, 0.2], [2.55, 1.06, 0.52, 0.42], [2.0, 1.2, 0.7, 0.68], [1.3, 1.36, 0.78, 0.89], [0.4, 1.42, 0.8, 0.95], [-0.7, 1.44, 0.79, 0.94], [-1.5, 1.52, 0.7, 0.83], [-2.2, 1.7, 0.47, 0.58], [-2.9, 1.88, 0.28, 0.34], [-4.2, 2.0, 0.21, 0.24], [-6.0, 2.1, 0.16, 0.18], [-6.6, 2.14, 0.14, 0.16]], 72)), 0),
    plain(loft(fair([[1.15, 2.3, 0.05, 0.04], [0.85, 2.38, 0.32, 0.18], [0.1, 2.46, 0.46, 0.28], [-0.9, 2.46, 0.46, 0.28], [-1.7, 2.36, 0.32, 0.22], [-2.5, 2.16, 0.08, 0.1]], 36)), 0),
    // the tail: a ring with the small fan in it, a fin above, a wing with its end plates
    plain(new THREE.TorusGeometry(0.60, 0.13, 14, 44).scale(1, 1, 1.25).translate(-7.0, 2.3, 0), 2),
    plain(wing([[-7.05, 2.8], [-6.55, 2.72], [-7.35, 4.05], [-7.85, 4.05]], 0.09, [0, 0, 0]), 2), plain(wing([[-6.95, 1.75], [-7.3, 1.85], [-7.55, 1.2], [-7.3, 1.2]], 0.07, [0, 0, 0]), 2),
    plain(new THREE.BoxGeometry(0.52, 0.06, 2.5).translate(-5.35, 2.12, 0), 0), ...[-1, 1].map((s) => plain(wing([[-5.0, 1.85], [-5.55, 1.75], [-5.85, 2.62], [-5.5, 2.62]], 0.04, [0, 0, s * 1.27]), 0)),
    plain(new THREE.CylinderGeometry(0.58, 0.58, 0.12, 36).rotateX(Math.PI / 2).translate(-7.0, 2.3, 0), 3),
    // mast and hub
    plain(new THREE.CylinderGeometry(0.09, 0.15, 0.72, 16).translate(-0.05, 3.0, 0), 1), plain(new THREE.CylinderGeometry(0.24, 0.3, 0.14, 20).translate(-0.05, 3.32, 0), 1),
  ]
  for (const s of [-1, 1]) parts.push(plain(tube([[2.35, 0.46, s * 1.08], [2.1, 0.16, s * 1.08], [1.6, 0.06, s * 1.08], [0, 0.05, s * 1.08], [-1.75, 0.05, s * 1.08]], 0.055), 1), plain(new THREE.BoxGeometry(0.5, 0.03, 0.18).translate(0.75, 0.36, s * 0.98), 1))
  for (const x of [1.0, -0.95]) parts.push(plain(tube([[x, 0.06, 1.08], [x, 0.34, 0.92], [x, 0.56, 0.4], [x, 0.58, 0], [x, 0.56, -0.4], [x, 0.34, -0.92], [x, 0.06, -1.08]], 0.05), 1))
  return mergeGeometries(parts)!
}

export class Heli {
  root = new THREE.Group()
  /** what lies on whatever is below: its shadow, and rings on the water */
  under: THREE.Mesh
  x = PAD.x; z = PAD.z; y = 0; a = -Math.PI / 2
  vx = 0; vy = 0; vz = 0; turn = 0; pitch = 0; roll = 0
  driven = false
  knock = 0
  onKnock: ((hard: number) => void) | null = null
  /** told when the blades touch something, or when it comes down hard, on land or water: where, which way it is pushed, how fast that was */
  onBlow: ((what: 'blade' | 'land' | 'sea', x: number, y: number, z: number, nx: number, nz: number, hard: number) => void) | null = null
  /** nobody wants things to shake */
  still = false
  private nod = new Spring(26, 3.2, 0.32); private tip = new Spring(24, 3, 0.36); private sat = 0; private hush = 0
  rotor = rotor
  private air: Air
  private turns = { value: 0 }
  private wash: Record<string, THREE.IUniform>
  private look = this.a
  private eye = new THREE.Vector3()
  private fresh = true
  private wide = 0
  constructor(air: Air) {
    this.air = air; this.y = this.floor(this.x, this.z)
    const body = new THREE.Mesh(hull(), new THREE.ShaderMaterial({ uniforms: { ...sky }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide })); body.frustumCulled = false
    const disc = new THREE.Mesh(new THREE.CircleGeometry(5.1, 64).rotateX(-Math.PI / 2).translate(-0.05, 3.4, 0), new THREE.ShaderMaterial({ uniforms: { uDusk: sky.uDusk, turns: this.turns }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 p; void main() { p = position.xz + vec2( 0.05, 0.0 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform float turns, uDusk; varying vec2 p; void main() { float r = length( p ) / 5.1, a = atan( p.y, p.x ), blade = pow( abs( cos( 2.0 * ( a - turns ) ) ), 60.0 ) + 0.5 * pow( abs( cos( 2.0 * ( a - turns + 0.12 ) ) ), 22.0 );
        float o = ( 0.26 + 0.6 * blade ) * smoothstep( 0.03, 0.09, r ) * smoothstep( 1.0, 0.985, r ); vec3 c = mix( vec3( 0.075, 0.075, 0.085 ), vec3( 0.55, 0.42, 0.08 ), step( 0.93, r ) * step( r, 0.975 ) ); gl_FragColor = vec4( c * mix( 1.0, 0.45, uDusk ), o ); }` })); disc.renderOrder = 8
    const lamps: [number, number, number, number, number, number, number, number][] = [ // where, which colour, how big, how it blinks
      [-5.35, 2.15, 1.32, 0.1, 1.0, 0.35, 0.55, 0], [-5.35, 2.15, -1.32, 1.0, 0.08, 0.05, 0.55, 0], [-7.86, 4.05, 0, 1, 1, 1, 0.45, 0], [-0.9, 2.78, 0, 1.0, 0.07, 0.04, 1.3, 1], [-1.2, 0.5, 0, 1, 1, 1, 1.7, 2], [2.75, 0.78, 0, 1.0, 0.92, 0.75, 0.9, 0]]
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.slice(0, 3)), 3)); g.setAttribute('hue', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.slice(3, 6)), 3)); g.setAttribute('how', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.slice(6)), 2))
    const glow = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { t: sky.t, uDusk: sky.uDusk, tall: { value: 900 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec3 hue; attribute vec2 how; uniform float t, tall; varying vec3 c; void main() { float on = how.y < 0.5 ? 1.0 : how.y < 1.5 ? pow( max( 0.0, sin( t * 4.2 ) ), 8.0 ) * 1.6 : step( 0.94, fract( t * 0.9 ) ) + step( 0.94, fract( t * 0.9 + 0.12 ) ); c = hue * on; vec4 v = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * v; gl_Position.z -= 0.002 * gl_Position.w; gl_PointSize = clamp( tall * projectionMatrix[1][1] * how.x / max( 1.0, -v.z ), 3.0, 200.0 ); }',
      fragmentShader: 'uniform float uDusk; varying vec3 c; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( c * ( exp( -r * r * 60.0 ) * 2.4 + 0.30 * exp( -r * 5.0 ) * max( 0.0, 1.0 - r ) ) * mix( 0.5, 1.0, uDusk ), 1.0 ); }' }))
    glow.onBeforeRender = (q) => { glow.material.uniforms.tall.value = q.getRenderTarget()?.height ?? q.domElement.height }; glow.frustumCulled = false; glow.renderOrder = 9
    this.root.add(body, disc, glow); this.root.rotation.order = 'YZX'
    this.wash = { t: sky.t, low: { value: 0 }, wet: { value: 0 }, uDusk: sky.uDusk }
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(44, 44).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.wash, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform float t, low, wet, uDusk; varying vec2 p; ${NOISE} void main() { float r = length( p ), a = atan( p.y, p.x ), n = ns( vec2( a * 9.0, r * 0.5 - t * 5.0 ) ) * 0.6 + ns( vec2( a * 26.0, r * 1.1 - t * 8.0 ) ) * 0.4;
        float ring = smoothstep( 0.52, 0.80, n ) * smoothstep( 2.0, 7.0, r ) * smoothstep( 22.0, 9.0, r ), dark = 0.5 * exp( -dot( p, p ) / 14.0 ); gl_FragColor = wet > 0.5 ? vec4( mix( vec3( 0.75, 0.72, 0.74 ), vec3( 0.20, 0.20, 0.25 ), uDusk ), ring * 0.5 * low ) : vec4( 0.0, 0.0, 0.0, dark * low ); }` }))
    this.under.renderOrder = 5
    this.step(0, new Set())
  }
  /** forwards, in metres a second */
  get speed() { return this.vx * Math.cos(this.a) - this.vz * Math.sin(this.a) }
  /** the height of whatever is right below */
  private floor(x: number, z: number) { return Math.max(SEA + 0.5, this.air.level(x, z), ...[[0, 0], [1.6, 1], [1.6, -1], [-1.6, 1], [-1.6, -1]].map(([u, v]) => this.air.top(x + u, z + v))) }
  /** the highest thing the blades could touch */
  private round(x: number, z: number) { let h = 0; for (let k = 0; k < 8; k++) h = Math.max(h, this.air.top(x + Math.cos(k * 0.785) * 5.4, z + Math.sin(k * 0.785) * 5.4)); return h }
  take() { this.driven = true; this.fresh = true; this.look = this.a }
  /** Back on its pad for the next one. */
  leave() { this.driven = false; this.x = PAD.x; this.z = PAD.z; this.a = -Math.PI / 2; this.vx = this.vy = this.vz = this.turn = this.pitch = this.roll = this.knock = 0; this.nod.still(); this.tip.still(); this.y = this.floor(this.x, this.z); this.pose() }

  /** The tips of the blades touch something: sparks there, and it is thrown the other way. */
  private brush(x: number, z: number, hard: number) {
    if (!this.where(x, z)) return
    const { u, v } = this.at; this.hush = 0.22; const c = Math.cos(this.a), s = Math.sin(this.a), k = Math.min(1, 0.35 + hard / 26)
    this.vx -= u * 3.5 * k; this.vz -= v * 3.5 * k; this.nod.kick((c * u - s * v) * 1.1 * k); this.tip.kick(-(s * u + c * v) * 1.2 * k); this.turn += (s * u + c * v > 0 ? 1 : -1) * 0.9 * k
    this.knock = Math.max(this.knock, 0.35 + 0.65 * k); this.onKnock?.(this.knock); this.onBlow?.('blade', this.x + u * 5.1, this.y + 3.4, this.z + v * 5.1, -u, -v, hard)
  }
  /** Which way whatever the blades would touch is. */
  private where(x: number, z: number) {
    let u = 0, v = 0; for (let k = 0; k < 16; k++) { const a = k * 0.3927, c = Math.cos(a), s = Math.sin(a); if (this.air.top(x + c * 5.4, z + s * 5.4) >= this.y + 2.6) { u += c; v += s } }
    const l = Math.hypot(u, v); if (l < 0.3) return false
    this.at.u = u / l; this.at.v = v / l; return true
  }
  private readonly at = { u: 0, v: 0 }
  /** Set down on its pad again without getting out. */
  home() { const on = this.driven; this.leave(); if (on) this.take() }

  step(dt: number, keys: Set<string>) {
    this.turns.value = (this.turns.value + Math.min(dt, 0.05) * 17) % (Math.PI * 2)
    if (!this.driven) { this.pose(); return }
    const on = (k: string) => Number(keys.has(k)), go = on('w') - on('s') || reins.gas, way = on('a') - on('d') || reins.turn
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.02) {
      const h = Math.min(left, 0.02), low = this.floor(this.x, this.z), down = this.y <= low + 0.05
      // on the ground it first has to come up
      const lift = on('hand') - on('shift') || (down ? Math.max(0, reins.lift) : reins.lift) || (down && (go || way) ? 0.6 : 0), c = Math.cos(this.a), s = Math.sin(this.a), want = down ? 0 : go > 0 ? FAST : go < 0 ? -12 : 0
      const f = this.vx * c - this.vz * s, r = this.vx * s + this.vz * c, push = (want - f) * (go ? 0.55 : 0.75)
      const nf = f + THREE.MathUtils.clamp(push, -13, 10) * h, nr = r * Math.exp(-1.25 * h)
      this.vy += (lift * (lift > 0 ? 13 : 11) - this.vy) * Math.min(1, h * 1.9)
      this.turn += ((down ? 0 : way) * (1.15 - 0.4 * Math.min(1, Math.abs(f) / FAST)) - this.turn) * Math.min(1, h * 2.8); this.a += this.turn * h
      const c2 = Math.cos(this.a), s2 = Math.sin(this.a), k = 0.35 // the way it was going gives in to the way it points, slowly
      this.vx = (nf * c + nr * s) * (1 - k * h * 4) + (nf * c2 + nr * s2) * k * h * 4; this.vz = (-nf * s + nr * c) * (1 - k * h * 4) + (-nf * s2 + nr * c2) * k * h * 4
      // it may not leave the harbour: near the edge it is held back
      const x = this.x + this.vx * h, z = this.z + this.vz * h
      const free = (u: number, v: number) => over(u, v) && this.round(u, v) < this.y + 2.6 && this.floor(u, v) < this.y + 0.9
      if (free(x, z)) { this.x = x; this.z = z }
      else {
        const hard = Math.hypot(this.vx, this.vz)
        if (free(x, this.z)) { this.x = x; this.vz *= -0.2 } else if (free(this.x, z)) { this.z = z; this.vx *= -0.2 } else { this.vx *= -0.3; this.vz *= -0.3 }
        if (go && !on('shift') && this.round(x, z) < this.y + 16) this.vy = Math.max(this.vy, 6) // over a tree or a lamp it climbs by itself
        const lost = hard - Math.hypot(this.vx, this.vz), wall = over(x, z)
        if (wall && lost > 5) { this.knock = Math.min(1, lost / 25); this.onKnock?.(this.knock) }
        if (wall && this.hush < 0 && hard > 2.5 && this.round(x, z) >= this.y + 2.6) this.brush(x, z, hard)
      }
      // coming down beside something the blades would touch: one knock if it was fast, then it slides clear before it goes lower
      if (this.vy < 0 && this.round(this.x, this.z) >= this.y + this.vy * h + 2.6) {
        const y = this.y; this.y += this.vy * h
        if (this.where(this.x, this.z)) { const { u, v } = this.at, fell = -this.vy; if (fell > 4 && this.hush < 0) this.brush(this.x, this.z, fell); this.y = y; this.vy = Math.max(0, this.vy); const a = this.x - u * 2.6 * h, b = this.z - v * 2.6 * h; if (over(a, b) && this.floor(a, b) < this.y + 0.9) { this.x = a; this.z = b } } else this.y = y
      }
      this.y += this.vy * h
      const to = this.floor(this.x, this.z); if (this.y < to) {
        const fell = -this.vy, sea = to <= SEA + 0.51; this.y = to; this.vy = Math.max(0, this.vy)
        // hard: it sits down on its skids and comes up once more. The flying itself is kind, so this is as hard as it gets
        if (fell > 4 && this.sat <= 0) { this.sat = 0.7; this.knock = Math.min(0.6, fell / 18); this.onKnock?.(this.knock); this.vy = fell * 0.24; this.nod.kick((Math.abs(f) > 4 ? -0.05 : 0.02) * fell); this.tip.kick(0.03 * fell); this.onBlow?.(sea ? 'sea' : 'land', this.x, to, this.z, 0, 0, fell) }
        this.vx *= Math.exp(-3 * h); this.vz *= Math.exp(-3 * h) }
      this.sat -= h; this.hush -= h; this.nod.step(h); this.tip.step(h)
      if (this.y > HIGH) { this.y = HIGH; this.vy = Math.min(0, this.vy) }
      const still = down && !lift ? 0 : 1
      this.pitch += (still * THREE.MathUtils.clamp(0.0042 * f + 0.022 * push * (go ? 1 : 0.9), -0.30, 0.34) - this.pitch) * Math.min(1, h * 2.6)
      this.roll += (still * THREE.MathUtils.clamp(-this.turn * (0.10 + Math.abs(f) * 0.0125), -0.55, 0.55) - this.roll) * Math.min(1, h * 2.8)
    }
    this.knock *= Math.exp(-dt * 5); this.pose()
  }
  private pose() {
    const air = this.y - this.floor(this.x, this.z), sway = Math.min(1, air / 3), t = sky.t.value, wet = this.air.level(this.x, this.z) < 1.7 && this.air.top(this.x, this.z) < 1.7
    this.root.position.set(this.x, this.y + sway * 0.12 * Math.sin(t * 1.3), this.z)
    this.root.rotation.set(this.roll + this.tip.x + sway * 0.012 * Math.sin(t * 1.7), this.a, -this.pitch + this.nod.x + sway * 0.010 * Math.sin(t * 1.1 + 1))
    this.under.position.set(this.x, (wet ? SEA : this.floor(this.x, this.z)) + 0.12, this.z); this.wash.wet.value = wet ? 1 : 0; this.wash.low.value = THREE.MathUtils.smoothstep(air, wet ? 26 : 14, 1); this.under.visible = this.wash.low.value > 0.01
  }
  /** Behind it and above; dragging turns the view. */
  shot(dt: number, orbit: number, tilt: number) {
    let t = this.a - this.look; t = Math.atan2(Math.sin(t), Math.cos(t)); this.look += this.fresh ? t : t * Math.min(1, dt * 2.6)
    const b = this.look - orbit, v = Math.min(1, Math.abs(this.speed) / FAST), up = 4.7 + tilt * 13
    let far = 14.5 + v * 3; const at = () => [this.x - Math.cos(b) * far, this.z + Math.sin(b) * far]
    let [cx, cz] = at(); while (far > 6 && this.air.top(cx, cz) > this.y + up + 4) { far -= 1; [cx, cz] = at() }
    const y = Math.max(this.y + up, SEA + 1.6, this.air.top(cx, cz) + 1.2, this.air.level(cx, cz) + 1.2), to = new THREE.Vector3(cx, y, cz)
    if (this.fresh) this.eye.copy(to); else { this.eye.x += (cx - this.eye.x) * Math.min(1, dt * 12); this.eye.z += (cz - this.eye.z) * Math.min(1, dt * 12); this.eye.y += (y - this.eye.y) * Math.min(1, dt * 5) }
    this.wide += (v - this.wide) * Math.min(1, dt * 2); this.fresh = false
    const n = performance.now() * 0.001, j = this.still ? 0 : this.knock * 0.42 * Math.sin(n * 53), q = this.still ? 0 : this.knock * 0.3 * Math.sin(n * 41 + 1)
    return { p: [this.eye.x + Math.sin(b) * q, this.eye.y + j, this.eye.z + Math.cos(b) * q] as [number, number, number], t: [this.x + Math.cos(b) * 7, this.y + 2.2 + j - v * 0.8, this.z - Math.sin(b) * 7] as [number, number, number], fov: 52 + 12 * this.wide * this.wide }
  }
}

/** The sound of it: blades that beat the air, and the engine's thin whine over them. */
export function rotor(ctx: AudioContext, out: AudioNode) {
  const all = ctx.createGain(), now = ctx.currentTime, going: AudioScheduledSourceNode[] = []
  all.gain.setValueAtTime(0, now); all.gain.linearRampToValueAtTime(1, now + 1.4); all.connect(out)
  const osc = (type: OscillatorType, f: number) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); going.push(o); return o }, gain = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g }
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); let q = 0; for (let i = 0; i < len; i++) { q = q * 0.9 + (Math.random() * 2 - 1) * 0.1; d[i] = q * 3 }
  const wind = (f: number, w: number, v: number) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = gain(v); s.buffer = buf; s.loop = true; s.start(); going.push(s); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = w; s.connect(b).connect(g).connect(all); return { b, g } }
  const chop = wind(130, 0.8, 0.20), hiss = wind(620, 0.5, 0.035), beat = osc('sawtooth', 21), deep = gain(0.17), thin = gain(0.02); beat.connect(deep).connect(chop.g.gain); beat.connect(thin).connect(hiss.g.gain)
  const body = osc('triangle', 42), bg = gain(0.05); body.connect(bg).connect(all)
  const whine = osc('sine', 1180), wg = gain(0.0035); whine.connect(wg).connect(all)
  return {
    /** how hard it works, 0 to 1 */
    work(k: number) { const t = ctx.currentTime; beat.frequency.setTargetAtTime(20 + 2.5 * k, t, 0.4); chop.b.frequency.setTargetAtTime(120 + 70 * k, t, 0.3); hiss.g.gain.setTargetAtTime(0.03 + 0.06 * k, t, 0.4); whine.frequency.setTargetAtTime(1150 + 120 * k, t, 0.5) },
    stop() { const t = ctx.currentTime; all.gain.cancelScheduledValues(t); all.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => { for (const g of going) g.stop(); all.disconnect() }, 1200) },
  }
}

/** Ground for the streets further north, which the map of the harbour front does not reach: seen from the air there
 * would be water between the houses. Its heights are the ones the Peak uses. */
/** The main roads behind the front, traced from the scan: from up here their cars are only lamps, white coming and red going. */
const ROADS: [number, number][][] = [
  [[98, -108], [92, -245], [84, -382], [71, -465], [55, -593], [37, -731], [28, -887]], [[-215, -100], [-235, -245], [-256, -382], [-275, -492], [-298, -612], [-325, -713]],
  [[-112, -172], [-146, -291], [-178, -401], [-197, -474], [-201, -538]], [[463, -108], [546, -162], [656, -272], [784, -382]],
]
function streams(under: THREE.Texture) {
  const cars: { road: number; at: number; v: number; lane: number; way: number }[] = [], long = ROADS.map((r) => { const s = [0]; for (let i = 1; i < r.length; i++) s.push(s[i - 1] + Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1])); return s })
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  ROADS.forEach((_, road) => { const l = long[road].at(-1)!, wide = road === 3 ? 3 : 2; for (const way of [1, -1]) for (let q = 0; q < l; q += 9 + rnd() * 26) cars.push({ road, at: q, v: 9 + rnd() * 3, lane: 2.6 + Math.floor(rnd() * wide) * 3.2, way }) })
  const pos = new THREE.BufferAttribute(new Float32Array(cars.length * 3), 3), dir = new THREE.BufferAttribute(new Float32Array(cars.length * 2), 2), g = new THREE.BufferGeometry()
  g.setAttribute('position', pos.setUsage(THREE.DynamicDrawUsage)); g.setAttribute('dir', dir.setUsage(THREE.DynamicDrawUsage))
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...sky, uUnder: { value: under } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec2 dir; uniform sampler2D uUnder; uniform float uDusk; varying vec3 c; void main() { vec3 p = position; p.y = max( texture2D( uUnder, ( p.xz - vec2( -2760.0, -1360.0 ) ) / vec2( 4700.0, 3720.0 ) ).r * 255.0, 3.4 ) + 1.6; vec3 e = cameraPosition - p; float d = length( e ), to = dot( normalize( e.xz ), dir ); c = mix( vec3( 1.0, 0.05, 0.02 ) * 2.2, vec3( 1.0, 0.88, 0.68 ) * 3.0, smoothstep( -0.05, 0.12, to ) ) * smoothstep( 0.05, 0.5, uDusk ) * exp( -d / 1500.0 ) * smoothstep( 30.0, 90.0, d ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); gl_Position.z -= 0.0004 * gl_Position.w; gl_PointSize = clamp( 4400.0 / d, 3.0, 34.0 ); }',
    fragmentShader: 'varying vec3 c; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( c * ( exp( -r * r * 16.0 ) + 0.14 * exp( -r * r * 2.5 ) ) * step( r, 1.0 ), 1.0 ); }' }))
  p.frustumCulled = false; p.renderOrder = 5; let was = performance.now()
  p.onBeforeRender = () => {
    const now = performance.now(), dt = Math.min((now - was) / 1000, 0.1); was = now
    cars.forEach((q, n) => {
      const r = ROADS[q.road], s = long[q.road], l = s.at(-1)!; q.at = (q.at + q.v * dt) % l; const a = q.way > 0 ? q.at : l - q.at; let i = 1; while (i < s.length - 1 && s[i] < a) i++
      const k = (a - s[i - 1]) / (s[i] - s[i - 1]), dx = ((r[i][0] - r[i - 1][0]) / (s[i] - s[i - 1])) * q.way, dz = ((r[i][1] - r[i - 1][1]) / (s[i] - s[i - 1])) * q.way
      pos.setXYZ(n, r[i - 1][0] + (r[i][0] - r[i - 1][0]) * k + dz * q.lane, 0, r[i - 1][1] + (r[i][1] - r[i - 1][1]) * k - dx * q.lane); dir.setXY(n, dx, dz)
    })
    pos.needsUpdate = dir.needsUpdate = true
  }
  return p
}
export async function hinterland(land_: { value: THREE.Texture }) {
  const u = await new THREE.TextureLoader().loadAsync('/city/peak/under.png'); u.flipY = false; u.generateMipmaps = false; u.minFilter = THREE.LinearFilter; u.needsUpdate = true; land_.value = u
  const land = (x: number, z: number, w: number, d: number) => { const g = new THREE.PlaneGeometry(w, d, w / 15, d / 15).rotateX(-Math.PI / 2).translate(x + w / 2, 0, z + d / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return g }
  const g = mergeGeometries([land(-560, -1357, 1500, 1248), land(-2745, 690, 4500, 1650)])!
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...sky, uUnder: { value: u } },
    vertexShader: 'uniform sampler2D uUnder; varying vec3 w; varying float on; void main() { vec4 q = modelMatrix * vec4( position, 1.0 ); vec2 k = texture2D( uUnder, ( q.xz - vec2( -2760.0, -1360.0 ) ) / vec2( 4700.0, 3720.0 ) ).rg; on = k.g; q.y = max( k.r * 255.0 - 1.7, 2.4 ); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `uniform sampler2D uUnder; varying vec3 w; varying float on; float dry( float x, float z ) { return texture2D( uUnder, ( w.xz + vec2( x, z ) - vec2( -2760.0, -1360.0 ) ) / vec2( 4700.0, 3720.0 ) ).g; } ${NOISE} ${DAYLIGHT} void main() { if ( on < 0.4 || ( w.x > -575.0 && w.x < -480.0 && w.z > 960.0 && w.z < 1185.0 ) || ( w.x > 505.0 && w.z > -520.0 && w.z < ( w.x > 700.0 ? 0.0 : -60.0 ) && 0.674 * ( w.x - 848.6 ) + 0.739 * ( w.z + 410.6 ) > mix( 5.45, 6.5, step( 700.0, w.x ) ) && 0.794 * ( w.x - 584.0 ) + 0.608 * ( w.z + 163.0 ) > 1.6 ) ) discard; /* a breakwater */ float n = ns( w.xz * 0.35 ) * 0.5 + ns( w.xz * 1.7 ) * 0.5, night = smoothstep( 0.12, 0.6, uDusk ), wood = smoothstep( 16.0, 34.0, w.y + 9.0 * ( ns( w.xz * 0.03 ) - 0.5 ) );
      vec3 a = mix( vec3( 0.075, 0.072, 0.075 ) * ( 0.7 + 0.6 * n ), vec3( 0.016, 0.026, 0.012 ) * ( 0.35 + 1.3 * ns( w.xz * 0.11 ) * ( 0.6 + 0.8 * n ) ), wood );
      // streets, a lamp every thirty metres; from high up only their light
      vec2 g = mat2( 0.985, 0.174, -0.174, 0.985 ) * w.xz + 46.0 * vec2( ns( w.zx * 0.006 ), ns( w.xz * 0.005 ) ), s = abs( fract( g / vec2( 47.0, 78.0 ) ) - 0.5 ) * vec2( 47.0, 78.0 ), px = fwidth( g ); float wide = 3.6, far = smoothstep( 250.0, 900.0, distance( w, cameraPosition ) ), run = max( smoothstep( wide + px.x, wide - px.x, s.x ), smoothstep( wide + px.y, wide - px.y, s.y ) ); run = mix( run, 0.16, far );
      // no streets on piers and breakwaters: they start a little way in from the water
      float in_ = w.z > 300.0 ? smoothstep( 0.5, 0.95, min( min( dry( 46.0, 0.0 ), dry( -46.0, 0.0 ) ), min( dry( 0.0, 46.0 ), dry( 0.0, -46.0 ) ) ) ) : 1.0; run *= in_; a = mix( vec3( 0.105, 0.098, 0.088 ) * ( 0.6 + 0.8 * n ), a, in_ );
      vec2 lamp = s.x < s.y ? vec2( s.x, ( fract( g.y / 30.0 ) - 0.5 ) * 30.0 ) : vec2( ( fract( g.x / 30.0 ) - 0.5 ) * 30.0, s.y ); float pool = mix( exp( -dot( lamp, lamp ) / 70.0 ), 0.32, smoothstep( 2.0, 9.0, max( px.x, px.y ) ) );
      vec3 o = a * heaven( vec3( 0.0, 1.0, 0.0 ) ) * 0.8 + vec3( 1.0, 0.60, 0.30 ) * night * ( 1.0 - wood ) * ( 0.012 + run * ( 0.03 + 0.30 * pool ) * ( 0.4 + 1.2 * ns( w.xz * 0.011 ) ) ); gl_FragColor = vec4( air( o, w ), 1.0 ); }` }))
  m.frustumCulled = false; m.add(streams(u)); return m
}
