import * as THREE from 'three'
import type { Kind } from '../city/impact'
import { BUS_AXLES, MINI_AXLES, TAXI_AXLES, Traffic, wheelOf, words } from '../traffic'
import { AXLES, coupe, TRACK, WHEEL, wheel } from './coupe'
import { SHED } from './build'
import { type Game, OTHERS } from './game'
import { HEAD, LAMP, paint, VIEW } from './shade'
import { inTunnel, LONG, N, put, UP, W, wrap } from './track'
import { orderAt } from '../placing'

/** Everything on wheels: five coupes, the run of the visitor's own best as a ghost, and the city's taxis and buses, each kind drawn at one go. */

const DOT = LONG / N, KINDS: Kind[] = ['taxi', 'minibus', 'bus']
const SPEC: Record<Kind, { axles: number[]; r: number; track: number; w: number; lamp: [number, number]; tail: [number, number]; long: number }> = {
  bus: { axles: BUS_AXLES, r: 0.48, track: 1.08, w: 0.3, lamp: [0.93, 0.85], tail: [1.0, 1.43], long: 12.1 },
  minibus: { axles: MINI_AXLES, r: 0.38, track: 0.88, w: 0.22, lamp: [0.78, 0.885], tail: [0.88, 1.02], long: 7.1 },
  taxi: { axles: TAXI_AXLES, r: 0.31, track: 0.725, w: 0.19, lamp: [0.57, 0.69], tail: [0.62, 0.77], long: 4.75 },
}
/** the visitor's is silver; the others each have their own */
export const COATS = ['#9fabb9', '#0b0d12', '#1243c4', '#f0a800', '#7a1fc2'], GLOWS = ['#19c8ff', '#ff2448', '#2f6bff', '#ff8a12', '#c23cff']

const VERT = `attribute vec3 color, surf, aCoat, aNeon; attribute vec2 flag, aCar; attribute vec4 aLamp; varying vec3 w, n, c, s, o, neon; varying vec4 lamp; varying vec2 u; varying float lampy, kind;
  void main() { vec4 p = modelMatrix * instanceMatrix * vec4( position, 1.0 ); w = p.xyz; n = mat3( instanceMatrix ) * normal; o = position; kind = flag.x; c = abs( flag.x - 1.0 ) < 0.1 ? color * aCoat : color; s = surf; u = uv; u.y -= flag.y * aCar.x; lampy = abs( flag.x - 2.0 ) < 0.1 ? aCar.y : 1.0; lamp = aLamp; neon = aNeon; ${VIEW} }`
