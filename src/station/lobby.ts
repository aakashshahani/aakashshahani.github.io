import * as THREE from 'three'
import type { Engine, Pose } from './engine'
import type { Ground } from './people'
import * as sound from './sound'
import { still } from './stands'
import { ajar, BUTTON, CAR, DOOR, HALL, LIFTS, outside, TIMES, type Moment } from './lobbyplan'

/** The way down: a small lift lobby outside the flat's front door, and the lift. It runs along x, the front door at
 * x = 0, two lifts in the wall at z = -1. Its light is worked out dot by dot from the lamps in the ceiling, and what
 * is polished finds its picture by following the line of sight to the next wall. */

const f = (v: number) => v.toFixed(3)
const STONE = 0, FLOOR = 1, STEEL = 2, PLASTER = 3, WOOD = 4, LAMP = 5, PLATE = 6, SIGN = 7, OUT = 8, MAT = 9, MIRROR = 10, ART = 11, SLIT = 12
/** the downlights of the lobby: a row close to either wall, so that each leaves its bright curve on the stone */
const SPOTS: [number, number][] = [[0.62, -0.66], [1.45, -0.66], [2.28, -0.66], [3.1, -0.66], [3.94, -0.66], [1.03, 0.66], [2.28, 0.66], [3.52, 0.66]]

