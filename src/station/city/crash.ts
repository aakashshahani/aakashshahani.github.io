import * as THREE from 'three'
import { ease } from '../engine'
import { Bits, Dents, DENTS, FORMS, Jolt, Loose, WIDE as SIZES, type Kind } from './impact'

const WIDE = { ...SIZES, car: 0.925, suv: 0.93, mpv: 0.925, van: 0.85, tram: 1 }
import { DAYLIGHT, NOISE, sky } from './where'
import { Crunch } from './crunch'
import type { Blow, Drive } from './drive'
import type { Auto } from '../autos'
import type { Cars } from './cars'
import type { Heli } from './heli'
import type { Posts } from './street'
import type { Fares } from './fares'
import type { Strollers } from './strollers'

/** What is seen of a crash: dents, scratches, broken lamps and glass, sparks, dust, water, steam, and the loose things along the
 * kerb that get knocked about. Nobody on foot is ever hit. While nothing happens nothing is drawn and next to nothing is worked out. */

export interface Town {
  taxi: Drive; heli: Heli; cars: Cars; stand: Posts; fares: Fares | null; others: Strollers | null; still: boolean
  level(x: number, z: number): number; paved(x: number, z: number): boolean; road(x: number, z: number): boolean; inside(x: number, z: number): number; strewn(x: number, z: number): boolean; tall(x: number, z: number): number
}
/** What the traffic hands over for each car: how fast it goes, how far along it is, and which lane, below nought for the taxi that is driven. */
interface Car { kind: Kind | Auto | 'tram'; lane: number; s: number; v: number; brake: number }
type Near = { x: number; z: number; v: number; long: number; ax: number; az: number; mine: boolean }

const NOBODY: { x: number; z: number; y?: number }[] = []
const WHO = 4 // his taxi and the last three it ran into
// ---- the car that is hit
const HURT = `uniform vec4 uWho[ ${WHO} ]; uniform vec4 uDent[ ${WHO * DENTS} ]; uniform vec4 uDir[ ${WHO * DENTS} ]; uniform float uHurt;`
const BEND = `${HURT} uniform vec4 uDark; varying vec3 lp; varying float slot_;
  vec3 dented( vec3 p, vec3 at ) { slot_ = -1.0; lp = p; if ( uHurt < 0.5 ) return p;
    for ( int i = 0; i < ${WHO}; i++ ) if ( uWho[ i ].w > 0.5 && distance( uWho[ i ].xyz, at ) < 0.03 ) slot_ = float( i );
    if ( slot_ < -0.5 ) return p; int o = int( slot_ + 0.5 ) * ${DENTS}; vec3 q = p;
    for ( int i = 0; i < ${DENTS}; i++ ) { vec4 d = uDent[ o + i ], r = uDir[ o + i ]; if ( d.w <= 0.0 ) continue; float k = 1.0 - smoothstep( 0.08, 1.0, length( ( p - d.xyz ) * vec3( 1.0, 0.8, 1.0 ) ) / r.w ); q += r.xyz * d.w * k * ( 0.74 + 0.26 * sin( dot( p, vec3( 23.0, 17.0, 29.0 ) ) + d.x * 9.0 ) );
      if ( p.y > 0.74 && abs( r.x ) > 0.6 ) q.y += d.w * k * ( 0.34 + 0.42 * sin( p.x * 15.0 + p.z * 3.0 ) ); }
    return q; }
  // a broken lamp gives no light: front left, front right, back left, back right
  float shines( vec3 p ) { if ( slot_ < -0.5 || slot_ > 0.5 || abs( p.x ) < 1.9 || p.y < 0.58 || p.y > 0.9 || abs( p.z ) < 0.4 ) return 1.0; vec2 s = p.x > 0.0 ? uDark.xy : uDark.zw; return 1.0 - ( p.z < 0.0 ? s.x : s.y ); }
`
const SCUFF = `
    float scuff = 0.0, press = 0.0;
    if ( slot_ > -0.5 ) { int o = int( slot_ + 0.5 ) * ${DENTS}; for ( int i = 0; i < ${DENTS}; i++ ) { vec4 d = uDent[ o + i ], r = uDir[ o + i ]; if ( d.w <= 0.0 ) continue; float l = length( ( lp - d.xyz ) * vec3( 1.0, 0.8, 1.0 ) ) / r.w; if ( l > 1.1 ) continue;
      float k = 1.0 - smoothstep( 0.0, 1.0, l ); press += min( d.w, 0.16 ) * k * ( 0.35 + 1.1 * abs( ns( vec2( lp.x + lp.z, lp.y ) * 7.0 + d.x * 3.0 ) - 0.5 ) );
      scuff = max( scuff, k * min( 1.0, d.w * 11.0 ) * smoothstep( 0.56, 0.74, ns( vec2( lp.y * 62.0, ( lp.x + lp.z ) * 3.5 ) ) * 0.6 + 0.4 * ns( ( lp.xy + lp.zz ) * 22.0 ) ) ); } }
    { vec3 dx = dFdx( w ), dy = dFdy( w ), R1 = cross( dy, N ), R2 = cross( N, dx ); float det = dot( dx, R1 ); vec2 g = vec2( dFdx( press ), dFdy( press ) ); if ( press > 0.0 && abs( det ) > 1e-12 ) N = normalize( abs( det ) * N + sign( det ) * ( g.x * R1 + g.y * R2 ) ); }
    a = mix( a, vec3( 0.30, 0.29, 0.285 ) * ( 0.55 + 0.8 * ns( lp.xy * 46.0 + lp.z * 31.0 ) ), scuff * 0.9 * step( 0.02, a.r ) );`
const CRACK = `
    float cr = 0.0; if ( slot_ > -0.5 ) { int o = int( slot_ + 0.5 ) * ${DENTS}; for ( int i = 0; i < ${DENTS}; i++ ) { vec4 d = uDent[ o + i ]; if ( d.w < 0.09 ) continue; vec3 q = lp - d.xyz; float l = length( q ), k = smoothstep( 0.9 + d.w * 5.0, 0.5, l ); if ( k <= 0.0 ) continue;
      float an = atan( q.y, q.x * 0.8 + q.z ), ray = abs( fract( an * 2.4 + 0.35 * ns( vec2( an * 4.0, l * 5.0 ) ) ) - 0.5 ) * l, hoop = abs( fract( l * 3.1 + 0.6 * ns( vec2( an * 7.0, 3.0 ) ) ) - 0.5 ); cr = max( cr, k * max( smoothstep( 0.022, 0.006, ray ), 0.7 * smoothstep( 0.03, 0.008, hoop ) ) ); } }
    gl_FragColor = mix( gl_FragColor, vec4( light( w, vec3( 0.0, 1.0, 0.0 ) ) * 0.30 + 0.05, 0.8 ), cr );`

