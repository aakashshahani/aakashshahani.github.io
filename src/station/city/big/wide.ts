import * as THREE from 'three'
import { DAYLIGHT, sky } from '../light'
import { BIG, FINE, HIGH, type Plan } from './plan'

/** The city's light for the whole map: the same sun, sky, lamps and haze as on the harbour front, read from coarser pictures of heights. */

/** Where the map lies in the scene it is shown in, turned round: the ferry and the Peak have frames of their own. */
export const home = { uHome: { value: new THREE.Matrix4() } }
/** The hour and the weather out there: the city's own, unless a place says otherwise. */
export const tone = { t: sky.t, uDusk: { value: 0 }, uRain: { value: 0 }, uFlash: { value: 0 }, uSun: sky.uSun }
export const wide = { uTop: { value: null as THREE.Texture | null }, uLand: { value: null as THREE.Texture | null }, uWays: { value: null as THREE.Texture | null } }

/** Exchanges a part of a shader; one that is not there is a mistake and says so at once. */
export const swap = (s: string, ...pairs: [string, string][]) => pairs.reduce((q, [a, b]) => { if (!q.includes(a)) throw new Error(`not in the light: ${a.slice(0, 60)}`); return q.replace(a, () => b) }, s)
const cut = (s: string, from: string, to: string, by: string) => { const a = s.indexOf(from), b = s.indexOf(to, a); if (a < 0 || b < 0) throw new Error(`not in the light: ${from}`); return s.slice(0, a) + by + s.slice(b) }
const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`)

const steps = swap(DAYLIGHT, ['uniform sampler2D uTall, uLamp;', 'uniform sampler2D uTop, uLand, uWays;'],
  ['vec3 o = p + n * 1.3; float s = 1.0, d = 1.5 +', 'vec3 o = p + n * 5.0; float s = 1.0, d = 3.0 +'], ['i < 24', 'i < ( off_ ? 12 : 20 )'], ['d *= 1.22', 'd *= off_ ? 1.46 : 1.26'], ['float sunny( vec3 p, vec3 n ) {', 'float sunny( vec3 p, vec3 n ) { bool off_ = distance( p, cameraPosition ) > 900.0; // from far off, fewer and longer steps'], ['0.35 * noise_', '0.2 * noise_'],
  // the longer the step, the coarser the heights it reads: otherwise the steps show as a pattern of dots along every shadow
  ['tall( q.xz, 0.0 )', 'tall( q.xz, max( 0.0, log2( d * 0.36 ) ) )'])
const area = steps.replace(/const vec4 AREA = vec4\([^;]*;/, `const vec4 AREA = vec4( ${f(BIG.x)}, ${f(BIG.z)}, ${f(BIG.w)}, ${f(BIG.d)} );`)
const high = area.replace(/float tall\( vec2 p, float lod \)[^\n]*/, `float tall( vec2 p, float lod ) { return textureLod( uTop, ( p - AREA.xy ) / AREA.zw, max( lod - 2.0, 0.0 ) ).r; }
  float land( vec2 p ) { return textureLod( uLand, ( p - AREA.xy ) / AREA.zw, 0.0 ).r; }
  // metres to the kerb and to the water: more than nothing on the road, and on land
  vec2 ways( vec2 p ) { return ( textureLod( uWays, ( p - AREA.xy ) / AREA.zw, 0.0 ).rg * 255.0 - 128.0 ) / vec2( 12.0, 8.0 ); }`)
export const WIDE = cut(high, 'vec3 lamps( vec3 p, vec3 n )', '  // all light but that of the lamps', `float over_ = 9.0; // how high above the ground that was, for whoever asks next
  vec3 lamps( vec3 p, vec3 n ) {
    float on = smoothstep( 0.12, 0.6, uDusk ); if ( on <= 0.0 ) return vec3( 0.0 );
    vec2 q = p.xz + n.xz * 4.0; float k = ways( q ).x, h = over_ = p.y - land( q ), dense = clamp( ( tall( q, 7.0 ) - p.y + h ) / 45.0, 0.12, 1.0 ), much = smoothstep( -11.0, 0.0, k ) * exp( -max( h - 3.0, 0.0 ) * 0.13 ) * smoothstep( -9.0, -1.0, h );
    vec3 tint = mix( mix( vec3( 1.0, 0.56, 0.24 ), vec3( 1.0, 0.76, 0.50 ), smoothstep( -0.3, 0.3, sin( q.x * 0.011 + 2.0 * sin( q.y * 0.007 ) ) ) ), mix( vec3( 1.0, 0.86, 0.68 ), vec3( 1.0, 0.62, 0.52 ), smoothstep( 0.62, 0.88, ns( q * 0.045 + 9.0 ) ) ), smoothstep( 0.35, 0.75, ns( q * 0.03 ) ) * dense );
    // what the streets throw back climbs the walls between which they run, weaker and weaker
    float climb = dense * dense * exp( -max( h, 0.0 ) * 0.026 ) * 0.085;
    return ( tint * much * ( 0.18 + 0.9 * dense ) * ( 0.75 + 0.5 * ns( q * 0.07 ) ) * 1.15 + mix( tint, vec3( 1.0, 0.72, 0.50 ), 0.6 ) * climb ) * on * ( 1.0 - 0.78 * max( -n.y, 0.0 ) );
  }
`)

/** What every shader of the wide city wants to be told. */
export const lights = () => ({ ...tone, ...home, ...wide })

/** The three pictures, for the graphics card. */
export function pictures(p: Plan) {
  const half = THREE.DataUtils.toHalfFloat, n = HIGH.w * HIGH.d, land = new Uint16Array(n), top = new Uint16Array(n), seen = new Map<number, number>(), to = (v: number) => { let h = seen.get(v); if (h === undefined) seen.set(v, h = half(v)); return h }
  for (let i = 0; i < n; i++) { const g = p.high[i] / 50 - 10; land[i] = to(Math.round(g * 25) / 25); const r = p.roof[i] / 4 - 10; top[i] = r > g ? to(r) : land[i] }
  const pic = (d: Uint16Array, mips: boolean) => { const t = new THREE.DataTexture(d, HIGH.w, HIGH.d, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; t.needsUpdate = true; return t }
  const m = FINE.w * FINE.d, both = new Uint8Array(m * 2); for (let i = 0; i < m; i++) { both[i * 2] = p.road[i]; both[i * 2 + 1] = p.shore[i] }
  const ways = new THREE.DataTexture(both, FINE.w, FINE.d, THREE.RGFormat); ways.unpackAlignment = 1; ways.magFilter = ways.minFilter = THREE.LinearFilter; ways.needsUpdate = true
  wide.uLand.value = pic(land, false); wide.uTop.value = pic(top, true); wide.uWays.value = ways
}

/** Corner shader: `body` sets `p`, in the map's metres before the mesh is put in its place, and whatever else it hands on. */
export const corners = (heads: string, body: string) => `${heads} uniform mat4 uHome; varying vec3 w; flat varying vec3 eye_;
  void main() { vec3 p = position; ${body} vec4 at_ = modelMatrix * vec4( p, 1.0 ); w = ( uHome * at_ ).xyz; eye_ = ( uHome * vec4( cameraPosition, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * at_; }`
/** Dot shader that thinks in the map's metres wherever the map is put. */
export const dots = (s: string) => `flat varying vec3 eye_;${/varying vec3 (\w+, )*w\b/.test(s) ? '' : ' varying vec3 w;'} ${s.replaceAll('cameraPosition', 'eye_')}`
