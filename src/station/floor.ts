import * as THREE from 'three'
import type { Engine } from './engine'
import type { Crowd, Ground } from './people'
import { riders } from './gallery'
import { sign } from './signs'
import { Bag, FLAT_V, NOISE, SANS, SONG, WET, breath, hue, type Three } from './night'
import { EVERY, FRAMES, Market, WINDOW } from './tickforge/market'
import { EXITS } from './stands'

/** A trading hall, after the round one the Hong Kong exchange used until 2017, its brokers in red vests. In the pit
 * is tickforge's order book, drawn as a city: each tower is the shares waiting at one price, buyers on the left,
 * sellers on the right, and the street between them is where they trade. New rows come in at the front. */

const R = 12.4, H = 6.1, PX = 4.15, PZ = 4.85, LOW = -0.42, FRONT = 4.35, DX = 0.108, DZ = 0.094, COLS = 76
const PLAIN = 0, STONE = 1, WOOD = 2, BRASS = 3, CARPET = 4, GLOW = 5, SCREEN = 6, CEIL = 7, LEATHER = 8
/** Where along the rounded edge of the pit a spot is: 1 on the edge, more outside. */
const pit = (x: number, z: number, more = 0) => (Math.abs(x / (PX + more)) ** 4 + Math.abs(z / (PZ + more)) ** 4) ** 0.25
const rim = (a: number, more = 0): [number, number] => { const s = Math.sin(a), c = Math.cos(a), k = 1 / pit(s, c, more); return [s * k, c * k] }
const at = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r]
const DOOR = 0.27

// ---------------------------------------------------------------- the lights, and everything built
const LIT = `
  uniform float t; uniform vec3 uGlow;
  // three rings of light in the ceiling, and what the book gives off
  vec3 lit( vec3 p, vec3 N ) {
    float r = length( p.xz ); vec3 o = vec3( p.x, 0.0, p.z ) / max( r, 0.05 ), g = vec3( 0.105, 0.098, 0.092 ) * ( 0.75 + 0.25 * N.y );
    for ( int i = 0; i < 3; i++ ) { float q = i == 0 ? 5.6 : i == 1 ? 8.6 : 11.3; vec3 d = o * q + vec3( 0.0, 6.0, 0.0 ) - p; float l = dot( d, d ); g += vec3( 1.0, 0.86, 0.68 ) * ( 0.25 + 0.75 * max( dot( N, d / sqrt( l ) ), 0.0 ) ) * ( i == 2 ? 3.4 : 4.4 ) / ( 9.0 + l ); }
    vec3 c = vec3( 0.0, 0.2, 0.0 ) - p; float l = dot( c, c ); g += uGlow * max( 0.18 + 0.82 * dot( N, c / sqrt( l ) ), 0.0 ) * 6.0 / ( 6.0 + l );
    return g * mix( 0.55, 1.0, smoothstep( -0.1, 0.5, p.y ) );
  }
  vec3 air( vec3 c, vec3 p ) { return c + vec3( 0.0065, 0.0056, 0.0050 ) * min( distance( p, cameraPosition ), 24.0 ) * 0.16; }`
/** Letters from one small picture, as lamps on a board. The board itself is a grid of numbers. */
const LAMPS = `
  uniform sampler2D uType, uText;
  vec3 lamps( vec2 g, vec2 from, vec2 size ) { // g: across and down, in letters
    if ( g.x < 0.0 || g.y < 0.0 || g.x >= size.x || g.y >= size.y ) return vec3( 0.0 );
    vec4 c = texelFetch( uText, ivec2( from + floor( g ) ), 0 ); float i = floor( c.r * 255.0 + 0.5 ); vec2 f = fract( g );
    vec2 d = dFdx( g ), e = dFdy( g ); vec2 q = vec2( mod( i, 16.0 ) + 0.06 + f.x * 0.88, 5.98 - floor( i / 16.0 ) - f.y * 0.96 ) / vec2( 16.0, 6.0 );
    float a = textureGrad( uType, q, d / vec2( 16.0, -6.0 ), e / vec2( 16.0, -6.0 ) ).r;
    vec2 p = f * vec2( 9.0, 14.0 ), px = ( abs( d ) + abs( e ) ) * vec2( 9.0, 14.0 ); float m = max( px.x, px.y ), dot_ = mix( smoothstep( 0.62, 0.30, length( fract( p ) - 0.5 ) ) * 1.7, 0.72, smoothstep( 0.25, 0.7, m ) );
    float k = floor( c.g * 255.0 + 0.5 ); vec3 ink = k < 0.5 ? vec3( 1.0, 0.86, 0.62 ) : k < 1.5 ? vec3( 0.10, 1.0, 0.62 ) : k < 2.5 ? vec3( 1.0, 0.30, 0.12 ) : k < 3.5 ? vec3( 0.55, 0.78, 1.0 ) : vec3( 1.0, 0.92, 0.3 );
    return ink * smoothstep( 0.25, 0.75, a ) * dot_ + ink * 0.012 * dot_;
  }`
