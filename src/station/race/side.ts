import * as THREE from 'three'
import { dice } from './dice'
import { paint, VIEW } from './shade'
import { A, inTunnel, K, LINE, LONG, N, put, RAMPS, rise, W, wrap, X, Y, Z } from './track'

/** What stands beside the road and hangs over it: screens round the outside of the tight bends (they also hide the roughest of the scanned
 * houses), people behind the wall, footbridges, lanterns on wires, and the two ramps. */

const DOT = LONG / N, dot = (m: number) => wrap(LINE + Math.round(m / DOT))
/** stretches of the road: from dot, how many, which side is outside (left is 1) */
export const BENDS = (() => {
  const o: { from: number; n: number; side: number }[] = [], on = (i: number) => Math.abs(K[wrap(i)]) > 1 / 80
  for (let i = 0; i < N; i++) if (on(i) && !on(i - 1)) { let n = 1; while (on(i + n) && n < 400) n++; if (n > 25) o.push({ from: i, n, side: -Math.sign(K[wrap(i + (n >> 1))]) }) }
  return o
})()

/** Screens of milk glass in steel frames, four metres high, lit from behind from below. */
export function screens() {
  const pos: number[] = [], at: number[] = [], hue: number[] = [], ix: number[] = [], c = new THREE.Color()
  BENDS.forEach((b, k) => {
    const from = b.from - 16, n = b.n + 34, base = pos.length / 3; let rows = 0
    for (let j = 0; j <= n; j += 2) { const i = wrap(from + j); if (inTunnel(i, 12)) { rows = 0; continue }
      const a = A[i], sn = Math.sin(a), cs = Math.cos(a), u = Math.min(1, j / 14, (n - j) / 14), q = pos.length / 3; c.setHSL(0.52 + 0.42 * ((j / n + k * 0.37) % 1), 0.85, 0.5)
      for (const [d, h] of [[1.05, 0.75], [1.05, 1.9], [1.05, 3.2], [0.72, 4.35]]) { const s = b.side * (W[i] + d); pos.push(X[i] - sn * s, Y[i] + 0.75 + (h - 0.75) * (0.25 + 0.75 * u), Z[i] - cs * s); at.push(j * DOT, h); hue.push(c.r, c.g, c.b) }
      if (rows++) for (let e = 0; e < 3; e++) ix.push(q + e, q + e - 4, q + e + 1, q + e + 1, q + e - 4, q + e - 3) }
    void base
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 2)); g.setAttribute('hue', new THREE.Float32BufferAttribute(hue, 3)); g.setIndex(ix)
  return new THREE.Mesh(g, paint({ vertex: `attribute vec2 at; attribute vec3 hue; varying vec3 w, c; varying vec2 u; void main() { w = position; u = at; c = hue; ${VIEW} }`, fragment: `varying vec3 w, c; varying vec2 u;
    void main() { float px = fwidth( u.x ), post = smoothstep( 0.075 + px, 0.075, abs( fract( u.x / 4.0 ) - 0.5 ) * 4.0 ), rail = smoothstep( 0.05, 0.03, min( abs( u.y - 3.2 ), abs( u.y - 1.9 ) ) ), id = floor( u.x / 4.0 + 0.5 );
      float run = 0.55 + 0.45 * sin( id * 0.55 - t * 3.0 ), k = exp( -( u.y - 0.75 ) * 0.95 ) * run + 0.05; vec3 o = c * k * 0.46 * ( 0.85 + 0.3 * ns( w.xz * 0.7 + w.y ) ) + vec3( 0.012, 0.014, 0.02 ) + vec3( 0.8, 0.9, 1.0 ) * beam( w ) * 0.10;
      o = mix( o, vec3( 0.018, 0.019, 0.024 ) + c * 0.02, max( post, rail ) ); o += c * smoothstep( 0.10, 0.02, abs( u.y - 4.28 ) ) * 1.6;
      gl_FragColor = vec4( air( o, w ), 1.0 ); }`, more: { side: THREE.DoubleSide } }))
}

