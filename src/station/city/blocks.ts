import { SHOP_GLSL, shopSigns, stock, shelves } from './shops'
import * as THREE from 'three'
import { ease } from '../engine'
import { load } from '../net'
import { breath } from '../breath'
import { hollow } from './hollow'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { DAYLIGHT, NOISE, sky, WETTING } from './light'
import { shine } from './ground'
import { Walls } from './walls'
import { now, orderAt } from '../placing'
import { levelled } from './pads'
import { show, BULB_GLSL, SHOW_GLSL } from './shows'
import { FAMOUS } from './famous'
import { slow, TOUCH_GLSL, touched } from './touch'
import { fits, LATELY, MB, ROOM, spare, type Held } from './budget'

/** The streets themselves: real buildings, bridges, trees and ground, from the Lands Department's open 3D map of
 * Hong Kong, repacked in blocks of 125 metres (see station/city). A block near the camera is drawn in full; one
 * further off has a quarter of the shapes and smaller pictures. */

interface Part { q: number; nv: number; ni: number; v: [number, number]; i: [number, number] }
interface Entry { id: string; o: [number, number]; s: number; p: number; lo: number[]; hi: number[] }
interface Look { meshes: THREE.Mesh[]; maps: THREE.Texture[]; size: number }
/** From how many metres on the walls are painted simply: without what the glass mirrors, the rooms behind it and strings of bulbs.
 * That is a third of the work on a slow graphics card. Others only do it in the mirror. */
const plain = { from: 1e9, uPlain: { get value() { return now.mirror ? Math.min(plain.from, 40) : plain.from } } }
const SY = 560 / 65535, OY = 40

