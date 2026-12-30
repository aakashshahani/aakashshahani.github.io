/** Who has a light on at night. A house is offices or homes. In an office whole floors burn, or stretches of a floor, all of one white. At home
 * it is flat by flat, warm lamps beside cold tubes, some of them dim, and the landings of the stairs make a line from the ground to the roof.
 * Which it is hangs on the number of the house, so that every wall of it agrees. Goes after NOISE; `dice` is that number. */
/** What belongs to the whole house, so that it can be worked out once for each corner of a wall and not for every dot of it. */
export const HOUSE = `
  // four numbers that belong to the house, 0 to 1: how many are in, how wide its flats are, its white, and offices or homes
  vec4 house( float dice ) { return fract( dice * vec4( 0.6180, 0.7549, 0.5698, 0.4142 ) + vec4( 0.37, 0.11, 0.71, 0.53 ) ); }
  // the business districts on both shores have more offices
  float offices( vec4 H, vec2 at ) { vec2 a = ( at - vec2( -1150.0, 1350.0 ) ) / vec2( 750.0, 520.0 ), b = ( at - vec2( 60.0, -20.0 ) ) / vec2( 700.0, 420.0 ); return step( 1.0 - ( 0.16 + 0.50 * max( 1.0 - 0.5 * dot( a, a ), 0.0 ) + 0.24 * max( 1.0 - 0.5 * dot( b, b ), 0.0 ) ), H.w ); }
  `
export const WINDOWS = `
  vec3 bulb( float k ) { return k < 0.44 ? vec3( 1.0, 0.55, 0.23 ) : k < 0.72 ? vec3( 1.0, 0.78, 0.50 ) : vec3( 0.70, 0.87, 1.0 ); }
  vec3 tubes( float k ) { return k < 0.55 ? vec3( 0.80, 0.92, 1.0 ) : vec3( 1.0, 0.82, 0.56 ); }
  // how far the line of the landings is, in bays
  float landing( float x, vec4 H ) { float n = 7.0 + floor( H.z * 6.0 ); return H.x > 0.36 ? abs( mod( x + floor( H.y * 9.0 ), n ) - 0.5 ) : 9.0; }
  // one window: the colour of its light, and in a whether it is on
  vec4 inside( vec2 id, float dice, vec4 H, float office ) {
    vec4 c = vec4( vec3( 0.80, 1.0, 0.86 ) * 0.42, 1.0 );
    if ( office > 0.5 ) { float row = h2( vec2( id.y, dice ) ), r = h2( vec2( floor( ( id.x + floor( row * 40.0 ) ) / ( 3.0 + floor( 8.0 * H.y ) ) ), id.y + dice * 3.7 ) ); c = vec4( tubes( fract( r * 3.0 + H.z ) ) * ( 0.30 + 0.56 * fract( r * 13.7 ) ) * ( 0.8 + 0.4 * h2( id ) ), max( step( 0.84, row ), step( r, 0.08 + 0.50 * H.x ) ) ); }
    else if ( landing( id.x + 0.5, H ) >= 0.5 ) { vec2 flat_ = vec2( floor( id.x * 0.5 ), id.y ); float r = h2( flat_ + dice * 1.7 ), b = h2( id + 21.0 ); c = vec4( bulb( h2( flat_ + dice + 9.0 ) ) * ( 0.22 + 1.15 * b * b ), step( r, 0.22 + 0.32 * H.x ) * step( 0.18, h2( id + 5.0 ) ) ); }
    return c;
  }
  // too small to tell apart: what several of them make together. Floors stay floors and stairs stay lines for as long as they can be seen
  vec4 throng( vec2 g, vec2 px, float dice, vec4 H, float office ) {
    vec2 many = exp2( max( vec2( 0.0 ), ceil( log2( px * 1.5 ) ) ) ), id = floor( g / many ); vec4 c = vec4( 0.0 );
    if ( office > 0.5 ) { float row = h2( vec2( id.y, dice ) ), r = h2( vec2( floor( g.x / max( many.x, 3.0 + floor( 8.0 * H.y ) ) + row * 7.0 ), id.y + dice * 3.7 ) ); c = vec4( tubes( fract( r * 3.0 + H.z ) ), ( 0.10 + 0.55 * H.x ) * mix( 0.30, 1.9, smoothstep( 0.35, 0.95, max( r, row * 1.02 ) ) ) ); }
    else { float w = max( px.x, 1.0 ), line_ = smoothstep( w, 0.0, landing( g.x, H ) ) / w, s = h2( id + dice * 3.1 ), all = h2( vec2( id.x, dice ) );
    c = vec4( mix( bulb( h2( id + dice + 9.0 ) ), vec3( 0.80, 1.0, 0.86 ), line_ ), max( ( 0.10 + 0.16 * H.x ) * ( 0.22 + 2.6 * s * s * s ) * ( 0.6 + 0.8 * all ), 0.30 * line_ ) ); }
    return c;
  }`
/** Looking in through one of them: a flat with its lamp and a cupboard, or an office with rows of lights in the ceiling and desks below. Found by following
 * the line of sight into a box. `q` is where in the pane, `cell` its size in metres, `dir` the way in: along the wall, up, and inwards. */
export const CHAMBER = `
  float chamber( vec2 q, vec2 cell, vec3 dir, vec2 id, float office ) {
    vec3 at = vec3( q * cell, 0.0 ), way = step( vec3( 0.0 ), dir ), box = vec3( cell.x, cell.y - 0.35, office > 0.5 ? 7.5 : 3.2 + 2.0 * h2( id + 51.0 ) ); at.y = min( at.y, box.y - 0.02 );
    vec3 hit = ( way * box - at ) / ( dir + ( way - 0.5 ) * 1e-4 ); if ( office > 0.5 ) hit.x = 1e3; float d = min( hit.x, min( hit.y, hit.z ) ); vec3 p = at + dir * d; float v = 0.0;
    if ( office > 0.5 ) { vec2 g = vec2( p.x + id.x * cell.x, p.z ); if ( d == hit.y ) { vec2 f = abs( fract( g / vec2( 2.4, 1.9 ) ) - 0.5 ); v = dir.y < 0.0 ? 0.32 + 0.38 * h2( floor( g / vec2( 1.7, 1.3 ) ) ) : 0.50 + 1.9 * step( f.x, 0.34 ) * step( f.y, 0.10 ); } else v = p.y < 1.2 ? 0.38 + 0.2 * h2( floor( g / 1.7 ) ) : 0.74; }
    else { float lamp = length( ( p - vec3( cell.x * 0.5, box.y - 0.25, box.z * 0.5 ) ) * vec3( 1.0, 0.7, 0.8 ) ); v = 0.95 / ( 0.5 + lamp * lamp * 0.42 );
    if ( d == hit.y ) v = dir.y > 0.0 ? mix( 0.8, 3.0, smoothstep( 0.34, 0.26, length( p.xz - vec2( cell.x, box.z ) * 0.5 ) ) ) : v * 0.45;
    else if ( d == hit.x ) v *= 0.8;
    else { float wide = 0.5 + 1.2 * h2( id + 61.0 ), x = 0.3 + 0.9 * h2( id + 63.0 ); v *= ( p.x > x && p.x < x + wide && p.y < 0.9 + 1.3 * step( 0.5, h2( id + 67.0 ) ) ? 0.34 : p.y > 1.45 && p.y < 2.05 && abs( p.x - x - wide * 0.5 ) < 0.35 ? 0.6 : 1.0 ); } }
    return v;
  }`
