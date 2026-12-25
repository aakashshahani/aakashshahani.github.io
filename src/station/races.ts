import * as THREE from 'three'
import { poster } from './poster'
import type { Engine } from './engine'
import type { Crowd, Ground, Person } from './people'
import * as sound from './sound'
import { gallery } from './gallery'
import { sign } from './signs'
import { Bag, SANS, breath, dice, hue, type Three } from './night'
import { GALLOP } from './horse'
import { model } from './model'
import { SILKS } from './runners'

/** A night at the races: a floodlit grass track in the middle of the city. Hong Kong races right-handed, so from
 * the stands the field comes from the right and goes away to the left. Ten horses run.
 * Nobody can bet: a visitor picks one, and watches. The track runs along x, with the winning post at x = 0. */

// the course: two straights and two half circles. The distance still to go, d, is 0 at the post.
const RAIL = -4, WIDE = 25, INNER = RAIL - WIDE, RIN = 82, X1 = 175, X0 = -135, CZ = INNER - RIN, LANE = 1.12
const BEND = Math.PI * (RIN + 7), START = 560
const COATS = ['#452616', '#21150f', '#5c3220', '#371e13', '#8f8f8d', '#4c2a18', '#191312', '#663a24', '#3f2317', '#523020']
const STONE = 1, GLOW = 2, PAINT = 3, LEAF = 5

/** Where a horse is with d metres to go, o metres out from the inside rail, and which way it faces. */
function spot(d: number, o: number, out: THREE.Vector4) {
  const L = X1, r = RIN + o
  if (d <= L && d >= X0) return out.set(d, 0, INNER + o, -Math.PI / 2)
  if (d > L && d <= L + BEND) { const a = ((d - L) / BEND) * Math.PI; return out.set(X1 + Math.sin(a) * r, 0, CZ + Math.cos(a) * r, -Math.PI / 2 + a) }
  if (d > L + BEND) return out.set(X1 - (d - L - BEND), 0, CZ - r, Math.PI / 2)
  const a = Math.min(Math.PI, ((X0 - d) / BEND) * Math.PI); return out.set(X0 - Math.sin(a) * r, 0, CZ + Math.cos(a) * r, -Math.PI / 2 - a)
}

const COMMON = `
  uniform float t;
  float h1( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  // four banks of floodlights, high on masts: everything on the course is lit from all round
  const vec3 LA = vec3( 0.42, 0.72, 0.55 ), LB = vec3( -0.50, 0.70, 0.51 ), LC = vec3( 0.10, 0.70, -0.70 ), WARM = vec3( 1.0, 0.97, 0.90 );
  float ring( vec2 p ) { vec2 q = vec2( max( max( p.x - ${X1}.0, ${X0}.0 - p.x ), 0.0 ), p.y - ( ${CZ}.0 ) ); return length( q ) - ${RIN}.0; } // metres out from the inside rail
  float flood( vec3 p ) { float r = ring( p.xz ); return mix( 0.50, 1.0, smoothstep( -26.0, -2.0, r ) ) * mix( 1.0, 0.16, smoothstep( ${WIDE}.0, ${WIDE}.0 + 16.0, r ) ) * smoothstep( 46.0, 8.0, p.y ); }
  vec3 lit( vec3 N, vec3 p ) { return vec3( 0.045, 0.050, 0.080 ) * ( 1.0 + 0.4 * N.y ) + flood( p ) * WARM * ( 0.62 * max( dot( N, LA ), 0.0 ) + 0.56 * max( dot( N, LB ), 0.0 ) + 0.34 * max( dot( N, LC ), 0.0 ) + 0.10 ); }
  vec3 air( vec3 c, vec3 p ) { float d = distance( p, cameraPosition ); return mix( c, vec3( 0.050, 0.055, 0.082 ), 1.0 - exp( -d * 0.00135 ) ); }`
