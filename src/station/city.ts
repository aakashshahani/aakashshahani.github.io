import * as THREE from 'three'
import { ease, type Engine, type Pose } from './engine'
import type { Ground } from './people'
import { nearWater } from './city/shore'
import { Blocks } from './city/blocks'
import { FAST } from './city/budget'
import type { Inside } from './city/inside'
import { DAYLIGHT, FIELD, NOISE, sky, sunAt } from './city/light'
import { FRONT, move as light } from './city/where'
import { bore, inTube, ISLE, LANDING, MARGIN, MOUTH, off, TUBE, within } from './city/isle-map'
import { every } from './city/quarter-map'
import type { Tunnel } from './city/tunnel'
import type { Isle } from './city/isle'
import { Terrain } from './city/terrain'
import { LEFT_OUT } from './city/big/earth'
import { Cars, ROAM } from './city/cars'
import { Crash } from './city/crash'
import { Drive } from './city/drive'
import { Truck } from './city/splat'
import { GANGWAY, gates, inStairs, PIER, STAIRS, sunk, step as stairStep } from './city/gate'
import { beams, panels } from './city/panels'
import { ChessTable, TABLE } from './city/table'
import { hang, type Hook } from './city/neon'
import { Boats } from './city/boats'
import { Shows } from './city/shows'
import { Chart } from './city/chart'
import type { Strollers } from './city/strollers'
import { Fireworks } from './fireworks'
import type { Fares } from './city/fares'
import type { Promenade } from './promenade'
import type { Crowd } from './people'
import { Heli } from './city/heli'
import { beyond } from './city/big/beyond'
import { Big } from './city/big/big'
import { BIG, HIGH } from './city/big/plan'
import { wide } from './city/big/wide'
import { Rain } from './city/rain'
import { drawn } from './under'
import { Tyres } from './city/tyres'
import { homes, hush, knock, Ledger, tap, visit } from './city/touch'
import { Spill } from './city/spill'
import { roller } from './shopsounds'
import { PADS, pads } from './city/pads'
import { Posts } from './city/street'
import { Rows } from './city/rows/rows'
import { Streets } from './city/streets'
import { stands } from './city/stands'
import type { Post } from './city/acts'
import { Plants, type Plant } from './city/plants'
import { MASK, Pavement, shine } from './city/ground'
import { APART, RISE, Wave } from './city/wave'
import { gale } from './city/gale'
import { Storm } from './city/storm'
import { BEYOND, LAST, Sight } from './placing'
import { load } from './net'

/** The real harbour front of Tsim Sha Tsui, from the clock tower to Nathan Road, to walk about in. */

export const SEA = 1.25
const WHITE = new THREE.Color('#fff0dc')
const SKY_V = 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }'
const SKY_F = `varying vec3 d; uniform float uGale, uScud, uEye; uniform vec2 uBlow; ${NOISE} ${DAYLIGHT}
  float fbm( vec2 p ) { float s = 0.0, a = 0.5; for ( int i = 0; i < 5; i++ ) { s += a * ns( p ); p = mat2( 0.8, 0.6, -0.6, 0.8 ) * p * 2.03 + 3.1; a *= 0.5; } return s; }
  void main() {
    vec3 v = normalize( d ), c = heaven( v ); float s = max( dot( v, uSun ), 0.0 ), day = 1.0 - smoothstep( 0.0, 0.45, uDusk );
    c += day * ( mix( vec3( 1.0, 0.55, 0.22 ), vec3( 0.50, 0.48, 0.42 ), noon_() ) * ( 0.55 * pow( s, 24.0 ) + 0.9 * pow( s, 240.0 ) ) + mix( vec3( 14.0, 9.0, 5.0 ), vec3( 16.0, 15.0, 13.0 ), noon_() ) * smoothstep( 0.99985, 0.99994, s ) );
    if ( v.y > 0.0 ) {
      // two decks of cloud, thin and streaked, lit from under by the low sun, and white in the afternoon
      vec2 p = v.xz / ( v.y + 0.12 ); float a = fbm( p * vec2( 0.55, 1.1 ) + vec2( t * 0.004, 2.0 ) ), b = fbm( p * vec2( 1.6, 3.4 ) + vec2( 9.0 + t * 0.006, a * 1.6 ) );
      float k = smoothstep( 0.47, 0.80, a * 0.62 + b * 0.42 ) * smoothstep( 0.01, 0.16, v.y ); float round_ = pow( s, 3.0 );
      vec3 lit = mix( mix( vec3( 0.52, 0.40, 0.47 ), vec3( 1.9, 0.86, 0.38 ), round_ * 0.85 + 0.15 ), vec3( 0.40, 0.17, 0.17 ) * ( 0.35 + round_ ), smoothstep( 0.0, 0.5, uDusk ) ); lit = mix( lit, mix( vec3( 0.80, 0.86, 0.96 ), vec3( 1.5, 1.45, 1.36 ), round_ ), noon_() ); lit = mix( lit, vec3( 0.0165, 0.0150, 0.0185 ) + vec3( 0.030, 0.021, 0.014 ) * exp( -v.y * 5.0 ), smoothstep( 0.45, 0.95, uDusk ) );
      c = mix( c, lit * ( 0.72 + 0.6 * b ), k * 0.82 );
      if ( uRain > 0.001 ) { float r_ = fbm( p * 1.3 + vec2( t * 0.03, t * 0.012 ) + uBlow * -uScud ); c = mix( c, heaven( v ) * ( 0.45 + 1.15 * r_ ) * ( 1.0 - uGale * ( 0.75 - 1.1 * r_ ) ) * ( 1.0 + 2.0 * uFlash * r_ ), uRain ); }
      if ( uEye > 0.001 ) { // clear overhead, and all round a wall of cloud that turns slowly
float a_ = atan( v.x, v.z ), r_ = fbm( vec2( a_ * 4.0 + v.y * 3.0 + t * 0.05, v.y * 9.0 ) ), top = v.y + 0.22 * ( r_ - 0.5 ), rim = smoothstep( 0.46, 0.34, top ); c = mix( c, mix( vec3( 0.200, 0.140, 0.140 ), vec3( 0.150, 0.158, 0.205 ), smoothstep( 0.02, 0.32, v.y ) ) * ( 0.25 + 1.25 * r_ ) * ( 1.0 + 0.7 * smoothstep( 0.22, 0.40, top ) ), rim * uEye * ( 1.0 - uRain ) ); k = max( k * ( 1.0 - uEye ), rim * uEye ); }
      vec2 q = v.xz / ( v.y + 0.6 ) * 150.0, i = floor( q ); float star = step( 0.9982, h2( i ) ) * smoothstep( 0.32, 0.0, length( fract( q ) - 0.5 ) ) * h2( i + 4.0 ); c += star * ( 1.0 - uRain ) * smoothstep( 0.7, 1.0, uDusk ) * ( 1.0 - k ) * 0.32 * smoothstep( 0.1, 0.5, v.y );
    }
    gl_FragColor = vec4( c, 1.0 );
  }`
