import * as THREE from 'three'
import type { Engine } from './engine'
import type { Ground } from './people'
import { sign } from './signs'
import * as sound from './sound'
import { poster } from './poster'
import { Bag, SANS, breath, dice, hue, put, type C, type Three } from './night'

/** A basketball court on a car park roof, under a housing estate painted like a rainbow, with Lion Rock behind.
 * The hoop is at the -z end. Shots are thrown, not decided: the ball flies, and meets the rim, the board and
 * the ground as a ball would. */

export const HOOP = new THREE.Vector3(0, 3.05, -8)
const RING = 0.225, BALL = 0.121, G = 9.81, BOARD = { x: 0.9, y0: 2.9, y1: 3.95, z: -8.4, d: 0.025 }
const LAMPS: Three[] = [[-9.3, 8.6, -9.6], [9.3, 8.6, -9.6], [-9.3, 8.6, 5.6], [9.3, 8.6, 5.6]]
const RAINBOW = ['#f0607a', '#f58a4e', '#f8c648', '#8ed06a', '#46c2b0', '#58b4ea', '#6a86e0', '#b684dc']
// surfaces: what `look.x` means here
const PLAIN = 0, GLOW = 1, FLAT = 2, SHINY = 3, LEAF = 4, NET = 5
const f = (v: number) => v.toFixed(4)

const COMMON = `
  varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k;
  uniform float t; uniform vec4 uWho[ 6 ];
  float h1( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  const vec3 LAMP[ 4 ] = vec3[ 4 ]( ${LAMPS.map((p) => `vec3( ${p.map(f).join(', ')} )`).join(', ')} );
  const vec3 WARM = vec3( 1.0, 0.93, 0.80 ), DUSK = vec3( 0.040, 0.038, 0.078 );
  // the air over a city at night: a little of its light between here and there
  vec3 air( vec3 c, vec3 p ) { float d = distance( p, cameraPosition ); return mix( c, vec3( 0.034, 0.028, 0.058 ), 1.0 - exp( -d * 0.0050 ) ); }
  float power( int i, vec3 p ) { float d = distance( LAMP[ i ], p ); return 1.55 / ( 1.0 + d * d / 42.0 ); }
`
const V = `
  attribute vec3 color; attribute vec4 look;
  varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; uniform float t; uniform float swish;
  void main() {
    vec3 p = position;
    if ( abs( look.x - ${LEAF}.0 ) < 0.5 ) p += vec3( sin( t * 0.9 + look.y * 6.0 ), 0.4 * sin( t * 1.3 + look.y * 9.0 ), cos( t * 0.8 + look.y * 5.0 ) ) * 0.10 * look.z;
    if ( abs( look.x - ${NET}.0 ) < 0.5 ) { float a = exp( -swish * 3.2 ) * look.z; p.y += a * 0.26 * sin( swish * 15.0 ); p.xz += a * 0.10 * vec2( sin( swish * 19.0 + p.y * 9.0 ), cos( swish * 17.0 ) ); p.xz += vec2( 0.0, 8.0 ); p.xz *= 1.0 + 0.35 * a * sin( swish * 11.0 ); p.xz -= vec2( 0.0, 8.0 ); }
    w = p; n = normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
  }`
const SOLID = `${COMMON}
  void main() {
    int kind = int( k.x + 0.5 ); vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N;
    if ( kind == ${GLOW} ) { gl_FragColor = vec4( air( c, w ), 1.0 ); return; }
    vec3 g = DUSK * ( 1.1 + 0.5 * N.y ), s = vec3( 0.0 );
    for ( int i = 0; i < 4; i++ ) { vec3 L = normalize( LAMP[ i ] - w ); float q = power( i, w ); g += WARM * q * max( dot( N, L ), kind == ${LEAF} ? 0.3 : 0.0 ); if ( kind == ${SHINY} ) s += WARM * q * pow( max( dot( N, normalize( L + E ) ), 0.0 ), 50.0 ); }
    vec3 a = c;
    if ( kind == ${PLAIN} ) a *= 0.80 + 0.35 * ns( ( abs( N.y ) > 0.6 ? w.xz : vec2( w.x + w.z, w.y ) ) * 3.1 );
    gl_FragColor = vec4( air( a * g + s * 0.55, w ), 1.0 );
  }`

/** Each flat has a room behind its window, with walls, a ceiling and a lamp, seen from wherever you stand:
 * the way in is followed until it meets one of them. Some have the curtain drawn, a few the television going. */
