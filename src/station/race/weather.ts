import * as THREE from 'three'
import { SOLID } from '../placing'
import { ADD, night, OVER, paint } from './shade'

/** The rain as it flies at a car, and what the tyres throw up: spray, smoke, and sparks from the walls. */

export function rain(n: number) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4); let s = 1; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647 }
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n
  const m = new THREE.Mesh(g, paint({ vertex: `attribute vec4 seed; uniform vec3 uFall, uMe, uWay; uniform float t, uDry; varying float c; varying vec2 q; varying float amber;
    void main() {
      vec3 size = vec3( 36.0, 18.0, 36.0 ), p = seed.xyz * size + vec3( 1.2, -9.5 - 3.0 * seed.w, 0.5 ) * t; p = mod( p - cameraPosition, size ) - size * 0.5 + cameraPosition;
      float d = distance( p, cameraPosition ), v = length( uFall ); vec3 way = uFall / v, side = normalize( cross( way, cameraPosition - p ) );
      vec3 e = p - uMe; float f = dot( e.xz, uWay.xz ), x = dot( e.xz, vec2( -uWay.z, uWay.x ) ), wide = 0.9 + f * 0.26;
      c = ( 0.055 + 0.42 * smoothstep( 0.0, 3.0, f ) * exp( -x * x / ( wide * wide ) ) * exp( -f / 13.0 ) * smoothstep( 3.0, 0.5, e.y ) ) * smoothstep( 1.2, 3.4, d ) * smoothstep( 18.0, 9.0, d ) * ( 1.0 - uDry ); amber = seed.w; q = position.xy + 0.5;
      p += side * position.x * ( 0.007 + d * 0.0016 ) + way * position.y * ( 0.22 + v * 0.021 );
      gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); if ( c < 0.002 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
    }`, fragment: 'varying float c, amber; varying vec2 q; void main() { gl_FragColor = vec4( mix( vec3( 0.72, 0.84, 1.0 ), vec3( 1.0, 0.78, 0.55 ), step( 0.6, amber ) ) * c * smoothstep( 0.0, 0.5, q.x ) * smoothstep( 1.0, 0.5, q.x ) * smoothstep( 0.0, 0.3, q.y ) * smoothstep( 1.0, 0.7, q.y ) * 2.0, 1.0 ); }', more: ADD }))
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 3e5; m.layers.set(SOLID); return m
}

