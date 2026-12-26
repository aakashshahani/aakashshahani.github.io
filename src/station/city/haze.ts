import * as THREE from 'three'
import { ease } from '../engine'
import { DAYLIGHT, NOISE, sky } from './light'

/** Light that hangs in the damp air: under the street lamps, in front of headlights, and in the spray that wheels throw up from a
 * wet road. Hardly there on a dry evening, plain to see in the rain. Nothing is measured from the depth of the picture: a lamp's
 * light is a sheet that turns to the eye and fades out before it touches anything. */
const POSTS = 18, CARS = 10, PUFFS = 46
/** where the lamps of each are: how long it is, how far out and how high up they sit, and how far apart its wheels are. Rails throw nothing up */
const SPEC = { bus: [12.1, 0.93, 0.85, 1.08], minibus: [7.1, 0.78, 0.885, 0.88], taxi: [4.75, 0.57, 0.69, 0.725], tram: [9, 0, 1.08, 0] }
export interface Rolling { x: number; y: number; z: number; v: number; ax: number; az: number; kind: keyof typeof SPEC }
export interface Lantern { x: number; y: number; z: number; r: number }
/** What the place is like, as lines of shader: how dark and how wet it is, 0 to 1, and what light falls on a spot in the air. */
export interface World { uniforms: Record<string, THREE.IUniform>; noise: string; glsl: string }
const CITY: World = { uniforms: sky, noise: NOISE, glsl: `${DAYLIGHT.replaceAll('gl_FragCoord.xy', 'vec2( 0.0 )')}
  float dark_() { return smoothstep( 0.12, 0.6, uDusk ); } float wet_() { return uRain; } vec3 falls( vec3 p ) { return min( lamps( p, vec3( 0.0, 1.0, 0.0 ) ), vec3( 1.5 ) ) * 0.30 + heaven( vec3( 0.0, 0.7, 0.0 ) ) * 0.55; }` }

const HEAD = `attribute vec4 seed; uniform vec4 uPost[ ${POSTS} ], uCar[ ${CARS} ], uHead[ ${CARS} ], uKind[ ${CARS} ]; varying vec3 c; varying vec4 q;`

