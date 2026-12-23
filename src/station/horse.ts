import * as THREE from 'three'
import { ball, join, limb, skin, type V } from './sculpt'

/** A racehorse and its jockey: modelled standing, facing +z, and set galloping on the graphics card, where each leg
 * bends at the shoulder or hip, the knee or hock, and the fetlock. Metres, hooves on y = 0. */

const COAT = 0, MANE = 1, SHIN = 2, CLOTH = 3, WHITE = 4, SILK = 5, CAP = 6, BOOT = 7, FACE = 8

const trunk = (x: number, y: number, z: number) => {
  const m = Math.abs(x)
  let d = ball(x, y, z, [0, 1.2, -0.06], [0.27, 0.33, 0.74])
  d = join(d, ball(x, y, z, [0, 1.31, -0.62], [0.27, 0.29, 0.38]), 0.16)
  d = join(d, ball(m, y, z, [0.1, 1.27, -0.76], [0.16, 0.28, 0.24]), 0.1)
  d = join(d, ball(x, y, z, [0, 1.2, 0.44], [0.235, 0.33, 0.32]), 0.16)
  d = join(d, limb(x, y, z, [0, 1.46, 0.08], [0, 1.53, 0.36], 0.09, 0.09), 0.16)
  d = join(d, limb(x, y, z, [0, 1.32, 0.52], [0, 1.62, 0.9], 0.215, 0.145), 0.18)
  d = join(d, limb(x, y, z, [0, 1.6, 0.86], [0, 1.84, 1.18], 0.15, 0.1), 0.12)
  d = -join(-d, limb(m, y, z, [0.31, 1.42, 0.2], [0.27, 1.02, 0.2], 0.035, 0.03), 0.09) // behind the shoulder
  d = -join(-d, limb(m, y, z, [0.31, 1.36, -0.38], [0.31, 1.06, -0.34], 0.035, 0.03), 0.1) // the flank
  return -join(-d, limb(m, y, z, [0.21, 1.4, 0.74], [0.145, 1.68, 1.06], 0.03, 0.02), 0.07) // along the neck
}
const skull = (x: number, y: number, z: number) => {
  const m = Math.abs(x)
  let d = limb(x, y, z, [0, 1.84, 1.2], [0, 1.57, 1.62], 0.1, 0.066)
  d = join(d, ball(m, y, z, [0.035, 1.735, 1.24], [0.055, 0.12, 0.12]), 0.06)
  d = join(d, ball(x, y, z, [0, 1.55, 1.655], [0.064, 0.074, 0.074]), 0.05)
  d = join(d, ball(x, y, z, [0, 1.495, 1.615], [0.044, 0.036, 0.055]), 0.03)
  d = -join(-d, ball(m, y, z, [0.05, 1.575, 1.712], [0.02, 0.022, 0.018]), 0.02)
  d = join(d, ball(m, y, z, [0.082, 1.83, 1.31], [0.022, 0.028, 0.034]), 0.03)
  return join(d, limb(m, y, z, [0.055, 1.92, 1.14], [0.075, 2.05, 1.13], 0.036, 0.01), 0.03)
}
const fore = (x: number, y: number, z: number) => {
  const m = Math.abs(x)
  let d = ball(m, y, z, [0.165, 1.14, 0.44], [0.085, 0.28, 0.18])
  d = join(d, limb(m, y, z, [0.165, 1.0, 0.46], [0.155, 0.56, 0.5], 0.095, 0.05), 0.1)
  d = join(d, ball(m, y, z, [0.155, 0.545, 0.505], [0.05, 0.07, 0.055]), 0.03)
  return d
}
const hind = (x: number, y: number, z: number) => {
  const m = Math.abs(x)
  let d = ball(m, y, z, [0.165, 1.1, -0.68], [0.11, 0.34, 0.25])
  d = join(d, limb(m, y, z, [0.165, 0.92, -0.62], [0.15, 0.6, -0.86], 0.115, 0.056), 0.12)
  d = join(d, ball(m, y, z, [0.15, 0.59, -0.88], [0.045, 0.075, 0.065]), 0.03)
  return d
}
const shins = (x: number, y: number, z: number) => {
  const m = Math.abs(x)
  let d = limb(m, y, z, [0.155, 0.54, 0.5], [0.155, 0.17, 0.49], 0.042, 0.034)
  d = join(d, limb(m, y, z, [0.155, 0.17, 0.49], [0.155, 0.04, 0.55], 0.038, 0.055), 0.03)
  let h = limb(m, y, z, [0.15, 0.58, -0.87], [0.15, 0.18, -0.82], 0.046, 0.036)
  h = join(h, limb(m, y, z, [0.15, 0.18, -0.82], [0.15, 0.04, -0.75], 0.04, 0.056), 0.03)
  return Math.max(Math.min(d, h), -y)
}
const hair = (x: number, y: number, z: number) => {
  const wave = 0.02 * Math.sin(z * 19) + 0.012 * Math.sin(z * 43)
  let d = limb(x, y, z, [0, 1.38, -0.93], [0, 1.4 + wave, -1.22], 0.045, 0.07)
  d = join(d, limb(x + wave, y, z, [0, 1.4, -1.2], [0, 1.16, -1.72], 0.075, 0.018), 0.06)
  // the mane lies along the crest and flies back a little
  for (let i = 0; i < 6; i++) { const k = i / 5, Y = 1.66 + 0.3 * k, Z = 0.62 + 0.46 * k; d = Math.min(d, limb(x, y, z, [0, Y, Z + 0.03], [0.012 * (i % 2 ? 1 : -1), Y + 0.05, Z - 0.13], 0.03, 0.011)) }
  return d
}
/** The jockey, up out of the saddle. */
const legs = (x: number, y: number, z: number) => { const m = Math.abs(x); return join(limb(m, y, z, [0.11, 1.86, -0.2], [0.235, 1.6, 0.2], 0.1, 0.068), ball(x, y, z, [0, 1.88, -0.22], [0.17, 0.13, 0.15]), 0.08) }
const boots = (x: number, y: number, z: number) => { const m = Math.abs(x); return join(limb(m, y, z, [0.24, 1.57, 0.2], [0.285, 1.28, -0.04], 0.056, 0.042), limb(m, y, z, [0.285, 1.25, -0.06], [0.28, 1.24, 0.13], 0.038, 0.032), 0.04) }
const shirt = (x: number, y: number, z: number) => {
  const m = Math.abs(x)
  let d = limb(x, y, z, [0, 1.92, -0.14], [0, 2.02, 0.34], 0.145, 0.135)
  d = join(d, limb(m, y, z, [0.03, 2.02, 0.32], [0.17, 2.0, 0.34], 0.1, 0.075), 0.08)
  d = join(d, limb(m, y, z, [0.18, 1.98, 0.34], [0.215, 1.77, 0.42], 0.062, 0.05), 0.05)
  return join(d, limb(m, y, z, [0.215, 1.77, 0.42], [0.075, 1.73, 0.68], 0.048, 0.034), 0.03)
}
const face = (x: number, y: number, z: number) => Math.min(ball(x, y, z, [0, 2.1, 0.55], [0.075, 0.1, 0.095]), ball(Math.abs(x), y, z, [0.06, 1.725, 0.71], [0.036, 0.036, 0.045]))
const cap = (x: number, y: number, z: number) => Math.max(ball(x, y, z, [0, 2.15, 0.5], [0.112, 0.118, 0.14]), 2.1 - y - (z - 0.5) * 0.25)

