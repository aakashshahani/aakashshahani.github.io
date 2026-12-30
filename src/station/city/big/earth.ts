import * as THREE from 'three'
import { BEYOND, orderAt } from '../../placing'
import { NOISE } from '../light'
import { BIG, Plan } from './plan'
import { corners, dots, lights, WIDE } from './wide'

/** The ground of the whole map: hills, streets and quays, from its real heights. One picture of it from above gives the colours; kerbs,
 * lines and paving are drawn by how far a spot is from the edge of the road. */

const SIDE = 250, SKIRT = 9
/** Each patch in one of these: so many steps along a side, up to this far away. */
const FINENESS: [number, number][] = [[62, 420], [30, 1100], [12, 1e9]]

/** What is drawn in full detail by other parts of the city: here this ground is not. x0, z0, x1, z1. */
export const LEFT_OUT = [-560, -99, 592, 260] as const

const TINTS = `uniform sampler2D uAir, uNear; uniform vec4 uPatch; uniform float uHole; uniform vec4 uGap;
  // leaves seen from above: bumps of several metres, lit on one side
  float leafy( vec3 c ) { return smoothstep( 1.0, 1.16, c.g / max( c.r, c.b * 1.1 ) ) * smoothstep( 0.34, 0.16, c.g ); }`
const FRAG = `${NOISE} ${WIDE} ${TINTS}
  void main() {
    if ( uHole > 0.5 && w.x > ${LEFT_OUT[0]}.0 && w.x < ${LEFT_OUT[2]}.0 && w.z > ${LEFT_OUT[1]}.0 && w.z < ${LEFT_OUT[3]}.0 ) discard;
    if ( w.x > uGap.x && w.z > uGap.y && w.x < uGap.z && w.z < uGap.w ) discard;
    vec2 k = ways( w.xz ); if ( k.y < 0.0 ) discard;
    vec3 E = eye_ - w; float dist = length( E ); E /= dist; vec2 at = ( w.xz - AREA.xy ) / AREA.zw; vec3 far = texture2D( uAir, at ).rgb, a = far;
    if ( uPatch.z > 0.0 ) a = texture2D( uNear, ( w.xz - uPatch.xy ) / uPatch.z ).rgb;
    float e = 5.0, h0 = land( w.xz ), wood = leafy( far ) * smoothstep( -1.0, -6.0, k.x ); vec3 n = normalize( vec3( land( w.xz - vec2( e, 0.0 ) ) - land( w.xz + vec2( e, 0.0 ) ), 2.0 * e, land( w.xz - vec2( 0.0, e ) ) - land( w.xz + vec2( 0.0, e ) ) ) );
    float px = length( fwidth( w.xz ) ), fine = smoothstep( 1.2, 0.2, px ), grey = dot( a, vec3( 0.3, 0.59, 0.11 ) );
    if ( wood > 0.0 ) {
      float big = ns( w.xz * 0.17 ), mid = ns( w.xz * 0.43 + 7.0 ), small = ns( w.xz * 1.6 ), see = smoothstep( 14.0, 3.0, px ); vec2 d = vec2( ns( w.xz * 0.17 + vec2( 0.17, 0.0 ) ), ns( w.xz * 0.17 + vec2( 0.0, 0.17 ) ) ) - big, f = vec2( ns( w.xz * 0.43 + vec2( 7.3, 7.0 ) ), ns( w.xz * 0.43 + vec2( 7.0, 7.3 ) ) ) - mid;
      n = normalize( n + wood * see * vec3( -d.x * 1.5 - f.x * 1.3, 0.0, -d.y * 1.5 - f.y * 1.3 ) ); a = mix( a, mix( a, vec3( 0.045, 0.075, 0.026 ), 0.55 ) * ( 0.45 + 0.75 * big + 0.55 * mid * see + 0.35 * small * fine ), wood );
    }
    // the road: asphalt with the photograph's own markings, a kerb, and two yellow lines beside it
    float road = smoothstep( -0.05 - px * 0.5, 0.05 + px * 0.5, k.x );
    // the photograph has bright red and turquoise where work was going on by the water: earth and tarpaulins, not lawns
    float loud = max( smoothstep( 1.25, 1.7, a.r / max( a.g, 0.01 ) ), smoothstep( 1.12, 1.4, min( a.g, a.b * 1.15 ) / max( a.r, 0.01 ) ) ) * ( 1.0 - wood ); a = mix( a, vec3( grey ) * vec3( 1.06, 1.0, 0.91 ), loud * 0.85 );
    if ( px < 1.5 ) {
      float kerb = smoothstep( 0.22 + px, 0.10, abs( k.x + 0.10 ) ), line = smoothstep( 0.07 + px * 0.6, 0.03, min( abs( k.x - 0.45 ), abs( k.x - 0.72 ) ) ) * min( 1.0, 0.1 / px ) * step( 0.32, ns( w.xz * 0.02 ) ); vec3 tar = mix( a, vec3( 0.078, 0.076, 0.075 ), 0.45 ) * ( 0.86 + 0.28 * grit( mod( w.xz, 16.0 ) * 48.0 ) * fine );
      vec2 q = w.xz / vec2( 0.6, 0.3 ); q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 j = min( fract( q ), 1.0 - fract( q ) ), p2 = fwidth( q ); float joint = 1.0 - smoothstep( 0.0, 0.03 + p2.x, j.x ) * smoothstep( 0.0, 0.05 + p2.y, j.y ), slab = smoothstep( -9.0, -6.0, k.x ) * ( 1.0 - wood ) * smoothstep( 0.30, 0.08, px ); vec3 pave = mix( a, vec3( grey ) * vec3( 1.05, 1.0, 0.93 ), 0.4 ) * ( 1.0 - 0.35 * joint ) * ( 0.92 + 0.16 * h2( mod( floor( q ), 512.0 ) ) );
      a = mix( mix( a, pave, slab ), tar, road ); a = mix( a, vec3( 0.27, 0.265, 0.25 ), kerb * 0.8 * fine ); a = mix( a, vec3( 0.42, 0.30, 0.045 ), line * 0.75 );
    }
    vec3 glim = lamps( w, vec3( 0.0, 1.0, 0.0 ) ), c = a * ( shade( w, n ) + glim );
    // by night the streets are what one sees of the ground from the air
    float up = smoothstep( 150.0, 900.0, dist ); c += ( mix( a, vec3( 0.085 ), 0.7 * road ) * 0.6 + 0.04 ) * glim * ( 0.42 * road + 0.25 ) * ( 1.0 - wood ) * ( 0.6 + 1.7 * up );
    c += a * vec3( 0.040, 0.032, 0.025 ) * up * smoothstep( 0.2, 0.7, uDusk ) * ( 1.0 - 0.7 * wood ); // and open ground lies in the light of the whole city
    if ( uRain > 0.01 ) { vec3 r = reflect( -E, vec3( 0.0, 1.0, 0.0 ) ); c = c * ( 1.0 - 0.4 * uRain * ( 1.0 - wood ) ) + heaven( r ) * uRain * ( 0.06 + 0.5 * pow( 1.0 - max( E.y, 0.0 ), 5.0 ) ) * ( 1.0 - wood ); }
    gl_FragColor = vec4( air( c, w ), 1.0 );
  }`

/** A square metre of ground cut in `n` steps, its edge turned down so that no gap shows beside a coarser one. y is 1 on the turned down edge. */
function patch(n: number) {
  const p: number[] = [], id: number[] = [], m = n + 3
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) p.push(Math.min(1, Math.max(0, (i - 1) / n)), i === 0 || j === 0 || i === m - 1 || j === m - 1 ? 1 : 0, Math.min(1, Math.max(0, (j - 1) / n)))
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; id.push(a, a + m, a + 1, a + 1, a + m, a + m + 1) }
  return { p, id }
}

interface Patch { x: number; z: number; lo: number; hi: number; own: boolean; box: THREE.Box3 }
interface Sheet { x: number; z: number; map: THREE.Texture | null; mesh: THREE.Mesh | null; due: boolean; wait: number }
const SHEET = 500

export class Earth {
  root = new THREE.Group()
  private sets: THREE.InstancedMesh[] = []
  private all: Patch[] = []
  private sheets = new Map<string, Sheet>()
  /** the whole map from the air */
  air = { value: null as THREE.Texture | null }
  private pics: (url: string, sharp: number) => Promise<THREE.Texture>
  private from: string
  /** 1 while the harbour front draws its own ground */
  hole = { value: 1 }
  /** another piece that brings its own ground: x0, z0, x1, z1 */
  gap = { value: new THREE.Vector4() }
  private fine: THREE.BufferGeometry
  private going = 0
  /** pictures of the ground from close by are fetched within this far */
  reach = 520
  constructor(plan: Plan, from: string, pics: (url: string, sharp: number) => Promise<THREE.Texture>, sheets: string[]) {
    this.from = from; this.pics = pics
    for (const s of sheets) { const [x, z] = s.split('_').map(Number); this.sheets.set(s, { x, z, map: null, mesh: null, due: false, wait: 0 }) }
    for (let z = Math.floor(BIG.z / SIDE) * SIDE; z < BIG.z + BIG.d; z += SIDE) for (let x = BIG.x; x < BIG.x + BIG.w; x += SIDE) {
      let lo = 1e9, hi = -1e9, dry = false; for (let j = 0; j <= 25; j++) for (let i = 0; i <= 25; i++) { const u = x + i * 10, v = z + j * 10; if (plan.coast(u, v) > -4) { dry = true; const y = plan.level(u, v); if (y > -3) { lo = Math.min(lo, y); hi = Math.max(hi, y) } } }
      if (!dry) continue
      if (lo > hi) { lo = 0; hi = 6 }
      this.all.push({ x, z, lo, hi, own: x > LEFT_OUT[0] && z > LEFT_OUT[1] && x + SIDE < LEFT_OUT[2] && z + SIDE < LEFT_OUT[3], box: new THREE.Box3(new THREE.Vector3(x, lo - 6, z), new THREE.Vector3(x + SIDE, hi + 6, z + SIDE)) })
    }
    const lift = `p.xz = at_.xy + position.xz * at_.z; p.y = textureLod( uLand, ( p.xz - vec2( ${BIG.x}.0, ${BIG.z}.0 ) ) / vec2( ${BIG.w}.0, ${BIG.d}.0 ), 0.0 ).r - position.y * ${SKIRT}.0;`
    FINENESS.forEach(([n]) => {
      const { p, id } = patch(n), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id)
      const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: { ...lights(), uAir: this.air, uHole: this.hole, uGap: this.gap, uNear: { value: null }, uPatch: { value: new THREE.Vector4() } }, vertexShader: corners('uniform sampler2D uLand;', lift.replaceAll('at_.', 'spot_.')).replace('vec3 p = position;', 'vec3 p = position; vec3 spot_ = instanceMatrix[3].xyz;'), fragmentShader: dots(FRAG) }), this.all.length)
      m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData.hill = n === FINENESS[2][0]; this.sets.push(m); this.root.add(m)
    })
    const { p, id } = patch(125); this.fine = new THREE.BufferGeometry(); this.fine.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.fine.setIndex(id)
    this.lift = lift
    this.root.add(this.wall(plan))
  }
  private lift: string
  async open() { this.air.value = await this.pics(`${this.from}/ground.ktx2`, 8) }
  /** The quays: a wall of stone from the ground's edge down into the water. */
  private wall(plan: Plan) {
    const e = plan.edges(), p: number[] = [], id: number[] = []
    for (let i = 0; i < e.length; i += 4) {
      const [a, b, c, d] = [e[i], e[i + 1], e[i + 2], e[i + 3]]; if ([[a, b], [c, d]].every(([x, z]) => x > LEFT_OUT[0] && x < LEFT_OUT[2] && z > LEFT_OUT[1] && z < LEFT_OUT[3])) continue
      const n = p.length / 3; p.push(a, 0, b, c, 0, d, a, 1, b, c, 1, d); id.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id)
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: lights(), side: THREE.DoubleSide, vertexShader: corners('uniform sampler2D uLand;', `float high_ = max( textureLod( uLand, ( p.xz - vec2( ${BIG.x}.0, ${BIG.z}.0 ) ) / vec2( ${BIG.w}.0, ${BIG.d}.0 ), 0.0 ).r, 1.6 ); p.y = position.y > 0.5 ? -2.0 : high_ + 0.03;`),
      fragmentShader: dots(`${NOISE} ${WIDE} void main() { vec3 n = normalize( cross( dFdx( w ), dFdy( w ) ) ); if ( dot( n, eye_ - w ) < 0.0 ) n = -n; float s = dot( w.xz, vec2( -n.z, n.x ) ); vec3 a = vec3( 0.21, 0.20, 0.18 ) * ( 0.7 + 0.5 * ns( vec2( s * 0.4, w.y * 1.3 ) ) ) * mix( vec3( 0.42, 0.46, 0.36 ), vec3( 1.0 ), smoothstep( 1.7, 2.7, w.y + 0.4 * ns( vec2( s, 3.0 ) ) ) ); gl_FragColor = vec4( air( a * light( w, n ), w ), 1.0 ); }`) }))
    m.frustumCulled = false; m.renderOrder = 2; return m
  }
  private frustum = new THREE.Frustum(); private m = new THREE.Matrix4()
  step(cam: THREE.PerspectiveCamera) {
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const { x, y, z } = cam.position, count = FINENESS.map(() => 0)
    let best: Sheet | null = null, gap = 1e9
    for (const s of this.sheets.values()) {
      const x0 = s.x * SHEET, z0 = s.z * SHEET, d = Math.hypot(Math.max(x0 - x, 0, x - x0 - SHEET), Math.max(z0 - z, 0, z - z0 - SHEET), Math.max(0, y - 60))
      if (s.mesh) { s.mesh.visible = this.frustum.intersectsBox(s.mesh.userData.box as THREE.Box3); s.mesh.renderOrder = orderAt(d + 5); if (d > this.reach * 1.4) { s.mesh.removeFromParent(); (s.mesh.material as THREE.Material).dispose(); s.map?.dispose(); s.mesh = s.map = null } }
      else if (d < this.reach && !s.due && performance.now() > s.wait && d < gap) { gap = d; best = s }
    }
    if (best && this.going < 1) { const s = best; this.going++; s.due = true; void this.lay(s).catch(() => { s.wait = performance.now() + 10000 }).finally(() => { this.going--; s.due = false }) }
    for (const p of this.all) {
      if ((p.own && this.hole.value) || !this.frustum.intersectsBox(p.box) || this.sheets.get(`${Math.floor(p.x / SHEET)}_${Math.floor(p.z / SHEET)}`)?.mesh) continue
      const d = p.box.distanceToPoint(cam.position), k = FINENESS.findIndex((f) => d < f[1]); this.sets[k].instanceMatrix.array.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p.x, p.z, SIDE, 1], count[k]++ * 16)
    }
    this.sets.forEach((m, k) => { m.count = count[k]; m.visible = count[k] > 0; m.instanceMatrix.needsUpdate = true; m.renderOrder = k ? BEYOND - 10 + k : 500 })
  }
  private async lay(s: Sheet) {
    const map = await this.pics(`${this.from}/g${s.x}_${s.z}.ktx2`, 8), x = s.x * SHEET, z = s.z * SHEET
    const m = new THREE.Mesh(this.fine, new THREE.ShaderMaterial({ uniforms: { ...lights(), uAir: this.air, uHole: this.hole, uGap: this.gap, uNear: { value: map }, uPatch: { value: new THREE.Vector4(x, z, SHEET, 0) } }, vertexShader: corners('uniform sampler2D uLand; uniform vec4 uPatch;', this.lift.replaceAll('at_.', 'uPatch.')), fragmentShader: dots(FRAG) }))
    m.frustumCulled = false; m.userData.box = new THREE.Box3(new THREE.Vector3(x, -5, z), new THREE.Vector3(x + SHEET, 480, z + SHEET)); s.map = map; s.mesh = m; m.layers.mask = this.sets[0].layers.mask; this.root.add(m)
  }
}