const FLATS = `${COMMON}
  const vec3 ROOM = vec3( 3.3, 2.8, 3.4 );
  vec3 inside( vec2 q, vec2 cell, vec3 v, vec3 lamp, float seed ) {
    vec3 p = vec3( q * ROOM.xy, 0.0 ), e = ( step( vec3( 0.0 ), v ) * ROOM - p ) / v; e.y = ( v.y > 0.0 ? 2.62 - p.y : 0.12 - p.y ) / v.y;
    float d = min( e.x, min( e.y, e.z ) ); vec3 h = p + v * d; vec3 at = vec3( 1.65, 2.45, 1.6 );
    vec3 wall = mix( vec3( 0.72, 0.66, 0.56 ), vec3( 0.52, 0.66, 0.62 ), step( 0.6, h1( cell + 21.0 ) ) ); if ( h1( cell + 31.0 ) > 0.82 ) wall = vec3( 0.74, 0.50, 0.46 );
    vec3 a = wall;
    if ( d == e.y ) a = v.y > 0.0 ? vec3( 0.80 ) : vec3( 0.26, 0.18, 0.12 );
    else if ( d == e.z ) { // a cupboard, a shelf and a picture on the far wall
      float x0 = 0.3 + 1.6 * h1( cell + 41.0 ); vec2 b = h.xy; float tall = 1.3 + 0.8 * h1( cell + 43.0 );
      if ( b.x > x0 && b.x < x0 + 1.0 && b.y < tall ) a = mix( vec3( 0.24, 0.13, 0.07 ), vec3( 0.50, 0.46, 0.40 ), step( 0.5, h1( cell + 47.0 ) ) ) * ( abs( b.x - x0 - 0.5 ) < 0.02 ? 0.4 : 1.0 );
      float x1 = x0 > 1.2 ? 0.45 : 2.2; if ( abs( b.x - x1 - 0.3 ) < 0.3 && abs( b.y - 1.65 ) < 0.22 ) a = mix( vec3( 0.62, 0.10, 0.08 ), vec3( 0.12, 0.24, 0.34 ), step( 0.5, h1( cell + 53.0 ) ) );
    }
    float r = distance( h, at ), open = 0.35 + 0.65 * smoothstep( 0.0, 0.7, min( min( h.x, ROOM.x - h.x ) + 0.15, ROOM.z - h.z + 0.15 ) );
    vec3 c = a * lamp * ( 0.30 + 2.1 / ( 1.0 + r * r * 0.9 ) ) * open;
    vec2 o = p.xy + v.xy * ( at.z / v.z ) - at.xy; if ( at.z / v.z < d ) c += lamp * ( 2.2 * smoothstep( 0.22, 0.12, length( o * vec2( 1.0, 1.9 ) ) ) + 0.18 * exp( -length( o ) * 3.0 ) );
    // somebody at home
    if ( h1( cell + 2.0 ) > 0.80 ) { float z = 0.9 + h1( cell + 4.0 ); vec2 m = p.xy + v.xy * ( z / v.z ) - vec2( 1.0 + 1.3 * h1( cell + 6.0 ), 0.12 ); m.x += 0.05 * sin( t * 0.5 + seed * 40.0 );
      float man = min( length( ( m - vec2( 0.0, 1.55 ) ) * vec2( 1.15, 0.9 ) ) - 0.11, max( abs( m.x ) - 0.21 + 0.06 * m.y, abs( m.y - 0.7 ) - 0.70 ) ); if ( z / v.z < d ) c *= mix( 0.10, 1.0, smoothstep( -0.01, 0.02, man ) ); }
    return c;
  }
  uniform float lit; uniform float party;
  void main() {
    vec2 cell = floor( u ), q = fract( u ), px = fwidth( u ); float seed = h1( cell + k.y * 17.0 ), far = smoothstep( 0.05, 0.35, max( px.x, px.y ) );
    vec3 N = normalize( n ), T = vec3( N.z, 0.0, -N.x ), V = normalize( w - cameraPosition );
    // paint that has been through a few typhoons: rain has drawn dirt down from every ledge
    float grey = dot( c, vec3( 0.3, 0.6, 0.1 ) ), run = ns( vec2( u.x * 26.0, u.y * 0.7 ) ) * 0.6 + ns( vec2( u.x * 9.0, u.y * 1.7 ) ) * 0.4;
    vec3 paint = mix( vec3( grey ), c, 0.86 ) * ( 0.80 + 0.26 * ns( u * vec2( 0.9, 0.35 ) + k.y ) ) * mix( 1.0, 0.62, smoothstep( 0.42, 0.85, run ) * ( 0.35 + 0.65 * q.y ) * ( 1.0 - far * 0.5 ) );
    float band = 1.0 - smoothstep( 0.10, 0.10 + px.y, q.y ); paint = mix( paint, vec3( 0.66, 0.64, 0.60 ) * ( 0.78 + 0.3 * run ), band );
    vec2 d = abs( q - vec2( 0.5, 0.60 ) ) - vec2( 0.36, 0.26 ); float edge = max( d.x, d.y ), win = smoothstep( px.y, -px.y, edge );
    vec2 m = abs( fract( ( q.x - 0.14 ) / 0.24 ) - 0.5 ) * vec2( 1.0 ); float bar = max( smoothstep( 0.45 - px.x * 4.0, 0.475, m.x ), 1.0 - smoothstep( 0.010, 0.010 + px.y, abs( q.y - 0.68 ) ) ); bar = max( bar, smoothstep( -0.022 - px.y, -0.016, edge ) ) * ( 1.0 - far );
    float on = step( 0.52, seed ), tv = step( 0.95, seed ), hue1 = h1( cell * 1.7 + 3.0 ), cloth = step( 0.55, h1( cell + 9.0 ) );
    vec3 lamp = mix( vec3( 1.0, 0.66, 0.32 ), vec3( 0.78, 0.92, 1.0 ), step( 0.60, hue1 ) ) * ( 0.55 + 0.75 * h1( cell + 5.0 ) );
    if ( tv > 0.5 ) lamp = vec3( 0.22, 0.40, 0.90 ) * ( 0.55 + 0.45 * ns( vec2( t * 5.0, seed * 99.0 ) ) );
    vec3 v = vec3( dot( V, T ), V.y, max( 0.02, -dot( V, N ) ) ); v.xy += vec2( 1e-4 );
    vec3 room = mix( inside( q, cell, v, lamp, seed ), lamp * 1.0, far );
    // half a curtain, lit from behind, in folds
    float drawn = cloth * step( q.x, 0.14 + 0.72 * ( 0.25 + 0.6 * hue1 ) ); vec3 dye = mix( vec3( 0.95, 0.86, 0.70 ), mix( vec3( 0.80, 0.34, 0.30 ), vec3( 0.36, 0.60, 0.62 ), step( 0.5, h1( cell + 61.0 ) ) ), step( 0.5, h1( cell + 67.0 ) ) );
    room = mix( room, dye * lamp * ( 0.40 + 0.18 * sin( q.x * 95.0 ) * ( 1.0 - far ) ) * ( 0.7 + 0.5 * q.y ), drawn );
    // the shadow of the ledge above, of the fins either side, and round the window
    float shade = mix( 1.0, 0.42, smoothstep( 0.72, 1.0, q.y ) ) * mix( 0.55, 1.0, smoothstep( 0.0, 0.16, min( q.x, 1.0 - q.x ) ) ) * mix( 1.0, 0.72, smoothstep( 0.10, 0.0, edge ) );
    vec3 g = DUSK * 1.25; for ( int i = 0; i < 4; i++ ) g += WARM * power( i, w ) * max( dot( N, normalize( LAMP[ i ] - w ) ), 0.0 ) * 1.75;
    g *= 0.40 + 0.85 * exp( -max( w.y - 1.0, 0.0 ) / 6.5 ); // the floodlights look down: the higher, the darker
    g += vec3( 1.0, 0.74, 0.46 ) * 0.42 * exp( -max( w.y + 5.0, 0.0 ) / 4.6 ); // lamps in the street below
    vec3 L = -V, R = reflect( V, N ); float fr = 0.05 + 0.6 * pow( 1.0 - max( dot( N, L ), 0.0 ), 4.0 );
    vec3 glass = mix( vec3( 0.010, 0.013, 0.022 ) + 0.25 * inside( q, cell, v, vec3( 0.05, 0.06, 0.09 ), seed ), room, on ) + mix( vec3( 0.13, 0.08, 0.11 ), vec3( 0.02, 0.02, 0.05 ), smoothstep( 0.0, 0.5, R.y ) ) * fr;
    vec3 a = mix( paint * g * shade, mix( glass, vec3( 0.34, 0.36, 0.37 ) * g * 0.8, bar ), win );
    a += lamp * on * ( 1.0 - win ) * 0.16 * exp( -max( edge, 0.0 ) * 11.0 ) * mix( 0.5, 1.0, step( q.y, 0.4 ) ) * paint; // light spilling on the wall and the sill
    // the block behind the hoop answers him: a column of windows for each basket, and a show for five in a row
    if ( k.y < 1.5 && cell.x >= 7.0 && ( lit > 0.0 || party >= 0.0 ) ) {
      float back = 19.0 - cell.x, rank = cell.x == 21.0 ? 7.0 : mod( back, 2.0 ) == 0.0 ? back * 0.5 : 99.0;
      vec3 tint = vec3( 1.55, 1.02, 0.36 ); float glow = rank < lit ? 1.0 : 0.0;
      if ( party >= 0.0 ) { float h = cell.x * 0.075 + cell.y * 0.055 - party * 0.45; tint = 0.75 + 0.7 * cos( 6.2832 * ( h + vec3( 0.0, 0.67, 0.33 ) ) ); glow = smoothstep( 0.0, 0.5, party ) * smoothstep( 6.0, 4.5, party ); }
      a = mix( a, tint * mix( 1.0 - 0.45 * bar, 0.8, far ), glow * win ); a += tint * glow * 0.07 * exp( -max( edge, 0.0 ) * 6.0 ) * ( 1.0 - win );
    }
    gl_FragColor = vec4( air( a, w ), 1.0 );
  }`

