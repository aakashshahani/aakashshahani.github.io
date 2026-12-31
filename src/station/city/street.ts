import * as THREE from 'three'
import { FIELD } from './light'
import { DAYLIGHT, NOISE, at, still, type Part } from './where'
import { MASK } from './ground'

/** Lamp posts, standing where the light in the streets comes from (see station/city/maps.py). */

type Row = [number, number, number, number]
const VERT = `attribute vec4 where; attribute vec3 fall; attribute float part; varying vec3 w, n; varying float k, over; void main() { over = fall.z; float a = where.w, c = cos( a ), s = sin( a ); mat2 R = mat2( c, s, -s, c ); vec3 p = position; p.xz = R * p.xz; n = normal; n.xz = R * n.xz; if ( fall.z > 0.0 ) { float C = cos( fall.z ), S = sin( fall.z ), d = dot( p.xz, fall.xy ), e = dot( n.xz, fall.xy ); p.xz += fall.xy * ( d * C + p.y * S - d ); p.y = p.y * C - d * S; n.xz += fall.xy * ( e * C + n.y * S - e ); n.y = n.y * C - e * S; } w = where.xyz + p; k = part; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
// a lamp on its way down flickers, and on the ground it goes out
const FRAG = `varying vec3 w, n; varying float k, over; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), a = vec3( 0.19, 0.20, 0.20 ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 r = reflect( -E, N );
    vec3 c = a * ( shade( w, N ) + lamps( w, N ) * 0.26 ) + heaven( vec3( r.x, abs( r.y ), r.z ) ) * 0.10; if ( k > 0.5 ) c = mix( vec3( 0.55 ) * light( w, N ), vec3( 9.0, 6.4, 3.9 ), smoothstep( 0.12, 0.5, uDusk ) * ( over <= 0.0 ? 1.0 : over > 1.5 ? 0.0 : step( 0.45, h2( vec2( floor( t * 24.0 ), 3.0 ) ) ) ) ); gl_FragColor = vec4( air( c, w ), 1.0 ); }`

function build(parts: [THREE.BufferGeometry, number][]) {
  const p: number[] = [], n: number[] = [], k: number[] = [], idx: number[] = []
  for (const [g, lit] of parts) {
    const o = p.length / 3, P = g.attributes.position.array, N = g.attributes.normal.array
    for (let i = 0; i < P.length; i++) { p.push(P[i]); n.push(N[i]) }
    for (let i = 0; i < P.length / 3; i++) k.push(lit)
    for (const i of g.index!.array) idx.push(i + o)
  }
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(k, 1)); g.setIndex(idx)
  return g
}
const tube = (r0: number, r1: number, h: number, y: number, sides = 8) => new THREE.CylinderGeometry(r1, r0, h, sides).translate(0, y + h / 2, 0)
/** a road lamp, nine metres up on an arm over the road, and a shorter one for squares and the waterside */
/** the shape is made once, whoever asks */
const shared = (g: THREE.InstancedBufferGeometry) => { const o = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'part']) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); return o }
const paints = new Map<Part, THREE.ShaderMaterial>(), shapes_: THREE.InstancedBufferGeometry[] = []
const tallPost = () => build([[tube(0.16, 0.14, 1.1, 0), 0], [tube(0.095, 0.06, 8.6, 0.6), 0], [new THREE.BoxGeometry(0.07, 0.07, 1.9).rotateX(-0.12).translate(0, 9.22, 0.85), 0], [new THREE.BoxGeometry(0.30, 0.10, 0.78).translate(0, 9.36, 1.95), 0], [new THREE.BoxGeometry(0.24, 0.02, 0.66).translate(0, 9.295, 1.95), 1]])
const lowPost = () => build([[tube(0.13, 0.12, 0.5, 0), 0], [tube(0.06, 0.045, 3.5, 0.4), 0], [new THREE.CylinderGeometry(0.30, 0.34, 0.05, 20).translate(0, 4.26, 0), 0], [tube(0.05, 0.05, 0.24, 3.98), 0], [new THREE.CylinderGeometry(0.17, 0.12, 0.26, 16).translate(0, 4.08, 0), 1]])

export class Posts {
  root = new THREE.Group()
  private all: { x: number; z: number; put: (a: number, b: number, c: number) => void; a: number; v: number; dx: number; dz: number; since: number; tall: number }[] = []
  private down = new Set<Posts['all'][number]>()
  /** told when a post begins to go over, and when its head hits the ground */
  onFall: ((x: number, z: number, down: boolean, headX: number, headZ: number) => void) | null = null
  constructor(rows: Row[], mask: (x: number, z: number) => number, part?: Part) { this.build(rows, mask, part) }
  /** A car's outline, `long` ahead and `wide` to the side, comes this way: whatever stands in it goes over. */
  hit(x: number, z: number, a: number, vx: number, vz: number) {
    let n = 0; const c = Math.cos(a), s = Math.sin(a), v = Math.hypot(vx, vz)
    if (v < 0.05) return 0
    for (const p of this.all) {
      const u = p.x - x, w = p.z - z; if (p.a > 0 || Math.abs(u) > 3 || Math.abs(w) > 3 || Math.abs(c * u - s * w) > 2.45 || Math.abs(s * u + c * w) > 0.98 || u * vx + w * vz < 0) continue
      p.dx = vx / v; p.dz = vz / v; p.a = 0.02; p.v = 0.5 + v * 0.12; p.since = 0; this.down.add(p); n++; this.onFall?.(p.x, p.z, false, p.x, p.z)
    }
    return n
  }
  /** They fall by their own weight, bounce once, and are put back when nobody is near. */
  step(dt: number, near: THREE.Vector3 | null) {
    for (const p of this.down) {
      p.since += dt
      if (p.since > 12 && (!near || Math.hypot(near.x - p.x, near.z - p.z) > 70)) { p.a = 0; p.put(0, 0, 0); this.down.delete(p); continue }
      if (p.since > 6) continue
      p.v += Math.sin(p.a) * 3.4 * dt; p.a += p.v * dt; if (p.a > 1.545) { p.a = 1.545; if (p.v > 1) this.onFall?.(p.x, p.z, true, p.x + p.dx * p.tall, p.z + p.dz * p.tall); p.v *= -0.22 }
      p.put(p.dx, p.dz, p.a)
    }
  }
  private build(rows: Row[], mask: (x: number, z: number) => number, part?: Part) {
  const root = this.root
  for (const kind of [0, 1]) {
    const mine = rows.filter((r) => r[3] === kind && (part || (r[0] > MASK.x && r[2] > MASK.z && r[0] < FIELD.x + FIELD.w))), g = shared(shapes_[kind] ??= kind ? lowPost() : tallPost()), a = new Float32Array(mine.length * 4)
    mine.forEach(([x, y, z], i) => {
      // the arm reaches out over the road
      let best = -1e9, turn = 0
      for (let k = 0; k < 16; k++) { const t = (k / 16) * 6.2832, m = mask(x + Math.sin(t) * 2.5, z + Math.cos(t) * 2.5); if (m > best) { best = m; turn = t } }
      a.set([x, y - 0.05, z, -turn], i * 4)
    })
    g.setAttribute('where', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = mine.length
    const f = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 3), 3); f.setUsage(THREE.DynamicDrawUsage); g.setAttribute('fall', f)
    mine.forEach(([x, , z], i) => this.all.push({ x, z, a: 0, v: 0, dx: 0, dz: 0, since: 0, tall: kind ? 4 : 9, put: (p, q, r) => { f.setXYZ(i, p, q, r); f.needsUpdate = true } }))
    let paint = part && paints.get(part); if (!paint) { paint = new THREE.ShaderMaterial({ uniforms: part ? at(part) : { ...still }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }); if (part) paints.set(part, paint) }
    const m = new THREE.Mesh(g, paint); m.frustumCulled = false; root.add(m)
  }
  }
}