/** Always the same few hundred puffs: a new one takes the place of the oldest. */
const PUFFS = 420
export class Puffs {
  mesh: THREE.Mesh
  private p = new Float32Array(PUFFS * 3); private v = new Float32Array(PUFFS * 3); private life = new Float32Array(PUFFS); private long = new Float32Array(PUFFS); private kind = new Uint8Array(PUFFS); private wide = new Float32Array(PUFFS); private hue = new Float32Array(PUFFS * 3)
  private spot: THREE.InstancedBufferAttribute; private tint: THREE.InstancedBufferAttribute; private more: THREE.InstancedBufferAttribute; private n = 0; private s = 7
  private rnd() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647 }
  constructor() {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = PUFFS
    const a = (n: number, k: string) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * n), n); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b }
    this.spot = a(4, 'spot'); this.tint = a(4, 'tint'); this.more = a(4, 'more')
    // smoke covers what is behind it, spray and sparks only add light
    this.mesh = new THREE.Mesh(g, paint({ vertex: `attribute vec4 spot, tint, more; uniform float t; varying vec2 q, id; varying vec4 c; varying float hard;
      void main() { q = position.xy; id = vec2( spot.x * 0.37, spot.z * 0.21 ) * 0.0 + float( gl_InstanceID ); c = tint; hard = more.w; float d = distance( spot.xyz, cameraPosition ); c *= hard > 0.5 && hard < 1.5 ? 1.0 : hard > 1.5 ? smoothstep( 1.0, 2.0, d ) : smoothstep( 2.2, 6.4, d ); vec4 v = viewMatrix * vec4( spot.x, spot.y + ( more.w > 0.5 ? 0.0 : spot.w * 0.62 ), spot.z, 1.0 ); 
        if ( hard > 1.5 ) { float a = id.x * 2.1 + t * ( 9.0 + mod( id.x, 5.0 ) * 3.0 ); v.xy += mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * ( position.xy * vec2( 1.0, 0.25 + 0.5 * abs( sin( a * 0.7 ) ) ) ) * spot.w; } else if ( hard > 0.5 ) { vec3 l = ( viewMatrix * vec4( more.xyz, 0.0 ) ).xyz; vec2 a = l.xy, b = normalize( vec2( -a.y, a.x ) + 1e-5 ); v.xy += a * position.y * 0.014 + b * position.x * spot.w; } else v.xy += position.xy * spot.w;
        gl_Position = projectionMatrix * v; if ( spot.w <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }`,
    fragment: 'varying vec2 q, id; varying vec4 c; varying float hard; void main() { float r = length( q ), a = hard > 1.5 ? step( abs( q.x ) + abs( q.y ) * 0.6, 1.0 ) : hard > 0.5 ? smoothstep( 1.0, 0.0, abs( q.x ) ) * smoothstep( 1.0, 0.6, abs( q.y ) ) : smoothstep( 1.0, 0.1, r ) * ( 0.45 + 0.75 * ns( q * 1.6 + id * 7.3 + t * 0.35 ) ); gl_FragColor = c * a; }', more: OVER }))
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 2.6e5; this.mesh.layers.set(SOLID)
  }
  /** 0 spray, 1 smoke, 2 a spark, 3 a splinter, 4 water thrown up */
  add(kind: 0 | 1 | 2 | 3 | 4, x: number, y: number, z: number, vx: number, vy: number, vz: number, wide: number, long: number, r: number, g: number, b: number) {
    const i = this.n = (this.n + 1) % PUFFS, k = i * 3, j = kind === 2 || kind === 3 ? 5 : 1.1; this.p.set([x, y, z], k); this.v.set([vx + (this.rnd() - 0.5) * j, vy + this.rnd() * j * 0.6, vz + (this.rnd() - 0.5) * j], k); this.life[i] = this.long[i] = long * (0.7 + 0.6 * this.rnd()); this.kind[i] = kind; this.wide[i] = wide * (0.7 + 0.6 * this.rnd()); this.hue.set([r, g, b], k)
  }
  clear() { this.life.fill(0) }
  step(dt: number) {
    const { p, v, life, long, kind, wide, hue, spot, tint, more } = this
    for (let i = 0; i < PUFFS; i++) {
      if (life[i] <= 0) { spot.setW(i, 0); continue }
      life[i] -= dt; const k = i * 3, u = Math.max(0, life[i] / long[i]), w = kind[i], hard = w === 2 || w === 3, drag = Math.exp(-dt * (hard ? 0.8 : w === 4 ? 1.2 : w ? 1.9 : 2.6)); v[k] *= drag; v[k + 2] *= drag; v[k + 1] = v[k + 1] * drag - dt * (hard ? 9.8 : w === 4 ? 6.5 : w ? -0.35 : 1.6)
      p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt
      const size = w === 2 ? 0.014 : w === 3 ? wide[i] : w === 4 ? wide[i] * (1 + (1 - u) * 2.2) : w ? wide[i] * (1 + (1 - u) * 3.4) : wide[i] * (1 + (1 - u) * 1.7), a = w === 2 ? u : w === 3 ? Math.min(1, u * 4) : w === 4 ? 0.13 * u * Math.min(1, (1 - u) * 14) : w ? 0.42 * u * Math.min(1, (1 - u) * 9) : 0.075 * u * Math.min(1, (1 - u) * 12)
      spot.setXYZW(i, p[k], p[k + 1], p[k + 2], size); tint.setXYZW(i, hue[k] * a, hue[k + 1] * a, hue[k + 2] * a, w === 1 ? a * 0.8 : w === 3 ? a : w === 2 ? 0 : a * 0.35); more.setXYZW(i, v[k], v[k + 1], v[k + 2], w === 2 ? 1 : w === 3 ? 2 : 0)
    }
    spot.needsUpdate = tint.needsUpdate = more.needsUpdate = true
  }
}
/** Rubber that sliding tyres leave: always the last few hundred pieces of it. */
const MARKS = 480
export class Marks {
  mesh: THREE.Mesh
  private pos = new THREE.BufferAttribute(new Float32Array(MARKS * 12), 3); private k = new THREE.BufferAttribute(new Float32Array(MARKS * 4), 1); private n = 0; private last = new Map<number, number[]>()
  constructor() {
    const g = new THREE.BufferGeometry(), ix: number[] = []; for (let i = 0; i < MARKS; i++) { const a = i * 4; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) } this.pos.setUsage(THREE.DynamicDrawUsage); this.k.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('k', this.k); g.setIndex(ix)
    this.mesh = new THREE.Mesh(g, paint({ vertex: 'attribute float k; varying float a; void main() { a = k; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }', fragment: 'varying float a; void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, a ); }', more: { ...OVER, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -16 } })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 1.85e5; this.mesh.layers.set(SOLID)
  }
  /** wheel `id` is here, sliding so hard; `x, z` is across it */
  lay(id: number, px: number, py: number, pz: number, x: number, z: number, much: number) {
    const was = this.last.get(id); if (much < 0.15) { if (was) this.last.delete(id); return }
    const now = [px - x * 0.12, py, pz - z * 0.12, px + x * 0.12, py, pz + z * 0.12, much]; if (!was) { this.last.set(id, now); return } const far = Math.hypot(now[0] - was[0], now[2] - was[2]); if (far < 0.7) return
    if (far < 6) { const i = this.n = (this.n + 1) % MARKS; this.pos.array.set([...was.slice(0, 6), ...now.slice(0, 6)], i * 12); this.k.array.set([was[6] * 0.6, was[6] * 0.6, much * 0.6, much * 0.6], i * 4); this.pos.needsUpdate = this.k.needsUpdate = true } this.last.set(id, now)
  }
  clear() { this.k.array.fill(0); this.pos.array.fill(0); this.pos.needsUpdate = this.k.needsUpdate = true; this.last.clear() }
}
/** how the drops come at a camera that moves so fast */
export const fall = (vx: number, vy: number, vz: number) => { night.uFall.value.set(1.2 - vx, -11 - vy, 0.5 - vz) }
