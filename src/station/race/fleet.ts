import * as THREE from 'three'
import { projects } from '../../data/content'
import type { Kind } from '../city/impact'
import { BUS_AXLES, MINI_AXLES, TAXI_AXLES, Traffic, wheelOf, words } from '../traffic'
import { FRAG as COAT, VERT as SKIN, WHEEL_FRAG, WHEELS } from './coat'
import { AXLES, coupe, SHAPES, TRACK, WHEEL, wheel } from './coupe'
import { type Mirror, mirror, type Probes } from './probes'
import { SHED } from './build'
import { OTHERS } from './game'
import { ADD, HEAD, LAMP, night, OVER as VEIL, paint, VIEW } from './shade'
import { inTunnel, LONG, N, put, UP, W, wrap } from './track'

/** Everything on wheels: five coupes, the run of the visitor's own best as a ghost, and the city's taxis and buses, each kind drawn at one go. */

/** how many of each kind there can be */
const COUNT: Record<Kind, number> = { taxi: 14, minibus: 5, bus: 4 }, MOST = 23
const DOT = LONG / N, KINDS: Kind[] = ['taxi', 'minibus', 'bus']
const SPEC: Record<Kind, { axles: number[]; r: number; track: number; w: number; lamp: [number, number]; tail: [number, number]; long: number }> = {
  bus: { axles: BUS_AXLES, r: 0.48, track: 1.08, w: 0.3, lamp: [0.93, 0.85], tail: [1.0, 1.43], long: 12.1 },
  minibus: { axles: MINI_AXLES, r: 0.38, track: 0.88, w: 0.22, lamp: [0.78, 0.885], tail: [0.88, 1.02], long: 7.1 },
  taxi: { axles: TAXI_AXLES, r: 0.31, track: 0.725, w: 0.19, lamp: [0.57, 0.69], tail: [0.62, 0.77], long: 4.75 },
}
/** Five cars, five shapes (coupe.ts): paint, how it looks edge on, the second colour, the light underneath, and the rims. The visitor's is copper. */
export const LOOKS = [
  { coat: '#a82602', sheen: '#ff8a2a', second: '#e8c14a', under: '#12b9ff', rim: '#c9ced6' }, { coat: '#07090d', sheen: '#3a4a66', second: '#ff1f3d', under: '#ff1838', rim: '#3a3d44' },
  { coat: '#0a35b8', sheen: '#38a6ff', second: '#e9edf5', under: '#2f55ff', rim: '#d9b25a' }, { coat: '#c9cfd8', sheen: '#ffffff', second: '#0b0d12', under: '#ffb14a', rim: '#1a1c20' }, { coat: '#5a10a8', sheen: '#ff4fd0', second: '#c8ff2e', under: '#d02cff', rim: '#e8eaf0' },
]
/** where their lamps are: to the side and how high, in front and behind */
const LIGHTS: [[number, number], [number, number]][] = [[[0.63, 0.60], [0.60, 0.775]], [[0.63, 0.50], [0.62, 0.765]], [[0.665, 0.60], [0.52, 0.715]], [[0.625, 0.675], [0.60, 0.765]], [[0.625, 0.645], [0.64, 0.80]]]
/** half as long, and the pipes: to the side, one or two */
const HALVES = SHAPES.map((q) => [q.hull[q.hull.length - 1][0] + q.bulge, q.hull[0][0] - q.bulge]), PIPES = SHAPES.map((q) => (q.wing === 'lip' ? [0.36, 0.49, -0.36, -0.49] : [0.50, -0.50])), FLAMES = PIPES.reduce((a, p) => a + p.length, 0)
/** What has to be known of a car or a taxi to draw it: the race itself, or a piece of it kept for later (take.ts). */
export interface Actor { v: number; loose: number; steer: number; drift: number; roll: number; pitch: number; braking: number; /** 0 to 1: the bottle is open */ boost: number; /** metres off the road */ high: number; at: { s: number; i: number; a: number; up: number } }
export interface Extra { kind: Kind; s: number; v: number; vo: number; braking: number; hurt: number; /** which side it is about to go to: 1 left, -1 right */ blink: number }
type Place_ = { x: number; z: number; y: number; a: number }
export interface Cast { phase: string; cars: Actor[]; movers: Extra[]; shown(i: number, o: Place_): Place_; seen(i: number, o: Place_): Place_ }

