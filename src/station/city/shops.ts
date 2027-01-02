import * as THREE from 'three'
import { sign } from '../signs'
import { inside, SHUTTERS } from './touch.ts'
import { sky } from './light.ts'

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
export const KINDS = TRADES.map((t) => t[4])

/** The sheet of what is inside, rendered from models (station/city/shops.py): for each trade the back wall with one side wall, what
 * stands in the window, the counter; and people. Sizes in dots and metres. */
export const SHEET = { size: 4096, room: [1024, 440, 7.1, 3.05], window: [512, 540, 1.9, 2.0], mid: [682, 288, 3.2, 1.35], body: [128, 392, 0.64, 1.96], tops: [0, 1760, 2840, 3704], across: [4, 8, 6, 32] } as const
export const shelves = { uRooms: { value: null as THREE.Texture | null } }
let asked = false
/** Fetched once, when the first piece of a street is here. A phone gets it at half the size. */
export function stock(get: (url: string, sharp: number) => Promise<THREE.Texture>) {
  if (!asked) { asked = true; void get('/city/shops.ktx2', 4).then((t) => { if (matchMedia('(hover: none) and (pointer: coarse)').matches && t.mipmaps!.length > 1) { t.mipmaps!.shift(); t.image = { width: SHEET.size / 2, height: SHEET.size / 2 } } shelves.uRooms.value = t; inside.from = sky.t.value }).catch(() => { setTimeout(() => { asked = false }, 20000) }) }
  return shelves.uRooms
}
const f = (x: number) => (Number.isInteger(x) ? `${x}.0` : `${x}`)
const cell = (k: 'room' | 'window' | 'mid' | 'body', i: number) => { const [w, h, a, b] = SHEET[k], n = f(SHEET.across[i]), row = `floor( k / ${n} + 0.01 )`; return `vec2( ( k - ${row} * ${n} ) * ${f(w)}, ${f(SHEET.tops[i])} + ${row} * ${f(h)} ), vec2( ${f(w)}, ${f(h)} ), vec2( ${f(a)}, ${f(b)} )` }

