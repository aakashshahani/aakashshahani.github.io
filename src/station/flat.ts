import * as THREE from 'three'
import type { Engine } from './engine'
import type { Ground } from './people'
import * as sound from './sound'
import { beenAway, still } from './stands'
import { prints } from './flatprints'
import { BAYS, BLOCKS, DEEDS, EDGES, EXIT, FLAT_SEATS, LIGHT, ROOMS, START, TALL, follow, roomAt, type Deed, sees } from './flatplan'
import { BRONZE, CLOTH, GLASS, GLOW, GRILLE, LACQUER, LEAF, LEATHER, PANEL, PRINT, RUG, SHADE, SHEET, STEEL, STONE, TILE, WOOD, Shape, furnish, lay, lit, type Furnished, type Glass } from './flatshape'

/** The flat: a furnished show flat of two bedrooms, high over the harbour, in the evening. Its shapes are in flatshape.ts and its
 * plan in flatplan.ts. How the light falls was worked out beforehand by scripts/flat-light.mjs, for the coves, the standing
 * lamps, the windows and the television each on its own, so any of them can be switched here. */

/** what is on: everything, the standing lamps, nothing */
const SWITCH: [number, number][] = [[1, 1], [0, 1], [0, 0]]
/** how strong the coves, the lamps, the evening outside and the television are when they are on */
const FULL = [0.76, 0.95, 0.32, 1.5]
/** what the television can show: pictures of these projects, the same as in the shop windows */
export const CHANNELS = ['tickforge', 'highwater', 'splatforge', 'pokersim']
/** Where everything shiny in a room is seen from. */
const SPOTS: Record<'living' | 'main' | 'small' | 'bath', [number, number, number]> = { living: [5.2, 1.35, 0.2], main: [2.7, 1.35, 4.35], small: [3.6, 1.35, 3.0], bath: [0.35, 1.45, 2.55] }
const f = (v: number) => v.toFixed(3), v3 = (a: number[]) => `vec3( ${a.map(f).join(', ')} )`
const boxOf = (r: keyof typeof SPOTS) => { const [a, b, c, d] = ROOMS[r]; return [v3([a, 0, c]), v3([b, r === 'bath' ? 2.3 : TALL, d]), v3(SPOTS[r])] }

const VERT = `
  attribute vec4 look; attribute vec3 color; attribute vec2 lit; uniform sampler2D uDots; uniform vec2 uDotSize;
  varying vec3 w, o, n, c; varying vec2 sheet; varying vec4 dot4; flat varying vec4 k;
  void main() {
    o = position; w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = mat3( modelMatrix ) * normal; c = color; k = look; sheet = lit; dot4 = vec4( 0.0 );
    if ( lit.x < 0.0 ) { int i = int( -lit.x - 0.5 ), W = int( uDotSize.x ); dot4 = texelFetch( uDots, ivec2( i % W, i / W ), 0 ); }
    gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
  }`
/** What every shader in here starts with: the light, and what the room looks like to something shiny. */
const HEAD = `
  precision highp float; precision highp samplerCube;
  varying vec3 w, o, n, c; varying vec2 sheet; varying vec4 dot4; flat varying vec4 k;
  uniform sampler2D uLight, uMirror; uniform vec2 uMirrorSize; uniform samplerCube uLiving, uMain, uSmall, uBath; uniform vec4 on; uniform float inside, t;
  float h1( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  const vec3 WARM = vec3( 1.0, 0.88, 0.74 ), BULB = vec3( 1.0, 0.80, 0.58 ), DUSK = vec3( 0.50, 0.55, 0.92 ), SET = vec3( 0.55, 0.72, 1.0 );
  // the light that falls here from the coves, the lamps, the windows and the television
  vec3 falls() {
    vec4 e = sheet.x < 0.0 ? dot4 : texture2D( uLight, sheet );
    e = max( e + ( h1( gl_FragCoord.xy ) - 0.5 ) / 210.0, 0.0 ); e *= e * vec4( 1.0, 1.0, 0.6, 0.25 ) * on;
    vec3 g = WARM * e.x + BULB * e.y;
    // what has come back from the walls several times over is warmer than what comes straight from a lamp
    float m = e.x + e.y; g *= mix( vec3( 1.02, 0.95, 0.84 ), vec3( 1.0, 1.06, 1.14 ), smoothstep( 0.02, 0.5, m ) );
    return g + DUSK * e.z + SET * e.w;
  }
  vec3 back( vec3 p, vec3 r, vec3 lo, vec3 hi, vec3 eye ) { vec3 q = ( mix( lo, hi, step( 0.0, r ) ) - p ) / ( abs( r ) + 1e-4 ) * sign( r + 1e-6 ); return p + r * max( min( min( q.x, q.y ), q.z ), 0.0 ) - eye; }
  // the room as something shiny at p sees it along r
  vec3 room( vec3 p, vec3 r, float lod ) {
    if ( p.x < -0.02 && p.z < 1.75 ) return vec3( 0.20, 0.165, 0.12 ) * ( 0.6 + 0.5 * r.y ) * ( 0.1 + on.x );
    if ( p.z > 3.65 && p.x > 0.9 ) return textureLod( uMain, back( p, r, ${boxOf('main').join(', ')} ), lod ).rgb;
    if ( p.z > 1.75 && p.x > 2.25 && p.x < 5.0 ) return textureLod( uSmall, back( p, r, ${boxOf('small').join(', ')} ), lod ).rgb;
    if ( p.z > 1.75 && p.x < 1.1 ) return textureLod( uBath, back( p, r, ${boxOf('bath').join(', ')} ), lod ).rgb;
    return textureLod( uLiving, back( p, r, ${boxOf('living').join(', ')} ), lod ).rgb;
  }
  float edge( float a, float b, float x ) { return smoothstep( a, b, x ); }`