// ---- what flies about. Sparks and drops are streaks, drawn along the way they go; the colour is laid on or added, as `mist` says
const STREAK_V = `attribute vec4 aP; attribute vec4 aV; attribute vec2 aK; varying vec2 q; varying vec2 k; varying vec3 w;
  void main() { q = position.xy * 2.0; k = vec2( aP.w, aK.y ); w = aP.xyz; vec3 a = ( viewMatrix * vec4( aP.xyz, 1.0 ) ).xyz, b = ( viewMatrix * vec4( aP.xyz - aV.xyz * ( aK.y < 0.5 ? 0.028 : 0.022 ), 1.0 ) ).xyz;
    vec2 d = a.xy - b.xy; float l = length( d ); d = l > 1e-4 ? d / l : vec2( 0.0, 1.0 ); float th = max( aV.w, -a.z * 0.0011 ); vec3 c = mix( b, a, uv.y ); c.xy += vec2( -d.y, d.x ) * position.x * th * 2.0 + d * position.y * th; gl_Position = projectionMatrix * vec4( c, 1.0 ); }`
// torn water is lit by the whole sky, the bright rim of it as well
const RIM = 'vec3 rim() { return ( heaven( normalize( vec3( 0.9, 0.22, 0.4 ) ) ) + heaven( normalize( vec3( -0.9, 0.22, 0.4 ) ) ) + heaven( normalize( vec3( 0.0, 0.22, -1.0 ) ) ) ) * 0.33; }'
const STREAK_F = `varying vec2 q; varying vec2 k; varying vec3 w; ${NOISE} ${DAYLIGHT} ${RIM}
  void main() { float e = 1.0 - smoothstep( 0.2, 1.0, abs( q.x ) );
    if ( k.y < 0.5 ) { float hot = 1.0 - k.x; vec3 c = mix( vec3( 1.6, 0.25, 0.03 ), vec3( 5.5, 3.6, 1.7 ), hot * hot ); gl_FragColor = vec4( c * e * smoothstep( 0.0, 0.35, hot ) * ( 0.4 + 0.6 * ( q.y * 0.5 + 0.5 ) ) * 1.6, 0.0 ); }
    else { float a = 0.6 * e * ( 1.0 - k.x * 0.6 ); gl_FragColor = vec4( ( light( w, vec3( 0.0, 1.0, 0.0 ) ) * 0.34 + rim() * 0.95 ) * a, a ); } }`