const FRAG = `uniform sampler2D map; varying vec3 w, n, c, s, o, neon; varying vec4 lamp; varying vec2 u; varying float lampy, kind;
  void main() {
    vec3 N = normalize( n ), E = normalize( cameraPosition - w ); bool back = dot( N, E ) < -0.02, coat = abs( kind - 1.0 ) < 0.2; if ( dot( N, E ) < 0.0 ) N = -N; float dist = distance( w, cameraPosition );
    #ifdef COUPE
      // the holes the wheels stand in, and the lines between door, bonnet and wing
      if ( coat ) { vec2 a = vec2( o.x - ( o.x > 0.0 ? ${AXLES[0]} : ${AXLES[1]} ), o.y - ${WHEEL} ); if ( abs( o.z ) > 0.62 && length( a ) < 0.385 ) discard; if ( back ) { gl_FragColor = vec4( air( vec3( 0.004 ), w ), 1.0 ); return; } }
      float gap = 0.0; if ( coat && dist < 16.0 ) { float q = abs( o.z ) > 0.70 && o.y > 0.24 && o.y < 0.82 ? min( abs( o.x - 0.72 - ( o.y - 0.5 ) * 0.12 ), abs( o.x + 0.52 - ( o.y - 0.5 ) * 0.35 ) ) : o.y > 0.6 && o.x > 0.95 && o.x < 1.9 ? abs( abs( o.z ) - 0.62 ) : 1.0; gap = smoothstep( 0.012, 0.004, q ); }
      // rain that stands on the paint in beads and runs
      if ( coat || kind > 2.5 ) { vec2 g = ( abs( N.y ) > 0.5 ? o.xz : o.xy ) * 26.0; g.x += t * ( abs( N.y ) > 0.5 ? 1.4 : 0.8 ); vec2 id = floor( g ), f = fract( g ) - 0.5; float b = h2( id ); vec2 q = f - ( vec2( h2( id + 7.0 ), h2( id + 13.0 ) ) - 0.5 ) * 0.5; float l = length( q ) / ( 0.12 + 0.26 * b ); N = normalize( N + vec3( q.x, 0.0, q.y ) * 1.1 * step( l, 1.0 ) * step( 0.42, b ) * smoothstep( 0.42, 0.12, max( fwidth( g.y ), 0.0 ) + dist * 0.01 ) ); }
    #endif
    vec3 a = c * texture2D( map, u ).rgb; vec3 r = reflect( -E, N ); float ndv = max( dot( N, E ), 0.0 ), f = 0.045 + 0.955 * pow( max( 1.0 - ndv, 0.0 ), 5.0 ), gloss = 1.0 - smoothstep( 0.12, 0.7, s.x );
    if ( coat ) f = max( f, 0.16 + 0.6 * pow( max( 1.0 - ndv, 0.0 ), 3.0 ) );
    float len = length( lamp.xyz ); vec3 L = lamp.xyz / len, amber = mix( vec3( 1.0, 0.60, 0.27 ), vec3( 1.0, 0.72, 0.42 ), lamp.w ); float fall = mix( 95.0 / ( len * len + 22.0 ), 1.0, lamp.w );
    vec3 low = vec3( 0.050, 0.055, 0.088 ), lit = low * ( 0.65 + 0.5 * N.y ) + amber * fall * max( dot( N, L ) * 0.8 + 0.2, 0.0 ) * 0.85 + neon * ( 0.45 + 0.3 * N.y );
    vec3 q = a * lit * ( 1.0 - 0.45 * s.y );
    // what it mirrors: the cloud, the windows of the town low down on both sides, the lamp above, the wet road below
    float wall = smoothstep( 0.42, 0.10, abs( r.y - 0.08 ) ) * step( -0.02, r.y ); vec2 g = vec2( atan( r.x, r.z ) * 26.0 + dot( w.xz, vec2( 0.12 ) ), r.y * 34.0 ); vec2 gw = fwidth( g ), gf = abs( fract( g ) - 0.5 ); float win = mix( step( 0.70, h2( floor( g ) ) ) * smoothstep( 0.44, 0.30, gf.x ) * smoothstep( 0.40, 0.25, gf.y ), 0.16, smoothstep( 0.25, 0.9, max( gw.x, gw.y ) ) ) * wall * ( 1.0 - lamp.w );
    vec3 sky = haze( vec3( r.x, abs( r.y ), r.z ) ) * 1.5 + win * mix( vec3( 1.0, 0.62, 0.34 ), vec3( 0.5, 0.75, 1.0 ), h2( floor( g ) + 3.0 ) ) * 0.42 * ( 1.0 - 0.8 * smoothstep( 0.4, 0.9, abs( N.y ) ) ) + neon * ( 0.45 + 0.8 * wall ) + lamp.w * amber * ( 0.20 + 1.7 * smoothstep( 0.90, 0.97, abs( r.y ) ) );
    if ( r.y < 0.0 ) sky = low * 0.5 + ( neon + amber * fall * 0.25 ) * 0.5 * exp( r.y * 3.0 );
    float glint = pow( max( dot( r, L ), 0.0 ), mix( 260.0, 14.0, s.x ) ) * fall * mix( 10.0, 0.4, smoothstep( 0.1, 0.6, s.x ) ) * ( 1.0 - lamp.w );
    q += ( sky + amber * glint ) * mix( vec3( f ), a * 0.8 + f * 0.4, s.y ) * gloss;
    #ifdef COUPE
      q *= 1.0 - 0.85 * gap; if ( coat ) q *= 0.35 + 0.65 * smoothstep( 0.10, 0.42, o.y );
    #endif
    q += c * s.z * lampy;
    gl_FragColor = vec4( air( q, w ), 1.0 );
  }`