const VERT = `attribute vec3 color, surf, aCoat, aNeon; attribute vec2 flag, aCar; attribute vec4 aLamp; varying vec3 w, n, c, s, o, neon; varying vec4 lamp; varying vec2 u; varying float lampy, kind;
  void main() { vec4 p = modelMatrix * instanceMatrix * vec4( position, 1.0 ); w = p.xyz; n = mat3( instanceMatrix ) * normal; o = position; kind = flag.x; c = abs( flag.x - 1.0 ) < 0.1 ? color * aCoat : color; s = surf; u = uv; u.y -= flag.y * aCar.x; lampy = abs( flag.x - 2.0 ) < 0.1 ? aCar.y : 1.0; lamp = aLamp; neon = aNeon; ${VIEW} }`
const FRAG = `uniform sampler2D map; uniform float uRel; varying vec3 w, n, c, s, o, neon; varying vec4 lamp; varying vec2 u; varying float lampy, kind;
  void main() { melt( w );
    rel = uRel; vec3 N = normalize( n ), E = normalize( cameraPosition - w ); bool coat = abs( kind - 1.0 ) < 0.2; if ( dot( N, E ) < 0.0 ) N = -N; float dist = distance( w, cameraPosition );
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
    q += c * s.z * lampy;
    gl_FragColor = vec4( air( q, w ), 1.0 );
  }`

interface Set_ { body: THREE.InstancedMesh; glass?: THREE.InstancedMesh; wheels: THREE.InstancedMesh; lamp: THREE.InstancedBufferAttribute; neon: THREE.InstancedBufferAttribute; car: THREE.InstancedBufferAttribute; wLamp: THREE.InstancedBufferAttribute; wNeon: THREE.InstancedBufferAttribute }
interface Own { mesh: THREE.Mesh; u: Mirror & Record<'uLamp' | 'uSigns' | 'uBrake' | 'uNitro' | 'uHeat' | 'uWet' | 'uKeep', THREE.IUniform> }
const AROUND_ = new THREE.Matrix4().makeRotationY(Math.PI)
export const white = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t }
const live = (n: number, k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a }
/** What stands on the five plates, one over the other: a number of the first project on the visitor's, and the name of a project on each of the others. */
function plates() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 5 * 84; const g = c.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle'
  const text = [(projects[0].metrics[0]?.value ?? '').replace('~', ''), ...projects.slice(0, OTHERS).map((p) => p.name)].map((t) => t.toUpperCase())
  text.forEach((t, i) => { const y = (4 - i) * 84; g.fillStyle = '#d9b431'; g.fillRect(0, y, 384, 84); let size = 74; do g.font = `700 ${size}px StationSans, "Segoe UI", sans-serif`; while (g.measureText(t).width > 356 && (size -= 2) > 20); g.fillStyle = '#0a0a0c'; g.fillText(t, 192, y + 45) })
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
/** a tail lamp leaves its light in the air for a moment: so many steps of it */
const TAIL = 14