const V = `attribute vec3 color; attribute vec4 look; varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k;
  void main() { w = position; n = normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const SOLID = `varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; ${COMMON}
  void main() {
    int kind = int( k.x + 0.5 ); vec3 N = normalize( n ), E = normalize( cameraPosition - w ), a = c; if ( dot( N, E ) < 0.0 ) N = -N;
    if ( kind == ${GLOW} ) { gl_FragColor = vec4( air( c, w ), 1.0 ); return; }
    float near = smoothstep( 40.0, 6.0, distance( w, cameraPosition ) );
    if ( kind == ${STONE} ) { vec2 q = abs( N.y ) > 0.6 ? w.xz : vec2( w.x + w.z, w.y ), f = abs( fract( q / 0.6 ) - 0.5 ), px = fwidth( q / 0.6 ); if ( abs( N.y ) > 0.6 ) a *= 1.0 - 0.35 * max( smoothstep( 0.48 - px.x, 0.5, f.x ), smoothstep( 0.48 - px.y, 0.5, f.y ) ) * smoothstep( 0.8, 0.2, px.x ); a *= 0.82 + 0.2 * h1( floor( q / 0.6 ) ) + 0.2 * ( ns( q * 40.0 ) - 0.5 ) * near; }
    if ( kind == ${STONE} && N.y > 0.6 && w.y < 0.1 ) {
      // the paving: spilt beer, old gum, torn slips that did not win
      float wet = smoothstep( 0.60, 0.74, ns( w.xz * 0.75 + 3.0 ) * 0.7 + ns( w.xz * 3.1 ) * 0.3 ); a *= mix( 1.0, 0.55, wet ) * ( 0.86 + 0.26 * ns( w.xz * 0.35 ) );
      vec2 q = w.xz / 0.62, id = floor( q ), f = fract( q ) - 0.5 - 0.56 * ( vec2( h1( id ), h1( id + 5.0 ) ) - 0.5 ); float b = h1( id + 9.0 ) * 6.283; f = mat2( cos( b ), sin( b ), -sin( b ), cos( b ) ) * f * 0.62;
      float px = fwidth( w.x ) + fwidth( w.z ), slip = step( 0.74, h1( id + 2.0 ) ) * ( 1.0 - smoothstep( 0.0, px, max( abs( f.x ) - 0.042, abs( f.y ) - 0.022 ) ) ); a = mix( a, mix( vec3( 0.50, 0.49, 0.44 ), vec3( 0.46, 0.33, 0.36 ), step( 0.6, h1( id + 4.0 ) ) ) * ( 0.8 + 0.2 * step( 0.4, fract( f.y * 160.0 ) ) ), slip * near );
      gl_FragColor = vec4( a * lit( N, w ) + a * k.w * vec3( 1.0, 0.82, 0.60 ), 1.0 );
      // the lamps on their strings, and what the damp patches give back of them
      vec3 R = reflect( -E, vec3( 0.0, 1.0, 0.0 ) ); for ( int i = 0; i < 2; i++ ) { float z = i == 0 ? 1.2 : 8.6, d = w.z - z; gl_FragColor.rgb += a * vec3( 1.0, 0.66, 0.32 ) * 1.5 / ( 1.0 + d * d * 0.55 ); vec3 h = w + R * ( 3.8 / max( R.y, 0.03 ) ); gl_FragColor.rgb += vec3( 1.0, 0.66, 0.32 ) * 0.5 * wet * smoothstep( 0.9, 0.0, abs( h.z - z ) ) * ( 0.5 + 0.5 * ns( vec2( h.x * 1.3, w.z * 2.0 ) ) ) * pow( 1.0 - E.y, 2.0 ); }
      gl_FragColor.rgb = air( gl_FragColor.rgb, w ); return;
    }
    if ( kind == ${LEAF} ) a *= 0.45 + 1.1 * ns( w.xy * 2.6 + w.z * 1.7 );
    vec3 g = lit( N, w ); if ( k.w > 0.0 ) g += vec3( 1.0, 0.82, 0.60 ) * k.w;
    float s = kind == ${PAINT} ? 0.35 * flood( w ) * pow( max( dot( N, normalize( LA + E ) ), 0.0 ), 40.0 ) : 0.0;
    gl_FragColor = vec4( air( a * g + s, w ), 1.0 );
  }`
const TURF = `varying vec3 w; ${COMMON}
  float line( float d, float wide ) { float a = fwidth( d ); return ( 1.0 - smoothstep( wide, wide + a * 1.3, abs( d ) ) ) * min( 1.0, wide * 2.5 / max( a, 0.001 ) ); }
  void main() {
    vec2 p = w.xz; float r = ring( p ), d = distance( w, cameraPosition ), track = step( 0.0, r ) * step( r, ${WIDE}.0 );
    // the mower goes up and down: light and dark bands across the track, squares on the pitches inside
    float along = r > -2.0 && ( p.x > ${X1}.0 || p.x < ${X0}.0 ) ? atan( p.y - ( ${CZ}.0 ), abs( p.x - ( p.x > 0.0 ? ${X1}.0 : ${X0}.0 ) ) ) * ${RIN + 10}.0 : p.x;
    float band = smoothstep( -0.12, 0.12, sin( along * 0.349 ) ), deep = smoothstep( -0.15, 0.15, sin( p.x * 0.42 ) );
    float tuft = ns( p * 1.3 ) * 0.4 + ns( p * 5.0 ) * 0.3 + ns( p * vec2( 60.0, 24.0 ) ) * 0.3 * smoothstep( 30.0, 4.0, d ) + 0.15 * smoothstep( 4.0, 30.0, d );
    vec3 a = mix( vec3( 0.023, 0.052, 0.017 ), vec3( 0.046, 0.088, 0.027 ), track > 0.5 ? band : deep ) * ( 0.55 + 0.86 * tuft );
    // close up: blades lying every way, drier ones among them, and where hooves have dug in
    float close = smoothstep( 16.0, 3.0, d ), blade = ns( p * vec2( 150.0, 46.0 ) + ns( p * 7.0 ) * 6.0 ); a *= mix( 1.0, 0.50 + 1.0 * blade, close * 0.8 ); a = mix( a, vec3( 0.105, 0.100, 0.042 ), close * 0.35 * smoothstep( 0.68, 0.86, ns( p * vec2( 88.0, 30.0 ) + 9.0 ) ) );
    { vec2 g = p / vec2( 0.62, 0.46 ), id = floor( g ), f = fract( g ) - 0.5 - 0.5 * ( vec2( h1( id ), h1( id + 5.0 ) ) - 0.5 ); a = mix( a, vec3( 0.022, 0.018, 0.011 ), track * step( 0.72, h1( id + 2.0 ) ) * smoothstep( 0.17, 0.07, length( f * vec2( 1.0, 1.5 ) ) ) * smoothstep( 34.0, 8.0, d ) * 0.7 ); }
    a *= 1.0 - 0.42 * exp( -abs( r ) * 3.0 ) - 0.42 * exp( -abs( r - ${WIDE}.0 ) * 3.0 ); // under the rails, where the mower does not reach
    if ( track > 0.5 ) a = mix( a, vec3( 0.066, 0.058, 0.028 ), 0.45 * smoothstep( 0.55, 0.8, ns( p * vec2( 0.5, 2.0 ) ) ) * smoothstep( 14.0, 3.0, r ) );
    else if ( r < 0.0 ) { // football pitches in the middle
      vec2 q = vec2( mod( p.x + 135.0, 77.5 ) - 38.75, p.y - ( ${CZ}.0 ) ); float L = max( line( max( abs( q.x ) - 33.0, abs( q.y ) - 50.0 ), 0.07 ), line( q.y, 0.07 ) * step( abs( q.x ), 33.0 ) ); L = max( L, line( length( q ) - 9.15, 0.07 ) ); L = max( L, line( max( abs( q.x ) - 20.1, abs( abs( q.y ) - 41.75 ) - 8.25 ), 0.07 ) );
      a = mix( a, vec3( 0.75 ), L * 0.8 * step( abs( p.x - 20.0 ), 155.0 ) ); }
    if ( r > ${WIDE}.0 ) a = vec3( 0.06, 0.062, 0.066 );
    vec3 g = lit( normalize( vec3( 0.0, 1.0, 0.0 ) + 0.5 * vec3( ns( p * 9.0 ) - 0.5, 0.0, ns( p * 9.0 + 5.0 ) - 0.5 ) ), w );
    gl_FragColor = vec4( air( a * g * 1.12, w ), 1.0 );
  }`
/** The city standing round it: a window for every flat. */
const CITY = `varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; ${COMMON}
  void main() {
    vec2 i = floor( u ), q = fract( u ), px = fwidth( u ); float far = smoothstep( 0.25, 0.9, max( px.x, px.y ) ), seed = h1( i + k.y * 31.0 ), col = h1( vec2( i.x, k.y ) );
    vec2 d = abs( q - vec2( 0.5, 0.55 ) ) - vec2( 0.20 + 0.20 * col, 0.27 ); float win = smoothstep( px.y, -px.y, max( d.x, d.y ) );
    float on = step( 0.62 + 0.10 * k.z, seed ), h = h1( i + 7.0 ); vec3 lamp = mix( vec3( 1.0, 0.66, 0.33 ), mix( vec3( 1.0, 0.88, 0.70 ), vec3( 0.72, 0.88, 1.0 ), step( 0.72, h ) ), step( 0.45, h ) ) * ( 0.10 + 0.72 * pow( h1( i + 3.0 ), 1.6 ) ) * mix( 1.0, 0.45 + 0.75 * q.y, 1.0 - far );
    vec3 N = normalize( n ); float glow = 0.055 + 0.30 * exp( -max( w.y, 0.0 ) / 26.0 ) * max( dot( N, normalize( vec3( 20.0, 20.0, ${CZ}.0 ) - w ) ), 0.12 );
    vec3 wall = c * ( 0.85 + 0.25 * ns( u * vec2( 0.7, 0.2 ) ) ) * glow * ( 1.0 - 0.35 * smoothstep( 0.10, 0.05, q.y ) );
    vec3 a = mix( wall, mix( vec3( 0.012, 0.016, 0.028 ), lamp, on ), win ); a = mix( a, wall * 0.75 + lamp * 0.26 * on * 0.62, far );
    if ( abs( N.y ) > 0.5 ) a = c * 0.03; gl_FragColor = vec4( air( a, w ), 1.0 );
  }`
const SKY = `varying vec3 d; ${COMMON} void main() { vec3 v = normalize( d ); float y = max( v.y, 0.0 ); vec3 a = mix( vec3( 0.090, 0.078, 0.110 ), vec3( 0.010, 0.014, 0.040 ), smoothstep( 0.0, 0.7, y ) ); vec2 p = v.xz / ( y + 0.2 ) * 1.3 + t * 0.005; float q = ns( p ) * 0.5 + ns( p * 2.2 ) * 0.3 + ns( p * 5.0 ) * 0.2; gl_FragColor = vec4( a + vec3( 0.070, 0.058, 0.074 ) * smoothstep( 0.4, 0.85, q ) * smoothstep( 0.0, 0.25, y ), 1.0 ); }`

const RUNNER_V = `attribute float part; attribute vec4 place; attribute vec3 gait; varying vec3 w; varying vec3 n; varying vec3 o; flat varying float kind; flat varying int who; ${GALLOP}
  void main() { vec3 p = position, m = normal; o = position; kind = part; who = int( gait.z + 0.5 ); gallop( p, m, part, gait.x, gait.y ); float s = sin( place.w ), c = cos( place.w ); w = vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ) + place.xyz; n = vec3( m.x * c + m.z * s, m.y, m.z * c - m.x * s ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const RUNNER_F = `varying vec3 w; varying vec3 n; varying vec3 o; flat varying float kind; flat varying int who; ${COMMON} uniform vec3 coat[ 10 ], one[ 10 ], two[ 10 ]; uniform sampler2D numbers;
  void main() {
    int k = int( kind + 0.5 ), m = who - ( who / 4 ) * 4; vec3 N = normalize( n ), E = normalize( cameraPosition - w ), a = coat[ who ]; float gloss = 0.30, hard = 26.0;
    float mus = ns( o.zy * vec2( 5.0, 7.0 ) + o.x * 3.0 );
    if ( k == 0 || k == 2 ) { a *= 0.72 + 0.5 * mus; a *= mix( 1.0, 0.55, smoothstep( 1.62, 1.75, o.z ) ); if ( k == 2 ) a = mix( a * 0.30, h1( vec2( float( who ), step( 0.0, o.x ) + 2.0 * step( 0.0, o.z ) ) ) > 0.72 ? vec3( 0.62 ) : a * 0.25, smoothstep( 0.50, 0.40, o.y ) * smoothstep( 0.07, 0.11, o.y ) ); if ( o.z > 1.2 && abs( o.x ) < 0.022 && who * 7 - ( who * 7 / 5 ) * 5 < 2 && N.y > 0.0 ) a = vec3( 0.62 ); if ( length( vec3( abs( o.x ) - 0.095, o.y - 1.83, o.z - 1.32 ) ) < 0.026 ) { a = vec3( 0.004 ); gloss = 0.9; hard = 90.0; } }
    if ( k == 0 ) { // bridle, reins and girth
      vec2 q = o.zy - vec2( 1.20, 1.84 ), dir = normalize( vec2( 0.42, -0.27 ) ); float along = dot( q, dir ), off = dot( q, vec2( -dir.y, dir.x ) ), strap = 1.0;
      if ( o.z > 1.06 ) { strap = min( strap, abs( along - 0.31 ) ); strap = min( strap, abs( along + 0.02 + off * 0.35 ) ); if ( along > 0.0 && along < 0.42 ) strap = min( strap, abs( off + 0.035 - along * 0.05 ) ); }
      vec2 g = o.zy - vec2( 1.47, 1.60 ), h = vec2( 0.68, 1.72 ) - vec2( 1.47, 1.60 ); float f = clamp( dot( g, h ) / dot( h, h ), 0.0, 1.0 ); if ( abs( o.x ) > 0.05 ) strap = min( strap, length( g - h * f + vec2( 0.0, 0.05 * sin( 3.14 * f ) ) ) );
      if ( strap < 0.0125 || ( abs( o.z - 0.02 ) < 0.045 && o.y < 1.14 ) ) { a = vec3( 0.010 ); gloss = 0.4; }
      N = normalize( N + 0.16 * vec3( 0.0, ns( o.zy * 11.0 ) - 0.5, ns( o.zy * 11.0 + 7.0 ) - 0.5 ) ); }
    if ( k == 0 || k == 2 ) {} else if ( k == 1 ) { a = who == 4 ? vec3( 0.35 ) : vec3( 0.014, 0.010, 0.008 ); a *= 0.6 + 0.8 * ns( vec2( o.z * 9.0, o.y * 60.0 ) ); gloss = 0.15; }
    else if ( k == 3 ) { a = vec3( 0.74 ); gloss = 0.04; float s = sign( o.x ); vec2 q = vec2( 0.5 - s * ( o.z + 0.13 ) / 0.36, ( o.y - 1.16 ) / 0.30 ); if ( q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && abs( o.x ) > 0.12 ) a *= texture2D( numbers, vec2( ( q.x + float( who ) ) / 10.0, q.y ) ).rgb; if ( o.y > 1.53 ) a = vec3( 0.02 ); }
    else if ( k == 4 ) { a = vec3( 0.76, 0.76, 0.73 ); gloss = 0.05; }
    else if ( k == 7 ) { a = vec3( 0.012 ); gloss = 0.5; hard = 60.0; }
    else if ( k == 8 ) { a = o.z > 0.6 && o.y > 2.05 ? vec3( 0.36, 0.20, 0.135 ) : vec3( 0.36, 0.20, 0.135 ); gloss = 0.05; if ( o.y > 2.10 && o.y < 2.15 && o.z > 0.58 ) a = vec3( 0.02 ); }
    else { float s = m == 0 ? step( 0.5, fract( o.z * 5.5 ) ) : m == 1 ? step( 0.055, abs( o.x ) ) : m == 2 ? step( 0.5, fract( ( o.z + abs( o.x ) * 1.4 ) * 3.4 ) ) : step( 0.27, length( fract( vec2( o.x, o.z ) * 9.0 ) - 0.5 ) ); a = k == 6 ? mix( two[ who ], one[ who ], step( 0.03, abs( o.x ) ) ) : mix( two[ who ], one[ who ], s ); gloss = k == 6 ? 0.35 : 0.14; a *= 0.86 + 0.24 * ns( o.zy * 24.0 ); }
    vec3 g = lit( N, w ) * ( 0.55 + 0.45 * smoothstep( 0.1, 1.1, w.y ) ); float s = pow( max( dot( N, normalize( LA + E ) ), 0.0 ), hard ) + pow( max( dot( N, normalize( LB + E ) ), 0.0 ), hard ) + 0.5 * pow( max( dot( N, normalize( LC + E ) ), 0.0 ), hard );
    g += vec3( 0.030, 0.060, 0.018 ) * max( -N.y, 0.0 ) * flood( w ); // light off the grass
    gl_FragColor = vec4( air( a * g + s * gloss * 0.42 * WARM * flood( w ), w ), 1.0 );
  }`

export type Stage = 'pick' | 'race' | 'done'
/** The number on the card while nobody has picked: whole seconds, never less than none. */
export const secondsLeft = (wait: number) => Math.max(0, Math.ceil(wait))
/** How the race went for him: nothing to feel if he picked no horse. */
export const outcome = (order: number[], mine: number) => (mine < 0 || !order.length ? '' : order[0] === mine ? 'won' : 'lost')
/** A pose that comes on in a fifth of a second and leaves in a quarter: how much of it there is `t` seconds into `secs`. */
export const swell = (t: number, secs: number) => Math.max(0, Math.min(1, t * 5, (secs - t) * 4))
export class Races {
  root = new THREE.Group()
  ground: Ground = { edges: [-15, 15, -2.4, 7.4], camera: [-16.4, 16.4, -2.9, 10.2], back: 3.2, roof: 9, blocks: [[-7.4, -5.8, 2.4, 4.0], [5.4, 7.0, 3.2, 4.8]] }
  start = { x: 1.2, z: 6.6, heading: Math.PI }
  stage: Stage = 'pick'
  mine = -1
  /** who came in, first to last */
  order: number[] = []
  onStage?: (s: Stage) => void
  /** what the commentator says, by name */
  onCall?: (what: string) => void
  /** how near the horses are, 0 to 1, and which side they are on */
  near = 0
  side = 0
  roar = 0
  /** for people who asked for less movement: no race until they pick a horse, and nobody jumping */
  calm = false
  /** which way to look to see the field come home, or null when there is nothing to follow */
  follow: number | null = null
  private names: string[]
  private box = { t: { value: 0 }, cheer: { value: 0 } }
  private place = new Float32Array(40)
  private gait = new Float32Array(30)
  private herd!: THREE.InstancedBufferGeometry
  private clock = 0
  private wait = 16
  private gaps: number[][] = []
  private togo = new Float32Array(10)
  private said = 0
  private e: Engine
  private eye = new THREE.PerspectiveCamera(20, 2.5, 1, 1500)
  private tv = new THREE.WebGLRenderTarget(800, 320, { type: THREE.HalfFloatType, samples: 2 })
  private screen!: THREE.Group
  private strip!: THREE.Texture
  private shown = ''
  private odd = 0
  private took = 0.016
  private r = dice(77)
  private at = new THREE.Vector4()
  private look = new THREE.Vector3()
  // the people standing near him, and him: they cheer, and take the result to heart
  private folk: Person[] = []
  private him: Person | null = null
  private right: THREE.Object3D | undefined
  private shouted = 9 // seconds since he last called out
  private since = 9 // seconds since the result
  private how: '' | 'won' | 'lost' = ''
  private posed = false
  private slip = new THREE.Group()
  private face: THREE.CanvasTexture | null = null
  private to = new THREE.Vector3()
  private held = new THREE.Vector3()

  constructor(e: Engine, names: string[]) { this.e = e; this.names = names; this.line(); this.root.add(poster('races')) }

  async build(crowd: Crowd) {
    const horse = model('horse') // under way while the course goes up
    const B = new Bag(), jobs = [() => this.turf(), () => this.rails(B), () => this.apron(B), () => this.stand(B), () => this.masts(B), () => this.trees(B), () => this.put(B.mesh(new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: V, fragmentShader: SOLID, side: THREE.DoubleSide }))), () => this.city(), () => this.sky(), () => this.big()]
    for (const j of jobs) { j(); await breath() }
    this.put(await gallery(this.e.renderer, crowd, this.seats, this.box, COMMON))
    this.runners(await horse)
    this.ticket()
    this.move(0)
  }
  private put<T extends THREE.Object3D>(o: T) { o.frustumCulled = false; this.root.add(o); return o }

  private turf() {
    const g = new THREE.PlaneGeometry(900, 700).rotateX(-Math.PI / 2).translate(20, 0, CZ)
    this.put(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: 'varying vec3 w; void main() { w = position; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: TURF })))
  }
  /** White running rails, inside and out, and the winning post. */
  private rails(B: Bag) {
    const white = hue('#f4f4f0', 0.85), p = new THREE.Vector4(), q = new THREE.Vector4(), total = X1 - X0 + BEND, n = 260
    for (const o of [0, WIDE]) for (let i = 0; i < n; i++) {
      const at = (k: number, v: THREE.Vector4) => { const half = n / 2, s = k <= half ? X0 + (k / half) * total : 0; if (k <= half) spot(s, o, v); else { spot(X0 + ((k - half) / half) * total, o, v); v.set(X0 + X1 - v.x, 0, 2 * CZ - v.z, 0) } return v }
      at(i, p); at(i + 1, q)
      if (o && p.z > -5 && Math.abs(p.x) < 0.1) continue
      B.rod([p.x, 1.1, p.z], [q.x, 1.1, q.z], 0.055, white, 6, PAINT)
      if (o) B.rod([p.x, 0.62, p.z], [q.x, 0.62, q.z], 0.03, white, 5, PAINT)
      B.rod([p.x, 0, p.z], [p.x, 1.1, p.z], 0.035, white, 5, PAINT)
    }
    for (const z of [INNER - 0.9]) { B.rod([0, 0, z], [0, 5.2, z], 0.09, white, 10, PAINT); for (const s of [-1, 1]) { const N: Three = [s, 0, 0]; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832, b = ((i + 1) / 28) * 6.2832, c = (k: number, r: number): Three => [s * 0.06, 5.7 + Math.sin(k) * r, z + Math.cos(k) * r]; B.quad(c(a, 0.42), c(b, 0.42), c(b, 0.72), c(a, 0.72), N, hue('#d01820', 0.9), PAINT); B.quad(c(a, 0), c(b, 0), c(b, 0.42), c(a, 0.42), N, white, PAINT) } } }
  }
  /** Where he stands: paving, tall tables with glasses on them, strings of lamps. */
  private apron(B: Bag) {
    const g = hue('#8b8a86', 0.5), dark = hue('#23262b', 0.6), wood = hue('#7c5230', 0.6)
    B.quad([-70, 0.03, 13], [70, 0.03, 13], [70, 0.03, RAIL + 0.3], [-70, 0.03, RAIL + 0.3], [0, 1, 0], g, STONE, 0, 1, 0.16)
    const spots: [number, number][] = [[-6.6, 3.2], [6.2, 4.0], [-13, 5.4], [13.6, 5.2], [-21, 3.6], [22, 3.8], [-30, 4.6], [31, 4.4]]
    for (const [x, z] of spots) {
      B.rod([x, 0, z], [x, 1.06, z], 0.045, dark, 8, PAINT, 0, 0.045, 1); B.rod([x, 0.03, z], [x, 0.06, z], 0.3, dark, 18, PAINT, 0, 0.05, 1); B.rod([x, 1.05, z], [x, 1.1, z], 0.4, wood, 24, PAINT, 0, 0.4, 1)
      for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, b = ((i + 1) / 24) * 6.2832; B.quad([x, 1.1, z], [x + Math.cos(a) * 0.4, 1.1, z + Math.sin(a) * 0.4], [x + Math.cos(b) * 0.4, 1.1, z + Math.sin(b) * 0.4], [x, 1.1, z], [0, 1, 0], wood, PAINT, 0, 1, 0.12) }
      for (const [a, k] of [[0.4, 0.8], [2.5, 0.45], [4.4, 0.62]]) { const X = x + Math.cos(a) * 0.2, Z = z + Math.sin(a) * 0.2; B.rod([X, 1.1, Z], [X, 1.1 + 0.15 * k, Z], 0.034, hue('#e89a1c', 0.85), 10, PAINT, 0, 0.036, 1); B.rod([X, 1.1 + 0.15 * k, Z], [X, 1.12 + 0.15 * k, Z], 0.037, hue('#fff6e0', 0.9), 10, PAINT, 0, 0.037, 1); B.rod([X, 1.12 + 0.15 * k, Z], [X, 1.27, Z], 0.037, hue('#aab4bc', 0.4), 10, PAINT, 0, 0.039, 1) }
    }
    // further along than anyone can walk, people two and three deep at the rail
    for (const s of [-1, 1]) for (let row = 0; row < 3; row++) for (let x = 17.5 + row * 0.3; x < 88; x += 0.55 + this.r() * 0.7) if (this.r() < 0.92 - row * 0.28) this.seats.push({ x: s * x, y: 0.03, z: RAIL + 1.35 + row * 0.75 + this.r() * 0.25, sit: false, light: 0.62 })
    // lamps on strings, from pole to pole
    for (const z of [1.2, 8.6]) for (let x = -49.5; x < 49; x += 11) {
      if (z > 2 || Math.abs(x) > 6) B.rod([x, 0, z], [x, 4.3, z], 0.05, dark, 6, PAINT)
      for (let i = 0; i < 14; i++) { const y = (k: number) => 4.25 - Math.sin((k / 14) * Math.PI) * 0.62; B.rod([x + (i / 14) * 11, y(i), z], [x + ((i + 1) / 14) * 11, y(i + 1), z], 0.008, dark, 3, PAINT); const X = x + ((i + 0.5) / 14) * 11, Y = y(i + 0.5) - 0.09; B.rod([X, Y - 0.05, z], [X, Y + 0.05, z], 0.042, [3.4, 2.3, 1.15], 7, GLOW, 0, 0.02) }
    }
  }
  /** The stands behind him: steps full of people under a long lit roof, floor over floor of glass above. */
  private seats: Parameters<typeof gallery>[2] = []
  private stand(B: Bag) {
    const grey = hue('#a9acb0', 0.5), dark = hue('#33373d', 0.6)
    for (let i = 0; i < 9; i++) { const y = 0.6 + i * 0.5, z = 14 + i * 1.05; B.quad([-90, y - 0.5, z], [90, y - 0.5, z], [90, y, z], [-90, y, z], [0, 0, -1], grey, STONE, 0, 1, 0.12); B.quad([-90, y, z], [90, y, z], [90, y, z + 1.05], [-90, y, z + 1.05], [0, 1, 0], grey, STONE, 0, 1, 0.16); for (let x = -84 + this.r(); x < 84; x += 0.62 + this.r() * 0.5) if (Math.abs(((x + 200) % 18) - 9) > 0.9 && this.r() < 0.8) this.seats.push({ x, y, z: z + 0.5, sit: this.r() < 0.5, light: 0.40 }) }

    for (let f = 0; f < 6; f++) {
      const y = 6.2 + f * 4.4, z = 23.6 - f * 0.9
      B.box(0, y, z + 5, 180, 0.5, 12, grey, STONE, 0, 1)
      for (let x = -90; x < 90; x += 6) { const on = this.r(), c: Three = on < 0.12 ? [0.1, 0.12, 0.16] : [0.95 + on * 0.3, 0.74 + on * 0.16, 0.45 + on * 0.2]; B.quad([x + 5.85, y + 0.3, z + 1.2], [x + 0.15, y + 0.3, z + 1.2], [x + 0.15, y + 4.1, z + 1.2], [x + 5.85, y + 4.1, z + 1.2], [0, 0, -1], [c[0] * 0.30, c[1] * 0.27, c[2] * 0.22], GLOW, 0, 1, 0, [0, 0, 1, 1], [c[0] * 0.07, c[1] * 0.06, c[2] * 0.055]); for (const q of [1.5, 3, 4.5]) B.box(x + q, y + 2.2, z + 1.15, 0.05, 3.8, 0.05, [0.05, 0.05, 0.055], GLOW); for (const q of [1.2, 2.9, 4.6]) if (on > 0.12) B.box(x + q, y + 3.75, z + 1.18, 0.5, 0.05, 0.02, [2.2, 1.7, 1.1], GLOW); for (let i = 0; i < 3; i++) if (this.r() < 0.7) { const X = x + 0.8 + this.r() * 4.4; B.box(X, y + 1.05, z + 1.1, 0.42, 1.5, 0.05, [0.03, 0.028, 0.032], GLOW) } }
      B.box(0, y + 0.42, z - 0.9, 180, 0.1, 0.1, hue('#e8e8e4', 0.7), PAINT, 0, 1)
    }
    B.box(0, 33, 20, 184, 0.7, 20, dark, PAINT, 0, 1); for (let x = -86; x <= 86; x += 4.3) B.box(x, 32.55, 10.6, 1.9, 0.2, 0.7, [5.5, 5.3, 4.8], GLOW)
    for (let x = -90; x <= 90; x += 18) B.rod([x, 5, 23], [x, 33, 17], 0.35, hue('#e8e8e4', 0.5), 8, PAINT)
  }
  private lamps: number[] = []
  private masts(B: Bag) {
    const steel = hue('#8d949c', 0.5), at: [number, number][] = [[-150, -20], [-90, CZ + 60], [-30, CZ - 70], [60, CZ - 70], [140, CZ - 60], [215, CZ + 40], [150, CZ + 62], [-190, CZ - 10], [262, CZ - 40], [230, -14]]
    for (const [x, z] of at) { B.rod([x, 0, z], [x, 39, z], 0.55, steel, 8, PAINT, 0, 0.3); const a = Math.atan2(20 - x, CZ - z), c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const o = (i - 2.5) * 1.15, X = x + o * c + s * 0.6, Z = z - o * s + c * 0.6, Y = 38 + j * 1.15; B.box(X, Y, Z, 0.8, 0.8, 0.8, [7, 6.8, 6.2], GLOW) } this.lamps.push(x + s, 39.8, z + c, 13) }
    for (let x = -80; x <= 80; x += 16) this.lamps.push(x, 32.4, 10.2, 5)
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('lamp', new THREE.InstancedBufferAttribute(new Float32Array(this.lamps), 4)); g.instanceCount = this.lamps.length / 4
    const m = this.put(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 lamp; varying vec2 q; void main() { q = position.xy; vec4 v = viewMatrix * vec4( lamp.xyz, 1.0 ); v.xy += position.xy * lamp.w; v.z += 1.5; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 q; void main() { float r = length( q ); gl_FragColor = vec4( vec3( 0.95, 0.97, 1.0 ) * ( 0.34 * pow( max( 1.0 - r, 0.0 ), 3.0 ) + 0.55 * pow( max( 1.0 - r * 2.6, 0.0 ), 2.0 ) ), 1.0 ); }' })))
    m.renderOrder = 5
  }
  private trees(B: Bag) {
    const r = this.r, leaf = hue('#3d5c2a', 0.4)
    for (let i = 0; i < 230; i++) { const a = r() * 6.2832, out = 15 + r() * 12, x = (Math.cos(a) > 0 ? X1 : X0) + Math.cos(a) * (RIN + WIDE + out), z = CZ + Math.sin(a) * (RIN + WIDE + out); const X = i % 2 ? x : X0 + r() * (X1 - X0), Z = i % 2 ? z : CZ - RIN - WIDE - out; if (Z > -12) continue; const h = 5 + r() * 7; for (let j = 0; j < 5; j++) { const y = h * (0.35 + j * 0.15), w = h * (0.42 - Math.abs(j - 1.6) * 0.09), o = (r() - 0.5) * 2; B.rod([X + o, y, Z], [X + o * 0.6, y + h * 0.2, Z + o], w, leaf, 7, LEAF, 0, w * 0.5) } }
  }
  private city() {
    const B = new Bag(), r = this.r, paint = ['#b9a78c', '#c8b4a0', '#9aa0a4', '#a89a94', '#b4b8b2', '#8a8f98', '#c4a898', '#a4aca0']
    for (let row = 0; row < 4; row++) for (let i = 0; i < 74 - row * 6; i++) {
      const a = (i / (74 - row * 6)) * 6.2832 + row * 0.3 + r() * 0.03, out = 28 + row * 44 + r() * 20, ex = Math.cos(a), ez = Math.sin(a), x = 20 + (ex > 0 ? 1 : -1) * 155 * Math.min(1, Math.abs(ex) * 1.7) + ex * (RIN + WIDE + out), z = CZ + ez * (RIN + WIDE + out)
      if (z > -26 && Math.abs(x) < 230) continue
      const w = 15 + r() * 13, d = 14 + r() * 10, h = (34 + r() ** 1.6 * 84) * (0.85 + row * 0.24), c = hue(paint[Math.floor(r() * paint.length)], 0.6), s = Math.floor(r() * 90), t = Math.atan2(20 - x, CZ - z) + (r() - 0.5) * 0.5, C = Math.cos(t), S = Math.sin(t)
      const p = (u: number, y: number, v: number): Three => [x + u * C + v * S, y, z - u * S + v * C], office = r() < 0.2 ? 1 : 0
      const wall = (u0: number, v0: number, u1: number, v1: number, N: Three, wide: number, y0: number, y1: number, k: number) => B.quad(p(u0, y0, v0), p(u1, y0, v1), p(u1, y1, v1), p(u0, y1, v0), N, c, 0, s + k, office, 0, [0, 0, Math.round(wide / 2.9), Math.round((y1 - y0) / 3.05)])
      const X = w / 2, Z = d / 2; wall(-X, Z, X, Z, [S, 0, C], w, -2, h, 0); wall(X, Z, X, -Z, [C, 0, -S], d, -2, h, 1); wall(-X, -Z, -X, Z, [-C, 0, S], d, -2, h, 2); B.quad(p(-X, h, Z), p(X, h, Z), p(X, h, -Z), p(-X, h, -Z), [0, 1, 0], c)
      wall(-X * 0.4, Z * 0.4, X * 0.4, Z * 0.4, [S, 0, C], w * 0.4, h, h + 5, 3); wall(X * 0.4, Z * 0.4, X * 0.4, -Z * 0.4, [C, 0, -S], d * 0.4, h, h + 5, 4); wall(-X * 0.4, -Z * 0.4, -X * 0.4, Z * 0.4, [-C, 0, S], d * 0.4, h, h + 5, 5)
    }
    this.put(B.mesh(new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: V, fragmentShader: CITY, side: THREE.DoubleSide })))
    // the hills behind
    const g = new THREE.PlaneGeometry(1, 1, 200, 1), p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) { const a = (p.getX(i) + 0.5) * 6.2832, v = p.getY(i) + 0.5, h = 150 + 60 * Math.sin(a * 3 + 1) + 36 * Math.sin(a * 7) + 14 * Math.sin(a * 17) + 6 * Math.sin(a * 41); p.setXYZ(i, 20 + Math.sin(a) * 640, v * h, CZ - Math.cos(a) * 600) }
    this.put(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, side: THREE.DoubleSide, vertexShader: 'varying vec3 w; void main() { w = position; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: `varying vec3 w; ${COMMON} void main() { float a = atan( w.x - 20.0, w.z ) * 90.0; vec3 c = vec3( 0.018, 0.026, 0.026 ) * ( 0.6 + 0.8 * ns( vec2( a, w.y * 0.12 ) ) ); vec2 q = vec2( a * 1.6, w.y * 0.16 ), i = floor( q ); c += vec3( 1.0, 0.75, 0.45 ) * step( 0.975, h1( i ) ) * smoothstep( 0.3, 0.05, length( fract( q ) - 0.5 ) ) * smoothstep( 130.0, 50.0, w.y ) * 0.7; gl_FragColor = vec4( air( c, w ), 1.0 ); }` })))
  }
  private sky() {
    const m = this.put(new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 18), new THREE.ShaderMaterial({ uniforms: this.box, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }', fragmentShader: SKY })))
    m.renderOrder = -5
  }
  /** The big screen in the middle: the race as television has it, and the order above it, clear of the heads in front. */
  private big() {
    const g = this.screen = this.put(new THREE.Group()), W = 34, H = W / 2.5, y = 9.5, z = INNER - 9, B = new Bag(), dark = hue('#1c2026', 0.6)
    B.box(0, y + 0.0, z - 0.7, W + 1.2, H + 5.2, 1.1, dark, PAINT); for (const x of [-12, 0, 12]) B.rod([x, -0.1, z - 1], [x, y - H / 2, z - 1], 0.45, dark, 8, PAINT)
    this.strip = sign(1024, 128, () => {})
    const vert = 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }'
    const tv = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ uniforms: { map: { value: this.tv.texture } }, vertexShader: vert, fragmentShader: 'varying vec2 u; uniform sampler2D map; void main() { vec3 c = texture2D( map, u ).rgb; vec2 q = fract( u * vec2( 400.0, 160.0 ) ) - 0.5, px = fwidth( u * vec2( 400.0, 160.0 ) ); float dot_ = mix( 1.25 - 1.1 * dot( q, q ), 1.0, smoothstep( 0.2, 0.6, px.x ) ); gl_FragColor = vec4( c * 1.12 * dot_ + 0.010, 1.0 ); }' }))
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(W, W / 8), new THREE.ShaderMaterial({ uniforms: { map: { value: this.strip } }, vertexShader: vert, fragmentShader: 'varying vec2 u; uniform sampler2D map; void main() { gl_FragColor = vec4( texture2D( map, u ).rgb * 0.95, 1.0 ); }' }))
    tv.position.set(0, y + 2.1 - W / 8, z); strip.position.set(0, y + 2.1 + H / 2 - W / 16, z); tv.frustumCulled = strip.frustumCulled = false
    g.add(B.mesh(new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: V, fragmentShader: SOLID, side: THREE.DoubleSide })), tv, strip)
  }
  /** The board: every row is measured first, so that no name runs into the next or off the edge. */
  private write(rows: [string, number, string][]) {
    // a tall window shows only the middle of the board: there the names stand one under the other
    const seen = THREE.MathUtils.clamp(Math.round((1.85 * this.e.camera.aspect - 0.17) * 20) / 20, 0.4, 1), stack = seen < 1 && rows.length > 1
    const key = JSON.stringify([rows, seen]); if (key === this.shown) return; this.shown = key
    this.strip.userData.redraw((c: CanvasRenderingContext2D, w: number, h: number) => {
      c.fillStyle = '#0a0f1a'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.textAlign = 'left'
      const big = `700 46px ${SANS}`, plain = `600 40px ${SANS}`, wide = (font: string, s: string) => { c.font = font; return c.measureText(s).width }
      const place = rows.some(([a]) => a) ? 40 : 0, long = rows.map(([, i, b]) => place + (i >= 0 ? 56 : 0) + wide(plain, b)), gap = 44
      const all = stack ? Math.max(...long) : long.reduce((a, b) => a + b, gap * (rows.length - 1)), k = Math.min(stack ? 0.86 : 1, (w * seen - 28) / all)
      let x = 0
      rows.forEach(([a, i, b], n) => {
        c.save(); c.translate((w - all * k) / 2 + x * k, stack ? h * (0.5 + (n - 1) * 0.32) : h / 2); c.scale(k, k)
        if (a) { c.fillStyle = '#ffc15a'; c.font = big; c.fillText(a, 0, 0) }
        if (i >= 0) { const s = stack ? 34 : 44; c.fillStyle = SILKS[i][0]; c.fillRect(place, -s / 2, s, s); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(place, -s / 2, s, s) }
        c.fillStyle = '#fff'; c.font = plain; c.fillText(b, place + (i >= 0 ? 56 : 0), 1); c.restore()
        if (!stack) x += long[n] + gap
      })
    })
  }
  private runners(g: THREE.BufferGeometry) {
    const h = this.herd = new THREE.InstancedBufferGeometry(); h.index = g.index; for (const k of ['position', 'normal', 'part']) h.setAttribute(k, g.getAttribute(k))
    h.setAttribute('place', new THREE.InstancedBufferAttribute(this.place, 4).setUsage(THREE.DynamicDrawUsage)); h.setAttribute('gait', new THREE.InstancedBufferAttribute(this.gait, 3).setUsage(THREE.DynamicDrawUsage)); h.instanceCount = 10
    const col = (s: string[]) => s.map((c) => new THREE.Vector3(...hue(c, 0.85)))
    const numbers = sign(1280, 128, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, 128); c.fillStyle = '#0c0e12'; c.font = `700 112px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 10; i++) c.fillText(String(i + 1), i * 128 + 64, 70) })
    this.put(new THREE.Mesh(h, new THREE.ShaderMaterial({ uniforms: { ...this.box, coat: { value: COATS.map((c) => new THREE.Vector3(...hue(c, 0.95))) }, one: { value: col(SILKS.map((c) => c[0])) }, two: { value: col(SILKS.map((c) => c[1])) }, numbers: { value: numbers } }, vertexShader: RUNNER_V, fragmentShader: RUNNER_F })))
    const s = new THREE.InstancedBufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0, -1], 3)); s.setAttribute('place', h.getAttribute('place')); s.instanceCount = 10
    const m = this.put(new THREE.Mesh(s, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 place; varying vec2 q; void main() { q = position.xz; float s = sin( place.w ), c = cos( place.w ); vec2 p = position.xz * vec2( 1.0, 1.9 ); gl_Position = projectionMatrix * viewMatrix * vec4( vec3( p.x * c + p.y * s, 0.02, p.y * c - p.x * s ) + place.xyz, 1.0 ); }', fragmentShader: 'varying vec2 q; void main() { float a = 0.0; for ( int i = 0; i < 3; i++ ) { float f = float( i ) * 2.1; a += smoothstep( 1.0, 0.1, length( ( q - 0.22 * vec2( sin( f ), cos( f ) ) ) * vec2( 1.9, 1.35 ) ) ); } gl_FragColor = vec4( 0.0, 0.008, 0.0, a * 0.25 ); }' })))
    m.renderOrder = 1
  }

  // -------------------------------------------------------------- the race
  /** Everybody back to the start. */
  private line() {
    this.stage = 'pick'; this.mine = -1; this.wait = 16; this.clock = 0; this.said = 0; this.order = []
    this.reset()
    this.gaps = Array.from({ length: 10 }, (_, i) => [0, 0, 0, 0, (i % 4) * 0.12])
  }
  /** Seconds until they go off by themselves, or null when they will not or already have. */
  get left() { return this.stage === 'pick' && !this.calm ? secondsLeft(this.wait) : null }
  /** Who is standing about, and which of them is him. */
  attend(folk: Person[], him: Person) { this.folk = folk; this.him = him; this.right = him.root.getObjectByName('Bip01_R_Hand') }
  /** He calls the field home, and whoever is at the rail with him does too. */
  cheer() {
    if (this.shouted < 0.6) return
    this.shouted = 0; sound.shout()
    for (const p of this.folk) if (this.atRail(p)) p.move.gesture('excited')
  }
  /** Arms down, slip away. */
  reset() {
    this.how = ''; this.since = this.shouted = 9; this.slip.visible = false
    this.watch = this.hot = 0
    if (this.posed) { this.posed = false; for (const p of this.folk) p.move.bow = p.move.twist = 0; if (this.him) this.him.move.bow = 0 }
  }
  private atRail(p: Person) { return p !== this.him && p.move.pos.z < -1.5 && Math.abs(p.move.pos.x) < 12 }
  /** His slip: the number he picked, on a piece of paper in two halves, so that it can be torn. */
  private ticket() {
    this.face = sign(128, 192, () => {}) as THREE.CanvasTexture
    const paper = new THREE.MeshBasicMaterial({ map: this.face, color: '#d8d8d8', side: THREE.DoubleSide })
    for (const half of [1, 0]) {
      const g = new THREE.PlaneGeometry(0.09, 0.07), uv = g.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) + half) / 2)
      const m = new THREE.Mesh(g, paper); m.frustumCulled = false; this.slip.add(m)
    }
    this.slip.visible = false
    this.put(this.slip)
  }
  private print(i: number) {
    this.face?.userData.redraw((c: CanvasRenderingContext2D, w: number, h: number) => {
      c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, w, h); c.fillStyle = SILKS[i][0]; c.fillRect(0, 0, w, 34)
      c.fillStyle = '#14161c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 96px ${SANS}`; c.fillText(String(i + 1), w / 2, h * 0.58)
    })
  }
  /** One hand of somebody's to a place beside him: `out` to that hand's side, `on` ahead, `up` from the ground. */
  private arm(p: Person, i: number, out: number, on: number, up: number, much: number) {
    const m = p.move, s = Math.sin(m.heading), c = Math.cos(m.heading), k = i ? -out : out
    p.reach(i, this.to.set(m.pos.x + c * k + s * on, m.pos.y + up, m.pos.z - s * k + c * on), much)
  }
  /** Laid over what the crowd and he are doing, so it has to come after they have moved. */
  private act(dt: number) {
    this.shouted += dt; this.since += dt
    const call = swell(this.shouted, 1.8), win = this.how === 'won' ? swell(this.since, 3.2) : 0, down = this.how === 'lost' ? swell(this.since, 2.8) : 0
    const up = Math.max(call, win), bob = this.calm ? 0 : 0.11
    // they lean on the rail and follow the field, and are up on their toes for the last of it
    const ease = Math.min(1, dt * 2.5), racing = this.stage === 'race'
    this.watch += ((racing && this.clock > 0.3 ? 1 : 0) - this.watch) * ease
    this.hot += (((racing && this.said >= 1) || (this.stage === 'done' && !this.how && this.since < 3) ? 1 : 0) - this.hot) * ease
    if (this.watch < 0.01) this.watch = 0
    if (this.hot < 0.01) this.hot = 0
    const lean = up || down || this.watch || this.hot
    if (lean || this.posed) {
      this.posed = lean > 0
      for (let n = 0; n < this.folk.length; n++) {
        const p = this.folk[n]
        if (!this.atRail(p)) continue
        const full = p.ware(this.held), wave = bob * Math.sin(this.box.t.value * 9 + n * 2)
        const turn = Math.atan2(this.at.x - p.move.pos.x, this.at.z - p.move.pos.z) - p.move.heading
        p.move.twist = THREE.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.55, 0.55) * this.watch
        p.move.bow = Math.max(up * 0.14, down * 0.22, this.watch * (0.14 + 0.07 * (n % 2)) * (1 - this.hot * 0.5))
        if (up) for (let i = full ? 0 : 1; i >= 0; i--) this.arm(p, i, 0.26 * p.size, 0.12, (1.95 + bob * Math.sin(this.box.t.value * 9 + n * 2 + i)) * p.size, up)
        else if (down && n % 2 === 0) for (let i = full ? 0 : 1; i >= 0; i--) this.arm(p, i, 0.13 * p.size, 0.05, 1.66 * p.size, down) // hands to the head
        else if (this.hot && n % 2 === 0) this.arm(p, 0, 0.22 * p.size, 0.2, (1.78 + wave) * p.size, this.hot) // a fist going
        else if (this.watch) for (let i = full ? 0 : 1; i >= 0; i--) this.arm(p, i, 0.2 * p.size, 0.34, 1.08 * p.size, this.watch * 0.9)
      }
    }
    const him = this.him
    if (!him) return
    if (lean || this.posed) him.move.bow = down * 0.24
    else him.move.bow = 0
    const still = him.move.speed < 0.25, punch = bob * Math.sin(this.box.t.value * 10)
    const slip = this.mine >= 0 && (this.stage === 'race' || (this.how === 'won' && this.since < 3.2) || (this.how === 'lost' && this.since < 2.2))
    this.slip.visible = slip
    const tear = this.how === 'lost' ? THREE.MathUtils.clamp((this.since - 0.9) / 0.25, 0, 1) : 0
    if (still) {
      if (this.how === 'lost' && down) { this.arm(him, 1, 0.2 + tear * 0.18, 0.3, 1.22, down); this.arm(him, 0, -0.06 + tear * 0.3, 0.3, 1.22, down) }
      else if (up) { this.arm(him, 0, 0.3, 0.1, 2.05 + punch, up); if (win || !slip) this.arm(him, 1, 0.3, 0.1, 2.05 - punch, up) }
      else if (slip) this.arm(him, 1, 0.36, 0.2, 1.22, 1)
    }
    if (!slip || !this.right) return
    this.right.getWorldPosition(this.held)
    this.slip.position.copy(this.held).y += 0.07
    this.slip.rotation.y = him.move.heading + Math.PI
    // torn across: the halves part, and then fall
    const fall = this.how === 'lost' && !this.calm ? Math.max(0, this.since - 1.15) : 0
    for (let i = 0; i < 2; i++) {
      const h = this.slip.children[i], way = i ? -1 : 1
      h.position.set(way * tear * 0.05 + way * fall * 0.12, way * 0.035 - fall * fall * (i ? 1.1 : 0.8), 0)
      h.rotation.z = way * (tear * 0.3 + fall * 2.4)
    }
  }
  private watch = 0
  private hot = 0
  /** Somebody is reading the card: no hurry. */
  hold() { this.wait = Math.max(this.wait, 12) }
  /** Another race, from the card. */
  again() { if (this.stage !== 'done') return; this.line(); this.onStage?.('pick') }
  /** They are off. Each horse has the same chance: the order is drawn, and how each one gets there. */
  go(mine = -1) {
    if (this.stage === 'race') return
    this.line(); this.mine = mine
    const deck = Array.from({ length: 10 }, (_, i) => i); for (let i = 9; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] }
    let gap = 0
    deck.forEach((who, k) => { if (k) gap += k === 1 ? 0.35 + Math.random() * 0.9 : 0.4 + Math.random() * 1.7; const any = () => Math.random() * 9; this.gaps[who] = [0, any(), any(), gap * 0.55 + Math.random() * 5, gap] })
    this.order = deck
    if (mine >= 0) this.print(mine)
    this.stage = 'race'; this.onStage?.('race'); this.onCall?.('race-off')
  }
  /** As if they had been off for a while: so many seconds from the post. */
  late(left: number) { this.go(); this.clock = Math.max(0, START / 17.4 + 1.3 - left); this.said = 0 }
  private run(t: number) { const v = 17.4; return t < 2.6 ? (v * t * t) / 5.2 : v * (t - 1.3) } // metres done
  private move(dt: number) {
    const done = this.run(this.clock), k = Math.min(4, (done / START) * 4), i = Math.min(3, Math.floor(k)), f = k - i, s = f * f * (3 - 2 * f), racing = this.clock > 0
    let on = done; if (done > START + 40) { const over = done - START - 40; on = START + 40 + 95 * (1 - Math.exp(-over / 95)) } // easing up past the post
    let mid = 0, tight = 0
    for (let h = 0; h < 10; h++) {
      const g = this.gaps[h], back = g[i] + (g[i + 1] - g[i]) * s, d = START - on + back
      this.togo[h] = d; mid += d / 10
      tight = 1.6 + ((h * 3) % 10) * LANE + 0.35 * Math.sin(this.clock * 0.4 + h * 2.1) * Math.min(1, this.clock / 4) + 9.5 * THREE.MathUtils.smoothstep(X1 - 5 - d, 0, 130) // they come up the stand side
      spot(d, tight, this.at); this.place.set([this.at.x, 0, this.at.z, this.at.w], h * 4)
      const pace = racing ? Math.min(1, this.clock / 1.6) * (done > START + 40 ? 0.45 + 0.55 * Math.exp(-(done - START - 40) / 95) : 1) : 0
      this.gait[h * 3] = (this.gait[h * 3] + dt * (2.28 + 0.11 * Math.sin(h * 5.1)) * (0.45 + 0.55 * pace) * (racing ? 1 : 0) + (dt ? 0 : h * 0.37)) % 1; this.gait[h * 3 + 1] = pace; this.gait[h * 3 + 2] = h
    }
    this.herd.getAttribute('place').needsUpdate = this.herd.getAttribute('gait').needsUpdate = true
    return mid
  }
  step(dt: number, him: THREE.Vector3) {
    if (dt < 0) return
    this.box.t.value += dt
    if (this.stage === 'pick') { if (!this.calm) this.wait -= dt; if (this.wait < 0) this.go(); this.write([['', -1, 'Next race: ten horses. Pick one.']]) }
    if (this.clock > 0 || this.stage === 'race') this.clock += dt
    const mid = this.move(dt), first = Math.min(...this.togo), last = Math.max(...this.togo)
    if (this.stage === 'race') {
      const rank = [...this.togo.keys()].sort((a, b) => this.togo[a] - this.togo[b])
      if (first > 0) { if (Math.floor(this.clock * 2) !== Math.floor((this.clock - dt) * 2)) this.write(rank.slice(0, 3).map((h, i) => [String(i + 1), h, this.names[h]])) }
      if (this.said < 1 && first < X1 + 20) { this.said = 1; this.onCall?.('race-home') }
      if (this.said < 2 && first <= 0) { this.said = 2; this.onCall?.(`win-${this.order[0]}`); this.write(this.order.slice(0, 3).map((h, i) => [String(i + 1), h, this.names[h]])) }
      if (last < -3) {
        this.stage = 'done'; this.how = outcome(this.order, this.mine); this.since = 0; this.onStage?.('done')
        if (this.how === 'lost') sound.groan()
        if (this.how) for (const p of this.folk) if (this.atRail(p)) p.move.gesture(this.how === 'won' ? 'excited' : p.woman ? 'fthink' : 'scratch')
      }
    }
    spot(mid, 7, this.at)
    const far = Math.hypot(this.at.x - him.x, this.at.z - him.z), live = this.stage === 'race' || (this.stage === 'done' && mid > -140)
    this.near = live ? 1 / (1 + (far / 26) ** 2) : 0; this.side = THREE.MathUtils.clamp((this.at.x - him.x) / 40, -1, 1)
    const loud = this.stage === 'race' ? THREE.MathUtils.smoothstep(X1 + 40 - mid, 0, X1) : this.stage === 'done' ? Math.max(0, 1 + (mid + 3) / 60) : 0
    this.roar += (loud - this.roar) * Math.min(1, dt * 2); this.box.cheer.value = this.calm ? 0 : Math.max(this.roar, swell(this.shouted, 1.8), this.how === 'won' ? swell(this.since, 3.2) : 0)
    this.follow = !this.calm && live && mid < 125 && mid > -75 ? THREE.MathUtils.clamp(Math.atan2(him.x - this.at.x, him.z - this.at.z), -0.95, 0.95) : null
    // the screen is drawn less often where drawing is hard work
    this.took += (Math.min(dt, 0.1) - this.took) * 0.05
    if (++this.odd >= (this.took > 0.03 ? 5 : this.took > 0.021 ? 3 : 2)) { this.odd = 0; this.film(mid) }
    this.act(dt)
  }
  /** What the camera car sees, drawn small, every other frame. */
  private film(mid: number) {
    const { eye, look } = this, r = this.e.renderer, idle = this.clock === 0
    spot(mid - (idle ? 0 : 1.5), 6.5 + 9.5 * THREE.MathUtils.smoothstep(X1 - 5 - mid, 0, 130), this.at); look.set(this.at.x, 1.25, this.at.z)
    const a = this.at.w + Math.PI / 2 - 0.42 // square on, and a little ahead of them
    const near = THREE.MathUtils.smoothstep(X1 - 5 - mid, 0, 130), R = 27 - 14 * near; eye.position.set(look.x + Math.sin(a) * R, 3.4 - 0.9 * near, look.z + Math.cos(a) * R); eye.fov = idle ? 27 : 19 + 17 * near; eye.lookAt(look); eye.updateProjectionMatrix(); eye.updateMatrixWorld()
    const was = r.getRenderTarget(), auto = r.autoClear
    this.screen.visible = false; r.autoClear = true; r.setRenderTarget(this.tv); r.render(this.root, eye); r.setRenderTarget(was); r.autoClear = auto; this.screen.visible = true
  }
}
