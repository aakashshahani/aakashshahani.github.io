import { AXLES, ARCH, WHEEL } from './coupe'
import { AROUND } from './probes'
import { VIEW } from './shade'

/** How a coupe is painted. Its skin is one smooth surface; what is lamp, grille, glass or a gap between two panels is worked out here from the
 * place on the car, in metres, so every line follows the body and is sharp from any distance. Over the colour lies a clear coat that mirrors
 * the street (probes.ts), under it are flakes, and on top of it stands the rain. */

export const VERT = `attribute vec3 color, surf; attribute vec2 flag; uniform vec4 uTurn; varying vec3 w, n, c, s, o, no, eo; varying vec2 u; varying float kind;
  void main() { mat3 R = mat3( modelMatrix ); eo = transpose( R ) * ( cameraPosition - modelMatrix[ 3 ].xyz ); vec3 p = position, m = normal; w = ( modelMatrix * vec4( p, 1.0 ) ).xyz; n = R * m; o = p; no = m; kind = flag.x; c = color; s = surf; u = uv; ${VIEW} }`
/** the same for wheels, five cars' worth in one go */
export const WHEELS = `attribute vec3 color, surf, aCoat, aNeon; attribute vec2 flag; attribute vec4 aLamp; attribute vec4 aCar; varying vec3 w, n, c, s, o, neon; varying vec4 lamp, car; varying float kind;
  void main() { vec3 p = position; bool fast = aCar.x > 0.5; if ( abs( flag.x - ( fast ? 7.0 : 8.0 ) ) < 0.1 ) p *= 0.0; w = ( modelMatrix * instanceMatrix * vec4( p, 1.0 ) ).xyz; n = mat3( instanceMatrix ) * normal; o = position; kind = flag.x; c = color * ( surf.y > 0.9 ? aCoat : vec3( 1.0 ) ); s = surf; lamp = aLamp; neon = aNeon; car = aCar; ${VIEW} }`
export const WHEEL_FRAG = `varying vec3 w, n, c, s, o, neon; varying vec4 lamp, car; varying float kind;
  void main() { if ( car.z > -0.5 ) melt( w );
    vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 r = reflect( -E, N ), a = c; float q = length( o.xy ) / ${WHEEL}, turn_ = atan( o.y, o.x ), met = s.y;
    if ( abs( kind - 8.0 ) < 0.1 ) { // ten spokes at speed are a veil
      float thick = 0.34 / max( q * 6.2832 * 0.345, 0.12 ); a *= clamp( thick, 0.10, 0.8 ) * ( 0.85 + 0.15 * sin( turn_ * 10.0 + t * 3.0 ) ); met *= 0.8; }
    if ( q > 0.93 && abs( o.z ) < 0.12 ) a *= 0.55 + 0.45 * smoothstep( 0.02, 0.06, abs( fract( turn_ * 10.0 + abs( o.z ) * 6.0 ) - 0.5 ) ) * smoothstep( 0.004, 0.010, abs( abs( o.z ) - 0.05 ) );
    float len = length( lamp.xyz ), fall = mix( 95.0 / ( len * len + 22.0 ), 1.0, lamp.w ); vec3 L = lamp.xyz / len, amber = mix( vec3( 1.0, 0.60, 0.27 ), vec3( 1.0, 0.72, 0.42 ), lamp.w );
    vec3 lit = vec3( 0.050, 0.055, 0.088 ) * ( 0.65 + 0.5 * N.y ) + amber * fall * max( dot( N, L ) * 0.8 + 0.2, 0.0 ) * 0.6 + neon * 0.5, sky = haze( vec3( r.x, abs( r.y ), r.z ) ) * 2.4 + neon * ( 0.5 + 0.7 * smoothstep( 0.6, 0.0, abs( r.y ) ) ) + amber * fall * ( 0.10 + 1.6 * pow( max( dot( r, L ), 0.0 ), 24.0 ) );
    vec3 k = a * lit * ( 1.0 - 0.7 * met ) + sky * mix( vec3( 0.05 * ( 1.0 - s.x ) ), a, met );
    if ( abs( kind - 4.0 ) < 0.1 ) k += vec3( 1.0, 0.16, 0.02 ) * car.y * ( 0.6 + 0.4 * q ) * 1.6;
    rel = car.z; gl_FragColor = vec4( air( k, w ), 1.0 );
  }`

