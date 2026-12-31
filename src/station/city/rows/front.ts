import * as THREE from 'three'
import { NOISE } from '../light'
import { KINDS, ROOM_GLSL, shelves } from '../shops'
import { SHUTTERS, touched } from '../touch'
import { corners, dots, lights, swap, WIDE } from '../big/wide'
import { highOf } from './high.ts'
import { KIND, TRADES, type Front } from './who.ts'

/** The ground floors away from the harbour front: one pane before each bay of the scanned wall, level and straight however crooked the scan is there.
 * What is behind the glass is found by following the line of sight, as on the harbour front, and costs no triangles. */

/** The light of the wide city with half as many steps towards the sun, each longer: these things fill the picture from close by. */
export const LITE = swap(WIDE, ['i < ( off_ ? 12 : 20 )', 'i < 10'], ['d *= off_ ? 1.46 : 1.26', 'd *= 1.58'])

const VERT = corners('attribute vec4 way, q, id; varying vec2 at; flat varying vec3 N; flat varying vec4 size, I;', 'at = q.xy; N = vec3( way.x, 0.0, way.y ); size = vec4( q.zw, way.zw ); I = id;')
const FRAG = `varying vec3 w; varying vec2 at; flat varying vec3 N; flat varying vec4 size, I; ${NOISE} ${LITE} ${ROOM_GLSL}
  const float STYLE[16] = float[16]( ${KINDS.map((k) => k.toFixed(1)).join(', ')} );
  float dice( float k ) { return bit( ivec2( int( I.x ) + int( k ) * 13, int( I.y ) + int( k ) * 7 ) ); }
  float line( float d, float half_, float px ) { return smoothstep( half_ + px, half_ - px, abs( d ) ) * min( 1.0, half_ * 2.0 / px ); }
  // small tiles, or bare plaster that has been painted over a few times
  vec3 skin( vec2 p, float px ) {
    float h = dice( 1.0 ), o = dice( 2.0 ); vec3 c = o < 0.2 ? vec3( 0.42, 0.47, 0.41 ) : o < 0.4 ? vec3( 0.50, 0.44, 0.37 ) : o < 0.55 ? vec3( 0.46, 0.33, 0.30 ) : o < 0.75 ? vec3( 0.42, 0.43, 0.44 ) : vec3( 0.30, 0.35, 0.38 );
    if ( h < 0.62 ) { vec2 t_ = h < 0.3 ? vec2( 0.05 ) : vec2( 0.21, 0.065 ), g = p / t_; g.x += h < 0.3 ? 0.0 : 0.5 * mod( floor( g.y ), 2.0 ); vec2 e = abs( fract( g ) - 0.5 ), f = px / t_; c *= 1.0 + 0.16 * ( h2( mod( floor( g ), 97.0 ) ) - 0.5 ) * smoothstep( 0.6, 0.2, f.y ); c *= 1.0 - 0.28 * max( smoothstep( 0.5 - 0.06 - f.x, 0.5, e.x ), smoothstep( 0.5 - 0.06 - f.y, 0.5, e.y ) ) * smoothstep( 0.45, 0.15, f.y ); }
    else c *= 0.90 + 0.18 * ns( p * 1.3 + o * 40.0 );
    return c * ( 0.70 + 0.30 * smoothstep( 0.0, 0.9, p.y ) ) * ( 0.86 + 0.24 * ns( p * vec2( 2.2, 0.5 ) + h * 30.0 ) );
  }
  // the stairs of an old house: up into the dark, a tube on the ceiling
  vec3 stairs( vec3 p, vec3 d, float wide ) {
    vec3 tint = vec3( 0.40, 0.46, 0.40 ), c = tint * 0.10; float best = 1e3; float side = ( d.x > 0.0 ? wide - p.x : -p.x ) / ( abs( d.x ) < 1e-4 ? 1e-4 : d.x );
    if ( side > 0.0 ) { best = side; vec3 h = p + d * side; float up = max( 0.0, ( h.z - 1.1 ) * 0.66 ); c = ( h.y - up < 1.15 ? vec3( 0.24, 0.40, 0.33 ) : vec3( 0.50, 0.50, 0.44 ) ) * ( 0.32 + 0.5 * exp( -0.5 * abs( h.z - 1.6 ) ) ); }
    if ( d.y < 0.0 ) { float s = -p.y / d.y; if ( s < best && p.z + d.z * s < 1.1 ) { best = s; vec3 h = p + d * s; vec2 g = fract( h.xz / 0.2 ); c = vec3( 0.32, 0.26, 0.22 ) * ( mod( floor( h.x / 0.2 ) + floor( h.z / 0.2 ), 2.0 ) < 0.5 ? 1.0 : 0.6 ) * 0.6; } }
    for ( int i = 0; i < 12; i++ ) { float z = 1.1 + float( i ) * 0.27, y = float( i ) * 0.178, s = ( z - p.z ) / max( d.z, 1e-3 ); vec3 h = p + d * s; if ( s > 0.0 && s < best && h.y > y - 0.01 && h.y < y + 0.178 ) { best = s; c = vec3( 0.42, 0.40, 0.36 ) * ( h.y > y + 0.14 ? 1.25 : 0.62 ) * exp( -float( i ) * 0.10 ); break; }
      if ( d.y < 0.0 ) { s = ( y + 0.178 - p.y ) / d.y; h = p + d * s; if ( s > 0.0 && s < best && h.z > z && h.z < z + 0.27 ) { best = s; c = vec3( 0.50, 0.48, 0.43 ) * ( 0.55 + 0.45 * smoothstep( z + 0.27, z, h.z ) ) * exp( -float( i ) * 0.10 ); } } }
    if ( d.y > 0.0 ) { float s = ( 2.75 - p.y ) / d.y; vec3 h = p + d * s; if ( s < best && h.z < 2.4 ) c = vec3( 0.34 ) + vec3( 1.9, 2.1, 1.9 ) * line( h.x - wide * 0.5, 0.05, 0.02 ) * step( 0.5, h.z ) * step( h.z, 1.7 ); }
    return c;
  }
  // the hall of a tall house: stone, lamps in rows, lifts at the back, somebody's desk
  vec3 hall( vec3 p, vec3 d, float wide, float high, float px ) {
    const float deep = 7.5; float tx = ( d.x > 0.0 ? wide - p.x : p.x ) / max( abs( d.x ), 1e-4 ), tz = deep / d.z, ty = ( d.y > 0.0 ? high - p.y : p.y ) / max( abs( d.y ), 1e-4 ), k = min( tx, tz ), o = dice( 3.0 ); vec3 stone_ = o < 0.35 ? vec3( 0.52, 0.44, 0.34 ) : o < 0.7 ? vec3( 0.46, 0.46, 0.47 ) : vec3( 0.26, 0.17, 0.11 ), warm = o < 0.7 ? vec3( 1.0, 0.90, 0.76 ) : vec3( 1.0, 0.80, 0.58 ), c;
    float mirror = 1.0; if ( ty < k ) { vec3 h = p + d * ty; if ( d.y > 0.0 ) { vec2 l = abs( fract( h.xz / vec2( 1.8, 1.5 ) ) - 0.5 ); return warm * ( 0.42 + 2.6 * smoothstep( 0.13, 0.08, l.x ) * smoothstep( 0.42, 0.36, l.y ) ); } vec2 g = abs( fract( h.xz / 1.2 ) - 0.5 ); c = stone_ * 0.42 * ( 1.0 - 0.2 * smoothstep( 0.485, 0.497, max( g.x, g.y ) ) ); mirror = 0.45; }
    else c = vec3( 0.0 );
    vec3 h = p + d * k; h.y = abs( h.y ); bool back = tz < tx; vec2 q = vec2( back ? h.x : h.z, h.y ); vec3 wall = stone_ * ( 0.80 + 0.35 * ns( q * vec2( 0.7, 3.0 ) + o * 20.0 ) ) * ( 0.60 + 0.5 * smoothstep( 0.0, high, q.y ) ); vec2 g = abs( fract( q / vec2( 1.5, 1.0 ) ) - 0.5 ); wall *= 1.0 - 0.3 * smoothstep( 0.485, 0.497, max( g.x, g.y ) );
    if ( back ) { float m = wide * 0.5, a = abs( abs( q.x - m ) - 1.7 ); if ( wide > 5.0 && a < 0.62 && q.y < 2.3 ) wall = vec3( 0.42, 0.42, 0.43 ) * ( 0.7 + 0.5 * smoothstep( 0.0, 2.3, q.y ) ) * ( 1.0 - 0.7 * line( a, 0.012, 0.01 ) ); else if ( abs( q.x - m ) < 0.5 && q.y > 1.6 && q.y < 2.4 && wide > 5.0 ) wall = vec3( 0.9, 0.75, 0.5 ) * 0.5; }
    c += wall * warm * 1.05 * mirror;
    if ( px > 0.09 ) return c;
    float z = 4.6 / d.z; h = p + d * z; float mid_ = wide * ( 0.3 + 0.4 * dice( 4.0 ) ), desk = abs( h.x - mid_ ); if ( desk < 1.3 && h.y > 0.0 && h.y < 1.1 ) c = mix( vec3( 0.16, 0.10, 0.07 ), vec3( 0.55, 0.50, 0.42 ), step( 1.04, h.y ) ) * ( 0.7 + 0.4 * h.y ); else if ( dice( 5.0 ) > 0.3 ) c = body( c, floor( dice( 6.0 ) * 3.99 ), vec2( h.x - mid_ - 0.3, h.y - 0.25 ), 1.0, px * 0.6 );
    z = 2.2 / d.z; h = p + d * z; if ( dice( 7.0 ) > 0.45 ) c = body( c, 4.0 + floor( dice( 8.0 ) * 10.0 ), vec2( h.x - wide * dice( 9.0 ), h.y ), 0.0, px * 0.6 );
    return c;
  }
  // where lorries go in: concrete, a lamp or two, stripes on the corners
  vec3 cave( vec3 p, vec3 d, float wide ) {
    float tx = ( d.x > 0.0 ? wide - p.x : p.x ) / max( abs( d.x ), 1e-4 ), tz = 11.0 / d.z, ty = ( d.y > 0.0 ? 3.6 - p.y : p.y ) / max( abs( d.y ), 1e-4 ), k = min( tx, min( ty, tz ) ); vec3 h = p + d * k; float lamp = 0.13 + 0.9 * exp( -0.12 * dot( h.xz - vec2( wide * 0.5, 5.0 ), h.xz - vec2( wide * 0.5, 5.0 ) ) );
    if ( k == ty && d.y > 0.0 ) return vec3( 0.20 ) * lamp + vec3( 2.0, 2.2, 2.1 ) * line( h.x - wide * 0.5, 0.06, 0.03 ) * step( abs( abs( h.z - 5.0 ) - 1.6 ), 0.6 );
    vec3 c = k == ty ? vec3( 0.20, 0.20, 0.20 ) * ( 0.7 + 0.5 * ns( h.xz * 1.4 ) ) : vec3( 0.40, 0.40, 0.37 ) * ( 0.75 + 0.3 * ns( vec2( h.z + h.x, h.y * 0.6 ) * 1.6 ) ); if ( k == tx && h.y < 1.2 ) c = mix( c, vec3( 0.52, 0.40, 0.05 ), 0.6 ); if ( k == tz ) { vec2 g = fract( h.xy / vec2( 0.9, 0.6 ) ); c = vec3( 0.42, 0.31, 0.20 ) * ( 0.5 + 0.6 * h2( floor( h.xy / vec2( 0.9, 0.6 ) ) ) ) * step( h.y, 1.8 ) + c * 0.6 * step( 1.8, h.y ); }
    return c * lamp;
  }
  // how a shutter looks that is down
  vec3 slats( vec2 p, float px, inout vec3 n ) {
    float r = fract( p.y / 0.095 ), soft = smoothstep( 0.06, 0.02, px ), o = dice( 11.0 ); vec3 c = o < 0.55 ? vec3( 0.36, 0.37, 0.38 ) : o < 0.7 ? vec3( 0.20, 0.32, 0.27 ) : o < 0.82 ? vec3( 0.19, 0.26, 0.36 ) : vec3( 0.40, 0.35, 0.28 );
    n = normalize( n + vec3( 0.0, ( r - 0.5 ) * 0.8 * soft, 0.0 ) ); return c * ( 0.72 + 0.35 * mix( 0.5, r, soft ) ) * ( 0.76 + 0.40 * ns( vec2( p.x * 1.7, p.y * 0.6 ) + I.xy * 0.01 ) ) * ( 0.75 + 0.25 * smoothstep( 0.0, 0.7, p.y ) );
  }
  void main() {
    vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec3 n = N, side = vec3( N.z, 0.0, -N.x ); int kind = int( I.z ); float px = max( dist * 0.0011, 0.001 ), wide = size.x, x = at.x, h = at.y, glassy = 0.04, night = 0.22 + 0.78 * smoothstep( 0.05, 0.6, uDusk );
    vec3 dir = vec3( dot( -E, side ), -E.y, max( dot( E, n ), 0.02 ) ), a = skin( at, px ), g = vec3( 0.0 );
    if ( kind == ${KIND.shop} ) {
      float bays = size.z, each = wide / bays, i = clamp( floor( x / each ), 0.0, bays - 1.0 ), k = 3.6 / each; x = ( x - i * each ) * k; // which room, may it stand open to the street, is it one of the trades of the side streets, is it shut
      int trade = int( mod( I.w, 16.0 ) ), more = int( I.w ) / 16; bool shut = more > 3; float style = STYLE[ trade ]; vec2 id = vec2( mod( I.x, 977.0 ) + i, mod( I.y, 991.0 ) ); wide = 3.6;
      float in_ = min( x - 0.17, wide - 0.17 - x ), to_ = 0.0, turn_ = trade == 13 ? 0.0 : step( 0.5, h2( id + 3.0 ) ), q = turn_ > 0.5 ? wide - x : x, first = ( ( turn_ > 0.5 ? wide - 0.87 : 0.87 ) - x ) / k;
      a = mix( vec3( 0.30, 0.28, 0.25 ), vec3( 0.13, 0.13, 0.14 ), step( 0.4, dice( 12.0 ) ) ); a *= 0.85 + 0.3 * ns( at * vec2( 9.0, 2.0 ) );
      if ( in_ > 0.0 && h > 0.0 && h <= 3.05 ) {
        for ( int j = 0; j < ${SHUTTERS}; j++ ) { vec3 v = uShut[ j ].xyz - w; if ( uShut[ j ].w > 0.0 && abs( dot( v, n ) ) < 1.0 && abs( v.y ) < 4.0 && abs( dot( v, side ) + at.x - ( i + 0.5 ) * each ) < each * 0.5 ) to_ = uShut[ j ].w; }
        float rise = shut ? to_ * 2.78 : 9.0;
        if ( h > rise ) { a = slats( vec2( at.x, h - rise ), px, n ); if ( h - rise < 0.09 ) a *= 0.45; glassy = 0.12; }
        else {
          // whether the front stands open to the street, as where food and tools are sold, or has glass and a door that slides
          bool open = !shut && ( more & 1 ) == 1 && dice( 14.0 ) < 0.62; float slide = open ? 1.0 : max( shut ? smoothstep( 0.9, 1.0, to_ ) : to_, smoothstep( 2.5, 1.95, distance( w.xz + side.xz * first, uGuest.xy ) ) ), leaf = q - 0.22 - slide * 1.20;
          float bars = min( min( in_, 3.05 - h ), min( abs( q - 1.555 ) - 0.012, abs( h - 2.46 ) - 0.012 ) ); if ( q > 1.555 ) bars = min( min( in_, 3.05 - h ), min( q - 1.567, h - 0.10 ) ); if ( open ) bars = min( in_, 3.05 - h );
          bool door = !open && h < 2.46 && leaf > 0.0 && leaf < 1.31; float rail = door ? min( min( leaf, 1.31 - leaf ), min( h - 0.05, 2.46 - h ) ) : 9.0, pull = door ? max( abs( leaf - 1.21 ) - 0.010, abs( h - 1.08 ) - 0.20 ) : 9.0; if ( q > 1.555 ) rail += 0.012;
          float soft = px * 0.6, bar = max( smoothstep( 0.040 + soft, 0.040 - soft, bars ), smoothstep( 0.034 + soft, 0.034 - soft, rail ) ), grip = smoothstep( soft, -soft, pull ) * min( 1.0, 0.02 / px );
          if ( bar < 1.0 ) {
            vec3 d = vec3( dir.x * k, dir.yz ); d = normalize( d ); if ( turn_ > 0.5 ) d.x = -d.x; bool bare = open || ( q < 1.52 && h < 2.42 && leaf < 0.0 ); a = vec3( 0.01 );
            vec3 tint = ( more & 2 ) == 2 ? 0.80 + 0.40 * vec3( dice( 15.0 ), dice( 16.0 ), dice( 17.0 ) ) : vec3( 1.0 );
            g = ( uGuest.w > 0.0 ? room( vec3( q, h, 0.0 ), d, wide, id, float( trade ), style, dist, slide ) * uGuest.w : vec3( 0.0 ) ) * tint * ( 0.62 + 0.34 * h2( id + 29.0 ) ) * ( bare ? 1.15 : 1.0 ) * night; glassy = bare ? 0.0 : door && q > 1.52 ? 1.0 : 0.8;
            // the other side of the street on the glass
            if ( glassy > 0.0 && uDusk > 0.05 ) { vec3 r = reflect( -E, n ); float far = 15.0 / max( dot( r, n ), 0.12 ), up = h + r.y * far, along = at.x + dot( r, side ) * far, shut_ = 0.04 + 0.96 * pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 ), b_ = h2( vec2( floor( along / 3.6 ), 7.0 ) );
              g += mix( vec3( 1.0, 0.80, 0.56 ), vec3( 0.80, 0.95, 1.0 ), step( 0.6, b_ ) ) * ( 0.2 + 0.6 * b_ ) * smoothstep( 0.5, 0.30, abs( fract( along / 3.6 ) - 0.5 ) ) * smoothstep( -0.4, 1.2, up ) * smoothstep( 4.4, 2.8, up ) * shut_ * night * 0.55 * glassy; }
          }
          a = mix( mix( a, vec3( 0.20, 0.20, 0.21 ), grip ), dice( 18.0 ) < 0.6 ? vec3( 0.055, 0.055, 0.06 ) : vec3( 0.34, 0.34, 0.35 ), bar ); g *= ( 1.0 - grip ) * ( 1.0 - bar ); glassy = mix( mix( glassy, 0.3, grip ), 0.16, bar );
        }
      }
    } else if ( kind == ${KIND.stairs} ) {
      const float gap = 1.34; float l = x - ( wide - gap ) * ( 0.25 + 0.5 * dice( 20.0 ) ), e = min( min( l, gap - l ), 2.62 - h );
      if ( e > 0.0 && h > 0.0 ) {
        a = vec3( 0.012 ); g = stairs( vec3( l, h, 0.0 ), dir, gap ) * ( 0.30 + 0.60 * smoothstep( 0.05, 0.6, uDusk ) ); glassy = 0.0;
        // the folding gate, shut or pushed to one side
        float away = dice( 21.0 ) < 0.55 ? gap : 0.34, m = l < away ? 1.0 : 0.0, u = l / ( away < 1.0 ? 0.045 : 0.115 ), v = ( abs( fract( u * 0.5 ) - 0.5 ) * 2.0 - 0.5 ) * 0.22, f = h / 0.44; float bar = max( line( ( fract( u ) - 0.5 ) * 0.115, 0.010, px ), line( ( abs( fract( f ) - 0.5 ) - abs( fract( u * 0.5 ) - 0.5 ) ) * 0.2, 0.008, px ) ) * m; bar = max( bar, line( e, 0.05, px * 0.5 ) );
        a = mix( a, ( dice( 22.0 ) < 0.5 ? vec3( 0.24, 0.26, 0.27 ) : vec3( 0.13, 0.24, 0.20 ) ) * ( 0.8 + 0.4 * ns( at * 6.0 ) ), bar ); g *= 1.0 - bar; if ( bar > 0.5 ) glassy = 0.10;
      }
    } else if ( kind == ${KIND.hall} ) {
      float high = size.y - 0.55, in_ = min( min( x, wide - x ), high - h ), m = wide * 0.5, bay = 1.7, u = abs( fract( ( x - m ) / bay ) - 0.5 ) * bay; a = ( dice( 3.0 ) < 0.5 ? vec3( 0.36, 0.33, 0.29 ) : vec3( 0.15, 0.15, 0.16 ) ) * ( 0.85 + 0.3 * ns( at * vec2( 1.2, 5.0 ) ) ); vec2 t_ = abs( fract( at / vec2( 1.2, 0.8 ) ) - 0.5 ); a *= 1.0 - 0.35 * smoothstep( 0.49, 0.498, max( t_.x, t_.y ) ); glassy = 0.25;
      if ( in_ > 0.3 && h > 0.0 ) { bool door = abs( x - m ) < bay * 0.5; float bar = max( line( bay * 0.5 - u, 0.035, px ), max( line( h - 2.75, 0.04, px ), line( in_ - 0.33, 0.05, px ) ) ); if ( door && h < 2.75 ) bar = max( bar, max( line( x - m, 0.02, px ), line( max( abs( abs( x - m ) - 0.13 ), abs( h - 1.15 ) - 0.35 ), 0.018, px ) ) );
        a = mix( vec3( 0.01 ), vec3( 0.22, 0.20, 0.17 ), bar ); g = hall( vec3( x, h, 0.0 ), dir, wide, high, px ) * ( 1.0 - bar ) * ( 0.34 + 0.60 * smoothstep( 0.05, 0.6, uDusk ) ); glassy = mix( 1.0, 0.4, bar ); }
    } else if ( kind == ${KIND.lorry} ) {
      float in_ = min( x - 0.28, wide - 0.28 - x ), e = min( in_, 3.5 - h );
      if ( e > 0.0 && h > 0.0 ) { float down = dice( 23.0 ) < 0.35 ? 0.0 : 2.7 + 0.5 * dice( 24.0 ); if ( h > down ) { a = slats( vec2( x, h - down ), px, n ); glassy = 0.12; } else { a = vec3( 0.01 ); g = cave( vec3( x, h, 0.0 ), dir, wide ) * ( 0.42 + 0.35 * smoothstep( 0.05, 0.6, uDusk ) ); glassy = 0.0; } }
      else if ( h < 1.5 && in_ < 0.0 && in_ > -0.24 ) a = mix( vec3( 0.55, 0.42, 0.04 ), vec3( 0.04 ), step( 0.5, fract( ( x + h ) * 2.2 ) ) ) * ( 0.7 + 0.4 * ns( at * 5.0 ) );
    } else {
      // doors of sheet iron with slits, for the meters and the pumps
      float many = floor( wide / 1.9 ), m = abs( x - wide * 0.5 ), u = mod( x - wide * 0.5 + 50.0 * 0.95, 0.95 ); if ( m < many * 0.95 && h > 0.06 && h < 2.35 ) { vec3 c = dice( 25.0 ) < 0.5 ? vec3( 0.30, 0.32, 0.33 ) : vec3( 0.20, 0.29, 0.25 ); float v = min( min( u, 0.95 - u ), min( h - 0.06, 2.35 - h ) ), s = step( 0.12, min( u, 0.95 - u ) ) * ( step( 0.35, h ) * step( h, 0.95 ) + step( 1.45, h ) * step( h, 2.15 ) ), r = fract( h / 0.075 );
        a = c * ( 0.8 + 0.3 * ns( at * vec2( 3.0, 1.0 ) ) ) * ( 1.0 - 0.55 * line( v, 0.02, px ) ) * mix( 1.0, mix( 0.62, 0.35 + 0.75 * r, smoothstep( 0.05, 0.015, px ) ), s ) * ( 0.8 + 0.2 * smoothstep( 0.0, 0.5, h ) ); glassy = 0.08; }
      else if ( h > 2.9 && h < 3.5 && abs( m - 0.6 ) < 0.32 ) a = vec3( 0.10 ) * ( 0.6 + 0.8 * step( 0.5, fract( h / 0.06 ) ) );
    }
    // dirt from the pavement, and the shade under the boards
    a *= 0.82 + 0.18 * smoothstep( -0.1, 0.35, h );
    // where one looks into a room the light outside does not matter, and following the sun costs the most of all
    vec3 c = g, r = reflect( -E, n ); if ( max( a.r, max( a.g, a.b ) ) > 0.0125 ) c += a * light( w, n ); if ( glassy > 0.02 ) c += heaven( vec3( r.x, abs( r.y ), r.z ) ) * glassy * ( 0.04 + 0.96 * pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 ) ) * 0.5 * ( tall( w.xz + r.xz * 40.0, 4.0 ) > w.y + r.y * 40.0 ? 0.35 : 1.0 );
    gl_FragColor = vec4( air( c, w ), 1.0 );
  }`