interface Set_ { body: THREE.InstancedMesh; glass?: THREE.InstancedMesh; wheels: THREE.InstancedMesh; lamp: THREE.InstancedBufferAttribute; neon: THREE.InstancedBufferAttribute; car: THREE.InstancedBufferAttribute; wLamp: THREE.InstancedBufferAttribute; wNeon: THREE.InstancedBufferAttribute }
const OVER = new THREE.Matrix4().makeRotationY(Math.PI)
export const white = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t }

export class Fleet {
  root = new THREE.Group()
  private sets!: Record<Kind, Set_>; private own!: Set_
  private ghost!: THREE.Mesh
  private halo!: THREE.InstancedMesh; private pool!: THREE.InstancedMesh
  private hTint!: THREE.InstancedBufferAttribute; private pTint!: THREE.InstancedBufferAttribute
  private M = new THREE.Matrix4(); private T = new THREE.Matrix4(); private X = new THREE.Vector3(); private Y = new THREE.Vector3(); private Z = new THREE.Vector3(); private P = { x: 0, z: 0, y: 0, a: 0 }
  private L = new THREE.Vector4(); private C = new THREE.Vector3(); private rolled = new Float32Array(OTHERS + 1 + 16)
  /** where each coupe stands in this picture, for the camera, the spray and the lamps: the visitor first */
  readonly at = Array.from({ length: OTHERS + 1 }, () => new THREE.Matrix4())
  /** the light that falls on the visitor's car */
  readonly mine = new THREE.Color()

