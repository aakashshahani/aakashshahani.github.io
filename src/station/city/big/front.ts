import * as THREE from 'three'
import { FAMOUS, TOWERS } from '../famous'
import { NOISE } from '../light'
import { SHOP_GLSL } from '../shops'
import { CHAMBER, HOUSE, WINDOWS } from '../windows.ts'
import { touched } from '../touch'
import { corners, dots, lights, swap, WIDE } from './wide'

/** How the houses of the wide city are painted. The colours are photographed; the windows are drawn, at the step from floor to floor and
 * from bay to bay that was measured on each wall, so they are sharp from close by and where the real ones are. */

/** What is the same all over a wall is found once at its corner: the house's own numbers, offices or homes in place of the last, and whether one of the towers
 * everybody knows may be near. */
const owned = (s: string) => swap(s, ['gl_Position =', `H = house( dice ); H.w = offices( H, w.xz ); known = 0.0; vec2 T[ 6 ] = vec2[ 6 ]( ${TOWERS.map(([x, z]) => `vec2( ${x}.0, ${z}.0 )`).join(', ')} ); for ( int i = 0; i < 6; i++ ) if ( dot( w.xz - T[ i ], w.xz - T[ i ] ) < 14400.0 ) known = 1.0; gl_Position =`])
const NEAR_V = owned(corners(`${HOUSE} attribute float what; attribute vec4 way, grid; varying vec2 u, here; flat varying vec4 H; flat varying float known; flat varying vec3 N; flat varying vec4 G; flat varying vec2 S; flat varying float kind, dice;`,
  // from floor to floor, from bay to bay, and where both begin
  `here = position.xz * vec2( length( modelMatrix[0].xyz ), length( modelMatrix[2].xyz ) ); u = uv; N = way.xyz; G = vec4( 2.5 + way.w * 2.54, grid.x * 255.0 / 32.0, grid.y, grid.z ); float c_ = floor( grid.w * 255.0 + 0.5 ); S = vec2( floor( c_ / 16.0 ), mod( c_, 16.0 ) ) / 15.0; kind = mod( what, 256.0 ); dice = floor( what / 256.0 );`))

const SHOPS = swap(SHOP_GLSL.replace(/float ground_\( vec3 p, vec3 n \)[^\n]*/, 'float ground_( vec3 p, vec3 n ) { return land( p.xz + n.xz * 2.5 ); }'),
  ['if ( w.x > -186.0 && w.x < -106.0 && w.z > -96.0 && w.z < -28.0 ) {', 'if ( false ) {'], ['w.x < -196.0 || ( w.x > 15.0 && w.x < 112.0 && w.z > -110.0 && w.z < -22.0 ) || ', ''])

