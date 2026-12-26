import * as THREE from 'three'
import { compiled } from './compiled.ts'
import type { Engine } from './engine'
import type { Crowd, Ground, Walker } from './people'
import type { Room } from './materials'
import type { Cabin } from './cabin'
import { Bag, breath, dice, hue, type Three } from './night'
import { model } from './model'
import * as sound from './sound'
import { lanterns } from './lanterns'

/** The Big Buddha, above the clouds, as the sun comes up. The way up runs along -z, which is south: he faces
 * north, towards whoever climbs, and the sun rises to the left. It rises as fast as the visitor climbs. */

const TOP = 9, FOOT = 21, HEAD = -13, MID = 5.7, REST = 3.4 // the stairs: where they start and end, and the landing half way
export const SEAT: Three = [0, TOP + 7.2, -52], CLOUD = -30
const STEPS = 60
/** How high the way is at z. */
export const rise = (z: number) => {
  const run = FOOT - HEAD - REST, k = z > MID ? (FOOT - z) / run : z > MID - REST ? (FOOT - MID) / run : (FOOT - z - REST) / run
  return Math.max(0, Math.min(1, k)) * TOP
}
/** The steps themselves, for feet. */
export const tread = (z: number) => {
  const run = (FOOT - HEAD - REST) / STEPS, up = (from: number) => Math.min(STEPS / 2, Math.max(0, Math.floor((from - z) / run) + 1))
  return ((up(FOOT) + up(MID - REST)) * TOP) / STEPS
}
const STONE = 0, MARBLE = 1, GRASS = 2, PLAIN = 3, GLOW = 4
const LAMPS = 3.8 // metres between the lamps set low in the balustrade
const AZ = -0.62 // which way the sun comes up, from straight ahead
const BELL = { x: -5.3, z: 23.8 } // the great bell, left of the foot of the steps

export const COMMON = `
  uniform float t, up; uniform vec3 S;
  float h1( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  float fb( vec2 p ) { float a = 0.0, k = 0.5; for ( int i = 0; i < 4; i++ ) { a += k * ns( p ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 3.7; k *= 0.5; } return a; }
  vec3 sky( vec3 v ) {
    float y = max( v.y, 0.0 ), s = max( dot( normalize( v.xz + 1e-4 ), normalize( S.xz ) ), 0.0 );
    vec3 zen = mix( vec3( 0.012, 0.022, 0.070 ), vec3( 0.070, 0.150, 0.330 ), up ), mid = mix( vec3( 0.062, 0.064, 0.150 ), vec3( 0.300, 0.330, 0.450 ), up );
    vec3 hor = mix( mid * 1.15, mix( vec3( 0.34, 0.135, 0.120 ), vec3( 0.98, 0.52, 0.26 ), up ), 0.22 + 0.78 * s * s );
    vec3 c = mix( hor, mid, smoothstep( 0.0, 0.20, y ) ); c = mix( c, zen, smoothstep( 0.08, 0.66, y ) );
    float a = max( dot( v, S ), 0.0 ); return c + vec3( 1.0, 0.50, 0.20 ) * ( 0.42 * pow( a, 14.0 ) + 0.75 * pow( a, 130.0 ) ) * ( 0.22 + 0.78 * up );
  }
  // the lamps are on until the sun is up
  float dark() { return 1.0 - smoothstep( 0.22, 0.72, up ); }
  vec3 sun() { return mix( vec3( 0.16, 0.055, 0.030 ), vec3( 2.05, 1.16, 0.60 ), up ); }
  vec3 fill( vec3 N ) { return mix( mix( vec3( 0.055, 0.052, 0.090 ), vec3( 0.32, 0.26, 0.27 ), up ), mix( vec3( 0.060, 0.080, 0.165 ), vec3( 0.250, 0.310, 0.430 ), up ), 0.5 + 0.5 * N.y ); }
  // mist: a little with distance, and all of it down where the clouds are
  vec3 air( vec3 c, vec3 p ) {
    vec3 q = p - cameraPosition; float d = length( q ); vec3 v = q / d, m = sky( normalize( vec3( v.x, max( v.y, 0.0 ) * 0.4 + 0.02, v.z ) ) );
    float low = smoothstep( ${CLOUD}.0 + 22.0, ${CLOUD}.0 - 2.0, p.y ); return mix( c, m, clamp( 1.0 - exp( -d * 0.00075 ) + low * 0.92, 0.0, 1.0 ) );
  }`
/** The sky at that hour, in the direction d: high streaks of cloud, the last stars, the sun. Leaves v and c behind. */
export const SKY = `vec3 v = normalize( d ), c = sky( v ); float y = max( v.y, 0.0 );
        vec2 p = v.xz / ( y + 0.13 ); p = mat2( 0.8, 0.6, -0.6, 0.8 ) * p; float f = fb( vec2( p.x * 0.55, p.y * 2.3 ) + t * 0.004 + 0.8 * fb( p * 0.7 ) ), g = fb( p * 3.1 + 9.0 ), s = max( dot( v, S ), 0.0 );
        float wisp = smoothstep( 0.46, 0.80, f * 0.78 + g * 0.26 ) * smoothstep( 0.015, 0.12, y ) * ( 1.0 - 0.6 * smoothstep( 0.5, 0.95, y ) );
        vec3 pink = mix( vec3( 0.26, 0.105, 0.150 ), vec3( 1.05, 0.60, 0.46 ), up ) * ( 0.42 + 0.9 * pow( s, 3.0 ) ); c = mix( c, pink, wisp * 0.62 );
        vec2 q = vec2( atan( v.x, v.z ) * 90.0, v.y * 110.0 ), i = floor( q ); float st = step( 0.987, h1( i ) ) * smoothstep( 0.32, 0.0, length( fract( q ) - 0.5 ) ); c += st * smoothstep( 0.55, 0.0, up ) * smoothstep( 0.12, 0.5, y ) * 0.55;
        float a = acos( clamp( dot( v, S ), -1.0, 1.0 ) ); c += vec3( 5.2, 3.3, 1.7 ) * smoothstep( 0.0225, 0.0195, a ) * smoothstep( -0.012, 0.012, v.y ) * ( 0.35 + 0.65 * up );`