/** People at the wall: cut out, always turned to the camera. Some wave, some hold a phone up, many have an umbrella. */
export function crowd() {
  const r = dice(97), list: number[] = [], look: number[] = []
  const row = (i: number, n: number, side: number, each: number) => { for (let j = 0; j < n; j += each * (0.7 + 0.6 * r())) for (let k = 0; k < 2; k++) { if (r() < 0.22) continue; const s = wrap(Math.floor(i + j)), p = put(s, side * (W[s] + 1.5 + k * 0.75 + r() * 0.3)); list.push(p.x, p.y + 0.62 + k * 0.32, p.z, 1.62 + r() * 0.24); look.push(r(), r(), r(), k) } }
  row(LINE - 46, 74, 1, 1.0); row(LINE - 46, 74, -1, 1.0); row(dot(1180), 60, -1, 1.3); row(dot(2560), 60, -1, 1.2); row(dot(300), 44, -1, 1.4)
  const n = look.length / 4, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(list), 4)); g.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(look), 4)); g.instanceCount = n
  return new THREE.Mesh(g, paint({ vertex: `attribute vec4 spot, look; varying vec2 q; varying vec4 k; varying vec3 w; void main() { vec3 a = normalize( vec3( cameraPosition.x - spot.x, 0.0, cameraPosition.z - spot.z ) ), s = vec3( a.z, 0.0, -a.x ); k = look; q = vec2( position.x * 1.5, ( position.y + 0.5 ) * 1.55 ); w = spot.xyz + ( s * q.x + vec3( 0.0, q.y, 0.0 ) ) * spot.w; ${VIEW} if ( distance( spot.xyz, cameraPosition ) > 230.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }`, fragment: `varying vec2 q; varying vec4 k; varying vec3 w;
    float seg( vec2 p, vec2 a, vec2 b ) { vec2 d = p - a, e = b - a; return length( d - e * clamp( dot( d, e ) / dot( e, e ), 0.0, 1.0 ) ); }
    void main() { float beat = sin( t * ( 5.0 + 4.0 * k.x ) + k.y * 40.0 ), hop = max( beat, 0.0 ) * 0.03 * step( 0.5, k.z ); vec2 p = q; p.y -= hop; bool brolly = k.x < 0.48, phone = k.x > 0.80;
      float head = length( ( p - vec2( 0.0, 0.925 ) ) * vec2( 1.12, 1.0 ) ) - 0.068, body_ = seg( p, vec2( 0.0, 0.52 ), vec2( 0.0, 0.76 ) ) - 0.115 + 0.03 * p.y, legs = min( seg( p, vec2( -0.05, 0.5 ), vec2( -0.06, 0.05 ) ), seg( p, vec2( 0.05, 0.5 ), vec2( 0.07, 0.05 ) ) ) - 0.05;
      vec2 up = phone ? vec2( 0.15, 1.05 ) : brolly ? vec2( 0.13, 0.86 ) : vec2( 0.22 + 0.07 * beat, 1.10 + 0.05 * beat ), el = vec2( 0.21, 0.72 ); float arm = min( seg( p, vec2( 0.10, 0.79 ), el ), seg( p, el, up ) ) - 0.032; if ( ! phone && ! brolly && k.y > 0.4 ) arm = min( arm, min( seg( p, vec2( -0.10, 0.79 ), vec2( -0.22, 0.76 ) ), seg( p, vec2( -0.22, 0.76 ), vec2( -0.20 - 0.07 * beat, 1.08 ) ) ) - 0.032 );
      float d = min( min( head, arm ), min( body_, legs ) ); vec3 coat = mix( vec3( 0.10 ), 0.5 + 0.5 * cos( 6.2832 * ( k.y + vec3( 0.0, 0.33, 0.67 ) ) ), 0.22 ) * ( 0.06 + 0.22 * k.z * k.z ), c = d == head ? vec3( 0.26, 0.165, 0.12 ) : d == legs ? vec3( 0.03, 0.035, 0.05 ) : coat; if ( head < 0.0 && ( p.y > 0.945 || p.x * ( k.z - 0.5 ) > 0.012 ) ) c = vec3( 0.012 );
      vec3 light = vec3( 0.10, 0.11, 0.16 ) + vec3( 1.0, 0.62, 0.32 ) * 0.42 * smoothstep( 0.4, 1.0, p.y ) + beam( w ) * 1.4; vec3 o = c * light;
      if ( brolly ) { vec2 m = p - vec2( 0.05, 1.09 ); float dome = max( length( m * vec2( 1.0, 1.75 ) ) - 0.40, -m.y - 0.02 + 0.02 * cos( m.x * 31.0 ) ); float stick = seg( p, vec2( 0.13, 0.84 ), vec2( 0.05, 1.27 ) ) - 0.007; vec3 h = k.y < 0.45 ? vec3( 0.55, 0.62, 0.70 ) : k.y < 0.8 ? vec3( 0.05, 0.055, 0.075 ) : mix( vec3( 0.2 ), 0.5 + 0.5 * cos( 6.2832 * ( k.z + vec3( 0.0, 0.33, 0.67 ) ) ), 0.55 ) * 0.5; if ( dome < 0.0 ) { o = h * vec3( 1.0, 0.86, 0.78 ) * ( 0.05 + 0.20 * smoothstep( 0.02, 0.24, m.y ) + 0.05 * step( 0.9, abs( cos( atan( m.x, m.y + 0.25 ) * 6.0 ) ) ) ); d = dome; } else d = min( d, stick ); }
      if ( phone ) { vec2 m = abs( p - vec2( 0.15, 1.11 ) ) - vec2( 0.036, 0.060 ); float s = max( m.x, m.y ); if ( s < 0.0 ) { o = vec3( 0.8, 0.9, 1.0 ) * ( 0.9 + 14.0 * step( 0.985, sin( t * 1.7 + k.y * 90.0 ) ) ); d = s; } }
      if ( d > 0.0 ) discard; gl_FragColor = vec4( air( o, w ), 1.0 ); }`, more: { side: THREE.DoubleSide } }))
}

