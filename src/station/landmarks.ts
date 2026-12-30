import * as THREE from 'three'
import { sign } from './signs'

/**
 * The towers people know Hong Kong by, each modelled on its own: Two IFC and its little brother,
 * the Bank of China, Central Plaza, The Center, Cheung Kong Center, HSBC, Jardine House, Lippo
 * Centre, Hopewell Centre, the big wheel, the Peak Tower, and a large sign like the one that stood on
 * Elizabeth House until 2021. Real heights in metres; the shapes are drawn from photographs.
 */

type P2 = [number, number]
type V3 = [number, number, number]
export interface Hero { x: number; z: number; w: number; h: number; name: string }

interface Skin { floor?: number; bay?: number; lit?: number; cool?: number; tint?: string; wash?: string; foot?: number; crown?: number; all?: number; kind?: 'windows' | 'fins' | 'holes' | 'dots' | 'bars' | 'glow' }
const KIND = { windows: 0, fins: 1, holes: 2, dots: 3, bars: 4, glow: 5 }

/** One facade: windows, and how light washes over it from the foot, the crown, or all over. */
const skin = (o: Skin, top: number, time: { value: number }) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  defines: { KIND: KIND[o.kind ?? 'windows'] },
  uniforms: { cell: { value: new THREE.Vector2(o.bay ?? 3, o.floor ?? 4) }, lit: { value: new THREE.Vector2(o.lit ?? 0.35, o.cool ?? 0.5) }, tint: { value: new THREE.Color(o.tint ?? '#39404e') }, wash: { value: new THREE.Color(o.wash ?? '#ffffff') }, how: { value: new THREE.Vector3(o.foot ?? 0, o.crown ?? 0, o.all ?? 0) }, top: { value: top }, t: time },
  vertexShader: 'varying vec3 p, w; varying vec3 n; void main() { p = position; n = normal; w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
  fragmentShader: `
    uniform vec2 cell, lit; uniform vec3 tint, wash, how; uniform float top, t; varying vec3 p, w; varying vec3 n;
    float h( vec2 q ) { q = fract( q * vec2( 123.34, 456.21 ) ); q += dot( q, q + 45.32 ); return fract( q.x * q.y ); }
    void main() {
      vec3 N = normalize( n ); vec2 e = normalize( N.xz + 1e-5 ); float along = p.x * e.y - p.z * e.x;
      vec2 g = vec2( along, p.y ) / cell, id = floor( g ), f = fract( g ), px = fwidth( g );
      float fine = clamp( max( px.x, px.y ) * 1.2 - 0.35, 0.0, 1.0 ), side = 0.55 + 0.45 * abs( e.y ), up = clamp( p.y / top, 0.0, 1.0 );
      vec3 c = tint * 0.045 * side + vec3( 0.12, 0.09, 0.055 ) * exp( -p.y / 16.0 );
      float r = h( id + tint.rg * 9.0 ), row = h( vec2( id.y, tint.b * 37.0 ) ), on = step( 1.0 - lit.x * ( row > 0.85 ? 2.2 : row < 0.18 ? 0.3 : 1.0 ), r );
      vec3 lamp = mix( vec3( 1.0, 0.70, 0.38 ), vec3( 0.86, 0.94, 1.0 ), step( h( id * 1.7 ), lit.y ) );
      float power = how.x * exp( -up * 2.6 ) + how.y * pow( max( up, 0.0 ), 3.0 ) + how.z;
      #if KIND == 0
        vec2 k = smoothstep( vec2( 0.10, 0.22 ) - px, vec2( 0.10, 0.22 ) + px, f ) * smoothstep( vec2( 0.10, 0.22 ) - px, vec2( 0.10, 0.22 ) + px, 1.0 - f );
        c += lamp * mix( k.x * k.y, 0.5, fine ) * on * ( 0.10 + 0.8 * pow( h( id + 3.7 ), 2.0 ) ) * side;
        c += wash * power * ( 0.55 + 0.45 * mix( step( 0.35, f.y ), 0.65, fine ) ) * side;
      #elif KIND == 1
        // pale metal ribs from top to bottom, the lit floors between them
        float rib = mix( smoothstep( 0.30, 0.16, abs( f.x - 0.5 ) ), 0.45, clamp( px.x * 1.2 - 0.3, 0.0, 1.0 ) ), band = mix( step( 0.30, f.y ), 0.7, clamp( px.y * 1.2 - 0.3, 0.0, 1.0 ) );
        c += lamp * on * band * ( 1.0 - 0.6 * rib ) * ( 0.10 + 0.75 * h( id + 3.7 ) ) * side;
        c += wash * power * ( 0.25 + 1.0 * rib ) * side * ( 0.8 + 0.2 * row );
      #elif KIND == 2
        float hole = smoothstep( 0.36 + px.x, 0.36 - px.x, length( ( f - 0.5 ) * vec2( 1.0, cell.y / cell.x ) ) );
        c += wash * power * ( 1.0 - 0.85 * hole ) * side + lamp * hole * on * ( 0.15 + 0.7 * h( id + 3.7 ) ) * side;
      #elif KIND == 3
        float dot_ = smoothstep( 0.20 + px.x, 0.20 - px.x, length( ( f - 0.5 ) * vec2( 1.0, cell.y / cell.x ) ) );
        c += lamp * on * 0.16 * side + wash * power * mix( dot_ * 2.4, 0.35, fine ) * side;
      #elif KIND == 4
        // rows of tubes that change colour up the tower
        float tube = mix( smoothstep( 0.24, 0.10, abs( f.y - 0.5 ) ), 0.36, clamp( px.y * 1.2 - 0.3, 0.0, 1.0 ) );
        vec3 hue = mix( vec3( 0.04, 0.22, 1.0 ), vec3( 0.10, 0.75, 1.0 ), 0.5 + 0.5 * sin( up * 7.0 - t * 0.5 ) );
        c += hue * tube * ( 0.35 + 0.9 * up ) * side + lamp * on * 0.22 * side;
      #else
        c = wash * how.z * side;
      #endif
      float far = length( w.xz ); c = mix( c, vec3( 0.0103, 0.0103, 0.0194 ) * ( 0.8 + 0.9 * exp( -w.y / 190.0 ) ), 1.0 - exp( -far / 6500.0 ) );
      gl_FragColor = vec4( c, 1.0 );
    }`,
})