const V = `attribute vec3 color; attribute vec4 look; varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k;
  void main() { w = position; n = normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const MOVED = `attribute vec3 color; attribute vec4 look; varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k;
  void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = normalize( mat3( modelMatrix ) * normal ); c = color; u = uv; k = look; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const SOLID = `varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; ${COMMON}
  void main() {
    int kind = int( k.x + 0.5 ); vec3 N = normalize( n ), E = normalize( cameraPosition - w ), a = c; if ( dot( N, E ) < 0.0 ) N = -N; float gloss = 0.0;
    vec2 q = abs( N.y ) > 0.6 ? w.xz : abs( N.x ) > abs( N.z ) ? w.zy : w.xy; float d = distance( w, cameraPosition ), near = 1.0 - smoothstep( 10.0, 45.0, d );
    if ( kind == ${STONE} ) { // granite flags: joints, speckle, rain marks
      vec2 b = q / vec2( 1.15, 0.62 ); b.x += 0.5 * mod( floor( b.y ), 2.0 ); vec2 f = abs( fract( b ) - 0.5 ), px = fwidth( b ); if ( k.y < 0.5 ) a *= 1.0 - 0.5 * max( smoothstep( 0.485 - px.x, 0.5, f.x ), smoothstep( 0.475 - px.y, 0.5, f.y ) ) * clamp( 1.2 - px.y * 2.0, 0.0, 1.0 );
      a *= 0.80 + 0.22 * h1( floor( b ) ) + 0.22 * ( ns( q * 60.0 ) - 0.5 ) * near; a *= mix( 0.72, 1.08, fb( q * 0.7 ) + 0.25 ); gloss = 0.25;
    } else if ( kind == ${MARBLE} ) { a *= 0.86 + 0.2 * fb( q * 1.7 ) - 0.12 * smoothstep( 0.5, 0.8, ns( vec2( q.x * 5.0, q.y * 0.7 ) ) ); gloss = 0.3; }
    else if ( kind == ${GRASS} ) { float g = fb( w.xz * 0.35 ), h = ns( w.xz * 9.0 ) * near; a = mix( a, a * vec3( 1.7, 1.35, 0.7 ), smoothstep( 0.35, 0.7, g ) ) * ( 0.6 + 0.5 * g + 0.35 * h ); }
    float l = dot( N, S ); vec3 g = fill( N ) + sun() * max( kind == ${GRASS} ? l * 0.7 + 0.2 : l, 0.0 ) * k.z;
    if ( kind == ${GLOW} ) { gl_FragColor = vec4( air( c * ( 0.12 + dark() ), w ), 1.0 ); return; }
    float night = dark(); if ( night > 0.0 && w.z < ${(29).toFixed(1)} && w.z > ${(HEAD).toFixed(1)} && abs( w.x ) < 6.0 ) { // each lamp lies a hand above the step beside it
      for ( int i = -1; i < 2; i++ ) for ( int s = -1; s < 2; s += 2 ) { float z = ( floor( w.z / ${LAMPS.toFixed(1)} + 0.5 ) + float( i ) ) * ${LAMPS.toFixed(1)}; vec3 D = vec3( float( s ) * 4.22 - w.x, 0.30 + ( w.z - z ) * 0.29 * step( w.z, ${FOOT.toFixed(1)} ), z - w.z ); float r = dot( D, D );
        if ( z < ${(FOOT + 1).toFixed(1)} ) g += vec3( 1.0, 0.62, 0.28 ) * night * 1.5 * max( dot( N, normalize( D ) ) * 0.8 + 0.2, 0.0 ) / ( 0.30 + r * 1.15 ) * exp( -r * 0.05 ); } }
    float fr = 0.03 + 0.6 * pow( 1.0 - max( dot( N, E ), 0.0 ), 5.0 ); vec3 R = reflect( -E, N );
    vec3 edge = kind == ${STONE} && k.y > 1.5 ? vec3( 1.0, 0.48, 0.22 ) * ( 0.05 + 0.11 * up ) * ( 0.35 + 0.65 * smoothstep( 4.5, -4.0, w.x ) ) : vec3( 0.0 ); // the sunrise along the edge of each step
    gl_FragColor = vec4( air( a * g + edge + ( sky( R ) + sun() * 2.0 * pow( max( dot( R, S ), 0.0 ), 60.0 ) * k.z ) * fr * gloss, w ), 1.0 );
  }`

/** The burners: dark old bronze, a band of squared spirals (the thunder pattern) under the rim, roundels on the
 * belly and petals below. What stands out is rubbed bright, what lies deep has gone green. */
const URN = `varying vec3 w; varying vec3 n; ${COMMON}
  const int KEY[7] = int[7]( 127, 65, 93, 85, 85, 81, 95 );
  void main() {
    vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N;
    vec2 c = w.xz - vec2( sign( w.x ) * 5.8, -20.0 ); float h = w.y - ${TOP.toFixed(2)}, r = length( c ), a = atan( c.x, c.y ) / 6.28318 + 0.5, up_ = 0.35, seen = 1.0 - smoothstep( 14.0, 40.0, distance( w, cameraPosition ) );
    if ( r > 0.55 && h > 0.76 && h < 1.70 && abs( N.y ) < 0.95 ) {
      if ( h > 1.47 && h < 1.67 ) { vec2 g = vec2( a * 30.0 * 8.0, ( h - 1.47 ) / 0.20 * 7.0 ); ivec2 i = ivec2( mod( g.x, 8.0 ), g.y ); up_ = i.x > 6 ? 0.0 : float( ( KEY[ clamp( i.y, 0, 6 ) ] >> ( 6 - i.x ) ) & 1 ); }
      else if ( h > 1.06 && h < 1.42 ) { vec2 g = vec2( ( fract( a * 10.0 ) - 0.5 ) * 0.68, h - 1.24 ); float d = length( g ), t_ = atan( g.y, g.x ); up_ = d < 0.155 ? smoothstep( -0.25, 0.25, sin( d * 95.0 - t_ * 2.0 ) ) * step( 0.028, d ) + step( d, 0.022 ) : 0.30; up_ = mix( up_, 1.0, smoothstep( 0.012, 0.006, abs( d - 0.160 ) ) ); }
      else if ( h < 1.03 ) { vec2 g = vec2( abs( fract( a * 20.0 ) - 0.5 ) * 2.0, ( h - 0.76 ) / 0.27 ); float e = g.y - 0.92 * sqrt( max( 0.0, 1.0 - g.x * g.x ) ); up_ = 0.25 + 0.75 * smoothstep( 0.10, 0.03, abs( e + 0.05 ) ) + 0.35 * step( e, -0.30 ); }
      if ( abs( h - 1.445 ) < 0.012 || abs( h - 1.045 ) < 0.010 || abs( h - 1.685 ) < 0.012 ) up_ = 1.0;
      up_ = mix( 0.4, up_, seen );
    } else if ( h > 1.76 && h < 1.92 ) up_ = 0.85;
    float age = smoothstep( 0.35, 0.70, fb( vec2( a * 26.0, h * 3.0 ) ) );
    vec3 deep = mix( vec3( 0.016, 0.017, 0.013 ), vec3( 0.030, 0.052, 0.042 ), age ), high = mix( vec3( 0.112, 0.074, 0.036 ), vec3( 0.070, 0.056, 0.034 ), age );
    vec3 base = mix( deep, high, up_ ); base *= 0.55 + 0.45 * smoothstep( 0.0, 0.5, h );
    vec3 H = normalize( S + E ), R = reflect( -E, N ); float l = max( dot( N, S ), 0.0 ), sp = pow( max( dot( N, H ), 0.0 ), 38.0 ), fr = pow( 1.0 - max( dot( N, E ), 0.0 ), 4.0 );
    vec3 g = base * ( fill( N ) * 1.25 + sun() * l * 0.95 ) + base * 5.0 * sp * sun() * l * up_ + sky( R ) * ( base * 1.6 + 0.10 * fr ) * ( 0.35 + 0.65 * up_ );
    gl_FragColor = vec4( air( g, w ), 1.0 );
  }`