export class Fleet {
  root = new THREE.Group()
  private sets!: Record<Kind, Set_>; private own: Own[] = []
  private wheels!: THREE.InstancedMesh; private wLamp!: THREE.InstancedBufferAttribute; private wNeon!: THREE.InstancedBufferAttribute; private wCar!: THREE.InstancedBufferAttribute; private wCoat!: THREE.InstancedBufferAttribute; private rims = LOOKS.map((l) => new THREE.Color(l.rim))
  private ghost!: THREE.Mesh
  private halo!: THREE.InstancedMesh; private pool!: THREE.InstancedMesh; private flame!: THREE.InstancedMesh; private blaze!: THREE.InstancedBufferAttribute
  private hTint!: THREE.InstancedBufferAttribute; private pTint!: THREE.InstancedBufferAttribute
  private trail!: THREE.Mesh; private tPos!: THREE.BufferAttribute; private tLit!: THREE.BufferAttribute; private past = Array.from({ length: (OTHERS + 1) * 2 }, () => new Float32Array(TAIL * 3)); private due = 0
  private M = new THREE.Matrix4(); private T = new THREE.Matrix4(); private S = new THREE.Matrix4(); private X = new THREE.Vector3(); private Y = new THREE.Vector3(); private Z = new THREE.Vector3(); private P = { x: 0, z: 0, y: 0, a: 0 }
  private L = new THREE.Vector4(); private C = new THREE.Vector3(); private rolled = new Float32Array(OTHERS + 1 + MOST); private hot = new Float32Array(OTHERS + 1); private pipe = new Float32Array(OTHERS + 1); private lit = new Float32Array(OTHERS + 1)
  /** where each coupe stands in this picture, for the camera, the spray and the lamps: the visitor first */
  readonly at = Array.from({ length: OTHERS + 1 }, () => new THREE.Matrix4())
  /** the light that falls on the visitor's car */
  readonly mine = new THREE.Color()
  /** what the cars mirror */
  probes: Probes | null = null
  /** the one the camera keeps up with; it is not smeared */
  star = 0