const VERT = `attribute float what, wall; varying vec3 w, rel; varying vec2 u; flat varying float kind; flat varying float dice; flat varying float faces;
  void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; rel = w - cameraPosition; u = uv; faces = wall; kind = mod( what, 256.0 ); dice = floor( what / 256.0 ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = `uniform sampler2D map, uMirror; uniform float uLevel, uPlain; uniform mat4 projectionMatrix; varying vec3 w, rel; varying vec2 u; flat varying float kind; flat varying float dice; flat varying float faces; ${NOISE} ${DAYLIGHT} ${WETTING} ${SHOW_GLSL} ${BULB_GLSL} ${FAMOUS} ${SHOP_GLSL} ${TOUCH_GLSL}
  void main() {
    vec3 E = normalize( cameraPosition - w ), n = normalize( cross( dFdx( rel ), dFdy( rel ) ) ); if ( dot( n, E ) < 0.0 ) n = -n;
    // the way along a wall, in steps of about a degree, so that the pieces of one wall agree on it
    float turn_ = floor( atan( n.x, n.z ) * 64.0 + 0.5 ) / 64.0;
    if ( faces > 1.0 ) { vec2 f_ = vec2( sin( faces - 10.0 ), cos( faces - 10.0 ) ); float d_ = dot( normalize( n.xz + 1e-6 ), f_ ); if ( abs( d_ ) > 0.989 ) { turn_ = faces - ( d_ < 0.0 ? 13.14159265 : 10.0 ); if ( abs( n.y ) < 0.3 ) n = normalize( vec3( sin( turn_ ) , n.y, cos( turn_ ) ) ); } }
    vec2 along = vec2( cos( turn_ ), -sin( turn_ ) );
    vec3 a = texture2D( map, u ).rgb; float lum = dot( a, vec3( 0.3, 0.59, 0.11 ) ), dist = distance( w, cameraPosition ); bool book_ = uDeal.z > 0.0 && kind == 8.0 && w.z > 1000.0, plain_ = dist > uPlain && ( kind < 0.5 || kind == 8.0 ) && !book_;
    if ( kind == 4.0 ) n = normalize( n + vec3( 0.0, 0.7, 0.0 ) );
    if ( dist < 60.0 ) lum = mix( dot( textureLod( map, u, 2.0 ).rgb, vec3( 0.3, 0.59, 0.11 ) ), lum, smoothstep( 20.0, 60.0, dist ) ); // grain in the picture must not cut holes in the windows
    a = mix( vec3( lum ), a, 1.12 ); // the photographs were taken through haze
    // close to, the picture from the air is a blur. Its colour stays; floors get paving and walls the grain of concrete
    float near = kind == 8.0 ? 0.0 : smoothstep( 26.0, 5.0, dist );
    if ( near > 0.0 ) {
      vec3 soft = textureLod( map, u, 3.0 ).rgb; float s = dot( soft, vec3( 0.3, 0.59, 0.11 ) ); vec2 m = mod( abs( n.y ) > 0.6 ? w.xz : vec2( dot( w.xz, normalize( vec2( -n.z, n.x ) + 1e-5 ) ), w.y ), 16.0 ); float g1 = grit( m * 48.0 ), g2 = grit( m * 150.0 );
      if ( n.y > 0.95 && ( kind == 1.0 || kind == 7.0 ) ) {
        vec2 q = w.xz / vec2( 0.6, 0.3 ); q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 f = fract( q ), px = fwidth( q ); vec2 e = min( f, 1.0 - f ); float joint = 1.0 - smoothstep( 0.010, 0.022 + px.x, e.x ) * smoothstep( 0.020, 0.044 + px.y, e.y );
        vec3 stone = mix( soft, vec3( s ) * vec3( 1.07, 1.0, 0.90 ), 0.65 ) * ( 0.88 + 0.24 * h2( mod( floor( q ), 512.0 ) ) ) * ( 1.0 + ( g1 - 0.5 ) * 0.28 + ( g2 - 0.5 ) * 0.34 ) * ( 1.0 - 0.42 * joint ); a = mix( a, stone, near );
        n = normalize( n + near * vec3( g1 - 0.5, 0.0, g2 - 0.5 ) * 0.10 );
      } else a = mix( a, mix( a, soft, 0.35 ) * ( 1.0 + ( g1 - 0.5 ) * 0.16 + ( g2 - 0.5 ) * 0.22 ) * ( 0.94 + 0.12 * ns( w.xz * 0.9 + w.y ) ), near );
    }
    // the long benches there: their fronts lay in shadow when the picture was taken
    if ( kind == 1.0 && w.y > 9.0 && w.y < 9.85 && abs( n.y ) < 0.5 && w.x < -40.0 && w.z > 112.0 ) a = mix( vec3( 0.27, 0.235, 0.20 ) * ( 0.75 + 0.35 * step( 0.12, fract( ( w.y - 9.0 ) / 0.17 ) ) ), a, 0.25 );
    // the railings of the viewing deck: seen from the air they were a dark smear, so they are drawn here, bar by bar
    if ( kind == 10.0 && ( w.y > 9.04 || abs( n.y ) > 0.5 ) ) {
      float way = floor( atan( n.x, n.z ) * 24.0 + 0.5 ) / 24.0, s = dot( w.xz, vec2( -cos( way ), sin( way ) ) ), h = w.y - 9.04, px = min( length( vec3( fwidth( w.x ), fwidth( w.y ), fwidth( w.z ) ) ), 0.3 ) * 0.7, top = 0.86, q = ( fract( h / 0.17 ) - 0.5 ) * 0.17, t = ( fract( s / 1.6 ) - 0.5 ) * 1.6, up = 0.0;
      if ( abs( n.y ) < 0.5 ) {
        if ( h > top ) up = clamp( ( h - top ) / 0.05 - 1.0, -1.0, 1.0 ); else if ( abs( t ) < max( 0.032, px * 0.6 ) ) up = 0.0; else if ( abs( q ) < max( 0.013, px * 0.6 ) ) up = clamp( q / 0.013, -1.0, 1.0 ); else if ( px < 0.05 || mod( floor( gl_FragCoord.x ) + floor( gl_FragCoord.y ), 2.0 ) < 0.5 ) discard;
        n = normalize( n + vec3( 0.0, up * 1.2, 0.0 ) );
      }
      vec3 r = reflect( -E, n ); a = vec3( 0.34, 0.35, 0.36 ); gl_FragColor = vec4( air( a * light( w, n ) + heaven( vec3( r.x, abs( r.y ), r.z ) ) * 0.14, w ), 1.0 ); return;
    }
    // museum walls are clad in small tiles; the ferry pier, the bus station and the painted hoardings are not
    if ( kind == 7.0 && abs( n.y ) < 0.6 && dist < 30.0 && w.x > -192.0 && a.b < a.g * 1.25 + 0.02 ) { vec2 q = vec2( dot( w.xz, along ), w.y ) / vec2( 0.24, 0.12 ); q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 f = fract( q ), px = fwidth( q ); float j = 1.0 - smoothstep( 0.03, 0.06 + px.x, min( f.x, 1.0 - f.x ) ) * smoothstep( 0.06, 0.12 + px.y, min( f.y, 1.0 - f.y ) ); a *= mix( 1.0, ( 0.90 + 0.2 * h2( mod( floor( q ), 512.0 ) ) ) * ( 1.0 - 0.26 * j ), smoothstep( 30.0, 14.0, dist ) * smoothstep( 1.2, 0.4, max( px.x, px.y ) ) ); }
    vec3 shine_ = vec3( 0.0 ); float glassy = -1.0; if ( kind < 0.5 && abs( n.y ) < 0.3 && dist < 62.0 && !( w.x > -218.0 && w.x < -192.0 && w.z > 107.0 && w.z < 136.0 ) ) shopfront( w, E, along, dist, dice, n, a, shine_, glassy );
    vec3 c = a * light( w, n ), glow = vec3( 0.0 ); float mirrors = 0.0; bool named = false, flat_ = false;
    // rain on paving, decks and roofs: darker, and it throws back the sky and the lamps
    if ( uSoak.x > 0.01 && n.y > 0.9 && kind != 8.0 && tall( w.xz, 0.0 ) < w.y + 1.5 ) {
      float dip_ = dips( w.xz ), soak_ = soaked( w.xz, dip_, smoothstep( 38.0, 6.0, dist ) ), pud = soak_ * smoothstep( 0.30, 0.62, dip_ ), wake_; float fr = min( 0.03 + 0.97 * pow( 1.0 - max( E.y, 0.0 ), 5.0 ), 0.6 ), here = smoothstep( 1.6, 0.4, abs( w.y - uLevel ) );
      c *= 1.0 - soak_ * mix( 0.42, 0.66, pud ); c = mix( c, c / ( 1.0 + 1.5 * max( c.r, max( c.g, c.b ) ) ), soak_ );
      vec4 s_ = projectionMatrix * viewMatrix * vec4( w, 1.0 ); vec2 v_ = s_.xy / s_.w * 0.5 + 0.5; v_.x = 1.0 - v_.x; v_ += ( vec2( ns( w.xz * 9.0 + t * 2.0 ), ns( w.zx * 9.0 - t * 2.0 ) ) - 0.5 ) * mix( 0.03, 0.008, pud ) / ( 1.0 + dist * 0.05 ); v_ += ripples( w.xz, dist, pud, soak_, wake_ ); c *= 1.0 + 0.5 * wake_;
      float lod_ = mix( 3.2, 0.8, pud ); vec3 m_ = textureLod( uMirror, clamp( v_, 0.002, 0.998 ), lod_ ).rgb * 0.4 + textureLod( uMirror, clamp( v_ + vec2( 0.0, 0.03 ), 0.002, 0.998 ), lod_ + 1.0 ).rgb * 0.3 + textureLod( uMirror, clamp( v_ - vec2( 0.0, 0.03 ), 0.002, 0.998 ), lod_ + 1.0 ).rgb * 0.3;
      flat_ = true; mirrors = soak_ * mix( 0.5, 0.95, pud ) * fr; c += mirrors * here * min( m_, vec3( 5.0 ) ); mirrors *= 1.0 - here;
    }
    if ( glassy >= 0.0 ) { vec3 r = reflect( -E, n ); float f = 0.04 + 0.96 * pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 ), away = tall( w.xz + r.xz * 30.0, 4.0 ), sky_ = smoothstep( away - 14.0, away + 6.0, w.y + r.y * 30.0 ); c += shine_; mirrors = f * glassy * ( 0.25 + 0.75 * sky_ ); }
    if ( glassy < 0.0 && ( kind < 0.5 || kind > 5.5 ) && abs( n.y ) < 0.35 && !( w.y < 10.5 && w.x > -215.0 && w.x < -40.0 && w.z > 112.0 && w.z < 195.0 ) && !plain_ ) {
      // windows: whatever is dark in the photograph is glass. It mirrors the sky, and after sunset some of it is lit from inside
      vec3 around = textureLod( map, u, 5.0 ).rgb; float ar = dot( around, vec3( 0.3, 0.59, 0.11 ) ), glass = max( smoothstep( 0.03, 0.12, ar - lum ), smoothstep( 0.10, 0.04, ar ) ) * smoothstep( 0.24, 0.10, lum ); vec3 r = reflect( -E, n ); float f = 0.05 + 0.95 * pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 );
      float away = tall( w.xz + r.xz * 30.0, 4.0 ), clear = smoothstep( away + 6.0, away - 14.0, w.y + r.y * 30.0 ); clear = 1.0 - clear;
      mirrors = ( glass * ( 0.16 + f ) + 0.02 ) * clear; c += sunlight() * glass * pow( max( dot( r, uSun ), 0.0 ), 180.0 ) * 5.0 * clear;
      vec2 side = normalize( vec2( -n.z, n.x ) ); vec2 g = vec2( dot( w.xz, side ) / 2.7, w.y / 3.3 ), id = floor( g ), q = fract( g ); float k = h2( id + dice * 1.7 ), whole = h2( vec2( id.y, dice ) );
      float on = step( k, 0.30 + 0.25 * step( 0.86, whole ) ) * smoothstep( 0.1 + 0.5 * h2( id + 3.0 ), 0.25 + 0.55 * h2( id + 3.0 ), uDusk ); vec2 px = fwidth( g ); float blur = smoothstep( 0.35, 1.1, max( px.x, px.y ) );
      float pane = smoothstep( 0.06, 0.14, q.x ) * smoothstep( 0.94, 0.86, q.x ) * smoothstep( 0.20, 0.28, q.y ) * smoothstep( 0.90, 0.82, q.y ); pane = mix( pane, 0.55, blur ); float many = exp2( max( 0.0, ceil( log2( max( px.x, px.y ) * 1.5 ) ) ) ), some = h2( floor( g / many ) + dice * 3.1 ); on = mix( on, 0.34 * ( 0.16 + 2.6 * some * some * some * some * some ) * smoothstep( 0.2, 0.7, uDusk ), blur ); // too small to tell apart: here a bright handful, there a dark one
      if ( uPress.x > 0.0 && ( kind < 0.5 || kind == 8.0 ) && max( glass, blur ) > 0.01 ) { vec2 m_ = ( floor( g / many ) + 0.5 ) * many; on = max( on, stir( vec3( w.x + side.x * ( m_.x * 2.7 - dot( w.xz, side ) ), m_.y * 3.3, w.z + side.y * ( m_.x * 2.7 - dot( w.xz, side ) ) ), h2( floor( g / many ) + dice * 1.7 + 0.5 ), dice ) ); }
      // behind the glass: a ceiling lamp, darker below, and in many a curtain drawn part of the way
      float h5 = h2( id + 41.0 ), drawn = step( 0.45, h5 ) * smoothstep( 0.0, 0.04, h5 * 0.8 - abs( q.x - 0.5 ) * 1.4 + 0.1 ); float room = mix( 0.30, 1.25, smoothstep( 0.25, 0.92, q.y ) ) * ( 0.75 + 0.5 * ns( vec2( q.x * 5.0 + k * 40.0, q.y * 4.0 + id.y ) ) ); room = mix( room, 0.62, drawn * 0.7 );
      // near enough to look in: the room itself, found by following the line of sight into a box
      float lit_ = 0.0, peek_ = smoothstep( 130.0, 80.0, dist ) * ( 1.0 - blur );
      if ( peek_ > 0.0 && on > 0.0 ) {
        vec3 at = vec3( q * vec2( 2.7, 3.3 ), 0.0 ), dir = vec3( dot( -E.xz, side ), -E.y, max( dot( E, n ), 0.03 ) ), box = vec3( 2.7, 2.95, 3.2 + 2.0 * h2( id + 51.0 ) ); at.y = min( at.y, 2.9 ); vec3 hit = ( step( vec3( 0.0 ), dir ) * box - at ) / ( dir + ( step( vec3( 0.0 ), dir ) - 0.5 ) * 1e-4 );
        float d_ = min( hit.x, min( hit.y, hit.z ) ); vec3 p = at + dir * d_; float lamp_ = length( ( p - vec3( 1.35, 2.7, box.z * 0.5 ) ) * vec3( 1.0, 0.7, 0.8 ) ), v_ = 0.95 / ( 0.5 + lamp_ * lamp_ * 0.42 );
        if ( d_ == hit.y ) v_ = dir.y > 0.0 ? mix( 0.8, 3.2, smoothstep( 0.34, 0.26, length( p.xz - vec2( 1.35, box.z * 0.5 ) ) ) ) : v_ * 0.45;
        else if ( d_ == hit.z ) { float w_ = 0.5 + 1.2 * h2( id + 61.0 ), x_ = 0.3 + 0.9 * h2( id + 63.0 ); v_ *= p.x > x_ && p.x < x_ + w_ && p.y < 0.9 + 1.3 * step( 0.5, h2( id + 67.0 ) ) ? 0.34 : p.y > 1.45 && p.y < 2.05 && abs( p.x - x_ - w_ * 0.5 ) < 0.35 ? 0.6 : 1.0; }
        else v_ *= 0.8;
        float hang = drawn * ( 0.70 + 0.16 * sin( q.x * 95.0 ) ); v_ = mix( v_, hang, step( 0.001, drawn ) * 0.9 );
        vec2 bar_ = smoothstep( vec2( 0.012 ) + px * 0.5, vec2( 0.018 ) + px * 1.5, abs( vec2( q.x - 0.5, q.y - 0.70 ) ) ); bar_.x = mix( 0.12, 1.0, min( bar_.x, bar_.y ) ); v_ *= bar_.x; room = mix( room, v_, peek_ ); lit_ = on * pane * bar_.x * peek_ * glass * 1.25;
      }
      pane *= mix( room, 0.8, blur );
      vec3 warm = mix( vec3( 1.0, 0.62, 0.30 ), vec3( 0.80, 0.90, 1.0 ), step( 0.66, h2( id + dice + 9.0 ) ) ) * ( 0.35 + 0.9 * h2( id + 21.0 ) );
      if ( kind < 0.5 || kind > 7.5 ) glow = warm * on * pane * mix( glass, 0.45 * smoothstep( 0.42, 0.12, ar ), blur * 0.8 ) * ( kind == 8.0 ? 2.6 : 1.25 );
      if ( lit_ > 0.01 && uPress.y > 0.0 ) glow = home( w, n, dice, lit_, glow );
      if ( book_ ) glow = ledger( w, n, dice, glow );
      named = kind == 8.0;
    }
    if ( plain_ && LEAFLESS && abs( n.y ) < 0.35 ) {
      vec2 side = normalize( vec2( -n.z, n.x ) ), g = vec2( dot( w.xz, side ) / 2.7, w.y / 3.3 ), id = floor( g ), q = fract( g ), px = fwidth( g ); float glass = smoothstep( 0.24, 0.10, lum ), blur = smoothstep( 0.35, 1.1, max( px.x, px.y ) ), late_ = h2( id + 3.0 );
      float many = exp2( max( 0.0, ceil( log2( max( px.x, px.y ) * 1.5 ) ) ) ), some = h2( floor( g / many ) + dice * 3.1 ), on = step( h2( id + dice * 1.7 ), 0.33 ) * smoothstep( 0.1 + 0.5 * late_, 0.25 + 0.55 * late_, uDusk ), pane = smoothstep( 0.06, 0.14, q.x ) * smoothstep( 0.94, 0.86, q.x ) * smoothstep( 0.20, 0.28, q.y ) * smoothstep( 0.90, 0.82, q.y );
      on = mix( on, 0.34 * ( 0.16 + 2.6 * some * some * some * some * some ) * smoothstep( 0.2, 0.7, uDusk ), blur ); if ( uPress.x > 0.0 && max( glass, blur ) > 0.01 ) { vec2 m_ = ( floor( g / many ) + 0.5 ) * many; on = max( on, stir( vec3( w.x + side.x * ( m_.x * 2.7 - dot( w.xz, side ) ), m_.y * 3.3, w.z + side.y * ( m_.x * 2.7 - dot( w.xz, side ) ) ), h2( floor( g / many ) + dice * 1.7 + 0.5 ), dice ) ); }
      pane = mix( pane, 0.55, blur ) * 0.8; mirrors += glass * 0.2 + 0.01; // a shop has its own already
      glow = mix( vec3( 1.0, 0.62, 0.30 ), vec3( 0.80, 0.90, 1.0 ), step( 0.66, h2( id + dice + 9.0 ) ) ) * ( 0.35 + 0.9 * h2( id + 21.0 ) ) * on * pane * mix( glass, 0.3, blur * 0.8 ) * ( kind == 8.0 ? 2.6 : 1.25 );
      named = kind == 8.0;
    }
    // written once for every kind of wall: a longer shader is a slower one, also where it is skipped
    if ( mirrors > 0.0 ) { vec3 r = reflect( -E, flat_ ? vec3( 0.0, 1.0, 0.0 ) : n ); c += heaven( vec3( r.x, abs( r.y ), r.z ) ) * mirrors; }
    if ( named ) glow += famous( w, n, normalize( vec2( -n.z, n.x ) ) ) * smoothstep( 0.15, 0.55, uDusk );
    if ( kind == 8.0 ) { c *= 1.0 - 0.45 * smoothstep( 0.4, 1.0, uDusk ); FAR_LIGHT }
    // the clock tower stands in floodlight, brightest at the foot
    if ( kind == 6.0 ) glow += a * vec3( 1.0, 0.70, 0.40 ) * smoothstep( 0.1, 0.6, uDusk ) * ( 0.35 + 1.5 * exp( -max( w.y - 5.0, 0.0 ) * 0.05 ) ) * ( 0.7 + 0.3 * abs( n.x ) );
    vec4 film_ = kind == 7.0 || kind == 9.0 ? shows( w, n ) : vec4( 0.0 );
    if ( kind == 7.0 ) glow += a * vec3( 0.95, 0.62, 0.42 ) * smoothstep( 0.1, 0.6, uDusk ) * 0.42 * exp( -max( w.y - 6.0, 0.0 ) * 0.055 ) * ( 1.0 - abs( n.y ) );
    gl_FragColor = vec4( air( ( c + glow ) * ( 1.0 - 0.82 * film_.a ) + film_.rgb * 1.35 + ( kind == 4.0 || kind == 8.0 || plain_ ? vec3( 0.0 ) : bulbs( w, n ) ), w ), 1.0 );
  }`

/** A shader with parts of it exchanged. A part that is not there is a mistake, and says so at once: a silent one
 * once left the whole city undrawn from the Peak. */
class Text extends String {
  swap(a: string, b: string) { if (!this.includes(a)) throw new Error(`not in the shader: ${a.slice(0, 60)}`); return new Text(this.replace(a, () => b)) }
}

/** Seen from the Peak: the camera and the city do not share a frame there, and light rises from the streets between
 * the towers. From kilometres away one cannot see lamps, only what they light. */
const ALOFT = {
  vertex: new Text(VERT).swap('attribute float what, wall;', 'attribute float what, wall; uniform mat4 uHome; uniform vec3 uEye;').swap('w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; rel = w - cameraPosition;', 'vec4 at_ = modelMatrix * vec4( position, 1.0 ); w = ( uHome * at_ ).xyz; rel = w - uEye;').swap('viewMatrix * vec4( w, 1.0 )', 'viewMatrix * at_'),
  // leaves: greener than red or blue, however dark. Nobody has a lamp on in a tree
  fragment: new Text(`uniform float uHill; uniform vec3 uEye; uniform sampler2D uUnder; uniform vec4 uMap;\n${new Text(FRAG).swap('LEAFLESS', 'leaf < 0.5').swap('FAR_LIGHT', '').swap('    vec3 shine_ =', '    vec3 wide_ = textureLod( map, u, 2.5 ).rgb + 0.004; float leaf = max( smoothstep( 1.02, 1.12, wide_.g / max( wide_.r, wide_.b * 1.15 ) ), uHill * smoothstep( 330.0, 260.0, dist ) ); a = mix( a, vec3( lum ) * vec3( 0.80, 1.0, 0.72 ), leaf * 0.6 );\n    vec3 shine_ =').swap('* smoothstep( 0.24, 0.10, lum );', '* smoothstep( 0.24, 0.10, lum ) * ( 1.0 - leaf );').swap('glow = warm * on * pane *', 'glow = ( 1.0 - leaf ) * warm * on * pane *')}`.replaceAll('cameraPosition', 'uEye')).swap('    gl_FragColor = vec4( air( ( c + glow )', `    float under_ = texture2D( uUnder, ( w.xz - uMap.xy ) / uMap.zw ).r * 255.0, over = w.y - under_;
    glow += ( a + 0.03 ) * vec3( 1.0, 0.52, 0.20 ) * exp( -max( over - 3.0, 0.0 ) / 13.0 ) * ( 1.0 - 0.93 * leaf ) * mix( 1.0, 0.12, smoothstep( 110.0, 230.0, under_ ) ) * ( 0.5 + 1.6 * pow( ns( w.xz * 0.021 ), 2.0 ) ) * uDusk * 3.4 * mix( mix( 0.17, 0.9, smoothstep( 120.0, 1300.0, dist ) ), 1.0, uHill );
    gl_FragColor = vec4( air( ( c + glow )`),
}

const ACROSS = new Text(FRAG).swap('FAR_LIGHT', 'if ( w.x > -575.0 && w.x < -495.0 && w.z > 1075.0 && w.z < 1160.0 ) discard; /* a breakwater the map has under water */ glow += ( mix( a, vec3( lum ), w.z < 300.0 ? 0.6 : 0.0 ) + 0.04 ) * ( w.z < 300.0 ? vec3( 1.0, 0.66, 0.36 ) : vec3( 1.0, 0.56, 0.24 ) ) * exp( -max( w.y - 6.0, 0.0 ) / 12.0 ) * ( 0.5 + 1.6 * pow( ns( w.xz * 0.021 ), 2.0 ) ) * smoothstep( 0.3, 0.9, uDusk ) * mix( w.z < 300.0 ? ( 0.7 + 0.8 * smoothstep( 60.0, 220.0, dist ) + 1.6 * smoothstep( 60.0, 220.0, dist ) * step( 0.9, abs( n.y ) ) * smoothstep( 9.0, 6.0, w.y ) ) * mix( 1.0, 0.26, smoothstep( 0.45, 1.0, uDusk ) ) : 0.42, 3.0, smoothstep( 300.0, 1300.0, dist ) );')

/** Nearby, the hills between the towers: the scan has their trees as a crumpled sheet, so it is given leaves, and no windows. */
const STREET = new Text(ACROSS).swap('LEAFLESS', 'leaf < 0.5').swap('    vec3 shine_ =', `    vec3 wide_ = textureLod( map, u, 2.5 ).rgb + 0.004; float leaf = 0.0;
    if ( ( kind < 0.5 || kind == 8.0 ) && w.z < -96.0 && w.y < 62.0 ) { // green, or crumpled: walls stand upright and floors lie flat
      float tilt = abs( n.y ); vec2 hill = abs( w.xz - vec2( 391.0, -172.0 ) ) - vec2( 73.0, 74.0 ); bool there = max( hill.x, hill.y ) < 0.0;
      leaf = max( smoothstep( 1.0, 1.08, wide_.g / max( wide_.r, wide_.b * 1.12 ) ) * step( 0.06, tilt ), there ? step( w.y > 17.0 ? -1.0 : 0.04, tilt ) * step( tilt, 0.985 ) : step( 0.22, tilt ) * step( tilt, 0.93 ) ) * smoothstep( 62.0, 48.0, w.y );
    }
    if ( kind == 8.0 && w.z < -96.0 && w.y < 9.0 && abs( n.y ) > 0.9 ) { float g = grit( mod( w.xz, 16.0 ) * 48.0 ); a = mix( a, vec3( lum ) * vec3( 0.80, 0.82, 0.86 ), 0.8 * ( 1.0 - leaf ) ) * ( 1.0 + ( g - 0.5 ) * 0.7 * smoothstep( 40.0, 8.0, dist ) ); }
    if ( leaf > 0.0 ) { vec3 q = w * 2.3; float g = ns( q.xz + q.y ) * 0.5 + ns( q.zy * 2.1 + q.x ) * 0.5, big = ns( w.xz * 0.35 + w.y * 0.3 ); a = mix( a, vec3( 0.10, 0.155, 0.05 ) * ( 0.25 + 1.1 * g ) * ( 0.6 + 0.8 * big ), leaf * 0.9 ); n = normalize( mix( n, normalize( vec3( g - 0.5, 0.75, big - 0.5 ) * 1.4 + n * 0.4 ), leaf ) ); }
    vec3 shine_ =`).swap('kind < 0.5 && abs( n.y ) < 0.3 && dist < 62.0', 'kind < 0.5 && leaf < 0.5 && abs( n.y ) < 0.3 && dist < 62.0').swap('glassy < 0.0 && ( kind', 'glassy < 0.0 && leaf < 0.5 && ( kind')

/** What is only seen from close by: shop fronts, films on the walls, strings of bulbs, people at home, puddles. */
const CLOSE = ['home', 'shopfront', 'ledger', 'shows', 'bulbs', 'famous', 'ripples', 'soaked']
export class Blocks {
  /** The shader of the walls takes seconds to get ready. Until then they are painted with a short one, which has all but what is close by. */
  static short: string | null = null
  private static waiting = new Set<THREE.Mesh>()
  static begin() { this.short = hollow(`${STREET}`, CLOSE) }
  /** The whole one is ready: over to it, a few walls to a picture. */
  static async whole() {
    this.short = null
    let n = 0; for (const m of this.waiting) { const a = m.material as THREE.ShaderMaterial; a.fragmentShader = `${STREET}`; a.needsUpdate = true; if (++n % 16 === 0) await breath() }
    this.waiting.clear()
  }
  root = new THREE.Group()
  near = 190
  private list: { e: Entry; at: THREE.Vector3; box: THREE.Box3; have: (Look | null)[]; due: (Promise<void> | null)[]; wait: number; busy: boolean; shown: number; seen: number }[] = []
  private ktx: KTX2Loader
  private static ktx: KTX2Loader | null = null
  /** the far city has one look only, always drawn */
  private single: boolean
  private from: string
  private going = 0
  private shared = { ...sky, ...show, ...touched, uPlain: plain.uPlain }
  private aloft = false
  /** Every piece of the city that comes in two looks. What they hold in full detail shares one allowance. */
  private static all = new Set<Blocks>()
  /** he is going too fast for full detail to come in time */
  static fast = false
  static get room() { return ease.level > 1 || matchMedia('(hover: none) and (pointer: coarse)').matches ? ROOM.small : ROOM.large }
  /** what is held in full detail just now, all pieces together */
  static get held() { const at: (Held & { of: Blocks; q: Blocks['list'][number] })[] = []; for (const of of Blocks.all) for (const q of of.list) if (q.have[0]) at.push({ of, q, size: q.have[0].size, seen: q.seen, far: q.shown }); return at }
  private static last = 0
  /** a picture's share of a block, shapes included, as the largest so far was: how much the next block will take is reckoned from it */
  private static page = 2.9 * MB
  /** and what is on its way takes up its share already */
  private static coming = 0
  /** Over the allowance, what was in view longest ago goes. Its simple look stays, and it can be fetched again. */
  private static trim(now: number) {
    if (now - Blocks.last < 250) return
    Blocks.last = now; const all = Blocks.held; for (const i of spare(all, Blocks.room - Blocks.coming, now)) if (all[i].q.have[1]) all[i].of.drop(all[i].q)
  }
  private drop(q: Blocks['list'][number]) { const l = q.have[0]; q.have[0] = null; for (const m of l?.meshes ?? []) { Blocks.waiting.delete(m); m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose() } for (const t of l?.maps ?? []) t.dispose() }
  private walls = new Walls()
  constructor(renderer: THREE.WebGLRenderer, from: string, single = false, aloft?: Record<string, THREE.IUniform>) {
    if (aloft) { this.aloft = true; this.shared = { ...this.shared, ...aloft } }
    this.from = from
    this.settle()
    this.single = single
    this.ktx = Blocks.ktx ??= new KTX2Loader().setTranscoderPath('/station/basis/').setWorkerLimit(Math.min(6, Math.max(3, (navigator.hardwareConcurrency || 4) >> 1))).detectSupport(renderer)
  }
  async picture(url: string, sharp: number) { const t = await this.ktx.loadAsync(url); t.anisotropy = sharp; t.userData.size = (t.mipmaps ?? []).reduce((n, m) => n + ((m as { data: { byteLength: number } | null }).data?.byteLength ?? 0), 0); t.onUpdate = () => { for (const m of t.mipmaps ?? []) (m as { data: unknown }).data = null }; return t } // once the graphics card has it, our copy goes: together they were 450 MB
  async open(only = /./) {
    const all = ((await (await load(`${this.from}/index.json`)).json()) as Entry[]).filter((e) => only.test(e.id))
    for (const e of all) { const box = new THREE.Box3(new THREE.Vector3(...e.lo), new THREE.Vector3(...e.hi)); this.list.push({ e, box, at: box.getCenter(new THREE.Vector3()), have: [null, null], due: [null, null], wait: 0, busy: false, shown: -1, seen: 0 }) }
    if (!this.single && !this.aloft) Blocks.all.add(this)
    await MeshoptDecoder.ready
  }
  private paint(map: THREE.Texture | null, short = this.aloft ? null : Blocks.short) { return new THREE.ShaderMaterial({ uniforms: { ...this.shared, uMirror: shine.uMirror, uLevel: shine.uLevel, uSoak: shine.uSoak, uTread: shine.uTread, map: { value: map }, uBoards: { value: this.aloft ? null : shopSigns() }, uRooms: map && !this.aloft ? stock((url, sharp) => this.picture(url, sharp)) : shelves.uRooms }, vertexShader: `${this.aloft ? ALOFT.vertex : VERT}`, fragmentShader: short ?? `${this.aloft ? ALOFT.fragment : STREET}`, side: THREE.DoubleSide }) }
  private moved = false
  /** There are hundreds and they stand still: each is put in its place only when new ones have come or all of them move. */
  private settle() {
    const r = this.root, was = new THREE.Matrix4()
    r.updateMatrixWorld = () => {
      r.updateMatrix()
      if (r.parent) r.matrixWorld.multiplyMatrices(r.parent.matrixWorld, r.matrix); else r.matrixWorld.copy(r.matrix)
      if (!this.moved && was.equals(r.matrixWorld)) return
      this.moved = false; was.copy(r.matrixWorld)
      for (const m of r.children) m.updateMatrixWorld(true)
    }
  }
  /** Something small painted like the walls. Their shader takes the graphics card seconds to get ready, and it can start before a single picture is here. */
  sample(short: string | null = null) {
    const all = new Uint16Array(18), g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(all, 6)
    g.setAttribute('wall', new THREE.BufferAttribute(new Float32Array(3), 1)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('what', new THREE.InterleavedBufferAttribute(ib, 1, 3)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 4, true))
    return new THREE.Mesh(g, this.paint(null, short))
  }
  private async fetchLook(e: Entry, far: number): Promise<Look> {
    const id = e.id, res = await load(`${this.from}/${id}${far ? 's' : ''}.hk`), b = await res.arrayBuffer(), n = new DataView(b).getUint32(0, true)
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { parts: Part[] }, meshes: THREE.Mesh[] = [], maps: THREE.Texture[] = []; let size = 0
    await Promise.all(head.parts.map(async (p) => {
      const map = await this.picture(`${this.from}/${id}_${p.q}${far ? 's' : ''}.ktx2`, far ? 2 : 8)
      const v = new Uint8Array(p.nv * 12), i = new Uint8Array(p.ni * 4)
      MeshoptDecoder.decodeVertexBuffer(v, p.nv, 12, new Uint8Array(b, 4 + n + p.v[0], p.v[1])); MeshoptDecoder.decodeIndexBuffer(i, p.ni, 4, new Uint8Array(b, 4 + n + p.i[0], p.i[1]))
      const all = new Uint16Array(v.buffer), g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(all, 6)
      if (!this.aloft && !this.single && e.hi[1] > 119) for (let k = 0; k < all.length; k += 6) { const y = all[k + 1] * SY - OY, to = y > 119 ? levelled(e.o[0] + all[k] * e.s, y, e.o[1] + all[k + 2] * e.s) : y; if (to !== y) all[k + 1] = Math.round((to + OY) / SY) }
      if (!far && !this.aloft && !this.single) g.setAttribute('wall', new THREE.BufferAttribute(this.walls.read(all, 6, new Uint32Array(i.buffer), e.s, SY, e.o[0], e.o[1]), 1))
      g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('what', new THREE.InterleavedBufferAttribute(ib, 1, 3)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(i.buffer), 1))
      const m = new THREE.Mesh(g, this.paint(map)); if (Blocks.short && !this.aloft) Blocks.waiting.add(m)
      m.scale.set(e.s, SY, e.s); m.position.set(e.o[0], -OY, e.o[1]); m.frustumCulled = false; m.visible = false; m.updateMatrixWorld(); m.matrixAutoUpdate = false
      meshes.push(m); maps.push(map); size += (map.userData.size as number) + v.byteLength + i.byteLength
    }))
    if (!this.single && !far) Blocks.page = Math.max(Blocks.page, size / Math.max(1, e.p))
    return { meshes, maps, size }
  }
  /** Fetch every block's far look; resolves when all of them stand. */
  async outline(done?: (k: number) => void) {
    let k = 0; const queue = [...this.list], work = async () => { for (let q; (q = queue.shift());) { await this.get(q, this.single ? 0 : 1); done?.(++k / this.list.length) } }
    await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(work))
  }
  /** Asked for twice at once, it is fetched once; one that would not come is left alone for a while. */
  private async get(q: Blocks['list'][number], far: number) {
    if (q.have[far]) return
    await (q.due[far] ??= this.fetchLook(q.e, far).then((l) => { q.have[far] = l; this.root.add(...l.meshes); this.moved = true }).catch((err) => { q.wait = performance.now() + 10000; console.warn('a block of the city did not load', err) }).finally(() => { q.due[far] = null }))
  }
  private frustum = new THREE.Frustum()
  private m = new THREE.Matrix4()
  /** What to draw from here, and what to fetch next. */
  step(cam: THREE.PerspectiveCamera) {
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    let best = null as Blocks['list'][number] | null, gap = 1e9
    plain.from = [1e9, 70, 45, 45][ease.level]; slow(ease.level > 1)
    const now = performance.now()
    for (const q of this.list) {
      const d = q.box.distanceToPoint(cam.position), seen = this.frustum.intersectsBox(q.box), want = this.single || d < this.near ? 0 : 1, far = q.have[want] ? want : 1 - want
      q.shown = d; if (want === 0 && (seen || d < 60)) q.seen = now
      for (const f of [0, 1]) for (const m of q.have[f]?.meshes ?? []) { m.visible = f === far && (seen || d < 60); m.renderOrder = orderAt(d) }
      if (want === 0 && !q.have[0] && !q.busy && now > q.wait) { const k = d + (seen ? 0 : 80); if (k < gap) { gap = k; best = q } }
      if (this.single) continue
      if (d > this.near * 1.7 && q.have[0] && q.have[1]) this.drop(q)
    }
    if (!this.single) Blocks.trim(now)
    if (best && this.going < 2 && (this.single || (!Blocks.fast && fits(Blocks.held, best.e.p * Blocks.page, best.shown, Blocks.room - Blocks.coming, now, now - best.seen <= LATELY)))) { const q = best; const due = this.single ? 0 : q.e.p * Blocks.page; Blocks.coming += due; q.busy = true; this.going++; void this.get(q, 0).finally(() => { q.busy = false; this.going--; Blocks.coming -= due }) }
  }
  get waiting() { return this.going }
  /** Every piece of wall there is just now, and whether it belongs to a block drawn in full. */
  each(f: (m: THREE.Mesh, full: boolean) => void) { for (const q of this.list) q.have.forEach((l, k) => l?.meshes.forEach((m) => f(m, k === 0 && !this.single))) }
  get census() { let full = 0, simple = 0; for (const q of this.list) if (q.have[0]?.meshes[0]?.visible) full++; else if (q.have[1]?.meshes[0]?.visible) simple++; return { full, simple, coming: this.going } }
  /** The first thing of the city a line of sight meets: where, how far off, which way it faces and what it is (0 and 8 are houses). Every
   * triangle on the way is tried, which is for a press and not for every picture. */
  hit(o: THREE.Vector3, d: THREE.Vector3, far = 6000) {
    const ray = new THREE.Ray(o, d), at = new THREE.Vector3(); let best = null as { at: THREE.Vector3; far: number; up: number; kind: number } | null
    const on = this.list.flatMap((q) => { const l = q.have.find((l) => l?.meshes[0]?.visible); if (!l) return []; const k = q.box.containsPoint(o) ? 0 : ray.intersectBox(q.box, at)?.distanceTo(o) ?? 1e9; return k < far ? [{ q, l, k }] : [] }).sort((a, b) => a.k - b.k)
    for (const { q: { e }, l, k } of on) {
      if (best && k > best.far) break
      // in the block's own measure, so that its corners can be read as they are
      const ox = (o.x - e.o[0]) / e.s, oy = (o.y + OY) / SY, oz = (o.z - e.o[1]) / e.s, dx = d.x / e.s, dy = d.y / SY, dz = d.z / e.s
      for (const m of l.meshes) {
        const v = (m.geometry.getAttribute('position') as THREE.InterleavedBufferAttribute).data.array as Uint16Array, I = m.geometry.index!.array
        for (let i = 0; i < I.length; i += 3) {
          const a = I[i] * 6, b = I[i + 1] * 6, c = I[i + 2] * 6, ax = v[a], ay = v[a + 1], az = v[a + 2], ux = v[b] - ax, uy = v[b + 1] - ay, uz = v[b + 2] - az, wx = v[c] - ax, wy = v[c + 1] - ay, wz = v[c + 2] - az
          const px = dy * wz - dz * wy, py = dz * wx - dx * wz, pz = dx * wy - dy * wx, det = ux * px + uy * py + uz * pz; if (det === 0) continue
          const tx = ox - ax, ty = oy - ay, tz = oz - az, r = (tx * px + ty * py + tz * pz) / det; if (r < 0 || r > 1) continue
          const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, s = (dx * qx + dy * qy + dz * qz) / det; if (s < 0 || r + s > 1) continue
          const t = (wx * qx + wy * qy + wz * qz) / det; if (t < 0.05 || t >= (best?.far ?? far)) continue
          const nx = (uy * wz - uz * wy) * SY * e.s, ny = (uz * wx - ux * wz) * e.s * e.s, nz = (ux * wy - uy * wx) * SY * e.s
          best = { at: o.clone().addScaledVector(d, t), far: t, up: Math.abs(ny) / Math.hypot(nx, ny, nz), kind: v[a + 3] & 255 }
        }
      }
    }
    return best
  }
}