/** trades that often have no glass at all, only a shutter for the night */
const OPEN = [1, 15, 16, 17, 18, 20, 21, 22, 29]
export const glass = () => new THREE.ShaderMaterial({ uniforms: { ...lights(), ...touched, ...shelves }, vertexShader: VERT, fragmentShader: dots(FRAG) })
/** Panes for these fronts, a hand's breadth before the wall. */
export function panel(list: Front[], m: THREE.Material) {
  const n = list.length, p = new Float32Array(n * 12), way = new Float32Array(n * 16), q = new Float32Array(n * 16), id = new Float32Array(n * 16), I: number[] = []
  list.forEach((f, k) => {
    const sx = Math.cos(f.turn), sz = -Math.sin(f.turn), nx = Math.sin(f.turn), nz = Math.cos(f.turn), hw = f.wide / 2, high = highOf(f)
    ;[[-hw, -0.7], [hw, -0.7], [hw, high], [-hw, high]].forEach(([r, h], j) => {
      const i = k * 4 + j; p.set([f.x + sx * r + nx * 0.07, f.y + h, f.z + sz * r + nz * 0.07], i * 3); way.set([nx, nz, f.bays, 0], i * 4); q.set([r + hw, h, f.wide, high], i * 4)
      id.set([f.seed & 0xffff, (f.seed >>> 16) & 0xffff, f.kind, f.trade < 0 ? 0 : TRADES[f.trade].room + (OPEN.includes(f.trade) ? 16 : 0) + (f.trade > 15 ? 32 : 0) + (f.shut ? 64 : 0)], i * 4)
    })
    I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3)
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('way', new THREE.BufferAttribute(way, 4)); g.setAttribute('q', new THREE.BufferAttribute(q, 4)); g.setAttribute('id', new THREE.BufferAttribute(id, 4)); g.setIndex(I)
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; return o
}