const VERT = `attribute vec3 color; attribute vec3 look; varying vec3 w, n, c, k, o;
  void main() { o = position; k = look; c = color; w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const HEAD = `
  precision highp float; varying vec3 w, n, c, k, o; uniform float t, uLit, uWay, uFall, uRing, uOut, uDown; uniform sampler2D uMirror, uView; uniform vec2 uMirrorSize;
  float h1( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  float fb( vec2 p ) { return ns( p ) * 0.5 + ns( p * 2.1 + 3.0 ) * 0.27 + ns( p * 4.3 + 7.0 ) * 0.15 + ns( p * 8.9 ) * 0.08; }
  const vec3 WARM = vec3( 1.0, 0.80, 0.58 ), PALE = vec3( 1.0, 0.90, 0.78 );
  const vec3 LO = vec3( 0.0, 0.0, -${f(HALL.half)} ), HI = vec3( ${f(HALL.long)}, ${f(HALL.tall)}, ${f(HALL.half)} ), CLO = vec3( ${f(CAR.x0)}, 0.0, ${f(CAR.z0)} ), CHI = vec3( ${f(CAR.x1)}, ${f(CAR.tall)}, ${f(CAR.z1)} );
  // what a lit rectangle in the ceiling sends to a spot facing N: exact, edge by edge
  float pane( vec3 p, vec3 N, vec4 r, float y ) {
    vec3 a = normalize( vec3( r.x, y, r.y ) - p ), b = normalize( vec3( r.z, y, r.y ) - p ), d = normalize( vec3( r.z, y, r.w ) - p ), e = normalize( vec3( r.x, y, r.w ) - p ), s = vec3( 0.0 );
    #define EDGE( u, v ) { vec3 x = cross( u, v ); float l = length( x ); if ( l > 1e-5 ) s += x / l * acos( clamp( dot( u, v ), -1.0, 1.0 ) ); }
    EDGE( a, b ) EDGE( b, d ) EDGE( d, e ) EDGE( e, a )
    // of a lamp that is half behind him only the front half counts
    float full = length( s ) / 6.2832, up = -dot( s, N ) / 6.2832; return max( 0.0, abs( dot( s, N ) ) < 1e-5 ? 0.0 : mix( up, full * 0.33, smoothstep( full * 0.6, 0.0, up ) * step( 0.0, up + full * 0.6 ) * 0.5 ) );
  }
  bool inCar( vec3 p ) { return p.z < ${f(CAR.z1 + 0.07)}; }
  // light at a spot
  vec3 falls( vec3 p, vec3 N ) {
    if ( inCar( p ) ) {
      vec3 e = PALE * ( pane( p, N, vec4( CLO.x + 0.22, CLO.z + 0.22, CHI.x - 0.22, CHI.z - 0.22 ), CHI.y ) * 2.9 + 0.34 );
      vec3 q = min( p - CLO, CHI - p ) + 0.02; float shut = 1.0; for ( int i = 0; i < 3; i ++ ) if ( abs( N[ i ] ) < 0.5 ) shut *= 1.0 - 0.30 * exp( -q[ i ] / 0.10 );
      return e * shut * uLit;
    }
    vec3 e = vec3( 0.0 );
    #define SPOT( X, Z ) { vec3 d = vec3( X, HI.y, Z ) - p; float l2 = dot( d, d ) + 0.004, l = sqrt( l2 ); d /= l; float in_ = smoothstep( 0.70, 0.93, d.y ); e += WARM * max( dot( N, d ), 0.0 ) * ( in_ * 1.35 + smoothstep( 0.05, 0.7, d.y ) * 0.10 ) / l2; }
    ${SPOTS.map(([x, z]) => `SPOT( ${f(x)}, ${f(z)} )`).join(' ')}
    // the cove down the middle, and what comes back from the walls
    e += PALE * pane( p, N, vec4( 0.35, -0.17, HI.x - 0.35, 0.17 ), HI.y ) * 1.9;
    e += vec3( 0.95, 0.76, 0.56 ) * ( 0.17 + 0.05 * N.y * -1.0 + 0.05 * ( 1.0 - p.y / HI.y ) );
    vec3 q = max( min( p - LO, HI - p ), 0.0 ) + 0.01; float shut = 1.0; for ( int i = 0; i < 3; i ++ ) if ( abs( N[ i ] ) < 0.5 ) shut *= 1.0 - 0.34 * exp( -q[ i ] / 0.16 );
    if ( p.z < LO.z - 0.02 ) shut *= 0.45; // back in the frame of a lift
    // the open lift, and the evening behind it when it has come down
    vec3 g = vec3( ${f(LIFTS[0])}, 1.1, -1.05 ) - p; float l2 = dot( g, g ) + 0.12; e += PALE * uWay * 0.42 * max( dot( N, normalize( g ) ), 0.0 ) * smoothstep( 0.0, 0.4, g.z * -1.0 ) / l2;
    return e * shut;
  }
  float line( float x, float a, float b, float s ) { return smoothstep( a - s, a + s, x ) * smoothstep( b + s, b - s, x ); }
  // the lobby or the car, as something polished at p sees it along r; s is how blurred
  vec3 room( vec3 p, vec3 r, float s ) {
    bool car = inCar( p ); vec3 lo = car ? CLO : LO, hi = car ? CHI : HI; vec3 q = ( mix( lo, hi, step( 0.0, r ) ) - p ) / ( abs( r ) + 1e-5 ) * sign( r + 1e-7 ); float d = max( min( min( q.x, q.y ), q.z ), 0.0 ); vec3 h = p + r * d; s = s * ( 0.25 + d ) + 0.003;
    if ( car ) {
      if ( q.y <= min( q.x, q.z ) ) return r.y > 0.0 ? mix( vec3( 0.32, 0.30, 0.27 ), PALE * 2.3, line( h.x, CLO.x + 0.22, CHI.x - 0.22, s ) * line( h.z, CLO.z + 0.22, CHI.z - 0.22, s ) ) * uLit : vec3( 0.13, 0.11, 0.09 ) * uLit;
      float up = 0.10 + 0.62 * pow( h.y / CHI.y, 1.6 ), gap = line( h.x, ${f(LIFTS[0] - 0.012)}, ${f(LIFTS[0] + 0.012)}, s ); vec3 m = vec3( 0.46, 0.41, 0.35 ) * up * uLit; if ( q.z < q.x && r.z > 0.0 ) m = mix( m, mix( vec3( 0.02 ), PALE, uFall * exp( -abs( h.y - uDown ) * 2.2 ) ), gap ); return m;
    }
    if ( q.y <= min( q.x, q.z ) ) {
      if ( r.y < 0.0 ) return vec3( 0.34, 0.27, 0.21 ) * ( 0.7 + 0.3 * smoothstep( 1.0, 0.2, abs( h.z ) ) );
      float g = line( h.x, 0.35, HI.x - 0.35, s ) * line( h.z, -0.17, 0.17, s ), z = min( abs( h.z - 0.66 ), abs( h.z + 0.66 ) ), x = abs( fract( ( h.x - 0.62 ) / 0.83 + 0.5 ) - 0.5 ) * 0.83, dot_ = smoothstep( 0.05 + s, max( 0.05 - s, 0.0 ), length( vec2( x, z ) ) ) / ( 1.0 + s * s * 500.0 );
      return mix( vec3( 0.52, 0.44, 0.35 ), PALE * 2.6, g ) + WARM * dot_ * 12.0;
    }
    if ( q.x < q.z ) return r.x < 0.0 ? mix( vec3( 0.40, 0.31, 0.23 ), vec3( 0.13, 0.065, 0.035 ), line( h.z, -0.45, 0.45, s ) * line( h.y, -1.0, 2.1, s ) ) : vec3( 0.36, 0.28, 0.21 ) * ( 0.6 + 0.25 * h.y );
    vec3 m = vec3( 0.46, 0.39, 0.31 ) * ( 0.45 + 0.30 * h.y ); float lift = 0.0;
    if ( r.z < 0.0 ) lift = max( line( h.x, ${f(LIFTS[0] - 0.46)}, ${f(LIFTS[0] + 0.46)}, s ), line( h.x, ${f(LIFTS[1] - 0.46)}, ${f(LIFTS[1] + 0.46)}, s ) ) * line( h.y, -1.0, 2.12, s );
    return mix( m, vec3( 0.25, 0.23, 0.21 ) * ( 0.5 + 0.35 * h.y ), lift );
  }`

const SOLID = `${HEAD}
  void main() {
    vec3 V = normalize( cameraPosition - w ), N = normalize( n ); if ( !gl_FrontFacing ) N = -N; vec3 m = abs( N ), a = c; int kind = int( k.x + 0.5 ); vec2 q = m.y > 0.6 ? w.xz : m.x > m.z ? w.zy : w.xy, px = fwidth( q ); float far = max( px.x, px.y );
    vec3 e = falls( w, N ), r = reflect( -V, N ), own = vec3( 0.0 ); float f5 = pow( 1.0 - clamp( dot( N, V ), 0.0, 1.0 ), 5.0 ), shine = 0.04, blur = 0.02;
    if ( kind == ${STONE} ) {
      // beige marble in tall slabs, every one cut from somewhere else
      vec2 g = q / vec2( 0.6, 1.2 ) + vec2( 0.08, 0.0 ), id = floor( g ), u = ( fract( g ) - 0.5 ) * vec2( 0.6, 1.2 ); float s = h1( id + m.x * 7.0 ); vec2 v = ( q + s * 40.0 ) * ( s > 0.5 ? 1.0 : -1.0 );
      float cloud = fb( v * 2.2 ), bend = fb( v * 1.4 + 11.0 ), run = v.y * 1.5 - v.x * 0.9 + bend * 1.5 + 0.10 * fb( v * 9.0 ), vein = abs( fract( run * 0.9 ) - 0.5 ), thin = abs( fract( run * 2.3 + 0.3 * cloud ) - 0.5 ), here = smoothstep( 0.42, 0.62, fb( v * 1.7 + 30.0 ) );
      a *= 0.84 + 0.26 * cloud; a = mix( a, a * vec3( 0.72, 0.62, 0.52 ), here * ( 0.55 * smoothstep( 0.030, 0.0, vein ) + 0.25 * smoothstep( 0.16, 0.0, vein ) ) ); a = mix( a, vec3( 0.74, 0.70, 0.63 ), 0.30 * ( 1.0 - here ) * smoothstep( 0.022, 0.0, thin ) ); a *= 0.95 + 0.07 * ns( v * 160.0 ) * smoothstep( 0.006, 0.001, far );
      vec2 b = vec2( 0.3, 0.6 ) - abs( u ); float joint = max( 1.0 - smoothstep( 0.0008, 0.0014 + px.x, b.x ), 1.0 - smoothstep( 0.0008, 0.0014 + px.y, b.y ) ) * smoothstep( 0.02, 0.004, far ); a *= 1.0 - 0.5 * joint; shine = 0.045 * ( 1.0 - joint ); blur = 0.006; N = normalize( N + ( vec3( s, h1( id + 5.0 ), h1( id + 9.0 ) ) - 0.5 ) * 0.006 ); r = reflect( -V, N );
    } else if ( kind == ${STEEL} ) {
      // brushed upright: what it mirrors is drawn out up and down and blurred sideways
      float l = m.y > 0.6 ? w.x : q.x, grain = ns( vec2( l * 1500.0, q.y * 2.0 ) ) - 0.5, sharp = smoothstep( 0.002, 0.0004, far ); vec3 side = m.x > m.z ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ), sum = vec3( 0.0 );
      for ( int i = 0; i < 5; i ++ ) { float s = ( float( i ) - 2.0 ) * 0.075 + grain * 0.10 * sharp; sum += room( w, reflect( -V, normalize( N + side * s ) ), 0.09 * k.y + 0.02 ) * ( i == 2 ? 0.28 : 0.18 ); }
      gl_FragColor = vec4( a * ( sum * ( 0.86 + 0.14 * f5 ) * ( 0.94 + 0.12 * grain * sharp ) + e * 0.10 ), 1.0 ); return;
    } else if ( kind == ${PLASTER} ) { a *= 0.985 + 0.03 * ns( q * 40.0 ); shine = 0.0;
    } else if ( kind == ${WOOD} ) {
      float A = q.x + 0.02 * sin( q.y * 3.0 + q.x * 9.0 ), band = ns( vec2( A * 20.0, q.y * 0.6 ) ), fine = ns( vec2( A * 170.0, q.y * 1.7 ) ), pore = ns( vec2( A * 700.0, q.y * 9.0 ) ); a *= 0.72 + 0.28 * band + 0.24 * fine - 0.18 * smoothstep( 0.6, 0.86, pore ) * smoothstep( 0.003, 0.0006, far ); shine = 0.035; blur = 0.10;
    } else if ( kind == ${LAMP} ) { gl_FragColor = vec4( c * k.y * ( inCar( w ) ? uLit : 1.0 ), 1.0 ); return;
    } else if ( kind == ${PLATE} ) {
      // black glass with an arrow and a bar that empties on the way down; or the button in its plate
      vec2 u = k.yz; a = vec3( 0.012 ); shine = 0.05; blur = 0.004; vec3 amber = vec3( 1.0, 0.42, 0.08 ) * 2.4;
      if ( c.x > 0.5 ) { // over the doors: u from -1 to 1
        vec2 s = u * vec2( 0.14, 0.035 ); float arrow = step( abs( s.x + 0.085 ), ( s.y + 0.011 ) * 0.62 ) * step( s.y, 0.010 ), i = floor( ( s.x + 0.052 ) / 0.0155 ), x = fract( ( s.x + 0.052 ) / 0.0155 ) - 0.5, on = step( i, floor( uRing * 11.0 ) - 0.5 );
        float dot_ = step( -0.052, s.x ) * step( s.x, 0.118 ) * smoothstep( 0.36, 0.26, length( vec2( x, s.y / 0.0155 ) ) ); own = amber * ( arrow * ( c.y > 0.5 ? 0.35 + 0.65 * step( 0.4, fract( t * 1.1 ) ) : 0.05 ) + dot_ * ( c.y > 0.5 ? 0.06 + 0.94 * on : 0.06 ) );
      } else { float d = length( u * vec2( 0.05, 0.05 ) ); a = vec3( 0.55, 0.53, 0.50 ) * ( 0.8 + 0.2 * smoothstep( 0.017, 0.012, d ) ); shine = 0.35; blur = 0.08; own = mix( vec3( 0.35, 0.34, 0.32 ), amber * 1.3, uWay > 0.0 || uDown < 90.0 ? c.z : 0.0 ) * smoothstep( 0.0165, 0.0175, d ) * smoothstep( 0.0215, 0.0205, d ); own += own * 0.4; vec2 s = u * 0.05; a *= 1.0 - 0.8 * step( abs( s.x ), ( s.y + 0.006 ) * 0.62 ) * step( s.y, 0.005 ); }
    } else if ( kind == ${SIGN} ) {
      // somebody running through a door, white on green
      vec2 u = k.yz; float man = 0.0; vec2 p = u * vec2( 2.0, 1.0 ); man = max( man, smoothstep( 0.17, 0.13, length( p - vec2( 0.10, 0.58 ) ) ) );
      #define LIMB( A, B, R ) { vec2 pa = p - ( A ), ba = ( B ) - ( A ); float h = clamp( dot( pa, ba ) / dot( ba, ba ), 0.0, 1.0 ); man = max( man, smoothstep( R + 0.03, R, length( pa - ba * h ) ) ); }
      LIMB( vec2( 0.05, 0.32 ), vec2( -0.10, -0.12 ), 0.12 ) LIMB( vec2( 0.05, 0.32 ), vec2( 0.42, 0.12 ), 0.055 ) LIMB( vec2( 0.03, 0.32 ), vec2( -0.36, 0.22 ), 0.055 ) LIMB( vec2( -0.08, -0.14 ), vec2( 0.26, -0.34 ), 0.07 ) LIMB( vec2( 0.26, -0.34 ), vec2( 0.20, -0.74 ), 0.06 ) LIMB( vec2( -0.12, -0.14 ), vec2( -0.30, -0.48 ), 0.07 ) LIMB( vec2( -0.30, -0.48 ), vec2( -0.68, -0.56 ), 0.06 )
      float door = step( 0.75, p.x ) * step( p.x, 1.45 ) * step( -0.78, p.y ) * step( p.y, 0.78 ); gl_FragColor = vec4( mix( vec3( 0.01, 0.42, 0.16 ), vec3( 0.85, 1.0, 0.88 ), max( man, door ) ) * 1.15, 1.0 ); return;
    } else if ( kind == ${SLIT} ) { gl_FragColor = vec4( vec3( 0.01 ) + PALE * uFall * 3.2 * exp( -pow( ( w.y - uDown ) * 1.5, 2.0 ) ), 1.0 ); return;
    } else if ( kind == ${OUT} ) { vec3 s = texture2D( uView, k.yz ).rgb; gl_FragColor = vec4( s * uOut, 1.0 ); return;
    } else if ( kind == ${MAT} ) { float rib = 0.6 + 0.4 * abs( sin( w.z * 420.0 ) ), nap = ns( w.xz * 900.0 ); a *= mix( 0.8, rib * ( 0.7 + 0.6 * nap ), smoothstep( 0.004, 0.0012, far ) ); shine = 0.0;
    } else if ( kind == ${MIRROR} ) { gl_FragColor = vec4( room( w, r, 0.0 ) * vec3( 0.86, 0.88, 0.86 ), 1.0 ); return;
    } else if ( kind == ${ART} ) {
      // ink on paper: hills behind each other, in mist
      vec2 u = k.yz; a = vec3( 0.80, 0.75, 0.66 ) * ( 0.96 + 0.05 * ns( u * 300.0 ) ); for ( int i = 0; i < 4; i ++ ) { float z = float( i ), y = 0.62 - z * 0.15 + 0.24 * ( fb( vec2( u.x * ( 2.0 + z * 0.8 ) + z * 9.0, z ) ) - 0.45 ) * ( 1.3 - z * 0.15 ); float below = smoothstep( y + 0.004, y - 0.004, u.y ), fade = smoothstep( y - 0.26, y, u.y ); a = mix( a, vec3( 0.10, 0.12, 0.13 ) + 0.10 * ( 3.0 - z ), below * fade * ( 0.35 + 0.17 * z ) * ( 0.7 + 0.5 * ns( u * vec2( 40.0, 12.0 ) + z ) ) ); }
      a = mix( a, vec3( 0.55, 0.06, 0.04 ), smoothstep( 0.021, 0.018, max( abs( u.x - 0.88 ) * 1.5, abs( u.y - 0.13 ) ) ) * ( 0.7 + 0.3 * ns( u * 300.0 ) ) ); shine = 0.03; blur = 0.0;
    }
    float fr = shine + ( shine > 0.0 ? 0.55 * f5 : 0.0 ); gl_FragColor = vec4( a * e * ( 1.0 - fr ) + ( fr > 0.0 ? room( w, r, blur ) * fr : vec3( 0.0 ) ) + own, 1.0 );
  }`
const GROUND = `${HEAD}
  void main() {
    vec3 V = normalize( cameraPosition - w ), a; vec2 q = w.xz, px = fwidth( q ); float far = max( px.x, px.y ), near = smoothstep( 0.006, 0.0012, far ), joint = 0.0; bool car = inCar( w ); vec3 lo = car ? CLO : LO, hi = car ? CHI : HI;
    // polished granite: pale slabs, a dark band along the walls
    vec2 rim = min( q - lo.xz, hi.xz - q ); bool dark = min( rim.x, rim.y ) < ( car ? 0.10 : 0.16 ); vec2 g = ( q - vec2( 0.16, -0.84 ) ) / 0.561, id = floor( g ), b = min( fract( g ), 1.0 - fract( g ) ) * 0.561; if ( car ) { b = vec2( 1.0 ); id = vec2( 3.0 ); }
    float s1 = ns( q * 210.0 ), s2 = ns( q * 97.0 + 5.0 ), s3 = ns( q * 430.0 ), cloud = fb( q * 3.0 + h1( id ) * 20.0 );
    a = dark ? vec3( 0.050, 0.043, 0.038 ) : car ? vec3( 0.17, 0.13, 0.10 ) : vec3( 0.50, 0.42, 0.335 ) * ( 0.88 + 0.2 * cloud ) * ( 0.96 + 0.08 * h1( id + 2.0 ) );
    a = mix( a, a * 0.45, smoothstep( 0.62, 0.72, s1 ) * 0.75 * mix( 0.5, 1.0, near ) ); a = mix( a, a * 1.5 + 0.02, smoothstep( 0.66, 0.76, s2 ) * 0.55 * mix( 0.5, 1.0, near ) ); a *= 0.93 + 0.14 * s3 * near;
    if ( !dark ) joint = max( 1.0 - smoothstep( 0.0009, 0.0013 + px.x, b.x ), 1.0 - smoothstep( 0.0009, 0.0013 + px.y, b.y ) ) * smoothstep( 0.02, 0.004, far ); a *= 1.0 - 0.45 * joint;
    if ( w.z < ${f(-HALL.half - 0.02)} && w.z > ${f(CAR.z1 - 0.02)} ) a = vec3( 0.30 ) * ( 0.6 + 0.4 * step( 0.4, fract( w.z * 55.0 ) ) ); // the sill
    vec3 N = normalize( vec3( ( h1( id ) - 0.5 ) * 0.006, 1.0, ( h1( id + 9.0 ) - 0.5 ) * 0.006 ) ); float fr = ( 0.06 + 0.60 * pow( 1.0 - clamp( dot( N, V ), 0.0, 1.0 ), 4.4 ) ) * ( 1.0 - 0.7 * joint );
    vec2 v = gl_FragCoord.xy / uMirrorSize; v.x = 1.0 - v.x; v += N.xz * 0.8; vec3 r = vec3( 0.0 ); for ( int i = -2; i <= 2; i ++ ) r += min( textureLod( uMirror, v + vec2( 0.0, float( i ) * 0.0032 ), 0.9 ).rgb, vec3( 5.0 ) ) * ( i == 0 ? 0.3 : abs( i ) == 1 ? 0.22 : 0.13 );
    vec3 e = falls( w, vec3( 0.0, 1.0, 0.0 ) ); gl_FragColor = vec4( a * e * ( 1.0 - fr ) + r * fr, 1.0 );
  }`

type V3 = [number, number, number]
/** Flat pieces, four corners each, with what they are made of. */
class Pieces {
  p: number[] = []; n: number[] = []; c: number[] = []; k: number[] = []; i: number[] = []
  quad(a: V3, b: V3, c: V3, d: V3, colour: V3, kind: number, uv?: [number, number][], y = 0) {
    const o = this.p.length / 3, u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]).crossVectors(u, new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize()
    for (const [j, q] of [a, b, c, d].entries()) { this.p.push(...q); this.n.push(v.x, v.y, v.z); this.c.push(...colour); this.k.push(kind, uv ? uv[j][0] : y, uv ? uv[j][1] : 0) }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  /** A box; `skip` leaves out sides by name: x X y Y z Z, the small letter for the lower one. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: V3, kind: number, skip = '', y = 0) {
    const q = (s: string, ...v: [V3, V3, V3, V3]) => { if (!skip.includes(s)) this.quad(...v, c, kind, undefined, y) }
    q('Z', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q('z', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0])
    q('X', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); q('x', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
    q('Y', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); q('y', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1])
  }
  /** a round rod or knob along x, y or z */
  rod(at: V3, axis: 0 | 1 | 2, r: number, l: number, c: V3, kind: number, y = 0) {
    const g = new THREE.CylinderGeometry(r, r, l, 14); if (axis === 0) g.rotateZ(Math.PI / 2); if (axis === 2) g.rotateX(Math.PI / 2); g.translate(...at)
    const o = this.p.length / 3; this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array); for (let j = 0; j < g.attributes.position.count; j++) { this.c.push(...c); this.k.push(kind, y, 0) }
    for (const j of g.index!.array) this.i.push(j + o)
  }
  geometry() {
    const g = new THREE.BufferGeometry(), put = (s: string, a: number[]) => g.setAttribute(s, new THREE.Float32BufferAttribute(a, 3))
    put('position', this.p); put('normal', this.n); put('color', this.c); put('look', this.k); g.setIndex(this.i); return g
  }
}
const MARBLE: V3 = [0.56, 0.50, 0.425], METAL: V3 = [0.60, 0.59, 0.575], WHITE: V3 = [0.80, 0.77, 0.72], TEAK: V3 = [0.23, 0.11, 0.055]
const BRONZE: V3 = [0.40, 0.33, 0.26]
const WHOLE: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]], PAGE: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]

export class Lobby {
  root = new THREE.Group()
  start = { x: 0.55, z: 0.05, heading: Math.PI / 2 }
  ground: Ground
  state: Moment = 'idle'
  /** told when the doors have opened below and he may walk out */
  onOut: (() => void) | null = null
  /** told when the doors are open up here, and when he has stepped in */
  onOpen: (() => void) | null = null
  onAboard: (() => void) | null = null
  private within = 0
  private since = 0
  private wide = 0
  private e: Engine
  private use = {
    t: { value: 0 }, uLit: { value: 1 }, uWay: { value: 0 }, uFall: { value: 0 }, uRing: { value: 1 }, uOut: { value: 0 }, uDown: { value: 99 },
    uMirror: { value: null as THREE.Texture | null }, uMirrorSize: { value: new THREE.Vector2(1, 1) }, uView: { value: null as THREE.Texture | null },
  }
  private leaves: THREE.Mesh[] = []
  private view!: THREE.Mesh
  private slit!: THREE.Mesh
  /** what is upstairs, away while the lift stands below */
  private above = new THREE.Group()
  private lamps: THREE.PointLight[] = []
  private button!: THREE.BufferAttribute
  constructor(e: Engine) {
    this.e = e; this.use.uMirror = e.mirrorTex; this.use.uMirrorSize = e.mirrorSize
    this.ground = { edges: [0, HALL.long, CAR.z0, HALL.half], blocks: [], camera: [0.2, HALL.long - 0.2, -HALL.half + 0.16, HALL.half - 0.16], back: 1.95, roof: 2.28, side: 0.3, height: () => 0, out: (x, z) => outside(x, z, this.wide > 0.9, ['shutting', 'down', 'arrived'].includes(this.state)) }
    const a = new THREE.PointLight('#ffd3a0', 4, 7, 1.4), b = new THREE.PointLight('#ffe6c8', 0, 5, 1.4); a.position.set(1.6, 2.35, 0.1); b.position.set(LIFTS[0], 2.2, -2.0); this.lamps = [a, b]
    this.root.add(new THREE.HemisphereLight('#ffe6c8', '#8a6a4c', 0.55), a, b, this.above)
  }
  async build() {
    this.use.uView.value = await new THREE.TextureLoader().loadAsync('/station/lift_view.webp').then((x) => { x.colorSpace = THREE.SRGBColorSpace; return x })
    const mesh = (s: Pieces, frag = SOLID) => new THREE.Mesh(s.geometry(), new THREE.ShaderMaterial({ uniforms: this.use, vertexShader: VERT, fragmentShader: frag, side: THREE.DoubleSide }))
    const { long: L, half: Z, tall: T } = HALL, S = new Pieces(), h = DOOR.half, d = DOOR.tall
    // the wall with the lifts, in pieces round their openings
    let from = 0; for (const x of [...LIFTS].sort((a, b) => a - b)) { S.quad([from, 0, -Z], [x - h - 0.07, 0, -Z], [x - h - 0.07, T, -Z], [from, T, -Z], MARBLE, STONE); S.quad([x - h - 0.07, d + 0.07, -Z], [x + h + 0.07, d + 0.07, -Z], [x + h + 0.07, T, -Z], [x - h - 0.07, T, -Z], MARBLE, STONE); from = x + h + 0.07 }
    S.quad([from, 0, -Z], [L, 0, -Z], [L, T, -Z], [from, T, -Z], MARBLE, STONE)
    S.quad([L, 0, Z], [0, 0, Z], [0, T, Z], [L, T, Z], MARBLE, STONE); S.quad([L, 0, -Z], [L, 0, Z], [L, T, Z], [L, T, -Z], MARBLE, STONE); S.quad([0, 0, Z], [0, 0, -Z], [0, T, -Z], [0, T, Z], MARBLE, STONE)
    // ceiling, with a lit slot down the middle and lamps set into it
    const slot = 0.17; for (const [a, b] of [[-Z, -slot], [slot, Z]]) S.quad([0, T, a], [L, T, a], [L, T, b], [0, T, b], WHITE, PLASTER)
    for (const [a, b] of [[0, 0.35], [L - 0.35, L]]) S.quad([a, T, -slot], [b, T, -slot], [b, T, slot], [a, T, slot], WHITE, PLASTER)
    S.quad([0.35, T + 0.05, -slot], [L - 0.35, T + 0.05, -slot], [L - 0.35, T + 0.05, slot], [0.35, T + 0.05, slot], [1, 0.9, 0.78], LAMP, undefined, 2.1)
    for (const z of [-slot, slot]) S.quad([0.35, T, z], [L - 0.35, T, z], [L - 0.35, T + 0.05, z], [0.35, T + 0.05, z], [1, 0.88, 0.74], LAMP, undefined, 1.0)
    for (const [x, z] of SPOTS) { S.rod([x, T + 0.006, z], 1, 0.052, 0.02, [1, 0.8, 0.58], LAMP, 9); S.rod([x, T + 0.009, z], 1, 0.066, 0.02, METAL, STEEL, 1) }
    // steel along the foot of the walls
    for (const [a, b] of [[0, LIFTS[1] - h - 0.07], [LIFTS[1] + h + 0.07, LIFTS[0] - h - 0.07], [LIFTS[0] + h + 0.07, L]]) S.box(a, b, 0, 0.09, -Z, -Z + 0.012, METAL, STEEL, 'xXyz')
    S.box(0, L, 0, 0.09, Z - 0.012, Z, METAL, STEEL, 'xXyZ')
    // frames of the lifts, the second one shut for good
    const frame = (g: Pieces, x: number) => {
      for (const s of [-1, 1]) { const a = x + s * h, b = x + s * (h + 0.07); g.box(Math.min(a, b), Math.max(a, b), 0, d + 0.07, -Z - 0.12, -Z + 0.018, METAL, STEEL, 'yz', 1) }
      g.box(x - h, x + h, d, d + 0.07, -Z - 0.12, -Z + 0.018, METAL, STEEL, 'xXz', 1)
      g.quad([x - 0.14, 2.262, -Z + 0.012], [x + 0.14, 2.262, -Z + 0.012], [x + 0.14, 2.332, -Z + 0.012], [x - 0.14, 2.332, -Z + 0.012], [1, x === LIFTS[0] ? 1 : 0, 0], PLATE, WHOLE); g.box(x - 0.15, x + 0.15, 2.252, 2.342, -Z, -Z + 0.0115, METAL, STEEL, 'z', 1)
    }
    const doors = (g: Pieces, x: number, s: number) => { const a = x + (s < 0 ? -h : 0.003), b = x + (s < 0 ? -0.003 : h); g.box(a, b, 0.004, d, -Z - 0.105, -Z - 0.07, METAL, STEEL, 'yY', 0.6) }
    const up = new Pieces(); for (const x of LIFTS) frame(up, x); doors(up, LIFTS[1], -1); doors(up, LIFTS[1], 1)
    // the plate with the button
    const [bx, by] = BUTTON.at; up.box(bx - 0.055, bx + 0.055, by - 0.11, by + 0.11, -Z, -Z + 0.008, METAL, STEEL, 'z', 1)
    const first = up.p.length / 3; up.quad([bx - 0.05, by - 0.05, -Z + 0.009], [bx + 0.05, by - 0.05, -Z + 0.009], [bx + 0.05, by + 0.05, -Z + 0.009], [bx - 0.05, by + 0.05, -Z + 0.009], [0, 0, 0], PLATE, WHOLE)
    // the front door he came through, its mat, and at the other end the way to the stairs
    up.box(0, 0.03, 0, 2.16, -0.53, 0.53, [0.17, 0.08, 0.04], WOOD, 'xy'); up.box(0.03, 0.042, 0.01, 2.1, -0.455, 0.455, TEAK, WOOD, 'xy'); up.rod([0.09, 1.02, 0.36], 2, 0.011, 0.13, METAL, STEEL, 0.4); up.rod([0.065, 1.02, 0.40], 0, 0.022, 0.05, METAL, STEEL, 0.4); up.rod([0.045, 1.5, 0], 0, 0.011, 0.012, METAL, STEEL, 0.2)
    up.box(0.22, 0.72, 0, 0.012, -0.4, 0.4, [0.055, 0.05, 0.048], MAT, 'y')
    up.box(L - 0.03, L, 0, 2.12, -0.55, 0.55, [0.33, 0.32, 0.31], STEEL, 'Xy', 1); up.box(L - 0.045, L - 0.03, 0.01, 2.06, -0.47, 0.47, [0.42, 0.37, 0.31], PLASTER, 'Xy'); up.box(L - 0.05, L - 0.045, 1.12, 1.78, 0.24, 0.34, [0.02, 0.025, 0.03], MIRROR, 'X'); up.box(L - 0.10, L - 0.045, 0.98, 1.02, -0.40, 0.40, METAL, STEEL, 'X', 0.5)
    up.quad([L - 0.06, 2.2, -0.17], [L - 0.06, 2.2, 0.17], [L - 0.06, 2.37, 0.17], [L - 0.06, 2.37, -0.17], [1, 1, 1], SIGN, WHOLE); up.box(L - 0.058, L, 2.19, 2.38, -0.18, 0.18, [0.7, 0.7, 0.68], PLASTER, 'X')
    // a picture on the long wall
    up.box(1.62, 2.94, 0.98, 1.86, Z - 0.035, Z, [0.03, 0.025, 0.02], WOOD, 'Z'); up.quad([2.90, 1.02, Z - 0.036], [1.66, 1.02, Z - 0.036], [1.66, 1.82, Z - 0.036], [2.90, 1.82, Z - 0.036], [1, 1, 1], ART, PAGE)
    // the car: steel, a mirror across the back, a rail, light from the whole ceiling
    const C = new Pieces(), { x0, x1, z0, z1, tall } = CAR
    for (const x of [x0, x1]) { C.quad([x, 0.12, z0], [x, 0.12, z1], [x, tall, z1], [x, tall, z0], BRONZE, STEEL, undefined, 0.5); C.quad([x, 0, z0], [x, 0, z1], [x, 0.12, z1], [x, 0.12, z0], [0.10, 0.09, 0.08], STEEL, undefined, 1); C.box(x - 0.006, x + 0.006, 0, tall, (z0 + z1) / 2 - 0.004, (z0 + z1) / 2 + 0.004, [0.12, 0.12, 0.12], PLASTER, 'yY') }
    C.quad([x0, 0, z0], [x1, 0, z0], [x1, 0.92, z0], [x0, 0.92, z0], METAL, STEEL, undefined, 1); C.quad([x0, 0.92, z0], [x1, 0.92, z0], [x1, tall, z0], [x0, tall, z0], [1, 1, 1], MIRROR)
    C.rod([(x0 + x1) / 2, 0.9, z0 + 0.06], 0, 0.018, x1 - x0 - 0.1, METAL, STEEL, 0.3); for (const x of [x0 + 0.2, x1 - 0.2]) C.rod([x, 0.9, z0 + 0.03], 2, 0.01, 0.06, METAL, STEEL, 0.3)
    for (const [a, b] of [[x0, LIFTS[0] - h], [LIFTS[0] + h, x1]]) C.box(a, b, 0, tall, z1 - 0.02, z1 + 0.06, BRONZE, STEEL, 'yY', 0.5)
    C.box(LIFTS[0] - h, LIFTS[0] + h, d, tall, z1 - 0.02, z1 + 0.06, BRONZE, STEEL, 'xXY', 0.5)
    C.quad([x0, tall, z0], [x1, tall, z0], [x1, tall, z1], [x0, tall, z1], [0.7, 0.68, 0.65], PLASTER); C.quad([x0 + 0.22, tall - 0.006, z0 + 0.22], [x1 - 0.22, tall - 0.006, z0 + 0.22], [x1 - 0.22, tall - 0.006, z1 - 0.22], [x0 + 0.22, tall - 0.006, z1 - 0.22], [1, 0.92, 0.82], LAMP, undefined, 1.9)
    // its own plate of buttons: nothing is written on it
    const px = LIFTS[0] + h + 0.17; C.box(px - 0.08, px + 0.08, 0.95, 1.55, z1 - 0.026, z1 - 0.02, [0.66, 0.64, 0.61], STEEL, 'Z', 0.4); for (let j = 0; j < 8; j++) C.rod([px + (j % 2 ? 0.032 : -0.032), 1.02 + (j >> 1) * 0.075, z1 - 0.028], 2, 0.013, 0.008, j ? [0.85, 0.83, 0.8] : [1, 0.42, 0.08], j ? STEEL : LAMP, j ? 0.2 : 2)
    C.quad([px + 0.07, 1.40, z1 - 0.028], [px - 0.07, 1.40, z1 - 0.028], [px - 0.07, 1.435, z1 - 0.028], [px + 0.07, 1.435, z1 - 0.028], [1, 1, 0], PLATE, WHOLE)
    const car = mesh(C), hall = mesh(up), walls = mesh(S), F = new Pieces()
    this.button = hall.geometry.attributes.color as THREE.BufferAttribute; this.button.name = String(first)
    F.quad([0, 0, Z], [L, 0, Z], [L, 0, -Z], [0, 0, -Z], [1, 1, 1], FLOOR); F.quad([x0, 0, -Z], [x1, 0, -Z], [x1, 0, z0], [x0, 0, z0], [1, 1, 1], FLOOR); F.quad([LIFTS[1] - h, 0, -Z], [LIFTS[1] + h, 0, -Z], [LIFTS[1] + h, 0, -Z - 0.1], [LIFTS[1] - h, 0, -Z - 0.1], [1, 1, 1], FLOOR)
    const floor = mesh(F, GROUND); this.e.floor.push(floor)
    for (const s of [-1, 1]) { const g = new Pieces(), a = LIFTS[0] + (s < 0 ? -h : 0.005), b = LIFTS[0] + (s < 0 ? -0.005 : h); doors(g, LIFTS[0], s); g.box(a, b, 0.004, d, z1 + 0.012, z1 + 0.05, METAL, STEEL, 'yY', 0.7); const m = mesh(g); this.leaves.push(m); this.root.add(m) }
    // the evening outside, as he will see it from the lift: a picture a few steps off
    const V = new Pieces(); V.quad([LIFTS[0] + 3.1, -0.35, 1.6], [LIFTS[0] - 3.1, -0.35, 1.6], [LIFTS[0] - 3.1, 3.14, 1.6], [LIFTS[0] + 3.1, 3.14, 1.6], [1, 1, 1], OUT, PAGE); this.view = mesh(V); this.view.visible = false
    const G = new Pieces(); G.quad([LIFTS[0] + 0.05, 0, z1 + 0.055], [LIFTS[0] - 0.05, 0, z1 + 0.055], [LIFTS[0] - 0.05, d, z1 + 0.055], [LIFTS[0] + 0.05, d, z1 + 0.055], [1, 1, 1], SLIT); this.slit = mesh(G); this.slit.visible = false; this.root.add(this.slit)
    this.above.add(walls, hall); this.root.add(car, floor, this.view)
  }
  /** Press the button. */
  call() { if (this.state !== 'idle') return; this.state = 'called'; this.since = 0; sound.pushTick(); this.glow(1) }
  private glow(k: number) { const i = Number(this.button.name); for (let j = 0; j < 4; j++) this.button.setZ(i + j, k); this.button.needsUpdate = true }
  /** He is in: shut the doors and go down. */
  ride() { if (this.state !== 'open') return; this.state = 'shutting'; this.since = 0; sound.closing() }
  /** Is he far enough in? */
  aboard(x: number, z: number) { return z < CAR.z1 - 0.28 && Math.abs(x - LIFTS[0]) < 0.6 }
  /** From the corner of the car, over his shoulder to the doors. */
  get inside(): Pose { return { p: [CAR.x1 - 0.15, 1.80, CAR.z0 + 0.15], t: [LIFTS[0] - 0.30, 1.30, CAR.z1], fov: 68 } }
  /** Everything as he found it: for each arrival, never by the clock, or a slow moment would send the lift back up with him in it. */
  reset() { this.state = 'idle'; this.since = this.wide = this.within = 0; this.above.visible = true; this.view.visible = false; this.use.uFall.value = 0; this.use.uDown.value = 99; this.use.uRing.value = 1; this.use.uOut.value = 0; if (this.button) this.glow(0); this.part() }
  private part() { this.leaves.forEach((m, i) => { m.position.x = (i ? 1 : -1) * this.wide * (DOOR.half - 0.02) }); this.use.uWay.value = this.wide * (this.state === 'arrived' ? 0 : 1) }
  step(dt: number, calm = false, him?: { x: number; z: number }) {
    calm ||= still()
    this.since += dt; if (!calm) this.use.t.value += dt
    const { state, since } = this, u = this.use, far = calm ? 0.35 : 1
    if (state === 'called') { u.uRing.value = Math.min(1, 0.15 + (since / (TIMES.come * far)) * 0.85); if (since > TIMES.come * far) { this.state = 'open'; this.since = 0; sound.doorChime() } }
    else if (state === 'open') {
      const was = this.wide; this.wide = calm ? 1 : ajar(since); u.uRing.value = 1; if (was <= 0.9 && this.wide > 0.9) this.onOpen?.()
      if (him && this.aboard(him.x, him.z)) { if (!this.within) this.onAboard?.(); this.within += dt; if (this.within > 1.9) { this.within = 0; this.ride() } } else this.within = 0
    }
    else if (state === 'shutting') { this.wide = calm ? 0 : 1 - ajar(since); if (since > TIMES.door + 0.25) { this.state = 'down'; this.since = 0 } }
    else if (state === 'down') {
      // through the gap between the doors every landing on the way sends its light across
      const all = TIMES.down * far, k = Math.min(1, since / all), v = Math.sin(Math.PI * Math.min(1, k * 1.06)), gone = 14 * (k - Math.sin(2 * Math.PI * k) / (2 * Math.PI)); u.uFall.value = v > 0.02 ? 1 : 0; u.uDown.value = calm ? 1.2 : ((gone % 1) * 3.6) - 0.6; u.uRing.value = 1 - k
      if (k >= 1) { this.state = 'arrived'; this.since = 0; this.above.visible = false; this.view.visible = true; u.uFall.value = 0; u.uDown.value = 99; sound.doorChime() }
    } else if (state === 'arrived') { this.wide = calm ? 1 : ajar(since - 0.25); u.uOut.value = 1; if (since > TIMES.door * 0.9 + 0.3 && this.onOut) { const go = this.onOut; this.onOut = null; go() } }
    this.slit.visible = this.state === 'down'; this.part()
    const [a, b] = this.lamps, car = him ? THREE.MathUtils.smoothstep(-him.z, 0.9, 1.4) : 0; a.position.x = him ? THREE.MathUtils.clamp(him.x, 0.7, 3.8) : 1.6; a.intensity = 3.4 * (1 - car); b.intensity = 3.0 * car
  }
}