export const BRONZE = `varying vec3 w; varying vec3 n; ${COMMON}
  void main() {
    vec3 N = normalize( n ), E = normalize( cameraPosition - w ), R = reflect( -E, N ), o = w - vec3( ${SEAT.map((v) => v.toFixed(1)).join(', ')} );
    // plates bolted edge to edge, the weather in the hollows and down from the ledges
    vec2 q = abs( N.x ) > abs( N.z ) ? o.zy : o.xy; vec2 b = q / vec2( 1.9, 1.5 ), f = abs( fract( b ) - 0.5 ), px = fwidth( b ); float seam = max( smoothstep( 0.494 - px.x, 0.5, f.x ), smoothstep( 0.492 - px.y, 0.5, f.y ) ) * 0.13;
    float age = fb( q * 0.55 + 4.0 ) * 0.6 + fb( vec2( q.x * 2.2, q.y * 0.35 ) ) * 0.4; age = smoothstep( 0.30, 0.68, age + 0.16 * N.y );
    vec3 base = mix( vec3( 0.118, 0.074, 0.038 ), vec3( 0.082, 0.096, 0.068 ), age * 0.8 ) * ( 1.0 - seam );
    float l = max( dot( N, S ), 0.0 ), hid = 0.55 + 0.45 * smoothstep( -0.9, 0.5, N.y );
    vec3 H = normalize( S + E ); float sp = pow( max( dot( N, H ), 0.0 ), mix( 46.0, 14.0, age ) ), fr = pow( 1.0 - max( dot( N, E ), 0.0 ), 4.0 );
    vec3 g = base * ( fill( N ) * 1.25 * hid + sun() * l * 1.25 ) + base * 4.2 * sp * sun() * l;
    vec3 env = R.y > 0.0 ? sky( R ) : mix( sky( vec3( R.x, 0.02, R.z ) ), vec3( 0.10, 0.10, 0.12 ) * ( 0.3 + up ), 0.6 );
    g += env * mix( base * 2.0, vec3( 0.55, 0.46, 0.36 ), fr * 0.5 ) * hid * mix( 0.62, 0.30, age );
    g += sun() * 0.45 * pow( 1.0 - max( dot( N, E ), 0.0 ), 2.5 ) * smoothstep( -0.55, 0.35, dot( N, S ) ); // the edge that catches the light
    g += base * vec3( 1.75, 1.10, 0.66 ) * up * ( 0.30 + 0.70 * max( N.z, 0.0 ) ) * ( 0.75 - 0.25 * N.y ); // the bright cloud below, thrown back up at him
    // floodlights on the terrace, looking up at him from either side
    for ( int s = -1; s < 2; s += 2 ) { vec3 D = vec3( float( s ) * 15.0, -12.5, 25.0 ) - o; float r = length( D ); D /= r; float lamp = dark() * 0.92 * max( dot( N, D ), 0.0 ) * exp( -max( o.y, 0.0 ) / 30.0 );
      g += ( base * vec3( 3.0, 2.05, 1.10 ) + vec3( 0.50, 0.33, 0.15 ) * pow( max( dot( N, normalize( D + E ) ), 0.0 ), 22.0 ) * 0.8 ) * lamp; }
    gl_FragColor = vec4( air( g, w ), 1.0 );
  }`

export class Dawn {
  root = new THREE.Group()
  ground: Ground = {
    edges: [-9.2, 9.2, -25, 29], camera: [-9.6, 9.6, -26, 34], back: 3.4, roof: 40,
    blocks: [[-6.7, -3.9, 22.6, 25.3], [-12, -3.7, HEAD + 0.2, 25], [3.7, 12, HEAD + 0.2, 25], [-7.2, -4.4, -21.4, -18.6], [4.4, 7.2, -21.4, -18.6]],
    height: (_x, z) => rise(z),
    tread: (_x, z) => tread(z),
  }
  start = { x: 0.4, z: 27.6, heading: Math.PI }
  /** 0 before the sun is up, 1 when it is well clear of the clouds */
  up = 0
  /** he has reached the top */
  top = false
  readonly box = { t: { value: 0 }, up: { value: 0 }, S: { value: new THREE.Vector3() } }
  private sun = new THREE.DirectionalLight('#ffb070', 0)
  private fill = new THREE.HemisphereLight('#b4b0b4', '#8a7468', 0.5)
  /** so that whoever climbs is not a black shape: the sunrise round one side of him, and a little off the paving behind */
  private rim = new THREE.DirectionalLight('#ff9a6a', 0)
  private back = new THREE.DirectionalLight('#ffc9a0', 0)
  private cars: { o: THREE.Object3D; k: number }[] = []
  private way!: THREE.CatmullRomCurve3
  private r = dice(41)

  private e: Engine
  constructor(e: Engine) {
    this.e = e
    this.rim.position.set(14, 7, -8); this.back.position.set(-5, 6, 16)
    this.root.add(this.sun, this.sun.target, this.fill, this.rim, this.back)
    this.light()
    this.root.add(lanterns())
  }

  async build() {
    const statue = this.statue = [model('body'), model('head')] // under way while the mountain goes up
    const S = new Bag(), jobs = [() => this.stairs(S), () => this.altar(S), () => this.sticks(S), () => this.hill(S), () => this.solid(S), () => this.trees(), () => this.clouds(), () => this.peaks(), () => this.sky(), () => this.cable(), () => this.kites(), () => this.incense(), () => this.belfry()]
    for (const j of jobs) { j(); await breath() }
    for (const g of await Promise.all(statue)) {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: 'varying vec3 w; varying vec3 n; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: BRONZE }))
      m.position.set(...SEAT); this.root.add(m)
      await breath()
    }
  }