const V = `attribute vec3 color; attribute vec4 look; varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k;
  void main() { w = position; n = normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const VARY = 'varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k;'
const SOLID = `${VARY} ${LIT} ${NOISE} ${LAMPS} uniform float uRoll;
  void main() {
    int kind = int( k.x + 0.5 ); vec3 N = normalize( n ), E = normalize( cameraPosition - w ), a = c; if ( dot( N, E ) < 0.0 ) N = -N; float gloss = 0.0, hard = 40.0;
    float ang = atan( w.x, w.z );
    if ( kind == ${GLOW} ) { gl_FragColor = vec4( air( c, w ), 1.0 ); return; }
    if ( kind == ${SCREEN} ) {
      // k: what to show. 1 the tape round the wall, 2 the board over the pit, 3 the price ladder, 4 the last trades, 5 a desk's screen
      vec3 s = vec3( 0.004, 0.005, 0.007 );
      if ( k.y < 1.5 ) s += 2.1 * lamps( vec2( mod( ( 0.5 - ang / 6.28318 ) * 256.0 + uRoll, 256.0 ), u.y ), vec2( 0.0, 0.0 ), vec2( 256.0, 1.0 ) );
      else if ( k.y < 2.5 ) s += 2.0 * lamps( vec2( mod( u.x, 30.0 ) - 1.0, u.y - 0.25 ), vec2( 0.0, 1.0 ), vec2( 28.0, 7.0 ) );
      else if ( k.y < 3.5 ) s += 1.5 * lamps( u * vec2( 22.0, 12.0 ) - 0.5, vec2( 32.0, 1.0 ), vec2( 21.0, 11.0 ) );
      else if ( k.y < 4.5 ) s += 1.5 * lamps( u * vec2( 30.0, 12.0 ) - 0.5, vec2( 64.0, 1.0 ), vec2( 29.0, 11.0 ) );
      else s = 0.8 * lamps( u * vec2( 22.0, 12.0 ) - 0.5, vec2( 32.0, 1.0 ), vec2( 21.0, 11.0 ) ) + vec3( 0.010, 0.022, 0.035 );
      vec3 r = reflect( -E, N ); s += vec3( 0.05, 0.043, 0.034 ) * smoothstep( 0.1, 0.6, r.y ) * pow( 1.0 - max( dot( N, E ), 0.0 ), 2.0 );
      gl_FragColor = vec4( air( s, w ), 1.0 ); return;
    }
    if ( kind == ${CEIL} ) {
      // ribs running to the middle, and rings of light let into the plaster
      float r = length( w.xz ), rib = abs( fract( ang / 6.28318 * 72.0 ) - 0.5 ), px = fwidth( ang ) * 11.5; a *= 1.0 - 0.30 * smoothstep( 0.40 - px, 0.40 + px, rib ) * step( 4.7, r ) * step( px, 0.4 ); a *= 0.94 + 0.10 * ns( w.xz * 0.8 );
      vec3 s = a * vec3( 1.0, 0.90, 0.76 ) * 0.22; for ( int i = 0; i < 3; i++ ) { float q = abs( r - ( i == 0 ? 5.6 : i == 1 ? 8.6 : 11.3 ) ); s += vec3( 1.0, 0.86, 0.66 ) * ( 2.6 * smoothstep( 0.075, 0.055, q ) + a * 0.30 * exp( -q * 3.2 ) * step( 0.06, q ) ); s *= 1.0 - 0.4 * smoothstep( 0.03, 0.0, abs( q - 0.11 ) ); }
      gl_FragColor = vec4( air( s + a * uGlow * 0.10 * smoothstep( 9.0, 2.0, r ), w ), 1.0 ); return;
    }
    if ( kind == ${STONE} ) {
      // travertine: long flat veins, small holes, and a joint every so often
      vec2 q = vec2( ang * ${R}, w.y ); float v = ns( q * vec2( 0.7, 7.0 ) ) * 0.6 + ns( q * vec2( 2.0, 24.0 ) ) * 0.4; a *= 0.80 + 0.32 * v; a *= 1.0 - 0.16 * smoothstep( 0.72, 0.84, ns( q * vec2( 9.0, 40.0 ) ) ) * step( w.y, 3.1 );
      float j = abs( fract( q.y / 1.05 + 0.14 ) - 0.5 ); a *= 1.0 - 0.45 * smoothstep( 0.492, 0.498, j ); gloss = 0.10;
      a *= 1.0 + 1.5 * exp( -max( w.y - 4.0, 0.0 ) * 1.5 ) * step( 3.95, w.y ); // lamps hidden behind the tape
    } else if ( kind == ${WOOD} ) { vec2 q = vec2( ang * length( w.xz ), abs( N.y ) > 0.5 ? length( w.xz ) : w.y ); a *= 0.60 + 0.5 * ns( vec2( q.x * 26.0, q.y * 1.6 ) + 2.0 ) + 0.20 * ns( vec2( q.x * 70.0, q.y * 5.0 ) ); gloss = 0.22; }
    else if ( kind == ${BRASS} ) { gloss = 0.9; hard = 26.0; a *= 0.8 + 0.3 * ns( vec2( w.y * 90.0, ang * 30.0 ) ); }
    else if ( kind == ${CARPET} ) { a *= 0.72 + 0.42 * h1( floor( w.xz * 260.0 ) ) * smoothstep( 9.0, 3.0, distance( w, cameraPosition ) ) + 0.16 * ns( w.xz * 1.7 ); float s = abs( fract( length( w.xz ) / 0.62 ) - 0.5 ); a = mix( a, vec3( 0.34, 0.21, 0.06 ), smoothstep( 0.045, 0.02, s ) * 0.55 ); }
    else if ( kind == ${LEATHER} ) gloss = 0.35;
    vec3 L = lit( w, N ), s = a * L;
    if ( gloss > 0.0 ) { vec3 r = reflect( -E, N ); float f = 0.25 + 0.75 * pow( 1.0 - max( dot( N, E ), 0.0 ), 3.0 ), up = max( r.y, 0.03 ), q = length( ( w + r * ( ( 6.0 - w.y ) / up ) ).xz ), ring = 0.0;
      for ( int i = 0; i < 3; i++ ) ring += smoothstep( 0.9, 0.1, abs( q - ( i == 0 ? 5.6 : i == 1 ? 8.6 : 11.3 ) ) ); s += ( kind == ${BRASS} ? a * 1.6 : vec3( 0.30 ) ) * gloss * f * ( ring * step( 0.03, r.y ) * vec3( 1.0, 0.86, 0.66 ) + lit( w, r ) * 0.5 ); }
    gl_FragColor = vec4( air( s, w ), 1.0 );
  }`

// ---------------------------------------------------------------- the floor he walks on
const FLOOR_F = `varying vec3 w; ${LIT} ${NOISE} ${WET}
  void main() {
    vec3 E = normalize( cameraPosition - w ); float r = length( w.xz ), ang = atan( w.x, w.z );
    float e = pow( pow( abs( w.x / ${PX.toFixed(2)} ), 4.0 ) + pow( abs( w.z / ${PZ.toFixed(2)} ), 4.0 ), 0.25 ); if ( e < 1.0 ) discard;
    // dark green stone in wedges, brass let in between them
    float v = ns( w.xz * 2.2 + ns( w.xz * 5.0 ) * 1.6 ); vec3 a = mix( vec3( 0.016, 0.034, 0.030 ), vec3( 0.050, 0.082, 0.070 ), smoothstep( 0.35, 0.75, v ) ); a = mix( a, vec3( 0.26, 0.28, 0.25 ), smoothstep( 0.018, 0.0, abs( ns( w.xz * 1.1 + v ) - 0.5 ) ) * 0.5 );
    float s = abs( fract( ang / 6.28318 * 24.0 ) - 0.5 ) * r * 0.2618, px = fwidth( r ) + 0.002, line = max( smoothstep( 0.012 + px, 0.012, 0.5 * r * 0.2618 - s ), max( smoothstep( 0.03 + px, 0.03, abs( r - 7.75 ) ), smoothstep( 0.010 + px, 0.010, abs( r - 7.55 ) ) ) );
    vec3 N = normalize( vec3( ( ns( w.xz * 3.0 ) - 0.5 ) * 0.012, 1.0, ( ns( w.xz * 3.0 + 7.0 ) - 0.5 ) * 0.012 ) ); float fr = 0.07 + 0.6 * pow( 1.0 - max( dot( N, E ), 0.0 ), 4.0 );
    a = mix( a, vec3( 0.42, 0.29, 0.10 ), line ); fr = mix( fr, 0.4, line );
    gl_FragColor = vec4( air( a * lit( w, vec3( 0.0, 1.0, 0.0 ) ) * 1.1 + seen( w, N, E, 1.6, 0.014 ) * fr, w ), 1.0 );
  }`

// ---------------------------------------------------------------- the book
const BOOK = `
  uniform sampler2D uBook, uRow; uniform float uHead, uPart, uMid; uniform float t;
  const vec3 BUY = vec3( 0.02, 0.80, 0.52 ), SELL = vec3( 1.0, 0.27, 0.05 );
  vec4 frame_( float a ) { return texelFetch( uRow, ivec2( 0, int( mod( uHead - a + ${FRAMES}.0, ${FRAMES}.0 ) ) ), 0 ); }
  float size( float cents, float a, vec4 q ) { float r = cents - q.x; return r < 0.0 || r > ${WINDOW - 1}.0 ? 0.0 : texelFetch( uBook, ivec2( int( r ), int( mod( uHead - a + ${FRAMES}.0, ${FRAMES}.0 ) ) ), 0 ).r * 255.0 / 24.0; }
  float inside( vec2 p ) { return pow( pow( abs( p.x / ${(PX - 0.1).toFixed(2)} ), 4.0 ) + pow( abs( p.y / ${(PZ - 0.1).toFixed(2)} ), 4.0 ), 0.25 ); }`
const TOWER_V = `${BOOK} varying vec3 w; varying vec3 n; varying vec3 c; varying float h; varying float seed;
  void main() {
    float i = float( gl_InstanceID ), col = mod( i, ${COLS}.0 ), a = floor( i / ${COLS}.0 ), cents = floor( uMid ) + col - ${COLS / 2}.0; vec4 q = frame_( a );
    float v = size( cents, a, q ); h = 1.35 * pow( v / 4.6, 1.45 ) * ( a < 0.5 ? smoothstep( 0.0, 1.0, uPart ) : 1.0 );
    vec2 at = vec2( ( col - ${COLS / 2}.0 - fract( uMid ) + 0.5 ) * ${DX}, ${FRONT} - ( a + uPart ) * ${DZ} ); h *= step( inside( at ), 0.985 );
    vec3 p = position * vec3( ${(DX * 0.8).toFixed(4)}, 1.0, ${(DZ * 0.8).toFixed(4)} ); p.y *= h; w = vec3( at.x + p.x, ${LOW} + p.y, at.y + p.z ); n = normal; seed = fract( sin( cents * 12.99 + ( uHead - a ) * 0.0 ) * 437.5 );
    c = cents <= q.y ? BUY : SELL; c *= 1.0 - 0.45 * a / ${FRAMES}.0; if ( h < 0.004 ) w = vec3( 0.0, -9.0, 0.0 );
    gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
  }`
const TOWER_F = `varying vec3 w; varying vec3 n; varying vec3 c; varying float h; varying float seed;
  void main() {
    vec3 E = normalize( cameraPosition - w ); float y = w.y - ( ${LOW} ), up = y / max( h, 0.01 );
    // floors of light: one line for every so many shares
    float px = fwidth( y ) / 0.05, f = abs( fract( y / 0.05 ) - 0.5 ), line = mix( smoothstep( 0.16, 0.30, f ), 0.55, smoothstep( 0.35, 1.0, px ) );
    vec3 s = c * ( 0.045 + 0.62 * up * up * line ) * ( abs( n.x ) > 0.5 ? 0.62 : 1.0 ); if ( n.y > 0.5 ) s = c * 1.55 + 0.08;
    s += c * 0.35 * pow( 1.0 - max( dot( n, E ), 0.0 ), 3.0 ) * up;
    gl_FragColor = vec4( s, 1.0 );
  }`
const GROUND_F = `${BOOK} varying vec3 w;
  void main() {
    if ( inside( w.xz ) > 1.03 ) discard; float a = ( ${FRONT} - w.z ) / ${DZ} - uPart + 0.5, cents = floor( w.x / ${DX} + uMid ), k = floor( max( a, 0.0 ) ); vec4 q = frame_( min( k, ${FRAMES - 1}.0 ) );
    // the street between buyers and sellers, lit white, and a line for every ten cents
    float in_ = step( q.y + 0.5, cents ) * step( cents, q.z - 0.5 ) * step( 0.0, a ) * step( k, ${FRAMES - 1}.5 ), mid = ( q.y + q.z ) * 0.5 + 0.5, d = abs( w.x / ${DX} + uMid - mid ), px = fwidth( w.x ) / ${DX};
    vec3 s = vec3( 0.006, 0.008, 0.011 ); float ten = abs( fract( ( w.x / ${DX} + uMid ) / 10.0 + 0.5 ) - 0.5 ) * 10.0; s += vec3( 0.05, 0.065, 0.08 ) * smoothstep( 0.08 + px, 0.08, ten );
    float five = abs( fract( ( a - uHead ) / 12.5 ) - 0.5 ) * 12.5; s += vec3( 0.020, 0.026, 0.034 ) * smoothstep( 6.05, 6.2, five );
    if ( a > 0.0 && k < ${FRAMES - 1}.5 ) { vec3 side = w.x / ${DX} + uMid < mid ? BUY : SELL; s += side * 0.16 * exp( -d * 0.16 ) + vec3( 0.95, 0.90, 0.78 ) * ( 0.9 * smoothstep( 0.42 + px, 0.30, d ) + 0.16 * exp( -d * 1.1 ) ) * ( 1.0 - 0.5 * a / ${FRAMES}.0 ); }
    gl_FragColor = vec4( s, 1.0 );
  }`
/** A trade: a flash over the street where the two sides met, then a bead left behind. The visitor's own keep a pole. */
const TRADE_V = `attribute vec4 deal; uniform float uNow, uMid, uHead, uPart; varying vec3 c; varying float y; varying float hot;
  void main() {
    float age = uNow - deal.x, a = age / ${EVERY}, you = step( 1.5, deal.w ), sell = mod( deal.w, 2.0 ), z = ${FRONT} - a * ${DZ}, x = ( deal.y - uMid + 0.5 ) * ${DX};
    float big = 0.35 + 0.22 * log2( 1.0 + deal.z / 100.0 ); hot = exp( -age * 2.2 ); float tall = mix( 0.05 + big * hot, 1.15, you ), wide = mix( 0.028 + 0.03 * hot, 0.028, you );
    c = you > 0.5 ? vec3( 1.0, 0.86, 0.25 ) * 1.6 : mix( vec3( 0.10, 1.0, 0.65 ), vec3( 1.0, 0.34, 0.10 ), sell ) * ( 0.7 + 3.0 * hot ); y = position.y;
    vec3 p = position * vec3( wide, tall, wide ); if ( you > 0.5 && position.y > 0.8 ) p.xz *= 3.4; if ( a < 0.0 || a > ${FRAMES - 3}.0 ) p = vec3( 0.0, -9.0, 0.0 );
    gl_Position = projectionMatrix * viewMatrix * vec4( vec3( x, ${LOW} + 0.01, z ) + p, 1.0 );
  }`

// ---------------------------------------------------------------- the boards
const WIDE = 256, TALL = 16
const CODE = (s: string) => { const c = s.charCodeAt(0); return s === '\u25b2' ? 94 : s === '\u25bc' ? 95 : c >= 32 && c < 126 ? c - 32 : 0 }

/** a move in two seconds, in dollars, that turns heads */
const JUMP = 0.1
export class Floor {
  root = new THREE.Group()
  market = new Market()
  /** the camera stands well to his left, so that he is not in front of the book; an upright screen has no room for that */
  ground: Ground = {
    edges: [-7.6, 7.6, -7.6, 11.4], camera: [-8.3, 8.3, -8.3, 11.2], back: 2.5, roof: 2.6, get side() { return innerWidth > innerHeight ? -1.25 : -0.55 }, blocks: [], height: () => 0,
    out: (x, z) => {
      const r = Math.hypot(x, z), door = Math.abs(Math.atan2(x, z)) < DOOR - 0.09 && z > 0, e = pit(x, z, 0.42)
      return Math.max(e < 1 ? r / e - r : 0, door ? r - 11.3 : r - 7.65, 0)
    },
    lens: (x, z) => { const r = Math.hypot(x, z), door = Math.abs(Math.atan2(x, z)) < DOOR && z > 0, most = door ? 11.1 : 8.35, k = r > most ? most / r : 1; return [x * k, z * k, 2.6] },
  }
  start = { x: 1.1, z: 9.6, heading: Math.PI } // straight on from here he stops beside the middle of the book, not before it
  /** past this he is at the teak doors, on his way out */
  exit = EXITS.floor
  private e: Engine
  private box = { t: { value: 0 }, uGlow: { value: new THREE.Vector3(0.3, 0.3, 0.2) }, uRoll: { value: 0 }, uType: { value: null as THREE.Texture | null }, uText: { value: null as THREE.Texture | null },
    uBook: { value: this.market.book }, uRow: { value: this.market.row }, uHead: { value: 0 }, uPart: { value: 0 }, uMid: { value: 10000 }, uNow: { value: 0 } }
  private solid = new Bag()
  private text = new Uint8Array(WIDE * TALL * 4)
  private queue: [string, number][] = []
  private wrote = 0
  private most = 18
  private since = 0
  /** Those on their feet, once somebody has handed them over: they look up and take it to heart when the price jumps. */
  traders: { woman: boolean; move: { gesture: (name: string, now?: boolean) => void } }[] = []
  /** 1 the price has just leapt, -1 it has just dropped, 0 nothing lately */
  jumped = 0
  private still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  private past: number[] = []
  private ticked = 0
  private stirred = 99
  private sat: { mesh: THREE.InstancedMesh; at: [number, number, number, number][] } | null = null

  constructor(e: Engine) {
    this.e = e
    const a = new THREE.PointLight('#ffe2b8', 26, 16, 1.5), b = new THREE.PointLight('#bfe8d2', 9, 9, 1.4)
    a.position.set(0, 5.6, 7.4); b.position.set(0, 0.8, 0)
    this.root.add(new THREE.HemisphereLight('#fff0dc', '#4a3a30', 1.35), a, b)
  }

  async build(crowd: Crowd) {
    this.market.onTrade = (q) => { if (this.queue.length < this.most) this.queue.push([`${q.price.toFixed(2)}${q.sell ? '\u25bc' : '\u25b2'}${q.qty}`, q.maker === 0 || q.taker === 0 ? 4 : q.sell ? 2 : 1]) }
    await this.market.start(1 + Math.floor(Math.random() * 1e6))
    this.queue.splice(0, 18).forEach(([s, ink], i) => this.print(s, i * 14 + 4, 0, ink, 14)) // the tape is full already, and what comes later is written over whole trades
    this.most = 4
    await breath()
    const type = this.type()
    type.colorSpace = THREE.NoColorSpace
    const text = new THREE.DataTexture(this.text, WIDE, TALL)
    this.box.uType.value = type; this.box.uText.value = text
    this.write()
    await breath()
    this.shell(); await breath()
    this.rail(); await breath()
    const seats = this.desks(); await breath()
    const mat = (f: string, v: string, o: THREE.ShaderMaterialParameters = {}, more: Record<string, THREE.IUniform> = {}) => new THREE.ShaderMaterial({ uniforms: { ...this.box, ...more }, vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, ...o })
    const add = (m: THREE.Mesh) => { m.frustumCulled = false; this.root.add(m); return m }
    add(this.solid.mesh(mat(SOLID, V)))
    const f = new THREE.RingGeometry(3.8, 8.0, 96, 1).rotateX(-Math.PI / 2)
    this.e.floor.push(add(new THREE.Mesh(f, mat(FLOOR_F, FLAT_V, {}, { uMirror: this.e.mirrorTex }))))
    // the book: its ground, its towers, the trades
    const g = new THREE.PlaneGeometry(2 * PX, 2 * PZ).rotateX(-Math.PI / 2).translate(0, LOW, 0); add(new THREE.Mesh(g, mat(GROUND_F, FLAT_V)))
    const one = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), towers = new THREE.InstancedBufferGeometry(); towers.index = one.index; towers.attributes = one.attributes; towers.instanceCount = COLS * (FRAMES - 4)
    add(new THREE.Mesh(towers, mat(TOWER_F, TOWER_V, { side: THREE.FrontSide })))
    const post = new THREE.CylinderGeometry(1, 1, 1, 8, 5).translate(0, 0.5, 0), marks = new THREE.InstancedBufferGeometry(); marks.index = post.index; marks.setAttribute('position', post.getAttribute('position')); marks.setAttribute('deal', this.market.marks); marks.instanceCount = this.market.marks.count
    add(new THREE.Mesh(marks, mat('varying vec3 c; varying float y; varying float hot; void main() { gl_FragColor = vec4( c * ( 0.35 + 0.65 * y ), 1.0 ); }', TRADE_V)))
    await breath()
    const glass = new Bag(), N = 96; for (let i = 0; i < N; i++) { const [a, b] = rim((i / N) * 6.2832, 0.16), [p, q] = rim(((i + 1) / N) * 6.2832, 0.16); glass.quad([a, 0.16, b], [p, 0.16, q], [p, 0.98, q], [a, 0.98, b], [-a / 5, 0, -b / 5], [1, 1, 1]) }
    const pane = add(glass.mesh(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: FLAT_V.replace('void main() {', 'varying vec3 n; void main() { n = normal;'),
      fragmentShader: 'varying vec3 w; varying vec3 n; void main() { vec3 E = normalize( cameraPosition - w ); float f = pow( 1.0 - abs( dot( normalize( n ), E ) ), 3.0 ); gl_FragColor = vec4( vec3( 0.55, 0.60, 0.56 ) * ( 0.010 + 0.10 * f ), 1.0 ); }' })))
    pane.renderOrder = 4
    const sat = await riders(this.e.renderer, crowd, seats.length, true), m = new THREE.Matrix4()
    seats.forEach(([x, y, z, a], i) => sat.setMatrixAt(i, m.makeRotationY(a).setPosition(x, y, z)))
    add(sat)
    this.sat = { mesh: sat, at: seats }
  }

  /** The letters the boards are made of. */
  private type() {
    return sign(16 * 40, 6 * 64, (c) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, 640, 384); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 50px ${SANS}`
      for (let i = 1; i < 96; i++) {
        const x = (i % 16) * 40 + 20, y = Math.floor(i / 16) * 64 + 33
        if (i > 93) { const d = i === 94 ? 1 : -1; c.beginPath(); c.moveTo(x - 14, y + 12 * d); c.lineTo(x + 14, y + 12 * d); c.lineTo(x, y - 14 * d); c.fill() } else c.fillText(String.fromCharCode(32 + i), x, y, 36)
      }
    })
  }
  private print(s: string, x: number, y: number, ink: number, wide: number) { for (let i = 0; i < wide; i++) { const o = (y * WIDE + ((x + i) % WIDE)) * 4; this.text[o] = i < s.length ? CODE(s[i]) : 0; this.text[o + 1] = ink } }
  private write() {
    const m = this.market, P = this.print.bind(this), mid = (m.bid + m.ask) / 2, off = mid - m.open, signed = (x: number) => (x < 0 ? '-' : '+') + Math.abs(Math.round(x)).toLocaleString('en-US'), L = m.ladder
    const line = (a: string, b: string, w: number) => a + b.padStart(w - a.length)
    P(line('tickforge', 'TICK', 28), 0, 1, 3, 28)
    P(line(mid.toFixed(2), `${off < 0 ? '\u25bc' : '\u25b2'} ${Math.abs(off).toFixed(2)}`, 28), 0, 2, off < 0 ? 2 : 1, 28)
    P(line('TRADES', m.trades.toLocaleString('en-US'), 28), 0, 3, 0, 28)
    const names = ['YOU', 'MARKET MAKERS', 'NOISE TRADERS', 'MOMENTUM TRADERS']
    m.board().slice(0, 4).forEach((q, i) => P(line(names[i], signed(q.pnl), 28), 0, 4 + i, i === 0 ? 4 : q.pnl < 0 ? 2 : 1, 28))
    for (let i = 0; i < 5; i++) {
      const row = (j: number) => (L[j] ? line(L[j].toFixed(2), Math.round(L[j + 1]).toLocaleString('en-US'), 21) : '')
      P(row(20 + 2 * (4 - i)), 32, 1 + i, 2, 21); P(row(2 * i), 32, 7 + i, 1, 21)
    }
    P(line('SELLERS', 'BUYERS', 21).replace(/ /g, '-'), 32, 6, 0, 21)
    P(line('BUYER', 'SELLER', 29), 64, 1, 3, 29)
    for (let i = 0; i < 10; i++) { const q = m.recent[i], who = ['YOU', 'MAKER', 'NOISE', 'MOMENTUM', 'INFORMED']; P(q ? line(`${who[q.sell ? q.maker : q.taker].padEnd(9)}${q.price.toFixed(2)}`, who[q.sell ? q.taker : q.maker], 29) : '', 64, 2 + i, q && (q.maker === 0 || q.taker === 0) ? 4 : q?.sell ? 2 : 1, 29) }
    this.box.uText.value!.needsUpdate = true
  }

  // -------------------------------------------------------------- the room
  private band(r0: number, y0: number, r1: number, y1: number, col: Three, kind: number, k1 = 0, a0 = 0, a1 = Math.PI * 2, n = 96, low = col) {
    const B = this.solid
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, m = (a + b) / 2, [x0, z0] = at(a, r0), [x1, z1] = at(b, r0), [x2, z2] = at(b, r1), [x3, z3] = at(a, r1), dy = y1 - y0, dr = r1 - r0, l = Math.hypot(dy, dr) || 1
      B.quad([x0, y0, z0], [x1, y0, z1], [x2, y1, z2], [x3, y1, z3], [(-Math.sin(m) * dy) / l, dr / l, (-Math.cos(m) * dy) / l], col, kind, k1, 0, 0, [i / n, 1, (i + 1) / n, 0], low)
    }
  }
  private shell() {
    const B = this.solid, stone = hue('#c9b28c', 0.85), teak = hue('#5c301a', 0.8), brass = hue('#d8a848', 0.85), cream = hue('#efe2c8', 0.8), T = Math.PI * 2
    // a turn from just past the door to just before it
    this.band(R, 0, R, 0.95, teak, WOOD, 0, DOOR, T - DOOR); this.band(R - 0.05, 0.95, R - 0.05, 1.01, brass, BRASS, 0, DOOR, T - DOOR); this.band(R, 1.01, R, 3.05, stone, STONE, 0, DOOR, T - DOOR)
    this.band(R - 0.12, 3.05, R - 0.12, 3.14, brass, BRASS); this.band(R - 0.12, 3.14, R - 0.12, 3.62, [0, 0, 0], SCREEN, 1); this.band(R - 0.12, 3.62, R - 0.12, 3.71, brass, BRASS); this.band(R - 0.12, 3.71, R, 3.71, brass, BRASS); this.band(R, 3.05, R - 0.12, 3.05, brass, BRASS)
    this.band(R, 3.71, R, H - 0.5, cream, STONE); this.band(R, H - 0.5, R - 0.7, H, cream, PLAIN, 0, 0, T, 96)
    this.band(R - 0.7, H, 4.7, H, cream, CEIL); this.band(4.7, H, 4.7, H + 0.9, cream, PLAIN); this.band(4.7, H + 0.9, 0.01, H + 1.3, hue('#1c2c2a', 0.8), CEIL)
    // brass fins, and a lit board in every second bay
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * T, [x, z] = at(a, R - 0.06), s = Math.sin(a), c = Math.cos(a); if (i) for (const [d, w] of [[0, 0.05]]) { const X = c * w, Z = -s * w, o = 0.14; const p = (q: number, y: number, r: number): Three => [x + X * q - s * r + c * d, y, z + Z * q - c * r - s * d]
        B.quad(p(-1, 1.01, o), p(1, 1.01, o), p(1, 3.05, o), p(-1, 3.05, o), [-s, 0, -c], brass, BRASS); for (const q of [-1, 1]) B.quad(p(q, 1.01, 0), p(q, 1.01, o), p(q, 3.05, o), p(q, 3.05, 0), [c * q, 0, -s * q], brass, BRASS) }
      const m = a + T / 48, wide = 1.22; if (Math.abs(Math.sin(m / 2)) < 0.2) continue
      const [mx, mz] = at(m, R - 0.18), S = Math.sin(m), C = Math.cos(m), p = (q: number, y: number, r = 0): Three => [mx - C * q * wide - S * r, y, mz + S * q * wide - C * r]
      B.quad(p(1.04, 1.28), p(-1.04, 1.28), p(-1.04, 2.82), p(1.04, 2.82), [-S, 0, -C], brass, BRASS); B.quad(p(1, 1.32, 0.02), p(-1, 1.32, 0.02), p(-1, 2.78, 0.02), p(1, 2.78, 0.02), [-S, 0, -C], [0, 0, 0], SCREEN, i % 2 ? 3 : 4, 0, 0, [1, 1, 0, 0])
    }
    // the way in: teak doors under a lamp
    const dz = Math.cos(DOOR) * R, w = Math.sin(DOOR) * R, y = 2.62
    for (const s of [-1, 1]) { B.box(s * w * 0.5, 1.3, dz + 0.06, w - 0.03, 2.6, 0.08, teak, WOOD); B.rod([s * 0.16, 0.85, dz - 0.06], [s * 0.16, 1.65, dz - 0.06], 0.018, brass, 8, BRASS); B.box(s * w, 1.5, dz, 0.14, 3.0, 0.24, brass, BRASS); for (const q of [0.55, 1.45, 2.2]) B.box(s * w * 0.5, q, dz + 0.015, w - 0.5, 0.03, 0.02, brass, BRASS) }
    B.box(0, y + 0.03, dz, 2 * w, 0.06, 0.2, brass, BRASS); B.box(0, 2.85, dz + 0.04, 2 * w, 0.4, 0.06, teak, WOOD)
    // the carpet, and the step up to the back row
    this.band(8.0, 0.004, 9.95, 0.004, hue('#8c1414', 0.62), CARPET); this.band(9.95, 0.004, 9.95, 0.36, teak, WOOD, 0, DOOR, T - DOOR); this.band(9.93, 0.36, 10.0, 0.36, brass, BRASS, 0, DOOR, T - DOOR); this.band(10.0, 0.36, R, 0.36, hue('#8c1414', 0.62), CARPET, 0, DOOR, T - DOOR); this.band(9.95, 0.004, R + 0.1, 0.004, hue('#8c1414', 0.62), CARPET, 0, -DOOR, DOOR, 16)
    for (const s of [-1, 1]) { const [x0, z0] = at(s * DOOR, 9.95), [x1, z1] = at(s * DOOR, R); B.quad([x0, 0, z0], [x1, 0, z1], [x1, 0.36, z1], [x0, 0.36, z0], [-s, 0, 0], teak, WOOD); B.rod([x0, 0.36, z0], [x0, 1.3, z0], 0.02, brass, 8, BRASS); B.rod([x0, 1.3, z0], [x1, 1.3, z1], 0.02, brass, 8, BRASS) }
    // the board over the pit, on four rods; one of its four faces looks at the way in, and all of it is in the first view
    const r = 1.92, lo = 2.9, hi = 4.12, n = 120
    for (let i = 0; i < n; i++) { const a = (i / n) * T, b = ((i + 1) / n) * T, [x0, z0] = at(a, r), [x1, z1] = at(b, r); B.quad([x0, lo, z0], [x1, lo, z1], [x1, hi, z1], [x0, hi, z0], [Math.sin(a), 0, Math.cos(a)], [0, 0, 0], SCREEN, 2, 0, 0, [i + 15, 7.5, i + 16, 0]) }
    for (const y of [lo, hi]) for (let i = 0; i < 64; i++) { const [x0, z0] = at((i / 64) * T, r + 0.03), [x1, z1] = at(((i + 1) / 64) * T, r + 0.03); B.rod([x0, y, z0], [x1, y, z1], 0.05, brass, 6, BRASS) }
    { const [y] = [lo]; for (let i = 0; i < 48; i++) { const [x0, z0] = at((i / 48) * T, r), [x1, z1] = at(((i + 1) / 48) * T, r); B.quad([0, y + 0.02, 0], [x0, y + 0.02, z0], [x1, y + 0.02, z1], [0, y + 0.02, 0], [0, -1, 0], hue('#6a5638', 0.6), PLAIN); const [x2, z2] = at((i / 48) * T, 1.3), [x3, z3] = at(((i + 1) / 48) * T, 1.3), [x4, z4] = at(((i + 1) / 48) * T, 1.38), [x5, z5] = at((i / 48) * T, 1.38); B.quad([x2, y + 0.005, z2], [x3, y + 0.005, z3], [x4, y + 0.005, z4], [x5, y + 0.005, z5], [0, -1, 0], [1.6, 1.25, 0.8], GLOW) } }
    for (let i = 0; i < 4; i++) { const [x, z] = at((i / 4) * T + 0.785, r - 0.2); B.rod([x, hi, z], [x, H + 1.1, z], 0.02, brass, 6, BRASS) }
  }

  /** Round the pit: a stone kerb with a line of light in it, glass, and a brass rail. */
  private rail() {
    const B = this.solid, brass = hue('#d8a848', 0.85), dark = hue('#26302c', 0.8), n = 96, p = (i: number, m: number, y: number): Three => { const [x, z] = rim((i / n) * Math.PI * 2, m); return [x, y, z] }
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2, o: Three = [Math.sin(a), 0, Math.cos(a)], b: Three = [-o[0], 0, -o[2]], up: Three = [0, 1, 0]
      B.quad(p(i, 0.26, 0), p(i + 1, 0.26, 0), p(i + 1, 0.26, 0.16), p(i, 0.26, 0.16), o, dark, LEATHER); B.quad(p(i, 0.26, 0.16), p(i + 1, 0.26, 0.16), p(i + 1, 0, 0.16), p(i, 0, 0.16), up, dark, LEATHER)
      B.quad(p(i, 0, LOW), p(i + 1, 0, LOW), p(i + 1, 0, 0.16), p(i, 0, 0.16), b, dark, PLAIN); B.quad(p(i, 0.262, 0.05), p(i + 1, 0.262, 0.05), p(i + 1, 0.262, 0.07), p(i, 0.262, 0.07), o, [1.6, 1.25, 0.8], GLOW)
      B.rod(p(i, 0.16, 1.0), p(i + 1, 0.16, 1.0), 0.028, brass, 8, BRASS); if (i % 6 === 0) B.rod(p(i, 0.16, 0.16), p(i, 0.16, 1.0), 0.016, brass, 6, BRASS)
    }
  }

  /** Two rings of desks facing the pit. Gives back where people sit. */
  private desks() {
    const B = this.solid, teak = hue('#6e3a1e', 0.8), top = hue('#2c3a36', 0.8), black = hue('#1c1d20', 0.8), out: [number, number, number, number][] = []
    for (const [r, y, step, from] of [[8.62, 0, 0.209, 0.33], [10.75, 0.36, 0.1745, 0.36]] as const) {
      const n = Math.floor((Math.PI * 2 - 2 * from) / step), s = (Math.PI * 2 - 2 * from) / n
      this.band(r - 0.26, y, r - 0.26, y + 0.98, teak, WOOD, 0, from, Math.PI * 2 - from); this.band(r + 0.42, y + 0.74, r - 0.26, y + 0.98, top, LEATHER, 0, from, Math.PI * 2 - from)
      this.band(r - 0.30, y + 0.98, r - 0.22, y + 0.985, hue('#d8a848', 0.85), BRASS, 0, from, Math.PI * 2 - from)
      for (let i = 0; i < n; i++) {
        const a = from + (i + 0.5) * s, S = Math.sin(a), C = Math.cos(a), p = (q: number, h: number, d: number): Three => { const k = r + d; return [S * k + C * q, y + h, C * k - S * q] }
        // two screens each, their backs to the pit, a red telephone, a chair
        for (const o of [-0.26, 0.26]) {
          B.quad(p(o - 0.22, 0.98, -0.14), p(o + 0.22, 0.98, -0.14), p(o + 0.22, 1.27, -0.17), p(o - 0.22, 1.27, -0.17), [-S, 0, -C], black, LEATHER); B.quad(p(o - 0.21, 0.99, -0.13), p(o + 0.21, 0.99, -0.13), p(o + 0.21, 1.26, -0.16), p(o - 0.21, 1.26, -0.16), [S, 0, C], [0, 0, 0], SCREEN, 5, 0, 0, [0, 1, 1, 0])
          B.quad(p(o - 0.03, 0.92, -0.15), p(o + 0.03, 0.92, -0.15), p(o + 0.03, 1.02, -0.15), p(o - 0.03, 1.02, -0.15), [-S, 0, -C], black, LEATHER)
        }
        { const [x, h, z] = p(0.56, 0.93, 0.02); B.box(x, h, z, 0.14, 0.07, 0.14, hue(i % 3 ? '#b8181a' : '#e8e0cc', 0.8), LEATHER); B.rod(p(0.49, 0.99, 0.02), p(0.63, 0.99, 0.02), 0.022, hue(i % 3 ? '#b8181a' : '#e8e0cc', 0.8), 8, LEATHER) }
        { const [x, , z] = p(0, 0, 0.78); B.rod([x, y + 0.02, z], [x, y + 0.42, z], 0.03, black, 8, LEATHER); B.quad(p(-0.22, 0.46, 0.58), p(0.22, 0.46, 0.58), p(0.22, 0.46, 1.0), p(-0.22, 0.46, 1.0), [0, 1, 0], black, LEATHER); B.quad(p(-0.2, 0.52, 1.02), p(0.2, 0.52, 1.02), p(0.2, 1.02, 1.08), p(-0.2, 1.02, 1.08), [S, 0, C], black, LEATHER)
          if ((i * 7 + (y ? 3 : 0)) % 9 > 1) out.push([x, y + 0.47, z, Math.atan2(C, -S)]) }
      }
    }
    void SONG
    return out
  }

  private m4 = new THREE.Matrix4()
  /** The price now against two seconds ago: a tenth of a dollar is more than it does in an ordinary minute. */
  private watch(dt: number, mid: number) {
    this.stirred += dt
    if ((this.ticked += dt) >= 0.25) {
      this.ticked = 0
      this.past.push(mid)
      if (this.past.length > 9) this.past.shift()
      const by = mid - this.past[0]
      if (this.stirred > 7 && Math.abs(by) >= JUMP) {
        this.stirred = 0; this.jumped = Math.sign(by); this.past.length = 0
        this.traders.forEach((p, i) => p.move.gesture(by > 0 ? (i % 2 ? (p.woman ? 'flaugh' : 'excited') : 'look') : p.woman ? 'fthink' : i % 2 ? 'scratch' : 'think', true))
      }
    }
    if (this.jumped && this.stirred > 3) this.jumped = 0
    // one in three of those at the desks comes up out of his chair, not all at once
    const s = this.sat
    if (!s || this.still || this.stirred > 4.5) return
    for (let i = 0; i < s.at.length; i += 3) {
      const [x, y, z, a] = s.at[i], t = this.stirred - (i % 7) * 0.09, up = THREE.MathUtils.smoothstep(t, 0, 0.35) * (1 - THREE.MathUtils.smoothstep(t, 2.2, 3.2))
      s.mesh.setMatrixAt(i, this.m4.makeRotationY(a).setPosition(x, y + 0.2 * up, z))
    }
    s.mesh.instanceMatrix.needsUpdate = true
  }

  step(dt: number) {
    const m = this.market, b = this.box
    b.t.value += dt
    m.step(dt)
    this.watch(dt, (m.bid + m.ask) / 2)
    b.uHead.value = m.head; b.uPart.value = m.part; b.uNow.value = m.now + m.part * EVERY
    const mid = ((m.bid + m.ask) / 2) * 100
    b.uMid.value += (mid - b.uMid.value) * (1 - Math.exp(-dt * 0.7))
    if (Math.abs(mid - b.uMid.value) > 40) b.uMid.value = mid
    // the tape goes round the wall; what is new is written behind the door, where nobody sees it change
    b.uRoll.value = (b.uRoll.value + dt * 5.5) % WIDE
    this.wrote -= dt * 5.5
    if (this.wrote < 0) {
      const q = this.queue.shift() ?? ['', 0], s = q[0].padEnd(q[0] ? 14 : 2)
      const x = Math.floor(b.uRoll.value + WIDE / 2 + 2) % WIDE
      this.print(s, x, 0, q[1], s.length)
      for (let i = x + s.length; this.text[(i % WIDE) * 4]; i++) this.text[(i % WIDE) * 4] = 0 // no end of an old trade is left standing after it
      this.wrote += s.length
    }
    if ((this.since += dt) > 0.4) { this.since = 0; this.write() }
    // buyers glow green, sellers red: the room takes the colour of whichever side has more
    let buy = 0, sell = 0
    for (let i = 0; i < 10; i++) { buy += m.ladder[2 * i + 1]; sell += m.ladder[21 + 2 * i] }
    const k = buy / (buy + sell || 1), g = b.uGlow.value, f = 1 - Math.exp(-dt * 1.5)
    g.set(g.x + (0.10 + 0.62 * (1 - k) - g.x) * f, g.y + (0.16 + 0.42 * k - g.y) * f, g.z + (0.06 + 0.30 * k - g.z) * f)
  }
}