const SOLID = `${HEAD}
  // a flower with five petals, somewhere in each square
  vec4 bloom( vec2 q, float size, float few ) {
    vec4 best = vec4( 0.0 );
    for ( int i = -1; i <= 1; i ++ ) for ( int j = -1; j <= 1; j ++ ) {
      vec2 id = floor( q ) + vec2( i, j ); float s = h1( id + 3.7 ); if ( s > few ) continue;
      vec2 d = q - id - 0.5 - ( vec2( h1( id + 1.3 ), h1( id + 8.1 ) ) - 0.5 ) * 0.7; float r = length( d ) / ( size * ( 0.6 + 0.6 * h1( id + 5.0 ) ) ), a = atan( d.y, d.x ) + s * 20.0, petal = 0.62 + 0.38 * sqrt( abs( cos( a * 2.5 ) ) );
      float in_ = edge( petal, petal - 0.08, r ); if ( in_ < 0.01 ) continue;
      vec3 dye = h1( id + 9.0 ) < 0.6 ? vec3( 0.62, 0.05, 0.16 ) : vec3( 0.80, 0.26, 0.05 );
      dye = mix( dye * 0.55, mix( dye, vec3( 0.9, 0.62, 0.6 ), 0.55 ), edge( 0.1, 0.95, r + 0.12 * sin( a * 15.0 ) ) ); dye = mix( vec3( 0.75, 0.5, 0.08 ), dye, edge( 0.10, 0.20, r ) );
      best = vec4( dye, in_ );
    }
    return best;
  }
  float vine( vec2 q ) { q += vec2( ns( q * 1.3 ), ns( q * 1.3 + 7.0 ) ) * 1.6; float a = abs( ns( q * 1.1 + 20.0 ) - 0.5 ); return edge( 0.020, 0.008, a ) * edge( 0.35, 0.5, ns( q * 0.5 + 3.0 ) ); }
  void main() {
    vec3 V = normalize( cameraPosition - w ), N = normalize( n ); if ( !gl_FrontFacing ) N = -N;
    int kind = int( k.x + 0.5 ); vec3 a = c, e = falls(), m = abs( N ), own = vec3( 0.0 );
    vec2 q = m.y > 0.6 ? o.xz : m.x > m.z ? o.zy : o.xy; float far = length( fwidth( q ) );
    // a rounded edge narrower than a dot of the picture would glitter: there everything is seen more blurred
    float shine = 0.04, lod = 3.0, full = 0.6, bend = min( length( fwidth( n ) ) * 2.2, 1.0 ); // straight on, how blurred, at the very edge
    if ( kind == ${GLOW} ) {
      float s = k.y < 1.5 ? on.x / ${f(FULL[0])} : k.y < 2.5 ? on.y / ${f(FULL[1])} : 0.62 + 0.38 * dot( N, vec3( 0.55, 0.75, 0.25 ) );
      gl_FragColor = vec4( c * k.z * s + min( c, 0.8 ) * e * 0.8, 1.0 ); return;
    } else if ( kind == ${SHADE} ) {
      vec2 r = m.x > m.z ? o.zy : o.xy; float fold = k.y > 0.5 ? 0.72 + 0.28 * abs( sin( atan( N.z, N.x ) * k.y ) ) : 0.96 + 0.06 * ns( r * vec2( 700.0, 90.0 ) );
      // lit from inside, most strongly at the height of the bulb
      float glow = 0.55 + 0.45 * pow( max( dot( N, V ), 0.0 ), 0.7 );
      vec3 thin = mix( c, sqrt( c ), 0.22 ) * vec3( 1.25, 0.86, 0.52 );
      gl_FragColor = vec4( thin * fold * glow * on.y * ( 0.30 + 0.42 * exp( -pow( ( o.y - k.w ) / 0.085, 2.0 ) ) ) + c * fold * e, 1.0 ); return;
    } else if ( kind == ${WOOD} ) {
      // veneer: long fine pores, slow bands of lighter and darker wood, now and then a cathedral
      float L = k.y < 0.5 ? o.x : k.y < 1.5 ? o.y : o.z, A = k.y < 0.5 ? ( m.y > 0.6 ? o.z : o.y ) : k.y < 1.5 ? ( m.x > m.z ? o.z : o.x ) : ( m.y > 0.6 ? o.x : o.y );
      A += 0.012 * sin( L * 3.1 + A * 4.0 ) + 0.02 * ns( vec2( L * 1.1, A * 3.0 ) ); float d = 1.0 - edge( 0.0006, 0.004, far );
      float band = ns( vec2( L * 0.6 + 4.0, A * 21.0 ) ), line = ns( vec2( L * 1.7, A * 130.0 ) ), pore = ns( vec2( L * 9.0, A * 620.0 ) );
      a *= 0.78 + 0.20 * band + mix( 0.10, 0.26 * line, 0.5 + 0.5 * d ) - 0.22 * d * edge( 0.60, 0.86, pore ) - 0.10 * d * edge( 0.70, 0.95, ns( vec2( L * 4.0, A * 310.0 ) ) );
      a = mix( a, a * vec3( 1.06, 0.97, 0.86 ), band ); shine = 0.035 + 0.03 * k.z; lod = 4.2 - 2.4 * k.z; full = 0.3 + 0.4 * k.z;
    } else if ( kind == ${LACQUER} ) { shine = 0.02 + 0.05 * k.y; lod = 4.0 - 3.2 * k.y; full = 0.25 + 0.6 * k.y;
    } else if ( kind == ${STEEL} ) {
      float brushed = k.z > 0.5 ? ns( vec2( o.x * 3.0, o.y * 900.0 ) ) : 0.5; a *= 0.92 + 0.16 * brushed; N = normalize( N + ( brushed - 0.5 ) * vec3( 0.0, 0.10, 0.0 ) );
      vec3 r = reflect( -V, N ); gl_FragColor = vec4( a * ( room( w, r, mix( 4.2 - 3.4 * k.y, 5.0, bend ) ) * ( 0.80 + 0.2 * k.y ) * mix( 0.55, 1.0, clamp( dot( e, vec3( 0.6 ) ) * 7.0, 0.0, 1.0 ) ) + e * ( 0.42 - 0.3 * k.y ) ), 1.0 ); return;
    } else if ( kind == ${CLOTH} ) {
      float near = 1.0 - edge( 0.0003, 0.0009, far ), z = max( k.z, 0.5 ); vec2 y = q * 520.0 / z;
      float weave = 0.5 + 0.5 * sin( y.x * 6.283 * 0.5 ) * sin( y.y * 6.283 * 0.5 ), slub = ns( q * vec2( 60.0, 420.0 ) ) * 0.5 + ns( q * vec2( 420.0, 60.0 ) ) * 0.5;
      int pat = int( k.y + 0.5 );
      if ( pat == 1 ) { vec2 s = q * 3.1; a = mix( a, vec3( 0.44, 0.44, 0.46 ), 0.55 * max( vine( s * 1.5 ), vine( s.yx * 1.9 + 9.0 ) ) ); vec4 f = bloom( s, 0.30, 0.42 ); a = mix( a, f.rgb, f.a ); f = bloom( s * 2.1 + 5.0, 0.24, 0.10 ); a = mix( a, f.rgb, f.a ); }
      else if ( pat == 2 ) { vec2 s = q * 13.0, i = floor( s ), g = fract( s ) - 0.5; float u = h1( i ) * 6.283; g = mat2( cos( u ), sin( u ), -sin( u ), cos( u ) ) * g; float leaf = edge( 0.05, 0.0, abs( g.y ) - 0.13 * ( 1.0 - 6.0 * g.x * g.x ) ) * step( abs( g.x ), 0.40 ); a = mix( a, h1( i + 4.0 ) < 0.5 ? vec3( 0.42, 0.20, 0.30 ) : vec3( 0.46, 0.33, 0.12 ), leaf * 0.72 * step( 0.22, h1( i + 2.0 ) ) ); }
      else if ( pat == 3 ) { vec2 s = q * 38.0; float d = ns( s ) * 0.6 + ns( s * 2.3 ) * 0.4; a *= 0.62 + 0.75 * edge( 0.42, 0.58, d ); shine = 0.10; lod = 4.0; }
      else if ( pat == 4 ) { vec2 s = q * 105.0; a *= 0.58 + 0.62 * ( step( 0.5, fract( ( floor( s.x ) + floor( s.y ) ) * 0.5 ) ) * abs( sin( s.x * 3.1416 ) ) + ( 1.0 - step( 0.5, fract( ( floor( s.x ) + floor( s.y ) ) * 0.5 ) ) ) * abs( sin( s.y * 3.1416 ) ) ) * ( 1.0 - edge( 0.002, 0.006, far ) ) + 0.24 * edge( 0.002, 0.006, far ); shine = 0.09; lod = 4.0; }
      else if ( pat == 5 ) { vec2 s = q * vec2( 9.0, 24.0 ); s.y += 3.0 * ns( s * 0.4 ) + s.x * 0.8; a = mix( a, vec3( 0.18, 0.09, 0.15 ), 0.75 * edge( 0.60, 0.70, ns( s ) ) ); }
      a *= mix( 1.0, 0.80 + 0.26 * weave + 0.16 * ( slub - 0.3 ), near ) * ( 0.95 + 0.10 * ns( q * 26.0 ) );
      // cloth is a little paler where it turns away
      a += a * 0.35 * pow( 1.0 - max( dot( N, V ), 0.0 ), 3.0 ); if ( pat < 3 ) shine = 0.0;
      if ( pat < 3 ) { gl_FragColor = vec4( a * e, 1.0 ); return; }
    } else if ( kind == ${LEATHER} ) {
      float g = ns( q * 330.0 ) * 0.6 + ns( q * 150.0 ) * 0.4, d = 1.0 - edge( 0.0006, 0.003, far ); a *= 0.90 + 0.12 * ns( q * 7.0 ) + 0.12 * ( g - 0.5 ) * d;
      if ( k.y > 0.5 ) { vec2 b = abs( fract( vec2( o.x / 0.24, o.y / 0.165 ) + 0.5 ) - 0.5 ); a *= 0.62 + 0.38 * edge( 0.0, 0.12, min( b.x * 1.4, b.y ) ); }
      shine = 0.045; lod = 3.6; full = 0.35;
    } else if ( kind == ${STONE} ) { float s = ns( q * 210.0 ), d = 1.0 - edge( 0.0008, 0.004, far ); a *= 0.95 + 0.08 * ns( q * 30.0 ); a = mix( a, a * 0.62, edge( 0.74, 0.80, s ) * 0.7 * d ); a = mix( a, vec3( 0.9, 0.86, 0.76 ), edge( 0.80, 0.86, ns( q * 160.0 + 40.0 ) ) * 0.6 * d ); shine = 0.045; lod = 2.6; full = 0.55;
    } else if ( kind == ${GLASS} ) {
      float s = k.y; vec3 r = reflect( -V, N ), g = room( w, r, s > 0.95 ? 0.0 : abs( s - 0.7 ) < 0.01 ? 2.8 : 0.6 + bend * 4.0 ); float fr = pow( 1.0 - max( dot( N, V ), 0.0 ), 5.0 ) * ( 1.0 - 0.8 * bend );
      gl_FragColor = vec4( a * e * 0.55 * ( 1.0 - s * 0.7 ) + g * mix( mix( vec3( 0.05 ), a * 1.5, s ) , vec3( 0.85 ), fr * 0.8 ), 1.0 ); return;
    } else if ( kind == ${BRONZE} ) {
      // ribs along the glass, clear and frosted by turns
      float p = o.y / 0.016, d = 1.0 - edge( 0.0025, 0.0065, far ), s = fract( p ), rib = edge( 0.0, 0.1, s ) * edge( 0.55, 0.45, s );
      vec3 r = reflect( -V, normalize( N + vec3( 0.0, ( rib - 0.5 ) * 0.10 * d, 0.0 ) ) ); float fr = pow( 1.0 - max( dot( N, V ), 0.0 ), 4.0 );
      vec3 clear_ = room( w, r, 0.8 ), frost = room( w, r, 4.0 ) * 1.1 + 0.02;
      gl_FragColor = vec4( mix( clear_ * mix( a * 2.0, vec3( 0.7 ), fr ), frost * a * 2.4 + a * e * 0.6, mix( 0.5, rib, d ) ), 1.0 ); return;
    } else if ( kind == ${RUG} ) {
      // wool, with thin pale lines on it like the veins of large flowers
      float l = 0.0; for ( int i = 0; i < 5; i ++ ) { float f = float( i ); vec2 p = o.xz - vec2( 6.2 + f * 0.52, -0.72 + 1.12 * fract( f * 0.618 + 0.13 ) ); float r = length( p ), g = atan( p.y, p.x ), R = 0.40 + 0.08 * sin( f * 3.0 ); l = max( l, edge( 0.006 + far, 0.002, abs( sin( g * 4.0 + f + 1.6 * r ) ) * r * 0.25 ) * edge( R, R - 0.06, r ) * step( 0.03, r ) ); l = max( l, edge( 0.008 + far, 0.003, abs( r - R * ( 0.72 + 0.28 * abs( sin( g * 4.0 + f + 1.6 * R + 1.57 ) ) ) ) ) ); }
      a = mix( a, vec3( 0.52, 0.52, 0.54 ), l * 0.75 ); a *= 0.66 + 0.50 * ns( q * 240.0 ) * ( 1.0 - edge( 0.002, 0.006, far ) ) + 0.25 * edge( 0.002, 0.006, far ) + 0.14 * ns( q * 9.0 ); gl_FragColor = vec4( a * e, 1.0 ); return;
    } else if ( kind == ${TILE} ) {
      vec2 s = q / k.y, i = floor( s ), g = min( fract( s ), 1.0 - fract( s ) ) * k.y, px = fwidth( q ); a *= 0.86 + 0.28 * h1( i ); float joint = max( 1.0 - edge( 0.0012, 0.0012 + px.x, g.x ), 1.0 - edge( 0.0012, 0.0012 + px.y, g.y ) ) * ( 1.0 - edge( 0.006, 0.02, far ) ); a *= 1.0 - 0.45 * joint; N = normalize( N + ( vec3( h1( i + 2.0 ), h1( i + 5.0 ), h1( i + 7.0 ) ) - 0.5 ) * 0.03 ); shine = 0.05 * ( 1.0 - joint ); lod = 1.4; full = 0.7;
    } else if ( kind == ${LEAF} ) { a *= ( 0.62 + 0.45 * k.y ) * ( 0.86 + 0.28 * ns( o.xz * 60.0 + o.y * 40.0 ) ); if ( !gl_FrontFacing ) a *= 0.8; shine = 0.04; lod = 3.0; own = c * vec3( 0.8, 1.0, 0.45 ) * e * 0.12;
    } else if ( kind == ${PANEL} ) { float s = fract( o.x / 0.30 ), px = fwidth( o.x / 0.30 ); a *= 1.0 - 0.34 * ( 1.0 - edge( 0.010, 0.010 + px, min( s, 1.0 - s ) ) ); shine = 0.03; lod = 3.4;
    } else if ( kind == ${GRILLE} ) { a *= 0.35 + 0.65 * step( 0.45, fract( ( m.x > m.z ? o.z : o.x ) / 0.022 ) );
    } else if ( kind == ${PRINT} ) { float s = k.y > 0.5 ? max( step( abs( fract( o.z * 16.0 ) - 0.5 ), 0.06 ), step( abs( fract( o.y * 21.0 ) - 0.5 ), 0.07 ) ) * step( abs( o.y - 1.42 ), 0.055 ) * step( abs( o.z - 0.95 ), 0.09 ) : 0.0; a = mix( a, vec3( 0.10, 0.12, 0.16 ), s * 0.8 );
    } else { // paint, put on with a roller
      a *= 0.985 + 0.03 * ns( q * 170.0 ) * ( 1.0 - edge( 0.001, 0.005, far ) ); shine = 0.012; lod = 4.6; full = 0.10;
    }
    full = mix( full, shine, bend * 0.85 ); lod = mix( lod, 5.0, bend );
    float fr = shine > 0.0 ? shine + ( full - shine ) * pow( 1.0 - max( dot( N, V ), 0.0 ), 5.0 ) : 0.0;
    vec3 g = fr > 0.004 ? room( w, reflect( -V, N ), lod ) * fr * mix( 0.35, 1.0, clamp( dot( e, vec3( 0.6 ) ) * 8.0, 0.0, 1.0 ) ) : vec3( 0.0 );
    gl_FragColor = vec4( a * e * ( 1.0 - fr ) + g + own, 1.0 );
  }`