  private solid(b: Bag) { this.put(b.mesh(new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: V, fragmentShader: SOLID, side: THREE.DoubleSide }))) }
  private put(o: THREE.Object3D) { o.frustumCulled = false; this.root.add(o); return o }

  // -------------------------------------------------------------- stone
  private stairs(B: Bag) {
    const g = hue('#a9a296', 0.62), W = 4.1, lit = 0.62, h = TOP / STEPS, half = STEPS / 2, run = (FOOT - HEAD - REST) / STEPS
    const step = (z: number, y: number) => { B.quad([-W, y, z], [W, y, z], [W, y + h, z], [-W, y + h, z], [0, 0, 1], [g[0] * 0.74, g[1] * 0.74, g[2] * 0.76], STONE, 1, 0.3); B.quad([-W, y + h, z], [W, y + h, z], [W, y + h, z - run], [-W, y + h, z - run], [0, 1, 0], g, STONE, 1, lit); B.quad([-W, y + h, z + 0.03], [W, y + h, z + 0.03], [W, y + h, z - 0.05], [-W, y + h, z - 0.05], [0, 1, 0], [g[0] * 1.35, g[1] * 1.35, g[2] * 1.35], STONE, 2, lit) }
    for (let i = 0; i < half; i++) { step(FOOT - i * run, i * h); step(MID - REST - i * run, (half + i) * h) }
    B.quad([-W, TOP / 2, MID], [W, TOP / 2, MID], [W, TOP / 2, MID - REST], [-W, TOP / 2, MID - REST], [0, 1, 0], g, STONE, 0, lit)
    B.quad([-14, 0, 44], [14, 0, 44], [14, 0, FOOT], [-14, 0, FOOT], [0, 1, 0], g, STONE, 0, lit)
    B.quad([-13, TOP, HEAD], [13, TOP, HEAD], [13, TOP, -40], [-13, TOP, -40], [0, 1, 0], g, STONE, 0, lit)
    B.quad([-13, TOP - 6, HEAD], [13, TOP - 6, HEAD], [13, TOP - 0.02, HEAD], [-13, TOP - 0.02, HEAD], [0, 0, 1], [g[0] * 0.8, g[1] * 0.8, g[2] * 0.8], STONE, 0, 0.3)
    // the balustrade, up both sides, and round the terrace
    for (const s of [-1, 1]) {
      const p = (z: number): Three => [s * 4.35, rise(z), z]
      for (let z = FOOT + 1; z > HEAD; z -= 1.9) this.rail(B, p(z), p(Math.max(HEAD, z - 1.9)))
      for (let i = Math.ceil(HEAD / LAMPS); i * LAMPS < FOOT + 1; i++) { const z = i * LAMPS, y = rise(z) + 0.24; B.box(s * 4.27, y + 0.06, z, 0.05, 0.16, 0.5, hue('#8a8478', 0.5), PLAIN); B.box(s * 4.24, y + 0.06, z, 0.03, 0.09, 0.42, [3.2, 2.0, 0.95], GLOW) }
      B.quad([s * 4.1, -1, FOOT + 1], [s * 4.1, -1, HEAD], [s * 4.1, TOP, HEAD], [s * 4.1, 0.1, FOOT + 1], [-s, 0, 0], hue('#8f897e', 0.5), STONE, 0, 0.3)
      for (let x = 4.35; x < 12.6; x += 2.05) this.rail(B, [s * x, TOP, HEAD], [s * (x + 2.05), TOP, HEAD])
      for (let z = HEAD; z > -30; z -= 2.05) this.rail(B, [s * 12.55, TOP, z], [s * 12.55, TOP, z - 2.05])
    }
  }
  /** One length of white stone balustrade: a post with a carved head, a rail, a panel with an opening. */
  private rail(B: Bag, a: Three, b: Three) {
    const c = hue('#e6e0d2', 0.78), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz), N: Three = [-dz / l, 0, dx / l]
    B.box(a[0], a[1] + 0.55, a[2], 0.2, 1.1, 0.2, c, MARBLE, 0, 0.9); B.rod([a[0], a[1] + 1.1, a[2]], [a[0], a[1] + 1.18, a[2]], 0.075, c, 8, MARBLE, 0, 0.075, 0.9); B.rod([a[0], a[1] + 1.18, a[2]], [a[0], a[1] + 1.34, a[2]], 0.12, c, 8, MARBLE, 0, 0.10, 0.9); B.rod([a[0], a[1] + 1.34, a[2]], [a[0], a[1] + 1.44, a[2]], 0.10, c, 8, MARBLE, 0, 0.01, 0.9)
    const at = (k: number, y: number, o: number): Three => [a[0] + dx * k + N[0] * o, a[1] + dy * k + y, a[2] + dz * k + N[2] * o]
    const bar = (k0: number, k1: number, y0: number, y1: number, t: number) => { for (const s of [-1, 1]) B.quad(at(k0, y0, s * t), at(k1, y0, s * t), at(k1, y1, s * t), at(k0, y1, s * t), [N[0] * s, 0, N[2] * s], c, MARBLE, 0, 0.9); B.quad(at(k0, y1, -t), at(k1, y1, -t), at(k1, y1, t), at(k0, y1, t), [0, 1, 0], c, MARBLE, 0, 0.9) }
    bar(0, 1, 0.82, 0.96, 0.08); bar(0, 1, 0, 0.5, 0.06); for (const k of [0.3, 0.7]) bar(k - 0.05, k + 0.05, 0.5, 0.82, 0.05)
  }
  /** Three round terraces, one on another, as at the Altar of Heaven, and the lotus he sits on. */
  private altar(B: Bag) {
    const [, , cz] = SEAT, wall = hue('#cfc8b8', 0.66)
    for (const [i, R] of [20.5, 17, 13.6].entries()) {
      const y = TOP + i * 1.9, n = 96, p = (k: number, r: number, h: number): Three => [Math.sin((k / n) * 6.2832) * r, h, cz + Math.cos((k / n) * 6.2832) * r]
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5) / n) * 6.2832, N: Three = [Math.sin(a), 0, Math.cos(a)]
        B.quad(p(k, R, y), p(k + 1, R, y), p(k + 1, R, y + 1.9), p(k, R, y + 1.9), N, wall, MARBLE, 0, 0.9)
        for (const [r, h, t] of [[R + 0.22, y + 1.68, 0.22], [R + 0.16, y + 0.1, 0.26]]) { B.quad(p(k, r, h), p(k + 1, r, h), p(k + 1, r, h + t), p(k, r, h + t), N, hue('#e6e0d2', 0.8), MARBLE, 0, 0.9); B.quad(p(k, R, h + t), p(k + 1, R, h + t), p(k + 1, r, h + t), p(k, r, h + t), [0, 1, 0], hue('#e6e0d2', 0.8), MARBLE, 0, 0.9) }
        B.quad(p(k, R, y + 1.9), p(k + 1, R, y + 1.9), p(k + 1, 0.1, y + 1.9), p(k, 0.1, y + 1.9), [0, 1, 0], wall, STONE, 0, 0.5)
        if (k % 2 === 0 && Math.min(k, n - k - 2 < 0 ? 0 : n - k - 2) * (6.2832 / n) * R > 2.3) this.rail(B, p(k, R - 0.1, y + 1.9), p(k + 2, R - 0.1, y + 1.9))
      }
    }
    // steps up the front of it
    for (let i = 0; i < 38; i++) { const z = cz + 24.4 - i * 0.29, y = TOP + (i * 5.7) / 38, g = hue('#b8b1a4', 0.6); B.quad([-2.4, y, z], [2.4, y, z], [2.4, y + 0.15, z], [-2.4, y + 0.15, z], [0, 0, 1], [g[0] * 0.72, g[1] * 0.72, g[2] * 0.72], STONE, 1, 0.3); B.quad([-2.4, y + 0.15, z], [2.4, y + 0.15, z], [2.4, y + 0.15, z - 0.29], [-2.4, y + 0.15, z - 0.29], [0, 1, 0], g, STONE, 1, 0.6) }
    // the lotus: two rows of petals curling up, one curling down
    const g: THREE.BufferGeometry[] = [], base = SEAT[1] - 1.5
    const petal = (a: number, r: number, y: number, tilt: number, s: number) => { const m = new THREE.SphereGeometry(1, 14, 10); const p = m.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y0 = p.getY(i), k = 1 - 0.62 * Math.max(0, y0) ** 2; p.setXYZ(i, p.getX(i) * 1.25 * k * s, y0 * 1.75 * s, p.getZ(i) * 0.42 * s - 0.35 * s * y0 * y0) } m.computeVertexNormals(); g.push(m.rotateX(tilt).translate(0, y, r).rotateY(a)) }
    for (let i = 0; i < 22; i++) { petal((i / 22) * 6.2832, 9.7, base + 0.75, 0.62, 1.05); petal(((i + 0.5) / 22) * 6.2832, 9.2, base + 1.0, 0.34, 1.05); petal((i / 22) * 6.2832, 9.6, base - 0.35, 2.3, 0.95) }
    g.push(new THREE.CylinderGeometry(9.3, 9.3, 1.0, 64).translate(0, SEAT[1] - 0.45, 0), new THREE.CylinderGeometry(8.6, 9.6, 1.4, 64).translate(0, base - 0.6, 0))
    for (const q of g) { const m = new THREE.Mesh(q.translate(0, -SEAT[1], 0), LOTUS(this.box)); m.position.set(...SEAT); this.petals.push(m) }
    this.gather()
  }
  /** Sticks of incense standing in the ash of both urns, a few of them as tall as a child. */
  private sticks(B: Bag) {
    for (const x of [-5.8, 5.8]) {
      const top = TOP + 1.78, ash = hue('#8f8a82', 0.6)
      B.box(x, TOP + 0.08, -20, 2.9, 0.16, 2.9, hue('#a8a298', 0.55), MARBLE, 0, 0.8); B.box(x, TOP + 0.2, -20, 2.4, 0.12, 2.4, hue('#b4aea2', 0.55), MARBLE, 0, 0.8)
      for (let k = 0; k < 18; k++) { const p = (j: number): Three => [x + Math.sin((j / 18) * 6.2832) * 0.96, top, -20 + Math.cos((j / 18) * 6.2832) * 0.96]; B.quad(p(k), p(k + 1), [x, top + 0.05, -20], [x, top + 0.05, -20], [0, 1, 0], ash, PLAIN, 0, 0.6) }
      for (let i = 0; i < 46; i++) {
        const big = i < 5, a = this.r() * 6.2832, d = (big ? 0.35 : 0.8) * Math.sqrt(this.r()), l = big ? 1.0 + this.r() * 0.5 : 0.32 + this.r() * 0.3, w = big ? 0.028 : 0.006, at: Three = [x + Math.sin(a) * d, top, -20 + Math.cos(a) * d], lean = (this.r() - 0.5) * 0.16, end: Three = [at[0] + lean * l, top + l, at[2] + (this.r() - 0.5) * 0.16 * l]
        const foot: Three = [at[0] + (end[0] - at[0]) * 0.3, top + l * 0.3, at[2] + (end[2] - at[2]) * 0.3]
        B.rod(at, foot, w * 0.8, hue('#b01c1c', 0.8), 6, PLAIN, 0, w * 0.8, 0.8); B.rod(foot, end, w, hue(big ? '#d8a23a' : '#b98a4c', 0.8), 6, PLAIN, 0, w, 0.8); B.rod(end, [end[0], end[1] + w * 1.6 + 0.008, end[2]], w * 1.02, [5, 1.1, 0.25], 6, GLOW, 0, w * 0.6, 0.8)
      }
    }
  }
  private petals: THREE.Mesh[] = []
  private gather() {
    const pos: number[] = [], nor: number[] = []
    for (const m of this.petals) { const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry; pos.push(...(q.getAttribute('position').array as Float32Array)); nor.push(...(q.getAttribute('normal').array as Float32Array)) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    const o = new THREE.Mesh(g, LOTUS(this.box)); o.position.set(...SEAT); this.put(o); this.petals.length = 0
  }

  // -------------------------------------------------------------- the mountain
  private land(x: number, z: number) {
    const side = Math.max(0, Math.abs(x) - (z < HEAD ? 13.5 : 4.6)), on = z > FOOT + 8 ? 0 : rise(z), back = Math.max(0, -74 - z), front = Math.max(0, z - 44)
    const bump = Math.sin(x * 0.11 + 1) * Math.sin(z * 0.09) * 2.4 + Math.sin(x * 0.27 + z * 0.21) * 0.9
    return on - 0.55 - side * 0.52 - (side * side) / 260 - back * 0.5 - front * 0.6 + bump * Math.min(1, side / 14)
  }
  private hill(B: Bag) {
    const X = 56, Z = 60, at = (i: number, j: number): Three => { const a = (i / X) * 2 - 1, x = Math.sign(a) * (4.2 + Math.abs(a) ** 1.7 * 120) * (Math.abs(a) < 0.02 ? 0 : 1), z = 78 - (j / Z) * 230; return [x, this.land(x, z) - (Math.abs(x) < 6 && z < 46 ? 2.6 : 0), z] }
    for (let i = 0; i < X; i++) for (let j = 0; j < Z; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(); B.quad(a, b, c, d, [n.x, n.y, n.z], hue('#4a5a30', 0.42), GRASS, 0, 0.9) }
  }
  private trees() {
    const r = this.r, spot: number[] = [], size: number[] = []
    for (let i = 0; i < 9000 && spot.length < 2300 * 3; i++) {
      const near = i % 3 === 0, x = (r() < 0.5 ? -1 : 1) * (near ? 5.6 + r() * 9 : 7 + 100 * r() ** 1.5), z = 62 - r() * 190, s = near ? 0.42 + r() * 0.62 : 0.9 + r() * 1.7
      if (z < HEAD + 1.5 && Math.abs(x) < 14 + s && z > -76) continue
      if (z < -28 && Math.hypot(x, z + 52) < 22.5 + s) continue
      if (z > FOOT - 1 && Math.abs(x) < 14.5 + s) continue
      const y = this.land(x, z); if (y < CLOUD - 4) continue
      spot.push(x, y + s * 0.3, z); size.push(s, s * (0.75 + r() * 0.4), r() * 6.28)
    }
    const ico = new THREE.IcosahedronGeometry(1, 2), g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', ico.getAttribute('position')); g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spot), 3)); g.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(size), 3)); g.instanceCount = spot.length / 3
    this.put(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box,
      vertexShader: `attribute vec3 spot, size; varying vec3 w; varying vec3 k; varying float s; void main() { float a = cos( size.z ), b = sin( size.z ); vec3 p = vec3( position.x * a + position.z * b, position.y, position.z * a - position.x * b ); p *= 1.0 + 0.11 * sin( position.x * 3.6 + size.z ) * sin( position.y * 3.1 + size.z * 2.0 ) + 0.06 * sin( position.z * 4.4 + size.z * 3.0 ); k = p; s = size.z; w = p * size.xyx + spot; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`,
      fragmentShader: `varying vec3 w; varying vec3 k; varying float s; ${COMMON}
        float h3( vec3 p ) { p = fract( p * 0.3183 + vec3( 0.11, 0.17, 0.13 ) ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
        float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1 ) ), f.x ), f.y ), f.z ); }
        // leaves: each little cell holds one, turned its own way
        vec2 leaf( vec3 p ) { vec3 i = floor( p ), f = fract( p ) - 0.5; float a = h3( i + 3.0 ) * 6.28, b = h3( i + 11.0 ) * 6.28; vec3 d = vec3( cos( a ) * cos( b ), sin( b ), sin( a ) * cos( b ) ); f -= 0.24 * ( vec3( h3( i + 5.0 ), h3( i + 7.0 ), h3( i + 9.0 ) ) - 0.5 ); float m = dot( f, d ); return vec2( smoothstep( 0.40, 0.26, length( f - d * m * 0.45 ) ), h3( i ) ); }
        void main() { vec3 K = normalize( k ), f = abs( K ), E = normalize( cameraPosition - w ); vec2 q = f.y > f.x && f.y > f.z ? w.xz : f.x > f.z ? w.zy : w.xy; float d = distance( w, cameraPosition ), near = smoothstep( 75.0, 18.0, d );
          float a = n3( w * 1.7 ), b = n3( w * 4.6 + 5.0 ), l = a * 0.55 + b * 0.45; if ( near > 0.0 ) { vec2 p = leaf( w * 9.0 ), r = leaf( w * 14.0 + 4.0 ); l = mix( l, clamp( a * 0.35 + b * 0.20 + 0.45 * max( p.x * ( 0.35 + 0.65 * p.y ), r.x * ( 0.25 + 0.6 * r.y ) ), 0.0, 1.0 ), near ); } if ( dot( K, E ) < 0.34 - 0.50 * l ) discard;
          vec3 N = normalize( K + 1.1 * vec3( a - 0.5, b - 0.5, l - 0.5 ) ), c = mix( vec3( 0.030, 0.058, 0.020 ), vec3( 0.088, 0.112, 0.030 ), fract( s * 7.0 ) * 0.7 ) * ( 0.35 + 1.5 * l * l + 0.4 * K.y );
          float thru = pow( max( dot( -E, S ), 0.0 ), 3.0 ); gl_FragColor = vec4( air( c * ( fill( N ) * 1.2 + sun() * ( max( dot( N, S ) * 0.8 + 0.2, 0.0 ) + thru * l * 1.2 ) ), w ), 1.0 ); }` })))
  }
  /** Other summits, standing out of the cloud. */
  private peaks() {
    const g = new THREE.PlaneGeometry(1, 1, 150, 26), p = g.getAttribute('position'), n = (a: number, s: number) => Math.sin(a * 5 + 1 + s) * 0.5 + Math.sin(a * 12 + s * 2) * 0.28 + Math.sin(a * 29 + 2 + s) * 0.13 + Math.sin(a * 67 + s) * 0.05
    const all: THREE.BufferGeometry[] = []
    for (const [D, h, w, seed] of [[330, 62, 0.9, 0], [620, 96, 1, 2.2], [1150, 150, 1, 4.1], [1900, 190, 1, 6.3]]) {
      const q = g.clone(), o = q.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const a = (p.getX(i) + 0.5) * 6.2832 + 0.4, v = p.getY(i) + 0.5, sunny = Math.exp(-(((Math.atan2(Math.sin(a - AZ), Math.cos(a - AZ)) / 0.34) ** 2))), behind = Math.exp(-((Math.atan2(Math.sin(a), Math.cos(a)) / 0.2) ** 2)) * (D < 700 ? 0.7 : 0)
        const top = CLOUD - 14 + h * w * Math.max(0.05, 0.55 + 0.62 * n(a, seed)) * (1 - 0.72 * sunny) * (1 - behind), R = D + (1 - v) * h * 1.7 + 14 * Math.sin(a * 31 + v * 6) * (1 - v)
        o.setXYZ(i, Math.sin(a) * (R - (1 - v) * h * 3.0), CLOUD - 20 + (top - CLOUD + 20) * v, -Math.cos(a) * (R - (1 - v) * h * 3.0))
      }
      q.computeVertexNormals(); all.push(q)
    }
    for (const q of all) this.put(new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: this.box, side: THREE.DoubleSide, vertexShader: 'varying vec3 w; varying vec3 n; void main() { w = position; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
      fragmentShader: `varying vec3 w; varying vec3 n; ${COMMON} void main() { vec3 N = normalize( n ); vec3 E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; float a = atan( w.x, w.z ) * 60.0, r = fb( vec2( a, w.y * 0.05 ) ), q = fb( vec2( a * 3.0, w.y * 0.12 ) ); N = normalize( N + 1.3 * vec3( r - 0.5, 0.2 * q, q - 0.5 ) );
        vec3 c = mix( vec3( 0.040, 0.056, 0.030 ), vec3( 0.110, 0.092, 0.052 ), smoothstep( 0.35, 0.7, r ) ); c *= fill( N ) * 1.1 + sun() * max( dot( N, S ), 0.0 ); gl_FragColor = vec4( air( c, w ), 1.0 ); }` })))
  }
  /** The sea of cloud. */
  private clouds() {
    const R = 150, A = 200, pos = new Float32Array((R + 1) * A * 3), idx: number[] = []
    for (let i = 0; i <= R; i++) for (let j = 0; j < A; j++) { const r = 24 * 1.034 ** i - 20, a = (j / A) * 6.2832; pos.set([Math.sin(a) * r, 0, Math.cos(a) * r - 20], (i * A + j) * 3); if (i < R) { const n = (j + 1) % A, o = i * A; idx.push(o + j, o + A + j, o + n, o + n, o + A + j, o + A + n) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx)
    const F = `float puff( vec2 p ) { vec2 q = p * 0.0075 + vec2( t * 0.0032, t * 0.0011 ); vec2 e = q * 1.7 + 4.0; float a = fb( q + 0.55 * ( ns( e ) * 0.6 + ns( e * 2.1 ) * 0.3 ) ); return a + 0.16 * ns( q * 5.0 - t * 0.004 ) + 0.07 * ns( q * 11.0 ); }`
    this.put(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, side: THREE.DoubleSide,
      vertexShader: `varying vec3 w; varying float h; ${COMMON} ${F} void main() { w = position; h = puff( w.xz ); w.y = ${CLOUD}.0 + ( h - 0.55 ) * 40.0; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`,
      fragmentShader: `varying vec3 w; varying float h; ${COMMON} ${F}
        void main() { float d = distance( w, cameraPosition ), e = 2.2 + d * 0.012, a = puff( w.xz ); vec3 N = normalize( vec3( ( a - puff( w.xz + vec2( e, 0.0 ) ) ) * 44.0, e, ( a - puff( w.xz + vec2( 0.0, e ) ) ) * 44.0 ) );
          vec3 v = normalize( w - cameraPosition ); float l = dot( N, normalize( S + vec3( 0.0, 0.10, 0.0 ) ) ), lit = smoothstep( -0.12, 0.62, l ), thin = smoothstep( 0.42, 0.80, a );
          vec3 shade = mix( vec3( 0.050, 0.055, 0.115 ), vec3( 0.235, 0.235, 0.345 ), up ), glow = mix( vec3( 0.20, 0.095, 0.105 ), vec3( 1.02, 0.640, 0.430 ), up );
          vec3 c = mix( shade, glow, lit * 0.85 ) * ( 0.70 + 0.42 * thin ); c += glow * pow( max( dot( v, S ), 0.0 ), 6.0 ) * ( 0.25 + 0.5 * thin ) * 0.6;
          gl_FragColor = vec4( mix( c, sky( normalize( vec3( v.x, 0.015, v.z ) ) ), 1.0 - exp( -d * 0.00085 ) ), 1.0 ); }` })))
  }
  private sky() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 40, 24), new THREE.ShaderMaterial({ uniforms: this.box, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; ${COMMON} void main() { ${SKY} gl_FragColor = vec4( c, 1.0 ); }` }))
    m.renderOrder = -5; this.put(m)
  }

  // -------------------------------------------------------------- things that move
  /** The cable car: cabins coming over the ridge to the right. */
  private cable() {
    this.way = new THREE.CatmullRomCurve3([[52, 6, 90], [40, 12, 30], [44, 17, -22], [78, 13, -90], [150, 6, -190], [260, -26, -330]].map((p) => new THREE.Vector3(...(p as Three))))
    const B = new Bag(), steel = hue('#8a8f94', 0.5), at = (k: number, o = 0) => { const p = this.way.getPoint(k); return [p.x + o, p.y, p.z] as Three }
    for (const o of [-1.6, 1.6]) for (let i = 0; i < 60; i++) B.rod(at(i / 60, o), at((i + 1) / 60, o), 0.035, hue('#30343a', 0.5), 4, PLAIN, 0, 0.035, 0.6)
    for (const k of [0.2, 0.4, 0.66]) { const [x, y, z] = at(k), g = this.land(x, z) - 6; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { B.rod([x + a * 2.4, g, z + b * 2.4], [x + a * 0.5, y + 0.4, z + b * 0.5], 0.13, steel, 5, PLAIN, 0, 0.1, 0.8); for (let i = 0; i < 6; i++) { const q = (m: number, s: number): Three => { const v = m / 6, w = 2.4 - 1.9 * v; return [x + (s ? a : -b) * w, g + (y - g) * v, z + (s ? b : a) * w] }; B.rod(q(i, 1), q(i + 1, 0), 0.05, steel, 4, PLAIN, 0, 0.05, 0.8) } } B.box(x, y + 0.45, z, 4.4, 0.25, 0.5, steel, PLAIN, 0, 0.8) }
    this.solid(B)
    const car = new Bag(), body = hue('#d8dce0', 0.7); car.box(0, -2.55, 0, 1.9, 0.75, 2.1, body, PLAIN, 0, 0.9); car.box(0, -1.05, 0, 1.75, 0.18, 1.95, body, PLAIN, 0, 0.9); car.box(0, -1.65, 0, 1.8, 1.1, 2.0, hue('#28323c', 0.5), MARBLE, 0, 0.9); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) car.box(a * 0.9, -1.65, b * 1.0, 0.08, 1.15, 0.08, body, PLAIN, 0, 0.9); car.rod([0, -1, 0], [0, 0.1, 0], 0.05, hue('#5a6066', 0.6), 6, PLAIN, 0, 0.05, 0.9)
    const m = car.mesh(new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: V.replace('w = position;', 'w = ( modelMatrix * vec4( position, 1.0 ) ).xyz;').replace('n = normal;', 'n = normalize( mat3( modelMatrix ) * normal );'), fragmentShader: SOLID, side: THREE.DoubleSide }))
    for (let i = 0; i < 12; i++) { const o = i ? m.clone() : m; this.put(o); this.cars.push({ o, k: i / 12 }) }
  }
  /** Black kites, which circle over these hills all day. */
  private kites() {
    const g = new THREE.InstancedBufferGeometry(), w = [0, 0, 0.22, 0, 0, -0.2, 0.72, 0.05, -0.02, 0.72, 0.05, -0.02, 0, 0, -0.2, 0.62, 0.05, -0.2, 0.72, 0.05, -0.02, 0.62, 0.05, -0.2, 1.15, 0, -0.26], all = [...w, ...w.map((v, i) => (i % 3 ? v : -v)), 0, 0, 0.36, 0.07, 0, 0, -0.07, 0, 0, 0.07, 0, 0, 0.11, 0, -0.55, -0.11, 0, -0.55, 0.07, 0, 0, -0.11, 0, -0.55, -0.07, 0, 0]
    g.setAttribute('position', new THREE.Float32BufferAttribute(all, 3)); g.setAttribute('way', new THREE.InstancedBufferAttribute(new Float32Array([-16, 26, -8, 17, 9, 34, -40, 24, 24, 20, -60, 30, -30, 46, -34, 33, -90, 14]), 3)); g.instanceCount = 6
    this.put(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 way; varying vec3 w; ${COMMON} void main() { float i = float( gl_InstanceID ), a = t * ( 0.13 + 0.02 * i ) + i * 2.1, r = 13.0 + 3.0 * i, flap = 0.30 * sin( t * 7.0 + i ) * smoothstep( 0.55, 0.9, sin( t * 0.4 + i * 1.7 ) ) + 0.12; vec3 p = position; p.y += abs( p.x ) * flap; float b = 0.42; p.xy = mat2( cos( b ), sin( b ), -sin( b ), cos( b ) ) * p.xy; p.xz = mat2( cos( a ), -sin( a ), sin( a ), cos( a ) ) * p.xz; w = p * 1.25 + way + vec3( -r * cos( a ), 1.6 * sin( a * 0.7 ), r * sin( a ) ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`,
      fragmentShader: `varying vec3 w; ${COMMON} void main() { gl_FragColor = vec4( air( vec3( 0.030, 0.022, 0.018 ) + sun() * 0.018, w ), 1.0 ); }` })))
  }
  /** Two bronze burners on the terrace, and the smoke going up from them. */
  private incense() {
    const pos: number[] = [], nor: number[] = []
    for (const x of [-5.8, 5.8]) for (const g of [new THREE.LatheGeometry([...new THREE.SplineCurve([[0.05, 0.75], [0.45, 0.765], [0.82, 0.88], [1.05, 1.12], [1.11, 1.36], [1.04, 1.58], [0.98, 1.71]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(22), ...[[1.03, 1.77], [1.14, 1.80], [1.17, 1.85], [1.15, 1.90], [0.97, 1.90], [0.93, 1.85], [0.9, 1.6], [0.05, 1.55]].map(([a, b]) => new THREE.Vector2(a, b))], 64), ...[0.5, 2.6, 4.7].map((a) => new THREE.CylinderGeometry(0.14, 0.2, 1.0, 20).translate(Math.sin(a) * 0.68, 0.5, Math.cos(a) * 0.68)), ...[-1, 1].map((s) => new THREE.TorusGeometry(0.26, 0.055, 12, 36).rotateY(Math.PI / 2).translate(s * 1.12, 2.08, 0))]) {
      const q = (g.index ? g.toNonIndexed() : g).translate(x, TOP, -20); pos.push(...(q.getAttribute('position').array as Float32Array)); nor.push(...(q.getAttribute('normal').array as Float32Array))
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); this.put(new THREE.Mesh(g, LOTUS(this.box, URN)))
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setAttribute('from', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: 36 }, (_, i) => [i % 2 ? 5.8 : -5.8, i / 36, this.r()]).flat()), 3)); q.instanceCount = 36
    const m = this.put(new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: this.box, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 from; varying vec2 q; varying float a; varying vec3 w; uniform float t; void main() { float k = fract( from.y + t * 0.085 ); q = position.xy; a = smoothstep( 0.0, 0.12, k ) * ( 1.0 - k ) * ( 1.0 - k ); vec3 p = vec3( from.x + 0.9 * k * k * 1.6 + 0.25 * sin( k * 9.0 + from.z * 6.0 ) * k, ${TOP + 1.8} + k * 4.6, -20.0 + 0.3 * ( from.z - 0.5 ) ); w = p; vec4 v = viewMatrix * vec4( p, 1.0 ); v.xy += position.xy * ( 0.16 + 0.95 * k ); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 q; varying float a; varying vec3 w; ${COMMON} void main() { float r = length( q ); vec3 v = normalize( w - cameraPosition ); gl_FragColor = vec4( fill( vec3( 0.0, 1.0, 0.0 ) ) * 1.2 + sun() * ( 0.22 + 0.6 * pow( max( dot( v, S ), 0.0 ), 4.0 ) ), smoothstep( 1.0, 0.0, r ) * a * 0.20 ); }` })))
    m.renderOrder = 4
  }

  // -------------------------------------------------------------- the great bell
  /** Where he stands to strike it, facing it. */
  readonly belfryAt = { x: BELL.x + 0.95, z: BELL.z + 2.6, heading: Math.PI }
  private bell = new THREE.Group()
  private log = new THREE.Group()
  private birds = { value: -1 }
  private struck = -1
  private still = false
  /** A little roof on four posts at the foot of the steps, the bell under it, and the log that hangs beside it. */
  private belfry() {
    const B = new Bag(), wood = hue('#a84a2c', 0.9), tile = hue('#33463c', 0.5), { x, z } = BELL
    for (const a of [-1.3, 1.3]) for (const b of [-1.2, 1.3]) { B.box(x + a, 0.1, z + b, 0.36, 0.2, 0.36, hue('#a8a298', 0.55), MARBLE, 0, 0.8); B.rod([x + a, 0, z + b], [x + a, 2.95, z + b], 0.11, wood, 10, PLAIN, 0, 0.1, 0.9) }
    for (const b of [-1.2, 0, 1.3]) B.box(x, 2.86, z + b, 2.95, 0.18, 0.16, wood, PLAIN, 0, 0.8)
    for (const a of [-1.3, 1.3]) B.box(x + a, 2.86, z + 0.05, 0.16, 0.18, 2.66, wood, PLAIN, 0, 0.8)
    const c: Three[] = [[x - 1.85, 2.98, z - 1.75], [x + 1.85, 2.98, z - 1.75], [x + 1.85, 2.98, z + 1.85], [x - 1.85, 2.98, z + 1.85]], r: Three[] = [[x - 0.45, 3.85, z + 0.05], [x + 0.45, 3.85, z + 0.05]]
    B.quad(c[0], c[1], r[1], r[0], [0, 0.8, -0.6], tile, PLAIN, 0, 0.9); B.quad(c[2], c[3], r[0], r[1], [0, 0.8, 0.6], tile, PLAIN, 0, 0.9)
    B.quad(c[1], c[2], r[1], r[1], [0.6, 0.8, 0], tile, PLAIN, 0, 0.9); B.quad(c[3], c[0], r[0], r[0], [-0.6, 0.8, 0], tile, PLAIN, 0, 0.9)
    B.rod(r[0], r[1], 0.07, hue('#b98a3c', 0.7), 8, PLAIN, 0, 0.07, 0.9)
    for (let i = 0; i < 4; i++) B.rod(c[i], c[(i + 1) % 4], 0.055, hue('#b98a3c', 0.6), 6, PLAIN, 0, 0.055, 0.8)
    this.solid(B)
    const bronze = LOTUS(this.box), shape = [[0.66, 0], [0.71, 0.05], [0.64, 0.13], [0.585, 0.42], [0.55, 0.9], [0.53, 1.18], [0.47, 1.4], [0.32, 1.54], [0.12, 1.59], [0.001, 1.6]].map(([a, b]) => new THREE.Vector2(a, b))
    this.bell.add(new THREE.Mesh(new THREE.LatheGeometry(shape, 48).translate(0, -1.9, 0), bronze))
    for (const [rr, y] of [[0.655, 0.17], [0.565, 0.62], [0.545, 1.08]]) this.bell.add(new THREE.Mesh(new THREE.TorusGeometry(rr, 0.022, 8, 48).rotateX(Math.PI / 2).translate(0, y - 1.9, 0), bronze))
    this.bell.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 10, 24).translate(0, -0.17, 0), bronze))
    this.bell.position.set(x, 2.8, z); this.put(this.bell)
    const bag = new Bag(); bag.rod([0, -1.62, 0.66], [0, -1.62, 1.8], 0.12, hue('#8a5a32', 0.7), 12, PLAIN, 0, 0.12, 0.9)
    for (const q of [0.9, 1.58]) bag.rod([0, 0, q], [0, -1.55, q], 0.018, hue('#a8946a', 0.7), 5, PLAIN, 0, 0.018, 0.9)
    this.log.add(bag.mesh(new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: MOVED, fragmentShader: SOLID, side: THREE.DoubleSide })))
    this.log.position.set(x, 2.8, z); this.put(this.log)
    for (const m of [...this.log.children, ...this.bell.children]) m.frustumCulled = false
    this.flock()
  }
  /** Birds out of the trees behind it, when it is struck. */
  private flock() {
    const g = new THREE.InstancedBufferGeometry(), N = 34, way = new Float32Array(N * 4)
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.1, 0, 0, -0.09, 0.34, 0.03, -0.05, 0, 0, 0.1, -0.34, 0.03, -0.05, 0, 0, -0.09], 3))
    for (let i = 0; i < N * 4; i++) way[i] = this.r()
    g.setAttribute('way', new THREE.InstancedBufferAttribute(way, 4)); g.instanceCount = N
    this.put(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...this.box, bt: this.birds }, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 way; uniform float bt; varying vec3 w; void main() { float k = bt - way.w * 0.9; vec3 p = position * 0.9; p.y += abs( position.x ) * 1.1 * sin( bt * ( 13.0 + 5.0 * way.x ) + way.y * 6.3 );
        vec3 v = vec3( ( way.x - 0.35 ) * 3.6, 1.6 + way.y * 2.0, -1.2 - way.z * 3.4 ), from = vec3( ${(BELL.x - 3).toFixed(1)} + ( way.z - 0.5 ) * 4.0, 1.6 + way.w * 1.4, ${(BELL.z - 5).toFixed(1)} + ( way.y - 0.5 ) * 5.0 );
        float a = atan( v.x, v.z ); p.xz = mat2( cos( a ), -sin( a ), sin( a ), cos( a ) ) * p.xz; w = from + v * k * ( 1.0 + 0.12 * k ) + p + vec3( 0.0, 0.25 * sin( k * 2.0 + way.x * 6.0 ), 0.0 );
        gl_Position = k > 0.0 && bt < 9.0 ? projectionMatrix * viewMatrix * vec4( w, 1.0 ) : vec4( 0.0, 0.0, 2.0, 1.0 ); }`,
      fragmentShader: `varying vec3 w; ${COMMON} void main() { gl_FragColor = vec4( air( vec3( 0.028, 0.022, 0.022 ) + sun() * 0.02, w ), 1.0 ); }` })))
  }
  /** Draw the log back and let it go. False while it is still swinging from the last time. */
  ring(calm = false) {
    if (this.struck >= 0 && this.struck < 3) return false
    this.struck = 0; this.still = calm; return true
  }
  private swing(dt: number) {
    if (this.birds.value >= 0 && (this.birds.value += dt) > 9) this.birds.value = -1
    if (this.struck < 0) return
    const was = this.struck, t = this.struck += dt, HIT = 0.95
    if (was < HIT && t >= HIT) { sound.bell(); if (!this.still) this.birds.value = 0 }
    // back slowly, forward fast, and a smaller swing or two after
    const a = t < 0.7 ? -0.3 * THREE.MathUtils.smoothstep(t, 0, 0.7) : t < HIT ? -0.3 + 0.325 * ((t - 0.7) / (HIT - 0.7)) ** 2 : -0.14 * Math.abs(Math.sin((t - HIT) * 2.6)) * Math.exp(-(t - HIT) * 1.3)
    this.log.rotation.x = this.still ? a * 0.35 : a
    this.bell.rotation.x = t < HIT || this.still ? 0 : 0.022 * Math.sin((t - HIT) * 4.2) * Math.exp(-(t - HIT) * 0.7)
    if (t > 7) { this.struck = -1; this.log.rotation.x = this.bell.rotation.x = 0 }
  }

  /** The hour, from 0 to 1. */
  hour(u: number) { this.up = u; this.light() }
  private light() {
    const u = this.up, e = -0.030 + 0.165 * u, s = this.box.S.value.set(Math.sin(AZ) * Math.cos(e), Math.sin(e), -Math.cos(AZ) * Math.cos(e))
    this.box.up.value = u
    this.sun.position.copy(s).multiplyScalar(60); this.sun.position.y += 6
    this.sun.color.setRGB(1, 0.42 + 0.24 * u, 0.2 + 0.2 * u); this.sun.intensity = 0.25 + 3.4 * u
    this.fill.intensity = 0.6 + 1.7 * u
    this.rim.intensity = 2.2 + 1.2 * u; this.back.intensity = 0.55
  }
  // -------------------------------------------------------------- the way up here
  /** the cable car, once somebody has asked for it */
  cabin: Cabin | null = null
  private statue: Promise<THREE.BufferGeometry>[] = []
  private hiring: Promise<Cabin> | null = null
  /** who came by cable car has seen the sun rise already */
  private low = 0.16
  /** Have the cable car ready. `room` is what shiny things up here mirror. */
  hire(crowd: Crowd, room?: Room) {
    return this.hiring ??= (async () => {
      const c = new (await import('./cabin')).Cabin(this.e); await c.load(crowd, room, await Promise.all(this.statue))
      c.shine = (s, u, k) => { this.sun.position.copy(s).multiplyScalar(60); this.sun.target.position.set(0, 1, 0); this.sun.color.setRGB(1, 0.42 + 0.24 * u, 0.2 + 0.2 * u); this.sun.intensity = (0.05 + 3.0 * u) * k; this.fill.intensity = 0.5 + 1.8 * u; this.rim.intensity = this.back.intensity = 0 }
      this.root.add(c.root)
      // its shaders now, or it would stand still for a moment as it sets off
      const r = this.e.renderer, was = r.getRenderTarget(), like = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); r.setRenderTarget(like); const built = compiled(r, c.root, this.e.camera, this.e.scene); r.setRenderTarget(was)
      await Promise.race([built, new Promise((ok) => setTimeout(ok, 6000))]); like.dispose(); return (this.cabin = c)
    })().catch((err) => { this.hiring = null; throw err })
  }
  /** Ride up. Resolves with true at the top, or when the visitor has had enough, and with false if he was taken elsewhere;
   * `leave` puts the place at the top back, and does nothing when nobody is riding. */
  ride(man: Walker, calm = false) {
    const c = this.cabin!; for (const o of this.root.children) if (o !== c.root && o !== this.sun && o !== this.sun.target && o !== this.fill && o !== this.rim && o !== this.back && o !== man.root) { this.away.push([o, o.visible]); o.visible = false }
    this.low = 0.42; this.up = 0.42; return c.start(man, calm)
  }
  leave() { if (!this.cabin?.on) return; this.cabin.leave(); for (const [o, v] of this.away) o.visible = v; this.away.length = 0; this.light() }
  private away: [THREE.Object3D, boolean][] = []

  step(dt: number, him: THREE.Vector3) {
    if (this.cabin?.on) { this.cabin.step(dt); return }
    this.box.t.value += dt
    this.swing(dt)
    const to = this.low + (1 - this.low) * THREE.MathUtils.smoothstep(FOOT + 4 - him.z, 0, FOOT + 4 - HEAD + 4)
    this.up += (to - this.up) * Math.min(1, dt * 0.55)
    this.top = him.z < HEAD - 0.6
    this.light()
    for (const c of this.cars) { c.k = (c.k + Math.max(0, dt) * 0.0085) % 1; const p = this.way.getPoint(c.k), q = this.way.getTangent(c.k); c.o.position.set(p.x + 1.6, p.y, p.z); c.o.rotation.y = Math.atan2(q.x, q.z) }
  }
}
/** Cast bronze, for what is not the statue itself. */
const LOTUS = (u: Record<string, THREE.IUniform>, fragmentShader = BRONZE) => new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: 'varying vec3 w; varying vec3 n; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader })
