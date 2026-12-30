import * as THREE from 'three'
import type { Blocks } from './blocks'

/** How the city is drawn, shown on the city itself: every triangle in a colour of its own, or every block by how much
 * of it is drawn. It lies over the real walls and spreads out from him; once it is everywhere they are left out. */
export type View = 'triangles' | 'detail'
const VERT = `varying vec3 w; flat varying float no; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; no = float( gl_VertexID ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = `uniform vec3 uFrom; uniform float uFar, uBy, uFull; varying vec3 w; flat varying float no;
  float dice( float n ) { return fract( sin( n * 12.9898 ) * 43758.5453 ); }
  void main() {
    float d = distance( w.xz, uFrom.xz ); if ( d > uFar ) discard;
    vec3 n = normalize( cross( dFdx( w ), dFdy( w ) ) ); float lit = 0.52 + 0.48 * abs( dot( n, normalize( vec3( 0.45, 0.75, 0.35 ) ) ) ), a = dice( mod( no, 4096.0 ) + 1.0 );
    vec3 many = 0.5 + 0.36 * cos( 6.2832 * ( a + vec3( 0.0, 0.33, 0.67 ) ) ), whole = mix( vec3( 0.16, 0.42, 0.95 ), vec3( 1.0, 0.66, 0.16 ), uFull ) * ( 0.72 + 0.5 * a );
    vec3 c = mix( many, whole, uBy ) * lit; c = mix( c, vec3( 0.09, 0.11, 0.17 ), 0.55 * ( 1.0 - exp( - distance( w, cameraPosition ) / 1500.0 ) ) );
    gl_FragColor = vec4( c + vec3( 1.0, 0.85, 0.55 ) * smoothstep( 5.0, 0.0, uFar - d ) * 1.6, 1.0 );
  }`
const ALL = 2600

export class Inside {
  private from = { value: new THREE.Vector3() }
  private far = { value: 0 }
  private by = { value: 0 }
  private paint: THREE.ShaderMaterial[]
  private twins = new Map<THREE.Mesh, THREE.Mesh>()
  private going = 1
  private over = false
  private blocks: Pick<Blocks, 'each'>[]
  private near: Blocks
  view: View = 'triangles'
  /** how high the house is that was pressed last, in metres above the sea */
  high = 0
  constructor(near: Blocks, others: Pick<Blocks, 'each'>[], x: number, z: number, still: boolean) {
    this.near = near; this.blocks = [near, ...others]; this.from.value.set(x, 0, z); if (still) this.far.value = ALL
    this.paint = [0, 1].map((k) => new THREE.ShaderMaterial({ uniforms: { uFrom: this.from, uFar: this.far, uBy: this.by, uFull: { value: k } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }))
  }
  /** How many blocks there are, how many are drawn in full or simply, and how many are on their way. */
  get census() { return this.near.census }
  /** Fold it up again, towards him. */
  shut(x: number, z: number, still: boolean) { this.going = -1; this.from.value.set(x, 0, z); this.far.value = still ? 0 : Math.min(this.far.value, 420); this.cover(false) }
  private cover(on: boolean) { if (this.over === on) return; this.over = on; for (const m of this.twins.keys()) m.layers.set(on ? 31 : 0) }
  /** False when it has gone. */
  step(dt: number) {
    const f = this.far; f.value = Math.min(ALL, f.value + this.going * dt * (30 + f.value * 1.5)); this.by.value += ((this.view === 'detail' ? 1 : 0) - this.by.value) * Math.min(1, dt * 7)
    if (this.going < 0 && f.value <= 0) { this.end(); return false }
    this.cover(this.going > 0 && f.value >= ALL)
    for (const b of this.blocks) b.each((m, full) => {
      if (this.twins.has(m)) return
      const t = new THREE.Mesh(m.geometry, this.paint[full ? 1 : 0]); t.frustumCulled = m.frustumCulled; t.matrixAutoUpdate = false; t.matrixWorld.copy(m.matrixWorld); t.renderOrder = m.renderOrder - 0.5
      m.add(t); this.twins.set(m, t); if (this.over) m.layers.set(31)
    })
    for (const [m, t] of this.twins) if (!m.parent) { t.removeFromParent(); this.twins.delete(m) }
    return true
  }
  end() { this.cover(false); for (const t of this.twins.values()) t.removeFromParent(); this.twins.clear(); for (const p of this.paint) p.dispose() }
}