/** Painted asphalt. Whoever stands on it has four shadows, one from each light. */
const FLOOR = `${COMMON}
  float line( float d ) { float a = fwidth( d ); return 1.0 - smoothstep( 0.028, 0.028 + a * 1.4, abs( d ) ); }
  void main() {
    vec2 p = w.xz, h = p - vec2( 0.0, -8.0 ); float r = length( h ); vec3 E = normalize( cameraPosition - w );
    float arc = p.y < -6.6 ? abs( h.x ) - 6.6 : max( r - 6.75, abs( h.x ) - 6.6 );
    vec3 a = vec3( 0.035, 0.200, 0.255 );
    // blocks of colour across the half-way line
    float s = ( p.x + p.y * 0.55 ) / 1.35; int id = int( mod( floor( s ), 8.0 ) );
    vec3 bow[ 8 ] = vec3[ 8 ]( ${RAINBOW.map((x) => `vec3( ${hue(x, 0.62).map(f).join(', ')} )`).join(', ')} );
    if ( arc > 0.0 && p.y > -1.4 ) a = bow[ id ];
    if ( arc < 0.0 ) a = vec3( 0.620, 0.135, 0.150 );
    if ( abs( p.x ) < 2.45 && p.y < -3.8 ) a = vec3( 0.700, 0.420, 0.055 );
    if ( length( p - vec2( 0.0, -3.8 ) ) < 1.8 && p.y > -3.8 ) a = vec3( 0.055, 0.260, 0.460 );
    if ( abs( p.x ) > 7.5 || p.y < -9.575 || p.y > 5.0 ) a = vec3( 0.045, 0.110, 0.095 );
    float inside = step( abs( p.x ), 7.54 ) * step( -9.6, p.y ), L = 0.0;
    L = max( L, line( arc ) * step( -9.575, p.y ) );
    L = max( L, line( max( abs( p.x ) - 7.5, max( -9.575 - p.y, p.y - 5.0 ) ) ) );
    L = max( L, line( max( abs( p.x ) - 2.45, p.y + 3.8 ) ) * step( -9.575, p.y ) );
    L = max( L, line( length( p - vec2( 0.0, -3.8 ) ) - 1.8 ) * step( -3.8, p.y ) );
    L = max( L, line( r - 1.25 ) * step( -8.0, p.y ) ); L = max( L, line( length( p - vec2( 0.0, 5.0 ) ) - 1.8 ) * step( p.y, 5.0 ) );
    a = mix( a, vec3( 0.80, 0.79, 0.74 ), L * inside );
    float near = 1.0 - smoothstep( 4.0, 20.0, distance( w, cameraPosition ) ), grit = ns( p * 70.0 ) * 0.6 + ns( p * 23.0 ) * 0.4;
    a = mix( a, vec3( dot( a, vec3( 0.3, 0.6, 0.1 ) ) ), 0.24 ) * 0.9 * mix( 0.8, 0.52 + 0.62 * grit, near ) * ( 0.66 + 0.46 * ns( p * 0.8 ) ); a = mix( a, vec3( 0.07 ), smoothstep( 0.66, 0.86, ns( p * 1.9 + 7.0 ) * 0.6 + grit * 0.4 ) * 0.8 );
    float wet = smoothstep( 0.60, 0.72, ns( p * vec2( 0.34, 0.5 ) + 13.0 ) ) * 0.75;
    vec3 g = DUSK * 1.4, sp = vec3( 0.0 ), N = normalize( vec3( ( ns( p * 31.0 ) - 0.5 ) * 0.10 * ( 1.0 - wet ), 1.0, ( ns( p * 31.0 + 9.0 ) - 0.5 ) * 0.10 * ( 1.0 - wet ) ) );
    for ( int i = 0; i < 4; i++ ) {
      vec3 D = LAMP[ i ] - w; float q = power( i, w ), sh = 1.0;
      for ( int j = 0; j < 6; j++ ) { // how near the way to the light passes to each person, or to the ball
        vec4 m = uWho[ j ]; if ( m.w == 0.0 ) continue;
        if ( m.w > 0.0 ) { vec2 e = m.xz - w.xz; float along = clamp( dot( e, D.xz ) / dot( D.xz, D.xz ), 0.0, 1.0 ), y = w.y + D.y * along - m.y, miss = length( e - D.xz * along ), wide = y > 1.42 ? 0.12 : y > 0.85 ? 0.23 : 0.16; sh *= mix( 0.22, 1.0, max( smoothstep( wide * 0.55, wide + 0.05 + along * 0.6, miss ), smoothstep( m.w - 0.1, m.w + 0.1, y ) ) ); }
        else { vec3 e = m.xyz - w; float along = clamp( dot( e, D ) / dot( D, D ), 0.0, 1.0 ); sh *= mix( 0.3, 1.0, smoothstep( 0.06, 0.16 + along * 0.8, length( e - D * along ) ) ); }
      }
      vec3 Ld = normalize( D ); g += WARM * q * Ld.y * sh; float b = max( dot( N, normalize( Ld + E ) ), 0.0 ); sp += WARM * q * sh * ( pow( b, 90.0 ) * 0.30 + wet * pow( b, 900.0 ) * 5.0 );
    }
    vec3 R = reflect( -E, N ); float fr = 0.03 + 0.97 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 );
    // the coloured blocks in the wet places
    float bay = R.x * 9.0 + 40.0; vec3 far = mix( mix( bow[ int( mod( floor( bay ), 8.0 ) ) ], bow[ int( mod( floor( bay ) + 1.0, 8.0 ) ) ], smoothstep( 0.2, 0.8, fract( bay ) ) ) * 0.30, vec3( 0.06, 0.05, 0.12 ), smoothstep( 0.35, 0.6, R.y ) );
    gl_FragColor = vec4( air( a * g * ( 1.0 - 0.45 * wet ) + sp + far * fr * ( 0.25 + 1.6 * wet ), w ), 1.0 );
  }`

const FENCE = `${COMMON}
  void main() {
    vec2 q = u * 11.0, a = abs( fract( vec2( q.x + q.y, q.x - q.y ) ) - 0.5 ), px = fwidth( vec2( q.x + q.y, q.x - q.y ) );
    float wire = max( 1.0 - smoothstep( 0.028, 0.028 + px.x, 0.5 - a.x ), 1.0 - smoothstep( 0.028, 0.028 + px.y, 0.5 - a.y ) ); wire = mix( wire, 0.085, smoothstep( 0.25, 0.8, max( px.x, px.y ) ) );
    vec3 g = DUSK; for ( int i = 0; i < 4; i++ ) g += WARM * power( i, w ) * 0.26;
    gl_FragColor = vec4( vec3( 0.05, 0.17, 0.12 ) * g, wire * 0.72 );
  }`

const SKY = `varying vec3 d; uniform float t;
  float h1( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  void main() {
    vec3 v = normalize( d ); float y = max( v.y, 0.0 ); vec3 c = mix( vec3( 0.135, 0.078, 0.110 ), vec3( 0.010, 0.013, 0.040 ), smoothstep( 0.0, 0.62, y ) );
    vec2 p = v.xz / ( y + 0.16 ) * 1.5 + vec2( t * 0.006, 0.0 ); float n = ns( p ) * 0.5 + ns( p * 2.3 ) * 0.28 + ns( p * 5.1 ) * 0.14 + ns( p * 11.0 ) * 0.08;
    c += vec3( 0.082, 0.050, 0.064 ) * smoothstep( 0.42, 0.80, n ) * smoothstep( 0.0, 0.2, y );
    vec3 m = normalize( vec3( 0.52, 0.47, -0.78 ) ); float a = acos( clamp( dot( v, m ), -1.0, 1.0 ) ); vec2 q = ( v - m ).xy * 60.0;
    c = mix( c, vec3( 1.25, 1.12, 0.90 ) * ( 0.72 + 0.4 * ns( q * 1.6 + 3.0 ) ), smoothstep( 0.0195, 0.0180, a ) ); c += vec3( 0.42, 0.33, 0.28 ) * exp( -a * 17.0 );
    gl_FragColor = vec4( c, 1.0 );
  }`

export type Heard = 'floor' | 'rim' | 'board' | 'net'

/** How high a dribbled ball is, 1 in his hand and 0 on the ground, this far through one bounce: it falls faster and faster, and comes up slower and slower. */
export const bounce = (phase: number) => 1 - (1 - Math.abs(2 * (phase % 1) - 1)) ** 2
/** What a shot from here is worth: three from outside the arc, which runs straight along the sides. */
export const points = (x: number, z: number) => (Math.hypot(x, z + 8) > 6.75 || Math.abs(x) > 6.6 ? 3 : 2)
/** The dribble, a frame on: walking or running it goes round; standing, the bounce under way is finished and it stays in his hand (0). */
export const dribbled = (phase: number, dt: number, speed: number) => {
  if (speed > 0.3) return (phase + dt / (speed > 2.2 ? 0.42 : 0.6)) % 1 || 1e-6
  return phase > 0 && phase + dt / 0.5 < 1 ? phase + dt / 0.5 : 0
}