  static async make() {
    const f = new Fleet(), models = await Traffic.models([...KINDS]), map = words()
    const add = <T extends THREE.Object3D>(o: T) => { o.frustumCulled = false; f.root.add(o); return o }
    const kit = (n: number, wheels: number, body: THREE.BufferGeometry, wheelG: THREE.BufferGeometry, tex: THREE.Texture, coats: THREE.Color[], own: boolean, glass?: THREE.BufferGeometry): Set_ => {
      const mat = paint({ vertex: VERT, fragment: FRAG, uniforms: { map: { value: tex } }, more: { side: THREE.DoubleSide, defines: own ? { COUPE: 1 } : {} } }), flat = paint({ vertex: VERT, fragment: FRAG, uniforms: { map: { value: tex } }, more: { side: THREE.DoubleSide } })
      const at = (g: THREE.BufferGeometry, m: number) => { const a = (k: string, s: number) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(m * s), s); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q }; return { coat: a('aCoat', 3), car: a('aCar', 2), lamp: a('aLamp', 4), neon: a('aNeon', 3) } }
      const b = at(body, n), w = at(wheelG, n * wheels); for (let i = 0; i < n; i++) { const c = coats[i % coats.length]; b.coat.setXYZ(i, c.r, c.g, c.b); b.car.setXY(i, i % 6, 0.3) }
      const inst = (g: THREE.BufferGeometry, m: THREE.Material, k: number) => { const q = new THREE.InstancedMesh(g, m, k); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.renderOrder = 3; return add(q) }
      const out: Set_ = { body: inst(body, mat, n), wheels: inst(wheelG, flat, n * wheels), lamp: b.lamp, neon: b.neon, car: b.car, wLamp: w.lamp, wNeon: w.neon }
      if (glass) { out.glass = inst(glass, paint({ vertex: `varying vec3 w, n; void main() { w = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz; n = mat3( instanceMatrix ) * normal; ${VIEW} }`, fragment: 'varying vec3 w, n; void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); vec3 r = reflect( -E, N ); float f = 0.06 + 0.94 * pow( max( 1.0 - abs( dot( N, E ) ), 0.0 ), 5.0 ); gl_FragColor = vec4( air( haze( vec3( r.x, abs( r.y ), r.z ) ) * f * 2.0, w ), 0.35 ); }', more: { transparent: true, depthWrite: false } }), n); out.glass.renderOrder = 2.1e5 }
      return out
    }
    const taxi = ['#b00f16', '#b00f16', '#0d5a35'].map((c) => new THREE.Color(c)), count: Record<Kind, number> = { taxi: 10, minibus: 3, bus: 3 }
    f.sets = {} as Record<Kind, Set_>
    for (const k of KINDS) { const s = SPEC[k]; f.sets[k] = kit(count[k], s.axles.length * 2, models[k].body.build(), wheelOf(k, s.r, s.w), map, taxi, false, models[k].glass.build()) }
    const plain = white(), body = coupe(); f.own = kit(OTHERS + 1, 4, body, wheel(), plain, COATS.map((c) => new THREE.Color(c)), true)
    // the ghost: the same shape, only its edges
    f.ghost = add(new THREE.Mesh(body, paint({ vertex: `varying vec3 w, n; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = mat3( modelMatrix ) * normal; ${VIEW} }`, fragment: 'varying vec3 w, n; void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); float d = distance( w, cameraPosition ), f = pow( max( 1.0 - abs( dot( N, E ) ), 0.0 ), 2.2 ); gl_FragColor = vec4( vec3( 0.35, 0.95, 1.0 ) * ( 0.05 + 0.75 * f ) * smoothstep( 3.0, 9.0, d ) * ( 0.8 + 0.2 * sin( w.y * 40.0 - t * 5.0 ) ), 1.0 ); }', more: { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } })))
    f.ghost.matrixAutoUpdate = false; f.ghost.visible = false; f.ghost.renderOrder = 2.2e5
    const n = OTHERS + 1 + 16, quad = () => new THREE.PlaneGeometry(2, 2)
    const lit = (g: THREE.BufferGeometry, m: number, flat: boolean) => {
      const t = new THREE.InstancedBufferAttribute(new Float32Array(m * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('tint', t)
      const q = add(new THREE.InstancedMesh(g, paint({ vertex: flat
        ? `attribute vec4 tint; varying vec2 q; varying vec4 k; varying vec3 w; void main() { q = position.xz; k = tint; w = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz; ${VIEW} }`
        : 'attribute vec4 tint; varying vec2 q; varying vec4 k; void main() { q = position.xy; vec4 c = modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); vec3 ahead = normalize( ( instanceMatrix * vec4( 1.0, 0.0, 0.0, 0.0 ) ).xyz ), e = cameraPosition - c.xyz; float d = length( e ), f = dot( ahead, e / d ); k = vec4( tint.rgb * smoothstep( -0.05, 0.45, f ), tint.w ); vec4 v = viewMatrix * c; v.xy += position.xy * tint.w * ( 0.28 + 0.72 * smoothstep( 4.0, 30.0, d ) + d * 0.012 ); v.xyz *= 1.0 - 0.25 / max( d, 1.0 ); gl_Position = projectionMatrix * v; }',
      fragment: flat ? 'varying vec2 q; varying vec4 k; varying vec3 w; void main() { float r = length( q ), a = pow( max( 0.0, 1.0 - r ), 1.6 ); gl_FragColor = vec4( k.rgb * a, k.a * smoothstep( 1.0, 0.45, r ) ); }'
        : 'varying vec2 q; varying vec4 k; void main() { float r = length( q ); gl_FragColor = vec4( k.rgb * ( exp( -r * r * 55.0 ) * 1.5 + 0.22 * exp( -r * 5.5 ) ) * smoothstep( 1.0, 0.6, r ), 0.0 ); }',
      more: { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: flat, polygonOffsetFactor: -2, polygonOffsetUnits: -30 } }), m)); q.renderOrder = flat ? 1.9e5 : 2.3e5; return [q, t] as const
    }
    ;[f.halo, f.hTint] = lit(quad(), n * 4, false); [f.pool, f.pTint] = lit(quad().rotateX(-Math.PI / 2), n * 3, true)
    return f
  }

  /** the nearest lamp's way from here, and what the signs shed */
  private light(s: number, x: number, y: number, z: number) {
    const i = wrap(Math.round(s)), j = Math.round((i * DOT) / LAMP), q = (j * LAMP) / DOT, side = j % 2 ? -1 : 1, p = put(q, side * (W[wrap(Math.round(q))] - 2.2)); this.L.set(p.x - x, p.y + HEAD - y - 0.6, p.z - z, inTunnel(i) ? 1 : 0); if (this.L.w) this.L.set(0, 6, 0, 1)
    this.C.set(SHED[i * 3], SHED[i * 3 + 1], SHED[i * 3 + 2])
  }
  private frame(x: number, y: number, z: number, a: number, up: number, roll: number, pitch: number) {
    const { X, Y, Z } = this; X.set(Math.cos(a), up + pitch, -Math.sin(a)).normalize(); Z.set(Math.sin(a), -roll, Math.cos(a)).normalize(); Y.crossVectors(Z, X).normalize(); Z.crossVectors(X, Y); return this.M.makeBasis(X, Y, Z).setPosition(x, y, z)
  }
  private one(k: Set_, i: number, s: number, brake: number, steer: number, turned: number, axles: number[], r: number, track: number, face: number) {
    const { M, T, L, C } = this; k.body.setMatrixAt(i, M); k.glass?.setMatrixAt(i, M); k.car.setY(i, brake); this.light(s, M.elements[12], M.elements[13], M.elements[14]); k.lamp.setXYZW(i, L.x, L.y, L.z, L.w); k.neon.setXYZ(i, C.x, C.y, C.z)
    axles.forEach((x, a) => [-1, 1].forEach((side, b) => { const j = (i * axles.length + a) * 2 + b; T.makeRotationZ(-turned * (side * face < 0 ? 1 : 1)); if (side * face < 0) T.premultiply(OVER); if (steer && !a) T.premultiply(this.S.makeRotationY(steer)); T.setPosition(x, r, side * track).premultiply(M); k.wheels.setMatrixAt(j, T); k.wLamp.setXYZW(j, L.x, L.y, L.z, L.w); k.wNeon.setXYZ(j, C.x, C.y, C.z) }))
  }
  private S = new THREE.Matrix4()
  private lamps(i: number, long: number, lamp: [number, number], tail: [number, number], brake: number, glow: THREE.Color | null, me: boolean) {
    const { M, T } = this, h = long / 2
    for (let k = 0; k < 4; k++) { const f = k < 2, s = k % 2 ? 1 : -1, l = f ? lamp : tail; T.makeRotationY(f ? 0 : Math.PI).setPosition(f ? h : -h, l[1], s * l[0]).premultiply(M); this.halo.setMatrixAt(i * 4 + k, T); if (f) this.hTint.setXYZW(i * 4 + k, 1.9, 2.0, 2.2, 1.7); else this.hTint.setXYZW(i * 4 + k, 0.6 + 1.7 * brake, 0.03 + 0.05 * brake, 0.02, 0.7 + 0.8 * brake) }
    const put = (k: number, x: number, w: number, d: number, r: number, g: number, b: number, a: number, y: number) => { T.makeScale(w, 1, d).setPosition(x, y, 0).premultiply(this.low); this.pool.setMatrixAt(i * 3 + k, T); this.pTint.setXYZW(i * 3 + k, r, g, b, a) }
    put(0, 0, h * 1.12, 1.25 + lamp[0] * 0.35, glow ? glow.r * 0.16 : 0, glow ? glow.g * 0.16 : 0, glow ? glow.b * 0.16 : 0, 0.82, 0.03)
    if (me) put(1, 0, h * 1.5, 2.3, glow!.r * 0.30, glow!.g * 0.30, glow!.b * 0.30, 0, 0.04); else put(1, h + 7, 9, 3.6, 0.42, 0.45, 0.5, 0, 0.05)
    put(2, -h - 1.2, 2.6, 1.5, 0.05 + 0.26 * brake, 0.003 + 0.01 * brake, 0.002, 0, 0.055)
  }
  /** the car's place on the road, as flat as the road is: light on the ground does not lean with the car */
  private low = new THREE.Matrix4()
  private glow = GLOWS.map((c) => new THREE.Color(c))

  /** Put everything where the race has it now. */
  step(g: Game, dt: number, cam: THREE.Vector3, ghost: { x: number; z: number; a: number; y: number; up: number } | null) {
    const { P } = this
    g.cars.forEach((c, i) => {
      g.shown(i, P); this.rolled[i] += (c.v * dt * (c.loose > 0.5 && g.phase !== 'grid' ? 1.12 : 1)) / WHEEL
      const up = c.at.up * Math.cos(P.a - c.at.a); this.low.copy(this.frame(P.x, P.y, P.z, P.a, up, 0, 0)); const m = this.frame(P.x, P.y + 0.015, P.z, P.a, up, c.roll, c.pitch); this.at[i].copy(m)
      const brake = 0.55 + 1.5 * c.braking; this.one(this.own, i, c.at.s, brake, c.steer * (0.42 - 0.2 * Math.min(1, c.v / 40)) - Math.max(-0.5, Math.min(0.5, c.drift * 0.55)), this.rolled[i] % (Math.PI * 2), AXLES, WHEEL, TRACK, 1); this.lamps(i, 4.4, [0.62, 0.55], [0.62, 0.79], c.braking, this.glow[i], !i)
      if (!i) this.mine.setRGB(this.C.x, this.C.y, this.C.z)
    })
    const n: Record<Kind, number> = { taxi: 0, minibus: 0, bus: 0 }
    g.movers.forEach((q, j) => {
      const i = g.cars.length + j, s = SPEC[q.kind], k = n[q.kind]++; g.seen(q, P); this.rolled[i] += (q.v * dt) / s.r
      this.low.copy(this.frame(P.x, P.y, P.z, P.a, UP[wrap(Math.round(q.s))], 0, 0)); this.frame(P.x, P.y + 0.02, P.z, P.a, UP[wrap(Math.round(q.s))], q.vo * 0.012, 0); this.one(this.sets[q.kind], k, q.s, 0.35 + 1.2 * Math.max(q.braking, q.hurt > 0 ? 1 : 0), 0, this.rolled[i] % (Math.PI * 2), s.axles, s.r, s.track, 1); this.lamps(i, s.long, s.lamp, s.tail, Math.max(q.braking, q.hurt > 0 ? 1 : 0), null, false)
    })
    for (const k of KINDS) { const s = this.sets[k]; s.body.count = s.glass!.count = n[k]; s.wheels.count = n[k] * SPEC[k].axles.length * 2 }
    for (const s of [this.own, ...KINDS.map((k) => this.sets[k])]) { for (const m of [s.body, s.wheels, s.glass]) if (m) m.instanceMatrix.needsUpdate = true; for (const a of [s.lamp, s.neon, s.car, s.wLamp, s.wNeon]) a.needsUpdate = true }
    this.halo.count = (g.cars.length + g.movers.length) * 4; this.pool.count = (g.cars.length + g.movers.length) * 3
    for (const m of [this.halo, this.pool]) m.instanceMatrix.needsUpdate = true; this.hTint.needsUpdate = this.pTint.needsUpdate = true
    this.ghost.visible = !!ghost; if (ghost) { this.ghost.matrix.copy(this.frame(ghost.x, ghost.y + 0.02, ghost.z, ghost.a, ghost.up, 0, 0)); this.ghost.matrixWorldNeedsUpdate = true }
    void cam; void orderAt
  }
  /** the visitor's car is not in the way of a camera that sits on its bonnet */
  hood(on: boolean) { void on }
}