const FLOOR_F = `${HEAD}
  void main() {
    vec3 V = normalize( cameraPosition - w ); vec2 p = w.xz - vec2( 0.13, 0.02 ), g = p / ( k.y > 0.5 ? 0.3 : 0.6 ), id = floor( g ), f = min( fract( g ), 1.0 - fract( g ) ) * ( k.y > 0.5 ? 0.3 : 0.6 ), px = fwidth( p );
    // polished tiles: pale, faintly veined, no two quite level
    float s = 1.0 - edge( 0.004, 0.02, max( px.x, px.y ) ), cloud = ns( p * 2.3 + h1( id ) * 30.0 ) * 0.6 + ns( p * 9.0 + id * 3.0 ) * 0.4, joint = max( 1.0 - edge( 0.0011, 0.0011 + px.x, f.x ), 1.0 - edge( 0.0011, 0.0011 + px.y, f.y ) ) * s;
    vec3 a = c * ( 0.93 + 0.05 * h1( id + 2.0 ) + 0.06 * cloud ); a *= 1.0 - 0.38 * joint; vec3 e = falls();
    vec3 N = normalize( vec3( ( h1( id ) - 0.5 ) * 0.010, 1.0, ( h1( id + 9.0 ) - 0.5 ) * 0.010 ) ); float fr = 0.085 + 0.66 * pow( 1.0 - clamp( dot( N, V ), 0.0, 1.0 ), 4.2 ); fr *= 1.0 - 0.7 * joint;
    vec3 r;
    if ( inside > 0.5 ) r = room( w, reflect( -V, N ), 1.2 );
    else { vec2 v = gl_FragCoord.xy / uMirrorSize; v.x = 1.0 - v.x; v += N.xz * 0.9; float d = distance( w, cameraPosition ), sm = 0.0035; r = vec3( 0.0 ); for ( int i = -2; i <= 2; i ++ ) r += min( textureLod( uMirror, v + vec2( 0.0, float( i ) * sm ), 1.1 ).rgb, vec3( 4.0 ) ) * ( i == 0 ? 0.3 : abs( i ) == 1 ? 0.22 : 0.13 ); }
    gl_FragColor = vec4( a * e * ( 1.0 - fr ) + r * fr, 1.0 );
  }`

