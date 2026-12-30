/** How skin, hair and cloth take the light, in the words of the graphics card. Every head came with the same sheet, so lips, chin
 * and cheeks are at the same spot on all of them, and one person can be told from the next by what is painted there. */

/** Things worked out from where on the sheet of the head a dot is. `dx` from the middle, `v` down from the top. */
export const FACE = `
  float bell_( vec2 p, vec2 at, vec2 r ) { vec2 d = ( p - at ) / r; return exp( - dot( d, d ) ); }
  float dice_( float a, float b ) { return fract( sin( a * 91.7 + b * 37.3 ) * 4375.5 ); }
  float speck_( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); vec4 h = fract( sin( vec4( dot( i, vec2( 12.99, 78.23 ) ), dot( i + vec2( 1, 0 ), vec2( 12.99, 78.23 ) ), dot( i + vec2( 0, 1 ), vec2( 12.99, 78.23 ) ), dot( i + 1.0, vec2( 12.99, 78.23 ) ) ) ) * 43758.55 ); return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y ); }
  // face_: which one of them ( 0 is nobody in particular ), build, -1 pale to 1 brown, and less than nothing for a woman
  vec3 painted( vec3 c, vec2 uv, vec4 face_, float near, out float lips ) {
    vec2 p = vec2( abs( uv.x - 0.5 ), uv.y ); float woman = step( face_.w, 0.0 ), s = face_.x;
    lips = smoothstep( 1.25, 0.7, length( ( p - vec2( 0.0, 0.402 ) ) / vec2( 0.062, 0.019 ) ) );
    if ( s <= 0.0 || uv.y > 0.58 ) return c;
    vec3 rosy = vec3( 1.06, 0.93, 0.90 );
    c *= mix( vec3( 1.0 ), rosy, ( bell_( p, vec2( 0.10, 0.345 ), vec2( 0.05, 0.035 ) ) + 0.7 * bell_( p, vec2( 0.0, 0.345 ), vec2( 0.02, 0.02 ) ) ) * ( 0.3 + 0.9 * dice_( s, 1.0 ) ) );
    // lipstick on some, and pale lips on others
    float red = woman * step( 0.45, dice_( s, 2.0 ) ); vec3 tint = mix( vec3( 0.95, 0.80, 0.80 ), mix( vec3( 1.02, 0.42, 0.42 ), vec3( 0.98, 0.62, 0.60 ), dice_( s, 3.0 ) ), red ); c *= mix( vec3( 1.0 ), tint, lips * 0.85 );
    // a shaven chin is never quite clean
    float jaw = smoothstep( 0.40, 0.43, uv.y ) * smoothstep( 0.55, 0.50, uv.y ) * smoothstep( 0.21, 0.15, p.x ) + bell_( p, vec2( 0.0, 0.375 ), vec2( 0.055, 0.010 ) );
    float beard = ( 1.0 - woman ) * step( 0.0, abs( face_.w ) - 0.5 ) * jaw * ( 1.0 - lips ) * ( 0.12 + 0.42 * pow( dice_( s, 4.0 ), 3.0 ) );
    c = mix( c, c * vec3( 0.52, 0.54, 0.60 ), beard * ( 0.75 + 0.5 * near * speck_( uv * 900.0 ) ) );
    // tired eyes, heavier or thinner brows, a mole somewhere
    c *= 1.0 - 0.20 * dice_( s, 5.0 ) * bell_( p, vec2( 0.075, 0.312 ), vec2( 0.03, 0.010 ) );
    c *= 1.0 - ( 0.30 * dice_( s, 6.0 ) ) * bell_( p, vec2( 0.082, 0.247 ), vec2( 0.045, 0.010 ) );
    vec2 m = vec2( 0.40 + 0.2 * dice_( s, 7.0 ), 0.33 + 0.12 * dice_( s, 8.0 ) ); c *= 1.0 - 0.6 * step( 0.5, dice_( s, 9.0 ) ) * smoothstep( 0.0032, 0.0016, distance( uv, m ) );
    return c;
  }`

