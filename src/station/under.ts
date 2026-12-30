import * as THREE from 'three'
import { FIELD, lit, sky } from './city/light'
import { here } from './city/where'
import { ease } from './engine'
import type { Person } from './people'
import { now } from './placing'

/** What holds people to the ground they stand on: the dark where a sole touches, at the height of the step that foot is on,
 * and under a street lamp their shadow, worked out from their bones: twelve rods, each thrown onto the ground from the lamp.
 * In the city it lies on the drawn ground itself, over kerbs and slopes. */

/** the ground as it is drawn where the visitor is, set by the city: its picture, and which part of the map that shows */
export const laid = { uGround: here.uGround, uArea: here.uArea, uRoll: here.uRoll }
/** Its height at a spot: the same triangles as the sheet the ground is made of, a metre each way. */
export const LAID = `uniform sampler2D uGround; uniform vec4 uArea; uniform vec2 uRoll;
  float dot_( vec2 p ) { return textureLod( uGround, ( p - uArea.xy ) / uArea.zw + uRoll, 0.0 ).r; }
  float laid( vec2 p ) { vec2 i = floor( p ), f = p - i; float b = dot_( i + vec2( 0.0, 1.0 ) ), d = dot_( i + vec2( 1.0, 0.0 ) );
    if ( f.x + f.y < 1.0 ) { float a = dot_( i ); return a + f.x * ( d - a ) + f.y * ( b - a ); } float c = dot_( i + 1.0 ); return c + ( 1.0 - f.x ) * ( b - c ) + ( 1.0 - f.y ) * ( d - c ); }
  // drawn where it is, but a hair nearer to the eye than what it lies on
  vec4 over( vec3 p ) { vec4 v = viewMatrix * vec4( p, 1.0 ); float l = length( v.xyz ); v.xyz *= 1.0 - ( 0.02 + 0.004 * l ) / l; return projectionMatrix * v; }`

/** The same from the numbers the picture is made of: half centimetres above -5 m, one to a metre. */
export function drawn(low: ArrayLike<number>, x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j
  const at = (a: number, b: number) => { const k = (b - FIELD.z) * FIELD.w + a - FIELD.x; return (low[k] + low[k - 1] + low[k - FIELD.w] + low[k - FIELD.w - 1]) / 800 - 5 }
  const b = at(i, j + 1), d = at(i + 1, j)
  if (f + g < 1) { const a = at(i, j); return a + f * (d - a) + g * (b - a) }
  const c = at(i + 1, j + 1); return c + (1 - f) * (b - c) + (1 - g) * (d - c)
}

/** The lamp that throws a shadow at a spot, and how dark that is, 0 to 1. The city says; elsewhere there is none. */
export const lamp = { over: null as ((p: THREE.Vector3, at: THREE.Vector4) => number) | null }

/** Where feet have come down lately, for wet ground to answer: x, z, seconds since, and how hard. */
export const treads = {
  at: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 9, 0)),
  y: new Float32Array(6),
  next: 0,
  put(x: number, y: number, z: number, hard: number) { this.at[this.next].set(x, z, 0, hard); this.y[this.next] = y; this.next = (this.next + 1) % 6 },
  step(dt: number) { for (const q of this.at) q.z += dt },
}