/** The panes: the evening outside, painted from this site's own city, and the room faintly in the glass. */
const PANE_F = `${HEAD}
  uniform sampler2D uView;
  vec3 out_( vec3 d ) {
    bool sea = k.y < 0.5; float az = sea ? atan( d.x, d.z ) : atan( d.x, d.z ) - 1.5708; if ( az < -3.1416 ) az += 6.2832;
    float el = atan( d.y, length( d.xz ) ); vec2 u = vec2( 0.5 - az / 2.7925, ( 0.5934 - el ) / 1.4486 ); u = clamp( u, 0.002, 0.998 );
    vec3 s = texture2D( uView, vec2( u.x, 1.0 - ( u.y + ( sea ? 0.0 : 1.0 ) ) * 0.5 ) ).rgb; s *= s; float b = max( s.r, max( s.g, s.b ) );
    // lit windows and lamps are far brighter than the picture could hold, and a few of them flicker
    vec2 id = floor( u * vec2( 900.0, 420.0 ) ); s *= 0.50 * ( 1.0 + 2.2 * edge( 0.55, 1.0, b ) * ( 0.82 + 0.18 * sin( t * ( 1.0 + 3.0 * h1( id ) ) + 6.3 * h1( id + 3.0 ) ) ) );
    if ( sea ) { // a ferry on its way over, two decks of light and their reflection
      float go = fract( t / 150.0 + 0.28 ) * 1.5 - 0.62, x = ( az - go ) / 0.030, y = ( el + 0.098 ) / 0.030;
      float hull = step( abs( x ), 1.0 - 0.16 * max( 0.0, 0.25 - y ) ) * step( 0.0, y ) * step( y, 0.42 ), top = step( abs( x ), 0.66 ) * step( 0.42, y ) * step( y, 0.56 ), row = edge( 0.05, 0.03, abs( y - 0.15 ) ) + edge( 0.05, 0.03, abs( y - 0.31 ) );
      s = mix( s, vec3( 0.012, 0.022, 0.020 ), max( hull, top ) ); s += vec3( 1.0, 0.82, 0.5 ) * hull * row * step( abs( x ), 0.86 ) * ( 0.45 + 0.35 * step( 0.4, fract( x * 9.0 ) ) );
      s += vec3( 1.0, 0.75, 0.42 ) * 0.11 * edge( 1.0, 0.7, abs( x + 0.1 * sin( y * 19.0 + t * 1.5 ) ) ) * edge( -1.3, 0.0, y ) * step( y, 0.0 ) * ( 0.5 + 0.5 * sin( y * 34.0 + t * 2.0 ) );
    }
    return s;
  }
  void main() {
    vec3 d = normalize( w - cameraPosition ), N = k.y < 0.5 ? vec3( 0.0, 0.0, -1.0 ) : vec3( -1.0, 0.0, 0.0 ); vec3 r = reflect( d, N );
    float fr = 0.07 + 0.75 * pow( 1.0 - abs( dot( d, N ) ), 4.0 );
    gl_FragColor = vec4( out_( d ) * ( 1.0 - fr ) * 0.95 + room( w, r, 0.3 ) * fr * 0.8, 1.0 );
  }`

/** what a wall mirror needs of HEAD: the rooms, not the light on file */
const FACE_H = HEAD.replace(/varying vec3 w, o[^\n]+/, 'varying vec3 w;').replace(/ {2}\/\/ the light that falls here[\s\S]*?\n {2}}\n/, '')
const FACE_V = 'varying vec2 u; varying vec3 w; void main() { u = uv; w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }'

interface Look { glass: Glass; mesh: THREE.Mesh; rt: THREE.WebGLRenderTarget; use: { map: { value: THREE.Texture }; part: { value: THREE.Vector2 }; live: { value: number } }; x: THREE.Vector3; n: THREE.Vector3; at: THREE.Vector3; r: number }
/** What this place needs to know about him. */
interface Him { root: THREE.Object3D; pos: THREE.Vector3; lens?: THREE.Vector3 }

/** The way out of a room, with the frame round it and its reflection in the floor. The corridor has none: from there every room is seen. */
const way = (a: number, b: number, c: number, d: number) => new THREE.Box3(new THREE.Vector3(a, -2.62, c), new THREE.Vector3(b, 2.62, d))
const OUT: Record<string, THREE.Box3> = { living: way(1.0, 2.35, 1.62, 1.86), bath: way(0.95, 1.25, 2.05, 3.2), small: way(2.12, 2.42, 1.82, 3.62), main: way(1.0, 2.35, 3.5, 3.84) }

