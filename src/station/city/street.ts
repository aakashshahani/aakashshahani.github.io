import * as THREE from 'three'
import { DAYLIGHT, FIELD, NOISE, sky } from './light'
import { MASK } from './ground'

/** Lamp posts, standing where the light in the streets comes from (see station/city/maps.py). */

type Row = [number, number, number, number]
const VERT = `attribute vec4 where; attribute float part; varying vec3 w, n; varying float k; void main() { float a = where.w, c = cos( a ), s = sin( a ); mat2 R = mat2( c, s, -s, c ); vec3 p = position; p.xz = R * p.xz; n = normal; n.xz = R * n.xz; w = where.xyz + p; k = part; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = `varying vec3 w, n; varying float k; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), a = vec3( 0.19, 0.20, 0.20 ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 r = reflect( -E, N );
    vec3 c = a * light( w, N ) + heaven( vec3( r.x, abs( r.y ), r.z ) ) * 0.10; if ( k > 0.5 ) c = mix( vec3( 0.55 ) * light( w, N ), vec3( 9.0, 6.4, 3.9 ), smoothstep( 0.12, 0.5, uDusk ) ); gl_FragColor = vec4( air( c, w ), 1.0 ); }`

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
const tallPost = () => build([[tube(0.16, 0.14, 1.1, 0), 0], [tube(0.095, 0.06, 8.6, 0.6), 0], [new THREE.BoxGeometry(0.07, 0.07, 1.9).rotateX(-0.12).translate(0, 9.22, 0.85), 0], [new THREE.BoxGeometry(0.30, 0.10, 0.78).translate(0, 9.36, 1.95), 0], [new THREE.BoxGeometry(0.24, 0.02, 0.66).translate(0, 9.295, 1.95), 1]])
const lowPost = () => build([[tube(0.13, 0.12, 0.5, 0), 0], [tube(0.06, 0.045, 3.5, 0.4), 0], [new THREE.CylinderGeometry(0.30, 0.34, 0.05, 20).translate(0, 4.26, 0), 0], [tube(0.05, 0.05, 0.24, 3.98), 0], [new THREE.CylinderGeometry(0.17, 0.12, 0.26, 16).translate(0, 4.08, 0), 1]])

export function lampPosts(rows: Row[], mask: (x: number, z: number) => number) {
  const root = new THREE.Group()
  for (const kind of [0, 1]) {
    const mine = rows.filter((r) => r[3] === kind && r[0] > MASK.x && r[2] > MASK.z && r[0] < FIELD.x + FIELD.w), g = kind ? lowPost() : tallPost(), a = new Float32Array(mine.length * 4)
    mine.forEach(([x, y, z], i) => {
      // the arm reaches out over the road
      let best = -1e9, turn = 0
      for (let k = 0; k < 16; k++) { const t = (k / 16) * 6.2832, m = mask(x + Math.sin(t) * 2.5, z + Math.cos(t) * 2.5); if (m > best) { best = m; turn = t } }
      a.set([x, y - 0.05, z, -turn], i * 4)
    })
    g.setAttribute('where', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = mine.length
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...sky }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide })); m.frustumCulled = false; root.add(m)
  }
  return root
}