const SEA_F = `varying vec3 w; uniform mat4 uLook; uniform sampler2D uMirror, uGround, uWays; uniform float uUp, uBare; uniform mat4 projectionMatrix; ${NOISE} ${DAYLIGHT}
  #ifdef WAVE
  ${RISE}
  #else
  ${APART}
  #endif
  vec2 swell( vec2 p ) { vec2 g = vec2( 0.0 ); float a = 0.055, f = 0.16; vec2 d = vec2( 0.83, 0.55 ); int most = distance( p, cameraPosition.xz ) > 260.0 ? 4 : 7; for ( int i = 0; i < most; i++ ) { float h = dot( p, d ) * f + t * sqrt( f * 9.8 ) * 0.55; g += d * a * cos( h + 1.4 * ns( p * f * 0.4 ) ); d = mat2( 0.737, 0.676, -0.676, 0.737 ) * d; f *= 1.82; a *= 0.86; } return g; }
  void main() {
    #ifdef WAVE
    vec2 steep; vec4 run = water( w.xz, steep ); if ( run.g < 0.015 ) discard;
    #else
    if ( apart( w.xz ) ) discard;
    // under dry land there is none: from kilometres away the two would flicker through each other
    if ( uUp < 0.02 ) { vec2 on_ = ( w.xz - vec2( ${BIG.x}.0, ${BIG.z}.0 ) ) / vec2( ${BIG.w}.0, ${BIG.d}.0 ); if ( on_.x > 0.0 && on_.y > 0.0 && on_.x < 1.0 && on_.y < 1.0 && textureLod( uWays, on_, 0.0 ).g > 0.56 ) discard; }
    #endif
    vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec2 g = swell( w.xz );
    #ifdef WAVE
    g = g * ( 0.35 + 0.65 * smoothstep( 0.3, 4.0, run.g ) ) * ( 1.0 + 0.8 * smoothstep( 1.0, 6.0, run.b ) ) + steep;
    #endif
    float calm = 1.0 / ( 1.0 + dist * 0.006 ); vec3 n = normalize( vec3( -g.x * calm, 1.0, -g.y * calm ) );
    float f = 0.02 + 0.98 * pow( 1.0 - max( dot( n, E ), 0.0 ), 5.0 ); f = min( f, 0.72 );
    vec3 r = reflect( -E, n ); r.y = abs( r.y ); vec4 s = uLook * vec4( w, 1.0 ); vec2 v = s.xy / s.w * 0.5 + 0.5; v.x = 1.0 - v.x;
    // the city upside down, pulled into long broken streaks
    vec3 m = vec3( 0.0 ); float sum = 0.0; for ( int i = -3; i <= 3; i++ ) { float k = 1.0 - abs( float( i ) ) * 0.2; vec2 o = v + vec2( -n.x * 0.10, n.z * 0.16 + float( i ) * 0.010 * ( 0.4 + min( dist / 300.0, 1.0 ) ) ); m += min( textureLod( uMirror, clamp( o, 0.003, 0.997 ), 1.0 + min( dist / 350.0, 1.6 ) ).rgb, vec3( 6.0 ) ) * k; sum += k; }
    vec3 deep = mix( vec3( 0.022, 0.052, 0.063 ), vec3( 0.0028, 0.0046, 0.0098 ), smoothstep( 0.0, 0.6, uDusk ) ) + heaven( vec3( 0.0, 1.0, 0.0 ) ) * 0.05;
    // over the streets it is shallow and brown, with froth along every wall it stands against
    float froth = 0.0; vec2 u = ( w.xz - AREA.xy ) / AREA.zw;
    // from high up one sees no waves, but where the wind lies on the water and where it is smooth, and the tracks the boats leave
    if ( dist > 120.0 ) { vec2 along = vec2( dot( w.xz, vec2( 0.94, 0.34 ) ), dot( w.xz, vec2( -0.34, 0.94 ) ) ); float bend = 0.5 + 0.3 * sin( w.x * 0.0061 + 1.7 * sin( w.z * 0.0043 ) ) + 0.2 * sin( w.z * 0.0107 + w.x * 0.0031 ), slick = ns( along * vec2( 0.0048, 0.013 ) + bend * 3.2 ) * 0.55 + ns( along * vec2( 0.026, 0.062 ) + bend * 5.0 ) * 0.45, far_ = smoothstep( 120.0, 600.0, dist ); deep *= 1.0 + far_ * 0.42 * ( slick - 0.5 ); f = min( f * ( 1.0 + far_ * 0.42 * ( slick - 0.5 ) ), 0.72 ); }
    vec3 zenith = heaven( vec3( 0.0, 1.0, 0.0 ) ), glim = lamps( w, vec3( 0.0, 1.0, 0.0 ) );
    {
      #ifdef WAVE
      float deepness = run.g, k = 1.0;
      #else
      float deepness = w.y - textureLod( uGround, u, 0.0 ).r, k = step( 0.02, uUp ) * step( 0.0, u.x ) * step( 0.0, u.y ) * step( u.x, 1.0 ) * step( u.y, 1.0 ) * smoothstep( 0.1, 0.8, uUp );
      #endif
      float land = smoothstep( 7.5, 3.5, deepness ), top = smoothstep( 0.5, 3.0, textureLod( uTall, u, 1.0 ).r * 320.0 - w.y );
      deep = mix( deep, ( vec3( 0.105, 0.088, 0.058 ) * zenith * 1.6 + glim * 0.05 ), land * k * 0.85 );
      float churn = ns( w.xz * 1.3 + t * vec2( 0.35, 0.2 ) ) * 0.55 + ns( w.xz * 4.1 - t * 0.5 ) * 0.45, brim = smoothstep( 0.42, 0.04, deepness );
      #ifdef WAVE
      top *= land * smoothstep( 0.3, 2.0, run.b ); brim *= smoothstep( 0.2, 1.5, run.b );
      #endif
      froth = k * ( smoothstep( 0.42, 0.75, churn ) * max( top * 0.8, brim ) + 0.10 * land * smoothstep( 0.66, 0.8, churn ) ) / ( 1.0 + dist * 0.0025 );
      #ifdef WAVE
      zenith += uGale * vec3( 0.085, 0.090, 0.105 ); // torn up white, it shows by whatever light there is
      froth = max( froth * 0.6, smoothstep( 0.30, 0.85, run.a * ( 0.35 + 1.25 * churn ) ) * ( 0.35 + 0.6 * smoothstep( 0.6, 3.0, run.b ) ) );
      #endif
    }
    vec3 c = mix( deep, mix( m / sum, heaven( r ), max( 0.12, uBare ) ), f ); float sun = pow( max( dot( r, uSun ), 0.0 ), 220.0 ) * 6.0;
    // the sun on a million small waves: a wide path of light, that glitters
    if ( uDusk < 0.44 ) {
      vec3 h_ = normalize( E + uSun ); float px = max( length( fwidth( w.xz ) ), 0.05 ), cell = exp2( ceil( log2( px * 2.2 ) ) ), spark = h2( mod( floor( w.xz / cell ), 1024.0 ) + floor( t * 5.0 + 9.0 * h2( mod( floor( w.xz / cell ), 512.0 ) ) ) * 0.37 ); spark *= spark; spark *= spark;
      // each a soft round dot somewhere in its square: whole squares are seen as tiles from high up
      vec2 in_ = fract( w.xz / cell ) - 0.3 - 0.4 * vec2( h2( mod( floor( w.xz / cell ), 733.0 ) ), h2( mod( floor( w.xz / cell ), 389.0 ) + 7.0 ) ); spark *= 1.9 * exp( -dot( in_, in_ ) * 14.0 ) * ( 1.0 - 0.55 * noon_() );
      sun = mix( sun, exp( ( h_.y * h_.y - 1.0 ) / ( h_.y * h_.y * 0.035 ) ) * ( 0.10 + 1.5 * spark ) * ( 0.35 + 0.65 * pow( 1.0 - max( E.y, 0.0 ), 3.0 ) ), smoothstep( 40.0, 400.0, dist ) );
      if ( sun > 0.002 ) c += sunlight() * sun * sunny( w + vec3( 0.0, 1.0, 0.0 ), vec3( 0.0, 1.0, 0.0 ) );
    }
    c = mix( c, vec3( 0.62, 0.64, 0.62 ) * ( zenith * 1.1 + sunlight() * 0.12 + glim * 0.5 + 0.01 ), clamp( froth, 0.0, 0.8 ) );
    gl_FragColor = vec4( air( c, w ), 1.0 );
  }`

const curve = (...p: [number, number, number][]) => new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)))
const PATH = { at: curve([148, 24, 112], [122, 22, 44], [97, 17, -21]), to: curve([48, 8, 16], [10, 7, -6], [-40, 6, -8]) }
const RUN = { at: curve([-58, 17, 192], [-72, 16, 190], [-100, 25, 186], [-150, 35, 184]), to: curve([-190, 3, 268], [-206, 6, 190], [-205, 4, 120], [-238, 4, 45]) }
const V = new THREE.Vector3(), W = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
const N = FIELD.w * 2, M = FIELD.d * 2
const unzip = async (f: string) => {
  const r = await load(`/city/${f}`)
  const b = new Uint8Array(await r.arrayBuffer())
  // some servers send .gz files already unpacked
  return b[0] === 0x1f && b[1] === 0x8b ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b
}
/** Rows kept as steps from one dot to the next, low bytes first and then high bytes, which pack tighter. */
const rows = (b: Uint8Array, w: number, h: number) => {
  const o = new Uint16Array(w * h), n = w * h
  for (let z = 0; z < h; z++) for (let x = 0, v = 0; x < w; x++) { const i = z * w + x; v = (v + (b[i] | (b[n + i] << 8))) & 0xffff; o[i] = v }
  return o
}

let begun = false
/** done when the walls have everything on them */
let painted: Promise<void> = Promise.resolve()
/** Start on the shader of the city's walls, which takes longest of all. It needs nothing but the lights to be as many as in the city. */
export function ahead(e: Engine) {
  if (begun) return
  begun = true
  const start = (short: string | null) => e.ahead('city', new THREE.Group().add(new THREE.HemisphereLight(), new THREE.PointLight(), new THREE.PointLight(), new Blocks(e.renderer, '/city').sample(short)))
  Blocks.begin(); void start(Blocks.short); painted = start(null).then(() => Blocks.whole(), () => Blocks.whole())
}

let first: City | null = null
/** Houses, however they are kept: they can be looked through and pressed. */
type Piece = Pick<Blocks, 'each' | 'hit'>
/** Somebody has come for the city: have its buildings sent while the rest is still being put up. */
export function sent(e: Engine) { first ??= new City(e); void first.send(); return first }
/** the one that was sent for, once, or a new one */
export function taken(e: Engine) { const c = first ?? new City(e); first = null; return c }

