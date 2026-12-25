import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { DAYLIGHT, NOISE, sky } from './light'

/** The ways on from the harbour front, for walking through: the station's stairs beside the clock tower, and the
 * gangway to the ferry. */

/** The stairs: the middle of the top step, half the width of the hole, how far it runs (towards -z) and how deep it goes. */
export const STAIRS = { x: -193.5, z: 105, half: 1.8, run: 6.9, deep: 2.75 }
/** the frame over the covered way, and the passage in the pier's own wall that it leads to */
export const PIER = { x: -224, z: 109.4, turn: Math.PI / 2 }
export const GANGWAY = { x: -253.1, z: 116.65, turn: 2.475 }
export const inStairs = (x: number, z: number) => Math.abs(x - STAIRS.x) < STAIRS.half && z < STAIRS.z && z > STAIRS.z - STAIRS.run
/** how far below the pavement the steps are here */
export const sunk = (z: number) => Math.min(STAIRS.deep, ((STAIRS.z - z) / (STAIRS.run - 0.5)) * STAIRS.deep)
/** The steps themselves, for feet: how far below the street. */
export const step = (z: number) => Math.min(STAIRS.deep, (Math.floor(((STAIRS.z - z) / (STAIRS.run - 0.5)) * 22) + 1) * (STAIRS.deep / 22) - 0.165)
export const HOLE = `if ( abs( w.x - ( ${STAIRS.x.toFixed(2)} ) ) < ${STAIRS.half.toFixed(2)} && w.z < ${STAIRS.z.toFixed(2)} && w.z > ${(STAIRS.z - STAIRS.run).toFixed(2)} ) discard;`

const PAINT = 0, TILE = 1, LAMP = 2, STEP = 3
const VERT = 'attribute vec3 tint; attribute float kind; varying vec3 w, n, c; varying float k; void main() { c = tint; k = kind; vec4 p = modelMatrix * vec4( position, 1.0 ); w = p.xyz; n = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * p; }'
const FRAG = `varying vec3 w, n, c; varying float k; uniform float uTop; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; float night = smoothstep( 0.05, 0.4, uDusk ), down = max( uTop - w.y, 0.0 ); vec3 o;
    // tubes under the roof, and the station's own light coming up from below
    vec3 tube = vec3( 0.96, 0.98, 1.0 ) * ( 0.34 + 0.4 * night );
    if ( k > 1.5 && k < 2.5 ) o = c * ( 1.0 + 3.2 * night );
    else if ( k > 0.5 ) {
      vec3 a = c; if ( k < 1.5 ) { vec2 q = ( abs( N.x ) > 0.5 ? w.zy : w.xy ) / vec2( 0.3, 0.15 ); q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 f = fract( q ), px = fwidth( q ); float j = 1.0 - smoothstep( 0.02, 0.05 + px.x, min( f.x, 1.0 - f.x ) ) * smoothstep( 0.04, 0.09 + px.y, min( f.y, 1.0 - f.y ) ); a *= ( 0.92 + 0.12 * h2( mod( floor( q ), 512.0 ) ) ) * ( 1.0 - 0.35 * j ); }
      else if ( N.y > 0.5 ) a *= 0.8 + 0.35 * grit( mod( w.xz, 16.0 ) * 60.0 );
      o = a * tube * ( 0.62 + 0.38 * abs( N.y ) ) * ( 1.0 + 0.5 * smoothstep( 1.2, 3.6, down ) ) + pow( 1.0 - abs( dot( N, E ) ), 4.0 ) * tube * 0.12 * step( k, 1.5 );
    } else { vec3 r = reflect( -E, N ); o = c * ( light( w, N ) + tube * 0.10 * smoothstep( 3.2, 0.0, abs( w.y - uTop - 2.8 ) ) ) + heaven( vec3( r.x, abs( r.y ), r.z ) ) * 0.05; }
    gl_FragColor = vec4( air( o, w ), 1.0 ); }`
const GLASS = `varying vec3 w, n, c; varying float k; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); if ( dot( N, E ) < 0.0 ) N = -N; vec3 r = reflect( -E, N ); float f = 0.05 + 0.95 * pow( 1.0 - dot( N, E ), 5.0 ); gl_FragColor = vec4( heaven( vec3( r.x, abs( r.y ), r.z ) ) * f + vec3( 0.01, 0.013, 0.014 ), 0.10 + f * 0.6 ); }`

