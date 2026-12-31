import { DAYLIGHT, NOISE, WETTING } from './where'

/** How the ground looks from close by, wherever its heights and kerbs come from: slabs along the kerb, asphalt, grass, yellow lines, and wet after
 * rain. `head` says where to look: `vec2 spot( vec2 p )` a place in the picture of kerbs, `float floor_( vec2 p )` how high the ground is,
 * `vec3 photo( vec2 p, float wide )` the picture from the air, blurred over so many metres, `bool gone( vec3 w )` what somebody else draws, and
 * LAWN, how much green in the picture of kerbs is all grass. With PAINTED it is only what is painted on the road (`mark`, paint.ts), with DECK the road
 * of a bridge: `deck_` says how far inside its edge a spot is. */
export const paving = (head: string) => `uniform mat4 uLook; uniform sampler2D uKerb, uGround, uMirror; uniform float uWet, uLevel; uniform vec2 uTurn; uniform mat4 projectionMatrix; varying vec3 w; ${NOISE} ${DAYLIGHT} ${WETTING} ${head}
  void main() {
    if ( gone( w ) ) discard; mat2 turn = mat2( uTurn.x, -uTurn.y, uTurn.y, uTurn.x );
    vec4 k_ = texture2D( uKerb, spot( w.xz ) ); float kerb_ = ( k_.r * 255.0 - 128.0 ) / 24.0;
    #ifdef DECK
    kerb_ = deck_( w.xz ); if ( kerb_ < -0.2 ) discard; k_.g = 0.0; kerb_ = max( kerb_, 0.7 * smoothstep( 0.55, 0.25, w.y - floor_( w.xz ) ) ); // where it comes down to the street it has no edge
    #endif
    vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec3 a = photo( w.xz, 0.0 ), soft = photo( w.xz, 8.0 );
    float px = length( fwidth( w.xz ) ), road = smoothstep( -0.05 - px * 0.5, 0.05 + px * 0.5, kerb_ ), grass = smoothstep( LAWN * 0.3, LAWN * 0.6, k_.g ) * ( 1.0 - road ), near = 1.0 - smoothstep( 8.0, 45.0, dist ), fine = smoothstep( 1.2, 0.2, px );
    vec2 e = vec2( 1.0, 0.0 ); vec3 n = normalize( vec3( floor_( w.xz - e.xy ) - floor_( w.xz + e.xy ), 2.0, floor_( w.xz - e.yx ) - floor_( w.xz + e.yx ) ) );
    vec2 wg = mod( w.xz, 16.0 ); float g1 = grit( wg * 55.0 ), g2 = grit( wg * 23.0 + 7.0 ), g4 = grit( wg * 160.0 ), worn = ns( w.xz * 0.23 ) * 0.6 + ns( w.xz * 1.1 + 5.0 ) * 0.4;
    // paving: the photograph's own shade, evened out, in slabs of 60 cm by 30, along the nearest kerb
    float pale = clamp( dot( soft, vec3( 0.3, 0.59, 0.11 ) ), 0.12, 0.30 ), grey = mix( pale, 0.215, 0.45 );
    vec2 s = w.xz * turn / vec2( 0.6, 0.3 ); s.x += 0.5 * mod( floor( s.y ), 2.0 ); vec2 f = abs( fract( s ) - 0.5 ), fw = fwidth( s ) + 0.012; float joint = max( smoothstep( 0.5 - fw.x * 1.2, 0.5, f.x ), smoothstep( 0.5 - fw.y * 1.6, 0.5, f.y ) ) * smoothstep( 0.30, 0.06, px );
    vec3 tone = mix( vec3( 1.06, 1.0, 0.92 ), vec3( 1.12, 0.94, 0.82 ), step( 0.8, h2( floor( s / vec2( 2.0, 4.0 ) ) ) ) * 0.5 ), stone = grey * tone * ( 1.0 - joint * 0.36 ) * ( 0.90 + 0.2 * h2( floor( s ) ) * fine ) * ( 0.84 + 0.32 * worn ) * ( 1.0 + near * ( ( g1 - 0.5 ) * 0.22 + ( g4 - 0.5 ) * 0.28 ) );
    // asphalt: darker where the wheels go, patched here and there
    vec2 p = floor( w.xz * turn / vec2( 7.0, 2.6 ) ); float patch_ = step( 0.86, h2( p + 3.0 ) ) * step( 0.6, kerb_ ), tar_ = mix( 1.0, clamp( pale / 0.16, 0.6, 1.5 ), 0.14 ) * ( 0.84 + 0.30 * worn ) * mix( 1.0, 0.78, patch_ ); // the same asphalt as on the harbour front
    vec3 tar = vec3( 0.112, 0.108, 0.102 ) * tar_ * ( 1.0 + near * ( ( g4 - 0.5 ) * 0.62 + ( g1 - 0.5 ) * 0.30 ) ) + near * vec3( 0.030 ) * step( 0.93, g4 );
    vec3 lawn = mix( a, vec3( 0.075, 0.13, 0.035 ), 0.5 ) * ( 0.72 + 0.6 * mix( 0.5, g2 * 0.5 + g4 * 0.5, near ) );
    #ifdef WOODS
    { float wood = smoothstep( 0.76, 0.94, k_.g ), big = ns( w.xz * 0.17 ), mid = ns( w.xz * 0.43 + 7.0 ); n = normalize( n + wood * vec3( ns( w.xz * 0.5 ) - 0.5, 0.0, ns( w.xz * 0.5 + 9.0 ) - 0.5 ) * 1.6 ); lawn = mix( lawn, mix( a, vec3( 0.045, 0.075, 0.026 ), 0.55 ) * ( 0.45 + 0.75 * big + 0.55 * mid ), wood ); }
    #endif
    float line = smoothstep( 0.05 + px * 0.6, 0.02, min( abs( kerb_ - 0.36 ), abs( kerb_ - 0.58 ) ) ) * min( 1.0, 0.09 / max( px, 0.001 ) ) * step( 0.30, ns( w.xz * 0.021 ) );
    #ifdef DECK
    line = 0.0;
    #endif
    vec3 c = mix( mix( stone, lawn, grass ), tar, road ); c = mix( c, vec3( 0.40, 0.29, 0.05 ) * ( 0.75 + 0.4 * worn ), line * 0.85 );
    float kerb = smoothstep( -0.30 - px * 0.4, -0.26, kerb_ ) * smoothstep( 0.03 + px * 0.4, -0.01, kerb_ ); c = mix( c, vec3( 0.29, 0.28, 0.26 ) * ( 0.8 + 0.3 * g1 ), kerb * 0.85 * fine ); c *= 1.0 - 0.45 * smoothstep( 0.0, 0.05, kerb_ ) * smoothstep( 0.35, 0.05, kerb_ ) * fine;
    float much = 1.0;
    #ifdef PAINTED
    { vec4 v = mark( w.xz, dist, near, g1, g4 ); if ( v.a < 0.004 ) discard; c = v.rgb * ( 0.84 + 0.16 * tar_ ); much = v.a; }
    #endif
    n = normalize( n + near * vec3( g1 - 0.5, 0.0, g2 - 0.5 ) * mix( 0.12, 0.35, grass ) );
    vec3 o = c * ( light( w, n ) + vec3( 0.155, 0.140, 0.124 ) * ( 1.0 - smoothstep( 0.0, 0.6, uDusk ) ) ); // and what the houses throw back at each other
    float dip = dips( w.xz ), soak = soaked( w.xz, dip, near ), damp = mix( min( uWet, 0.6 * smoothstep( 0.25, 0.8, uDusk ) ), 1.0, soak ), pud = damp * ( 1.0 - grass ) * pool( dip + road * 0.06, soak ), film = damp * mix( 0.42, 0.6, soak ) * ( 1.0 - grass );
    if ( damp > 0.01 ) {
      o *= 1.0 - ( 0.42 + 0.16 * soak ) * max( film, pud ); float fr = 0.03 + 0.97 * pow( 1.0 - max( E.y, 0.0 ), 5.0 );
      vec4 c4 = uLook * vec4( w, 1.0 ); vec2 v = c4.xy / c4.w * 0.5 + 0.5; v.x = 1.0 - v.x; v += ( vec2( g1, g2 ) - 0.5 ) * mix( 0.05, 0.006, pud ) / ( 1.0 + dist * 0.03 );
      float wake; v += ripples( w.xz, dist, pud, soak, wake ); float lod = mix( 3.2, 0.4, pud );
      vec3 m = textureLod( uMirror, clamp( v, 0.002, 0.998 ), lod ).rgb * 0.4 + textureLod( uMirror, clamp( v + vec2( 0.0, 0.03 ), 0.002, 0.998 ), lod + 1.0 ).rgb * 0.3 + textureLod( uMirror, clamp( v - vec2( 0.0, 0.03 ), 0.002, 0.998 ), lod + 1.0 ).rgb * 0.3;
      o += min( m, vec3( 5.0 ) ) * fr * mix( film * 0.9, 0.95, pud ) * smoothstep( 1.8, 0.5, abs( w.y - uLevel ) ); o *= 1.0 + 0.5 * wake;
    }
    gl_FragColor = vec4( air( o, w ), much );
  }`