export class Haze {
  root = new THREE.Group()
  private v = (n: number) => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) })
  private u
  private world: World
  private cones: THREE.Mesh
  private beams: THREE.Mesh
  private spray: THREE.Mesh
  private slots = new Array<number>(CARS).fill(-1)
  private from = new THREE.Vector3(1e6, 0, 0)
  constructor(world = CITY) {
    this.world = world; this.u = { ...world.uniforms, uPost: this.v(POSTS), uCar: this.v(CARS), uHead: this.v(CARS), uKind: this.v(CARS) }
    // under a lamp: how much of its light the line of sight goes through, which is one over how closely it passes by the lamp
    this.cones = this.make(POSTS, `vec4 L = uPost[ gl_InstanceID ]; float big = L.w; vec3 to = cameraPosition - L.xyz; float d = length( to ), flat_ = length( to.xz ); vec3 side = normalize( vec3( to.z, 0.0, -to.x ) );
      vec2 half_ = big > 0.5 ? vec2( 6.5, 0.0 ) : vec2( 3.6, 0.0 ); q = vec4( position.x * 2.0 * half_.x, mix( big > 0.5 ? -8.6 : -3.95, 1.1, position.y + 0.5 ), big, half_.x );
      c = vec3( 1.0, 0.70, 0.40 ) * dark_() * mix( 0.08, 0.62, wet_() ) * smoothstep( 62.0, 40.0, d ) * smoothstep( 1.0, 4.0, flat_ ) * smoothstep( 0.18, 0.5, flat_ / d );
      gl_Position = projectionMatrix * viewMatrix * vec4( L.xyz + side * q.x + vec3( 0.0, q.y, 0.0 ), 1.0 );`,
      `float h = length( q.xy ), down = -q.y / ( h + 0.02 ), cone = smoothstep( q.z > 0.5 ? 0.62 : 0.42, 0.98, down ), fall = q.z > 0.5 ? 8.6 : 3.95;
      float k = cone * ( 0.42 / ( h + 0.30 ) ) * exp( -h * 0.10 ) + 0.10 / ( h * h * 5.0 + 0.10 ) * smoothstep( 1.1, 0.3, h );
      k *= smoothstep( fall, fall * 0.62, -q.y ) * smoothstep( q.w, q.w * 0.45, abs( q.x ) ); gl_FragColor = vec4( c * k, 1.0 );`)
    this.beams = this.make(CARS * 2, `int i = gl_InstanceID / 2; float s = gl_InstanceID % 2 == 0 ? 1.0 : -1.0; vec4 C = uCar[ i ], W = uHead[ i ], K = uKind[ i ]; vec3 a = vec3( W.x, 0.0, W.y ), side = vec3( -W.y, 0.0, W.x );
      vec3 o = C.xyz + a * K.x * 0.5 + side * s * K.y + vec3( 0.0, K.z, 0.0 ), way = normalize( a + side * s * 0.03 - vec3( 0.0, 0.045, 0.0 ) ); float u = position.x + 0.5; vec3 p = o + way * u * 11.0, to = normalize( cameraPosition - p ), across = cross( way, to ); float l = length( across );
      p += across / max( l, 0.05 ) * position.y * 2.0 * 1.5; q = vec4( u, position.y * 2.0, 0.0, 0.0 ); c = vec3( 1.0, 0.88, 0.68 ) * dark_() * mix( 0.05, 0.42, wet_() ) * smoothstep( 1.5, 7.0, distance( p, cameraPosition ) ) * smoothstep( 0.10, 0.45, l ) * smoothstep( 70.0, 45.0, distance( p, cameraPosition ) ) * step( 0.5, K.x );
      gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );`,
      `float w = 0.05 + 0.62 * q.x, r = q.y / w; gl_FragColor = vec4( c * exp( -r * r * 2.6 ) * ( 0.10 / ( q.x + 0.09 ) ) * ( 1.0 - q.x ) * ( 1.0 - q.x ) * smoothstep( 1.0, 0.7, abs( q.y ) ), 1.0 );`)
    // spray: each drop of it hangs where the wheel was when it was thrown, or a little further on
    this.spray = this.make(CARS * PUFFS, `int i = gl_InstanceID % ${CARS}; vec4 C = uCar[ i ], W = uHead[ i ], K = uKind[ i ]; vec3 a = vec3( W.x, 0.0, W.y ), side = vec3( -W.y, 0.0, W.x ); float s = seed.x < 0.5 ? 1.0 : -1.0, v = C.w, long_ = 0.45 + 0.5 * seed.w, k = fract( t / long_ + seed.y ), age = k * long_, hard = smoothstep( 2.5, 9.0, v );
      vec3 p = C.xyz + a * ( ( seed.z < 0.6 ? -0.34 : 0.30 ) * K.x - 0.25 - v * age * 0.72 ) + side * s * ( K.w + age * ( 0.35 + 0.9 * fract( seed.w * 7.3 ) ) );
      p.y += 0.10 + age * ( 0.5 + 1.7 * fract( seed.y * 11.0 ) ) * hard - 1.1 * age * age; float big = 0.30 + ( 1.3 + 1.2 * fract( seed.z * 5.0 ) ) * age; big *= K.x > 6.0 ? 1.35 : 1.0;
      vec3 back = ( cameraPosition - p ); float behind = smoothstep( 0.0, 0.6, -dot( normalize( back ), a ) );
      c = ( falls( p ) + behind * dark_() * vec3( 0.10, 0.008, 0.005 ) ) * hard * wet_() * W.z * ( 1.0 - k ) * ( 1.0 - k ) * smoothstep( 0.0, 0.30, k ) * smoothstep( 48.0, 30.0, length( back ) ) * smoothstep( 1.0, 3.0, length( back ) ) * 0.52 * step( 0.5, K.x );
      vec4 m = viewMatrix * vec4( p, 1.0 ); vec2 way = ( viewMatrix * vec4( a, 0.0 ) ).xy * smoothstep( 0.0, 8.0, v ); m.xy += position.xy * big; m.xy += way * position.x * sign( way.x + 1e-4 ) * big * 0.9; q = vec4( position.xy * 2.0, seed.xy * 40.0 ); gl_Position = projectionMatrix * m;`,
      `float r = length( q.xy ); if ( r > 1.0 ) discard; float n = ns( q.xy * vec2( 1.6, 2.6 ) + q.zw ) * 0.6 + ns( q.xy * vec2( 6.0, 11.0 ) + q.wz ) * 0.4, k = ( 1.0 - r ) * ( 1.0 - r ) * ( 0.35 + 1.3 * n ); gl_FragColor = vec4( c * k, 1.0 );`)
    this.root.add(this.cones, this.beams, this.spray)
  }
  private make(n: number, vertex: string, fragment: string) {
    const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4)
    for (let i = 0; i < a.length; i++) a[i] = Math.random()
    g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `${HEAD} ${this.world.noise} ${this.world.glsl} void main() { ${vertex} }`, fragmentShader: `varying vec3 c; varying vec4 q; ${this.world.noise} void main() { ${fragment} }` }))
    m.frustumCulled = false; m.renderOrder = 7
    return m
  }
  step(cam: THREE.Vector3, lamps: Lantern[], cars: Rolling[], dark: boolean, wet: boolean) {
    const { u } = this
    const slow = ease.level // a weak card has the lamps close by, and on a dry evening none
    this.cones.visible = this.beams.visible = dark && (wet || slow < 2); this.spray.visible = wet
    if (dark && this.from.distanceToSquared(cam) > 9) {
      this.from.copy(cam)
      const near = lamps.map((q) => ({ q, d: Math.hypot(q.x - cam.x, q.z - cam.z) })).filter((q) => q.d < (slow ? 34 : 60)).sort((a, b) => a.d - b.d).slice(0, POSTS)
      near.forEach(({ q: { x, y, z, r } }, i) => u.uPost.value[i].set(x, y, z, r > 0.2 ? 1 : 0)); (this.cones.geometry as THREE.InstancedBufferGeometry).instanceCount = near.length
    }
    ;(this.spray.geometry as THREE.InstancedBufferGeometry).instanceCount = (CARS * PUFFS) / (slow ? 2 : 1)
    if (!dark && !wet) return
    // a car keeps its place in the list for as long as it is about, or its spray would jump to another
    const far = (i: number) => Math.hypot(cars[i].x - cam.x, cars[i].z - cam.z)
    this.slots = this.slots.map((i) => (i >= 0 && i < cars.length && far(i) < 66 ? i : -1))
    for (let i = 0; i < cars.length; i++) if (far(i) < 58 && !this.slots.includes(i)) { const k = this.slots.indexOf(-1); if (k < 0) break; this.slots[k] = i }
    for (let i = 0; i < CARS; i++) {
      const c = cars[this.slots[i]]; if (!c) { u.uKind.value[i].x = 0; continue }
      const [long, out, high, track] = SPEC[c.kind]
      u.uCar.value[i].set(c.x, c.y, c.z, c.v); u.uHead.value[i].set(c.ax, c.az, c.kind === 'tram' ? 0 : 1, 0); u.uKind.value[i].set(long, out, high, track)
    }
  }
}