export const FRAG = `uniform sampler2D uPlate; uniform vec3 uCoat, uSheen, uSecond, uSigns, uUnder; uniform vec4 uLamp; uniform float uBrake, uStyle, uNitro, uHeat, uWet, uKeep; varying vec3 w, n, c, s, o, no, eo; varying vec2 u; varying float kind;
  ${AROUND}
  float seg( vec2 p, vec2 a, vec2 b ) { vec2 q = p - a, e = b - a; return length( q - e * clamp( dot( q, e ) / dot( e, e ), 0.0, 1.0 ) ); }
  float slab( vec2 p, vec2 m, vec2 h, float r ) { vec2 q = abs( p - m ) - h + r; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r; }
  float on( float d, float px ) { return smoothstep( px, -px, d ); }
  void main() { if ( uKeep > -0.5 ) melt( w );
    vec3 N = normalize( n ), E = cameraPosition - w; float dist = length( E ); E /= dist; bool back = dot( N, E ) < -0.03, coat = abs( kind - 1.0 ) < 0.2, cab = abs( kind - 3.0 ) < 0.2; if ( dot( N, E ) < 0.0 ) N = -N; rel = uKeep;
    vec3 a = c, tint = uCoat, glow = c * s.z * ( abs( kind - 2.0 ) < 0.2 ? uBrake : 1.0 ); float rough = s.x, met = s.y, clear = 0.0, shut = 1.0, px = max( length( fwidth( o ) ) * 0.6, 0.0008 ), Z = abs( o.z );
    if ( abs( kind - 6.0 ) < 0.2 ) a = uSecond;
    if ( abs( kind - 5.0 ) < 0.2 ) { a = vec3( 0.004 ); glow = mix( vec3( 1.0, 0.18, 0.03 ) * uHeat, vec3( 0.35, 0.75, 1.0 ) * 5.0, uNitro ); }
    if ( coat ) {
      vec2 q = vec2( o.x - ( o.x > 0.0 ? ${AXLES[0].toFixed(2)} : ${AXLES[1].toFixed(2)} ), o.y - ${WHEEL} ); float arch = length( q );
      if ( Z > 0.60 && arch < ${ARCH.toFixed(3)} && o.y > 0.0 && abs( o.x ) < 1.85 ) discard;
      if ( back ) { gl_FragColor = vec4( air( vec3( 0.003 ), w ), 1.0 ); return; }
      a = tint; clear = 1.0; vec2 f = vec2( Z, o.y ); bool side = abs( no.z ) > 0.62, rear = no.x < -0.35 && o.x < -1.5, nose_ = no.x > 0.22 && o.x > 1.5;
      // two broad lines, or a dark half, in the second colour
      if ( uStyle > 0.5 && uStyle < 1.5 ) a = mix( a, uSecond, on( abs( o.y - 0.30 - 0.05 * o.x ) - 0.018, px ) * step( 0.6, abs( no.z ) ) );
      else if ( uStyle > 1.5 && uStyle < 2.5 ) a = mix( a, uSecond, on( abs( Z - 0.20 ) - 0.105, px ) * step( abs( no.z ), 0.75 ) );
      else if ( uStyle > 2.5 && uStyle < 3.5 ) a = mix( a, uSecond, on( o.y - 0.46 - 0.10 * smoothstep( -1.0, 1.6, o.x ), px ) );
      else if ( uStyle > 3.5 ) { float k = o.x * 0.9 + o.y * 1.7; a = mix( a, uSecond, on( abs( abs( k - 0.35 ) - 0.16 ) - 0.07, px ) * step( 0.55, abs( no.z ) ) ); }
      // black below, all the way round
      float low = 0.215 + 0.055 * smoothstep( 1.55, 2.0, o.x ) + 0.165 * smoothstep( -1.75, -2.05, o.x ), dark = on( o.y - low, px );
      // the gaps between the panels, and the light that falls on their edge
      if ( dist < 22.0 ) { float d = 1.0; if ( side ) { float fr = o.x - 0.80 + ( o.y - 0.3 ) * 0.10, re = o.x + 0.46 + ( o.y - 0.3 ) * 0.22; d = min( max( abs( fr ), o.y - 0.90 ), abs( re ) ); d = min( d, max( abs( o.y - 0.245 ), max( fr, -re ) ) ); d = max( d, 0.235 - o.y ); d = min( d, abs( slab( o.xy, vec2( -0.27, 0.70 ), vec2( 0.075, 0.013 ), 0.013 ) ) ); }
        if ( no.y > 0.35 && o.x > 0.9 ) d = min( abs( Z - 0.615 + 0.07 * ( o.x - 0.9 ) ), abs( o.x - 1.93 + Z * Z * 0.34 ) ); if ( no.y > 0.35 && o.x < -1.70 ) d = min( abs( Z - 0.60 ), abs( o.x + 1.74 ) + step( 0.60, Z ) ); if ( no.x < -0.35 && o.x < -1.7 ) d = min( d, max( abs( Z - 0.60 ), abs( o.y - 0.72 ) - 0.12 ) );
        shut = 1.0 - 0.9 * smoothstep( 0.0065 + px, 0.0015, d ) * smoothstep( 22.0, 9.0, dist ); }
      // behind the door the air goes in
      if ( side && uStyle < 1.5 ) { vec2 p = o.xy - vec2( -0.72, 0.62 ); p.x += p.y * 0.55; float d = slab( p, vec2( 0.0 ), vec2( 0.085, 0.095 ), 0.03 ); dark = max( dark, on( d, px ) ); }
      if ( no.y > 0.6 && uStyle < 2.5 ) { float d = slab( vec2( Z, o.x + Z * 0.35 ), vec2( 0.34, 1.42 ), vec2( 0.09, 0.035 ), 0.02 ); dark = max( dark, on( d, px ) ); }
      float mesh = 0.0; vec3 add = vec3( 0.0 );
      if ( nose_ ) {
        float top = uStyle < 0.5 ? 0.0 : uStyle < 1.5 ? -0.10 : uStyle < 2.5 ? 0.085 : uStyle < 3.5 ? 0.13 : 0.10;
        float d = min( slab( f, vec2( 0.0, 0.315 ), vec2( 0.50, 0.075 ), 0.05 ), slab( vec2( f.x + ( f.y - 0.33 ) * 0.4, f.y ), vec2( 0.70, 0.325 ), vec2( 0.085, 0.085 ), 0.04 ) ); if ( uStyle > 1.5 ) d = min( d, slab( f, vec2( 0.0, 0.50 + top * 0.6 ), vec2( 0.42, 0.055 ), 0.03 ) );
        dark = max( dark, on( d, px ) ); mesh = on( d, px );
        // lamps: smoked glass with a blade of light at its edge and two round lenses in it
        float lens = 1.0, blade = 1.0, eyes = 1.0;
        if ( uStyle < 1.5 ) { vec2 A = vec2( 0.42, 0.535 + top ), B = vec2( 0.80, 0.635 + top ); lens = seg( f, A, B ) - 0.036; blade = min( seg( f, A + vec2( 0.0, -0.022 ), B + vec2( 0.02, -0.022 ) ), seg( f, B + vec2( 0.02, -0.022 ), B + vec2( -0.03, 0.026 ) ) ) - 0.0055; eyes = min( length( f - mix( A, B, 0.40 ) - vec2( 0.0, 0.006 ) ), length( f - mix( A, B, 0.72 ) - vec2( 0.0, 0.006 ) ) ) - 0.020; }
        else if ( uStyle < 2.5 ) { vec2 m = vec2( 0.665, 0.60 ); float l = length( ( f - m ) * vec2( 1.0, 1.25 ) ); lens = l - 0.088; blade = abs( l - 0.072 ) - 0.0055; eyes = length( f - m ) - 0.026; }
        else { vec2 m = vec2( 0.625, 0.545 + top ); lens = slab( f, m, vec2( 0.155, 0.052 ), 0.02 ); blade = abs( slab( f, m, vec2( 0.140, 0.038 ), 0.014 ) ) - 0.0045; eyes = min( length( f - m - vec2( 0.055, 0.0 ) ), length( f - m + vec2( 0.055, 0.0 ) ) ) - 0.022; }
        float g = on( lens, px ); a = mix( a, vec3( 0.006 ), g ); met = mix( met, 0.0, g ); dark = mix( dark, 0.0, g ); shut = mix( shut, 1.0, g ); add += vec3( 0.86, 0.94, 1.0 ) * ( on( blade, px ) * 4.5 + on( eyes, px ) * 7.0 + 0.10 * exp( -max( eyes, 0.0 ) * 30.0 ) ) * g;
      }
      if ( rear ) {
        // a black band with the lamps in it, a place for the plate, a grille below
        float m = uStyle < 0.5 ? 0.775 : uStyle < 1.5 ? 0.765 : uStyle < 2.5 ? 0.715 : uStyle < 3.5 ? 0.765 : 0.800, h_ = uStyle > 2.5 ? 0.075 : 0.058, W = uStyle > 1.5 && uStyle < 2.5 ? 0.70 : 0.80, d = slab( f, vec2( 0.0, m ), vec2( W, h_ ), 0.035 ), g = on( d, px ); a = mix( a, vec3( 0.006 ), g ); met = mix( met, 0.0, g ); shut = mix( shut, 1.0, g );
        float bar = 1.0, body_ = 1.0;
        if ( uStyle < 0.5 ) { bar = min( abs( slab( f, vec2( 0.605, m ), vec2( 0.165, 0.036 ), 0.022 ) ) - 0.0062, max( abs( f.y - m ) - 0.0045, f.x - 0.44 ) ); body_ = slab( f, vec2( 0.605, m ), vec2( 0.155, 0.026 ), 0.016 ); }
        else if ( uStyle < 1.5 ) { bar = min( max( abs( f.y - m ) - 0.0085, f.x - 0.76 ), seg( f, vec2( 0.76, m ), vec2( 0.70, m - 0.045 ) ) - 0.008 ); body_ = bar - 0.012; }
        else if ( uStyle < 2.5 ) { float l = min( length( f - vec2( 0.585, m ) ), length( f - vec2( 0.44, m ) ) ); bar = abs( l - 0.038 ) - 0.0065; body_ = l - 0.030; }
        else if ( uStyle < 3.5 ) { bar = abs( slab( f, vec2( 0.60, m ), vec2( 0.17, 0.050 ), 0.012 ) ) - 0.007; body_ = max( slab( f, vec2( 0.60, m ), vec2( 0.155, 0.036 ), 0.006 ), 0.006 - abs( fract( f.x * 9.5 ) - 0.5 ) * 0.1 ); }
        else { bar = min( seg( f, vec2( 0.44, m + 0.02 ), vec2( 0.76, m + 0.045 ) ), seg( f, vec2( 0.76, m + 0.045 ), vec2( 0.74, m - 0.045 ) ) ) - 0.009; body_ = slab( f, vec2( 0.63, m ), vec2( 0.10, 0.030 ), 0.01 ); }
        float ribs = 0.6 + 0.4 * smoothstep( 0.15, 0.35, abs( fract( f.x * 46.0 ) - 0.5 ) ); add += vec3( 1.0, 0.030, 0.012 ) * ( on( bar, px ) * ( 1.5 + 2.6 * uBrake ) + on( body_, px ) * ribs * ( 0.14 + 1.9 * uBrake * uBrake ) ) * g + vec3( 1.0, 0.03, 0.01 ) * 0.045 * exp( -max( min( bar, body_ ), 0.0 ) * 26.0 ) * g;
        float plate = slab( f, vec2( 0.0, 0.535 ), vec2( 0.30, 0.080 ), 0.03 ); dark = max( dark, on( plate, px ) ); float card = slab( f, vec2( 0.0, 0.530 ), vec2( 0.235, 0.050 ), 0.006 ); if ( card < 0.0 ) { a = texture2D( uPlate, vec2( o.z / 0.47 + 0.5, ( uStyle + 0.5 + ( o.y - 0.530 ) / 0.100 ) / 5.0 ) ).rgb; met = 0.0; clear = 0.4; dark = 0.0; add += a * 0.16; }
        float air_ = slab( f, vec2( 0.0, 0.345 ), vec2( 0.70, 0.075 ), 0.03 ); dark = max( dark, on( air_, px ) );
      }
      if ( mesh > 0.0 && dist < 14.0 ) { vec2 g = o.zy * vec2( 34.0, 40.0 ); g.x += mod( floor( g.y ), 2.0 ) * 0.5; vec2 e = abs( fract( g ) - 0.5 ); a = mix( a, vec3( 0.05 ) * smoothstep( 0.30, 0.46, max( e.x, e.y ) ), 0.0 ); }
      a = mix( a, vec3( 0.011 ), dark ); met = mix( met, 0.0, dark ); rough = mix( rough, 0.42, dark ); clear = mix( clear, 0.25, dark ); glow += add;
      // in the hollow over the wheel and low down it is darker
      shut *= smoothstep( ${(ARCH - 0.02).toFixed(3)}, ${(ARCH + 0.06).toFixed(3)}, Z > 0.6 ? arch : 1.0 ) * 0.5 + 0.5; shut *= 0.40 + 0.60 * smoothstep( 0.10, 0.50, o.y );
    }
    float glass = 0.0;
    if ( cab ) { // one skin: windows between roof, pillars and waist
      float x = u.x, h = u.y, up = u.y; float lead = uStyle > 2.5 ? 0.10 : uStyle < 0.5 ? -0.05 : 0.0, sidew = max( abs( h - 0.31 ) - 0.235, max( x - ( uStyle > 1.5 && uStyle < 2.5 ? 0.55 : uStyle < 1.5 && uStyle > 0.5 ? 1.15 : 0.95 ), ( uStyle > 3.5 ? -1.45 : -0.98 + lead ) + ( h - 0.1 ) * 0.5 - x ) ), front_ = max( 0.655 - h, ( uStyle > 1.5 && uStyle < 2.5 ? 0.0 : uStyle > 0.5 && uStyle < 1.5 ? 0.42 : 0.28 ) - x ), rear_ = max( 0.655 - h, x + ( uStyle > 3.5 ? 1.42 : uStyle > 2.5 ? 0.88 : 0.70 ) );
      float q = min( min( sidew, front_ ), rear_ ), e = max( fwidth( h ) + fwidth( x ) * 0.5, 0.002 ); glass = on( q, e ); float rim = on( q - 0.018, e ) - glass; a = mix( uStyle > 2.5 ? uCoat : mix( uCoat, vec3( 0.008 ), smoothstep( 0.70, 0.74, h ) * step( -0.9, x ) ), vec3( 0.006 ), clamp( rim, 0.0, 1.0 ) ); met = 0.6 * ( 1.0 - rim ); clear = 1.0; rough = 0.2;
      a = mix( a, vec3( 0.006 ), on( abs( x + 0.36 ) - 0.022, e ) * step( h, 0.56 ) * glass ); glass *= 1.0 - on( abs( x + 0.36 ) - 0.022, e ) * step( h, 0.56 );
      if ( glass > 0.0 ) { // through it: the backs of two seats, a helmet, the light of the dials and the road beyond
        vec3 d = normalize( o - eo ); float k = ( -0.42 - o.x ) / ( abs( d.x ) > 1e-3 ? d.x : 1e-3 ); vec3 p = o + d * max( k, 0.0 ), in_ = vec3( 0.0035, 0.004, 0.006 ); float seat = min( slab( vec2( abs( p.z ), p.y ), vec2( 0.36, 0.76 ), vec2( 0.20, 0.24 ), 0.09 ), slab( vec2( abs( p.z ), p.y ), vec2( 0.36, 1.02 ), vec2( 0.095, 0.075 ), 0.05 ) ); float man = min( length( ( p.zy - vec2( 0.36, 1.03 ) ) * vec2( 1.0, 0.9 ) ) - 0.115, 1.0 );
        float dash = ( 0.62 - o.x ) / ( abs( d.x ) > 1e-3 ? d.x : 1e-3 ); vec3 b = o + d * max( dash, 0.0 ); in_ += dash > 0.0 ? vec3( 0.05, 0.16, 0.22 ) * exp( -8.0 * length( b.zy - vec2( 0.36, 0.86 ) ) ) + vec3( 0.12, 0.05, 0.02 ) * exp( -14.0 * length( b.zy - vec2( 0.0, 0.82 ) ) ) : vec3( 0.0 );
        if ( eo.x < -1.0 && d.x > 0.3 ) in_ += around( w, normalize( w - cameraPosition ), 4.0 ) * 0.10 * smoothstep( 0.78, 0.98, b.y ); // from behind one sees out in front
        if ( k > 0.0 ) in_ = mix( in_, vec3( 0.0022 ) + vec3( 0.010, 0.016, 0.022 ) * smoothstep( -0.05, 0.0, min( seat, man ) ), on( min( seat, man ), 0.012 ) ); a = mix( a, in_, glass ); }
    }
    // the rain: beads that stand, larger ones that let go and run back, drawn long by the wind
    if ( ( coat || cab ) && uWet > 0.01 && dist < 15.0 ) {
      bool flat_ = abs( no.y ) > 0.55; vec2 g = flat_ ? vec2( o.x, o.z ) : abs( no.x ) > 0.6 ? vec2( o.y, o.z ) : vec2( o.x + o.y * 0.35, o.y ); float fine = smoothstep( 15.0, 5.0, dist ) * uWet; vec2 push = vec2( 0.0 );
      { vec2 k = g * vec2( 58.0, 66.0 ), id = floor( k ), q = fract( k ) - 0.5 - ( vec2( h2( id + 7.0 ), h2( id + 13.0 ) ) - 0.5 ) * 0.5; float b = h2( id ), l = length( q ) / ( 0.10 + 0.24 * b ); push += q * 2.6 * step( l, 1.0 ) * step( 0.42, b ) * smoothstep( 0.42, 0.12, fwidth( k.x ) + fwidth( k.y ) ); }
      { vec2 k = g * vec2( 5.0, 40.0 ); k.x += t * ( 0.5 + 1.6 * h1( floor( k.y ) ) ) * ( flat_ ? 1.6 : 1.0 ); vec2 id = floor( k ), q = fract( k ) - 0.5; q.y += 0.18 * sin( k.x * 5.0 + id.y ); float b = h2( id + 3.0 ), l = length( q * vec2( 1.5, 3.2 ) ); push += vec2( 0.2 * q.x, q.y * 3.0 ) * smoothstep( 0.7, 0.3, l ) * step( 0.62, b ) * smoothstep( 0.8, 0.3, fwidth( k.y ) ); }
      vec3 X = normalize( cross( N, vec3( 0.01, 1.0, 0.02 ) ) ), Y = cross( X, N ); N = normalize( N + ( X * push.x + Y * push.y ) * fine * 0.55 ); }
    vec3 r = reflect( -E, N ); float ndv = max( dot( N, E ), 0.0 ), len = length( uLamp.xyz ), fall = mix( 95.0 / ( len * len + 22.0 ), 0.55, uLamp.w ); vec3 L = uLamp.xyz / len, amber = mix( vec3( 1.0, 0.60, 0.27 ), vec3( 1.0, 0.72, 0.42 ), uLamp.w );
    vec3 all = around( w, N, 5.5 ), lit = all * 0.8 + vec3( 0.022, 0.026, 0.042 ) + amber * fall * max( dot( N, L ) * 0.85 + 0.15, 0.0 ) * 0.75 + uSigns * ( 0.40 + 0.3 * N.y );
    // the underglow comes back from the road
    lit += uUnder * smoothstep( 0.55, 0.10, o.y ) * ( 0.10 + 0.25 * max( -N.y, 0.0 ) + 0.14 * abs( N.z ) );
    float facing = pow( 1.0 - ndv, 3.0 ), f = 0.045 + 0.955 * pow( 1.0 - ndv, 5.0 ); vec3 deep = mix( a, a * 0.35 + uSheen * 0.65, coat ? 0.55 * facing * met : 0.0 );
    vec3 q = deep * lit * ( 1.0 - 0.68 * met );
    if ( met > 0.05 ) { // the flakes: each a speck of mirror under the paint, tilted its own way
      vec3 m = around( w, r, 3.4 ); q += deep * ( m * 1.5 + amber * fall * 1.3 * pow( max( dot( r, L ), 0.0 ), 9.0 ) + uSigns * 0.55 ) * met;
      if ( coat && dist < 9.0 ) { vec3 k = floor( o * 700.0 ); float h = h2( k.xy + k.z * 17.0 ); vec3 tilt = normalize( N + ( vec3( h, h1( h * 91.7 ), h1( h * 37.1 ) ) - 0.5 ) * 0.9 ); q += ( uSheen + 0.4 ) * pow( max( dot( reflect( -E, tilt ), L ), 0.0 ), 60.0 ) * fall * 1.3 * met * step( 0.6, h ) * smoothstep( 7.0, 2.0, dist ); } }
    vec3 m = around( w, r, rough < 0.3 ? 0.4 : 3.0 ) * ( cab ? 1.25 : 1.1 ) + amber * fall * ( pow( max( dot( r, L ), 0.0 ), 420.0 ) * 16.0 + pow( max( dot( r, L ), 0.0 ), 40.0 ) * 0.35 ) * ( 1.0 - uLamp.w );
    // under a roof the lamps come by one after another
    if ( uLamp.w > 0.0 && r.y > 0.05 ) { float far = 6.6 / r.y, along = dot( w.xz + r.xz * far, uRun.xy ), across = dot( r.xz * far, vec2( -uRun.y, uRun.x ) ) + uRun.z; m += amber * 5.0 * uLamp.w * smoothstep( 0.30, 0.42, abs( fract( along / 9.0 ) - 0.5 ) ) * smoothstep( 0.55, 0.25, abs( abs( across ) - 3.9 ) ); }
    float sheen = coat ? mix( f, max( f, 0.17 + 0.80 * facing ), clear ) : cab ? max( f, 0.085 ) : mix( f * ( 1.0 - rough ), 1.0, met * 0.0 );
    q += m * ( clear > 0.0 ? sheen * clear : sheen ) ; if ( ! coat && ! cab && met > 0.05 ) q += m * a * met * 0.8;
    q *= shut; q += glow;
    gl_FragColor = vec4( air( q, w ), 1.0 );
  }`
