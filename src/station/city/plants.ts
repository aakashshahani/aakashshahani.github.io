import * as THREE from 'three'
import { gale } from './gale'
import { DAYLIGHT, NOISE, still } from './where'

/** Trees and palms, standing where the scan of the city has them, as tall and as wide as they are there. */

/** `n` says which of the three trees it is and how it is turned; its place in the list, if it has none */
export interface Plant { x: number; z: number; y: number; h: number; r: number; palm: boolean; n?: number }

const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }

/** Twigs of small leaves, on glass. */
function leaves() {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d')!, r = seeded(11)
  const leaf = (x: number, y: number, a: number, l: number, light: number) => {
    g.save(); g.translate(x, y); g.rotate(a)
    g.fillStyle = `rgb(${58 + light * 46},${88 + light * 52},${30 + light * 22})`
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.35, -l * 0.34, l * 0.8, -l * 0.24, l, 0); g.bezierCurveTo(l * 0.8, l * 0.24, l * 0.35, l * 0.34, 0, 0); g.fill()
    g.strokeStyle = `rgba(190,205,130,${0.25 + light * 0.2})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.92, 0); g.stroke()
    g.restore()
  }
  for (let t = 0; t < 15; t++) {
    const a = r() * 6.283, len = 120 + r() * 105, bend = (r() - 0.5) * 0.9
    g.strokeStyle = '#4b3b26'; g.lineWidth = 3
    let x = 256 + (r() - 0.5) * 60, y = 256 + (r() - 0.5) * 60; g.beginPath(); g.moveTo(x, y)
    const spots: [number, number, number][] = []
    for (let i = 0; i < 9; i++) { const q = a + bend * (i / 9); x += Math.cos(q) * len / 9; y += Math.sin(q) * len / 9; g.lineTo(x, y); spots.push([x, y, q]) }
    g.stroke()
    for (const [u, v, q] of spots) for (const s of [-1, 1]) leaf(u, v, q + s * (0.6 + r() * 0.5), 30 + r() * 22, r())
    leaf(x, y, a + bend, 40, r())
  }
  return texture(c)
}
/** One palm frond: a rib with long narrow leaflets. */
function frond() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256
  const g = c.getContext('2d')!, r = seeded(5)
  for (let i = 0; i < 74; i++) for (const s of [-1, 1]) {
    const x = 26 + i * 6.3, k = Math.sin(Math.PI * Math.min(1, 0.16 + (i / 74) * 0.86)), l = 118 * k * (0.86 + r() * 0.2), b = r()
    g.strokeStyle = `rgb(${64 + b * 44},${92 + b * 48},${34 + b * 18})`; g.lineWidth = 3.4
    g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 14, 128 + s * l * 0.5, x + 34 + r() * 8, 128 + s * l); g.stroke()
  }
  g.strokeStyle = '#8d9350'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 128); g.lineTo(500, 128); g.stroke()
  return texture(c)
}
function texture(c: HTMLCanvasElement) {
  // colour runs on under the clear parts, so edges do not go dark in the distance
  const g = c.getContext('2d')!, im = g.getImageData(0, 0, c.width, c.height), d = im.data
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 74; d[i + 1] = 104; d[i + 2] = 38; d[i + 3] = 1 }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), c.width, c.height); t.colorSpace = THREE.SRGBColorSpace
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true
  return t
}

class Shape {
  p: number[] = []; n: number[] = []; u: number[] = []; s: number[] = []; i: number[] = []
  put(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, shade: number, bark: number) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.s.push(shade, bark); return this.p.length / 3 - 1 }
  /** a tube through these points, with these thicknesses */
  tube(at: THREE.Vector3[], w: number[], sides = 7) {
    const up = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), first = this.p.length / 3
    at.forEach((q, k) => {
      up.subVectors(at[Math.min(k + 1, at.length - 1)], at[Math.max(k - 1, 0)]).normalize(); a.set(1, 0, 0.01).cross(up).normalize(); b.crossVectors(up, a)
      for (let j = 0; j <= sides; j++) { const t = (j / sides) * 6.2832, n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); this.put(q.clone().addScaledVector(n, w[k]), n, j / sides, q.y, 1, 1) }
    })
    for (let k = 0; k < at.length - 1; k++) for (let j = 0; j < sides; j++) { const o = first + k * (sides + 1) + j, m = o + sides + 1; this.i.push(o, o + 1, m, m, o + 1, m + 1) }
  }
  done() {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('shade', new THREE.Float32BufferAttribute(this.s, 2)); g.setIndex(this.i)
    return g
  }
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** One metre tall with a crown half a metre across the middle; stretched to size for each tree. */
function tree(seed: number, cards: number, size: number) {
  const r = seeded(seed), s = new Shape(), lobes: [THREE.Vector3, number][] = []
  const fork = V((r() - 0.5) * 0.06, 0.30, (r() - 0.5) * 0.06)
  s.tube([V(0, -0.04, 0), V(0.004, 0.02, 0), V(fork.x * 0.5, 0.16, fork.z * 0.5), fork], [0.052, 0.034, 0.026, 0.024])
  const n = 8
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 * 1.618 * 2 + r(), k = i === 0 ? 0 : 0.17 + r() * 0.13, top = V(Math.cos(a) * k, i === 0 ? 0.80 : 0.50 + r() * 0.24, Math.sin(a) * k)
    s.tube([fork, fork.clone().lerp(top, 0.5).add(V(Math.cos(a) * 0.03, -0.03, Math.sin(a) * 0.03)), top], [0.018, 0.011, 0.004], 5)
    lobes.push([top, 0.155 + r() * 0.055])
  }
  const mid = V(0, 0.58, 0)
  for (let i = 0; i < cards; i++) {
    const [c, w] = lobes[i % n], z = r() * 2 - 1, t = r() * 6.283, q = Math.sqrt(1 - z * z), d = V(Math.cos(t) * q, z, Math.sin(t) * q), k = 0.45 + 0.55 * Math.cbrt(r())
    if (d.y < -0.3) d.y *= -0.6
    const at = c.clone().addScaledVector(d, w * k), out = at.clone().sub(mid).normalize().lerp(d, 0.55).normalize()
    // a card leans anyhow, but is lit as part of the crown
    const f = V(r() - 0.5, r() - 0.2, r() - 0.5).normalize().lerp(out, 0.5).normalize(), a = V(0.3, 1, 0.1).cross(f).normalize().applyAxisAngle(f, r() * 6.283), b = f.clone().cross(a), e = size * (0.75 + r() * 0.5)
    const shade = THREE.MathUtils.clamp(0.28 + 0.5 * k + 0.55 * (at.y - 0.45), 0.2, 1)
    const o = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => s.put(at.clone().addScaledVector(a, x * e).addScaledVector(b, y * e), out, x * 0.5 + 0.5, y * 0.5 + 0.5, shade, 0))
    s.i.push(o[0], o[1], o[2], o[0], o[2], o[3])
  }
  return s.done()
}
/** A royal palm, one metre tall to the top of the trunk's green neck; the crown is in metres. */
function palm(seed: number) {
  const r = seeded(seed), s = new Shape()
  s.tube([V(0, -0.03, 0), V(0, 0.01, 0), V(0, 0.25, 0), V(0, 0.55, 0), V(0, 0.84, 0), V(0, 1.0, 0)], [0.27, 0.23, 0.19, 0.20, 0.14, 0.07], 9)
  const n = 17
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r() * 0.3, lift = 1.15 - (i / n) * 1.55 + (r() - 0.5) * 0.2, len = 2.5 + r() * 0.7, seg = 7, side = V(-Math.sin(a), 0, Math.cos(a)); let e = lift, p = V(0, 0, 0)
    const row: number[] = []
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, dir = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), nn = V(-Math.cos(a) * Math.sin(e), Math.cos(e), -Math.sin(a) * Math.sin(e)), w = 0.62
      // the two halves hang like a roof
      for (const q of [-1, 0, 1]) { const at = p.clone().addScaledVector(side, q * w * 0.86).addScaledVector(nn, q ? -w * 0.42 * (0.4 + t) : 0); row.push(s.put(at, nn.clone().addScaledVector(side, q * 0.5).normalize(), t, q * 0.5 + 0.5, 0.45 + 0.55 * Math.min(1, t * 1.6 + 0.2), 2)) }
      p = p.clone().addScaledVector(dir, len / seg); e -= 0.17 + 0.16 * t
    }
    for (let k = 0; k < seg; k++) for (const q of [0, 1]) { const o = row[k * 3 + q], b = row[k * 3 + q + 1], c = row[k * 3 + 3 + q], d = row[k * 3 + 4 + q]; s.i.push(o, b, c, c, b, d) }
  }
  return s.done()
}

const VERT = `attribute vec2 shade; attribute vec4 where; attribute vec4 made; uniform float t, uGale; uniform vec2 uBlow; uniform float uPalm; varying vec3 w, n; varying vec2 u; varying vec2 s; varying float dice;
  void main() {
    float a = made.z, c = cos( a ), z = sin( a ); mat2 R = mat2( c, z, -z, c ); vec3 p = position; dice = made.w;
    if ( uPalm > 0.5 ) { if ( shade.y > 1.5 ) p.y += made.x; else p = vec3( p.x, p.y * made.x, p.z ); }
    else p = vec3( p.x * made.y / 0.42, p.y * made.x, p.z * made.y / 0.42 );
    p.xz = R * p.xz; n = normal; n.xz = R * n.xz; w = where.xyz + p;
    // the wind: the whole crown leans a little, the leaves flutter
    float up = clamp( p.y / made.x, 0.0, 1.3 ), gust = sin( t * 0.7 + where.x * 0.05 ) * 0.6 + sin( t * 1.9 + where.z * 0.11 ) * 0.4; w.xz += vec2( 0.05, 0.03 ) * gust * up * up;
    if ( abs( shade.y - 1.0 ) > 0.5 ) w += vec3( sin( t * 2.6 + p.y * 3.0 + where.x ), sin( t * 3.1 + p.x * 4.0 ) * 0.7, cos( t * 2.3 + p.z * 3.0 ) ) * ( uPalm > 0.5 ? 0.05 * uv.x : 0.022 );
    if ( uGale > 0.0 ) {
      // in a storm the trunk bends over and swings back in the gusts, and a palm's fronds all stream away with the wind
      vec2 to = uBlow; float blow = uGale * ( 0.72 + 0.20 * sin( t * 1.3 - dot( where.xz, to ) * 0.12 ) + 0.12 * sin( t * 3.7 + where.x ) ), over = blow * up * up * made.x * ( uPalm > 0.5 ? 0.20 : 0.15 );
      w.xz += to * over; w.y -= over * over / made.x * 0.55; float leaf = step( 0.5, abs( shade.y - 1.0 ) );
      if ( uPalm > 0.5 ) { float far = leaf * uv.x * uv.x, along = dot( normalize( p.xz + 1e-4 ), to ); w.xz += to * blow * far * ( 1.7 - 1.0 * along ); w.y += blow * far * ( 0.9 * ( 1.0 - along ) + 0.35 * sin( t * 15.0 + where.x * 3.0 + p.x * 4.0 ) ); }
      else w += leaf * blow * 0.09 * vec3( sin( t * 13.0 + p.y * 5.0 + where.x ), sin( t * 17.0 + p.x * 6.0 ), cos( t * 11.0 + p.z * 5.0 ) );
    }
    u = uv; s = shade; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
    if ( abs( shade.y - 1.0 ) < 0.5 && distance( where.xz, cameraPosition.xz ) < 1.9 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); // a trunk right before the lens would hide everything
  }`
const FRAG = `uniform sampler2D map; uniform float uPalm; varying vec3 w, n; varying vec2 u, s; varying float dice; ${NOISE} ${DAYLIGHT}
  float furrow( vec2 q ) { vec2 b = uPalm > 0.5 ? vec2( q.x * 9.0, q.y * 7.0 ) : vec2( q.x * 17.0 + 1.6 * ns( vec2( q.x * 5.0, q.y * 1.1 ) ), q.y * 1.7 ); float r1 = abs( ns( b ) - 0.5 ) * 2.0, r2 = abs( ns( b * vec2( 2.3, 2.9 ) + 7.0 ) - 0.5 ) * 2.0; return smoothstep( 0.02, 0.55, r1 ) * 0.65 + smoothstep( 0.0, 0.5, r2 ) * 0.35; }
  void main() {
    vec3 a, N = normalize( n ); float leaf = abs( s.y - 1.0 ) < 0.5 ? 0.0 : 1.0;
    if ( leaf < 0.5 ) {
      // bark: plates between long furrows that wander, and pale lichen; a palm has rings instead
      float near = smoothstep( 34.0, 8.0, distance( w, cameraPosition ) ); vec2 at = vec2( u.x, w.y );
      float grain = ns( vec2( u.x * 190.0, w.y * 70.0 ) ) * 0.6 + ns( vec2( u.x * 420.0, w.y * 190.0 ) ) * 0.4, high = furrow( at );
      a = mix( vec3( 0.150, 0.128, 0.105 ), vec3( 0.20, 0.18, 0.15 ), uPalm ) * mix( 0.85, mix( 0.34, 1.12, high ) * ( 0.80 + 0.4 * grain ), near );
      a = mix( a, vec3( 0.20, 0.215, 0.17 ) * ( 0.7 + 0.5 * grain ), ( 1.0 - uPalm ) * smoothstep( 0.60, 0.78, ns( vec2( u.x * 6.0 + 3.0, w.y * 1.3 ) ) * 0.7 + 0.3 * grain ) * 0.55 );
      vec3 round_ = normalize( vec3( N.z, 0.0, -N.x ) + 1e-5 ); N = normalize( N - near * 0.9 * ( round_ * ( furrow( at + vec2( 0.006, 0.0 ) ) - high ) + vec3( 0.0, 0.5, 0.0 ) * ( furrow( at + vec2( 0.0, 0.03 ) ) - high ) ) );
      if ( uPalm > 0.5 && u.y > 0.86 ) a = vec3( 0.10, 0.16, 0.06 );
    }
    else {
      vec4 q = texture2D( map, u ); vec2 d = fwidth( u ) * 512.0; float lod = max( 0.0, log2( max( d.x, d.y ) ) ), k = q.a * ( 1.0 + lod * 0.22 ); k = clamp( ( k - 0.42 ) / max( fwidth( k ), 0.08 ) + 0.5, 0.0, 1.0 ); if ( k < 0.06 ) discard;
      float tuft = ns( w.xz * 0.9 + w.y * 0.7 ), one_ = h2( floor( u * 9.0 ) + dice * 7.0 ); a = mix( vec3( dot( q.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), q.rgb, 0.80 ) * mix( vec3( 0.34, 0.46, 0.42 ), vec3( 0.62, 0.60, 0.46 ), clamp( dice * 0.55 + tuft * 0.45, 0.0, 1.0 ) ) * ( 0.82 + 0.36 * one_ ); gl_FragColor.a = k;
    }
    float o = open( w, vec3( 0.0, 1.0, 0.0 ) ), sun = sunny( w + vec3( 0.0, 0.5, 0.0 ), N ); vec3 E = normalize( cameraPosition - w );
    vec3 l = sunlight() * sun * ( max( dot( N, uSun ) * 0.75 + 0.25, 0.0 ) * 0.8 ) * mix( 1.0, s.x, leaf ); l += heaven( normalize( N + vec3( 0.0, 0.6, 0.0 ) ) ) * mix( 0.35, 1.0, s.x ) * o * ( 0.6 + 0.4 * N.y ) * 1.1; vec3 near_ = lamps( w, vec3( 0.0 ) ); l += near_ * ( 0.75 - 0.35 * N.y ) * mix( 1.0, 0.35 + 0.65 * s.x, leaf );
    vec3 c = a * l; c += leaf * a * vec3( 1.0, 1.0, 0.35 ) * sunlight() * sun * pow( max( dot( -E, uSun ), 0.0 ), 3.0 ) * 0.55 * s.x; // sun through the leaves
    { vec3 r = reflect( -E, N ); c += leaf * s.x * ( 0.03 + 0.25 * pow( 1.0 - max( dot( N, E ), 0.0 ), 4.0 ) ) * ( 1.0 + uRain ) * ( heaven( vec3( r.x, abs( r.y ), r.z ) ) * o * smoothstep( 0.0, 0.5, r.y ) * smoothstep( -0.3, 0.2, E.y ) + near_ * 0.25 ); if ( leaf < 0.5 ) c *= 1.0 - 0.35 * uRain; } // leaves are waxy, wet bark is dark
    float k = leaf > 0.5 ? gl_FragColor.a : 1.0; gl_FragColor = vec4( air( c, w ), k );
  }`

const NEAR = 75
/** The avenue by the clock tower stops a little short of the wall with a screen on it: its last eight palms stood right
 * in front of the name, seen from where people first set foot in the city. */
const BEFORE_WALL = (x: number, z: number) => x > -150 && x < -127 && z > 138 && z < 166 && x * 0.75 + z * 0.66 > -10
export class Plants {
  root = new THREE.Group()
  private sets: { mesh: THREE.Mesh; n: number }[] = []
  private all: Plant[]
  private at = new THREE.Vector3(1e6, 0, 0)
  /** `room`: for how many at most, where they change with `plant` */
  constructor(every: Plant[], look: typeof still = still, room = 0) {
    const all = this.all = every.filter((p) => !(p.palm && BEFORE_WALL(p.x, p.z)))
    const twig = leaves(), feather = frond()
    const make = (g: THREE.InstancedBufferGeometry, isPalm: boolean) => {
      const n = Math.max(1, all.length, room)
      for (const k of ['where', 'made']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage))
      g.instanceCount = 0
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...look, uGale: gale.uGale, uBlow: gale.uBlow, map: { value: isPalm ? feather : twig }, uPalm: { value: isPalm ? 1 : 0 } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, alphaToCoverage: true }))
      m.frustumCulled = false; this.root.add(m); this.sets.push({ mesh: m, n: 0 })
    }
    ;[3, 8, 21].forEach((s) => { make(tree(s, 620, 0.075), false); make(tree(s, 170, 0.125), false) })
    make(palm(4), true)
  }
  private far = 1e9
  /** Others from now on, and only those within `far` metres of the eye: no more of one kind than there is `room` for. */
  plant(all: Plant[], far: number) { this.all = all; this.far = far; this.at.set(1e6, 0, 0) }
  step(cam: THREE.Vector3) {
    if (cam.distanceTo(this.at) < 8) return
    this.at.copy(cam)
    const sets = this.sets.map((s) => { const g = s.mesh.geometry as THREE.InstancedBufferGeometry; s.n = 0; return [g.attributes.where as THREE.InstancedBufferAttribute, g.attributes.made as THREE.InstancedBufferAttribute] }), most = sets[0][0].count
    for (let k = 0; k < this.all.length; k++) {
      const p = this.all[k], d = Math.hypot(p.x - cam.x, p.z - cam.z, p.y - cam.y); if (d > this.far) continue
      const i = p.n ?? k, q = p.palm ? 6 : (i % 3) * 2 + (d > NEAR ? 1 : 0), s = this.sets[q]; if (s.n >= most) continue
      sets[q][0].setXYZW(s.n, p.x, p.y, p.z, 0); sets[q][1].setXYZW(s.n++, p.h, p.r, i * 2.4, (i * 0.618) % 1)
    }
    this.sets.forEach((s, q) => { (s.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = s.n; s.mesh.visible = s.n > 0; for (const a of sets[q]) { a.clearUpdateRanges(); if (s.n) { a.addUpdateRange(0, s.n * 4); a.needsUpdate = true } } })
  }
}
