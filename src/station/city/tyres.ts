import * as THREE from 'three'
import { DAYLIGHT, NOISE, sky } from './light'
import type { Drive } from './drive'

/** What the tyres of his taxi leave: black marks where they slid, smoke while they do, and spray on a wet road. */
const MARKS = 360, PUFFS = 90

export class Tyres {
  root = new THREE.Group()
  private at = new Float32Array(MARKS * 4 * 3)
  private dark = new Float32Array(MARKS * 4)
  private next = 0
  private was: ([number, number, number] | null)[] = [null, null]
  private marks: THREE.Mesh
  private puffs: THREE.InstancedMesh
  private life: { p: THREE.Vector3; v: THREE.Vector3; age: number; long: number; big: number; mist: number }[] = []
  private how = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 2), 2)
  private due = 0
  constructor() {
    const g = new THREE.BufferGeometry(), idx: number[] = []
    for (let i = 0; i < MARKS; i++) { const k = i * 4; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
    g.setAttribute('position', new THREE.BufferAttribute(this.at, 3)); g.setAttribute('dark', new THREE.BufferAttribute(this.dark, 1)); g.setIndex(idx)
    this.marks = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, side: THREE.DoubleSide,
      vertexShader: 'attribute float dark; varying float k; varying vec3 w; void main() { k = dark; w = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `varying float k; varying vec3 w; ${NOISE} void main() { gl_FragColor = vec4( vec3( 0.006 ), k * ( 0.55 + 0.45 * ns( w.xz * 38.0 ) ) ); }` }))
    this.marks.frustumCulled = false; this.marks.renderOrder = 1
    const q = new THREE.PlaneGeometry(1, 1); q.setAttribute('how', this.how)
    this.puffs = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...sky },
      vertexShader: 'attribute vec2 how; varying vec2 q; varying vec2 h; varying vec3 w; void main() { q = position.xy * 2.0; h = how; vec4 c = viewMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 ); w = instanceMatrix[ 3 ].xyz; c.xy += position.xy * instanceMatrix[ 0 ].x; gl_Position = projectionMatrix * c; }',
      fragmentShader: `varying vec2 q, h; varying vec3 w; ${NOISE} ${DAYLIGHT} void main() { float r = length( q ), k = h.x * smoothstep( 1.0, 0.15, r + 0.35 * ( ns( q * 2.2 + h.y * 40.0 ) - 0.5 ) ); if ( k < 0.004 ) discard; gl_FragColor = vec4( ( lamps( w, vec3( 0.0, 1.0, 0.0 ) ) + heaven( vec3( 0.0, 1.0, 0.0 ) ) ) * 0.42 + sunlight() * 0.12, k ); }` }), PUFFS)
    this.puffs.frustumCulled = false; this.puffs.count = 0; this.puffs.renderOrder = 6
    this.root.add(this.marks, this.puffs)
  }
  private puff(x: number, y: number, z: number, vx: number, vz: number, mist: number) {
    if (this.life.length >= PUFFS) return
    const r = () => Math.random() - 0.5
    this.life.push({ p: new THREE.Vector3(x + r() * 0.2, y + 0.12, z + r() * 0.2), v: new THREE.Vector3(vx * 0.25 + r() * 0.7, 0.45 + Math.random() * 0.5, vz * 0.25 + r() * 0.7), age: 0, long: mist ? 0.55 + Math.random() * 0.3 : 0.9 + Math.random() * 0.8, big: mist ? 0.5 : 0.35, mist })
  }
  step(dt: number, car: Drive, level: (x: number, z: number) => number) {
    const c = Math.cos(car.a), s = Math.sin(car.a), fast = Math.abs(car.speed), wet = sky.uRain.value, slip = car.driven ? car.slip : 0
    let drew = false
    for (const i of [0, 1]) { // the two wheels at the back
      const side = i ? 0.72 : -0.72, x = car.x - c * 1.32 + s * side, z = car.z + s * 1.32 + c * side, y = level(x, z) + 0.012, was = this.was[i]
      if (slip > 0.12) {
        const l = was ? Math.hypot(x - was[0], z - was[2]) : 0
        if (!was) this.was[i] = [x, y, z]
        else if (l > 2.5) this.was[i] = [x, y, z] // put elsewhere, not driven there
        else if (l > 0.16) {
          const u = ((z - was[2]) / l) * 0.095, v = (-(x - was[0]) / l) * 0.095, k = this.next * 12
          this.at.set([was[0] - u, was[1], was[2] - v, was[0] + u, was[1], was[2] + v, x - u, y, z - v, x + u, y, z + v], k); this.dark.fill(Math.min(0.78, slip) * (1 - 0.7 * wet), this.next * 4, this.next * 4 + 4)
          this.next = (this.next + 1) % MARKS; this.was[i] = [x, y, z]; drew = true
        }
        if (wet < 0.5 && slip > 0.3 && Math.random() < dt * 26) this.puff(x, y, z, car.vx, car.vz, 0)
      } else this.was[i] = null
      if (wet > 0.4 && car.driven && fast > 4) { this.due += dt * fast * 1.5; if (this.due > 1) { this.due -= 1; this.puff(x, y, z, car.vx * 1.6, car.vz * 1.6, 1) } }
    }
    if (drew) { this.marks.geometry.attributes.position.needsUpdate = this.marks.geometry.attributes.dark.needsUpdate = true }
    let n = 0; const M = new THREE.Matrix4()
    this.life = this.life.filter((q) => (q.age += dt) < q.long)
    for (const q of this.life) {
      const k = q.age / q.long; q.p.addScaledVector(q.v, dt); q.v.multiplyScalar(Math.exp(-dt * 1.6)); q.big += dt * (q.mist ? 1.5 : 1.9)
      this.puffs.setMatrixAt(n, M.makeScale(q.big, q.big, q.big).setPosition(q.p)); this.how.setXY(n++, (q.mist ? 0.16 : 0.34) * Math.min(1, k * 6) * (1 - k) ** 1.4, (q.long * 7) % 1)
    }
    this.puffs.count = n; this.puffs.visible = n > 0; if (n) { this.puffs.instanceMatrix.needsUpdate = true; this.how.needsUpdate = true }
  }
}