const NEAR_F = `uniform sampler2D map; varying vec3 w; varying vec2 u, here; flat varying vec4 H; flat varying float known; flat varying vec3 N; flat varying vec4 G; flat varying vec2 S; flat varying float kind, dice; ${NOISE} ${WIDE} ${SHOPS} ${WINDOWS} ${CHAMBER} ${FAMOUS}
  void main() {
    vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec3 n0 = normalize( N ), n = dot( n0, E ) < 0.0 && kind != 0.0 ? -n0 : n0;
    vec3 a = texture2D( map, u ).rgb, soft = textureLod( map, u, 3.0 ).rgb; float lum = dot( a, vec3( 0.3, 0.59, 0.11 ) ), ar = dot( soft, vec3( 0.3, 0.59, 0.11 ) );
    // the photographs hold what the glass threw back that day, in patches of brown and green: on walls some of that colour goes. A roof is drawn sharper than it was seen
    a = abs( n0.y ) < 0.35 ? mix( vec3( lum ), a, 0.84 ) : n0.y > 0.8 && kind < 0.5 ? max( a + ( a - textureLod( map, u, 2.0 ).rgb ) * 0.9, a * 0.4 ) : mix( vec3( lum ), a, 1.12 ); vec3 glow = vec3( 0.0 ), shine = vec3( 0.0 ); float mirrors = 0.0, glassy = -1.0, night = smoothstep( 0.12, 0.6, uDusk );
    float near = smoothstep( 40.0, 8.0, dist ); vec2 side = normalize( vec2( n0.z, -n0.x ) + 1e-6 );
    if ( near > 0.0 ) { vec2 m = mod( abs( n.y ) > 0.6 ? w.xz : vec2( dot( here, side ), w.y ), 16.0 ); a = mix( a, mix( a, soft, 0.4 ) * ( 1.0 + ( grit( m * 48.0 ) - 0.5 ) * 0.18 + ( grit( m * 150.0 ) - 0.5 ) * 0.2 ), near ); }
    bool wall = kind < 0.5 && abs( n0.y ) < 0.35;
    if ( wall ) {
      float ground = land( w.xz + n.xz * 3.0 ), up = w.y - ground; vec2 k = ways( w.xz + n.xz * 5.0 );
      // along a street the ground floor is shops; elsewhere it is a wall with a door
      if ( dist < 62.0 && up < 4.6 && k.x > -5.5 && ground < 45.0 ) shopfront( w, E, side, dist, dice, n, a, shine, glassy );
      if ( glassy < 0.0 ) {
        vec2 c = vec2( dot( here, side ) / G.y - G.z, w.y / G.x - G.w ), id = floor( c ), q = fract( c ), px = fwidth( c ); float size = max( px.x, px.y ), blur = smoothstep( 0.28, 0.85, size );
        // a wall of glass, or a wall with windows in it
        float curtain = smoothstep( 0.115, 0.055, ar ), home = 1.0 - curtain; vec2 half_ = mix( vec2( 0.29 + 0.08 * h2( vec2( dice, 5.0 ) ), 0.25 ), vec2( 0.475, 0.385 ), curtain ), d = half_ - abs( q - vec2( 0.5, 0.52 ) ), e = px * 0.75 + 0.004;
        float pane = smoothstep( -e.x, e.x, d.x ) * smoothstep( -e.y, e.y, d.y ) * ( up > 3.6 ? 1.0 : 0.0 ), sharp = ( 1.0 - blur ) * mix( 0.75, 1.0, max( S.x, 0.4 ) );
        // the photograph has the windows as a blur: on the wall between them it is lighter, in them darker
        vec3 skin = mix( a, max( a, soft * mix( 1.22, 1.05, curtain ) ), 0.7 * sharp ), glass_ = mix( soft * 0.28, vec3( 0.020, 0.028, 0.034 ), 0.5 + 0.3 * h2( id + dice ) );
        float dark = smoothstep( 0.03, 0.12, ar - lum ) * smoothstep( 0.24, 0.10, lum ), glass = mix( max( dark, smoothstep( 0.10, 0.04, ar ) ), pane, sharp );
        if ( sharp > 0.0 ) {
          float inner = pane; vec2 m = abs( vec2( q.x - 0.5, q.y - 0.70 ) ); float bar = 1.0 - smoothstep( 0.012, 0.020 + px.x * 1.4, min( m.x, home > 0.5 ? 9.0 : m.y ) ); skin *= 1.0 - 0.22 * home * smoothstep( 0.10, 0.0, abs( d.y + 0.05 ) ) * step( q.y, 0.3 ) * step( 0.0, d.x );
          a = mix( a, mix( skin, mix( glass_, skin * 0.55, bar * 0.7 ), inner ), sharp );
          // on many a sill an air conditioner
          vec2 b = abs( q - vec2( 0.5 + 0.14 * ( h2( id + 3.0 ) - 0.5 ), 0.185 ) ) - vec2( 0.55, 0.36 ) / vec2( G.y, G.x ) * 0.62; float box = smoothstep( 0.012 + size, 0.0, max( b.x, b.y ) ) * step( h2( id + dice + 13.0 ), 0.42 ) * home * step( 6.0, up ) * smoothstep( 260.0, 160.0, dist );
          a = mix( a, vec3( 0.36, 0.355, 0.34 ) * ( 0.65 + 0.35 * step( 0.45, fract( q.y * G.x * 11.0 ) ) ), box * 0.85 * sharp ); a *= 1.0 - 0.35 * sharp * box * smoothstep( 0.0, -0.03, b.y + 0.01 ) * step( q.y, 0.12 ); glass *= 1.0 - box;
          a *= 1.0 - 0.14 * sharp * curtain * smoothstep( 0.03 + px.y, 0.0, min( q.y, 1.0 - q.y ) );
        }
        vec3 r = reflect( -E, n ); float f = 0.05 + 0.95 * pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 ), away = tall( w.xz + r.xz * 40.0, 4.0 ), clear = smoothstep( away - 16.0, away + 6.0, w.y + r.y * 40.0 );
        mirrors = ( glass * ( 0.14 + f + 0.10 * curtain ) + 0.02 ) * clear; shine += sunlight() * glass * pow( max( dot( r, uSun ), 0.0 ), 180.0 ) * 5.0 * clear * sunny( w, n );
        if ( night > 0.0 ) {
          vec4 one = vec4( 0.0 ), sum = one; if ( blur < 1.0 ) one = inside( id, dice, H, H.w ); if ( blur > 0.0 ) sum = throng( c, px, dice, H, H.w ); float on = one.a * smoothstep( 0.1 + 0.5 * h2( id + 3.0 ), 0.25 + 0.55 * h2( id + 3.0 ), uDusk ), h5 = h2( id + 41.0 ), drawn = step( 0.45, h5 ) * ( 1.0 - 0.75 * H.w ), room = mix( mix( 0.30, 1.25, smoothstep( 0.25, 0.92, q.y ) ) * ( 0.75 + 0.5 * ns( vec2( q.x * 5.0 + h5 * 40.0, q.y * 4.0 + id.y ) ) ), 0.70 + 0.12 * sin( q.x * 80.0 ) * ( 1.0 - blur ), drawn * 0.8 ), peek = smoothstep( 120.0, 60.0, dist ) * ( 1.0 - drawn * 0.85 );
          if ( peek > 0.0 && on > 0.0 ) room = mix( room, chamber( q, G.yx, vec3( dot( -E.xz, side ), -E.y, max( dot( E, n ), 0.03 ) ), id, H.w ), peek );
          glow = mix( one.rgb * on * room * pane * glass * 1.5, sum.rgb * sum.a * smoothstep( 0.42, 0.10, ar ) * 0.75 * smoothstep( 0.2, 0.7, uDusk ), blur );
        }
      }
    } else if ( kind == 2.0 && n0.y > 0.8 ) a = mix( a, vec3( 0.085, 0.082, 0.080 ) * ( 0.8 + 0.4 * grit( mod( w.xz, 16.0 ) * 55.0 ) ), 0.45 );
    // the towers everybody knows wear their own lights
    if ( known > 0.0 && w.y > 18.0 && abs( n0.y ) < 0.35 && uDusk > 0.15 ) glow += famous( w, n, normalize( vec2( -n.z, n.x ) ) ) * smoothstep( 0.15, 0.55, uDusk );
    vec3 c = a * light( w, n ) + shine; if ( mirrors > 0.0 || glassy > 0.0 ) { vec3 r = reflect( -E, n ); if ( glassy > 0.0 ) mirrors = glassy * ( 0.04 + 0.96 * pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 ) ) * 0.5; c += heaven( vec3( r.x, abs( r.y ), r.z ) ) * mirrors; }
    if ( uRain > 0.01 && n.y > 0.8 ) c = c * ( 1.0 - 0.35 * uRain ) + heaven( reflect( -E, n ) ) * 0.10 * uRain;
    gl_FragColor = vec4( air( c + glow, w ), 1.0 );
  }`