/** The two ramps: steel plate with arrows that run up it, and a light at each corner. */
export function ramps() {
  const pos: number[] = [], uv: number[] = [], ix: number[] = []
  for (const r of RAMPS) for (let i = 0; i <= 20; i++) { const s = r.s + ((i / 20) * (r.long - 0.02)) / DOT, h = i ? rise(s, r.d) : 0.005, n = pos.length / 3
    for (const [d, up, v] of [[r.wide, 0, -1.4], [r.wide, 1, -1], [-r.wide, 1, 1], [-r.wide, 0, 1.4]]) { const p = put(s, r.d + d * 0.985); pos.push(p.x, p.y + 0.02 + h * up, p.z); uv.push((i / 20) * r.long, v) }
    if (i) for (let e = 0; e < 3; e++) ix.push(n + e, n + e + 1, n + e - 4, n + e + 1, n + e - 3, n + e - 4); if (i === 20) ix.push(n, n + 3, n + 1, n + 1, n + 3, n + 2) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix)
  return new THREE.Mesh(g, paint({ vertex: `varying vec3 w; varying vec2 u; void main() { w = position; u = uv; ${VIEW} }`, fragment: `varying vec3 w; varying vec2 u;
    void main() { float e = abs( u.y ), top = step( e, 1.0 ), stripe = step( 0.5, fract( ( u.x + u.y * 2.2 ) * 0.9 ) ), x = u.x - e * 1.5, arrow = step( 0.30, fract( x * 0.42 ) ) * step( fract( x * 0.42 ), 0.72 ) * step( e, 0.62 ) * top, run = 0.25 + 1.0 * smoothstep( 0.4, 1.0, sin( x * 0.65 - t * 9.0 ) );
      vec3 plate = vec3( 0.05, 0.052, 0.058 ) * ( 0.8 + 0.4 * step( 0.5, fract( u.x * 4.0 ) ) ), o = plate * ( vec3( 0.35, 0.25, 0.16 ) + beam( w ) * 2.0 ); o = mix( o, vec3( 0.95, 0.62, 0.05 ) * 0.30 * stripe + 0.01, step( 0.80, e ) ); o += vec3( 0.10, 0.80, 1.0 ) * arrow * run * 1.5 + vec3( 1.0, 0.45, 0.05 ) * smoothstep( 0.045, 0.02, abs( e - 1.0 ) ) * 1.8; o += haze( reflect( normalize( w - cameraPosition ), vec3( 0.0, 1.0, 0.0 ) ) ) * 0.4;
      gl_FragColor = vec4( air( o, w ), 1.0 ); }`, more: { side: THREE.DoubleSide } }))
}