const PIECE_V = `attribute vec3 aP; attribute vec4 aR; attribute vec3 aK; varying vec3 w, n; varying vec2 q; varying vec2 k;
  vec3 turned( vec3 p ) { float c = cos( aR.w ), s = sin( aR.w ); return p * c + cross( aR.xyz, p ) * s + aR.xyz * dot( aR.xyz, p ) * ( 1.0 - c ); }
  void main() { float id = aK.z; vec3 s = aK.y < 0.5 ? vec3( 1.0 ) : aK.y < 2.5 ? vec3( 1.7 + id, 1.0, 0.55 + 0.7 * id ) : vec3( 3.2, 1.0, 2.3 ), p = position * s * aK.x; if ( aK.y > 2.5 ) p.y += 0.25 * aK.x * sin( position.x * 5.0 + aR.w * 0.7 ); w = aP + turned( p ); n = turned( normal ); q = uv; k = vec2( aK.y, id ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const PIECE_F = `varying vec3 w, n; varying vec2 q; varying vec2 k; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 r = reflect( -E, N ), a; float g;
    if ( k.x < 0.5 ) { a = k.y > 0.8 ? vec3( 0.75, 0.30, 0.03 ) : vec3( 0.30, 0.36, 0.35 ); g = 0.9; } // glass, some of it amber
    else if ( k.x < 1.5 ) { a = vec3( 0.36, 0.012, 0.016 ); g = 0.25; } else if ( k.x < 2.5 ) { a = k.y > 0.7 ? vec3( 0.55 ) : vec3( 0.018 ); g = 0.12; }
    else { vec2 u = fract( q * vec2( 2.0, 1.0 ) ); a = mix( vec3( 0.62, 0.60, 0.55 ), vec3( 0.17 ), step( 0.42, fract( q.y * 17.0 ) ) * step( 0.10, u.x ) * step( u.x, 0.9 ) * step( q.y, 0.72 ) * 0.7 ); a = mix( a, vec3( 0.07 ), step( 0.80, q.y ) * step( q.y, 0.93 ) * step( 0.15, q.x ) * step( q.x, 0.8 ) ); g = 0.0; }
    vec3 c = a * light( w, N ) + ( heaven( vec3( r.x, abs( r.y ), r.z ) ) * 0.8 + sunlight() * pow( max( dot( r, uSun ), 0.0 ), 40.0 ) + lamps( w, N ) * 0.25 ) * g; gl_FragColor = vec4( air( c, w ), 1.0 ); }`
// dust, steam, smoke, spray
const PUFF_V = 'attribute vec4 aP; attribute vec3 aK; varying vec2 q; varying vec3 k; varying vec3 w; void main() { q = position.xy * 2.0; k = vec3( aP.w, aK.y, aK.z ); w = aP.xyz; vec4 c = viewMatrix * vec4( aP.xyz, 1.0 ); float grow = aK.y < 0.5 ? 2.6 : aK.y < 1.5 ? 3.6 : aK.y < 2.5 ? 5.0 : 1.8; float big = aK.x * ( 1.0 + grow * sqrt( aP.w ) ); c.xyz += ( viewMatrix * vec4( 0.0, big * 0.3, 0.0, 0.0 ) ).xyz; c.xy += position.xy * big; gl_Position = projectionMatrix * c; }'
const PUFF_F = `varying vec2 q; varying vec3 k; varying vec3 w; ${NOISE} ${DAYLIGHT} ${RIM}
  void main() { float r = length( q ), n = ns( q * 2.1 + k.z * 40.0 ) * 0.65 + ns( q * 5.3 + k.z * 17.0 - k.x * 2.0 ) * 0.35, a = smoothstep( 1.0, 0.1, r + 0.55 * ( n - 0.4 ) ) * min( 1.0, k.x * 14.0 ) * pow( 1.0 - k.x, 1.5 ); if ( a < 0.004 ) discard;
    vec3 l = ( lamps( w, vec3( 0.0, 1.0, 0.0 ) ) + heaven( vec3( 0.0, 1.0, 0.0 ) ) ) * 0.42 + sunlight() * 0.12, c = k.y < 0.5 ? ( l * 0.7 + rim() * 0.4 ) * vec3( 0.95, 0.86, 0.74 ) : k.y < 1.5 ? l * 1.25 : k.y < 2.5 ? l * 0.8 + 0.02 : l * 0.8 + rim() * 0.9; gl_FragColor = vec4( c, a * ( k.y < 0.5 ? 0.52 : k.y < 1.5 ? 0.30 : k.y < 2.5 ? 0.55 : 0.62 ) ); }`
const BLINK_V = 'attribute vec4 aP; varying vec2 q; varying float on; void main() { q = position.xy * 2.0; on = aP.w; vec4 c = viewMatrix * vec4( aP.xyz, 1.0 ); c.xy += position.xy * 0.95; c.z += 0.3; gl_Position = projectionMatrix * c; }'
const BLINK_F = 'varying vec2 q; varying float on; uniform float uDusk; void main() { float r = length( q ); gl_FragColor = vec4( vec3( 2.6, 0.95, 0.08 ) * on * ( exp( -r * r * 60.0 ) * 1.6 + 0.45 * exp( -r * 6.0 ) * max( 0.0, 1.0 - r ) ) * mix( 0.8, 1.2, uDusk ), 1.0 ); }'

// ---- what stands about at the kerb: a cone, a bin, a white foam box, a crate, a bundle of papers
const THING_V = `attribute vec3 hue; attribute float of; attribute vec3 aP; attribute vec4 aR; varying vec3 w, n, c, p_; varying float k;
  vec3 by( vec4 r, vec3 v ) { return v + 2.0 * cross( r.xyz, cross( r.xyz, v ) + r.w * v ); }
  void main() { p_ = position; w = aP + by( aR, position ); n = by( aR, normal ); c = hue; k = of; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const THING_F = `varying vec3 w, n, c, p_; varying float k; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 a = c * ( 0.82 + 0.3 * ns( p_.xz * 19.0 + p_.y * 23.0 ) ); float g = 0.10;
    if ( k > 0.5 && k < 1.5 ) { a = mix( a, a * 0.55, step( 0.5, fract( p_.y * 60.0 ) ) * 0.5 ); g = 0.0; } // the edges of the papers
    if ( k > 1.5 ) { a *= 0.93 + 0.14 * ns( p_.xy * 130.0 + p_.z * 90.0 ); g = 0.03; } // foam
    vec3 r = reflect( -E, N ); vec3 o = a * light( w, N ) + heaven( vec3( r.x, abs( r.y ), r.z ) ) * g * ( 0.2 + pow( 1.0 - max( dot( N, E ), 0.0 ), 4.0 ) ); gl_FragColor = vec4( air( o, w ), 1.0 ); }`

/** one shape for each of the five */
function things() {
  const all = Array.from({ length: 5 }, () => ({ p: [] as number[], n: [] as number[], h: [] as number[], o: [] as number[], idx: [] as number[] }))
  const add = (g: THREE.BufferGeometry, form: number, hue: string, kind = 0) => {
    const { p, n, h, o, idx } = all[form], c = new THREE.Color(hue), P = g.attributes.position, N = g.attributes.normal, at = p.length / 3; p.push(...P.array); n.push(...N.array)
    for (let i = 0; i < P.count; i++) { h.push(c.r, c.g, c.b); o.push(kind) } for (const i of g.index!.array) idx.push(i + at)
  }
  const tube = (r1: number, r0: number, y0: number, y1: number, k = 20, open = false) => new THREE.CylinderGeometry(r1, r0, y1 - y0, k, 1, open).translate(0, (y0 + y1) / 2, 0), box = (x: number, y: number, z: number, a = 0, b = 0, c = 0) => new THREE.BoxGeometry(x, y, z).translate(a, b, c)
  // the cone: a square foot, orange with two white sleeves
  add(box(0.36, 0.035, 0.36, 0, -0.183), 0, '#d8420c'); const at = (y: number) => 0.135 - (0.135 - 0.028) * ((y + 0.165) / 0.665)
  for (const [a, b, c] of [[-0.165, 0.02, '#e04a0c'], [0.02, 0.14, '#e9e9e4'], [0.14, 0.24, '#e04a0c'], [0.24, 0.33, '#e9e9e4'], [0.33, 0.5, '#e04a0c']] as [number, number, string][]) add(tube(at(b), at(a), a, b, 20, b < 0.5), 0, c)
  // the bin: an orange drum with a dark hood and a mouth on either side
  add(tube(0.24, 0.21, -0.46, 0.22, 24), 1, '#c65a10'); add(tube(0.25, 0.25, 0.2, 0.235, 24), 1, '#3a3c3e'); add(tube(0.235, 0.24, 0.235, 0.4, 24), 1, '#c65a10'); add(tube(0.12, 0.25, 0.4, 0.46, 24), 1, '#3a3c3e'); add(box(0.24, 0.1, 0.482, 0, 0.315), 1, '#0b0b0c'); add(box(0.482, 0.12, 0.13, 0, -0.05), 1, '#e8e6dc')
  // foam box with a lid
  add(box(0.58, 0.25, 0.38, 0, -0.035), 2, '#dcdeda', 2); add(box(0.6, 0.06, 0.4, 0, 0.13), 2, '#e8e9e6', 2)
  // crate: open slats
  for (const y of [-0.12, -0.03, 0.06, 0.13]) { for (const s of [-1, 1]) { add(box(0.54, 0.055, 0.018, 0, y, s * 0.18), 3, '#17489a'); add(box(0.018, 0.055, 0.36, s * 0.261, y, 0), 3, '#17489a') } } add(box(0.52, 0.02, 0.36, 0, -0.14), 3, '#123a7c'); for (const a of [-1, 1]) for (const b of [-1, 1]) add(box(0.035, 0.3, 0.035, a * 0.25, 0, b * 0.17), 3, '#17489a')
  // papers, tied
  add(box(0.4, 0.26, 0.3), 4, '#b9b4a6', 1); add(box(0.404, 0.004, 0.3, 0, 0.131), 4, '#c9c5b8'); add(box(0.408, 0.268, 0.012), 4, '#1f5f9e'); add(box(0.012, 0.268, 0.308), 4, '#1f5f9e')
  return all.map(({ p, n, h, o, idx }) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('hue', new THREE.Float32BufferAttribute(h, 3)); g.setAttribute('of', new THREE.Float32BufferAttribute(o, 1)); g.setIndex(idx); return g })
}

const HOT = 200, CHIPS = 170, CLOUD = 110
type Slot = { car: Car | null; dents: Dents; at: number }