/** north of this the harbour front has no ground of its own */
const NORTH = LEFT_OUT[1]
/** the ends of the map: where he may go is a matter of the ground */
const EDGES = [BIG.x, BIG.x + BIG.w, BIG.z, FIELD.z + FIELD.d] as [number, number, number, number]
/** where people look while the wave stands over the harbour */
const WAVE_AT = { x: -300, z: 480 }
export class City {
  root = new THREE.Group()
  blocks: Blocks
  /** both sides of the harbour, kilometres of them: everything but the harbour front itself */
  big: Big
  floor: Pavement
  /** shop boards, signs, railings and whatever else one walks past */
  kerbside = new Streets()
  /** shops and signs along every other street */
  rows: Rows | null = null
  /** who stands about there */
  stands: Post[] = []
  plants!: Plants
  cars!: Cars
  crash!: Crash
  taxi!: Drive
  heli!: Heli
  get riding() { return this.taxi.driven || this.heli.driven }
  private lanes = new Uint8Array(0)
  shows = new Shows()
  boats = new Boats(SEA)
  /** the sea can be raised: how far it has been asked to go, in metres, and how far it has got */
  tide = 0
  up = 0
  private sea!: THREE.Mesh
  wet = { uGround: { value: null as THREE.Texture | null }, uUp: { value: 0 }, uWave: { value: 0 }, /** how much the sea shows the sky alone, where no mirror is painted */ uBare: { value: 0 } }
  start = { x: -176.4, z: 178, heading: 1.62 }
  ground: Ground
  private e: Engine
  /** how high the ground is and, in the top bit, whether something stands there: half a metre to a dot */
  walk = new Uint16Array(0)
  /** how high everything is, one metre to a dot */
  high = new Uint16Array(0)
  /** the ground's own height, also under what stands on it */
  low = new Uint16Array(0)
  /** the sea let loose; made when it is first asked for */
  wave: Wave | null = null
  /** the sun, or at night the lamp nearest to him, for whoever is lit by three's own lights */
  private sun = new THREE.PointLight('#ffc48a', 0, 0, 0)
  private lamp = new THREE.PointLight('#ffb56b', 0, 14, 1.6)
  private round = new THREE.HemisphereLight('#c9d2ea', '#8a7466', 1)
  posts: [number, number, number, number][] = []
  stand!: Posts
  truck!: Truck
  table!: ChessTable
  constructor(e: Engine) {
    this.e = e
    this.blocks = new Blocks(e.renderer, '/city')
    this.big = Big.of(e)
    this.floor = new Pavement(this.blocks, '/city')
    shine.uMirror = e.mirrorTex; shine.uLook = e.mirrorLook
    this.ground = { edges: [...EDGES], camera: [-9e3, 9e3, -9e3, 9e3], back: 3.0, roof: 400, side: 0.55, blocks: [], height: (x, z) => this.level(x, z, this.who?.y),
      tread: (x, z) => (inStairs(x, z) ? this.level(STAIRS.x, STAIRS.z + 0.6) - stairStep(z) : this.level(x, z, this.who?.y)), out: (x, z) => this.inside(x, z, this.who?.y), lens: (cx, cz, x, z) => this.lens(cx, cz, x, z), under: (cx, cz, x, z) => (inStairs(x, z) ? this.level(cx, cz) + 1.35 : 0.35) }
    homes(!matchMedia('(hover: none) and (pointer: coarse)').matches); this.weather = new Rain(matchMedia('(hover: none) and (pointer: coarse)').matches ? 2200 : 6500); this.weather.on = (p) => this.tall(p.x, p.z) < p.y + 2.4
    this.root.add(this.round, this.sun, this.lamp, this.shells.points, this.weather.root); e.floor.push(this.weather.root)
    this.root.add(this.tyres.root); e.floor.push(this.tyres.root)
  }
  /** Does the harbour front know this spot itself? Its own maps end at the last street, but the walk along the water puts more on them. */
  private mine(x: number, z: number) {
    if (x < FIELD.x || z < FIELD.z || x >= FIELD.x + FIELD.w || z >= FIELD.z + FIELD.d) return false
    return z >= NORTH || !this.low.length || (x > 340 && this.low[Math.floor(z - FIELD.z) * FIELD.w + Math.floor(x - FIELD.x)] > 620)
  }
  /** what is walked on north of it, and one day everywhere: squares of ground that come and go with him */
  terrain: Terrain | null = null
  /** the squares, where one of them is there */
  private known(x: number, z: number, u: number, v: number) { if (this.away) return 60; for (let d = 0; d < 60; d += 10) { const a = x + u * d, b = z + v * d; if (!this.mine(a, b) && !(this.terrain?.ready && this.terrain.land.has(a, b))) return d } return 60 }
  private land(x: number, z: number) { const t = this.terrain; return t?.ready && !this.away && !this.mine(x, z) && t.land.has(x, z) ? t.land : null }
  private at(x: number, z: number, y?: number) {
    const i = Math.floor((x - FIELD.x) * 2), j = Math.floor((z - FIELD.z) * 2), land = this.land(x, z); if (land) return land.closed(x, z, y) ? 0x8000 : 0
    // on the pavement nobody goes right up to where the ground ends, while there is no more of it
    if (z > -101 && z < -93 && x > -330 && x < 370 && !(this.terrain?.ready && this.terrain.land.has(x, -110)) && !this.paved(x, z)) return 0x8000
    return !this.mine(x, z) ? (this.isle?.ready ? this.isle.ground.at(x, z) : 0x8000) : this.walk[j * N + i]
  }
  /** The ground's height, smooth between dots; for somebody whose feet are so high, the bridge he is on. */
  level(x: number, z: number, feet?: number): number {
    if (this.below && inTube(x, z)) return TUBE.y
    const land = this.land(x, z); if (land) return land.level(x, z, feet)
    if (inStairs(x, z)) return this.level(STAIRS.x, STAIRS.z + 0.6) - sunk(z)
    if (!this.mine(x, z)) return this.isle?.ready && within(x, z) ? this.isle.ground.level(x, z) : this.big.plan?.level(x, z) ?? -5
    const u = (x - FIELD.x) * 2 - 0.5, v = (z - FIELD.z) * 2 - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j
    const h = (a: number, b: number) => (this.at(FIELD.x + (a + 0.5) / 2, FIELD.z + (b + 0.5) / 2) & 0x7fff) / 200 - 5
    const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1), here = h(Math.floor(u + 0.5), Math.floor(v + 0.5))
    // across a wall's foot the four dots do not belong to one floor
    const y = Math.max(a, b, c, d) - Math.min(a, b, c, d) > 0.7 ? here : (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g
    if (x < FIELD.x + 2 || z < FIELD.z + 2 || x > FIELD.x + FIELD.w - 2 || z > FIELD.z + FIELD.d - 2 || !this.low.length) return y
    const by = drawn(this.low, x, z) - y, free = this.tall(x, z) - y - by < 0.2 ? 0.25 : 0
    return y + by * (1 - THREE.MathUtils.smoothstep(Math.abs(by), 0.15 + free, 0.35 + free)) // two floors, one over the other, are none of its business
  }
  /** At the top of the station's stairs, his back to them. */
  readonly stairs = { x: STAIRS.x, z: STAIRS.z + 1, heading: 0 }
  /** Which way on he has walked into: the station's stairs or the ferry's gangway. */
  get way() {
    const p = this.who; if (!p) return ''
    return inStairs(p.x, p.z) && p.z < STAIRS.z - STAIRS.run * 0.56 ? 'station' : Math.hypot(p.x - GANGWAY.x, p.z - GANGWAY.z) < 1.9 ? 'ferry' : ''
  }
  private set(x: number, z: number, shut: boolean, y?: number) { const i = Math.floor((z - FIELD.z) * 2) * N + Math.floor((x - FIELD.x) * 2), h = y === undefined ? this.walk[i] & 0x7fff : Math.round((y + 5) * 200); this.walk[i] = h | (shut ? 0x8000 : 0) }
  /** Walls round the station's stairs, posts by the ferry, and a clear way down from the deck to the square. */
  private ways() {
    const { x, z, half, run } = STAIRS
    for (let b = z - run - 0.5; b < z + 0.4; b += 0.25) for (let a = -half - 0.75; a <= half + 0.75; a += 0.25) this.set(x + a, b, Math.abs(a) > half - 0.2 || b < z - run + 0.2)
    for (const d of [-1.9, 1.9]) this.set(PIER.x + d * Math.cos(PIER.turn), PIER.z - d * Math.sin(PIER.turn), true)
    // the steps up to the deck came out of the scan full of railings
    const up = [[115.2, 4.15], [117.2, 4.3], [121.3, 6.4], [123, 6.5], [127.5, 9.1], [129.5, 9.1]]
    for (let b = 115.25; b < 129.5; b += 0.25) { const j = up.findIndex((q) => q[0] > b), [a0, h0] = up[j - 1], [a1, h1] = up[j]; for (let a = -0.6; a <= 0.6; a += 0.25) this.set(-201.2 + (b - 117) * 0.236 + a, b, false, h0 + ((h1 - h0) * (b - a0)) / (a1 - a0)) }
  }
  /** where a car fits: the road and a strip of the pavement, as far north as the streets are built */
  road(x: number, z: number, y?: number) {
    if (this.below && inTube(x, z)) return Math.abs(x - TUBE.x) < 3.85
    if (this.at(x, z, y) & 0x8000) return false
    if (this.paved(x, z, y)) return true
    for (let a = 0; a < 6.28; a += 0.785) if (this.paved(x + Math.cos(a) * 2.4, z + Math.sin(a) * 2.4, y)) return true
    return false
  }
  paved(x: number, z: number, y?: number) {
    if (this.below && inTube(x, z)) return Math.abs(x - TUBE.x) < 3.85
    const land = this.land(x, z); if (land) return land.kerb(x, z, y) > 0
    if (z > FIELD.z + FIELD.d) return !!this.isle?.ready && within(x, z) && this.isle.ground.kerb(x, z) > 0
    if (z < NORTH) return !!this.east?.quay?.paved(x, z)
    const i = Math.floor((x - MASK.x) * 4), j = Math.floor((z - MASK.z) * 4)
    return i >= 0 && i < MASK.w * 4 && j >= 0 && j < MASK.d * 4 && this.lanes[j * MASK.w * 4 + i] > 110
  }
  /** where signs can hang: from each street, straight to the side until there is a wall of some height */
  private hooks() {
    const out: Hook[] = [], street = (pts: [number, number][], gap: number, sides: number[]) => {
      for (let k = 1; k < pts.length; k++) {
        const [ax, az] = pts[k - 1], [bx, bz] = pts[k], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l
        for (let d = gap / 2; d < l; d += gap) for (const s of sides) {
          const x = ax + dx * (d + s * gap * 0.22), z = az + dz * (d + s * gap * 0.22), nx = -dz * s, nz = dx * s, y = this.level(x, z)
          for (let o = 4; o < 34; o += 0.5) if (this.tall(x + nx * o, z + nz * o) > y + 9.5) { const top = Math.max(...[1, 3, 5].map((q) => this.tall(x + nx * (o + q), z + nz * (o + q)))) - y; if (o > 6 && top > 10) out.push({ top, x: x + nx * (o - 0.4), y, z: z + nz * (o - 0.4), nx: -nx, nz: -nz }); break }
        }
      }
    }
    street([[91, -30], [92, -230]], 8, [1]); street([[-201, -40], [-210, -230]], 10, [-1, 1]); street([[-60, -14], [40, -13]], 22, [-1])
    return out
  }
  private drawn: Chart | null = null
  /** the map in the corner, drawn the first time it is asked for */
  get chart() { if (this.drawn) return this.drawn; const c = this.drawn = new Chart(), p = this.big.plan, z0 = this.who?.z ?? 0
    const front = () => c.front((x, z) => !!(this.at(x, z) & 0x8000), (x, z) => this.tall(x, z), (x, z) => this.paved(x, z), (x, z) => (this.at(x, z) & 0x7fff) / 200 - 5, z0)
    if (!p) { void front(); return c }
    void front().then(() => c.under({ x: BIG.x, z: BIG.z, w: HIGH.w, d: HIGH.d, step: HIGH.step, coast: (x, z) => p.coast(x, z), kerb: (x, z) => p.kerb(x, z), house: (x, z) => p.top(x, z) > p.level(x, z) + 3, level: (x, z) => p.level(x, z) }, z0))
    return c }
  tall(x: number, z: number) {
    if (this.below && inTube(x, z)) return Math.abs(x - TUBE.x) < 4 ? TUBE.y : TUBE.y + 5
    const i = Math.floor(x - FIELD.x), j = Math.floor(z - FIELD.z), land = this.land(x, z); if (land) return land.tall(x, z)
    return !this.mine(x, z) ? (this.isle?.ready && within(x, z) ? this.isle.ground.tall(x, z) : this.big.plan?.top(x, z) ?? 0) : this.high[j * FIELD.w + i] / 50
  }
  /** How far inside something a spot is: more than nothing means he cannot stand there. */
  inside(x: number, z: number, y?: number) {
    if (!(this.at(x, z, y) & 0x8000)) return 0
    for (let r = 1; r < 8; r++) for (let a = 0; a < 8; a++) if (!(this.at(x + Math.cos(a * 0.785) * r * 0.5, z + Math.sin(a * 0.785) * r * 0.5, y) & 0x8000)) return r * 0.5
    return 4
  }
  /** lamp posts, the lorry, the chess table and the station's stairs: whoever is out walking goes round them */
  private lots: Set<number> | null = null
  strewn(x: number, z: number) {
    if (!this.lots) {
      const s = (this.lots = new Set<number>()), put = (a: number, b: number, r: number) => { for (let u = -r; u <= r; u += 0.4) for (let v = -r; v <= r; v += 0.4) if (u * u + v * v <= r * r) s.add(Math.floor((a + u) * 2) * 4096 + Math.floor((b + v) * 2)) }
      for (const [a, , b] of this.posts) put(a, b, 0.4)
      for (const q of this.crash?.loose ?? []) put(q.home[0], q.home[2], 0.3)
      put(116, 68, 4); put(TABLE.x, TABLE.z, 2.2); for (let q = 0; q <= STAIRS.run; q++) put(STAIRS.x, STAIRS.z - q, STAIRS.half + 0.8)
    }
    return this.lots.has(Math.floor(x * 2) * 4096 + Math.floor(z * 2))
  }
  /** how far out he can go here before the railing by the water */
  rail(x: number) { for (let z = 195; z > 60; z -= 0.5) if (!(this.at(x, z) & 0x8000)) return z; return 60 }
  /** the free spot closest to this one */
  near(x: number, z: number): [number, number] {
    for (let r = 0; r < 40; r++) for (let a = 0; a < 6.28; a += 0.4) { const u = x + Math.cos(a) * r * 0.5, v = z + Math.sin(a) * r * 0.5; if ([[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([i, j]) => !(this.at(u + i, v + j) & 0x8000))) return [u, v] }
    return [x, z]
  }
  /** The camera comes in front of whatever stands between it and him. */
  private lens(cx: number, cz: number, x: number, z: number): [number, number, number] {
    if (this.below && inTube(x, z)) return [Math.max(TUBE.x - 3.4, Math.min(TUBE.x + 3.4, cx)), cz, 400]
    const [a, b, r] = this.sight_(cx, cz, x, z, true)
    // with a car right behind him, better to look through the car than from inside his collar
    if (Math.hypot(a - x, b - z) >= 1.3) return [a, b, r]
    const [p, q, s] = this.sight_(cx, cz, x, z, false); if (Math.hypot(p - x, q - z) >= 1.3) return [p, q, s]
    // his back is to a wall: from one side, then
    for (const t of [0.7, -0.7, 1.3, -1.3, 2.0, -2.0, 3.1]) { const c = Math.cos(t), n = Math.sin(t), g = this.sight_(x + (cx - x) * c - (cz - z) * n, z + (cx - x) * n + (cz - z) * c, x, z, false); if (Math.hypot(g[0] - x, g[1] - z) > 1.9) return g }
    return [p, q, s]
  }
  private sight_(cx: number, cz: number, x: number, z: number, cars: boolean): [number, number, number] {
    const eye = this.level(x, z) + 1.7
    for (let i = 2; i <= 12; i++) {
      const u = x + ((cx - x) * i) / 12, v = z + ((cz - z) * i) / 12
      if (!(cars && this.cars?.inside(u, v, this.taxi.driven)) && !(i > 10 && this.posts.some(([a, , b]) => Math.abs(a - u) < 0.4 && Math.abs(b - v) < 0.4)) && (!(this.at(u, v) & 0x8000) || this.tall(u, v) < eye - 0.3 || this.level(u, v) < 1.7)) continue
      return [x + ((cx - x) * (i - 1.5)) / 12, z + ((cz - z) * (i - 1.5)) / 12, 400]
    }
    return [cx, cz, 400]
  }
  private async maps() {
    const json = (f: string) => load(`/city/${f}`).then((r) => r.json())
    const [w, t, l, g, k, lamps_, quay, trees, tiles] = await Promise.all([unzip('walk.gz'), unzip('tall.gz'), unzip('lamp.gz'), unzip('ground.gz'), unzip('mask.gz'), json('lamps.json'), json('quay.json'), json('trees.json'), json('tiles.json')])
    this.walk = rows(w, N, M); this.high = rows(t, FIELD.w, FIELD.d)
    for (const p of PADS) for (let b = -10; b <= 10; b++) for (let a = -10; a <= 10; a++) if (a * a + b * b < 106) this.high[Math.floor(p.z + b - FIELD.z) * FIELD.w + Math.floor(p.x + a - FIELD.x)] = Math.round(p.y * 50)
    // the terraces of the old police headquarters stand on a hill the scan has only the skin of: nobody goes in under it
    const under = (x: number, z: number) => x > -193 && x < -108 && z > -113 && z < -44 && this.tall(x, z) - this.level(x, z) > 4.3
    for (let z = -113; z < -44; z += 0.5) for (let x = -193; x < -108; x += 0.5) if (under(x + 0.25, z + 0.25)) this.walk[Math.floor((z - FIELD.z) * 2) * N + Math.floor((x - FIELD.x) * 2)] |= 0x8000
    const posts = this.posts = (lamps_ as typeof this.posts).filter((p) => !under(p[0], p[2]))
    const h = new Uint16Array(this.high.length); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(this.high[i] / 50 / FIELD.high)
    const tall = new THREE.DataTexture(h, FIELD.w, FIELD.d, THREE.RedFormat, THREE.HalfFloatType)
    const lamp = new THREE.DataTexture(l, FIELD.w, FIELD.d)
    // the ground's own height, and what it is made of
    const y = rows(g, FIELD.w, FIELD.d), hy = new Uint16Array(y.length)
    // the square by the clock tower is level: what rises there in the scan are the brims of its pools
    const flat = (a: Uint16Array, w: number, k: number) => { const top = (4.3 + 5) * 200; for (let z = 92; z < 178; z += 1 / k) for (let x = -198; x < -100; x += 1 / k) { const i = Math.floor((z - FIELD.z) * k) * w + Math.floor((x - FIELD.x) * k), v = a[i] & 0x7fff; if (v > top && v < top + 200) a[i] = (a[i] & 0x8000) | top } }
    flat(this.walk, N, 2); flat(y, FIELD.w, 1); this.low = y; for (let i = 0; i < y.length; i++) hy[i] = THREE.DataUtils.toHalfFloat(y[i] / 200 - 5)
    const height = new THREE.DataTexture(hy, FIELD.w, FIELD.d, THREE.RedFormat, THREE.HalfFloatType); height.magFilter = height.minFilter = THREE.LinearFilter; height.needsUpdate = true; this.wet.uGround.value = height; this.census()
    const mw = MASK.w * 4, md = MASK.d * 4, n = mw * md, px = new Uint8Array(n * 4)
    for (let c = 0; c < 3; c++) for (let j = 0; j < md; j++) for (let i = 0, v = 0; i < mw; i++) { const q = j * mw + i; v = (v + k[c * n + q]) & 255; px[q * 4 + c] = v }
    this.lanes = new Uint8Array(n); for (let i = 0; i < n; i++) this.lanes[i] = px[i * 4]
    const mask = new THREE.DataTexture(px, mw, md)
    for (const x of [tall, lamp, mask]) { x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.needsUpdate = true }
    sky.uTall.value = tall; sky.uLamp.value = lamp; if (!this.away) light(this.front)
    await this.floor.build(tiles, height, mask, quay, (x, z) => this.level(x, z))
    this.e.floor.push(...this.floor.meshes)
    const all: Plant[] = (trees as number[][]).filter(([x, z, , h, r]) => h > 2.4 && this.level(x, z) > 1.7 && !(x > -186 && x < -118 && z > 98 && z < 168 && r < 3)).map(([x, z, , h, r]) => ({ x, z, y: this.level(x, z), h: x > -190 && x < -85 && z > 78 && z < 168 ? Math.min(h, 5.6) : x > -190 && x < -70 && z > 4 && z < 45 ? Math.min(h, 5) : h, r, palm: r < 2.1 && h > 5 && h / r > 3.4 }))
    // the palm avenue either side of the long pools by the clock tower
    for (const [ax, az, bx, bz] of [[-178.6, 109, -130.3, 151.8], [-173, 104.5, -129, 143], [-181, 123.5, -141, 164]]) {
      const n = Math.round(Math.hypot(bx - ax, bz - az) / 5)
      for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; all.push({ x, z, y: this.level(x, z), h: 7.2 + ((i * 0.618) % 1) * 1.3, r: 2, palm: true }) }
    }
    this.plants = new Plants(all)
    this.root.add((this.stand = new Posts(posts, (x, z) => { const i = Math.floor((x - MASK.x) * 4), j = Math.floor((z - MASK.z) * 4); return i < 0 || j < 0 || i >= mw || j >= md ? 0 : px[(j * mw + i) * 4] })).root)
  }
  /** done when the island stands across the water */
  across: Promise<void> = Promise.resolve()
  private coming: Promise<unknown> | null = null
  /** The buildings are what takes longest to come, and they wait for nothing: they may be sent for before anything else is here. */
  send() { ahead(this.e); if (!this.coming) { this.coming = Promise.all([this.blocks.open().then(() => this.blocks.outline()), this.big.build().then(() => this.big.front)]); this.coming.catch(() => {}) } return this.coming }
  async build() {
    const near = this.send()
    await this.maps()
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.ShaderMaterial({ uniforms: { ...sky, uGale: gale.uGale, uScud: gale.uScud, uEye: gale.uEye, uBlow: gale.uBlow }, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth }))
    dome.frustumCulled = false; dome.renderOrder = LAST // the sky fills what is left, so it is painted last
    await this.big.build(); this.root.add(beyond(this.big.plan))
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...sky, ...this.wet, uMirror: this.e.mirrorTex, uLook: this.e.mirrorLook, uWays: wide.uWays }, vertexShader: 'varying vec3 w; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: SEA_F }))
    sea.position.y = SEA; sea.renderOrder = BEYOND; this.e.floor.push(sea); this.sea = sea
    this.root.add(dome, sea, this.blocks.root, this.floor.root, this.plants.root, this.spill.root)
    this.shows.build((x, z) => this.near(x, z))
    this.taxi = new Drive({ tall: (x, z) => this.tall(x, z), fell: (x, z, a, u, v) => this.stand.hit(x, z, a, u, v) + (this.isle?.hit(x, z, a, u, v) ?? 0) + (this.terrain?.hit(x, z, a, u, v) ?? 0) + (this.east?.quay?.hit(x, z, a, u, v) ?? 0), road: (x, z) => this.road(x, z, this.taxi?.y), level: (x, z) => this.level(x, z, this.taxi?.y), known: (x, z, u, v) => this.known(x, z, u, v), lens: (a, b, x, z) => this.lens(a, b, x, z) })
    this.cars = await Cars.make((x, z) => this.level(x, z), this.taxi, matchMedia('(hover: none) and (pointer: coarse)').matches)
    this.heli = new Heli({ top: (x, z) => this.tall(x, z), level: (x, z) => this.level(x, z) }); this.root.add(this.heli.root, this.heli.under); this.e.floor.push(this.heli.under); const land = pads(); this.root.add(land); this.e.floor.push(land)
    this.root.add(hang(this.hooks()))
    this.truck = new Truck(unzip, this.e.floor); this.truck.root.position.set(116, this.level(116, 68), 68); this.truck.root.rotation.y = 0.5; this.truck.root.updateMatrixWorld(); this.root.add(this.truck.root)
    this.root.add(gates((x, z) => this.level(x, z))); this.ways()
    // nobody walks through it
    for (let a = -3.6; a <= 3.6; a += 0.25) for (let b = -1.4; b <= 1.4; b += 0.25) { const c = Math.cos(0.5), s = Math.sin(0.5), i = Math.floor((116 + a * c + b * s - FIELD.x) * 2), j = Math.floor((68 - a * s + b * c - FIELD.z) * 2); this.walk[j * N + i] |= 0x8000 }
    this.table = new ChessTable(this.level(TABLE.x, TABLE.z)); this.root.add(this.table.root)
    for (let a = -1.7; a <= 1.7; a += 0.25) for (let b = -1.7; b <= 1.7; b += 0.25) if (a * a + b * b < 2.9) this.walk[Math.floor((TABLE.z + b - FIELD.z) * 2) * N + Math.floor((TABLE.x + a - FIELD.x) * 2)] |= 0x8000
    this.big.into(this.root, true); this.root.add(this.cars.root, this.boats.root)
    this.crash = new Crash(this); this.lots = null; this.root.add(this.crash.root); this.e.floor.push(this.crash.root); this.cars.jolt = this.crash.jolt
    for (const [x, z, r] of await this.kerbside.build({ tall: (x, z) => this.tall(x, z), level: (x, z) => this.level(x, z), paved: (x, z) => this.paved(x, z), free: (x, z) => this.inside(x, z) === 0 && !this.strewn(x, z) && !this.paved(x, z) }, (sky.uLamp.value!.image as { data: Uint8Array }).data).catch((err) => { console.warn('the streets stay bare', err); return [] })) for (let a = -r; a <= r; a += 0.25) for (let b = -r; b <= r; b += 0.25) if (a * a + b * b <= r * r) this.set(x + a, z + b, true)
    this.lots = null; this.stands = stands(this.kerbside.doors, this.kerbside.queues, (x, z) => this.inside(x, z) === 0 && !this.strewn(x, z) && !this.paved(x, z)); this.root.add(this.kerbside.root); this.e.floor.push(...this.kerbside.fine)
    this.weather.shade(this); this.e.ahead('city', this.root) // the shaders of all this, while the pictures of the buildings come in
    // what is seen on the way in comes first; the island is behind the visitor then, and has until they turn round
    await near; void this.kerbside.dress((url, sharp) => this.blocks.picture(url, sharp), async () => {}).then(async () => { this.rows = await Rows.along(this.e, this) }).catch((err) => { console.warn('the streets stay bare', err) })
    this.across = this.big.all.then(async () => { const names = await panels(); this.signs = names.userData.signs; const lasers = await beams(); this.storm.dims(lasers); this.root.add(names, lasers) }).catch((err) => { console.warn('the island did not load', err) })
  }
  /** -1 is the afternoon, 0 just before sunset, 1 night. The hour comes to the one asked for by itself. */
  hour = 0.45
  dusk(k: number) { this.hour = k; this.now_(); this.pour = sky.uRain.value = sky.uFlash.value = 0 }
  /** how far into the afternoon it is: the sun goes down first, and then it gets dark */
  private noon = 0
  private now_() { sky.uDusk.value = Math.max(0, this.hour); this.noon = Math.max(0, -this.hour); sunAt(this.noon) }
  private turn(dt: number) {
    const h = sky.uDusk, by = dt / 7, go = (at: number, to: number) => at + THREE.MathUtils.clamp(to - at, -by, by), was = this.noon
    if (this.hour >= 0 && this.noon > 0) this.noon = go(this.noon, 0); else { h.value = go(h.value, Math.max(0, this.hour)); if (h.value === 0) this.noon = go(this.noon, Math.max(0, -this.hour)) }
    if (was !== this.noon) sunAt(this.noon)
  }
  /** is this spot in the sun? The same walk towards it as the shaders make */
  private sunlit(x: number, y: number, z: number) {
    const s = sky.uSun.value; let k = 1
    for (let i = 0, d = 1.5; i < 24; i++, d *= 1.22) k = Math.min(k, 0.5 + ((y + s.y * d - this.tall(x + s.x * d, z + s.z * d)) * 7) / (d + 5))
    return THREE.MathUtils.clamp(k, 0, 1)
  }
  private bright = 0
  /** Light whoever stands here the way the street around them is lit. */
  private lit(p: THREE.Vector3, dt: number) {
    const k = sky.uDusk.value, day = 1 - THREE.MathUtils.smoothstep(k, 0, 0.45), night = THREE.MathUtils.smoothstep(k, 0.12, 0.6)
    this.bright += (this.sunlit(p.x, p.y + 1.2, p.z) - this.bright) * Math.min(1, dt * 4)
    this.sun.position.copy(p).addScaledVector(sky.uSun.value, 60); this.sun.intensity = (5.5 - 1.2 * this.noon) * day * this.bright; this.sun.color.set('#ffc48a').lerp(WHITE, this.noon)
    this.round.intensity = 0.95 * (1 - 0.72 * THREE.MathUtils.smoothstep(k, 0.1, 0.9))
    let best = 1e9
    for (const [x, y, z, tall] of this.posts) { const d = Math.hypot(x - p.x, z - p.z); if (d < best) { best = d; this.lamp.position.set(x, y + (tall ? 4.1 : 9.2), z) } }
    this.lamp.intensity = night * 30; this.lamp.distance = 22
  }
  /** the wall he is standing in front of */
  /** in the air it is the wall he is flying past and looking at */
  private signs: { id: string; at: THREE.Vector3 }[] = []
  private passing(): { id: string; at: THREE.Vector3; w: number } | null {
    const { heli, shows } = this, d = this.e.camera.getWorldDirection(new THREE.Vector3()); let best = null as { id: string; at: THREE.Vector3; w: number } | null, near = 150, ahead = 0.9
    // on the other shore it is the name on a roof he is heading for
    if (heli.z > 400) { for (const s of this.signs) { const x = s.at.x - heli.x, z = s.at.z - heli.z, l = Math.hypot(x, z), k = (x * d.x + z * d.z) / l / Math.hypot(d.x, d.z); if (l < 760 && k > ahead) { ahead = k; best = { ...s, w: 40 } } } return best }
    for (const s of shows.sights) { const x = s.at.x - heli.x, z = s.at.z - heli.z, l = Math.hypot(x, s.at.y - heli.y, z); if (l < near && (x * d.x + z * d.z) / Math.hypot(x, z) > 0.55) { near = l; best = s } }
    return best
  }
  get sight(): { id: string; at: THREE.Vector3; w: number } | null { const p = this.who, f = this.fares?.shown; if (f) return { ...f, w: 1 }; return this.heli.driven ? this.passing() : p ? this.shows.sights.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < 9) ?? null : null }
  /** the heights of every spot along this waterfront where one can stand, lowest first */
  private spots = new Float32Array(0)
  private census() {
    const h: number[] = []
    for (let z = -40; z < 200; z += 1) for (let x = -330; x < 330; x += 1) { const v = this.at(x, z); if (!(v & 0x8000) && v / 200 - 5 > 2) h.push(v / 200 - 5) }
    this.spots = Float32Array.from(h).sort()
  }
  /** what part of it lies under water when the sea is raised this far */
  under(up: number) { const s = this.spots; let a = 0, b = s.length; while (a < b) { const m = (a + b) >> 1; if (s[m] < SEA + up) a = m + 1; else b = m } return s.length ? a / s.length : 0 }
  /** Can the wave be worked out on this graphics card? */
  get lively() { return Wave.can(this.e.renderer) }
  /** Pull the water up offshore, so high; it stands there until `wave.go()`. Below nought, everything is as before. */
  surge(high: number) {
    if (high >= 0) this.storm.shown = false
    if (high < 0) { this.wave?.stop(); this.wet.uWave.value = 0; this.up = this.wet.uUp.value = 0; this.sea.position.y = this.boats.sea = SEA; return }
    this.wave ??= new Wave(this.e.renderer, SEA, SEA_F, { ...this.wet, uMirror: this.e.mirrorTex, uLook: this.e.mirrorLook }, { y: this.low, tall: this.high, walk: this.walk }, ease.level < 2)
    if (!this.wave.root.parent) { this.root.add(this.wave.root); this.e.floor.push(...this.wave.root.children) }
    this.wave.hold(high); this.wet.uWave.value = 1; void this.storm.warm(this.e.renderer, this.e.camera, this.e.scene)
  }
  private swell(dt: number) {
    if (this.wave && this.wave.state !== 'off') { const now = this.wave.step(dt); if (now !== 'off') { this.up = now === 'held' ? 0 : this.wave.high; return } this.surge(-1) }
    const d = this.tide - this.up; if (!d) return
    this.up = Math.abs(d) < 0.004 ? this.tide : this.up + d * Math.min(1, dt * 1.1)
    this.sea.position.y = this.boats.sea = SEA + this.up; this.wet.uUp.value = this.up
  }
  /** back where it belongs, at once */
  calm() { if (this.wave) this.surge(-1); this.tide = 0; this.up = 0.001; this.swell(1) }
  get sea_() { return this.wave?.state === 'gone' ? 99 : SEA + this.up } // nobody waits for a wave to see how far it comes
  /** the streets are under water, so nobody drives */
  get drowned() { return SEA + this.up > 4.1 }
  /** Over the square by the dome and slowly round the corner to where the road runs out along the harbour, and back. */
  overlook(time: number, orbit: number, tilt: number): Pose {
    const u = this.still ? 0 : 0.5 - 0.5 * Math.cos(Math.max(0, time - 6) * 0.075)
    PATH.at.getPoint(u, V); PATH.to.getPoint(u, W); W.sub(V).applyAxisAngle(UP, -orbit).add(V)
    return { p: [V.x, V.y + tilt * 30, V.z], t: W.toArray(), fov: 56 }
  }
  /** The wave: out over the water while it stands there, then along with it onto the promenade and up into the streets. */
  watch(orbit: number, tilt: number): Pose {
    if (this.storm.shown) return this.storm.shot(orbit, tilt)
    const u = this.wave?.state === 'gone' && !this.still ? 1 - Math.exp(-this.wave.time / 26) : 0
    RUN.at.getPoint(u, V); RUN.to.getPoint(u, W); W.sub(V).applyAxisAngle(UP, -orbit).add(V)
    return { p: [V.x, V.y + tilt * 30, V.z], t: W.toArray(), fov: 58 }
  }
  still = false
  /** done when there are people in the streets: they come after everything else */
  peopled: Promise<void> = Promise.resolve()
  /** whoever else is about in the streets */
  others: Strollers | null = null
  /** the way here on foot, along the water from the east: there once somebody comes that way */
  east: Promenade | null = null
  private due = 0
  /** Towards the end of the harbour front: have the walk further along the water brought, so that it is there before he is. Whoever is new
   * there is handed back once. */
  async onward(p: { x: number; z: number }, crowd: Crowd) {
    if (this.heli.driven || p.x < 330 || p.x > 700 || this.east?.quay?.ready || performance.now() < this.due) return null
    this.due = performance.now() + 60000; return this.further(crowd).catch((err) => { console.warn('the walk along the water did not load', err); this.due = performance.now() + 15000; return null })
  }
  /** The footbridge and the walk along the water to it, both. */
  async further(crowd: Crowd) { const p = await this.approach(crowd); await p.extend(crowd); return p }
  async approach(crowd: Crowd) { const { Promenade } = await import('./promenade'), p = this.east ??= new Promenade(this.e, this); await this.send(); await p.build(crowd); return p }
  /** The streets on the island, once somebody is on the way there, and whether he is there: then the cars, the people and the light have gone with him. */
  isle: Isle | null = null
  away = false
  private streets: { cars: Awaited<ReturnType<Cars['learn']>>; people: Awaited<ReturnType<Strollers['learn']>> | null } | null = null
  private get front() { return { uArea: { value: FRONT }, uTall: sky.uTall, uLamp: sky.uLamp, uGround: this.wet.uGround } }
  private bringing: Promise<void> | null = null
  private later = 0
  /** Have the streets on the island brought. */
  bring() {
    return this.bringing ??= (async () => {
      const { Isle } = await import('./city/isle'), isle = new Isle(this.e); await this.send(); this.root.add(isle.root)
      await isle.build(); const { ground, beat } = this.isle = isle, rest = () => this.e.rest()
      for (const [x, , z] of isle.posts) ground.shut(x, z)
      isle.root.visible = this.away
      const cars = await this.cars.learn(beat, (x, z) => this.level(x, z), rest); await this.peopled
      this.streets = { cars, people: this.others ? await this.others.learn([-1700, -1180, 1010, 1600], beat.zebra, rest) : null }
    })().catch((err) => { this.bringing = null; this.later = performance.now() + 15000; throw err })
  }
  /** In the tunnel, and which way: 1 to the island, -1 back. */
  below: 0 | 1 | -1 = 0
  private tube: Tunnel | null = null
  /** Into the tunnel with the taxi. The streets at the other end are brought while he drives. */
  async dive() {
    const way = this.away ? -1 : 1; if (way > 0) void this.bring().catch(() => {})
    if (!this.tube) { const { Tunnel } = await import('./city/tunnel'), t = new Tunnel(); this.root.add(t.root); this.e.floor.push(t.root); await t.ready(this.e); this.tube = t }
    const b = bore(way), at = b.stand, [x, z] = this.mouth(way); this.below = way; this.tube.root.visible = true; light(this.tube.part); this.e.camera.far = 700; this.e.camera.updateProjectionMatrix(); this.others?.move(null); this.big.tiles.soon = { x, y: 8, z }
    this.cars.move(await this.cars.learn(b, () => TUBE.y, () => Promise.resolve()), 11); this.cars.room(at.x, at.z); this.set_(at.x, at.z, at.a)
  }
  /** the taxi, put down on a road */
  /** The taxi at the foot of Nathan Road, on its way north. */
  northward() { this.cars.room(93.5, -62); this.set_(93.5, -62, Math.PI / 2) }
  private set_(x: number, z: number, a: number) { const t = this.taxi, on = t.driven; t.leave(); Object.assign(t, { x, z, a }); t.y = this.level(x, z); if (on) t.take() }
  private mouth(way: number): [number, number, number] { if (way < 0) return [-152, 21.2, Math.PI]; const q = every((this.isle?.beat ?? { lanes: [{ p: [[-1540, 1210], [-1400, 1390]] as [number, number][] }] }).lanes[0].p, 1, this.isle ? MOUTH : 0)[0]; return [q.x, q.z, Math.atan2(-q.dz, q.dx)] }
  /** the streets on the island are there */
  get ready() { return !!this.streets }
  /** Has he come to the end of it? */
  get through() { return !!this.below && (this.taxi.z < TUBE.from || this.taxi.z > TUBE.to) }
  /** Out of the tunnel at the end he is nearer to, or where he was going. Without the streets on the island he comes back to where he set out. */
  async emerge(way: number = this.below) {
    const there = way > 0 && await this.bring().then(() => true, () => false); if (this.below) this.surface(there); else this.go(there); const [x, z, a] = this.mouth(there ? 1 : -1); this.cars.room(x, z); this.set_(x, z, a); return way < 0 || there
  }
  /** He is wanted elsewhere: the tunnel is left at the side he came from. */
  leave_() { const back = this.away; this.surface(back); const [x, z, a] = this.mouth(back ? 1 : -1); this.set_(x, z, a) }
  /** The tunnel is gone and the city is back, on this side or on that. */
  surface(there = this.below < 0) {
    if (!this.below) return
    this.below = 0; this.big.tiles.soon = null; this.tube!.root.visible = false; this.e.camera.far = 12000; this.e.camera.updateProjectionMatrix(); this.now_()
    if (there === this.away) this.settle(); else this.go(there)
  }
  /** To the island with everybody, or back to the harbour front. */
  go(there: boolean) {
    if (there === this.away || (there && !this.streets)) return
    if (there && this.hour > -0.6 && this.hour < 0.42) this.dusk(0.42) // the low sun does not reach the bottom of these streets, so the lamps are on
    this.away = there; this.lots = null; [this.posts, this.kept] = [this.kept.length ? this.kept : this.isle!.posts, this.posts]; this.settle()
  }
  /** Everybody and everything that goes with him, put on the side he is on. */
  private settle() {
    const there = this.away, s = this.streets, [a, b, c, d] = there ? [ISLE.x + MARGIN, ISLE.x + ISLE.w - MARGIN, ISLE.z + MARGIN, ISLE.z + ISLE.d - MARGIN] : EDGES
    Object.assign(this.ground.edges, [a, b, c, d]); light(there ? this.isle!.part : this.front); this.north = false; if (this.isle) this.isle.root.visible = there
    const g = there ? [ISLE.x + 1.5, ISLE.z + 1.5, ISLE.x + ISLE.w - 1.5, ISLE.z + ISLE.d - 1.5] as const : this.terrain?.rect ?? [0, 0, 0, 0] as const; this.big.earth.gap.value.set(...g); this.big.groves.gap = g; this.big.groves.again()
    this.big.streams.own = there ? [ISLE.x, ISLE.z, ISLE.x + ISLE.w, ISLE.z + ISLE.d] : LEFT_OUT
    if (!there && this.heli && !this.heli.driven) this.heli.park()
    this.cars.move(there ? s!.cars : null); this.others?.move(there ? s!.people : null)
  }
  /** The open ground nearest to a spot on the island that a helicopter can stand on: no wall, tree or lamp within reach of its blades, and no road. */
  open(x: number, z: number): [number, number] {
    const g = this.isle!.ground, trees = this.isle!.trees, wide = (u: number, v: number) => {
      if (!within(u, v, MARGIN + 8)) return false
      const y = g.level(u, v); for (let r = 0; r <= 6.4; r += 1.6) for (let k = 0; k < 12; k++) { const a = u + Math.cos(k * 0.5236) * r, b = v + Math.sin(k * 0.5236) * r; if (g.at(a, b) & 0x8000 || g.tall(a, b) > y + 1.2 || g.kerb(a, b) > 0 || Math.abs(g.level(a, b) - y) > 0.7) return false }
      return !trees.some(([p, q]) => Math.hypot(p - u, q - v) < 7) && !this.posts.some(([p, , q]) => Math.hypot(p - u, q - v) < 6.5)
    }
    const s = [Math.min(ISLE.x + ISLE.w, Math.max(ISLE.x, x)), Math.min(ISLE.z + ISLE.d, Math.max(ISLE.z, z))]
    for (let r = 0; r < 500; r += 4) for (let k = 0, n = Math.max(1, Math.round(r * 1.2)); k < n; k++) { const a = (k / n) * 6.2832, u = s[0] + Math.cos(a) * r, v = s[1] + Math.sin(a) * r; if (wide(u, v)) return [u, v] }
    return LANDING
  }
  /** The ground north of the harbour front: sent for when he goes that way, and from then on wherever he is. Nobody who stays by the water pays for it. */
  private ahead_ = { x: 0, z: 0, vx: 0, vz: 0 }
  /** where the crowd's web of corners was made last, and with how many squares of ground */
  private webbed = { x: 1e9, z: 1e9, n: 0, wait: 0 }
  private abroad(dt: number) {
    const o = this.others, t = this.terrain, p = this.who, w = this.webbed, f = this.cars.net, big = this.big.streams; if ((w.wait -= dt) > 0) return; w.wait = 0.5
    if (this.away || this.below) { w.x = 1e9; return } // there they have corners of their own
    if (!o || !p || !t?.ready || !f || !big || (Math.hypot(p.x - w.x, p.z - w.z) < 50 && w.n === t.land.tiles.size)) return
    w.x = p.x; w.z = p.z; w.n = t.land.tiles.size; o.wary = (x, z, u, v) => f.wary(x, z, u, v); this.cars.crossers = o.onRoad; this.cars.floor = (x, z, y) => this.land(x, z)?.level(x, z, y + 0.6) ?? null
    o.roam(big.w, p.x, p.z, 150, [FIELD.x, FIELD.x + FIELD.w, NORTH - 6, FIELD.z + FIELD.d], (q, a, b) => f.walk(q.road, q.node, a, b) && (q.twin === undefined || f.walk(q.twin, q.there!, a, b)))
  }
  private around(dt: number) {
    const p = this.who, q = this.ahead_; if (!p || !this.big.earth || this.below) return
    const k = Math.min(1, dt * 2), far = Math.hypot(p.x - q.x, p.z - q.z) > 60; q.vx += ((far ? 0 : (p.x - q.x) / Math.max(dt, 0.004)) - q.vx) * k; q.vz += ((far ? 0 : (p.z - q.z) / Math.max(dt, 0.004)) - q.vz) * k; q.x = p.x; q.z = p.z
    const home = p.x > LEFT_OUT[0] && p.x < LEFT_OUT[2] && p.z > LEFT_OUT[1] && p.z < LEFT_OUT[3], near = p.z < 5
    if (!this.terrain) {
      if (this.away || (home && !near) || performance.now() < this.later) return
      const t = this.terrain = new Terrain(this.e, this.big.earth.air, this.big.streams!.w); t.root.visible = false; this.root.add(t.root); this.big.earth.gap.value.set(0, 0, 0, 0)
      t.onChange = () => { this.lots = null; if (this.away) return; this.big.earth.gap.value.set(...t.rect); this.big.groves.gap = t.rect; this.big.groves.again(); this.posts = this.own.concat(t.lamps) }
      void t.build().catch((err) => { console.warn('the ground did not load', err); t.root.removeFromParent(); this.terrain = null; this.later = performance.now() + 15000 }); this.own = this.posts
    }
    const t = this.terrain; t.root.visible = t.ready && !this.away; if (!t.ready || this.away) return
    t.step(dt, q, home ? (near ? 260 : -1) : 1e9)
    // whoever goes about is lit by the ground he is on: both know the last street, so nobody sees the change
    const on = t.land.whole(p.x, p.z, 200) && (!home || p.z < (this.north ? 15 : 0)); if (on !== this.north) { this.north = on; light(on ? t.part : this.front) }
  }
  /** the light comes from the squares */
  private north = false
  /** the harbour front's lamps alone */
  private own: typeof this.posts = []
  /** the lamps of the side he is not on */
  private kept: typeof this.posts = []
  /** Whoever comes near finds the streets there, and takes everybody along. */
  private sides() {
    const p = this.who, up = this.heli?.driven; if (!p || !this.big.plan || this.below) return
    const far = off(p.x, p.z)
    if (up && far < 700 && !this.bringing && performance.now() > this.later) void this.bring().catch((err) => console.warn('the streets on the island did not load', err))
    if (!this.away && this.streets && far < 150) this.go(true); else if (this.away && far > 420 && this.streets) this.go(false)
  }
  private wasRed = false
  /** people who want a ride, while the taxi is being driven */
  fares: Fares | null = null
  /** over the water, for whoever has seen all six walls */
  shells = new Fireworks(() => [-620 + Math.random() * 620, 140 + Math.random() * 110, 430 + Math.random() * 260], 1.15, SEA)
  /** whom to light */
  who: THREE.Vector3 | null = null
  private asked = 0
  private damped = 0
  private near_ = true
  /** The mirror lies on whatever ground he is walking on, and the streets are damp by night. */
  private damp(p: THREE.Vector3) {
    this.e.level = shine.uLevel.value = this.heli.driven ? SEA : this.wet.uWave.value ? SEA : Math.max(this.level(p.x, p.z), this.up > 0.05 ? SEA + this.up : -9)
    shine.uWet.value = THREE.MathUtils.lerp(0.6 * THREE.MathUtils.smoothstep(sky.uDusk.value, 0.25, 0.8), 1, Math.max(sky.uRain.value, this.storm.wet))
    // on a dry day, in the streets away from the water, nothing shines: no mirror is painted there, and the sea far off shows the sky alone
    const at = this.e.camera.position, now = performance.now(), plan = this.big.plan, dry = shine.uWet.value < 0.02 && shine.uSoak.value.x < 0.001 && !this.wet.uWave.value
    if (now > this.asked + 300 || now < this.asked) { this.asked = now; this.near_ = !plan || nearWater((x, z) => plan.coast(x, z), at.x, at.z, at.y - Math.max(0, this.level(at.x, at.z))) }
    const on = !dry || this.near_, k = Math.min(0.1, (now - this.damped) / 1000); this.damped = now
    this.e.shines = on || this.wet.uBare.value < 1 // the old picture fades before it is given up, and a new one is there before it shows
    this.wet.uBare.value = THREE.MathUtils.clamp(this.wet.uBare.value + (on ? -k : k), 0, 1)
  }
  /** the order book on the towers across the water */
  ledger = new Ledger()
  private spill = new Spill()
  /** From above the railing, the whole row of them. */
  skyline(orbit: number, tilt: number): Pose { V.set(-172, 24, 172); W.set(-206, 74, 1172).sub(V).applyAxisAngle(UP, -orbit).add(V); return { p: [V.x, V.y + tilt * 20, V.z], t: W.toArray(), fov: 29 } }
  /** A press on a house, above its shops: the windows answer. False where there is no window to answer. */
  press(ray: THREE.Ray) {
    let best = null as ReturnType<Blocks['hit']>
    for (const b of [this.blocks, ...this.pieces]) best = b.hit(ray.origin, ray.direction, best?.far) ?? best
    if (best && best.kind === 0 && best.up <= 0.35 && best.far < 40 && best.at.y < this.level(best.at.x, best.at.z) + 4.4) { roller(knock(best.at), Math.min(1, 8 / best.far)); return false }
    if (!best || best.up > 0.35 || (best.kind !== 0 && best.kind !== 8) || best.at.y < this.level(best.at.x, best.at.z) + 4.4) return false
    tap(best.at); return true
  }
  /** The house a line of sight meets, and how far its roof is above the sea: the highest found going in from the wall. */
  roof(ray: THREE.Ray) {
    const all = [this.blocks, ...this.pieces], cast = (o: THREE.Vector3, d: THREE.Vector3) => { let best = null as ReturnType<Blocks['hit']>; for (const b of all) best = b.hit(o, d, best?.far) ?? best; return best }
    const wall = cast(ray.origin, ray.direction); if (!wall || wall.up > 0.35 || wall.kind === 4) return null // the ground, or a tree
    const flat = Math.hypot(ray.direction.x, ray.direction.z) || 1, down = new THREE.Vector3(0, -1, 0); let top = wall.at.y
    for (const k of [1.5, 4, 8]) { const r = cast(new THREE.Vector3(wall.at.x + (ray.direction.x / flat) * k, 900, wall.at.z + (ray.direction.z / flat) * k), down); if (r) top = Math.max(top, r.at.y) }
    return top - SEA
  }
  /** done when the walls have everything on them, also what is only seen from close by */
  get painted() { return painted }
  /** 1 while it is meant to be raining */
  pour = 0
  weather: Rain
  /** those who only stand at the railing: they go in too when the water comes */
  folk: THREE.Object3D | null = null
  /** the Hurricane Signal, No. 10 */
  storm = new Storm(this)
  private tyres = new Tyres()
  private sees = new Sight()
  /** Raining, and has been for a while. */
  soak() { this.pour = sky.uRain.value = 1 }
  /** how the city is drawn, while somebody looks at that */
  xray: Inside | null = null
  /** every piece of it that stands, besides the harbour front */
  get pieces(): Piece[] { const e = this.east; return [this.big.tiles, ...(e ? [e.blocks] : []), ...(e?.quay?.ready ? [e.quay.blocks] : [])] }
  step(dt: number) { this.around(dt); this.abroad(dt); this.sides(); this.isle?.step(dt, this.away ? this.who : null); if (this.xray && !this.xray.step(Math.min(dt, 0.05))) this.xray = null; hush(this.still); visit(this.up > 0.05 ? null : this.who, Math.min(dt, 0.05)); this.spill.step((x, z) => this.level(x, z)); this.ledger.step(Math.min(dt, 0.1)); if (this.others) this.others.sight = this.wave?.state === 'held' ? WAVE_AT : null; this.storm.step(dt); this.weather.step(dt, this.pour, this.still, this); this.taxi.wet = sky.uRain.value; this.tyres.step(dt, this.taxi, (x, z) => this.level(x, z)); this.shells.step(Math.min(dt, 0.05)); this.swell(dt); if (this.folk) this.folk.visible = this.up <= 0.05 && this.tide <= 0; this.stand.step(dt, this.who); this.truck.step(this.e.camera, this.e.filmSize); this.table.step(Math.min(dt, 0.05)); this.turn(dt); if (this.below) sky.uDusk.value = Math.max(0.62, sky.uDusk.value); if (this.who) { this.lit(this.who, dt); this.damp(this.who) } sky.t.value += dt; Blocks.fast = (this.taxi.driven && Math.abs(this.taxi.speed) > FAST) || (this.heli.driven && Math.abs(this.heli.speed) > FAST); this.blocks.step(this.e.camera); this.big.into(this.root, true); this.big.step(dt, this.e.camera); this.shows.step(dt, this.e.camera.position, this.still); this.cars.sight = this.sees.look(this.e.camera, this.e.level); this.crash.begin(Math.min(dt, 0.1)); this.cars.eye = this.e.camera.position; if (this.big.streams) { if (!this.cars.net) this.cars.join(this.big.streams.w); this.cars.own = this.big.streams.own; this.cars.above = this.below ? 1e3 : this.big.tiles.high; this.big.streams.bare = this.cars.roams ? ROAM.far - 20 : 0 } this.cars.step(this.drowned ? 0 : Math.min(dt, 0.1), this.who); this.crash.step(Math.min(dt, 0.1), this.who); this.boats.step(); this.floor.step(this.e.camera.position, this.sees); this.plants.step(this.e.camera.position); this.kerbside.step(this.e.camera.position, this.sees, this.cars.walk, dt); this.rows?.step(this.e.camera.position, this.sees); if (this.others) { const go = this.cars.walk && !this.wasRed; this.wasRed = this.cars.walk; if (go && !this.others.away) this.others.cross(); this.cars.hold = this.others.busy; this.others.green = this.cars.walk; this.others.away = this.up > 0.05 || this.tide > 0; this.others.step(Math.min(dt, 0.1), this.e.camera, this.heli.driven ? null : this.who, this.taxi.driven ? 2.1 : 0.6) } }
}