export class Court {
  root = new THREE.Group()
  ground: Ground = { bins: [[-9.2, 2.6]], edges: [-8.4, 8.4, -7.8, 6.4], camera: [-9.2, 9.2, -10.4, 7.2], back: 3.1, roof: 5, blocks: [[-8.8, -7.7, -4.2, 0.8]] }
  start = { x: 2.6, z: 5.8, heading: Math.PI - 0.3 }
  /** places on the bench */
  seats = [{ x: -8.15, z: -2.5, face: Math.PI / 2 }, { x: -8.15, z: -1.7, face: Math.PI / 2 }]
  /** the ball, and whose hands it is in */
  ball = new THREE.Group()
  state: 'held' | 'aim' | 'air' | 'back' = 'held'
  /** the marker on the meter, and the part of it that goes in */
  power = 0
  readonly target = 0.7
  room = 0.05
  streak = 0
  best = 0
  /** points since he came up here */
  total = 0
  /** a pass to his friend is on its way, or on its way back */
  passing = false
  private flash = 0
  private still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  private partied = 0
  private phase = 0
  private was = new THREE.Vector3()
  private friend = new THREE.Vector3()
  private met = false // abroad asks where his hand goes: until it does, no dribbling, or the arm would chase the ball to the floor
  private out = 0.5
  /** where he stands for the drinks machine, and for the bin */
  readonly machine = { x: -8.2, z: 4.4 }
  readonly bin = { x: -8.2, z: 2.6 }
  private can = new THREE.Group()
  private drink: 'none' | 'drop' | 'tray' | 'his' | 'toss' = 'none'
  private since = 0
  private turned = [1, 0] // cos and sin of the way he faces, worked out from where he holds the ball
  private lift = 0
  /** what there is to do about a drink has changed: the words for its button, or none */
  onOffer: ((what: string) => void) | null = null
  onHit: ((what: Heard, how: number) => void) | null = null
  /** a shot is over: what it was worth, 0 for a miss */
  onEnd: ((points: number) => void) | null = null
  private box = { t: { value: 0 }, swish: { value: 9 }, lit: { value: 0 }, party: { value: -1 }, uWho: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) } }
  private solid = new Bag()
  private vel = new THREE.Vector3()
  private spin = new THREE.Vector3(1, 0, 0)
  private turn = 0
  private aimed = 0
  private flown = 0
  private worth = 2
  private scored = false
  private told = false
  private from = new THREE.Vector3()
  private to = new THREE.Vector3()
  private board: { c: C | null; tex: THREE.CanvasTexture | null } = { c: null, tex: null }
  private r = dice(77)

  constructor(_e: Engine) {
    this.root.add(new THREE.HemisphereLight('#6a66a0', '#4a3a40', 0.9), poster('court'))
    for (const [x, y, z] of LAMPS) { const l = new THREE.PointLight('#ffeed0', 46, 46, 1.5); l.position.set(x, y, z); this.root.add(l) }
  }

  async build() {
    const jobs = [() => this.flats(), () => this.mast(), () => this.edge(), () => this.palms(), () => this.hills(), () => this.hoop(), () => this.odds(),
      () => this.mesh(this.solid, SOLID), () => this.floor(), () => this.sky(), () => this.score(), () => this.leather(), () => this.tin()]
    let since = performance.now()
    for (const j of jobs) { j(); if (performance.now() - since > 12) { await breath(); since = performance.now() } }
  }

  private mesh(b: Bag, frag: string, o: THREE.ShaderMaterialParameters = {}, more: Record<string, THREE.IUniform> = {}) {
    const m = b.mesh(new THREE.ShaderMaterial({ uniforms: { ...this.box, ...more }, vertexShader: V, fragmentShader: frag, side: THREE.DoubleSide, ...o }))
    m.matrixAutoUpdate = false; m.frustumCulled = false
    this.root.add(m)
    return m
  }

  // -------------------------------------------------------------- the estate
  /** A block of flats from a to b along the ground, facing left of that line, so many floors high. */
  private flats() {
    const F = new Bag(), S = this.solid, r = this.r, BAY = 3.3, H = 2.8, base = -5
    const block = (ax: number, az: number, bx: number, bz: number, floors: number, shift: number) => {
      const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / BAY), ux = (bx - ax) / l, uz = (bz - az) / l, N: Three = [-uz, 0, ux], top = base + floors * H, w = l / n
      for (let i = 0; i < n; i++) {
        const p = (k: number, y: number, o = 0): Three => [ax + ux * k * w + N[0] * o, y, az + uz * k * w + N[2] * o], col = hue(RAINBOW[(Math.floor(i / 2) + shift) % 8], 0.95)
        F.quad(p(i, base), p(i + 1, base), p(i + 1, top), p(i, top), N, col, 0, shift + 1, 0, 0, [i, 0, i + 1, floors])
        // a fin between bays, and what people have hung outside
        const wall = (a: Three, b: Three, c: Three, d: Three, m: Three, q: Three, kind = PLAIN) => S.quad(a, b, c, d, m, q, kind)
        const white = hue('#d8d4c8', 0.8)
        wall(p(i, base, 0), p(i, base, 0.45), p(i, top, 0.45), p(i, top, 0), [ux, 0, uz], white); wall(p(i - 0.03, base, 0.45), p(i + 0.03, base, 0.45), p(i + 0.03, top, 0.45), p(i - 0.03, top, 0.45), N, white)
        for (let j = 1; j < floors; j++) {
          const y = base + j * H
          if (r() < 0.55) { const k = i + (r() < 0.5 ? 0.24 : 0.76), q = 0.13, o = 0.5, g = hue('#b9b6aa', 0.6); wall(p(k - q, y + 0.28, o), p(k + q, y + 0.28, o), p(k + q, y + 0.78, o), p(k - q, y + 0.78, o), N, g); wall(p(k - q, y + 0.78, 0), p(k - q, y + 0.78, o), p(k + q, y + 0.78, o), p(k + q, y + 0.78, 0), [0, 1, 0], g); wall(p(k + q, y + 0.28, o), p(k + q, y + 0.28, 0), p(k + q, y + 0.78, 0), p(k + q, y + 0.78, o), [ux, 0, uz], g) }
          if (r() < 0.24) for (let m = 0; m < 4; m++) { const k = i + 0.16 + m * 0.17, y1 = y + 0.98, d = 0.5 + r() * 0.5, q = hue(['#d8d4ca', '#b83a42', '#3a62a8', '#d8a43a', '#4a9a70', '#e08aa8'][Math.floor(r() * 6)], 0.8); wall(p(k, y1 - d, 0.95), p(k + 0.13, y1 - d, 0.95), p(k + 0.13, y1, 0.95), p(k, y1, 0.95), N, q) }
        }
      }
      for (let j = 0; j <= floors; j++) { const y = base + j * H, a: Three = [ax, y, az], b: Three = [bx, y, bz], o = (q: Three, h: number, k: number): Three => [q[0] + N[0] * k, q[1] + h, q[2] + N[2] * k], c = hue('#cfcabd', 0.75); S.quad(o(a, -0.12, 0.5), o(b, -0.12, 0.5), o(b, 0.14, 0.5), o(a, 0.14, 0.5), N, c, PLAIN); S.quad(o(a, -0.12, 0), o(b, -0.12, 0), o(b, -0.12, 0.5), o(a, -0.12, 0.5), [0, -1, 0], c, PLAIN) }
      // the roof: a parapet, the lift house, water tanks and aerials
      S.quad([ax, top, az], [bx, top, bz], [bx, top + 1.1, bz], [ax, top + 1.1, az], N, hue('#cfcabd', 0.7))
      for (let i = 0; i < l / 13; i++) { const k = 6 + i * 13, x = ax + ux * k - N[0] * 5, z = az + uz * k - N[2] * 5; S.box(x, top + 1.8, z, 5, 3.6, 4, hue('#bdb8aa', 0.6)); S.rod([x + 1.5, top + 3.6, z], [x + 1.5, top + 8.6, z], 0.05, hue('#8a8a8a', 0.6), 4); for (let q = 0; q < 4; q++) S.rod([x + 0.8, top + 6.2 + q * 0.5, z], [x + 2.2, top + 6.2 + q * 0.5, z], 0.03, hue('#8a8a8a', 0.6), 3); if (i % 2) S.box(x + 1.5, top + 8.7, z, 0.16, 0.16, 0.16, hue('#ff2a1e', 6), GLOW) }
    }
    block(-66, -40, 7, -46, 9, 0); block(30, -50, 84, -38, 11, 5)
    block(-44, 40, -40, -34, 8, 3); block(46, -30, 48, 40, 10, 1); block(60, 48, -60, 50, 9, 6)
    // taller ones behind
    block(-40, -96, -8, -100, 20, 2); block(40, -112, 78, -104, 22, 4)
    // and the rest of the estate, running back to the foot of the hill
    block(9, -152, 24, -156, 9, 6); block(27, -190, 52, -184, 12, 1); block(-4, -232, 20, -238, 13, 3); block(56, -240, 84, -230, 17, 0); block(30, -300, 66, -306, 15, 5); block(76, -320, 104, -312, 21, 2); block(4, -340, 26, -344, 18, 7); block(96, -210, 122, -196, 16, 6)
    this.mesh(F, FLATS, { side: THREE.FrontSide })
  }
  /** Lion Rock and the ridge either side: a crouching lion, its head to the west. */
  private hills() {
    const b = new Bag(), D = 900, ridge: [number, number][] = [[-70, 5], [-52, 8.6], [-38, 7.4], [-24, 9.4], [-12, 8.6], [-2, 9.8], [5, 11.2], [9, 13.4], [11.6, 16.2], [12.6, 18.1], [14.0, 18.9], [15.6, 18.3], [16.4, 17.0], [17.6, 16.4], [19.5, 17.0], [22, 17.3], [25, 16.5], [27.5, 15.2], [29.5, 14.7], [32, 12.8], [36, 11.6], [44, 9.8], [56, 10.8], [70, 7]]
    for (let i = 0; i < ridge.length - 1; i++) for (let j = 0; j < 6; j++) {
      const q = (k: number): Three => { const m = (j + k) / 6, a = THREE.MathUtils.degToRad(ridge[i][0] + (ridge[i + 1][0] - ridge[i][0]) * m), e = ridge[i][1] + (ridge[i + 1][1] - ridge[i][1]) * m + 0.07 * Math.sin((i * 6 + j + k) * 2.4); return [Math.sin(a) * D, Math.tan(THREE.MathUtils.degToRad(e)) * D, -Math.cos(a) * D] }
      const p = q(0), s = q(1); b.quad([p[0], -60, p[2]], [s[0], -60, s[2]], s, p, [0, 0, 1], [0.016, 0.016, 0.034], GLOW, 0, 0, 0, undefined, [0.070, 0.044, 0.062])
    }
    this.mesh(b, `varying vec3 c; varying vec3 w; varying vec3 n; varying vec2 u; flat varying vec4 k; float h1( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
      void main() { // gullies and bare rock near the top, the glow of the city round its foot
        vec2 p = vec2( atan( w.x, -w.z ) * 900.0, w.y ); float gully = ns( vec2( p.x * 0.045 + p.y * 0.020, p.y * 0.010 ) ) * 0.6 + ns( vec2( p.x * 0.13 - p.y * 0.05, p.y * 0.030 ) ) * 0.4, rough = ns( p * 0.35 ) * 0.5 + ns( p * 0.9 ) * 0.5;
        float rock = smoothstep( 150.0, 235.0, p.y + 60.0 * gully ); vec3 a = mix( vec3( 0.012, 0.017, 0.020 ), vec3( 0.029, 0.026, 0.034 ), rock ) * ( 0.45 + 1.1 * gully ) * ( 0.75 + 0.5 * rough );
        gl_FragColor = vec4( a + vec3( 0.078, 0.046, 0.058 ) * exp( -max( w.y, 0.0 ) / 62.0 ) + vec3( 0.008, 0.007, 0.016 ), 1.0 ); }`)
    // houses along its foot
    const g = this.solid; for (let i = 0; i < 260; i++) { const a = -0.5 + this.r() * 1.5, h = this.r() ** 2 * 60 - 4, q = 3 + this.r() * 2; g.box(Math.sin(a) * 840, h, -Math.cos(a) * 840, q, q, q, hue(this.r() < 0.7 ? '#ffb868' : '#cfe4ff', 0.6 + this.r()), GLOW) }
  }

  // -------------------------------------------------------------- the court
  private floor() {
    const b = new Bag(); b.quad([-10.2, 0, 8.2], [10.2, 0, 8.2], [10.2, 0, -11.4], [-10.2, 0, -11.4], [0, 1, 0], [1, 1, 1])
    this.mesh(b, FLOOR)
    const g = new Bag(); g.quad([-300, -5, 300], [300, -5, 300], [300, -5, -300], [-300, -5, -300], [0, 1, 0], hue('#2a2622', 0.5)); this.mesh(g, SOLID)
  }
  private mast() {
    const S = this.solid, steel = hue('#8a9094', 0.6)
    for (const [x, y, z] of LAMPS) {
      S.rod([x, 0, z], [x, y, z], 0.085, steel, 10, SHINY, 0, 0.055); const s = -Math.sign(x), d = z < 0 ? 1 : -1
      S.box(x, y + 0.08, z, 1.5, 0.08, 0.08, steel, SHINY)
      for (const o of [-0.5, 0.5]) { S.box(x + o, y + 0.26, z, 0.62, 0.36, 0.24, hue('#3a3e42', 0.6)); S.quad([x + o - 0.27 * d, y + 0.12, z + d * 0.125], [x + o + 0.27 * d, y + 0.12, z + d * 0.125], [x + o + 0.27 * d, y + 0.40, z + d * 0.125], [x + o - 0.27 * d, y + 0.40, z + d * 0.125], [0, 0, d], hue('#fff0d0', 14), GLOW) } void s
    }
  }
  private edge() {
    const S = this.solid, W = new Bag(), green = hue('#1f6a4e', 0.75), h = 4.2
    const run = (x0: number, z0: number, x1: number, z1: number) => {
      const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 2.5), N: Three = [-(z1 - z0) / l, 0, (x1 - x0) / l]
      for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; S.rod([x, 0, z], [x, h, z], 0.035, green, 7, SHINY) }
      for (const y of [0.55, h]) S.rod([x0, y, z0], [x1, y, z1], 0.026, green, 6, SHINY)
      S.quad([x0, -5, z0], [x1, -5, z1], [x1, 0.42, z1], [x0, 0.42, z0], N, hue('#b8b2a2', 0.55)); S.quad([x0, 0.42, z0], [x1, 0.42, z1], [x1 + N[0] * 0.2, 0.42, z1 + N[2] * 0.2], [x0 + N[0] * 0.2, 0.42, z0 + N[2] * 0.2], [0, 1, 0], hue('#c8c2b2', 0.6))
      W.quad([x0, 0.5, z0], [x1, 0.5, z1], [x1, h, z1], [x0, h, z0], N, [1, 1, 1], 0, 0, 0, 0, [0, 0, l, h - 0.5])
    }
    run(-10, -11.2, 10, -11.2); run(10, -11.2, 10, 8); run(10, 8, -10, 8); run(-10, 8, -10, -11.2)
    const m = this.mesh(W, FENCE, { transparent: true, depthWrite: false }); m.renderOrder = 3
  }
  private palms() {
    const S = this.solid, r = this.r
    for (const [x, z, h] of [[-13.5, -14, 7.5], [-7.4, -15.2, 9.2], [12.6, -14.2, 8.4], [17.4, -13.4, 6.6], [-14.2, -4, 8.2], [14, -3, 9], [-14, 6, 7], [14.4, 7, 8]]) {
      const lean = (r() - 0.5) * 0.9, top: Three = [x + lean, h, z + (r() - 0.5) * 0.6]
      for (let i = 0; i < 9; i++) { const q = (k: number): Three => [x + (top[0] - x) * (k / 9) ** 1.6, -5 + (h + 5) * (k / 9), z + (top[2] - z) * (k / 9)]; S.rod(q(i), q(i + 1), 0.20 - i * 0.009, hue(i % 2 ? '#7a6a54' : '#8a785e', 0.6), 9, PLAIN, 0, 0.185 - i * 0.009) }
      for (let i = 0; i < 17; i++) {
        const a = (i / 17) * 6.283 + r(), up = 0.9 - (i % 3) * 0.55, len = 2.3 + r() * 0.8, at = (s: number): Three => [top[0] + Math.cos(a) * len * s, top[1] + up * s * 1.3 - s * s * 1.7, top[2] + Math.sin(a) * len * s], sd = r()
        for (let j = 0; j < 9; j++) {
          const p = at(j / 9), q = at((j + 1) / 9), col = hue(r() < 0.5 ? '#3f7a34' : '#5a9440', 0.75), wide = 0.62 * Math.sin(Math.min(1, (j + 1.4) / 5) * 1.57) * (1 - j / 12), nx = -Math.sin(a), nz = Math.cos(a)
          S.quad(p, q, q, p, [0, 1, 0], col, LEAF, sd, j / 9)
          for (const s of [-1, 1]) for (const o of [0, 0.5]) { const b: Three = [p[0] + (q[0] - p[0]) * o, p[1] + (q[1] - p[1]) * o, p[2] + (q[2] - p[2]) * o], e: Three = [b[0] + nx * s * wide + Math.cos(a) * 0.32, b[1] - wide * 0.42, b[2] + nz * s * wide + Math.sin(a) * 0.32]; S.quad(b, [b[0] + Math.cos(a) * 0.09, b[1], b[2] + Math.sin(a) * 0.09], e, e, [0, 1, 0], col, LEAF, sd, j / 9) }
        }
      }
    }
  }
  private hoop() {
    const S = this.solid, steel = hue('#30363c', 0.7), { x: X, y0, y1, z } = BOARD, orange = hue('#ff5a1a', 1.0)
    S.rod([0, 0, -10.5], [0, 2.7, -10.5], 0.11, steel, 14, SHINY); S.rod([0, 2.7, -10.5], [0, 3.35, -8.5], 0.09, steel, 12, SHINY); S.rod([0, 1.9, -10.5], [0, 3.05, -8.5], 0.05, steel, 8, SHINY); S.box(0, 0.12, -10.6, 1.1, 0.24, 0.8, steel)
    S.box(0, 1.0, -10.36, 0.42, 1.8, 0.16, hue('#1f4fa8', 0.8)) // padding
    S.box(0, (y0 + y1) / 2, z, X * 2, y1 - y0, 0.05, hue('#f4f2ea', 0.95), FLAT)
    const strip = (x: number, y: number, w: number, h: number, c: Three) => S.box(x, y, z + 0.027, w, h, 0.004, c, FLAT)
    for (const s of [-1, 1]) { strip(s * (X - 0.03), (y0 + y1) / 2, 0.06, y1 - y0, hue('#d82a24')); strip(s * 0.295, y0 + 0.43, 0.05, 0.45, hue('#d82a24')) }
    strip(0, y0 + 0.03, X * 2, 0.06, hue('#d82a24')); strip(0, y1 - 0.03, X * 2, 0.06, hue('#d82a24')); strip(0, y0 + 0.23, 0.59, 0.05, hue('#d82a24')); strip(0, y0 + 0.655, 0.59, 0.05, hue('#d82a24'))
    const at = (a: number, R: number, y: number): Three => [Math.cos(a) * R, y, HOOP.z + Math.sin(a) * R], n = 28
    for (let i = 0; i < n; i++) S.rod(at((i / n) * 6.2832, RING + 0.01, HOOP.y), at(((i + 1) / n) * 6.2832, RING + 0.01, HOOP.y), 0.011, orange, 7, SHINY)
    S.box(0, HOOP.y - 0.02, -8.3, 0.16, 0.05, 0.18, orange, SHINY)
    // the net: twelve cords that cross
    const N = 12, R = (j: number) => RING * [1, 0.9, 0.78, 0.68, 0.62][j], y = (j: number) => HOOP.y - 0.01 - j * 0.105, white = hue('#f6f4ee', 1)
    for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) for (const s of [-0.5, 0.5]) { const o = (j % 2) / 2; S.rod(at(((i + o) / N) * 6.2832, R(j), y(j)), at(((i + o + s) / N) * 6.2832, R(j + 1), y(j + 1)), 0.0045, white, 4, NET, 0, 0.0045, (j + 0.6) / 4) }
  }
  private odds() {
    const S = this.solid, wood = hue('#a8703a', 0.8), iron = hue('#2a3a34', 0.7)
    for (let i = 0; i < 3; i++) S.box(-8.32 + i * 0.16, 0.44, -1.7, 0.13, 0.04, 4.6, wood); for (let i = 0; i < 3; i++) S.box(-8.52, 0.62 + i * 0.14, -1.7, 0.03, 0.1, 4.6, wood)
    for (const z of [-3.6, -1.7, 0.2]) { S.box(-8.2, 0.21, z, 0.44, 0.42, 0.06, iron); S.box(-8.55, 0.5, z, 0.04, 1.0, 0.06, iron) }
    // things left by the bench, a bin, a machine that sells drinks
    S.box(-8.05, 0.2, 1.2, 0.3, 0.4, 0.42, hue('#2a4a9a', 0.7)); S.rod([-7.7, 0, 1.6], [-7.7, 0.22, 1.6], 0.035, hue('#6ac8f0', 0.9), 9, SHINY); S.rod([-7.7, 0.22, 1.6], [-7.7, 0.25, 1.6], 0.02, hue('#f4f4f4'), 8)
    S.rod([-9.2, 0, 2.6], [-9.2, 0.9, 2.6], 0.27, hue('#e07a1e', 0.75), 14, SHINY); S.rod([-9.2, 0.9, 2.6], [-9.2, 1.02, 2.6], 0.29, hue('#e07a1e', 0.6), 14, SHINY, 0, 0.12)
    S.box(-9.2, 0.95, 4.4, 0.75, 1.9, 1.05, hue('#c81e2a', 0.8), SHINY); S.box(-8.82, 1.18, 4.4, 0.02, 1.1, 0.9, hue('#e8f4ff', 1.1), GLOW)
    S.box(-8.815, 0.42, 4.4, 0.02, 0.2, 0.5, hue('#14181c', 0.7)); S.box(-8.76, 0.33, 4.4, 0.12, 0.02, 0.54, hue('#8a9094', 0.6), SHINY) // the tray a can drops into
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) S.rod([-8.79, 0.72 + j * 0.27, 4.05 + i * 0.14], [-8.79, 0.90 + j * 0.27, 4.05 + i * 0.14], 0.042, hue(['#d8302a', '#2a8a4a', '#e8a01e', '#2a5ab8', '#f4f0e4', '#7a3a9a'][(i + j * 2) % 6], 0.9), 8, GLOW)
  }
  /** The scoreboard on the fence. */
  private score() {
    const tex = sign(768, 384, (c) => { this.board.c = c }) as THREE.CanvasTexture, b = new Bag(), x = -5.4, y = 3.0, z = -11.0
    this.board.tex = tex; this.show()
    const S = new Bag(); S.box(x, y, z - 0.09, 3.0, 1.55, 0.16, hue('#14181c', 0.8), SHINY); for (const o of [-1.2, 1.2]) S.rod([x + o, 0, z - 0.1], [x + o, 2.3, z - 0.1], 0.05, hue('#3a4044', 0.7), 8, SHINY); this.mesh(S, SOLID)
    b.quad([x - 1.4, y - 0.7, z], [x + 1.4, y - 0.7, z], [x + 1.4, y + 0.7, z], [x - 1.4, y + 0.7, z], [0, 0, 1], [1, 1, 1])
    this.mesh(b, `${COMMON} uniform sampler2D uArt; void main() { vec2 q = abs( fract( u * vec2( 192.0, 96.0 ) ) - 0.5 ); float px = fwidth( u.x * 192.0 ), dot1 = mix( smoothstep( 0.5, 0.3, length( q ) ), 0.72, smoothstep( 0.3, 0.9, px ) ); vec3 a = texture2D( uArt, u ).rgb; gl_FragColor = vec4( a * dot1 * 2.6 + textureLod( uArt, u, 4.0 ).rgb * 0.12 + 0.006, 1.0 ); }`, {}, { uArt: { value: tex } })
  }
  show() {
    const c = this.board.c; if (!c || !this.board.tex) return
    c.fillStyle = '#050607'; c.fillRect(0, 0, 768, 384)
    if (this.flash > 0) { put(c, `+${this.worth}`, 384, 176, 280, '#ffc23a', SANS); put(c, 'SCORE', 384, 338, 50, '#dfe6ea', SANS) }
    else for (const [x, zh, en, v, col] of [[128, '連中', 'IN A ROW', this.streak, '#ff4a2a'], [384, '得分', 'POINTS', this.total, '#dfe6ea'], [640, '最高', 'BEST', this.best, '#ffc23a']] as const) { put(c, zh, x, 52, 56, '#dfe6ea'); put(c, String(v), x, 192, 160, col, SANS); put(c, en, x, 338, 38, '#9fb0b8', SANS) }
    this.board.tex.needsUpdate = true
  }
  private sky() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), new THREE.ShaderMaterial({ uniforms: { t: this.box.t }, vertexShader: `varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }`, fragmentShader: SKY, side: THREE.BackSide, depthWrite: false }))
    m.renderOrder = -5; m.frustumCulled = false
    this.root.add(m)
  }
  private leather() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(BALL, 32, 20), new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: `varying vec3 w; varying vec3 n; varying vec3 o; void main() { o = normalize( position ); w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = normalize( mat3( modelMatrix ) * normal ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`,
      fragmentShader: `${COMMON.replace(/varying vec3 w;.*\n/, 'varying vec3 w; varying vec3 n; varying vec3 o;\n')} void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ), g = DUSK * 1.6, s = vec3( 0.0 );
        for ( int i = 0; i < 4; i++ ) { vec3 L = normalize( LAMP[ i ] - w ); float q = power( i, w ); g += WARM * q * max( dot( N, L ), 0.0 ); s += WARM * q * pow( max( dot( N, normalize( L + E ) ), 0.0 ), 26.0 ) * 0.22; }
        float a = min( min( abs( o.x ), abs( o.y ) ), abs( length( vec2( o.y, abs( o.z ) - 1.25 ) ) - 0.80 ) ); float seam = 1.0 - smoothstep( 0.022, 0.035, a );
        vec3 c = mix( vec3( 0.78, 0.23, 0.045 ) * ( 0.88 + 0.2 * h1( floor( vec2( atan( o.z, o.x ), o.y ) * 34.0 ) ) ), vec3( 0.018 ), seam ); gl_FragColor = vec4( c * g + s, 1.0 ); }` }))
    m.frustumCulled = false
    this.ball.add(m)
    this.root.add(this.ball)
  }

  /** A can out of the machine: red, with a silver top and foot. */
  private tin() {
    const red = new THREE.MeshStandardMaterial({ color: '#c81e2a', roughness: 0.35, metalness: 0.4, emissive: '#3a0608' }), silver = new THREE.MeshStandardMaterial({ color: '#cfd4d8', roughness: 0.3, metalness: 0.7, emissive: '#22262a' })
    this.can.add(new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.105, 18), red))
    for (const y of [-0.057, 0.057]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.009, 18), silver); m.position.y = y; this.can.add(m) }
    this.can.visible = false
    this.root.add(this.can)
  }

  // -------------------------------------------------------------- a drink
  private set(to: Court['drink']) {
    this.drink = to; this.since = 0; this.can.visible = to !== 'none'
    this.onOffer?.(this.offer)
  }
  /** The words for the button, or none while the can is on its way. */
  get offer() { return this.drink === 'none' ? 'Buy a drink' : this.drink === 'his' ? 'Throw the can away' : '' }
  /** A can drops into the tray. He takes it when he is beside the machine. */
  vend() {
    if (this.drink !== 'none') return
    this.can.position.set(-8.78, 0.9, 4.4); this.can.rotation.set(Math.PI / 2, 0, 0); this.set('drop'); sound.vended()
  }
  toss() {
    if (this.drink !== 'his') return
    this.tossed.copy(this.can.position); this.set('toss')
  }
  private tossed = new THREE.Vector3()
  /** Where his left hand goes while he has the can; false when he has none. */
  canHand(out: THREE.Vector3) { if (this.drink !== 'his') return false; out.copy(this.can.position).y -= 0.03; return true }
  private sip(dt: number, him: THREE.Vector3, hands: THREE.Vector3) {
    if (this.drink === 'none') return
    this.since += dt
    const p = this.can.position
    if (this.drink === 'drop') { p.y = Math.max(0.385, 0.9 - 2.6 * this.since * this.since); if (this.since > 0.55) this.set('tray') }
    else if (this.drink === 'tray') { if (Math.hypot(him.x - p.x, him.z - p.z) < 1.5) { this.set('his'); sound.opened() } }
    else if (this.drink === 'toss') {
      const k = Math.min(1, this.since / 0.6)
      p.set(this.tossed.x + (-9.2 - this.tossed.x) * k, this.tossed.y + (0.95 - this.tossed.y) * k + Math.sin(k * Math.PI) * 0.6, this.tossed.z + (2.6 - this.tossed.z) * k)
      this.can.rotation.z += dt * 9
      if (k >= 1) { this.onHit?.('rim', 0.15); this.set('none') }
    } else {
      // hands is him, 0.30 to his right and 0.13 ahead: from that, which way he faces; the can goes in the other hand
      if (this.state === 'held') { const dx = hands.x - him.x, dz = hands.z - him.z, c = (-0.3 * dx + 0.13 * dz) / 0.1069, n = (0.13 * dx + 0.3 * dz) / 0.1069, l = Math.hypot(c, n); if (l > 0.5) { this.turned[0] = c / l; this.turned[1] = n / l } }
      // three sips, then only the empty can
      const t = this.since % 3.4, up = this.since < 10.2 && this.state === 'held' && t > 1.8 ? 1 : 0, [c, n] = this.turned
      this.lift += (up - this.lift) * (1 - Math.exp(-dt * 8))
      const side = 0.27 - 0.23 * this.lift, ahead = 0.16 + 0.02 * this.lift
      p.set(him.x + c * side + n * ahead, him.y + 1.0 + 0.53 * this.lift, him.z - n * side + c * ahead)
      this.can.rotation.set(-0.9 * this.lift * c, 0, 0.9 * this.lift * n)
    }
  }
  /** He has gone: the ball is back in his hands, and nothing is left half done. */
  reset() {
    this.state = 'held'; this.passing = false; this.phase = 0; this.flash = 0; this.total = this.streak = 0
    this.set('none'); this.show(); this.box.lit.value = 0; this.box.party.value = -1
  }

  // -------------------------------------------------------------- the game
  /** How far he is from the hoop, along the ground. */
  away(p: { x: number; z: number }) { return Math.hypot(p.x - HOOP.x, p.z - HOOP.z) }
  near(p: THREE.Vector3) { return this.ball.position.distanceTo(p) }
  /** Take aim, and then let go. */
  press(him: THREE.Vector3) {
    if (this.state === 'held') { this.state = 'aim'; this.aimed = 0; this.room = Math.min(0.13, 0.27 / Math.max(1.6, this.away(him))) }
    else if (this.state === 'aim' && this.aimed > 0.25) this.throw(him)
  }
  /** Walking off ends it, but not his last step as he comes to a stop, or Shoot would do nothing when pressed on the move. */
  drop() { if (this.state === 'aim' && this.aimed > 0.5) this.state = 'held' }
  /** He changes his mind: the ball comes down. False if he was not aiming. */
  cancel() { if (this.state !== 'aim') return false; this.state = 'held'; return true }
  /** To the friend under the hoop, off the floor once on the way, and back over to him. */
  pass(him: THREE.Vector3) {
    if (this.state !== 'held' && this.state !== 'aim') return
    this.state = 'back'; this.passing = true; this.phase = 0; this.flown = 0; this.turn = 7
    this.from.copy(this.ball.position)
    this.out = 0.3 + Math.hypot(him.x - this.friend.x, him.z - this.friend.z) / 16
    const dx = this.friend.x - him.x, dz = this.friend.z - him.z, d = Math.hypot(dx, dz) || 1
    this.spin.set(dz / d, 0, -dx / d)
  }
  get dribbling() { return this.phase > 0 }
  /** Where his right hand goes: on top of a ball that is bouncing, following it part of the way down, and otherwise to the ball itself. */
  palm(hands: THREE.Vector3, out: THREE.Vector3) {
    this.met = true
    out.copy(this.ball.position)
    if (this.phase > 0) out.y = Math.max(out.y, hands.y - 0.3) + BALL + 0.05
    return out
  }
  private throw(him: THREE.Vector3) {
    const p = this.ball.position, dx = HOOP.x - p.x, dz = HOOP.z - p.z, d = Math.max(0.3, Math.hypot(dx, dz)), h = HOOP.y - p.y
    // how far past the middle it comes down, in metres: next to nothing if he let go in the green
    const e = this.power - this.target, past = Math.abs(e) <= this.room ? (e / this.room) * 0.022 : Math.sign(e) * (0.2 + (Math.abs(e) - this.room) * 2.6), l = Math.max(0.2, d + past)
    // steep enough to come down into the ring at about fifty degrees, from wherever it is thrown
    const a = Math.atan((2 * h) / l + 1.2), c = Math.cos(a), v = Math.sqrt((G * l * l) / (2 * c * c * (l * Math.tan(a) - h)))
    this.vel.set((dx / d) * c * v, Math.sin(a) * v, (dz / d) * c * v)
    this.spin.set(-dz / d, 0, dx / d); this.turn = 9
    this.worth = points(him.x, him.z)
    this.phase = 0; this.flash = 0; this.state = 'air'; this.flown = 0; this.scored = this.told = false
  }
  private fly(dt: number) {
    const p = this.ball.position, v = this.vel, was = p.y
    v.y -= G * dt
    p.addScaledVector(v, dt)
    p.y += (G * dt * dt) / 2
    const bounce = (nx: number, ny: number, nz: number, deep: number, back: number, what: Heard) => {
      p.x += nx * deep; p.y += ny * deep; p.z += nz * deep
      const into = v.x * nx + v.y * ny + v.z * nz
      if (into >= 0) return
      if (into < -0.45) this.onHit?.(what, Math.min(1, -into / 6))
      const k = -(1 + back) * into
      v.x += nx * k; v.y += ny * k; v.z += nz * k
      this.turn *= 0.7
    }
    if (p.y < BALL) { bounce(0, 1, 0, BALL - p.y, 0.74, 'floor'); v.x *= 0.985; v.z *= 0.985; if (Math.abs(v.y) < 0.35) v.y = 0 }
    { const qx = THREE.MathUtils.clamp(p.x, -BOARD.x, BOARD.x), qy = THREE.MathUtils.clamp(p.y, BOARD.y0, BOARD.y1), qz = THREE.MathUtils.clamp(p.z, BOARD.z - BOARD.d, BOARD.z + BOARD.d), x = p.x - qx, y = p.y - qy, z = p.z - qz, d = Math.hypot(x, y, z); if (d < BALL && d > 1e-5) bounce(x / d, y / d, z / d, BALL - d, 0.62, 'board') }
    const hx = p.x - HOOP.x, hz = p.z - HOOP.z, r = Math.hypot(hx, hz)
    if (r > 1e-4) { const x = hx - (hx / r) * (RING + 0.01), z = hz - (hz / r) * (RING + 0.01), y = p.y - HOOP.y, d = Math.hypot(x, y, z), R = BALL + 0.011; if (d < R && d > 1e-5) bounce(x / d, y / d, z / d, R - d, 0.5, 'rim') }
    if (!this.scored && was > HOOP.y && p.y <= HOOP.y && r < RING - 0.02 && v.y < 0) { this.scored = true; this.box.swish.value = 0; this.onHit?.('net', 1) }
    // in the net, it slows down and is drawn to the middle
    if (this.scored && p.y < HOOP.y && p.y > HOOP.y - 0.45 && r < RING + 0.05) { const k = Math.exp(-dt * 9); v.x = v.x * k - hx * dt * 40; v.z = v.z * k - hz * dt * 40; v.y = Math.max(v.y, -2.6 - (HOOP.y - p.y) * 2) }
    for (const [axis, lo, hi] of [['x', -9.8, 9.8], ['z', -11, 7.8]] as const) if (p[axis] < lo || p[axis] > hi) { p[axis] = THREE.MathUtils.clamp(p[axis], lo, hi); v[axis] *= -0.4 }
  }

  /** `hands` is where he holds the ball; `pal` is whoever stands under the hoop and sends it back. */
  step(dt: number, him: THREE.Vector3, hands: THREE.Vector3, people: { x: number; y: number; z: number }[], pal: THREE.Vector3) {
    this.box.t.value += dt; this.box.swish.value += dt
    const party = this.box.party
    if (party.value >= 0) { // held still for whoever asked for less motion
      this.partied += dt; if (!this.still) party.value += dt
      if (this.partied > 6) { party.value = -1; this.partied = 0 }
    }
    const p = this.ball.position
    this.friend.copy(pal)
    if (this.flash > 0 && (this.flash -= dt) <= 0) this.show()
    // how fast he is going; a jump from one place to another is not walking
    const by = Math.hypot(him.x - this.was.x, him.z - this.was.z), speed = dt > 0 && by < 1 ? by / dt : 0, fx = by > 1e-4 ? (him.x - this.was.x) / by : 0, fz = by > 1e-4 ? (him.z - this.was.z) / by : 0
    this.was.copy(him)
    const last = this.phase
    this.phase = this.state === 'held' && this.met ? dribbled(this.phase, dt, speed) : 0
    if (this.phase > 0) { // bounced a little ahead of him, at his right side
      const top = hands.y - 0.12, k = 1 - Math.exp(-dt * 30), lead = speed > 0.3 ? 0.2 : 0.08
      p.x += (hands.x + fx * lead - p.x) * k; p.z += (hands.z + fz * lead - p.z) * k; p.y = BALL + (top - BALL) * bounce(this.phase)
      if (last < 0.5 && this.phase >= 0.5) this.onHit?.('floor', 0.22)
    } else if (this.state === 'held' || this.state === 'aim') p.lerp(hands, 1 - Math.exp(-dt * 26))
    if (this.state === 'aim') { this.aimed += dt; const q = (this.aimed / 1.05) % 2; this.power = q < 1 ? q : 2 - q }
    if (this.state === 'air') {
      for (let left = dt; left > 0; left -= 1 / 240) this.fly(Math.min(left, 1 / 240))
      this.flown += dt
      const over = this.scored || (this.vel.y < 0 && p.y < HOOP.y - 0.5)
      if (over && !this.told) {
        this.told = true
        this.streak = this.scored ? this.streak + 1 : 0
        this.best = Math.max(this.best, this.streak)
        if (this.scored) { this.total += this.worth; this.flash = 2.2 }
        this.box.lit.value = THREE.MathUtils.clamp(this.box.lit.value + (this.scored ? 1 : -1), 0, 8)
        if (this.scored && this.streak % 5 === 0) this.box.party.value = this.still ? 2.5 : 0
        this.show(); this.onEnd?.(this.scored ? this.worth : 0)
      }
      if ((this.told && p.y < 1.4 && this.vel.y < 1 && this.flown > 2.0) || this.flown > 5) { this.state = 'back'; this.flown = 0; this.from.copy(p) }
    }
    if (this.state === 'back') { // to the friend under the hoop, and from there to him
      const was = this.flown, go = this.passing ? this.out : 0.45
      this.flown += dt
      const a = Math.min(1, this.flown / go), b = Math.min(1, Math.max(0, (this.flown - go - 0.15) / 0.75)), chest = this.to.copy(pal).setY(1.25).lerp(hands, 0.06)
      if (b <= 0) {
        p.copy(this.from).lerp(chest, this.passing ? a : a * a * (3 - 2 * a))
        if (this.passing) { // down to the floor six tenths of the way there, and up again
          p.y = a < 0.6 ? this.from.y + (BALL - this.from.y) * (a / 0.6) ** 2 : chest.y + (BALL - chest.y) * ((1 - a) / 0.4) ** 2
          if (was < go * 0.6 && this.flown >= go * 0.6) this.onHit?.('floor', 0.5)
        }
      } else { p.copy(chest).lerp(hands, b); p.y += Math.sin(b * Math.PI) * 0.75 }
      if (b >= 1) { this.state = 'held'; this.passing = false }
    }
    this.sip(dt, him, hands)
    if (this.state === 'air' || this.state === 'back') this.ball.rotateOnWorldAxis(this.spin, -this.turn * dt)
    const u = this.box.uWho.value
    u[0].set(him.x, him.y, him.z, 1.78); people.slice(0, 4).forEach((q, i) => u[i + 1].set(q.x, q.y, q.z, 1.75)); u[5].set(p.x, p.y, p.z, -1)
  }
}