export class Crash {
  root = new THREE.Group()
  /** its sounds; `ear.graph` says where they go */
  ear = new Crunch()
  /** set by whoever draws the button: his taxi has had enough, or the helicopter has */
  get battered() { return this.town.taxi.driven && this.slots[0].dents.sum > 2.4 }
  get smoking() { return this.town.heli.driven && this.worn > 1 }
  loose: Loose[] = []
  private town: Town
  private hot = new Bits(HOT, [{ fall: 9.8, drag: 0.9, back: 0.42, grip: 0.75 }, { fall: 9.8, drag: 0.5, back: 0, grip: 0.2 }])
  private chips = new Bits(CHIPS, [{ fall: 9.8, drag: 0.35, back: 0.34, grip: 0.62 }, { fall: 9.8, drag: 0.3, back: 0.3, grip: 0.55 }, { fall: 9.8, drag: 0.3, back: 0.36, grip: 0.6 }, { fall: 1.5, drag: 2.0, back: 0.02, grip: 0.3 }])
  private cloud = new Bits(CLOUD, [{ fall: 0.25, drag: 2.2, back: 0, grip: 0.8 }, { fall: -0.7, drag: 1.4, back: 0, grip: 1 }, { fall: -0.9, drag: 1.1, back: 0, grip: 1 }, { fall: 3.0, drag: 1.6, back: 0, grip: 0.5 }])
  private hotAt!: THREE.InstancedBufferAttribute; private hotV!: THREE.InstancedBufferAttribute; private hotK!: THREE.InstancedBufferAttribute
  private chipAt!: THREE.InstancedBufferAttribute; private chipR!: THREE.InstancedBufferAttribute; private chipK!: THREE.InstancedBufferAttribute
  private cloudAt!: THREE.InstancedBufferAttribute; private cloudK!: THREE.InstancedBufferAttribute
  private blinkAt!: THREE.InstancedBufferAttribute
  private stands: { at: THREE.InstancedBufferAttribute; r: THREE.InstancedBufferAttribute }[] = []; private nth: number[] = []
  /** the first pictures draw one of each out of sight, so that nothing has to be made ready at the first knock */
  private warm = 3
  private meshes: THREE.Mesh<THREE.InstancedBufferGeometry>[] = []
  private slots: Slot[] = Array.from({ length: WHO }, () => ({ car: null, dents: new Dents(), at: 0 }))
  private uWho = Array.from({ length: WHO }, () => new THREE.Vector4()); private uOut = Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 1))
  private uDent = new Float32Array(WHO * DENTS * 4); private uDir = new Float32Array(WHO * DENTS * 4); private hurt = { value: 0 }; private uDark = new THREE.Vector4()
  private jolts = new Map<Car, Jolt>()
  /** a blow that has not found its car yet: they are told apart by where they are */
  private due: { x: number; z: number; b: Blow } | null = null
  private dt = 0; private n = 0; private blinks = 0; private worn = 0; private was = false; private flown = false; private puff = 0; private spark = 0
  /** the ground, or the roof for what flies about above one */
  private readonly level: (x: number, z: number, y?: number) => number
  private readonly room = (x: number, z: number) => !(this.town.inside(x, z) > 0)
  private readonly shut: (x: number, z: number) => boolean

  constructor(town: Town) {
    this.town = town; this.level = (x, z, y) => { const g = town.level(x, z); if (y !== undefined && y > g + 6) { const t = town.tall(x, z); if (y > t - 0.6) return t } return g }; this.shut = (x, z) => town.inside(x, z) > 0
    const quad = () => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('normal', q.attributes.normal); return g }
    const put = (g: THREE.InstancedBufferGeometry, name: string, n: number, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
    const mesh = (g: THREE.InstancedBufferGeometry, m: THREE.ShaderMaterialParameters, order: number) => { const q = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...sky }, side: THREE.DoubleSide, ...m })); q.frustumCulled = false; q.renderOrder = order; q.visible = false; g.instanceCount = 0; this.root.add(q); this.meshes.push(q); return q }
    const a = quad(); this.hotAt = put(a, 'aP', HOT, 4); this.hotV = put(a, 'aV', HOT, 4); this.hotK = put(a, 'aK', HOT, 2)
    mesh(a, { vertexShader: STREAK_V, fragmentShader: STREAK_F, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, 8)
    const b = quad(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0.06, 0.38, 0.42, 0, 0.5, -0.36, 0, -0.5, 0.5, 0.05, -0.42]), 3)); b.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3))
    this.chipAt = put(b, 'aP', CHIPS, 3); this.chipR = put(b, 'aR', CHIPS, 4); this.chipK = put(b, 'aK', CHIPS, 3); mesh(b, { vertexShader: PIECE_V, fragmentShader: PIECE_F }, 0)
    const c = quad(); this.cloudAt = put(c, 'aP', CLOUD, 4); this.cloudK = put(c, 'aK', CLOUD, 3); mesh(c, { vertexShader: PUFF_V, fragmentShader: PUFF_F, transparent: true, depthWrite: false }, 7)
    const d = quad(); this.blinkAt = put(d, 'aP', WHO * 4 * 2, 4); mesh(d, { vertexShader: BLINK_V, fragmentShader: BLINK_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, 8)
    this.place(); things().forEach((g, form) => { const n = this.loose.filter((q) => q.form === form).length; this.stands.push({ at: put(g, 'aP', Math.max(1, n), 3), r: put(g, 'aR', Math.max(1, n), 4) }); const s = mesh(g, { vertexShader: THING_V, fragmentShader: THING_F }, 0); g.instanceCount = n; s.visible = n > 0 })
    const n = [0, 0, 0, 0, 0]; this.loose.forEach((q, i) => { this.nth[i] = n[q.form]++; this.show(i) }); for (const a of [this.hotAt, this.chipAt, this.cloudAt, this.blinkAt]) a.setY(0, -80)
    this.dress(town.cars)
    town.taxi.onBlow = (q) => this.struck(q)
    town.heli.onBlow = (what, x, y, z, nx, nz, hard) => this.flying(what, x, y, z, nx, nz, hard)
    town.stand.onFall = (x, z, down, hx, hz) => this.post(x, z, down, hx, hz)
  }

  /** The paint and the glass of the traffic learn to be dented, its lamps to go out. */
  private dress(cars: Cars) {
    const change = (m: THREE.ShaderMaterial, add: Record<string, THREE.IUniform>, v: [string, string][], f: [string, string][]) => {
      Object.assign(m.uniforms, add); for (const [a, b] of v) { if (!m.vertexShader.includes(a)) throw new Error(`the traffic is drawn differently now: ${a}`); m.vertexShader = m.vertexShader.replace(a, b) } for (const [a, b] of f) { if (!m.fragmentShader.includes(a)) throw new Error(`the traffic is drawn differently now: ${a}`); m.fragmentShader = m.fragmentShader.replace(a, b) }
      m.needsUpdate = true
    }
    const mine = { uWho: { value: this.uWho }, uDent: { value: this.uDent }, uDir: { value: this.uDir }, uHurt: this.hurt, uDark: { value: this.uDark } }, before = (s: string): [string, string] => ['void main()', `${s} void main()`], lp = `${HURT} varying vec3 lp; varying float slot_;`
    const at: [string, string] = ['w = ( M * vec4( position, 1.0 ) ).xyz;', 'vec3 at_ = dented( position, instanceMatrix[ 3 ].xyz ); w = ( M * vec4( at_, 1.0 ) ).xyz;']
    change(cars['body'].taxi.material as THREE.ShaderMaterial, mine, [before(BEND), at, ['s = surf;', 's = surf; s.z *= shines( position );']], [before(lp), ['vec3 a = plate.x < 0 ? c * texture2D( map, u ).rgb : written();', `vec3 a = plate.x < 0 ? c * texture2D( map, u ).rgb : written();${SCUFF}`], ['smoothstep( 0.12, 0.6, s.x )', 'smoothstep( 0.12, 0.6, s.x + scuff )']])
    const pane = cars['glass'].taxi!.material as THREE.ShaderMaterial; change(pane, mine, [before(BEND), at], [before(lp)]); pane.fragmentShader = pane.fragmentShader.replace(/}\s*$/, `${CRACK} }`)
    const out = { uOut: { value: this.uOut }, uHurt: this.hurt }, dim = `uniform vec4 uOut[ 6 ]; uniform float uHurt; float left_( vec3 p ) { float k = 1.0; if ( uHurt > 0.5 ) for ( int i = 0; i < 6; i++ ) if ( distance( uOut[ i ].xyz, p ) < 0.05 ) k = uOut[ i ].w; return k; }`
    for (const m of [cars['glow'], cars['pool']]) change(m.material as THREE.ShaderMaterial, out, [before(dim), ['k = tint;', 'k = tint; k.rgb *= left_( instanceMatrix[ 3 ].xyz );']], [])
  }

  /** Where people leave things: at the kerb, a step back from the road, in small groups with room between them. */
  private place() {
    const t = this.town, groups: [number, number][] = []; let seed = 20261
    const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    for (let i = 0; i < 9000 && groups.length < 24; i++) {
      const x = -212 + r() * 560, z = -92 + r() * 130; if (t.paved(x, z) || t.inside(x, z) || t.strewn(x, z) || !t.road(x, z)) continue
      const y = t.level(x, z); if (y < 2 || t.tall(x, z) > y + 1) continue
      let k = -1; for (let a = 0; a < 16; a++) { const u = Math.cos(a * 0.3927), v = Math.sin(a * 0.3927); if (t.paved(x + u * 0.8, z + v * 0.8) && t.paved(x + u * 2.4, z + v * 2.4) && !t.paved(x - u * 0.5, z - v * 0.5) && !t.paved(x - u * 1.5, z - v * 1.5)) { k = a; break } }
      if (k < 0 || groups.some(([a, b]) => Math.hypot(a - x, b - z) < 15)) continue
      const a = k * 0.3927, along = [-Math.sin(a), Math.cos(a)], turn = Math.atan2(Math.cos(a), Math.sin(a)), kind = groups.length % 4, add = (f: number, d: number, up = 0, back = 0) => {
        const u = x + along[0] * d - Math.cos(a) * back, v = z + along[1] * d - Math.sin(a) * back; if (t.paved(u, v) || t.inside(u, v) || t.strewn(u, v) || Math.abs(t.level(u, v) - y) > 0.12) return
        this.loose.push(new Loose(f, u, t.level(u, v) + up, v, turn + (r() - 0.5) * 0.35))
      }
      groups.push([x, z])
      if (kind === 0) for (let i = 0; i < 4; i++) add(0, i * 1.15)
      else if (kind === 1) { add(1, 0); if (groups.length % 8 === 2) add(2, 0.7) }
      else if (kind === 2) { add(2, 0); add(2, 0, 0.32); add(2, 0, 0.64); add(3, 0.72); add(3, 0.72, 0.3); add(2, 1.42) }
      else { add(4, 0); add(4, 0, 0.26); add(4, 0.5); add(4, 0.5, 0.26); add(4, 0.5, 0.52); add(3, 1.1) }
    }
  }
  private show(i: number) { const q = this.loose[i], s = this.stands[q.form], n = this.nth[i]; s.at.setXYZ(n, q.x, q.y, q.z); s.r.setXYZW(n, q.a, q.b, q.c, q.d); s.at.needsUpdate = s.r.needsUpdate = true }

  // ------------------------------------------------------------------ making it fly
  private few() { return [1, 0.75, 0.5, 0.35][ease.level] ?? 1 }
  /** Sparks from one spot, thrown away from what was hit and along the way it was going. */
  private sparks(n: number, x: number, y: number, z: number, nx: number, nz: number, vx: number, vz: number, v: number) {
    const r = Math.random; n = Math.round(n * this.few())
    for (let i = 0; i < n; i++) { const a = r() * 6.283, s = v * (0.25 + r() * 0.8), c = Math.cos(a) * 0.7, d = Math.sin(a) * 0.7; this.hot.put(0, x + (r() - 0.5) * 0.25, y + (r() - 0.5) * 0.2, z + (r() - 0.5) * 0.25, (nx * 0.6 + c) * s + vx * 0.45, (0.25 + r() * 0.75) * s * 0.8, (nz * 0.6 + d) * s + vz * 0.45, 0.35 + r() * 0.75, 0.010 + r() * 0.012, r) }
  }
  private drops(n: number, x: number, y: number, z: number, v: number, up: number, wide: number, big = 1) { const r = Math.random; n = Math.round(n * this.few()); for (let i = 0; i < n; i++) { const a = r() * 6.283, s = v * (0.4 + r() * 0.7); this.hot.put(1, x + Math.cos(a) * wide * r(), y, z + Math.sin(a) * wide * r(), Math.cos(a) * s, up * (0.4 + r() * 0.8), Math.sin(a) * s, 0.7 + r() * 0.7, (0.012 + r() * 0.014) * big, r) } }
  private flecks(kind: number, n: number, x: number, y: number, z: number, nx: number, nz: number, vx: number, vz: number, v: number, big: number) {
    const r = Math.random; n = Math.round(n * this.few())
    for (let i = 0; i < n; i++) { const a = r() * 6.283, s = v * (0.2 + r() * 0.7); this.chips.put(kind, x + (r() - 0.5) * 0.4, y + (r() - 0.5) * 0.25, z + (r() - 0.5) * 0.4, (nx * 0.7 + Math.cos(a) * 0.6) * s + vx * 0.35, (0.35 + r() * 0.8) * s * (kind === 3 ? 1.4 : 0.75), (nz * 0.7 + Math.sin(a) * 0.6) * s + vz * 0.35, kind === 3 ? 9 + r() * 5 : 8 + r() * 9, big * (0.5 + r()), r) }
  }
  private smoke(kind: number, n: number, x: number, y: number, z: number, vx: number, vz: number, v: number, up: number, big: number, long: number, wide = 0.3) {
    const r = Math.random; n = Math.max(1, Math.round(n * this.few()))
    for (let i = 0; i < n; i++) { const a = r() * 6.283, s = v * (0.3 + r() * 0.8); this.cloud.put(kind, x + Math.cos(a) * wide * r(), y + r() * 0.15, z + Math.sin(a) * wide * r(), Math.cos(a) * s + vx, up * (0.5 + r() * 0.8), Math.sin(a) * s + vz, long * (0.7 + r() * 0.6), big * (0.7 + r() * 0.7), r) }
  }

  /** The taxi ran into something. */
  private struck(b: Blow) {
    const { taxi } = this.town, wet = sky.uRain.value > 0.4, c = Math.cos(taxi.a), s = Math.sin(taxi.a), y = taxi.y, v = b.hard, k = Math.min(1, v / 13)
    const local = (x: number, z: number, o: THREE.Vector3) => o.set((x - taxi.x) * c - (z - taxi.z) * s, 0, (x - taxi.x) * s + (z - taxi.z) * c), at = local(b.x, b.z, _A)
    const f = b.nx * c - b.nz * s, q = b.nx * s + b.nz * c, kerb = b.what === 'kerb', post = b.what === 'post', mine = this.slots[0].dents
    // onto the outline of the car: where the wall is may be a little way inside or outside it
    if (Math.abs(f) > Math.abs(q) * 0.75) at.x = -Math.sign(f) * 2.3; else at.z = -Math.sign(q) * 0.84
    at.x = THREE.MathUtils.clamp(at.x, -2.3, 2.3); at.z = THREE.MathUtils.clamp(at.z, -0.84, 0.84); at.y = kerb ? 0.36 : post ? 0.55 : 0.62
    const deep = Math.min(0.34, Math.max(0, v - 2) * (post ? 0.05 : kerb ? 0.008 : 0.043)); if (deep > 0.008) mine.add(at.x, at.y, at.z, f, -0.1, q, deep, post ? 0.42 : 0.46 + v * 0.032)
    let glass = false
    const aim = at.z + (Math.random() - 0.5) * 0.5; if (!kerb && v > 4.2 && Math.abs(at.x) > 1.9) for (const e of [-1, 1]) { const i = (at.x > 0 ? 0 : 2) + (e < 0 ? 0 : 1); if (!mine.dark[i] && Math.abs(aim - e * 0.6) < 0.35 + k * 0.5) { mine.dark[i] = 1; glass = true; const [x, z] = [taxi.x + c * at.x + s * e * 0.57, taxi.z - s * at.x + c * e * 0.57]; this.flecks(0, 16, x, y + 0.69, z, b.nx, b.nz, taxi.vx, taxi.vz, 2.4 + v * 0.3, 0.035) } }
    const x = taxi.x + c * at.x + s * at.z, z = taxi.z - s * at.x + c * at.z, h = y + at.y
    this.sparks(kerb ? 5 + v : 14 + v * 4.5, x, h, z, b.nx, b.nz, taxi.vx, taxi.vz, 2.5 + v * 0.35)
    if (v > 4 && !kerb) { this.flecks(1, 2 + v * 0.7, x, h, z, b.nx, b.nz, 0, 0, 2 + v * 0.35, 0.05); this.flecks(2, 2 + v * 0.7, x, h - 0.15, z, b.nx, b.nz, 0, 0, 2 + v * 0.3, 0.06) }
    if (v > 3) { if (wet) { this.drops(10 + v * 3, x, y + 0.05, z, 2 + v * 0.25, 2 + v * 0.22, 0.5); this.smoke(3, 4 + v * 0.4, x, y + 0.15, z, 0, 0, 1.5, 0.9, 0.35, 0.9) } else this.smoke(0, 3 + v * 0.7, x, y + 0.2, z, b.nx * 0.8, b.nz * 0.8, 1.2 + v * 0.12, 0.7, 0.3, 1.5) }
    const e = this.ear; if (kerb) e.play('thud', k + 0.25); else e.play('crash', k + 0.12); if (glass) e.play('glass', 0.5 + k * 0.5)
    if (b.who) { this.due = { x: b.who.x, z: b.who.z, b: { ...b, shove: { ...b.shove } } }; e.play('horn', 1, 6) }
    if (v > 3.4) this.town.fares?.shaken(post ? 'post' : b.what === 'car' ? 'car' : 'wall', v, taxi)
    this.write()
  }
  private write() {
    this.slots.forEach((q, i) => { this.uDent.set(q.dents.at, i * DENTS * 4); this.uDir.set(q.dents.dir, i * DENTS * 4) }); const d = this.slots[0].dents.dark; this.uDark.set(d[0], d[1], d[2], d[3])
    this.hurt.value = this.slots.some((q) => q.dents.sum > 0) ? 1 : 0
  }
  /** A lamp post goes over; and its head reaches the ground. */
  private post(x: number, z: number, down: boolean, hx: number, hz: number) {
    const y = this.town.level(x, z)
    if (!down) { this.sparks(16, x, y + 0.25, z, 0, 0, 0, 0, 3.4); this.smoke(0, 4, x, y + 0.1, z, 0, 0, 0.8, 0.5, 0.3, 1.4); this.ear.play('post', 1); return }
    const h = this.town.level(hx, hz) + 0.15; this.sparks(34, hx, h, hz, 0, 0, 0, 0, 5); this.flecks(0, 14, hx, h, hz, 0, 0, 0, 0, 3, 0.04); this.smoke(0, 7, hx, h, hz, 0, 0, 1.4, 0.6, 0.4, 1.6, 0.6); this.ear.play('post', 0.6); this.ear.play('glass', 0.7)
  }
  /** The helicopter touched something, or came down hard. */
  private flying(what: 'blade' | 'land' | 'sea', x: number, y: number, z: number, nx: number, nz: number, hard: number) {
    if (what === 'blade') { this.worn += 0.3 + hard / 40; this.sparks(60 + hard * 1.5, x, y, z, nx, nz, -nz * 9, nx * 9, 11); this.flecks(2, 5, x, y, z, nx, nz, 0, 0, 5, 0.07); this.smoke(0, 5, x, y, z, nx, nz, 1.5, 0.2, 0.5, 1.4); this.ear.play('blade', 0.5 + hard / 40); return }
    if (what === 'sea') { this.drops(150, x, y, z, 5.5, 6.5 + hard * 0.4, 2.6, 2.6); this.smoke(3, 44, x, y + 0.2, z, 0, 0, 6.5, 3.6, 0.9, 1.7, 3.0); this.ear.play('splash', 0.6 + hard / 25); return }
    this.worn += hard > 9 ? 0.25 : 0; for (const s of [-1, 1]) this.sparks(9, x + s * 0.9, y + 0.05, z + s * 0.3, 0, 0, 0, 0, 3); this.smoke(0, 60, x, y + 0.1, z, 0, 0, 7.5, 0.8, 0.8, 2.1, 2.2); this.ear.play('thud', 0.5 + hard / 20)
  }

  // ------------------------------------------------------------------ every picture
  /** The traffic asks before it draws a car: is it where its lane says? `now` is what it tells others about where it is. */
  jolt = (c: Car, M: THREE.Matrix4, now: Near | undefined) => {
    const e = M.elements
    if (c.lane < 0) {
      const d = this.slots[0].dents; this.uWho[0].set(e[12], e[13], e[14], 1); if (!d.sum) return
      for (let i = 0; i < 4; i++) { _A.set(i < 2 ? 2.375 : -2.375, i < 2 ? 0.69 : 0.77, (i % 2 ? 1 : -1) * (i < 2 ? 0.57 : 0.62)).applyMatrix4(M); this.uOut[i].set(_A.x, _A.y, _A.z, 1 - d.dark[i]) }
      _A.set(6.775, 0.05, 0).applyMatrix4(M); this.uOut[4].set(_A.x, _A.y, _A.z, 1 - (d.dark[0] + d.dark[1]) / 2); _A.set(-3.375, 0.06, 0).applyMatrix4(M); this.uOut[5].set(_A.x, _A.y, _A.z, 1 - (d.dark[2] + d.dark[3]) / 2)
      return
    }
    let j = this.jolts.get(c)
    if (this.due && now && Math.hypot(now.x + (j?.x ?? 0) - this.due.x, now.z + (j?.z ?? 0) - this.due.z) < 1.4) {
      const { b } = this.due; this.due = null; if (!j) this.jolts.set(c, (j = new Jolt())); j.hit(b.shove, now.ax, now.az, c.kind === 'taxi' || c.kind === 'car' ? 1.4 : c.kind === 'suv' ? 1.8 : c.kind === 'mpv' ? 2.1 : c.kind === 'bus' ? 11 : c.kind === 'van' ? 2.4 : 3.6)
      // and its own dent, on whichever side it was
      let q = this.slots.find((s) => s.car === c); if (!q) { q = this.slots.slice(1).reduce((a, s) => (s.at < a.at ? s : a)); q.car = c; q.dents.mend() } q.at = ++this.n
      const u = b.x - now.x, w = b.z - now.z, f = u * now.ax + w * now.az, r = -u * now.az + w * now.ax, half = now.long / 2 - 0.05, wide = WIDE[c.kind] - 0.02, nx = -b.nx * now.ax - b.nz * now.az, nz = b.nx * now.az - b.nz * now.ax, front = Math.abs(nx) > Math.abs(nz) * 0.75
      const deep = Math.min(0.28, Math.max(0, b.hard - 2) * 0.034); if (deep > 0.008) q.dents.add(front ? -Math.sign(nx) * half : THREE.MathUtils.clamp(f, -half, half), 0.62, front ? THREE.MathUtils.clamp(r, -wide, wide) : -Math.sign(nz) * wide, nx, -0.1, nz, deep, 0.5 + b.hard * 0.03); this.write()
    }
    // one that was dented stays so, also when it has long driven on
    const slot = this.hurt.value ? this.slots.findIndex((s) => s.car === c) : -1
    if (j?.step(this.dt, c.v)) { this.jolts.delete(c); j = undefined }
    if (!j) { if (slot > 0) this.uWho[slot].set(e[12], e[13], e[14], 1); return }
    if (j.hold > 0) { c.v *= Math.exp(-this.dt * 6); if (c.v < 0.5) c.v = 0; c.brake = 1 }
    M.multiply(_M.makeRotationFromEuler(_E.set(j.tip.x, j.turn, j.dive.x))); e[12] += j.x; e[14] += j.z
    if (now) { now.x += j.x; now.z += j.z; now.v = c.v; now.ax = e[0]; now.az = e[2] }
    if (slot > 0) this.uWho[slot].set(e[12], e[13], e[14], 1)
    // the hazard lights, all four together
    if (j.hazard > 0 && this.blinks < WHO * 4 * 2 - 3) { const on = (j.age * 1.45) % 1 < 0.5 ? 1 : 0, h = (now?.long ?? 4.75) / 2 - 0.1, wide = WIDE[c.kind] - 0.12; for (let i = 0; i < 4; i++) { _A.set(i < 2 ? h : -h, 0.74, i % 2 ? wide : -wide).applyMatrix4(M); this.blinkAt.setXYZW(this.blinks++, _A.x, _A.y, _A.z, on) } }
  }

  /** Before the traffic is moved on. `on foot`: where he walks, if he does. */
  begin(dt: number) { this.dt = dt; this.blinks = 0; this.uWho.forEach((w, i) => { if (i) w.w = 0 }) }
  /** After it. */
  step(dt: number, man: THREE.Vector3 | null) {
    const t = this.town, { taxi, heli } = t, wet = sky.uRain.value > 0.4; taxi.still = heli.still = t.still
    // whoever is about in the street: he brakes for them, and nobody ends up in the car
    taxi.crowd = (taxi.driven && t.others?.['street']) || NOBODY; for (const o of taxi.crowd) if (Math.abs((o.y ?? taxi.y) - taxi.y) < 2) taxi.beside(o, this.room)
    this.due = null
    if (taxi.driven && !this.was) this.mend(); this.was = taxi.driven
    if (!heli.driven && this.flown) this.worn = 0; this.flown = heli.driven
    // along a wall: sparks for as long as it touches, and the paint suffers
    const rub = taxi.driven ? taxi.rub : null
    if (rub && rub.v > 0) {
      this.spark += dt * Math.min(16, rub.v) * (rub.what === 'kerb' ? 2.2 : 6.5); const c = Math.cos(taxi.a), s = Math.sin(taxi.a), side = Math.sign((rub.x - taxi.x) * s + (rub.z - taxi.z) * c) || 1, f = THREE.MathUtils.clamp((rub.x - taxi.x) * c - (rub.z - taxi.z) * s, -2.2, 2.2), x = taxi.x + c * f + s * side * 0.86, z = taxi.z - s * f + c * side * 0.86, n = Math.floor(this.spark); this.spark -= n
      if (n) { this.sparks(n / this.few(), x, taxi.y + (rub.what === 'kerb' ? 0.14 : 0.45), z, -s * side, -c * side, taxi.vx, taxi.vz, 1.6 + rub.v * 0.12); if (rub.what !== 'kerb' && Math.random() < dt * rub.v * 0.5) { this.slots[0].dents.add(f, 0.5, side * 0.84, 0, 0, -side, 0.025, 0.55); this.write() } }
      this.ear.scrape(Math.min(1, rub.v / 14) * (rub.what === 'kerb' ? 0.4 : 1))
    } else this.ear.scrape(0)
    // steam from under the bonnet, smoke from the engine
    const sum = this.slots[0].dents.sum, front = this.nose
    if (taxi.driven && sum > 1.3 && front) { this.puff += dt * Math.min(9, 3 + sum * 1.4); while (this.puff > 1) { this.puff--; const c = Math.cos(taxi.a), s = Math.sin(taxi.a), e = (Math.random() - 0.5) * 1.1; this.smoke(sum > 6 ? 2 : 1, 1, taxi.x + c * 1.9 + s * e, taxi.y + 0.92, taxi.z - s * 1.9 + c * e, taxi.vx * 0.3, taxi.vz * 0.3, 0.3, 1.1, 0.22, 1.5, 0.1) } }
    else if (heli.driven && this.worn > 1) { this.puff += dt * 16; while (this.puff > 1) { this.puff--; const c = Math.cos(heli.a), s = Math.sin(heli.a); this.smoke(2, 1, heli.x - c * 1.6, heli.y + 2.7, heli.z + s * 1.6, heli.vx * 0.15, heli.vz * 0.15, 0.6, 0.6, 0.7, 2.4, 0.25) } }
    this.stood(dt, man, wet); this.draw(dt)
  }
  /** has it been hit in front? */
  private get nose() { const { at } = this.slots[0].dents; for (let i = 0; i < DENTS; i++) if (at[i * 4 + 3] > 0.05 && at[i * 4] > 1.4) return true; return false }

  /** What stands at the kerb: struck by the car, nudged by a foot, pushed out of the way by the traffic, and put back when nobody is near. */
  private stood(dt: number, man: THREE.Vector3 | null, wet: boolean) {
    const { taxi, heli, cars } = this.town, c = Math.cos(taxi.a), s = Math.sin(taxi.a), v = Math.hypot(taxi.vx, taxi.vz), walks = man && !taxi.driven && !heli.driven
    for (let i = 0; i < this.loose.length; i++) {
      const q = this.loose[i], F = FORMS[q.form], u = q.x - taxi.x, w = q.z - taxi.z
      if (taxi.driven && v > 0.4 && u * u + w * w < 9 && q.y < taxi.y + 1.6) {
        const f = c * u - s * w, r = s * u + c * w, a = 2.36 + F.r * 0.8 - Math.abs(f), b = 0.86 + F.r * 0.8 - Math.abs(r)
        if (a > 0 && b > 0) {
          const end = a < b, d = Math.sign(end ? f : r) || 1, nx = end ? c * d : s * d, nz = end ? -s * d : c * d, by = end ? a : b; q.x += nx * by; q.z += nz * by
          const into = taxi.vx * nx + taxi.vz * nz - (q.vx * nx + q.vz * nz)
          if (into > 0) {
            const fresh = !q.awake, give = 1 / (1 + F.kg / 60), j = into * (1.12 + F.back * 0.4) * give; q.kick(nx * j + taxi.vx * 0.12 + (Math.random() - 0.5) * v * 0.18, Math.min(4.6, 0.5 + into * 0.24) * (q.form === 4 ? 0.5 : 1), nz * j + taxi.vz * 0.12 + (Math.random() - 0.5) * v * 0.18, -0.12)
            if (into > 1.2) this.ear.play('thing', Math.min(1, 0.25 + into / 12)); if (fresh) for (const o of this.loose) if (o !== q && !o.awake && Math.hypot(o.x - q.home[0], o.z - q.home[2]) < 0.5) o.kick(0, 0.01, 0, 0) // what lies on top comes down
            if (fresh && into > 4) { if (q.form === 4) this.flecks(3, 9, q.x, q.y + 0.2, q.z, nx, nz, taxi.vx, taxi.vz, 3.4, 0.11); if (F.kg > 5 && !taxi.still) taxi.knock = Math.max(taxi.knock, 0.16); if (wet) this.drops(8, q.x, q.y, q.z, 2.4, 2, 0.2) }
          }
        }
      } else if (walks) {
        const x = q.x - man.x, z = q.z - man.z, d = Math.hypot(x, z), far = F.r * 0.8 + 0.22
        if (d < far && d > 0.01 && Math.abs(q.y - man.y) < 1) { const k = F.kg > 5 ? 0.35 : 1; q.x += (x / d) * (far - d); q.z += (z / d) * (far - d); if (Math.hypot(q.vx, q.vz) < 0.6) { q.kick((x / d) * 1.1 * k, 0.25 * k, (z / d) * 1.1 * k, 0.1); this.ear.play('thing', 0.18) } }
      }
      if (q.moved && q.since > 0.3) for (const o of cars.near) if (!o.mine && o.v > 1) { const x = q.x - o.x, z = q.z - o.z, f = x * o.ax + z * o.az, r = -x * o.az + z * o.ax; if (f > 0 && f < o.long / 2 + 0.3 && Math.abs(r) < 1.1 + F.r * 0.5) { q.kick(o.ax * o.v * 1.1 - o.az * Math.sign(r || 1) * 1.6, 1.4, o.az * o.v * 1.1 + o.ax * Math.sign(r || 1) * 1.6, -0.1); this.ear.play('thing', 0.5, 12); break } }
      if (q.awake) { q.step(dt, this.level, this.shut); this.show(i) }
      else if (q.moved) { q.since += dt; const at = taxi.driven ? taxi : man; if (q.since > 14 && (!at || (Math.hypot(at.x - q.x, at.z - q.z) > 60 && Math.hypot(at.x - q.home[0], at.z - q.home[2]) > 60))) { q.back(); this.show(i) } }
    }
  }

  private draw(dt: number) {
    const { hot, chips, cloud } = this, [a, b, c, d] = this.meshes, h = Math.min(dt, 0.05)
    if (hot.live) { hot.step(h, this.level); let n = 0; for (let i = 0; i < hot.used; i++) { const q = hot.q, k = i * 4; if (q[k + 1] <= 0) continue; this.hotAt.setXYZW(n, hot.p[i * 3], hot.p[i * 3 + 1], hot.p[i * 3 + 2], q[k] / q[k + 1]); this.hotV.setXYZW(n, hot.v[i * 3], hot.v[i * 3 + 1], hot.v[i * 3 + 2], q[k + 2]); this.hotK.setXY(n++, 0, q[k + 3]) } a.geometry.instanceCount = n; this.hotAt.needsUpdate = this.hotV.needsUpdate = this.hotK.needsUpdate = true }
    a.visible = hot.live > 0
    if (chips.live) { chips.step(h, this.level); let n = 0; for (let i = 0; i < chips.used; i++) { const q = chips.q, k = i * 4, r = i * 5; if (q[k + 1] <= 0) continue; this.chipAt.setXYZ(n, chips.p[i * 3], chips.p[i * 3 + 1], chips.p[i * 3 + 2]); this.chipR.setXYZW(n, chips.r[r], chips.r[r + 1], chips.r[r + 2], chips.r[r + 3]); this.chipK.setXYZ(n++, q[k + 2] * Math.min(1, (q[k + 1] - q[k]) * 2), q[k + 3], (i * 0.618) % 1) } b.geometry.instanceCount = n; this.chipAt.needsUpdate = this.chipR.needsUpdate = this.chipK.needsUpdate = true }
    b.visible = chips.live > 0
    if (cloud.live) { cloud.step(h, this.level); let n = 0; for (let i = 0; i < cloud.used; i++) { const q = cloud.q, k = i * 4; if (q[k + 1] <= 0) continue; this.cloudAt.setXYZW(n, cloud.p[i * 3], cloud.p[i * 3 + 1], cloud.p[i * 3 + 2], q[k] / q[k + 1]); this.cloudK.setXYZ(n++, q[k + 2], q[k + 3], (cloud.r[i * 5 + 1] + 1) / 2) } c.geometry.instanceCount = n; this.cloudAt.needsUpdate = this.cloudK.needsUpdate = true }
    c.visible = cloud.live > 0
    d.visible = this.blinks > 0; d.geometry.instanceCount = this.blinks; if (this.blinks) this.blinkAt.needsUpdate = true
    if (this.warm > 0) { this.warm--; for (const m of [a, b, c, d]) if (!m.visible) { m.visible = true; m.geometry.instanceCount = 1 } }
  }

  /** The helicopter on its pad again, as new. */
  home() { this.town.heli.home(); this.worn = 0 }
  /** The taxi as new. */
  mend() { this.slots[0].dents.mend(); this.puff = 0; this.write() }
  /** Everything as it was, at once: somebody has gone somewhere else. */
  calm() {
    this.mend(); for (const q of this.slots) { q.car = null; q.dents.mend() } this.write(); this.jolts.clear(); this.due = null; this.worn = this.blinks = this.spark = 0
    this.hot.clear(); this.chips.clear(); this.cloud.clear(); for (const m of this.meshes.slice(0, 4)) m.visible = false
    this.loose.forEach((q, i) => { if (q.moved) { q.back(); this.show(i) } }); this.ear.scrape(0); this.ear.hush()
  }
}
const _A = new THREE.Vector3(), _E = new THREE.Euler(0, 0, 0, 'YZX'), _M = new THREE.Matrix4()