/** Cloth: what is woven into it and printed on it. `q`: where on the body, in heights; `up`: 1 above the waist. */
export const CLOTH = `
  float line_( float x, float wide ) { float w = fwidth( x ) + 1e-5, f = abs( fract( x ) - 0.5 ); return mix( smoothstep( wide * 0.5 + w * 0.5, wide * 0.5 - w * 0.5, 0.5 - f ), wide, smoothstep( 0.35, 0.9, w ) ); }
  vec3 dyed( vec3 c, vec3 q, vec4 legs_, float up, vec3 plain ) { // plain: its colour before folds and shade, which must not decide what goes with it
    float id = floor( legs_.w ), s = fract( legs_.w ); if ( up < 0.5 || id < 1.0 ) return c;
    float l = dot( c, vec3( 0.3, 0.59, 0.11 ) ), arm = smoothstep( 0.105, 0.125, abs( q.x ) ), y = q.y, x = q.x;
    vec3 other = dot( plain, vec3( 0.3, 0.59, 0.11 ) ) > 0.16 ? c * vec3( 0.12, 0.13, 0.17 ) : mix( vec3( 0.55 ), vec3( 0.75, 0.70, 0.60 ), s ) * ( 0.5 + 2.0 * l );
    // down the sleeve instead of down the body, however the arm was held when it was measured
    float along = mix( y, 0.92 - length( vec2( abs( x ) - 0.10, y - 0.92 ) ), arm );
    if ( id < 1.5 ) return mix( c, other, line_( along * mix( 38.0, 78.0, s ), mix( 0.28, 0.5, fract( s * 7.0 ) ) ) );
    if ( id < 2.5 ) return mix( c, mix( c, other, 0.45 ), line_( ( x + q.z * 0.3 ) * 130.0, 0.12 ) * ( 1.0 - arm ) );
    if ( id < 3.5 ) { float n = mix( 60.0, 120.0, s ), a = line_( along * n, 0.45 ), b = line_( ( arm > 0.5 ? q.z : x ) * n, 0.45 ); return c * mix( vec3( 1.0 ), 0.42 + 0.58 * other / max( max( other.r, max( other.g, other.b ) ), 0.05 ), 0.40 * ( a + b ) ); }
    if ( id < 4.5 ) { // a picture on the chest that means nothing: a block, a round, a few lines of print
      if ( q.z < 0.0 || arm > 0.5 ) return c; vec2 p = vec2( x, y - mix( 0.840, 0.865, fract( s * 3.0 ) ) ); float k = floor( fract( s * 5.0 ) * 4.0 ), e = fwidth( x ) + 1e-4, on;
      if ( k < 1.0 ) on = smoothstep( 0.036 + e, 0.036 - e, length( p ) ) * ( 1.0 - 0.85 * line_( p.y * 90.0, 0.35 ) * step( p.y, 0.004 ) );
      else if ( k < 2.0 ) on = smoothstep( 0.040 + e, 0.040 - e, abs( p.x ) ) * smoothstep( 0.026 + e, 0.026 - e, abs( p.y ) ) * ( 1.0 - smoothstep( 0.014 + e, 0.014 - e, length( p - vec2( 0.012, 0.004 ) ) ) );
      else if ( k < 3.0 ) { float r = floor( p.y * 95.0 + 2.0 ), w = 0.018 + 0.024 * fract( sin( r * 12.7 + s * 90.0 ) * 43.7 ); on = step( 0.0, r ) * step( r, 3.0 ) * smoothstep( w + e, w - e, abs( p.x ) ) * line_( p.y * 95.0 + 0.5, 0.55 ) * ( 0.6 + 0.4 * step( 0.35, fract( p.x * 160.0 + r * 0.37 ) ) ); }
      else on = smoothstep( 0.004 + e, 0.004 - e, abs( abs( p.x ) + abs( p.y ) - 0.034 ) ) + smoothstep( 0.002 + e, 0.002 - e, abs( p.y ) ) * step( abs( p.x ), 0.052 );
      vec3 ink = fract( s * 11.0 ) < 0.6 ? other : 0.5 + 0.5 * cos( 6.283 * ( fract( s * 17.0 ) + vec3( 0.0, 0.33, 0.67 ) ) ); return mix( c, ink * 0.8 * ( 0.4 + l ), clamp( on, 0.0, 1.0 ) * 0.88 );
    }
    if ( id < 5.5 ) return mix( c, other, max( arm, smoothstep( 0.850, 0.854, y ) ) );
    if ( id < 6.5 ) { vec2 g = vec2( ( x + q.z ) * 58.0, along * 58.0 ); g.x += 0.5 * mod( floor( g.y ), 2.0 ); float e = max( fwidth( g.x ), fwidth( g.y ) ); return mix( c, other, 0.8 * smoothstep( 0.2 + e, 0.2 - e, length( fract( g ) - 0.5 ) ) * smoothstep( 0.9, 0.4, e ) ); }
    return c * ( 1.0 - 0.22 * line_( ( x + q.z ) * 150.0, 0.4 ) );
  }`

/** Light that goes into skin and comes out again beside where it went in: past the edge of the shade there is red. And hair, whose
 * shine lies across the strands. Goes after the lamps; wants `skin`, `hair`, `tone`, `gel` and `face`, and is for the many only. */
export const DEEP = `
  #if NUM_POINT_LIGHTS > 0
  if ( face.x > 0.0 && skin + hair > 0.02 ) {
    vec3 in_l = vec3( 0.0 ), sheen_ = vec3( 0.0 ), flow_ = normalize( ( viewMatrix * vec4( 0.0, - 1.0, 0.0, 0.0 ) ).xyz ), across_ = normalize( cross( normal, flow_ ) + 1e-4 ), along_ = cross( across_, normal ), eye_ = normalize( vViewPosition ); float nd_, th_;
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
      getPointLightInfo( pointLights[ i ], geometryPosition, directLight ); nd_ = dot( normal, directLight.direction );
      in_l += directLight.color * max( 0.0, saturate( ( nd_ + 0.42 ) / 1.42 ) * saturate( ( nd_ + 0.42 ) / 1.42 ) - saturate( nd_ ) );
      th_ = dot( normalize( along_ + normal * ( 0.18 * ( tone * 14.0 - 0.6 ) ) ), normalize( directLight.direction + eye_ ) ); sheen_ += directLight.color * pow( max( 0.0, 1.0 - th_ * th_ ), 42.0 ) * smoothstep( - 0.25, 0.35, nd_ );
    }
    #pragma unroll_loop_end
    reflectedLight.directDiffuse += in_l * RECIPROCAL_PI * bare * vec3( 1.0, 0.30, 0.17 ) * skin * 0.9;
    reflectedLight.directSpecular += sheen_ * hair * ( 1.0 - gel ) * ( 0.012 + 0.10 * diffuseColor.rgb ) * seen;
  }
  #endif`