export class Flat {
  root = new THREE.Group()
  ground: Ground = { edges: EDGES, blocks: BLOCKS, camera: [-0.65, 9.45, -1.52, 6.42], back: 2.05, roof: 2.3, side: 0.34, height: () => 0, lens: follow }
  start = START
  seats = FLAT_SEATS
  deeds = DEEDS
  /** told when he has gone out through the front door */
  onOut: (() => void) | null = null
  /** which of SWITCH, whether the curtains are open, and what the television shows (-1: nothing) */
  set = 0
  open = true
  channel = -1
  private e: Engine
  private use = {
    t: { value: 0 }, on: { value: new THREE.Vector4(FULL[0], FULL[1], FULL[2], 0) }, inside: { value: 0 }, uLight: { value: null as THREE.Texture | null }, uDots: { value: null as THREE.Texture | null }, uDotSize: { value: new THREE.Vector2(1, 1) },
    uMirror: { value: null as THREE.Texture | null }, uMirrorSize: { value: new THREE.Vector2(1, 1) }, uView: { value: null as THREE.Texture | null },
    uLiving: { value: null as THREE.Texture | null }, uMain: { value: null as THREE.Texture | null }, uSmall: { value: null as THREE.Texture | null }, uBath: { value: null as THREE.Texture | null },
  }
  private cubes = {} as Record<keyof typeof SPOTS, THREE.WebGLCubeRenderTarget>
  private none = new THREE.WebGLCubeRenderTarget(4)
  /** the rooms still to be looked at again, after the light has changed */
  private stale: (keyof typeof SPOTS)[] = []
  private looks: Look[] = []
  private eye = new THREE.PerspectiveCamera()
  private folds = { shut: { value: 0 } }
  private door!: THREE.Mesh
  private fridge!: THREE.Mesh
  /** nothing on it yet */
  private dark = new THREE.DataTexture(new Uint8Array([4, 5, 7, 255]), 1, 1)
  private set_ = { map: { value: this.dark as THREE.Texture }, was: { value: this.dark as THREE.Texture }, k: { value: 0 }, show: { value: 0 } }
  private films: Promise<THREE.Texture>[] = []
  private ajar = 0
  private cold = 0
  private leaving = -1
  private seen = 0
  private glows: THREE.PointLight[] = []
  private sky = new THREE.HemisphereLight('#ffe9cc', '#8a7358', 1.0)
  private lit_ = -1

  constructor(e: Engine) {
    this.dark.needsUpdate = true
    this.e = e
    this.use.uMirror = e.mirrorTex; this.use.uMirrorSize = e.mirrorSize
    const a = new THREE.PointLight('#ffd9a4', 5, 8, 1.4), b = new THREE.PointLight('#ffcf98', 4, 8, 1.4)
    a.position.set(3.4, 2.4, 0.2); b.position.set(7.4, 2.2, 0.3); this.glows = [a, b]
    this.root.add(this.sky, a, b)
    this.blind()
  }
  private blind() { this.use.uLiving.value = this.use.uMain.value = this.use.uSmall.value = this.use.uBath.value = this.none.texture }