export const SHOP_GLSL = `
  uniform sampler2D uBoards, uRooms; uniform vec4 uGuest, uShut[ ${SHUTTERS} ];
  float ground_( vec3 p, vec3 n ) { vec2 u = ( p.xz + n.xz * 1.8 - AREA.xy ) / AREA.zw; if ( u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0 ) return -99.0; return textureLod( uLamp, u, 0.0 ).a * 64.0; }
  // one picture off the sheet: q in metres from its lower left corner, px how many metres one dot of the screen covers there
  vec4 pic( vec2 at, vec2 dots, vec2 size, vec2 q, float px ) {
    float lod = clamp( log2( px * dots.x / size.x ), 0.0, 4.0 ), e = exp2( lod ) * 0.5 + 0.5; vec2 p = clamp( vec2( q.x, size.y - q.y ) * dots / size, vec2( e ), dots - e ); return textureLod( uRooms, ( at + p ) / ${f(SHEET.size)}, max( lod + log2( float( textureSize( uRooms, 0 ).x ) / ${f(SHEET.size)} ), 0.0 ) );
  }
  vec4 inroom( float k, vec2 q, float px ) { return pic( ${cell('room', 0)}, q, px ); }
  vec4 inwindow( float k, vec2 q, float px ) { return q.x < 0.0 || q.y < 0.0 || q.x > 1.9 || q.y > 2.0 ? vec4( 0.0 ) : pic( ${cell('window', 1)}, q, px ); }
  vec4 inmiddle( float k, vec2 q, float px ) { return q.x < 0.0 || q.y < 0.0 || q.x > 3.2 || q.y > 1.35 ? vec4( 0.0 ) : pic( ${cell('mid', 2)}, q, px ); }
  // somebody in there, out of focus: k is who, turned how far they have turned to the glass
  vec3 body( vec3 c, float k, vec2 q, float turned, float px ) {
    q.x += 0.32; if ( q.x < 0.0 || q.y < 0.0 || q.x > 0.64 || q.y > 1.96 ) return c; k = floor( k ) * 2.0; vec4 a = vec4( 0.0 ), b = a; px = max( px, 0.011 );
    if ( turned < 1.0 ) a = pic( ${cell('body', 3)}, q, px ); if ( turned > 0.0 ) { k += 1.0; b = pic( ${cell('body', 3)}, q, px ); } a = mix( a, b, turned ); return mix( c, mix( vec3( dot( a.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), a.rgb, 0.75 ) * mix( 0.22, 0.42, smoothstep( 0.2, 1.7, q.y ) ), a.a );
  }
  // one bay's room: at is where the glass is looked through, dir which way (across, up, in); the door is at its left
  vec3 room( vec3 at, vec3 dir, float wide, vec2 id, float trade, float style, float dist, float open_ ) {
    const float deep = 3.5, high = 3.05; vec2 to = vec2( ( dir.x > 0.0 ? wide - at.x : at.x ) / max( abs( dir.x ), 1e-4 ), deep / dir.z ); float d = min( to.x, to.y ), dy = ( dir.y > 0.0 ? high - at.y : at.y ) / max( abs( dir.y ), 1e-4 ); bool back = to.y < to.x, over = dy < d;
    vec3 p = at + dir * d, c, warm = style > 1.5 && style < 2.5 ? vec3( 1.0, 0.80, 0.56 ) : style < 0.5 ? vec3( 0.96, 1.0, 0.98 ) : vec3( 1.0, 0.92, 0.80 ); float each = 0.0012 / sqrt( clamp( dir.z, 0.06, 1.0 ) ), px = ( dist + d ) * 0.0012, slant = sqrt( max( back ? dir.z : abs( dir.x ), 0.04 ) );
    if ( over && dir.y > 0.0 ) { // the ceiling with its lamps
      vec3 q = at + dir * dy; vec2 l = abs( fract( vec2( q.x / wide * 2.0, q.z / 1.17 ) ) - 0.5 ); float on = style < 0.5 ? smoothstep( 0.09, 0.05, l.x ) * smoothstep( 0.42, 0.38, l.y ) : smoothstep( 0.11, 0.06, length( l * vec2( 1.5, 1.0 ) ) ), halo = exp( -9.0 * dot( l, l ) );
      c = warm * ( mix( 0.15, 0.34, halo ) + 3.0 * on );
    } else {
      // where the floor is looked at, the walls are seen in it, upside down
      vec2 q = vec2( back ? p.x : 3.6 + ( dir.x > 0.0 ? deep - p.z : p.z ), min( abs( p.y ), high ) ); vec4 a = inroom( trade, q, px / slant * ( over ? 5.0 : 1.0 ) ); c = a.rgb * ( 1.0 + 2.2 * smoothstep( 0.72, 1.0, max( a.r, max( a.g, a.b ) ) ) ) * ( back ? 0.92 : 1.0 ) * mix( 1.06, 0.74, clamp( p.z / deep, 0.0, 1.0 ) );
      if ( over ) {
        vec3 g = at + dir * dy; bool wood = style > 0.5 && style < 1.5 || trade == 10.0 || trade == 6.0; vec2 s = g.xz / ( wood ? vec2( 0.13, 1.1 ) : vec2( 0.6 ) ); s.y += wood ? 0.37 * mod( floor( s.x ), 3.0 ) : 0.0; vec2 e = fract( s ), w_ = max( vec2( 0.02, wood ? 0.004 : 0.02 ), ( dist + dy ) * vec2( 0.0016 ) ); float line = max( smoothstep( w_.x, 0.0, min( e.x, 1.0 - e.x ) ), smoothstep( w_.y, 0.0, min( e.y, 1.0 - e.y ) ) ) * smoothstep( 0.10, 0.04, w_.x );
        vec3 tile = wood ? vec3( 0.20, 0.12, 0.065 ) : trade == 3.0 || trade == 9.0 ? vec3( 0.12, 0.10, 0.09 ) : trade == 4.0 ? ( mod( floor( s.x ) + floor( s.y ), 2.0 ) < 0.5 ? vec3( 0.30, 0.28, 0.24 ) : vec3( 0.10, 0.17, 0.13 ) ) : vec3( 0.31, 0.29, 0.26 ); tile *= ( 0.85 + 0.3 * h2( floor( s ) + trade ) ) * ( 1.0 - 0.35 * line ) * ( 1.0 - 0.42 * exp( -7.0 * ( g.z - 2.05 ) * ( g.z - 2.05 ) ) ) * ( 1.0 - 0.45 * smoothstep( 1.4, 1.75, g.x ) * smoothstep( 1.05, 0.45, g.z ) );
        c = tile * warm * ( 0.55 + 0.35 * smoothstep( 0.0, 1.4, min( g.x, min( wide - g.x, deep - g.z ) ) ) ) + c * ( 0.10 + 0.55 * pow( 1.0 - min( abs( dir.y ), 1.0 ), 4.0 ) );
      }
    }
    if ( px > 0.055 ) return c;
    // what stands in the room, the nearest last. Between two places one looks past it, which is what makes a room of the pictures
    float who = h2( id + 31.0 ), z = 2.55; vec3 q = at + dir * ( z / dir.z ); if ( who > 0.18 ) c = body( c, who * 3.99, vec2( q.x - 0.9 - 1.7 * h2( id + 37.0 ), q.y ), open_, ( dist + z ) * each );
    z = 1.95; q = at + dir * ( z / dir.z ); vec4 m = inmiddle( trade, vec2( q.x - 0.2, q.y ), ( dist + z ) * each ); c = mix( c, m.rgb * mix( 0.5, 0.95, smoothstep( 0.0, 0.95, q.y ) ) * ( 1.0 + 1.5 * smoothstep( 0.75, 1.0, m.g ) ), m.a );
    who = h2( id + 33.0 ); if ( who > 0.45 ) { z = 1.25; q = at + dir * ( z / dir.z ); c = body( c, 4.0 + ( who - 0.45 ) * 21.0, vec2( q.x - 1.5 - 1.6 * h2( id + 39.0 ), q.y ), open_, ( dist + z ) * each ); }
    z = 0.42; q = at + dir * ( z / dir.z ); m = inwindow( trade, vec2( q.x - 1.56, q.y ), ( dist + z ) * each ); return mix( c, m.rgb * mix( 0.5, 1.05, smoothstep( 0.0, 1.0, q.y ) ) * ( 1.0 + 1.5 * smoothstep( 0.75, 1.0, m.g ) ), m.a );
  }
  // two bays in some places are one shop: the number of its left one
  float shop_( vec2 id ) { float two = floor( id.x * 0.5 ); return bit( ivec2( int( two ) + 1300, int( id.y ) + 200 ) ) < 0.36 ? two * 2.0 : id.x; }
  const int DEAR[8] = int[8]( 3, 7, 9, 11, 8, 3, 2, 10 ); // the smarter streets: jewels, clothes, watches; never two alike side by side
  const float STYLE[16] = float[16]( ${KINDS.map((k) => k.toFixed(1)).join(', ')} );
  // a: the photographed colour. Gives the new colour and, in glow, the light that comes from inside. side is the way along the wall, to the right
  void shopfront( vec3 w, vec3 E, vec2 side, float dist, float dice, inout vec3 n, inout vec3 a, inout vec3 glow, inout float glassy ) {
    float wide = 3.6, s = dot( w.xz, side );
    // no shops on the roofs over the doors of the old hotel and the pillars under them, which stand out before its walls
    if ( w.x > 2.0 && w.x < 90.0 && w.z < -20.0 && ( w.z > -26.7 - 0.087 * w.x || ( w.x > 27.5 && w.x < 60.5 && w.z > -46.28 - 0.0816 * w.x ) ) ) return;
    // the old police headquarters keeps its own arches and stone, as photographed; the walls curve there, and no shop would fit
    if ( w.x > -186.0 && w.x < -106.0 && w.z > -96.0 && w.z < -28.0 ) { a *= 1.0 - 0.34 * uDusk * smoothstep( 62.0, 38.0, dist ); return; }
    vec2 id = vec2( floor( s / wide ), dice );
    // each shop stands level, on the ground at its own middle
    float base = ground_( vec3( w.x, 0.0, w.z ) + vec3( side.x, 0.0, side.y ) * ( ( id.x + 0.5 ) * wide - s ), n ), h = w.y - base; if ( h < -0.6 || h > 4.4 ) return;
    // the round house by the water: a board would be cut to pieces there, every few metres of wall look another way
    if ( h > 3.05 && w.x > 138.0 && w.x < 156.0 && w.z > 82.0 && w.z < 110.0 ) return;
    float k = smoothstep( 62.0, 44.0, dist ); float x = s - id.x * wide, shop = shop_( id ), kind = bit( ivec2( int( shop ) + 640, int( dice ) + 900 ) ), px = max( dist * 0.0011, 0.001 ); int trade = int( mod( shop * 5.0 + floor( bit( ivec2( int( dice ), 13 ) ) * 16.0 ), 16.0 ) );
    // the grand hotel and the malls along the western road have jewellers, watches and clothes
    if ( w.x < -196.0 || ( w.x > 15.0 && w.x < 112.0 && w.z > -110.0 && w.z < -22.0 ) || bit( ivec2( int( dice ), 9 ) ) < 0.3 ) trade = DEAR[ int( mod( shop * 3.0 + floor( bit( ivec2( int( dice ), 43 ) ) * 8.0 ), 8.0 ) ) ]; float style = STYLE[ trade ];
    vec3 stone = mix( vec3( 0.34, 0.30, 0.26 ), vec3( 0.20, 0.20, 0.21 ), step( 0.5, h2( vec2( dice, 3.0 ) ) ) ); vec2 slab = fract( vec2( s, h ) / vec2( 0.9, 0.6 ) ); stone *= 1.0 - 0.35 * step( min( slab.x * 0.9, slab.y * 0.6 ), 0.006 + px * 0.4 ); stone *= 0.92 + 0.16 * grit( mod( vec2( s, h ), 16.0 ) * 60.0 );
    vec3 c = stone, g = vec3( 0.0 ); float gl = 0.04, in_ = min( x - 0.22, wide - 0.22 - x ), night = 0.22 + 0.78 * smoothstep( 0.05, 0.6, uDusk );
    if ( h > 3.12 && h < 3.96 && in_ > -0.12 ) { // the board over the shop
      vec2 q = vec2( ( x - 0.10 ) / ( wide - 0.20 ), ( h - 3.12 ) / 0.84 ); vec3 t_ = textureLod( uBoards, ( vec2( float( trade % 2 ), float( 7 - trade / 2 ) ) + clamp( q, 0.01, 0.99 ) ) / vec2( 2.0, 8.0 ), max( 0.0, log2( px * 150.0 ) ) ).rgb; c = t_ * 0.7; g = t_ * 0.55 * night * step( 0.17, kind ); gl = 0.10;
    } else if ( in_ > 0.0 && h > 0.0 && h <= 3.05 ) {
      // the shutter, as far as it is down; then the glass, the frames and the door that slides aside for him
      float to_ = 0.0, turn_ = step( 0.5, bit( ivec2( int( id.x ) + 77, int( dice ) + 500 ) ) ) * step( trade == 13 ? 1.0 : 0.0, 0.5 ), q = turn_ > 0.5 ? wide - x : x, first = ( turn_ > 0.5 ? wide - 0.87 : 0.87 ) - x;
      for ( int i = 0; i < ${SHUTTERS}; i++ ) { vec2 v = uShut[ i ].xz - w.xz; if ( uShut[ i ].w > 0.0 && abs( dot( v, n.xz ) ) < 1.0 && abs( uShut[ i ].y - w.y ) < 4.0 && floor( dot( uShut[ i ].xz, side ) / wide ) == id.x ) to_ = uShut[ i ].w; }
      float rise = kind < 0.17 ? to_ * 2.78 : 9.0;
      if ( h > rise ) { float v = h - rise, r = fract( v / 0.095 ), soft = smoothstep( 0.06, 0.02, px ); c = vec3( 0.36, 0.37, 0.38 ) * ( 0.72 + 0.35 * mix( 0.5, r, soft ) ) * ( 0.82 + 0.36 * ns( vec2( s * 1.7, v * 0.6 ) + id ) ); if ( v < 0.09 ) c *= 0.45; n = normalize( n + vec3( 0.0, ( r - 0.5 ) * 0.8 * soft, 0.0 ) ); gl = 0.12; }
      else {
        float open_ = max( kind < 0.17 ? smoothstep( 0.9, 1.0, to_ ) : to_, smoothstep( 2.5, 1.95, distance( w.xz + side * first, uGuest.xy ) ) ), leaf = q - 0.22 - open_ * 1.20;
        float bars = min( min( in_, 3.05 - h ), min( abs( q - 1.555 ) - 0.012, abs( h - 2.46 ) - 0.012 ) ); if ( q > 1.555 ) bars = min( min( in_, 3.05 - h ), min( q - 1.567, h - 0.10 ) );
        bool door = h < 2.46 && leaf > 0.0 && leaf < 1.31; float rail = door ? min( min( leaf, 1.31 - leaf ), min( h - 0.05, 2.46 - h ) ) : 9.0, pull = door ? max( abs( leaf - 1.21 ) - 0.010, abs( h - 1.08 ) - 0.20 ) : 9.0; if ( q > 1.555 ) rail += 0.012;
        // the frames and the handle are laid over the glass by how much of a dot they cover, so they do not crawl from far off
        float soft = px * 0.6, bar = max( smoothstep( 0.040 + soft, 0.040 - soft, bars ), smoothstep( 0.034 + soft, 0.034 - soft, rail ) ), grip = smoothstep( soft, -soft, pull ) * min( 1.0, 0.02 / px );
        if ( bar < 1.0 ) {
          vec3 v = -E, dir = vec3( dot( v.xz, side ), v.y, max( -dot( v, n ), 0.02 ) ); if ( turn_ > 0.5 ) dir.x = -dir.x; bool bare = q < 1.52 && h < 2.42 && leaf < 0.0; c = vec3( 0.01 );
          g = ( uGuest.w > 0.0 ? room( vec3( q, h, 0.0 ), dir, wide, id, float( trade ), style, dist, open_ ) * uGuest.w : vec3( 0.0 ) ) * ( 0.62 + 0.30 * h2( id + 29.0 ) ) * ( bare ? 1.12 : 1.0 ) * night; gl = bare ? 0.0 : door && q > 1.52 ? 1.0 : 0.8;
          // the houses and shops over the road, on the glass
          if ( gl > 0.0 && uDusk > 0.05 ) { vec3 r = reflect( v, n ); float far = 15.0 / max( dot( r, n ), 0.12 ), up = h + r.y * far, along = s + dot( r.xz, side ) * far, shut_ = 0.04 + 0.96 * pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 ), b_ = h2( vec2( floor( along / wide ), 7.0 ) ); vec2 pane = abs( fract( vec2( along / 2.7, up / 3.3 ) ) - 0.5 );
            vec3 o = mix( vec3( 1.0, 0.80, 0.56 ), vec3( 0.80, 0.95, 1.0 ), step( 0.6, b_ ) ) * ( 0.2 + 0.6 * b_ ) * smoothstep( 0.5, 0.30, abs( fract( along / wide ) - 0.5 ) ) * smoothstep( -0.4, 1.2, up ) * smoothstep( 4.4, 2.8, up );
            o += vec3( 1.0, 0.68, 0.38 ) * step( 0.68, h2( floor( vec2( along / 2.7, up / 3.3 ) ) + 3.0 ) ) * smoothstep( 0.45, 0.22, pane.x ) * smoothstep( 0.42, 0.20, pane.y ) * smoothstep( 40.0, 15.0, up ) * step( 4.4, up ) * 0.4; g += o * shut_ * night * 0.55 * gl; }
        }
        c = mix( mix( c, vec3( 0.20, 0.20, 0.21 ), grip ), vec3( 0.055, 0.055, 0.06 ), bar ); g *= ( 1.0 - grip ) * ( 1.0 - bar ); gl = mix( mix( gl, 0.3, grip ), 0.16, bar );
      }
    }
    a = mix( a, c, k ); glow = mix( glow, g, k ); glassy = mix( max( glassy, 0.0 ), gl, k );
  }`
/** Only the rooms, for the fronts that are put up as panes of their own (rows/front.ts). */
export const ROOM_GLSL = SHOP_GLSL.slice(0, SHOP_GLSL.indexOf('  // two bays in some places')).replace(/  float ground_\( vec3 p, vec3 n \)[^\n]*\n/, '').replace('uniform sampler2D uBoards, uRooms;', 'uniform sampler2D uRooms;')