  static async make() {
    const f = new Fleet(), models = await Traffic.models([...KINDS]), map = words()
    const add = <T extends THREE.Object3D>(o: T) => { o.frustumCulled = false; f.root.add(o); return o }
    const kit = (n: number, wheels: number, body: THREE.BufferGeometry, wheelG: THREE.BufferGeometry, coats: THREE.Color[], glass: THREE.BufferGeometry): Set_ => {
      const mat = () => paint({ vertex: VERT, fragment: FRAG, uniforms: { map: { value: map }, uRel: { value: 1 } }, more: { side: THREE.DoubleSide } })
      const at = (g: THREE.BufferGeometry, m: number) => { const a = (k: string, s: number) => { const q = live(m, s); g.setAttribute(k, q); return q }; return { coat: a('aCoat', 3), car: a('aCar', 2), lamp: a('aLamp', 4), neon: a('aNeon', 3) } }
      const b = at(body, n), w = at(wheelG, n * wheels); for (let i = 0; i < n; i++) { const c = coats[i % coats.length]; b.coat.setXYZ(i, c.r, c.g, c.b); b.car.setXY(i, i % 6, 0.3) }
      const inst = (g: THREE.BufferGeometry, m: THREE.Material, k: number) => { const q = new THREE.InstancedMesh(g, m, k); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.renderOrder = 3; return add(q) }
      const out: Set_ = { body: inst(body, mat(), n), wheels: inst(wheelG, mat(), n * wheels), lamp: b.lamp, neon: b.neon, car: b.car, wLamp: w.lamp, wNeon: w.neon }
      out.glass = inst(glass, paint({ vertex: `varying vec3 w, n; void main() { w = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz; n = mat3( instanceMatrix ) * normal; ${VIEW} }`, fragment: 'varying vec3 w, n; void main() { melt( w ); vec3 N = normalize( n ), E = normalize( cameraPosition - w ); vec3 r = reflect( -E, N ); float f = 0.06 + 0.94 * pow( max( 1.0 - abs( dot( N, E ) ), 0.0 ), 5.0 ); gl_FragColor = vec4( air( haze( vec3( r.x, abs( r.y ), r.z ) ) * f * 2.0, w ) * 0.35, 0.35 ); }', more: VEIL }), n); out.glass.renderOrder = 2.1e5
      return out
    }
    const taxi = ['#b00f16', '#b00f16', '#0d5a35'].map((c) => new THREE.Color(c))
    f.sets = {} as Record<Kind, Set_>
    for (const k of KINDS) { const s = SPEC[k]; f.sets[k] = kit(COUNT[k], s.axles.length * 2, models[k].body.build(), wheelOf(k, s.r, s.w), taxi, models[k].glass.build()) }
    // five coupes: each its own mesh, because each looks into its own two pictures of the street
    const bodies = SHAPES.map(coupe), uPlate = { value: plates() }, hue = (c: string) => ({ value: new THREE.Color(c) })
    bodies.forEach((g, i) => {
      const l = LOOKS[i], u = { ...mirror(), uLamp: { value: new THREE.Vector4(0, 8, 0, 0) }, uSigns: { value: new THREE.Vector3() }, uBrake: { value: 0 }, uNitro: { value: 0 }, uHeat: { value: 0 }, uWet: { value: 1 }, uKeep: { value: 1 } }
      const m = add(new THREE.Mesh(g, paint({ vertex: SKIN, fragment: COAT, uniforms: { ...u, uPlate, uStyle: { value: i }, uCoat: hue(l.coat), uSheen: hue(l.sheen), uSecond: hue(l.second), uUnder: hue(l.under) }, more: { side: THREE.DoubleSide } }))); m.matrixAutoUpdate = false; m.renderOrder = 3; f.own.push({ mesh: m, u })
    })
    { const g = wheel(), n = (OTHERS + 1) * 4, coat = live(n, 3); g.setAttribute('aCoat', coat); f.wCoat = coat; f.wLamp = live(n, 4); f.wNeon = live(n, 3); f.wCar = live(n, 4); g.setAttribute('aLamp', f.wLamp); g.setAttribute('aNeon', f.wNeon); g.setAttribute('aCar', f.wCar)
      f.wheels = add(new THREE.InstancedMesh(g, paint({ vertex: WHEELS, fragment: WHEEL_FRAG, more: { side: THREE.DoubleSide } }), n)); f.wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage); f.wheels.renderOrder = 3 }
    // the ghost: the same shape as the visitor's, only its edges
    f.ghost = add(new THREE.Mesh(bodies[0], paint({ vertex: `varying vec3 w, n; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = mat3( modelMatrix ) * normal; ${VIEW} }`, fragment: 'varying vec3 w, n; void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); float d = distance( w, cameraPosition ), f = pow( max( 1.0 - abs( dot( N, E ) ), 0.0 ), 2.2 ); gl_FragColor = vec4( vec3( 0.35, 0.95, 1.0 ) * ( 0.05 + 0.75 * f ) * smoothstep( 3.0, 9.0, d ) * ( 0.8 + 0.2 * sin( w.y * 40.0 - t * 5.0 ) ), 1.0 ); }', more: ADD })))
    f.ghost.matrixAutoUpdate = false; f.ghost.visible = false; f.ghost.renderOrder = 2.2e5
    const n = OTHERS + 1 + MOST, quad = () => new THREE.PlaneGeometry(2, 2)
    const lit = (g: THREE.BufferGeometry, m: number, flat: boolean) => {
      const t = live(m, 4); g.setAttribute('tint', t)
      const q = add(new THREE.InstancedMesh(g, paint({ vertex: flat
        ? `attribute vec4 tint; varying vec2 q; varying vec4 k; varying vec3 w; void main() { q = position.xz; k = tint; w = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz; ${VIEW} }`
        : 'attribute vec4 tint; varying vec2 q; varying vec4 k; void main() { q = position.xy; vec4 c = modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); vec3 ahead = normalize( ( instanceMatrix * vec4( 1.0, 0.0, 0.0, 0.0 ) ).xyz ), e = cameraPosition - c.xyz; float d = length( e ), f = dot( ahead, e / d ); k = vec4( tint.rgb * smoothstep( -0.05, 0.45, f ), tint.w ); vec4 v = viewMatrix * c; v.xy += position.xy * tint.w * ( 0.28 + 0.72 * smoothstep( 4.0, 30.0, d ) + d * 0.012 ); v.xyz *= 1.0 - 0.25 / max( d, 1.0 ); gl_Position = projectionMatrix * v; }',
      // on the ground: a round pool, or, with its last number below nothing, what a pair of headlamps lays on a wet road: a fan that fades
      fragment: flat ? `varying vec2 q; varying vec4 k; varying vec3 w; void main() { float r = length( q ), a = pow( max( 0.0, 1.0 - r ), 1.6 ); if ( k.a < -0.5 ) { float f = q.x * 0.5 + 0.5, s = abs( q.y ) / ( 0.30 + 0.70 * f ); gl_FragColor = vec4( k.rgb * smoothstep( 1.0, 0.25, s ) * exp( -f * 3.2 ) * smoothstep( 0.0, 0.10, f ) * smoothstep( 1.0, 0.7, f ) * ( 0.7 + 0.6 * ns( w.xz * vec2( 0.9 ) ) ), 0.0 ); return; } gl_FragColor = vec4( k.rgb * a, k.a * smoothstep( 1.0, 0.45, r ) ); }`
        : 'varying vec2 q; varying vec4 k; void main() { float r = length( q ); gl_FragColor = vec4( k.rgb * ( exp( -r * r * 55.0 ) * 1.5 + 0.22 * exp( -r * 5.5 ) ) * smoothstep( 1.0, 0.6, r ), 0.0 ); }',
      more: { ...VEIL, polygonOffset: flat, polygonOffsetFactor: -2, polygonOffsetUnits: -30 } }), m)); q.renderOrder = flat ? 1.9e5 : 2.3e5; return [q, t] as const
    }
    ;[f.halo, f.hTint] = lit(quad(), n * 4, false); [f.pool, f.pTint] = lit(quad().rotateX(-Math.PI / 2), n * 3, true)
    // fire from the pipes: a cone that flickers, blue at its root
    { const g = new THREE.CylinderGeometry(0.004, 0.05, 1, 10, 6, true).rotateZ(Math.PI / 2).translate(-0.5, 0, 0); f.blaze = live(FLAMES, 2); g.setAttribute('blaze', f.blaze)
      f.flame = add(new THREE.InstancedMesh(g, paint({ vertex: `attribute vec2 blaze; varying vec3 w, n; varying vec2 k; varying float x; void main() { x = -position.x; k = blaze; vec3 p = position; float wob = ns( vec2( x * 5.0 - t * 26.0, blaze.y * 7.0 ) ) - 0.5; p.yz += wob * 0.06 * x; p.yz *= 1.0 + 0.9 * sin( x * 3.14 ) * step( 0.0, p.x + 1.0 ); w = ( modelMatrix * instanceMatrix * vec4( p, 1.0 ) ).xyz; n = mat3( instanceMatrix ) * normal; ${VIEW} }`.replace('attribute vec2 blaze;', 'attribute vec2 blaze; uniform float t; float h2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); } float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + 1.0 ), f.x ), f.y ); }'),
        fragment: 'varying vec3 w, n; varying vec2 k; varying float x; void main() { float e = abs( dot( normalize( n ), normalize( cameraPosition - w ) ) ), core = pow( e, 1.5 ); vec3 c = mix( mix( vec3( 0.25, 0.55, 1.0 ), vec3( 0.75, 0.9, 1.0 ), core ) * 3.4, vec3( 1.0, 0.36, 0.07 ) * 2.2, smoothstep( 0.15, 0.95, x ) * 0.75 ); gl_FragColor = vec4( c * k.x * core * ( 1.0 - x ) * ( 0.75 + 0.5 * ns( vec2( x * 9.0 - t * 40.0, k.y * 5.0 ) ) ), 0.0 ); }', more: { ...ADD, side: THREE.DoubleSide } }), FLAMES)); f.flame.instanceMatrix.setUsage(THREE.DynamicDrawUsage); f.flame.renderOrder = 2.35e5 }
    // the light their tails draw
    { const m = (OTHERS + 1) * 2, g = new THREE.BufferGeometry(), ix: number[] = []; f.tPos = new THREE.BufferAttribute(new Float32Array(m * TAIL * 2 * 3), 3); f.tLit = new THREE.BufferAttribute(new Float32Array(m * TAIL * 2 * 4), 4); f.tPos.setUsage(THREE.DynamicDrawUsage); f.tLit.setUsage(THREE.DynamicDrawUsage)
      for (let i = 0; i < m; i++) for (let k = 0; k < TAIL - 1; k++) { const a = (i * TAIL + k) * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) } g.setAttribute('position', f.tPos); g.setAttribute('lit', f.tLit); g.setIndex(ix)
      f.trail = add(new THREE.Mesh(g, paint({ vertex: `attribute vec4 lit; varying vec3 w; varying vec4 l; void main() { w = position; l = lit; ${VIEW} }`, fragment: 'varying vec3 w; varying vec4 l; void main() { gl_FragColor = vec4( l.rgb * pow( max( 1.0 - abs( l.w ), 0.0 ), 1.5 ) * smoothstep( 2.0, 7.0, distance( w, cameraPosition ) ), 0.0 ); }', more: { ...ADD, side: THREE.DoubleSide } }))); f.trail.matrixAutoUpdate = false; f.trail.renderOrder = 2.25e5 }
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
  private turnWheels(m: THREE.InstancedMesh, i: number, steer: number, turned: number, axles: number[], r: number, track: number, each: (j: number) => void) {
    const { M, T } = this; for (let a = 0; a < axles.length; a++) for (let b = 0; b < 2; b++) { const j = (i * axles.length + a) * 2 + b, side = b * 2 - 1; T.makeRotationZ(-turned); if (side < 0) T.premultiply(AROUND_); if (steer && !a) T.premultiply(this.S.makeRotationY(steer)); T.setPosition(axles[a], r, side * track).premultiply(M); m.setMatrixAt(j, T); each(j) }
  }
  private lamps(i: number, front: number, back: number, lamp: [number, number], tail: [number, number], brake: number, glow: THREE.Color | null, me: boolean, blink = 0, far = 0) {
    const { M, T } = this, on = Math.sin(night.t.value * 11) > 0 ? 1 : 0
    for (let k = 0; k < 4; k++) { const f = k < 2, s = k % 2 ? 1 : -1, l = f ? lamp : tail, b = blink && s === -blink ? on : 0; T.makeRotationY(f ? 0 : Math.PI).setPosition(f ? front : back, l[1], s * l[0]).premultiply(M); this.halo.setMatrixAt(i * 4 + k, T); if (f) this.hTint.setXYZW(i * 4 + k, 1.2, 1.35, 1.6, 1.15); else this.hTint.setXYZW(i * 4 + k, 0.55 + 1.7 * brake + 2.2 * b, 0.03 + 0.05 * brake + 1.2 * b, 0.02, 0.6 + 0.8 * brake + 1.1 * b) }
    const put = (k: number, x: number, w: number, d: number, r: number, g: number, b: number, a: number, y: number) => { T.makeScale(w, 1, d).setPosition(x, y, 0).premultiply(this.low); this.pool.setMatrixAt(i * 3 + k, T); this.pTint.setXYZW(i * 3 + k, r, g, b, a) }
    const mid = (front + back) / 2, h = (front - back) / 2, dim = 1 / (1 + far * 1.5)
    put(0, mid, h * 1.12, 1.25 + lamp[0] * 0.35, glow ? glow.r * 0.2 : 0, glow ? glow.g * 0.2 : 0, glow ? glow.b * 0.2 : 0, 0.86 * dim, 0.03)
    if (me) put(1, mid, h * 1.55, 2.4, glow!.r * 0.22 * dim, glow!.g * 0.22 * dim, glow!.b * 0.22 * dim, 0, 0.04); else put(1, front + 10, 10, 3.4, 0.13, 0.145, 0.17, -1, 0.05)
    put(2, back - 1.2, 2.6, 1.5, 0.04 + 0.24 * brake, 0.003 + 0.01 * brake, 0.002, 0, 0.055)
  }
  /** the car's place on the road, as flat as the road is: light on the ground does not lean with the car */
  private low = new THREE.Matrix4()
  private glow = LOOKS.map((c) => new THREE.Color(c.under))

  /** Put everything where the race has it now. */
  step(g: Cast, dt: number, cam: THREE.Camera, ghost: { x: number; z: number; a: number; y: number; up: number } | null) {
    const { P, L, C } = this, star = g.cars[this.star], sx = Math.cos(star.at.a) * star.v, sz = -Math.sin(star.at.a) * star.v, wet = 1 - night.uDry.value, still = g.phase === 'grid' || g.phase === 'count'
    /** how much of the camera's own way something keeps to */
    const keeps = (a: number, v: number) => Math.min(1, Math.hypot(Math.cos(a) * v - sx, -Math.sin(a) * v - sz) / Math.max(star.v, 6))
    // what is behind the camera, or too far off to be more than its lamps, is not drawn (nor in the mirror, which looks the same way)
    const e = cam.matrixWorld.elements, seen = (x: number, z: number) => { const dx = x - e[12], dz = z - e[14]; return -(dx * e[8] + dz * e[10]) > -9 && dx * dx + dz * dz < 650 * 650 }; let wheel_ = 0
    const step_ = (this.due += dt) > 0.018; if (step_) this.due = 0; let fl = 0
    g.cars.forEach((c, i) => {
      g.shown(i, P); this.rolled[i] += (c.v * dt * (c.loose > 0.5 && !still ? 1.12 : 1)) / WHEEL
      const up = c.at.up * Math.cos(P.a - c.at.a), o = this.own[i], u = o.u, [front, back] = HALVES[i]; this.low.copy(this.frame(P.x, P.y, P.z, P.a, up, 0, 0)); const m = this.frame(P.x, P.y + 0.015 + c.high, P.z, P.a, up, c.roll, c.pitch); this.at[i].copy(m)
      this.light(c.at.s, P.x, P.y, P.z); o.mesh.matrix.copy(m); o.mesh.matrixWorldNeedsUpdate = true
      u.uLamp.value.copy(L); u.uSigns.value.copy(C); u.uBrake.value = c.braking; u.uNitro.value = c.boost; u.uWet.value = wet; u.uKeep.value = i === this.star ? -1 : keeps(P.a, c.v)
      const hx = Math.cos(c.at.a), hz = -Math.sin(c.at.a), p = put(c.at.s, 0); u.uRun.value.set(hx, hz, (P.x - p.x) * -hz + (P.z - p.z) * hx); this.probes?.near(c.at.s, u)
      this.hot[i] += ((c.braking > 0.4 && c.v > 9 ? 1 : 0) - this.hot[i]) * Math.min(1, dt * (c.braking > 0.4 ? 1.6 : 0.7)); this.pipe[i] += ((c.boost > 0.1 || c.v > 30 ? 0.35 : 0.08) - this.pipe[i]) * Math.min(1, dt); u.uHeat.value = this.pipe[i]
      const steer = c.steer * (0.42 - 0.2 * Math.min(1, c.v / 40)) - Math.max(-0.5, Math.min(0.5, c.drift * 0.55)), keep = u.uKeep.value as number
      const on = o.mesh.visible = seen(P.x, P.z), k_ = wheel_; if (on) wheel_++
      if (on) this.turnWheels(this.wheels, k_, steer, this.rolled[i] % (Math.PI * 2), AXLES, WHEEL, TRACK, (j) => { this.wCoat.setXYZ(j, this.rims[i].r, this.rims[i].g, this.rims[i].b); this.wLamp.setXYZW(j, L.x, L.y, L.z, L.w); this.wNeon.setXYZ(j, C.x, C.y, C.z); this.wCar.setXYZW(j, c.v > 13 ? 1 : 0, this.hot[i], keep, 0) })
      this.lamps(i, front - 0.24, back + 0.06, ...LIGHTS[i], c.braking, this.glow[i], !i, 0, c.high)
      for (const z of PIPES[i]) { const l = c.boost > 0.05 ? (0.55 + 0.55 * c.boost) * (0.85 + 0.3 * Math.sin(night.t.value * 47 + z * 9 + i)) : 0; this.T.makeScale(Math.max(l, 0.001), 1.15, 1.15).setPosition(back - 0.02, 0.300, z).premultiply(m); this.flame.setMatrixAt(fl, this.T); this.blaze.setXY(fl++, l ? 1 : 0, z + i * 3) }
      // two threads of light behind it, brighter the faster it goes and under the brakes
      const want = Math.min(1, Math.max(0, (c.v - 22) / 34)) * (i ? 0.55 : 0.10) + c.boost * 0.5 + (c.v > 15 ? c.braking * 0.5 : 0); this.lit[i] += (want - this.lit[i]) * Math.min(1, dt * 5)
      for (let k = 0; k < 2; k++) {
        const q = this.past[i * 2 + k], v = this.X.set(back - 0.03, LIGHTS[i][1][1], (k * 2 - 1) * (LIGHTS[i][1][0] + 0.08)).applyMatrix4(m); if (Math.hypot(q[0] - v.x, q[2] - v.z) > 9) for (let j = 0; j < TAIL; j++) q.set([v.x, v.y, v.z], j * 3)
        if (step_) q.copyWithin(3, 0, TAIL * 3 - 3); q.set([v.x, v.y, v.z], 0)
        for (let j = 0; j < TAIL; j++) { const a = (i * 2 + k) * TAIL * 2 + j * 2, f = (1 - j / (TAIL - 1)) ** 1.6 * this.lit[i] * 0.85; for (let e = 0; e < 2; e++) { this.tPos.setXYZ(a + e, q[j * 3], q[j * 3 + 1] + (e ? 0.045 : -0.045), q[j * 3 + 2]); this.tLit.setXYZW(a + e, f * 1.5, f * 0.05, f * 0.03, e ? 1 : -1) } }
      }
      if (i === this.star) this.mine.setRGB(C.x, C.y, C.z)
    })
    const n: Record<Kind, number> = { taxi: 0, minibus: 0, bus: 0 }
    g.movers.forEach((q, j) => {
      const i = g.cars.length + j, s = SPEC[q.kind], set = this.sets[q.kind], k = n[q.kind], b = Math.max(q.braking, q.hurt > 0 ? 1 : 0), up = UP[wrap(Math.round(q.s))]; g.seen(j, P); this.rolled[i] += (q.v * dt) / s.r
      this.low.copy(this.frame(P.x, P.y, P.z, P.a, up, 0, 0)); const m = this.frame(P.x, P.y + 0.02, P.z, P.a, up, q.vo * 0.012, 0); this.lamps(i, s.long / 2, -s.long / 2, s.lamp, s.tail, b, null, false, q.blink); if (!seen(P.x, P.z)) return; n[q.kind]++; set.body.setMatrixAt(k, m); set.glass!.setMatrixAt(k, m); set.car.setY(k, 0.35 + 1.2 * b); this.light(q.s, P.x, P.y, P.z); set.lamp.setXYZW(k, L.x, L.y, L.z, L.w); set.neon.setXYZ(k, C.x, C.y, C.z)
      this.turnWheels(set.wheels, k, 0, this.rolled[i] % (Math.PI * 2), s.axles, s.r, s.track, (w) => { set.wLamp.setXYZW(w, L.x, L.y, L.z, L.w); set.wNeon.setXYZ(w, C.x, C.y, C.z) })
    })
    const slow = keeps(star.at.a, 17)
    for (const k of KINDS) { const s = this.sets[k]; s.body.count = s.glass!.count = n[k]; s.wheels.count = n[k] * SPEC[k].axles.length * 2; for (const m of [s.body, s.wheels]) (m.material as THREE.ShaderMaterial).uniforms.uRel.value = slow; for (const m of [s.body, s.wheels, s.glass!]) m.instanceMatrix.needsUpdate = true; for (const a of [s.lamp, s.neon, s.car, s.wLamp, s.wNeon]) a.needsUpdate = true }
    this.wheels.count = wheel_ * 4; this.wCoat.needsUpdate = true; this.halo.count = (g.cars.length + g.movers.length) * 4; this.pool.count = (g.cars.length + g.movers.length) * 3
    for (const m of [this.halo, this.pool, this.flame, this.wheels]) m.instanceMatrix.needsUpdate = true; for (const a of [this.hTint, this.pTint, this.blaze, this.wLamp, this.wNeon, this.wCar, this.tPos, this.tLit]) a.needsUpdate = true
    this.ghost.visible = !!ghost; if (ghost) { this.ghost.matrix.copy(this.frame(ghost.x, ghost.y + 0.02, ghost.z, ghost.a, ghost.up, 0, 0)); this.ghost.matrixWorldNeedsUpdate = true }
  }
}