type Hang = (m: THREE.Matrix4, w: number, h: number, d: number, x: number, y: number, z: number, c: string, glow?: number, r?: THREE.Euler) => void
/** Bridges for people on foot over the road, lit inside: metres after the line, and how high. */
export const BRIDGES: [number, number][] = [[250, 8.6], [780, 8.8], [1335, 9], [1868, 9.2], [2215, 9]]
export const LANTERNS = [1720, 1742, 1764, 1786, 1808, 1830, 1852, 1888, 1910, 1932, 2150, 2172, 2194]
export function hang(box: Hang, stand: (s: number, d: number, up?: number, turn?: number) => THREE.Matrix4, lamp: (p: THREE.Vector3, c: THREE.Color, r: number) => void) {
  const v = new THREE.Vector3(), rnd = dice(17)
  for (const [m, h] of BRIDGES) { const i = dot(m), f = stand(i, 0), long = W[i] + 16
    box(f, 3.6, 0.5, long * 2, 0, h, 0, '#3f434b'); box(f, 3.9, 0.28, long * 2, 0, h + 3.0, 0, '#343842'); box(f, 0.10, 0.09, long * 2, -1.86, h - 0.16, 0, '#ffc890', 1.1); box(f, 0.10, 0.09, long * 2, 1.86, h - 0.16, 0, '#ffc890', 1.1)
    for (let z = -long + 1.2; z < long; z += 2.4) for (const x of [-1.72, 1.72]) { const k = rnd(); for (let j = 0; j < 3; j++) box(f, 0.06, 0.62, 2.16, x, h + 0.78 + j * 0.68, z, '#c9a070', (0.035 + 0.075 * j) * (0.75 + 0.5 * k)); if (rnd() < 0.34) { const w = 0.34 + 0.16 * rnd(), a = z + (rnd() - 0.5) * 1.2; box(f, 0.09, 1.25, w, x, h + 0.95, a, '#0c0d11'); box(f, 0.09, 0.24, 0.20, x, h + 1.69, a, '#0c0d11') } box(f, 0.14, 2.7, 0.10, x, h + 1.45, z + 1.2, '#1b1d22') }
    for (const z of [-1, 1]) box(f, 1.1, h + 14, 1.1, 0, (h - 14) / 2, z * (W[i] + 2.2), '#55575c') }
  // lanterns on wires from wall to wall, sagging in the middle
  LANTERNS.forEach((m, j) => { const i = dot(m); if (inTunnel(i, 6)) return; const f = stand(i, 0), w = W[i] + 0.5; for (const z of [-w, w]) box(f, 0.09, 7.6, 0.09, 0, 3.8, z, '#2a2d33')
    const n = 8; let last: [number, number] | null = null; for (let k = 0; k <= n; k++) { const u = (k / n) * 2 - 1, z = u * w, y = 7.5 - 1.0 * (1 - u * u); if (last) { const dz = z - last[0], dy = y - last[1]; box(f, 0.022, 0.022, Math.hypot(dz, dy), 0, (y + last[1]) / 2, (z + last[0]) / 2, '#15161a', 0, new THREE.Euler(-Math.atan2(dy, dz), 0, 0)) } last = [z, y]
      if (k && k < n) { const red = (k + j) % 3 !== 0, c = red ? '#ff2a14' : '#ffae3a'; for (const [s, hh, yy] of [[0.30, 0.30, 0], [0.38, 0.16, 0], [0.16, 0.42, 0]]) box(f, s, hh, s, 0, y - 0.32 + yy, z, c, 1.25); lamp(v.set(0, y - 0.32, z).applyMatrix4(f), new THREE.Color(c).multiplyScalar(0.32), 1.5) } } })
  // fans under the roof of the tunnel
  for (let i = 0; i < N; i++) if (inTunnel(i, -14) && i % 58 === 0) { const f = stand(i, 0); for (const z of [-1.0, 1.0]) { for (let k = 0; k < 8; k++) box(f, 3.2, 0.10, 0.42, 0, 6.15 + 0.50 * Math.cos((k / 8) * 6.2832), z + 0.50 * Math.sin((k / 8) * 6.2832), '#6a6d72', 0, new THREE.Euler((k / 8) * 6.2832, 0, 0)); box(f, 0.05, 0.8, 0.8, -1.4, 6.15, z, '#08090b') } }
  for (const r of RAMPS) for (const e of [0, r.long]) for (const z of [-1, 1]) { const f = stand(r.s + e / DOT, r.d + z * (r.wide + 0.12)); box(f, 0.10, e ? 1.9 : 0.8, 0.10, 0, e ? 0.95 : 0.4, 0, '#c96a10', 0.2); lamp(v.set(0, e ? 2.0 : 0.9, 0).applyMatrix4(f), new THREE.Color(1.0, 0.45, 0.06), 1.6) }
}