class Kit {
  parts: THREE.BufferGeometry[] = []
  add(g: THREE.BufferGeometry, tint: string, kind = PAINT, x = 0, y = 0, z = 0) {
    const q = (g.index ? g.toNonIndexed() : g).translate(x, y, z), n = q.attributes.position.count, c = new THREE.Color(tint), t = new Float32Array(n * 3), k = new Float32Array(n).fill(kind)
    for (let i = 0; i < n; i++) c.toArray(t, i * 3)
    q.deleteAttribute('uv'); q.setAttribute('tint', new THREE.BufferAttribute(t, 3)); q.setAttribute('kind', new THREE.BufferAttribute(k, 1)); this.parts.push(q)
  }
  box(w: number, h: number, d: number, tint: string, kind = PAINT, x = 0, y = 0, z = 0) { this.add(new THREE.BoxGeometry(w, h, d), tint, kind, x, y, z) }
  mesh(m: THREE.Material) { return new THREE.Mesh(mergeGeometries(this.parts), m) }
}
const board = (wide: number, high: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const el = document.createElement('canvas'); el.width = wide; el.height = high; draw(el.getContext('2d')!); const t = new THREE.CanvasTexture(el); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace
  return new THREE.ShaderMaterial({ uniforms: { ...sky, map: { value: t } }, vertexShader: 'varying vec3 w; varying vec2 u; void main() { u = uv; vec4 p = modelMatrix * vec4( position, 1.0 ); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: `uniform sampler2D map; varying vec3 w; varying vec2 u; ${NOISE} ${DAYLIGHT} void main() { vec3 c = texture2D( map, u ).rgb; gl_FragColor = vec4( air( c * mix( 0.75, 1.25, smoothstep( 0.05, 0.4, uDusk ) ), w ), 1.0 ); }` })
}
const lettered = (zh: string, en: string, back: string, ink: string) => (c: CanvasRenderingContext2D) => {
  const { width: w, height: h } = c.canvas; c.fillStyle = back; c.fillRect(0, 0, w, h); c.fillStyle = ink; c.textBaseline = 'middle'
  c.font = `700 ${h * 0.62}px "StationSong", serif`; const a = c.measureText(zh).width; c.font = `700 ${h * 0.46}px "StationSans", sans-serif`; const b = c.measureText(en).width, gap = h * 0.4, x = (w - a - b - gap) / 2
  c.fillText(en, x + a + gap, h * 0.53); c.font = `700 ${h * 0.62}px "StationSong", serif`; c.fillText(zh, x, h * 0.52)
}

/** Both of them, standing on the ground at this height. */
export function gates(level: (x: number, z: number) => number) {
  const root = new THREE.Group(), { x, z, half, run, deep } = STAIRS, y = level(x, z + 0.6), paint = new THREE.ShaderMaterial({ uniforms: { ...sky, uTop: { value: y } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide })
  const glass = new THREE.ShaderMaterial({ uniforms: { ...sky }, vertexShader: VERT, fragmentShader: GLASS, side: THREE.DoubleSide, transparent: true, depthWrite: false })
  const s = new Kit(), g = new Kit(), W = half * 2, N = 22, steel = '#8d9298', dark = '#23262b', cream = '#cfc9b8'
  // the hole: tiled walls, the steps, the landing and the passage's lit end
  for (const d of [-1, 1]) { s.box(0.12, deep + 0.5, run + 0.3, cream, TILE, d * (half + 0.06), -deep / 2 + 0.25, -run / 2 + 0.05); s.box(0.24, 0.55, run + 0.5, '#5a5c5e', PAINT, d * (half + 0.10), 0.27, -run / 2 + 0.05) }
  for (let i = 0; i < N; i++) { const h = (i + 1) * (deep / N), l = (run - 0.5) / N; s.box(W, 0.18, l + 0.03, '#8b8880', STEP, 0, -h + 0.075, -(i + 0.5) * l); s.box(W, 0.02, 0.05, '#c9a21c', STEP, 0, -h + 0.17, -i * l - 0.04) }
  s.box(W, 0.1, 1.2, '#8b8880', STEP, 0, -deep, -run + 0.1)
  s.box(W, 2.1, 0.05, '#f4f2ea', LAMP, 0, -deep + 1.05, -run - 0.02); s.box(W + 0.3, deep - 1.6, 0.3, cream, TILE, 0, (0.5 - deep + 2.1) / 2, -run + 0.02); s.box(W + 0.5, 0.55, 0.24, '#5a5c5e', PAINT, 0, 0.27, -run - 0.05)
  // over it: posts, glass and a flat roof
  const L = run + 1.3, mid = -run / 2 + 0.35
  s.box(W + 1.1, 0.24, L + 0.5, dark, PAINT, 0, 3.12, mid); s.box(W + 0.7, 0.04, L + 0.2, '#b9bbbb', TILE, 0, 2.98, mid)
  for (const d of [-1, 1]) for (let i = 0; i <= 4; i++) s.box(0.08, 3.0, 0.11, steel, PAINT, d * (half + 0.12), 1.5, mid - L / 2 + 0.1 + (i * (L - 0.2)) / 4)
  for (const d of [-1, 1]) { g.box(0.03, 2.3, L - 0.2, '#ffffff', PAINT, d * (half + 0.12), 1.75, mid); s.box(0.10, 0.03, L - 0.8, '#fff6e6', LAMP, d * 0.85, 2.95, mid) }
  g.box(W + 0.2, 2.3, 0.03, '#ffffff', PAINT, 0, 1.75, -run - 0.1)
  // handrails that go down with the steps
  const lean = Math.atan2(deep, run - 0.5), R = Math.hypot(deep, run - 0.5)
  for (const d of [-1, 1]) s.add(new THREE.CylinderGeometry(0.025, 0.025, R, 10).rotateX(Math.PI / 2 - lean), steel, STEP, d * (half - 0.09), 0.95 - deep / 2, -(run - 0.5) / 2)
  for (const d of [-1, 1]) s.box(0.05, 0.98, 0.05, steel, STEP, d * (half - 0.09), 0.49, 0)
  const stairs = new THREE.Group(); stairs.position.set(x, y, z); const m = s.mesh(paint), v = g.mesh(glass); v.renderOrder = 5; stairs.add(m, v)
  const face = board(1024, 168, lettered('車站', 'Station', '#14202e', '#ffffff'))
  for (const [q, turn] of [[mid + L / 2 + 0.27, 0], [mid - L / 2 - 0.27, Math.PI]] as [number, number][]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(3.66, 0.6), face); b.position.set(0, 3.12, q); b.rotation.y = turn; stairs.add(b) }
  root.add(stairs)

  // the way onto the ferry: a frame of green steel with its board
  const p = new Kit(), green = '#1c5a3c', pier = new THREE.Group(), py = level(PIER.x, PIER.z)
  for (const d of [-1, 1]) { p.box(0.16, 3.3, 0.16, green, PAINT, d * 1.9, 1.65, 0); p.box(0.36, 0.1, 0.36, dark, PAINT, d * 1.9, 0.05, 0); p.add(new THREE.SphereGeometry(0.15, 16, 12), '#fff1d2', LAMP, d * 1.9, 3.5, 0) }
  p.box(4.2, 0.12, 0.2, green, PAINT, 0, 3.24, 0); p.box(4.0, 0.72, 0.12, green, PAINT, 0, 2.82, 0)
  pier.position.set(PIER.x, py, PIER.z); pier.rotation.y = PIER.turn; pier.add(p.mesh(new THREE.ShaderMaterial({ uniforms: { ...sky, uTop: { value: py } }, vertexShader: VERT, fragmentShader: FRAG })))
  const sail = board(1024, 170, lettered('渡輪', 'Ferry', '#e9e4d2', '#17513a'))
  for (const d of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.62), sail); b.position.set(0, 2.82, d * 0.065); b.rotation.y = d > 0 ? 0 : Math.PI; pier.add(b) }
  root.add(pier)

  // the passage to the boat, let into the wall: its depth is worked out for every point of the opening
  const way = new THREE.Group(), gy = level(GANGWAY.x + 1.2 * Math.sin(GANGWAY.turn), GANGWAY.z + 1.2 * Math.cos(GANGWAY.turn)), f = new Kit()
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.7).translate(0, 1.35, 0), new THREE.ShaderMaterial({ uniforms: { ...sky, home: { value: new THREE.Matrix4() } }, vertexShader: 'varying vec3 w, p; void main() { p = position; vec4 q = modelMatrix * vec4( position, 1.0 ); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `uniform mat4 home; varying vec3 w, p; ${NOISE} ${DAYLIGHT}
    void main() { vec3 d = p - ( home * vec4( cameraPosition, 1.0 ) ).xyz; d.z = min( d.z, -1e-3 ); vec3 b = vec3( ( sign( d.x ) * 1.8 - p.x ) / ( abs( d.x ) < 1e-4 ? 1e-4 : d.x ), ( ( d.y > 0.0 ? 2.7 : 0.0 ) - p.y ) / ( abs( d.y ) < 1e-4 ? 1e-4 : d.y ), ( -15.0 - p.z ) / d.z );
      float t = min( b.x, min( b.y, b.z ) ); vec3 q = p + d * t; vec3 c; float z = -q.z, tube = 0.0; for ( int i = 0; i < 4; i ++ ) { float g = z - 1.8 - float( i ) * 3.6; tube += 1.0 / ( 1.0 + g * g * 0.9 ); }
      if ( t == b.z ) { c = mix( vec3( 0.02, 0.035, 0.06 ), vec3( 0.55, 0.33, 0.24 ), uDusk < 0.6 ? 0.5 : 0.12 ) + vec3( 1.0, 0.72, 0.4 ) * step( 0.93, h2( floor( q.xy * vec2( 9.0, 12.0 ) ) ) ) * step( 1.0, q.y ) * step( q.y, 1.9 ); }
      else if ( t == b.x ) { float board = step( 0.92, fract( q.y / 0.14 ) ); c = ( q.y < 1.15 ? vec3( 0.03, 0.14, 0.085 ) : vec3( 0.62, 0.60, 0.50 ) ) * ( 1.0 - 0.45 * board ) * ( 0.35 + tube * 0.9 ); if ( abs( q.y - 1.18 ) < 0.03 ) c *= 0.3; }
      else if ( d.y > 0.0 ) { float g = abs( mod( z - 1.8, 3.6 ) ); g = min( g, 3.6 - g ); c = vec3( 0.55, 0.54, 0.47 ) * ( 0.3 + tube * 0.6 ); if ( g < 0.08 && abs( q.x ) < 0.9 ) c = vec3( 3.4, 3.0, 2.3 ); }
      else { float plank = fract( z / 0.16 ); c = vec3( 0.20, 0.15, 0.10 ) * ( 0.75 + 0.5 * h2( vec2( floor( z / 0.16 ), 3.0 ) ) ) * ( plank < 0.08 ? 0.35 : 1.0 ) * ( 0.3 + tube * 0.8 ) + vec3( 0.5, 0.42, 0.3 ) * tube * 0.10; }
      gl_FragColor = vec4( air( c * 0.55 * exp( -z * 0.05 ), w ), 1.0 ); }` }))
  for (const d of [-1, 1]) { f.box(0.3, 3.0, 0.5, green, PAINT, d * 1.95, 1.5, 0); f.add(new THREE.SphereGeometry(0.13, 16, 12), '#fff1d2', LAMP, d * 1.95, 2.45, 0.38); f.box(0.05, 1.0, 1.0, green, PAINT, d * 0.95, 0.5, 0.75); f.box(0.09, 0.05, 1.08, steel, PAINT, d * 0.95, 1.02, 0.75) }
  f.box(4.2, 0.34, 0.5, green, PAINT, 0, 2.87, 0)
  way.position.set(GANGWAY.x, gy, GANGWAY.z); way.rotation.y = GANGWAY.turn; way.add(f.mesh(new THREE.ShaderMaterial({ uniforms: { ...sky, uTop: { value: gy } }, vertexShader: VERT, fragmentShader: FRAG })), mouth)
  const over = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.56), sail); over.position.set(0, 2.84, 0.262); way.add(over); root.add(way)
  way.updateMatrixWorld(true); (mouth.material as THREE.ShaderMaterial).uniforms.home.value.copy(mouth.matrixWorld).invert()
  return root
}