  async build() {
    const load = (s: string, filter: THREE.MinificationTextureFilter, mip = false) => new THREE.TextureLoader().loadAsync(s).then((x) => { x.minFilter = filter; x.magFilter = filter === THREE.NearestFilter ? THREE.NearestFilter : THREE.LinearFilter; x.generateMipmaps = mip; return x })
    const [sheet, dots, view] = await Promise.all([load('/station/flat_light.webp', THREE.NearestFilter), load('/station/flat_dots.webp', THREE.NearestFilter), load('/station/flat_view.webp', THREE.LinearMipmapLinearFilter, true)])
    view.anisotropy = 4; this.use.uView.value = view
    const rest = () => new Promise<void>((ok) => { setTimeout(ok, 0) })
    await rest()
    const all = furnish(), parts = [all.still, all.floor, all.door, all.fridge]; await rest()
    const size = lay(parts), found = lit(parts, size.h).all
    this.use.uLight.value = this.pack(sheet, SHEET, LIGHT.high, true); const dw = 256, dh = Math.ceil(LIGHT.dots / dw); this.use.uDots.value = this.pack(dots, dw, dh, false); this.use.uDotSize.value.set(dw, dh)
    await rest()
    const mesh = (s: Shape, at: Float32Array | null, frag: string, o: THREE.ShaderMaterialParameters = {}) => {
      const g = new THREE.BufferGeometry(), put = (name: string, a: number[] | Float32Array, n: number) => g.setAttribute(name, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n))
      put('position', s.p, 3); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(s.n.map((v) => Math.round(v * 127))), 3, true)); put('color', s.c, 3); put('look', s.k, 4); put('lit', at ?? new Float32Array(s.v * 2).fill(-1), 2)
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(s.i), 1)); g.computeBoundingSphere()
      return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.use, vertexShader: VERT, fragmentShader: frag, side: THREE.DoubleSide, ...o }))
    }
    const still = mesh(found[0].shape, found[0].at, SOLID), floor = mesh(found[1].shape, found[1].at, FLOOR_F, { side: THREE.FrontSide }); this.root.add(still, floor); this.e.floor.push(floor); await rest()
    this.sort(still.geometry, found[0].shape); await rest()
    // what turns on a hinge: its points are moved so that the hinge is the middle
    const hung = (i: number, x: number, z: number) => { const m = mesh(found[i].shape, found[i].at, ''); (m.material as THREE.Material).dispose(); m.material = still.material; const h = new THREE.Group(); h.position.set(x, 0, z); m.position.set(-x, 0, -z); h.add(m); this.root.add(h); return h as unknown as THREE.Mesh }
    this.door = hung(2, -0.035, 0.514); this.fridge = hung(3, 0.6, -0.018)
    this.panes(all, mesh); this.drapes(); this.television(); this.root.add(prints(this.use.on)); this.mirrors(all.mirrors)
    // wine glasses and a vase
    const clear = mesh(all.clear, null, `${HEAD} void main() { vec3 V = normalize( cameraPosition - w ), N = normalize( n ); if ( dot( N, V ) < 0.0 ) N = -N; float fr = 0.05 + 0.85 * pow( 1.0 - dot( N, V ), 3.0 ); vec3 r = room( w, reflect( -V, N ), 0.5 ); gl_FragColor = vec4( r * 1.3 + 0.01, fr * 0.85 ); }`, { transparent: true, depthWrite: false })
    clear.renderOrder = 4; this.root.add(clear)
    for (const [r] of Object.entries(SPOTS) as [keyof typeof SPOTS, unknown][]) this.cubes[r] = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    this.stale = Object.keys(SPOTS) as (keyof typeof SPOTS)[]
    this.level(true)
  }
  /** The four grey pictures, side by side in the file, put into the four colours of one. */
  private pack(from: THREE.Texture, w: number, h: number, soft: boolean) {
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: soft ? THREE.LinearFilter : THREE.NearestFilter, magFilter: soft ? THREE.LinearFilter : THREE.NearestFilter }), r = this.e.renderer
    const m = new THREE.ShaderMaterial({ uniforms: { a: { value: from }, s: { value: new THREE.Vector2(w, h) } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'void main() { gl_Position = vec4( position.xy * 2.0, 0.0, 1.0 ); }',
      fragmentShader: 'precision highp float; uniform sampler2D a; uniform vec2 s; float g( vec2 o ) { ivec2 z = textureSize( a, 0 ), p = ivec2( gl_FragCoord.xy + o * s ); return texelFetch( a, ivec2( p.x, z.y - 1 - p.y ), 0 ).r; } void main() { gl_FragColor = vec4( g( vec2( 0.0 ) ), g( vec2( 1.0, 0.0 ) ), g( vec2( 0.0, 1.0 ) ), g( vec2( 1.0 ) ) ); }' })
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.frustumCulled = false
    const s = new THREE.Scene(), was = r.getRenderTarget(); s.add(q); r.setRenderTarget(rt); r.render(s, this.eye); r.setRenderTarget(was)
    m.dispose(); q.geometry.dispose(); from.dispose()
    return rt.texture
  }

  /** The same triangles in several orders, one after the other: all of them, and the ones of each room by itself, always
   * with the large ones first, which hide the others. A picture takes the piece it needs. */
  private sort(g: THREE.BufferGeometry, s: Shape) {
    const big: Record<string, number[]> = { living: [], corridor: [], bath: [], small: [], main: [] }, rest: Record<string, number[]> = { living: [], corridor: [], bath: [], small: [], main: [] }, { i, p } = s
    for (let k = 0; k < i.length; k += 3) {
      const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3], x = (p[a] + p[b] + p[c]) / 3, z = (p[a + 2] + p[b + 2] + p[c + 2]) / 3
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2, room = z < 1.75 || x > 5.6 ? 'living' : z > 3.65 ? 'main' : x > 2.25 ? 'small' : x < 1.1 ? 'bath' : 'corridor'
      ;(area > 0.12 ? big : rest)[room].push(i[k], i[k + 1], i[k + 2])
    }
    const ids = Object.keys(big), out: number[] = [], add = (l: number[]) => { for (const v of l) out.push(v) }
    for (const id of ids) add(big[id]); for (const id of ids) add(rest[id]); this.parts.all = [0, out.length]
    for (const id of ids) { const from = out.length; add(big[id]); add(rest[id]); this.parts[id] = [from, out.length - from] }
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1)); this.sorted = g; g.setDrawRange(0, this.parts.all[1])
  }
  private sorted: THREE.BufferGeometry | null = null
  private parts: Record<string, [number, number]> = {}
  /** Only the room a picture is taken in, unless the way out of it is in the picture. */
  private only(cam: THREE.Camera, room: string) {
    const way = OUT[room]; this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    this.sorted?.setDrawRange(...this.parts[way && !this.frustum.intersectsBox(way) ? room : 'all'])
  }

  // -------------------------------------------------------------- windows, curtains, mirrors, television
  private panes(all: Furnished, mesh: (s: Shape, at: null, frag: string, o?: THREE.ShaderMaterialParameters) => THREE.Mesh) {
    const S = new Shape(); S.plain = true
    for (const p of all.panes) { const d = p.at - 0.028; if (p.x === 'z') S.quad([p.b, p.y0, d], [p.a, p.y0, d], [p.a, p.y1, d], [p.b, p.y1, d], [0, 0, -1], [1, 1, 1], GLASS, 0); else S.quad([d, p.y0, p.a], [d, p.y0, p.b], [d, p.y1, p.b], [d, p.y1, p.a], [-1, 0, 0], [1, 1, 1], GLASS, 1) }
    this.root.add(mesh(S, null, PANE_F))
  }
  /** Curtains: two halves to a window, bunched at the sides or drawn across. */
  private drapes() {
    const NU = 72, NV = 7, at: number[] = [], how: number[] = [], idx: number[] = [], h = BAYS.harbour, c = BAYS.city, m = BAYS.main
    const half = (x: number, z: number, dx: number, dz: number, w: number, y0: number, y1: number) => {
      const o = how.length / 4
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { at.push(x, y0 + ((y1 - y0) * j) / NV, z); how.push(i / NU, w, dx, dz) }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const q = o + j * (NU + 1) + i; idx.push(q, q + 1, q + NU + 2, q, q + NU + 2, q + NU + 1) }
    }
    for (const [x, z, dx, dz, w, y0, y1] of [
      [h[0] + 0.02, 1.965, 1, 0, (h[1] - h[0]) / 2, 0.665, 2.13], [h[1] - 0.02, 1.965, -1, 0, (h[1] - h[0]) / 2, 0.665, 2.13],
      [9.52, c[2] - 0.1, 0, 1, (c[3] - c[2]) / 2 + 0.1, 0.03, 2.235], [9.52, c[3] + 0.1, 0, -1, (c[3] - c[2]) / 2 + 0.1, 0.03, 2.235],
      [5.21, m[2] + 0.02, 0, 1, (m[3] - m[2]) / 2, 0.80, 2.13], [5.21, m[3] - 0.02, 0, -1, (m[3] - m[2]) / 2, 0.80, 2.13],
    ]) half(x, z, dx, dz, w, y0, y1)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('how', new THREE.Float32BufferAttribute(how, 4)); g.setIndex(idx)
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.use, ...this.folds }, vertexShader: `
      attribute vec4 how; uniform float shut, t; varying vec3 w; varying float s, turn, deep, run_;
      void main() {
        vec2 d = how.zw, side = vec2( -d.y, d.x ); float wide = mix( 0.24 + 0.03 * sin( position.x * 9.0 + position.z * 5.0 ), how.y + 0.03, shut ), n = 7.0, a = how.x * n * 6.2832 + sin( how.x * 17.0 ) * 0.7, low = 1.0 - smoothstep( 0.0, 2.2, position.y );
        float amp = mix( 0.042, 0.026, shut ) * ( 0.8 + 0.35 * low ); deep = sin( a ); turn = cos( a ); s = how.x; run_ = how.x * how.y * 1.4;
        vec3 p = position; p.xz += d * ( how.x * wide + 0.010 * sin( position.y * 2.0 + a * 0.5 ) * shut ) + side * deep * amp; p.xz += side * 0.004 * sin( t * 0.7 + position.x + how.x * 5.0 ) * low;
        w = p; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
      }`, fragmentShader: `
      precision highp float; varying vec3 w; varying float s, turn, deep, run_; uniform vec4 on; uniform float shut;
      float h1( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); } float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
      void main() {
        // darkest down in the folds, a sheen where the cloth turns to the room
        float room_ = w.z > 3.0 ? 1.0 : 0.0, f = 0.5 + 0.5 * deep, fold = 0.42 + 0.58 * f + 0.10 * turn;
        vec3 dye = mix( vec3( 0.42, 0.33, 0.28 ), vec3( 0.24, 0.14, 0.19 ), room_ ); dye *= 0.86 + 0.2 * ns( vec2( run_ * 700.0, w.y * 60.0 ) ) + 0.12 * ns( vec2( run_ * 60.0, w.y * 700.0 ) );
        float up = smoothstep( 0.2, 2.2, w.y ); vec3 l = vec3( 1.0, 0.88, 0.74 ) * on.x * ( 0.10 + 0.10 * up ) + vec3( 1.0, 0.80, 0.58 ) * on.y * ( 0.09 + 0.04 * up ) + vec3( 0.50, 0.55, 0.92 ) * on.z * 0.12 + vec3( 0.55, 0.72, 1.0 ) * on.w * 0.01;
        gl_FragColor = vec4( dye * l * fold, 1.0 );
      }` })
    const o = new THREE.Mesh(g, mat); o.frustumCulled = false; this.root.add(o)
  }
  private mirrors(all: Glass[]) {
    for (const glass of all) {
      const { w, h, n } = glass, tall = Math.min(720, Math.round(h * 2 * 400)), rt = new THREE.WebGLRenderTarget(Math.round((tall * w) / h), tall, { type: THREE.HalfFloatType, samples: 4 })
      const N = new THREE.Vector3(...n), x = new THREE.Vector3(0, 1, 0).cross(N.clone().negate()), at = new THREE.Vector3(...glass.at)
      const use = { map: { value: rt.texture }, part: { value: new THREE.Vector2(1, 1) }, tint: { value: new THREE.Vector3(...glass.tint) }, live: { value: 0 }, face: { value: N } }
      const g = new THREE.PlaneGeometry(w * 2, h * 2), mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...this.use, ...use }, vertexShader: FACE_V, fragmentShader: `${FACE_H} varying vec2 u; uniform sampler2D map; uniform vec2 part; uniform vec3 tint, face; uniform float live; void main() { vec2 p = vec2( 1.0 - u.x, u.y ), e = min( u, 1.0 - u ) * vec2( ${f(w * 2)}, ${f(h * 2)} ); float cut = 1.0 - smoothstep( 0.016, 0.019, min( e.x, e.y ) ); p = mix( p, 0.5 + ( p - 0.5 ) * 0.965, cut ); vec3 c = live > 0.5 ? texture2D( map, clamp( p, 0.002, 0.998 ) * part ).rgb : room( w, reflect( normalize( w - cameraPosition ), face ), 0.0 ); gl_FragColor = vec4( c * tint * ( 1.0 + 0.10 * cut ) + 0.004, 1.0 ); }` }))
      mesh.position.copy(at); mesh.lookAt(at.clone().add(N)); this.root.add(mesh)
      this.looks.push({ glass, mesh, rt, use, x, n: N, at, r: Math.hypot(w, h) })
    }
  }
  private frustum = new THREE.Frustum()
  private ball = new THREE.Sphere()
  private pm = new THREE.Matrix4()
  /** Just before a picture is taken: what is to be seen in the mirror it looks into, taken from behind the glass. */
  private look = (cam: THREE.Camera) => {
    const { e } = this
    if ((e.room_ as string) !== 'rooms') { if (e.eyes === this.look) e.eyes = null; return }
    // the picture in the floor sees what ours does, the other way up. No mirror is live in it: they show the room as it was
    const here = roomAt(cam.position.x, cam.position.z); this.only(e.camera, here)
    for (const m of this.looks) m.use.live.value = 0
    if (cam !== e.camera) return
    this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    let best: Look | null = null, most = 0.012, away = 0
    for (const m of this.looks) {
      const d = (cam.position.x - m.at.x) * m.n.x + (cam.position.z - m.at.z) * m.n.z, far = cam.position.distanceTo(m.at); if (d < 0.03) continue
      if (!this.frustum.intersectsSphere(this.ball.set(m.at, m.r))) continue
      // the room it hangs in, or one that looks into it
      const mine = here, home = m.glass.id === 'dining' ? 'living' : m.glass.id === 'robe' ? 'main' : 'bath'; if (mine !== home && !(home !== 'living' && mine === 'corridor')) continue
      const big = (m.glass.w * m.glass.h * (d / far)) / (far * far); if (big > most) { most = big; best = m; away = d }
    }
    if (!best) return
    const m = best, c = this.eye, { w, h } = m.glass, r = e.renderer
    c.position.copy(cam.position).addScaledVector(m.n, -2 * away); c.up.set(0, 1, 0); c.lookAt(c.position.x + m.n.x, c.position.y, c.position.z + m.n.z); c.updateMatrixWorld()
    const x = (m.at.x - c.position.x) * m.x.x + (m.at.z - c.position.z) * m.x.z, y = m.at.y - c.position.y
    c.projectionMatrix.makePerspective(x - w, x + w, y + h, y - h, away, 40); c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    // no finer than it will be seen
    const tall = (h * 2 * e.mirrorSize.value.y) / (2 * Math.tan((e.camera.fov * Math.PI) / 360) * Math.max(0.4, cam.position.distanceTo(m.at) - 0.3)), k = Math.min(1, Math.max(0.3, Math.ceil((tall * 1.15 * 8) / m.rt.height) / 8))
    m.rt.viewport.set(0, 0, Math.round(m.rt.width * k), Math.round(m.rt.height * k)); m.use.part.value.set(Math.round(m.rt.width * k) / m.rt.width, Math.round(m.rt.height * k) / m.rt.height)
    m.mesh.visible = false; this.use.inside.value = 1; c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.only(c, m.glass.id === 'dining' ? 'living' : m.glass.id === 'robe' ? 'main' : 'bath')
    const was = r.getRenderTarget(); r.setRenderTarget(m.rt); r.render(e.scene, c); r.setRenderTarget(was)
    m.mesh.visible = true; m.use.live.value = 1; this.use.inside.value = 0; this.only(cam, here)
  }
  private television() {
    const g = new THREE.PlaneGeometry(0.728, 0.4095), m = new THREE.ShaderMaterial({ uniforms: { ...this.use, ...this.set_ }, vertexShader: 'varying vec2 u; ' + VERT.replace('attribute vec4 look; attribute vec3 color; attribute vec2 lit;', 'const vec4 look = vec4( 0.0 ); const vec3 color = vec3( 0.0 ); const vec2 lit = vec2( -1.0, 0.0 );').replace('o = position;', 'u = uv; o = position;'),
      fragmentShader: `${HEAD} varying vec2 u; uniform sampler2D map, was; uniform float k_, show; void main() { vec3 V = normalize( cameraPosition - w ), N = vec3( 0.0, 0.0, -1.0 ); float fr = 0.05 + 0.6 * pow( 1.0 - max( dot( N, V ), 0.0 ), 5.0 ); vec3 p = mix( texture2D( was, u ).rgb, texture2D( map, u ).rgb, k_ ); gl_FragColor = vec4( p * show * 0.62 + vec3( 0.002 ) + room( w, reflect( -V, N ), 1.0 ) * fr * ( 1.0 - 0.6 * show ), 1.0 ); }` })
    m.uniforms.k_ = this.set_.k
    const o = new THREE.Mesh(g, m); o.position.set(7.75, 0.903, 1.4315); o.rotation.y = Math.PI; this.root.add(o)
  }
  private film(i: number) { return this.films[i] ??= new THREE.TextureLoader().loadAsync(`/station/live/${CHANNELS[i]}.webp`).then((x) => { x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x }) }

  // -------------------------------------------------------------- things to do
  /** The switch: everything, only the lamps, nothing, and everything again. */
  lights() { this.set = (this.set + 1) % SWITCH.length; sound.switchClick() }
  /** Draw the curtains, or open them. */
  curtains() { this.open = !this.open; sound.hangers(0.7) }
  /** The television: on, the next picture, off after the last. Says which project it shows. */
  async tv() {
    const to = this.channel + 1 >= CHANNELS.length ? -1 : this.channel + 1; this.channel = to; sound.switchClick()
    if (to < 0) return null
    const pic = await this.film(to); if (this.channel !== to) return CHANNELS[this.channel] ?? null
    this.set_.was.value = this.set_.map.value; this.set_.map.value = pic; this.set_.k.value = 0
    return CHANNELS[to]
  }
  /** Open the fridge; it falls shut again after a while. Done when it is open far enough to take something out. */
  async chill() { this.cold = 3.4; sound.opened(); await new Promise((ok) => { setTimeout(ok, still() ? 60 : 700) }) }
  /** Out through the front door: it opens, and then `onOut` is told. */
  leave() { if (this.leaving < 0) { this.leaving = 0; sound.closing() } }
  /** Anything there is to do, by name; sitting down is left to him. */
  act(what: Deed): void | Promise<string | null> { if (what === 'lights') this.lights(); else if (what === 'curtains') this.curtains(); else if (what === 'tv') return this.tv(); else if (what === 'fridge') void this.chill(); else if (what === 'out') this.leave() }
  /** Close to the glass, looking out: for the camera. */
  get view() { return { p: [8.05, 1.5, 1.82] as [number, number, number], t: [7.35, 1.36, 4.9] as [number, number, number], fov: 58 } }

  /** Close enough to the television to read it. */
  get screen() { return { p: [7.74, 1.06, 0.56] as [number, number, number], t: [7.75, 0.92, 1.43] as [number, number, number], fov: 44 } }

  /** How light it is in here, 1 with everything on: for the shine on his jacket. */
  get light() { const v = this.use.on.value; return Math.min(1, 0.12 + (0.55 * v.x) / FULL[0] + (0.33 * v.y) / FULL[1]) }
  /** Everything as he found it. */
  reset() { this.set = 0; this.open = true; this.channel = -1; this.cold = 0; this.leaving = -1; this.ajar = 0; this.level(true) }
  /** Bring the light to what the switch says, all at once or little by little. */
  private level(now = false, dt = 0) {
    const v = this.use.on.value, [a, b] = SWITCH[this.set], q = (from: number, to: number, speed: number) => (now ? to : from + (to - from) * Math.min(1, dt * speed)), tv = this.channel < 0 ? 0 : 1
    v.x = q(v.x, a * FULL[0], 9); v.y = q(v.y, b * FULL[1], 9); this.folds.shut.value = now ? Number(!this.open) : THREE.MathUtils.clamp(this.folds.shut.value + (this.open ? -dt : dt) / 1.5, 0, 1); v.z = FULL[2] * (1 - 0.9 * this.folds.shut.value)
    this.set_.show.value = q(this.set_.show.value, tv, 10); v.w = this.set_.show.value * FULL[3]
    // the pictures of the rooms that shiny things show are taken again once it has settled
    const sum = a * 8 + b * 4 + Number(this.open) * 2 + tv, there = Math.abs(v.x - a * FULL[0]) + Math.abs(v.y - b * FULL[1]) < 0.05 && Math.abs(this.folds.shut.value - Number(!this.open)) < 0.01 && Math.abs(this.set_.show.value - tv) < 0.02
    if (sum !== this.lit_ && there) { this.lit_ = sum; this.stale = Object.keys(SPOTS) as (keyof typeof SPOTS)[] }
  }
  /** One room, all the way round, as shiny things in it will show it. */
  private around(r: keyof typeof SPOTS, him?: Him) {
    const { e } = this, cam = new THREE.CubeCamera(0.05, 40, this.cubes[r]), seen = him?.root.visible, held = e.mirrorTex.value
    this.sorted?.setDrawRange(...this.parts.all); cam.position.set(...SPOTS[r]); this.blind(); this.use.inside.value = 1; for (const m of this.looks) m.mesh.visible = false; if (him) him.root.visible = false
    const tm = e.renderer.toneMapping; e.renderer.toneMapping = THREE.NoToneMapping
    cam.update(e.renderer, e.scene)
    e.renderer.toneMapping = tm; e.mirrorTex.value = held; this.use.inside.value = 0; for (const m of this.looks) m.mesh.visible = true; if (him) him.root.visible = seen!
    const q = (n: keyof typeof SPOTS) => (this.stale.includes(n) && !this.done.has(n) ? this.none.texture : this.cubes[n].texture)
    this.done.add(r); this.use.uLiving.value = q('living'); this.use.uMain.value = q('main'); this.use.uSmall.value = q('small'); this.use.uBath.value = q('bath')
  }
  private done = new Set<keyof typeof SPOTS>()

  step(dt: number, calm = false, him?: Him) {
    // not stepped for a while: he was somewhere else, and finds it as it was
    const now = performance.now(); if (beenAway(this.seen, now)) this.reset(); this.seen = now
    calm ||= still()
    this.use.t.value += calm ? 0 : dt
    this.level(calm, dt)
    this.set_.k.value = Math.min(1, this.set_.k.value + dt / 0.35)
    if (this.cold > 0) { this.cold -= dt; if (this.cold <= 0) sound.switchClick() }
    const want = this.cold > 0 ? 1 : 0; this.ajar = calm ? want : this.ajar + (want - this.ajar) * Math.min(1, dt * 5); this.fridge.rotation.y = -1.75 * this.ajar
    if (this.leaving >= 0) { this.leaving += dt; if (this.leaving > 1.1 && this.onOut) { const go = this.onOut; this.leaving = -1; go() } }
    const out = this.leaving >= 0 ? Math.min(1, calm ? 1 : this.leaving / 0.9) : 0; this.door.rotation.y = 1.45 * out * out * (3 - 2 * out)
    if (this.e.eyes !== this.look) this.e.eyes = this.look
    if (this.stale.length) { this.around(this.stale[0], him); this.stale.shift() }
    if (him?.lens) { // the camera drifts from one good spot to the next: not through the corner between them
      const c = him.lens, p = him.pos, k = Math.max(sees(p.x, p.z, c.x, c.z, 0.13), Math.min(1, 0.36 / (Math.hypot(c.x - p.x, c.z - p.z) + 1e-6))); 
      if (k < 1) {
        const dx = (p.x - c.x) * (1 - k), dz = (p.z - c.z) * (1 - k), q = this.e.camera.position, his = q.distanceTo(c) < 0.6
        c.x += dx; c.z += dz; if (his) { q.x += dx; q.z += dz } // the engine has already read it for this picture
      }
    }
    if (him) { // his own light: from the lamps of the room he is in
      const r = roomAt(him.pos.x, him.pos.z), v = this.use.on.value, [a, b] = this.glows, k = Math.min(1, dt * 4), to = r === 'living' ? [him.pos.x < 3 ? 1.6 : 3.8, 2.3, 0.3, him.pos.x < 4 ? 5.3 : 8.2, 1.3, -1.3] : r === 'main' ? [2.4, 2.4, 5.0, 3.9, 1.5, 6.3] : r === 'small' ? [4.3, 2.4, 2.7, 4.6, 1.2, 3.3] : r === 'bath' ? [0.3, 2.2, 2.4, -0.3, 2.2, 2.6] : [1.68, 2.3, 2.6, 1.68, 2.3, 1.2]
      a.position.lerp(this.eye.up.set(to[0], to[1], to[2]), k); b.position.lerp(this.eye.up.set(to[3], to[4], to[5]), k); this.eye.up.set(0, 1, 0)
      a.intensity = 2.6 * v.x; b.intensity = 1.6 * v.y; this.sky.intensity = 0.08 + 0.26 * v.x + 0.14 * v.y
    }
  }
  /** Whether he has walked up to the front door, on his way out. */
  going(x: number, z: number, heading: number) { return x < EXIT.x && Math.abs(z - EXIT.z) < 0.4 && Math.sin(heading) < -0.7 }
}
