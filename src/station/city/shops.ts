import * as THREE from 'three'
import { sign } from '../signs'

/**
 * The ground floors of the streets. From the air they are a smear, so within some fifty metres they are
 * drawn: bays of shop window with a room behind each (found by following the line of sight into a box,
 * which costs no triangles), stone between them, here and there a shutter that is down.
 */

/** name, English, board, ink, and what kind of room is behind: 0 shelves, 1 clothes, 2 tables, 3 white counters */
const TRADES: [string, string, string, string, number][] = [
  ['藥房', 'Dispensary', '#eef4ee', '#0a7a3c', 0], ['便利店', 'Convenience store', '#0c5b46', '#ffffff', 0], ['眼鏡', 'Optical', '#10243f', '#f2f6ff', 3], ['珠寶金行', 'Jewellery', '#5c0d12', '#f3cf7a', 3],
  ['茶餐廳', 'Restaurant', '#b3161c', '#fff3d0', 2], ['麵包西餅', 'Bakery', '#6b3f1c', '#ffe9c2', 2], ['書店', 'Books', '#1d2b25', '#e9e4d2', 0], ['時裝', 'Fashion', '#141414', '#f4f1ea', 1],
  ['鞋店', 'Shoes', '#e9e4da', '#1b1b1b', 1], ['鐘錶', 'Watches', '#0d0f14', '#d9c08a', 3], ['咖啡', 'Coffee', '#2a1c14', '#f3e3c8', 2], ['化妝品', 'Cosmetics', '#f3dfe2', '#7a1f3a', 0],
  ['髮型屋', 'Hair salon', '#26262b', '#ff9db4', 3], ['找換店', 'Money exchange', '#083a78', '#ffe04a', 3], ['花店', 'Flowers', '#24452e', '#fbe9ef', 0], ['海味', 'Dried seafood', '#7a1a12', '#ffd66b', 0],
]
let boards: THREE.Texture | null = null
export const shopSigns = () => (boards ??= sign(1024, 1024, (c) => {
  c.textBaseline = 'middle'
  TRADES.forEach(([zh, en, back, ink], i) => {
    const x = (i % 2) * 512, y = (i >> 1) * 128
    c.fillStyle = back; c.fillRect(x, y, 512, 128); c.fillStyle = ink; c.textAlign = 'center'
    c.font = '700 74px "StationSong", serif'; const a = c.measureText(zh).width, latin = (px: number) => { c.font = `600 ${px}px "StationSans", sans-serif`; return c.measureText(en).width }
    const b = latin(Math.min(34, (34 * (476 - a - 26)) / latin(34))), l = x + 256 - (a + 26 + b) / 2 // a long name is set smaller, inside its own board
    c.textAlign = 'left'; c.fillText(en, l + a + 26, y + 70); c.font = '700 74px "StationSong", serif'; c.fillText(zh, l, y + 66)
  })
}))
const KINDS = TRADES.map((t) => t[4])