const FAR_V = owned(corners(`${HOUSE} attribute float what; attribute vec4 way; varying vec2 u; flat varying vec4 H; flat varying float known; flat varying vec3 N; flat varying float kind, dice;`, `u = uv; N = way.xyz; kind = mod( what, 256.0 ); dice = floor( what / 256.0 );`))
/** Further off: the photographed walls, a glint in the glass, and by night the windows. */
const FAR_F = `uniform sampler2D map; varying vec3 w; varying vec2 u; flat varying vec4 H; flat varying float known; flat varying vec3 N; flat varying float kind, dice; ${NOISE} ${WIDE} ${WINDOWS} ${FAMOUS}
  void main() {
    vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec3 n0 = normalize( N ), n = dot( n0, E ) < 0.0 ? -n0 : n0, glim = lamps( w, n );
    vec3 a = texture2D( map, u ).rgb, glow = vec3( 0.0 ); float lum = dot( a, vec3( 0.3, 0.59, 0.11 ) ), mirrors = 0.0; a = abs( n0.y ) < 0.35 ? mix( vec3( lum ), a, 0.84 ) : n0.y > 0.8 && kind < 0.5 && dist < 1600.0 ? max( a + ( a - textureLod( map, u, 2.0 ).rgb ) * 0.9, a * 0.4 ) : mix( vec3( lum ), a, 1.12 );
    if ( kind < 0.5 && abs( n0.y ) < 0.35 ) {
      vec2 side = normalize( vec2( n0.z, -n0.x ) + 1e-6 ), g = vec2( dot( w.xz, side ) / 3.0, w.y / 3.15 ), id = floor( g ), q = fract( g ), px = fwidth( g ); float size = max( px.x, px.y ), blur = smoothstep( 0.35, 1.0, size ), glass = smoothstep( 0.24, 0.07, lum ), pane = smoothstep( 0.10, 0.18, q.x ) * smoothstep( 0.90, 0.82, q.x ) * smoothstep( 0.22, 0.30, q.y ) * smoothstep( 0.86, 0.78, q.y );
      a = mix( a, a * mix( 1.18, 0.55, pane ), 1.0 - blur );
      vec3 r = reflect( -E, n ); mirrors = glass * ( 0.16 + pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 ) ) * smoothstep( -0.02, 0.10, r.y );
      if ( uDusk > 0.15 ) { vec3 one = vec3( 0.0 ), sum = one; if ( blur < 1.0 ) { vec4 o = inside( id, dice, H, H.w ); one = o.rgb * o.a * pane; } if ( blur > 0.0 ) { vec4 o = throng( g, px, dice, H, H.w ); sum = o.rgb * o.a * 0.62; } glow = mix( one, sum, blur ) * smoothstep( 0.15, 0.65, uDusk ) * mix( glass, 0.45, blur * 0.8 ) * 1.6; }
      glow *= smoothstep( 2.0, 6.0, over_ );
    }
    // the towers everybody knows wear their own lights
    if ( known > 0.0 && w.y > 18.0 && abs( n0.y ) < 0.35 && uDusk > 0.15 ) glow += famous( w, n, normalize( vec2( -n.z, n.x ) ) ) * smoothstep( 0.15, 0.55, uDusk );
    vec3 c = a * ( shade( w, n ) + glim ); if ( mirrors > 0.0 ) { vec3 r = reflect( -E, n ); c += heaven( vec3( r.x, abs( r.y ), r.z ) ) * mirrors; }
    // far off one cannot see the lamps, only what they light
    glow += ( a + 0.03 ) * glim * smoothstep( 300.0, 1500.0, dist ) * 1.6;
    gl_FragColor = vec4( air( c + glow, w ), 1.0 );
  }`

let boards = { value: null as THREE.Texture | null }
export const setBoards = (t: { value: THREE.Texture | null }) => { boards = t }
export function facade(map: THREE.Texture | null, near: boolean, rooms: { value: THREE.Texture | null }) {
  return near ? new THREE.ShaderMaterial({ uniforms: { ...lights(), ...touched, map: { value: map }, uBoards: boards, uRooms: rooms }, vertexShader: NEAR_V, fragmentShader: dots(NEAR_F), side: THREE.DoubleSide })
    : new THREE.ShaderMaterial({ uniforms: { ...lights(), map: { value: map } }, vertexShader: FAR_V, fragmentShader: dots(FAR_F), side: THREE.DoubleSide })
}
