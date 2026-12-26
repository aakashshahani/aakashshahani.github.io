import * as THREE from 'three'
import { Haze, type Rolling } from './city/haze'
import { dew } from './lens'
import { now } from './placing'
import type { Traffic } from './traffic'

/** What the rain does on the neon street: rings in the puddles and specks beside them, spray behind whatever drives by, the light of the
 * street lamps and headlights hanging in the wet air, and now and then a few drops on the lens. */

/** the lamps on their arms over the road, as night.ts puts them up */
const LAMPS = [-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => ({ x: -112 + i * 28 + (s > 0 ? 13.6 : 0), y: 8.85, z: s * 4.1, r: 0.3 })))
/** where water stands, the same as in the road and the pavement of night.ts */
const POOL = `float stands( vec2 p, float kerb ) { float a = smoothstep( 0.51, 0.68, ns( p * vec2( 0.26, 0.6 ) + 3.0 ) * 0.58 + ns( p * vec2( 0.9, 1.9 ) + 7.0 ) * 0.30 + ns( p * 6.0 ) * 0.12 );
  return abs( p.y ) > kerb ? smoothstep( 0.46, 0.62, ns( p * vec2( 0.5, 0.9 ) + 11.0 ) * 0.6 + ns( p * 2.3 + 5.0 ) * 0.4 ) : max( a, smoothstep( 5.5, 6.15, abs( p.y ) ) * smoothstep( 0.2, 0.5, ns( vec2( p.x * 0.35, 2.0 ) ) ) ); }`

/** `still`: no drops on the lens for whoever wants less movement. */
export function drench(box: Record<string, THREE.IUniform>, light: string, noise: string, kerb: number, up: number, traffic: Traffic, still: () => boolean) {
  const root = new THREE.Group(), n = 900, g = new THREE.InstancedBufferGeometry(), sheet = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4)
  for (let i = 0; i < a.length; i++) a[i] = Math.random()
  g.index = sheet.index; g.setAttribute('position', sheet.attributes.position); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n
  const rings = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: box, vertexShader: `attribute vec4 seed; varying vec3 c; varying vec2 q; varying float ring; ${light} ${noise} ${POOL}
    float h( float x ) { return fract( sin( x * 78.233 ) * 43758.5453 ); }
    void main() {
      float beat = t * ( 2.2 + seed.w ) + seed.y * 9.0, n = floor( beat ), a = fract( beat );
      vec3 p = vec3( h( n + seed.x * 91.0 ) * 24.0, 0.0, h( n * 1.7 + seed.z * 57.0 ) * 16.6 - 8.6 );
      p.x = mod( p.x - cameraPosition.x, 24.0 ) - 12.0 + cameraPosition.x; p.y = ( abs( p.z ) > ${kerb.toFixed(2)} ? ${up.toFixed(3)} : 0.0 ) + 0.012;
      ring = smoothstep( 0.1, 0.5, stands( p.xz, ${kerb.toFixed(2)} ) ); a = min( 1.0, a * mix( 3.6, 1.0, ring ) );
      c = ( lit( p + vec3( 0.0, 0.6, 0.0 ) ) * 0.075 + vec3( 0.012 ) ) * ( 1.0 - a ) * ( 1.0 - a ) * smoothstep( 12.0, 6.0, distance( p, cameraPosition ) ); q = position.xy * 2.0;
      p.xz += position.xy * mix( 0.035 + 0.02 * a, 0.03 + 0.19 * sqrt( a ), ring ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
    }`, fragmentShader: `varying vec3 c; varying vec2 q; varying float ring; void main() { float r = length( q ); gl_FragColor = vec4( c * mix( 0.9 * smoothstep( 1.0, 0.1, r ), smoothstep( 0.55, 0.82, r ) * smoothstep( 1.0, 0.86, r ) + 0.6 * smoothstep( 0.22, 0.0, r ), ring ), 1.0 ); }` }))
  rings.frustumCulled = false; rings.renderOrder = 7
  const haze = new Haze({ uniforms: box, noise, glsl: `${light} float dark_() { return 1.0; } float wet_() { return 0.8; } vec3 falls( vec3 p ) { return lit( p ) * 0.10 + 0.02; }` })
  let then = 0, looked = 0, splashed = 0
  rings.onBeforeRender = (_r, _s, cam) => {
    if (now.mirror) return
    const at = box.t.value as number, dt = Math.min(0.1, Math.max(0, at - then)), m = cam.matrixWorld.elements, p = cam.position; then = at
    const cars: Rolling[] = traffic['cars'].flatMap((c) => c.lane ? [{ x: c.x, y: 0, z: c.lane.z, v: Math.abs(c.v), ax: c.lane.dir, az: 0, kind: c.kind }] : [])
    haze.step(p, LAMPS, cars, true, true)
    if (still()) { dew.much = 0; return }
    const above = -m[9], open = Math.abs(p.z) < 8.2; looked = above > 0.12 ? looked + dt : Math.max(0, looked - dt * 0.5)
    if (open && above > 0.12 && looked < 2.5) dew.on(Math.min(0.6, above * 1.8), dt)
    if ((splashed -= dt) < 0 && open && cars.some((c) => (c.kind === 'bus' || c.kind === 'minibus') && c.v > 4 && Math.hypot(c.x - p.x, c.z - p.z) < 4.5)) { splashed = 9; dew.on(0.7, 1) }
  }
  root.add(rings, haze.root)
  return root
}