export const SHOP_GLSL = `
  uniform sampler2D uBoards;
  float ground_( vec3 p, vec3 n ) { vec2 u = ( p.xz + n.xz * 1.8 - AREA.xy ) / AREA.zw; if ( u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0 ) return -99.0; return textureLod( uLamp, u, 0.0 ).a * 64.0; }
  // somebody standing in there, or a dummy in the window: a head, shoulders and what they wear
  vec4 figure( vec2 q, float k, float px ) {
    float tall_ = 1.58 + 0.2 * h2( vec2( k, 1.0 ) ); q.y *= 1.7 / tall_; float d = length( ( q - vec2( 0.0, 1.57 ) ) / vec2( 0.85, 1.08 ) ) - 0.105; vec3 c = vec3( 0.55, 0.38, 0.28 ); if ( q.y > 1.60 + 0.03 * sin( q.x * 30.0 ) ) c = vec3( 0.03, 0.025, 0.02 );
    float w = q.y > 0.85 ? mix( 0.17, 0.225, smoothstep( 0.9, 1.35, q.y ) ) * smoothstep( 1.50, 1.36, q.y ) : 0.165 - 0.03 * ( 0.85 - q.y ), b = max( abs( q.x ) - w, q.y - 1.46 ); if ( q.y < 0.78 ) b = max( b, 0.018 - abs( q.x ) );
    if ( b < d ) { d = b; float m = h2( vec2( k, 7.0 ) ); c = q.y > 0.86 ? mix( vec3( 0.10, 0.12, 0.17 ), mix( vec3( 0.62, 0.60, 0.56 ), vec3( 0.36, 0.13, 0.12 ), step( 0.7, m ) ), step( 0.4, m ) ) : vec3( 0.05, 0.055, 0.075 ); c *= 0.75 + 0.4 * smoothstep( 0.2, -0.2, abs( q.x ) - 0.1 ); }
    return vec4( c, smoothstep( px, -px, d ) );
  }
  // one bay's room: at is where the glass is looked through, dir which way (across, up, in)
  vec3 room( vec3 at, vec3 dir, float wide, vec2 id, float trade, float style, float px ) {
    float deep = 3.4 + 1.8 * h2( id + 5.0 ), high = 3.05; vec3 inv = 1.0 / ( abs( dir ) + 1e-4 ) * sign( dir + 1e-6 );
    vec3 far = ( vec3( dir.x > 0.0 ? wide : 0.0, dir.y > 0.0 ? high : 0.0, deep ) - at ) * inv; float d = min( far.x, min( far.y, far.z ) ); vec3 p = at + dir * d; float tone = h2( vec2( trade, 11.0 ) ), pp = px * ( 1.0 + d * 0.15 );
    vec3 wall = style < 0.5 ? vec3( 0.66, 0.65, 0.60 ) : style < 1.5 ? vec3( 0.58, 0.54, 0.49 ) : style < 2.5 ? vec3( 0.30, 0.17, 0.10 ) : vec3( 0.68, 0.64, 0.58 ), light_ = style > 1.5 && style < 2.5 ? vec3( 1.0, 0.74, 0.46 ) : style < 0.5 ? vec3( 0.95, 1.0, 0.98 ) : vec3( 1.0, 0.90, 0.74 ), c;
    if ( d == far.y ) {
      if ( dir.y > 0.0 ) { vec2 l = abs( fract( vec2( p.x / wide * 2.0, p.z / 1.3 ) ) - 0.5 ); float on = style < 0.5 ? step( l.x, 0.06 ) * step( l.y, 0.40 ) : smoothstep( 0.10, 0.07, length( l * vec2( 1.4, 1.0 ) ) ); return mix( wall * 0.55, light_ * 4.5, on ); }
      vec2 f = fract( p.xz / vec2( 0.6, style > 0.5 && style < 2.5 ? 0.14 : 0.6 ) ); c = style > 0.5 && style < 2.5 ? vec3( 0.26, 0.16, 0.09 ) : vec3( 0.46, 0.44, 0.40 ); c *= 0.86 + 0.14 * step( 0.04, min( f.x, f.y ) );
    } else {
      bool back = d == far.z; vec2 q = back ? p.xy : p.zy; c = wall;
      if ( style < 0.5 ) { // shelves, full of boxes, bottles and books
        float row = floor( q.y / 0.36 ), off = h2( vec2( row, tone * 40.0 ) ) * 3.0, cell = 0.10 + 0.08 * h2( vec2( row + 2.0, trade ) ), col = floor( q.x / cell + off ), k = h2( vec2( floor( col / 3.0 ), row ) + id * 7.0 ), k2 = h2( vec2( col, row ) + 3.0 ); vec2 f = vec2( fract( q.x / cell + off ), fract( q.y / 0.36 ) );
        vec3 thing = mix( vec3( 0.62, 0.58, 0.50 ), mix( vec3( 0.30, 0.07, 0.06 ), mix( vec3( 0.08, 0.12, 0.21 ), mix( vec3( 0.11, 0.20, 0.13 ), vec3( 0.46, 0.33, 0.12 ), step( 0.75, k ) ), step( 0.5, k ) ), step( 0.3, k ) ), 0.75 ) * ( 0.7 + 0.5 * k2 );
        float in_ = step( 0.36, q.y ) * step( q.y, 2.52 ), up = 0.45 + 0.35 * h2( vec2( floor( col / 3.0 ), row ) + 3.0 ); c = mix( c, mix( vec3( 0.10 ), thing, step( f.y, up ) * step( 0.06, f.x ) * step( f.x, 0.94 ) ), in_ ); c = mix( c, vec3( 0.55 ), in_ * step( 0.92, f.y ) );
        c *= 1.0 + 0.5 * in_ * smoothstep( 0.4, 0.95, f.y );
      } else if ( style < 1.5 ) { // a rail of clothes, and folded ones above
        float g = q.x / 0.085, k = h2( vec2( floor( g ), 2.0 ) + id ), len = 0.95 + 0.35 * h2( vec2( floor( g / 4.0 ), 5.0 ) + id ), hung = step( 1.95 - len, q.y ) * step( q.y, 1.95 ) * step( 0.25, fract( q.x / 1.8 + tone ) );
        vec3 cloth = mix( vec3( 0.07, 0.07, 0.09 ), mix( vec3( 0.55, 0.50, 0.42 ), mix( vec3( 0.18, 0.22, 0.30 ), vec3( 0.38, 0.14, 0.11 ), step( 0.85, k ) ), step( 0.6, k ) ), step( 0.35, k ) ) * ( 0.7 + 0.5 * abs( fract( g ) - 0.5 ) * 2.0 ); c = mix( c, cloth, hung ); if ( abs( q.y - 1.98 ) < 0.014 ) c = vec3( 0.12 );
        float r2 = step( 2.2, q.y ) * step( q.y, 2.5 ); c = mix( c, mix( vec3( 0.62, 0.58, 0.52 ), vec3( 0.20, 0.23, 0.28 ), step( 0.5, h2( vec2( floor( q.x / 0.33 ), 9.0 ) + id ) ) ) * ( 0.8 + 0.2 * step( 0.3, fract( q.y / 0.06 ) ) ), r2 );
      } else if ( style < 2.5 ) { // wood below, tiles above, and the menu lit up over the counter
        c = q.y < 1.1 ? vec3( 0.20, 0.11, 0.06 ) * ( 0.85 + 0.15 * step( 0.06, fract( q.x / 0.18 ) ) ) : vec3( 0.52, 0.50, 0.43 ) * ( 0.86 + 0.14 * step( 0.07, min( fract( q.x / 0.15 ), fract( q.y / 0.15 ) ) ) );
        if ( back && q.y > 1.95 && q.y < 2.65 ) { vec2 m = vec2( fract( q.x / 0.9 ), ( q.y - 1.95 ) / 0.7 ); if ( m.x > 0.04 && m.x < 0.96 ) return mix( vec3( 1.25, 1.10, 0.85 ), vec3( 0.35, 0.05, 0.03 ), step( 0.5, fract( m.y * 6.0 ) ) * step( h2( vec2( floor( m.y * 6.0 ), floor( m.x * 9.0 ) ) + id ), 0.62 ) * step( 0.1, m.x ) ); }
      } else if ( back && q.y > 0.9 && q.y < 2.3 ) { vec2 m = abs( fract( vec2( q.x / 1.2, ( q.y - 0.9 ) / 0.7 ) ) - 0.5 ); c = mix( c, vec3( 0.95, 0.88, 0.74 ) * ( 0.5 + 0.9 * smoothstep( 0.5, 0.1, m.y ) ), step( m.x, 0.44 ) * step( m.y, 0.42 ) ); }
    }
    c *= light_ * ( 0.60 + 0.45 * smoothstep( 0.0, 3.0, p.y ) ) * mix( 1.0, 0.66, p.z / deep );
    // things that stand in the room, nearest last
    for ( int i = 1; i >= 0; i-- ) {
      float z = i == 1 ? deep * 0.62 : 0.55, dz = z / max( dir.z, 0.02 ); if ( dz > d ) continue; vec3 q = at + dir * dz; float who = h2( id + vec2( 31.0 + float( i ), trade ) ), x0 = wide * ( 0.2 + 0.6 * h2( id + vec2( 37.0, float( i ) ) ) );
      if ( i == 1 ) { // a counter, or a table with its lamp
        if ( style > 1.5 ) { float t = abs( q.x - wide * 0.5 ) - wide * 0.34; if ( t < 0.0 && q.y < 0.98 ) c = q.y > 0.93 ? vec3( 0.75, 0.70, 0.62 ) * light_ : ( style > 2.5 ? ( q.y > 0.62 ? vec3( 1.5, 1.35, 1.05 ) * ( 0.55 + 0.45 * step( 0.6, h2( floor( q.xy * vec2( 14.0, 18.0 ) ) + id ) ) ) : vec3( 0.16, 0.12, 0.10 ) ) : vec3( 0.16, 0.08, 0.04 ) ); }
        if ( who > 0.35 ) { vec4 f = figure( vec2( q.x - x0, q.y ), who * 50.0 + trade, pp ); if ( !( style > 1.5 && q.y < 0.98 ) ) c = mix( c, f.rgb * light_ * 0.75, f.a ); }
      } else if ( style > 0.5 && style < 1.5 ) { for ( int j = 0; j < 2; j++ ) { vec4 f = figure( vec2( q.x - wide * ( 0.27 + 0.46 * float( j ) ), q.y - 0.18 ), who * 90.0 + float( j ), pp ); if ( q.y > 1.62 ) f.rgb = vec3( 0.62, 0.58, 0.54 ); c = mix( c, f.rgb * light_ * 1.05, f.a ); } if ( q.y < 0.18 ) c = vec3( 0.55, 0.52, 0.47 ) * light_; }
      else if ( style < 0.5 ) { if ( q.y < 0.95 && abs( q.x - wide * 0.5 ) < wide * 0.36 ) { vec2 f = fract( q.xy / vec2( 0.16, 0.235 ) ); float k = h2( floor( q.xy / vec2( 0.16, 0.235 ) ) + id ); c = mix( vec3( 0.50, 0.45, 0.36 ), mix( vec3( 0.33, 0.10, 0.08 ), vec3( 0.12, 0.17, 0.22 ), step( 0.5, k ) ), step( 0.45, k ) ) * light_ * ( 0.6 + 0.4 * step( 0.05, min( f.x, f.y ) ) ); } }
    }
    return c;
  }
  const int DEAR[8] = int[8]( 3, 7, 9, 11, 8, 3, 2, 10 ); // the smarter streets: jewels, clothes, watches; never two alike side by side
  const float STYLE[16] = float[16]( ${KINDS.map((k) => k.toFixed(1)).join(', ')} );
  // a: the photographed colour. Gives the new colour and, in glow, the light that comes from inside. side is the way along the wall, to the right
  void shopfront( vec3 w, vec3 E, vec2 side, float dist, float dice, inout vec3 n, inout vec3 a, inout vec3 glow, inout float glassy ) {
    float wide = 3.6, s = dot( w.xz, side );
    // the old police headquarters keeps its own arches and stone, as photographed; the walls curve there, and no shop would fit
    if ( w.x > -186.0 && w.x < -106.0 && w.z > -96.0 && w.z < -28.0 ) { a *= 1.0 - 0.34 * uDusk * smoothstep( 62.0, 38.0, dist ); return; }
    vec2 id = vec2( floor( s / wide ), dice );
    // each shop stands level, on the ground at its own middle
    float base = ground_( vec3( w.x, 0.0, w.z ) + vec3( side.x, 0.0, side.y ) * ( ( id.x + 0.5 ) * wide - s ), n ), h = w.y - base; if ( h < -0.6 || h > 4.4 ) return;
    float k = smoothstep( 62.0, 44.0, dist ); float x = s - id.x * wide, kind = h2( id + 1.0 ), px = max( dist * 0.0011, 0.001 ); int trade = int( mod( id.x * 5.0 + floor( h2( vec2( id.y, 13.0 ) ) * 16.0 ), 16.0 ) ); 
    // the grand hotel and the malls along the western road have jewellers, watches and clothes
    if ( w.x < -196.0 || ( w.x > 15.0 && w.x < 112.0 && w.z > -110.0 && w.z < -22.0 ) || h2( vec2( dice, 9.0 ) ) < 0.3 ) trade = DEAR[ int( mod( id.x * 3.0 + floor( h2( vec2( id.y, 43.0 ) ) * 8.0 ), 8.0 ) ) ]; float style = STYLE[ trade ];
    vec3 stone = mix( vec3( 0.34, 0.30, 0.26 ), vec3( 0.20, 0.20, 0.21 ), step( 0.5, h2( vec2( dice, 3.0 ) ) ) ); vec2 slab = fract( vec2( s, h ) / vec2( 0.9, 0.6 ) ); stone *= 1.0 - 0.35 * step( min( slab.x * 0.9, slab.y * 0.6 ), 0.006 + px * 0.4 ); stone *= 0.92 + 0.16 * grit( mod( vec2( s, h ), 16.0 ) * 60.0 );
    vec3 c = stone, g = vec3( 0.0 ); float gl = 0.04, in_ = min( x - 0.22, wide - 0.22 - x ), night = 0.22 + 0.78 * smoothstep( 0.05, 0.6, uDusk );
    if ( h > 3.12 && h < 3.96 && in_ > -0.12 ) { // the board over the shop
      vec2 q = vec2( ( x - 0.10 ) / ( wide - 0.20 ), ( h - 3.12 ) / 0.84 ); vec3 t_ = textureLod( uBoards, ( vec2( float( trade % 2 ), float( 7 - trade / 2 ) ) + clamp( q, 0.01, 0.99 ) ) / vec2( 2.0, 8.0 ), max( 0.0, log2( px * 150.0 ) ) ).rgb; c = t_ * 0.7; g = t_ * 0.55 * night * step( 0.17, kind ); gl = 0.10;
    } else if ( in_ > 0.0 && h > 0.0 && h <= 3.05 ) {
      if ( kind < 0.17 ) { float r = fract( h / 0.095 ), soft = smoothstep( 0.06, 0.02, px ); c = vec3( 0.36, 0.37, 0.38 ) * ( 0.72 + 0.35 * mix( 0.5, r, soft ) ); n = normalize( n + vec3( 0.0, ( r - 0.5 ) * 0.8 * soft, 0.0 ) ); gl = 0.12; }
      else {
        float door = step( 0.55, h2( id + 23.0 ) ), pane = abs( fract( x / wide * 3.0 ) - 0.5 ) * wide / 3.0, bar = door > 0.5 ? wide / 6.0 - pane : 9.0, frame = min( min( in_, 3.05 - h ), min( bar, h - 0.12 ) );
        if ( frame < 0.045 ) { c = vec3( 0.05, 0.05, 0.055 ); gl = 0.16; }
        else { vec3 v = -E, dir = vec3( dot( v.xz, side ), v.y, max( -dot( v, n ), 0.02 ) ); c = vec3( 0.01 ); g = room( vec3( x, h, 0.0 ), dir, wide, id, float( trade ), style, px ) * ( 0.42 + 0.22 * h2( id + 29.0 ) ) * night; gl = 0.8; }
      }
    }
    a = mix( a, c, k ); glow = mix( glow, g, k ); glassy = mix( max( glassy, 0.0 ), gl, k );
  }`
