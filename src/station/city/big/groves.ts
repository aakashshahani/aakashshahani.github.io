import * as THREE from 'three'
import { NOISE } from '../light'
import { BIG, type Plan } from './plan'
import { corners, dots, lights, WIDE } from './wide'

/** Trees that stand by themselves along streets and in parks, where the scan has them: as tall as they are there, drawn near the camera only. */

const CELL = 125, REACH = 520, MOST = 5200

/** A trunk and a crown of a few dented balls, one metre tall and one wide. */
function shape() {
  const p: number[] = [], id: number[] = [], bark: number[] = []
  for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, r = k ? 0.028 : 0.04; p.push(Math.cos(a) * r, k ? 0.5 : -0.05, Math.sin(a) * r); bark.push(1) }
  for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; id.push(i, i + 5, j, j, i + 5, j + 5) }
  for (const [x, y, z, r, h] of [[0, 0.70, 0, 0.36, 0.30], [0.20, 0.56, 0.10, 0.27, 0.21], [-0.17, 0.59, 0.15, 0.25, 0.20], [-0.03, 0.55, -0.22, 0.26, 0.20]]) {
    const g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position, seen = new Map<string, number>()
    for (let i = 0; i < a.count; i++) {
      const key = [a.getX(i), a.getY(i), a.getZ(i)].map((v) => v.toFixed(3)).join(); let n = seen.get(key)
      if (n === undefined) { n = p.length / 3; seen.set(key, n); const s = Math.sin(a.getX(i) * 91 + a.getY(i) * 47 + a.getZ(i) * 13 + x * 50) * 43758.5, k = 0.84 + 0.3 * (s - Math.floor(s)); p.push(x + a.getX(i) * r * k, y + a.getY(i) * h * k, z + a.getZ(i) * r * k); bark.push(0) }
      id.push(n)
    }
  }
  return { p, id, bark }
}
export class Groves {
  mesh: THREE.InstancedMesh
  private all: Float32Array
  private cells = new Map<string, number[]>()
  private plan: Plan
  private at = { x: 1e9, z: 1e9 }
  /** a piece with trees of its own: x0, z0, x1, z1 */
  gap: readonly [number, number, number, number] | null = null
  again() { this.at = { x: 1e9, z: 1e9 } }
  constructor(all: Float32Array, plan: Plan) {
    this.all = all; this.plan = plan
    for (let i = 0; i < all.length; i += 3) { const k = `${Math.floor((all[i] - BIG.x) / CELL)}_${Math.floor((all[i + 1] - BIG.z) / CELL)}`; const l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]) }
    const { p, id, bark } = shape(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('bark', new THREE.Float32BufferAttribute(bark, 1)); g.setIndex(id)
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: lights(), vertexShader: corners('attribute float bark; varying vec3 q; varying float wood; varying float dice;', 'q = position; wood = bark; p = ( instanceMatrix * vec4( position, 1.0 ) ).xyz; dice = fract( sin( instanceMatrix[3].x * 12.9 + instanceMatrix[3].z * 78.2 ) * 43758.5 );'),
      fragmentShader: dots(`varying vec3 q; varying float wood; varying float dice; ${NOISE} ${WIDE}
      void main() { if ( wood > 0.5 ) { gl_FragColor = vec4( air( vec3( 0.075, 0.058, 0.042 ) * light( w, normalize( vec3( q.x, 0.0, q.z ) ) ), w ), 1.0 ); return; }
        float a = ns( w.xz * 1.9 + w.y * 1.3 ), b = ns( w.zy * 3.7 + w.x * 2.1 ), far = smoothstep( 220.0, 60.0, distance( cameraPosition, w ) ), leaf = mix( 0.5, a * 0.6 + b * 0.4, far ); vec3 n = normalize( vec3( q.x, ( q.y - 0.5 ) * 0.9, q.z ) + vec3( a - 0.5, b - 0.3, 0.5 - a ) * 0.5 * far );
        if ( leaf < 0.27 * far * smoothstep( 0.45, 0.9, length( q - vec3( 0.0, 0.6, 0.0 ) ) * 2.0 ) ) discard;
        vec3 c = mix( vec3( 0.040, 0.075, 0.022 ), vec3( 0.095, 0.120, 0.040 ), dice ) * ( 0.35 + 1.25 * leaf ) * smoothstep( 0.25, 0.75, q.y ); gl_FragColor = vec4( air( c * light( w, n ), w ), 1.0 ); }`), side: THREE.DoubleSide }), MOST)
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 400
  }
  /** `bare`: how many metres round the camera are left without, where a place brings trees of its own (the lookout on the hill). */
  step(x: number, y: number, z: number, bare = 0) {
    this.mesh.visible = y < 420 && this.mesh.count > 0; if (y > 420 || Math.hypot(x - this.at.x, z - this.at.z) < 40) return
    this.at = { x, z }; const M = this.mesh.instanceMatrix.array, c = Math.floor((x - BIG.x) / CELL), r = Math.floor((z - BIG.z) / CELL), k = Math.ceil(REACH / CELL), a = this.all; let n = 0
    const near: [number, number[]][] = []; for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const l = this.cells.get(`${c + i}_${r + j}`), d = Math.hypot(i, j); if (l && d <= k) near.push([d, l]) }
    for (const [, l] of near.sort((p, q) => p[0] - q[0])) for (const i of l) {
      if (n >= MOST) break
      if (this.gap && a[i] > this.gap[0] && a[i + 1] > this.gap[1] && a[i] < this.gap[2] && a[i + 1] < this.gap[3]) continue
      if (bare && Math.hypot(a[i] - x, a[i + 1] - z) < bare) continue
      const h = a[i + 2], w = Math.min(h * 1.05, 11), t = (i * 2.4) % 6.283, q = Math.cos(t) * w, s = Math.sin(t) * w; M.set([q, 0, -s, 0, 0, h, 0, 0, s, 0, q, 0, a[i], this.plan.level(a[i], a[i + 1]), a[i + 1], 1], n++ * 16)
    }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true
  }
}