/** A block with a flat bottom; each corner may end at its own height. */
function block(base: P2[], y0: number, y1: number | number[], cap: P2[] = base) {
  const n = base.length, pos: number[] = [], top = (i: number) => (typeof y1 === 'number' ? y1 : y1[i])
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = [base[i][0], y0, base[i][1]], b = [base[j][0], y0, base[j][1]], c = [cap[j][0], top(j), cap[j][1]], d = [cap[i][0], top(i), cap[i][1]]
    pos.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  for (let i = 1; i < n - 1; i++) for (const k of [0, i, i + 1]) pos.push(cap[k][0], top(k), cap[k][1])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}
/** A square with its corners cut off. */
const cut = (w: number, c: number, d = w): P2[] => { const a = w / 2, b = d / 2; return [[-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c]] }
const round = (r: number, n = 40): P2[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.28319) * r, Math.sin((i / n) * 6.28319) * r])

export function landmarks(at: (lat: number, lon: number) => P2, time: { value: number }) {
  const root = new THREE.Group(), heroes: Hero[] = [], glow: { x: number; y: number; z: number; w: number; h: number; c: THREE.Color }[] = []
  const rods: { m: THREE.Matrix4; c: THREE.Color }[] = []
  const Z = new THREE.Vector3(0, 0, 1)
  let O: V3 = [0, 0, 0], turn = 0
  let group = new THREE.Group()
  /** Start a tower: where it stands, which way it is turned, and how big it is. */
  const tower = (name: string, lat: number, lon: number, w: number, h: number, face = 0) => {
    const [x, z] = at(lat, lon)
    O = [x, 0, z]; turn = Math.atan2(-x, -z) + face // turned to the promenade, then as it really is
    group = new THREE.Group(); group.position.set(x, 0, z); group.rotation.y = turn
    root.add(group); heroes.push({ x, z, w, h, name })
  }
  const put = (g: THREE.BufferGeometry, s: Skin, top: number) => { group.add(new THREE.Mesh(g, skin(s, top, time))) }
  const spin = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
  /** A glowing tube between two points of the tower. */
  const rod = (a: V3, b: V3, w: number, color: string, k = 1) => {
    spin.setFromAxisAngle(up, turn)
    const p = new THREE.Vector3(...a).applyQuaternion(spin).add(new THREE.Vector3(...O)), q = new THREE.Vector3(...b).applyQuaternion(spin).add(new THREE.Vector3(...O)), d = q.clone().sub(p), l = d.length()
    rods.push({ m: new THREE.Matrix4().compose(p.add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Z, d.normalize()), new THREE.Vector3(w, w, l)), c: new THREE.Color(color).multiplyScalar(k) })
  }
  const halo = (y: number, w: number, h: number, color: string, k: number) => glow.push({ x: O[0], y, z: O[2], w, h, c: new THREE.Color(color).multiplyScalar(k) })
  const words = (text: string, w: number, h: number, y: number, z: number, ink: string, bg: string, k = 1.7, font = '700 170px "StationSans", Arial, sans-serif') => {
    const t = sign(1024, Math.round((1024 * h) / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(text, W / 2, H / 2 + 8, W - 60) })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) }))
    m.position.set(0, y, z); group.add(m)
  }

  // the two IFC towers: ribs washed in white from the street to the crown, a ring of claws closing at the top
  const ifc = (name: string, lat: number, lon: number, h: number, w: number, face: number) => {
    tower(name, lat, lon, w, h, face)
    const s: Skin = { kind: 'fins', bay: 3.1, floor: 4.3, lit: 0.42, cool: 0.8, tint: '#8d97a8', wash: '#e4edff', foot: 0.34, crown: 0.62, all: 0.13 }
    // it narrows a little at a time, then rounds in
    const steps: [number, number, number][] = [[1, 0, 0.56], [0.955, 0.56, 0.74], [0.90, 0.74, 0.845], [0.82, 0.845, 0.905], [0.71, 0.905, 0.945]]
    for (const [k, a, b] of steps) {
      put(block(cut(w * k, w * 0.13), a * h, b * h), s, h)
      for (let i = -5; i <= 5; i++) rod([(i / 5) * w * k * 0.36, b * h - h * 0.018, (w * k) / 2 + 0.3], [(i / 5) * w * k * 0.35, b * h + h * 0.012, (w * k) / 2 - 1], 0.9, '#f3f7ff', 1.5)
      for (const q of [-1, 1]) rod([(q * w * k) / 2 - q * w * 0.13, a * h, (w * k) / 2 + 0.2], [(q * w * k) / 2 - q * w * 0.13, b * h, (w * k) / 2 + 0.2], 0.9, '#eef4ff', 0.9)
    }
    put(block(cut(w * 0.56, w * 0.1), h * 0.94, h * 0.968, cut(w * 0.44, w * 0.08)), { kind: 'glow', wash: '#f2f6ff', all: 1.1 }, h)
    for (let side = 0; side < 4; side++) for (let i = -5; i <= 5; i++) {
      const u = i / 5, a = side * Math.PI * 0.5, end = h * (1 - 0.022 * u * u), pts: V3[] = []
      for (let q = 0; q <= 5; q++) { const v = q / 5, out = w * (0.40 - 0.17 * v ** 2.2), across = u * w * (0.31 - 0.12 * v ** 2); pts.push([across * Math.cos(a) + out * Math.sin(a), h * 0.905 + (end - h * 0.905) * v, out * Math.cos(a) - across * Math.sin(a)]) }
      for (let q = 0; q < 5; q++) rod(pts[q], pts[q + 1], w * 0.024, '#ffffff', 1.5 + q * 0.28)
    }
    halo(h * 0.95, w * 4.4, w * 3.6, '#e8f0ff', 0.55)
  }
  ifc('Two IFC, 412 m', 22.2851, 114.1592, 412, 60, 0.18)
  ifc('One IFC, 210 m', 22.2846, 114.1576, 210, 46, 0.18)

  // Bank of China: a square cut by its diagonals into four, each quarter ending at its own height under a sloping roof
  {
    tower('Bank of China Tower, 367 m', 22.2793, 114.1614, 52, 367, 0.12)
    const s = 26, m = 52, y0 = 18, c: P2 = [0, 0], A: P2 = [-s, s], B: P2 = [s, s], C: P2 = [s, -s], D: P2 = [-s, -s]
    const glass: Skin = { bay: 2.6, floor: 4, lit: 0.13, cool: 0.9, tint: '#3d5478', wash: '#5f8dff', all: 0.035, crown: 0.05 }
    const quarter = (p: P2, q: P2, h: number) => put(block([p, q, c], 0, [h, h, h + 26]), glass, 320)
    const H = { front: y0 + m * 2, left: y0 + m * 3, right: y0 + m * 4, back: y0 + m * 5 }
    quarter(A, B, H.front); quarter(D, A, H.left); quarter(B, C, H.right); quarter(C, D, H.back)
    const W = '#f4f8ff', T = 1.7, K = 1.55
    const line = (p: P2, y: number, q: P2, z: number, w = T) => { const o = (v: P2): P2 => [v[0] * 1.012, v[1] * 1.012 + 0.5]; const a = o(p), b = o(q); rod([a[0], y, a[1]], [b[0], z, b[1]], w, W, K) }
    // the front: whole X's
    for (let k = 0; k < 2; k++) { const y = y0 + k * m; line(A, y, B, y + m); line(B, y, A, y + m) }
    line(A, y0, B, y0)
    line(A, H.front, c, H.front + 26); line(B, H.front, c, H.front + 26)
    // above it the two inner faces, folded back to the middle
    for (const [p, h] of [[A, H.left], [B, H.right]] as [P2, number][]) {
      for (let y = H.front; y < h; y += m) { line(p, y, c, y + 26); line(c, y + 26, p, y + m) }
      line(p, h, c, h + 26); line(p, 0, p, h)
    }
    line(c, H.front + 26, c, H.back + 26)
    for (const [p, h] of [[D, H.back], [C, H.back]] as [P2, number][]) { for (let y = h - m; y < h; y += m) { if (p === D || y >= H.right) { line(p, y, c, y + 26); line(c, y + 26, p, y + m) } } line(p, h - m, p, h); line(p, h, c, h + 26) }
    line(D, H.back, C, H.back)
    for (const x of [-5, 5]) { rod([x, H.back + 8, -10], [x, 350, -10], 1.6, '#ffffff', 1.3); rod([x, 350, -10], [x, 367, -10], 1.3, '#ff3a30', 1.8) }
    halo(180, 190, 420, '#a9c4ff', 0.2)
  }

  // Central Plaza: three broad sides, gold tubes up the corners, a glass pyramid and a ringed mast
  {
    tower('Central Plaza, 374 m', 22.2799, 114.1736, 56, 374, 0.1)
    const plan: P2[] = [[-20, 24], [20, 24], [29, 9], [9, -27], [-9, -27], [-29, 9]], small = (k: number) => plan.map(([a, b]) => [a * k, b * k] as P2)
    const s: Skin = { bay: 2.6, floor: 3.9, lit: 0.26, cool: 0.35, tint: '#4a4338', wash: '#ffc873', crown: 0.03 }
    put(block(plan, 0, 268), s, 300); put(block(small(0.9), 268, 284), { ...s, all: 0.12 }, 300)
    put(block(small(0.98), 284, 291), { kind: 'glow', wash: '#ffcf7d', all: 0.95 }, 300)
    put(block(small(0.96), 291, 318, small(0.36)), { bay: 3, floor: 4.5, lit: 0.95, cool: 0.1, tint: '#a58447', wash: '#ffd590', all: 0.32, crown: 0.3 }, 320)
    for (const [a, b] of small(0.96)) rod([a, 291, b], [a * 0.375, 318, b * 0.375], 1.5, '#ffe2a4', 1.5)
    put(block(small(0.3), 318, 328, small(0.14)), { kind: 'glow', wash: '#fff0d0', all: 1.0 }, 320)
    for (const [y, z] of [[60, 128], [150, 236]]) for (const q of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = q * (19.4 - i * 2.9), e = i * 7
      rod([x, y + e * 0.4, 24.7], [x, z - e, 24.7], 1.25, '#ffb21c', 1.7)
      const k = 0.16 + i * 0.2; rod([q * (20 + 9 * k), y + e * 0.4, 24.4 - 15 * k], [q * (20 + 9 * k), z - e, 24.4 - 15 * k], 1.25, '#ffa511', 1.5)
    }
    rod([0, 326, 0], [0, 374, 0], 1.7, '#dfe4ff', 1.3)
    for (let i = 0; i < 4; i++) rod([-3 + i * 0.4, 333 + i * 7, 0.4], [3 - i * 0.4, 333 + i * 7, 0.4], 2.6, '#ff5fb0', 1.9)
    halo(300, 210, 200, '#ffb75a', 0.5)
  }

  // The Center: a star-shaped shaft in rows of blue tubes, a stepped crown and a spire
  {
    tower('The Center, 346 m', 22.2846, 114.1547, 46, 346, 0.3)
    const s: Skin = { kind: 'bars', bay: 3, floor: 5.2, lit: 0.22, cool: 0.8, tint: '#1f2d4a' }
    const square = (w: number, a: number): P2[] => [0, 1, 2, 3].map((i) => [Math.cos(a + i * Math.PI * 0.5) * w * 0.7071, Math.sin(a + i * Math.PI * 0.5) * w * 0.7071])
    for (const [w, a, b] of [[42, 0, 262], [35, 262, 278], [25, 278, 292]]) for (const r of [Math.PI / 4, Math.PI / 2]) put(block(square(w, r), a, b), s, 292)
    for (const [w, y] of [[42, 262], [35, 278], [25, 292]]) for (const q of [-1, 1]) rod([-w / 2, y, (w / 2) * 1.02], [w / 2, y, (w / 2) * 1.02], 1.6 + q * 0.01, '#8fe2ff', 1.7)
    put(block(round(7, 12), 292, 306, round(2, 12)), { kind: 'glow', wash: '#58c4ff', all: 1.2 }, 300)
    rod([0, 304, 0], [0, 346, 0], 1.6, '#a8dcff', 1.5)
    halo(250, 170, 300, '#2f78ff', 0.42)
  }

  // Cheung Kong Center: a plain block picked out in points of light
  tower('Cheung Kong Center, 283 m', 22.2795, 114.1602, 47, 283, 0.12)
  put(block(cut(47, 3), 0, 283), { kind: 'dots', bay: 4.7, floor: 8.4, lit: 0.3, cool: 0.6, tint: '#5a6474', wash: '#f0f4ff', all: 0.3, crown: 0.12 }, 283)
  put(block(cut(47.6, 3), 277, 284), { kind: 'glow', wash: '#eef4ff', all: 0.75 }, 283)

  // HSBC: three slabs of different heights hung from steel trusses
  {
    tower('HSBC Building, 179 m', 22.2801, 114.1594, 60, 179, 0.1)
    const s: Skin = { bay: 3.6, floor: 4, lit: 0.5, cool: 0.85, tint: '#7c8694', wash: '#cfe0ff', all: 0.05 }
    for (const [x, w, h] of [[-22, 14, 128], [0, 32, 179], [22, 14, 152]]) put(block(cut(w, 0.6, 50).map(([a, b]) => [a + x, b] as P2), 0, h), s, 179)
    for (const [i, y] of [34, 66, 98, 126, 152].entries()) {
      const c = i % 2 ? '#ffffff' : '#ff3028', half = y > 128 ? 16 : 28
      for (const q of [-1, 1]) { rod([0, y + 7, 25.8], [(q * half) / 2, y, 25.8], 1.5, c, 1.7); rod([(q * half) / 2, y, 25.8], [q * half, y + 7, 25.8], 1.5, c, 1.7) }
      rod([-half, y + 7.5, 25.8], [half, y + 7.5, 25.8], 1.2, '#ffffff', 1.3)
    }
    for (const x of [-15.5, 15.5]) rod([x, 4, 26], [x, x < 0 ? 176 : 176, 26], 1.4, '#ffffff', 0.9)
  }

  // Jardine House: a white tower of round windows
  tower('Jardine House, 179 m', 22.2828, 114.159, 43, 179, 0.05)
  put(block(cut(43, 2), 0, 176), { kind: 'holes', bay: 4.3, floor: 4.3, lit: 0.42, cool: 0.3, tint: '#8c8a86', wash: '#fff3df', all: 0.2, foot: 0.12 }, 179)

  // Exchange Square: a pair with rounded ends, banded
  for (const lon of [114.1582, 114.1573]) {
    tower('Exchange Square, 188 m', 22.2839, lon, 40, 188, 0.2)
    put(block(round(20, 28), 0, 188), { bay: 2.4, floor: 4.2, lit: 0.5, cool: 0.35, tint: '#8a6c64', wash: '#ffd9bd', all: 0.06 }, 188)
  }

  // Lippo Centre: two shafts with blocks that seem to climb them
  for (const [lat, lon, h] of [[22.2794, 114.1637, 186], [22.2797, 114.1646, 172]]) {
    tower('Lippo Centre, 186 m', lat, lon, 40, h, 0.25)
    const s: Skin = { bay: 3, floor: 4, lit: 0.42, cool: 0.9, tint: '#50688c', wash: '#9cc4ff', all: 0.04 }
    put(block(cut(27, 6), 0, h), s, h)
    for (const [i, k] of [0.2, 0.5, 0.8].entries()) for (const q of [0, 1, 2, 3]) { const a = q * Math.PI * 0.5 + i * 0.35, dx = Math.sin(a) * 11, dz = Math.cos(a) * 11; put(block(cut(17, 4).map(([x, z]) => [x + dx, z + dz] as P2), h * k - 14, h * k + 14), { ...s, all: 0.1 }, h) }
  }

  // Hopewell Centre: round, with a lit crown
  tower('Hopewell Centre, 216 m', 22.2747, 114.1716, 46, 216)
  put(block(round(23), 0, 208), { bay: 3, floor: 3.6, lit: 0.4, cool: 0.2, tint: '#6d675c' }, 216)
  put(block(round(20), 208, 216), { kind: 'glow', wash: '#ff5a3c', all: 0.9 }, 216)

  // the lit gate between Wan Chai and Admiralty
  {
    tower('', 22.2812, 114.1698, 78, 118, 0.02)
    put(block(cut(76, 1, 26), 0, 116), { bay: 3.2, floor: 4, lit: 0.34, cool: 0.4, tint: '#454c60' }, 118)
    for (const [a, b] of [[[-38, 6], [-38, 116]], [[38, 6], [38, 116]], [[0, 6], [0, 104]]] as [P2, P2][]) rod([a[0], a[1], 13.8], [b[0], b[1], 13.8], 1.3, '#ff7a9a', 1.3)
    put(block(cut(80, 1, 28), 106, 120), { kind: 'glow', wash: '#6db4ff', all: 1.35 }, 118)
    halo(112, 230, 150, '#2f7dff', 0.75)
  }

  // the old headquarters by the water: a block on a narrow foot
  tower('', 22.2816, 114.1648, 36, 108)
  put(block(cut(17, 2), 0, 26, cut(34, 3)), { kind: 'glow', wash: '#f0f2ff', all: 0.4 }, 108)
  put(block(cut(36, 3), 26, 108), { bay: 4, floor: 3.8, lit: 0.3, cool: 0.7, tint: '#8a8d94', wash: '#f4f6ff', all: 0.13 }, 108)

  // Elizabeth House, with a sign on it as there was until 2021, for a make that does not exist
  tower('Elizabeth House, 108 m', 22.2815, 114.1815, 62, 108, 0.05)
  put(block(cut(58, 1, 26), 0, 92), { bay: 3, floor: 3.4, lit: 0.36, cool: 0.2, tint: '#5a544c' }, 108)
  words('明星電器', 70, 17, 102, 14, '#ffffff', '#0a3bd6', 1.7, '700 200px "StationSong", serif')
  halo(102, 230, 130, '#2358ff', 0.8)

  // the big wheel by the piers
  {
    tower('Hong Kong Observation Wheel, 60 m', 22.2856, 114.1617, 4, 60, 0.5)
    const n = 42, r = 27, y = 33
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319; rod([Math.cos(a) * r, y + Math.sin(a) * r, 0], [Math.cos(b) * r, y + Math.sin(b) * r, 0], 1.5, '#ffffff', 1.7); if (i % 3 === 0) rod([0, y, 0], [Math.cos(a) * r, y + Math.sin(a) * r, 0], 0.55, '#c9a4ff', 1.1) }
    for (const q of [-1, 1]) rod([0, y, 0], [q * 14, 2, 4], 1.2, '#ffffff', 0.7)
    halo(33, 120, 110, '#d9c4ff', 0.4)
  }

  const g = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), rods.length)
  rods.forEach((q, i) => { g.setMatrixAt(i, q.m); g.setColorAt(i, q.c) })
  g.frustumCulled = false
  root.add(g)
  return { root, heroes, glow }
}