const PARTS: [number, (x: number, y: number, z: number) => number][] = [[MANE, hair], [WHITE, legs], [BOOT, boots], [SILK, shirt], [CAP, cap], [FACE, face]]
const horse = (x: number, y: number, z: number) => join(join(join(trunk(x, y, z), skull(x, y, z), 0.06), Math.min(fore(x, y, z), hind(x, y, z)), 0.09), shins(x, y, z), 0.035)
const all = (x: number, y: number, z: number) => { let d = horse(x, y, z); if (y > 1.1) for (const [, f] of PARTS) d = Math.min(d, f(x, y, z)); return d }

export async function horseSkin() {
  const g = await skin(all, [-0.42, -0.03, -1.82], [0.42, 2.34, 1.8] as V, 0.024)
  const p = g.getAttribute('position'), part = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    let best = horse(x, y, z), kind = y < 0.62 ? SHIN : z > -0.36 && z < 0.12 && y > 1.12 && y < 1.6 ? CLOTH : COAT
    for (const [k, f] of PARTS) { const d = y > 1.1 ? f(x, y, z) : 9; if (d < best) { best = d; kind = k } }
    part[i] = kind
  }
  g.setAttribute('part', new THREE.BufferAttribute(part, 1))
  return g
}

/** `go`: how hard it gallops, 0 to 1. `beat`: where it is in its stride, 0 to 1. Changes p and n. */
export const GALLOP = `
  void turn( inout vec3 p, inout vec3 n, vec2 at, float a, float w ) { a *= w; float s = sin( a ), c = cos( a ); vec2 q = p.yz - at; p.yz = at + vec2( q.x * c + q.y * s, -q.x * s + q.y * c ); n.yz = vec2( n.y * c + n.z * s, -n.y * s + n.z * c ); }
  void leg( inout vec3 p, inout vec3 n, float u, float go, bool front ) {
    u = fract( u ); float k = clamp( ( u - 0.27 ) / 0.73, 0.0, 1.0 ), e = k * k * ( 3.0 - 2.0 * k ), fold = sin( 3.1416 * pow( k, 0.8 ) ); fold *= fold;
    float reach = u < 0.27 ? mix( 0.62, -0.70, u / 0.27 ) : mix( -0.70, 0.62, e ); float y = p.y, z = p.z;
    if ( front ) {
      float near = smoothstep( 0.36, 0.20, abs( z - 0.47 ) ), top = max( near, smoothstep( 0.86, 0.72, y ) ) * smoothstep( 1.22, 0.84, y );
      turn( p, n, vec2( 0.17, 0.49 ), -1.0 * fold * go, smoothstep( 0.21, 0.13, y ) ); turn( p, n, vec2( 0.55, 0.48 ), -1.75 * fold * go, smoothstep( 0.61, 0.49, y ) ); turn( p, n, vec2( 1.12, 0.45 ), ( reach * 0.95 + 0.35 * fold ) * go, top );
    } else {
      float near = smoothstep( 0.42, 0.24, abs( z + 0.70 ) ), top = max( near, smoothstep( 0.86, 0.72, y ) ) * smoothstep( 1.28, 0.86, y );
      turn( p, n, vec2( 0.18, -0.82 ), -0.9 * fold * go, smoothstep( 0.22, 0.14, y ) ); turn( p, n, vec2( 0.59, -0.86 ), ( 0.62 * fold - 0.34 * step( u, 0.27 ) * sin( 3.1416 * u / 0.27 ) * 0.3 ) * go, smoothstep( 0.66, 0.53, y ) );
      turn( p, n, vec2( 0.95, -0.60 ), -0.75 * fold * go, smoothstep( 0.98, 0.78, y ) * top ); turn( p, n, vec2( 1.18, -0.66 ), ( reach * 0.92 + 0.30 * fold ) * go, top );
    }
  }
  void gallop( inout vec3 p, inout vec3 n, float part, float beat, float go ) {
    float a = 6.2832 * beat; bool rider = part > 3.5; float y0 = p.y, z0 = p.z, side = step( 0.0, p.x );
    if ( !rider && part != 1.0 && y0 < 1.3 ) { if ( z0 > -0.1 ) leg( p, n, beat - mix( 0.42, 0.54, side ), go, true ); else leg( p, n, beat - mix( 0.02, 0.13, side ), go, false ); }
    if ( part == 1.0 && z0 < -0.8 ) p += vec3( 0.07 * sin( a + z0 * 5.0 ), 0.09 * sin( a * 1.0 + z0 * 4.0 ), 0.0 ) * ( -0.8 - z0 ) * go;
    if ( !rider ) turn( p, n, vec2( 1.36, 0.48 ), ( -0.16 - 0.13 * sin( a - 0.6 ) ) * go, smoothstep( 0.42, 0.86, z0 ) * step( 1.15, y0 ) );
    else { float s = smoothstep( 1.55, 1.95, y0 ); p.y -= 0.045 * go * sin( a + 0.5 ) * s; p.z += 0.035 * go * sin( a - 0.6 ) * s; if ( part == 5.0 || part == 8.0 ) p.z += 0.07 * go * sin( a - 0.4 ) * smoothstep( 0.42, 0.68, z0 ) * smoothstep( 1.95, 1.75, y0 ); }
    turn( p, n, vec2( 1.2, -0.1 ), 0.075 * go * sin( a + 0.9 ), 1.0 ); p.y += 0.055 * go * sin( a - 1.9 ) + 0.02 * go;
  }`