/** the joints, the two ends of each rod among them, and how thick it is there */
const JOINTS = ['L_Foot', 'L_Calf', 'L_Thigh', 'R_Foot', 'R_Calf', 'R_Thigh', 'Neck', 'Head', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Toe0', 'R_Toe0']
const THICK = [0.05, 0.062, 0.095, 0.05, 0.062, 0.095, 0.11, 0.11, 0.075, 0.05, 0.04, 0.075, 0.05, 0.04, 0.04, 0.04]
const RODS = [[0, 1], [1, 2], [3, 4], [4, 5], [2, 5], [2, 6], [5, 6], [8, 11], [6, 7], [8, 9], [9, 10], [11, 12], [12, 13]]
const FAR = 13, SHEET = new THREE.PlaneGeometry(1, 1, 12, 12).rotateX(-Math.PI / 2)
const P = new THREE.Vector3(), L = new THREE.Vector4()

/** The shadow somebody stands in: faint under the body, dark where a sole touches, gone where a foot is lifted. */
export function footing(who: Person) {
  const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4())
  const u = { ...laid, on: { value: 0 }, o: { value: new THREE.Vector2() }, box: { value: new THREE.Vector4() }, high: { value: new THREE.Vector2() }, soles: { value: v4(2) }, up: { value: new THREE.Vector2() }, j: { value: v4(JOINTS.length) }, thrown: { value: 0 }, clear: who.clear }
  const m = new THREE.Mesh(SHEET, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float on; uniform vec2 o, high; uniform vec4 box, soles[ 2 ]; varying vec2 p; ${LAID}
      void main() { p = box.xy + position.xz * box.zw; vec2 a = soles[ 0 ].xy, d = soles[ 1 ].xy - a; float y = mix( high.x, high.y, smoothstep( 0.35, 0.65, clamp( dot( p - a, d ) / max( dot( d, d ), 0.0004 ), 0.0, 1.0 ) ) );
        if ( on > 0.5 ) { float h = laid( p + o ); if ( abs( h - y ) < 0.45 ) y = h; } gl_Position = over( vec3( p.x + o.x, y + 0.006, p.y + o.y ) ); }`,
    fragmentShader: `uniform vec4 soles[ 2 ], j[ ${JOINTS.length} ]; uniform vec2 up; uniform float thrown, clear; varying vec2 p;
      float sole( vec4 f, float h ) { vec2 d = f.zw - f.xy, q = p - f.xy; q -= d * clamp( dot( q, d ) / max( dot( d, d ), 0.0004 ), -0.35, 1.25 ); return 0.9 * exp( -dot( q, q ) / 0.0105 ) * ( 1.0 - smoothstep( 0.02, 0.16, h ) ); }
      float rod( vec4 a, vec4 b ) { vec2 d = b.xy - a.xy, q = p - a.xy; float k = clamp( dot( q, d ) / max( dot( d, d ), 0.0004 ), 0.0, 1.0 ); vec2 s = mix( a.zw, b.zw, k ); return smoothstep( s.y, -s.y, length( q - d * k ) - s.x ); }
      void main() { vec2 b = p - 0.5 * ( soles[ 0 ].xy + soles[ 1 ].xy ); float k = ( 1.0 - 0.68 * exp( -dot( b, b ) / 0.12 ) * smoothstep( 0.74, 0.5, length( b ) ) ) * ( 1.0 - sole( soles[ 0 ], up.x ) ) * ( 1.0 - sole( soles[ 1 ], up.y ) );
        if ( thrown > 0.01 ) { float s = 0.0; ${RODS.map(([a, b]) => `s = max( s, rod( j[ ${a} ], j[ ${b} ] ) );`).join(' ')} k *= 1.0 - thrown * s; }
        gl_FragColor = vec4( 0.0, 0.0, 0.0, ( 1.0 - k ) * clear ); }`,
  }))
  const bones = JOINTS.map((n) => who.body.getObjectByName(`Bip01_${n}`)), was = [true, true]
  m.onBeforeRender = (_r, _s, cam) => {
    if (now.mirror) return
    const e = who.root.matrixWorld.elements, x = e[12], y = e[13], z = e[14], far = Math.hypot(cam.matrixWorld.elements[12] - x, cam.matrixWorld.elements[14] - z)
    const feet = who.move.feet?.['feet'], wet = lit.on && sky.uRain.value > 0.1
    u.on.value = lit.on && laid.uGround.value ? 1 : 0; u.o.value.set(x, z)
    let x0 = 9, x1 = -9, z0 = 9, z1 = -9
    const hold = (a: number, b: number, r: number) => { x0 = Math.min(x0, a - r); x1 = Math.max(x1, a + r); z0 = Math.min(z0, b - r); z1 = Math.max(z1, b + r) }
    for (const i of [0, 1]) {
      const a = bones[i * 3], b = bones[14 + i], g = feet?.length ? y + feet[i].ground - who.move.pos.y : y; if (!a || !b) continue
      const A = a.matrixWorld.elements, B = b.matrixWorld.elements, h = B[13] - g - 0.03
      u.soles.value[i].set(A[12] - x, A[14] - z, B[12] - x, B[14] - z); u.high.value.setComponent(i, g); u.up.value.setComponent(i, h); hold(A[12] - x, A[14] - z, 0.55)
      if (!(h < 0.035)) { if (h > 0.05) was[i] = false } else if (!was[i]) { was[i] = true; if (wet && far < FAR) treads.put((A[12] + B[12]) / 2, g, (A[14] + B[14]) / 2, Math.min(1, 0.35 + who.move.speed * 0.3)) }
    }
    const reach = ease.level ? 8 : FAR, k = far < reach && lamp.over && lit.on ? lamp.over(P.set(x, y, z), L) * (1 - THREE.MathUtils.smoothstep(far, reach - 4, reach)) : 0
    u.thrown.value = k
    if (k > 0.01) bones.forEach((b, i) => {
      if (!b || i > 13) return
      const e = b.matrixWorld.elements, up = i === 7 ? 0.09 : 0, k = Math.min(2.6, (L.y - y) / Math.max(0.4, L.y - e[13] - up)), a = L.x + (e[12] - L.x) * k - x, c = L.z + (e[14] - L.z) * k - z, r = THICK[i] * k, s = 0.02 + L.w * (k - 1)
      u.j.value[i].set(a, c, r, s); hold(a, c, r + s)
    })
    u.box.value.set((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0)
    m.material.uniformsNeedUpdate = true
  }
  m.renderOrder = 2
  m.frustumCulled = false
  return m
}
