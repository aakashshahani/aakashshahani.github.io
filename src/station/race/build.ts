import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ADD, AIR, HEAD, LAMP, LAMPS, paint, VIEW, WET } from './shade'
import { BENDS, crowd, hang, ramps, screens } from './side'
import type { Rect, Sheets } from './signs'
import { NEON } from './signs'
import { projects } from '../../data/content'
import { ACROSS, WEAR } from './wear'
import { A, inTunnel, K, LINE, LONG, N, put, TUNNEL, UP, W, wrap, X, Y, Z } from './track'

/** Everything that is made for the race: the road and its walls, the tunnel, lamps, signs over the road, names in lights and
 * boards with pictures, arches of light, and the water. */

const DOT = LONG / N, UPWARDS = new THREE.Vector3(0, 1, 0)
/** Light from signs on the road, by dot: red, green, blue. Whoever drives through it gets it too. */
export const SHED = new Float32Array(N * 3)
function shed(i: number, c: THREE.Color, much: number, reach: number) {
  const r = Math.ceil((reach * 2.6) / DOT); for (let j = -r; j <= r; j++) { const q = wrap(i + j) * 3, k = much / (1 + ((j * DOT) / reach) ** 2) ** 2; SHED[q] += c.r * k; SHED[q + 1] += c.g * k; SHED[q + 2] += c.b * k }
}

/** A frame that stands on the road: x along it, y up, z to the right. */
export function stand(s: number, d: number, up = 0, turn = 0) { const p = put(s, d), a = p.a + turn, m = new THREE.Matrix4().makeRotationY(a); return m.setPosition(p.x, p.y + up, p.z) }

/** a strip along the whole road, or from one dot to another: `cut` gives the points across, left to right */
function strip(cut: (i: number) => [number, number][], from = 0, to = N, every = 1) {
  const pos: number[] = [], at: number[] = [], lit: number[] = [], ix: number[] = [], n = cut(0).length, all = Math.ceil((to - from) / every)
  for (let k = 0; k <= all; k++) {
    const s = Math.min(from + k * every, to), i = wrap(s), a = A[i], c = Math.cos(a), sn = Math.sin(a); let run = 0, last: [number, number] | null = null
    for (const p of cut(i)) { // d to the left, h over the road
      const [d, h] = p; if (last) run += Math.hypot(d - last[0], h - last[1]); last = p
      pos.push(X[i] - sn * d, Y[i] + h, Z[i] - c * d); at.push(s * DOT, d, W[i], run); lit.push(SHED[i * 3], SHED[i * 3 + 1], SHED[i * 3 + 2], inTunnel(i) ? 1 : 0)
    }
    if (k < all) for (let j = 0; j < n - 1; j++) { const q = k * n + j; ix.push(q, q + n, q + 1, q + 1, q + n, q + n + 1) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(at, 4)); g.setAttribute('lit', new THREE.Float32BufferAttribute(lit, 4)); g.setIndex(ix); return g
}
const ALONG = `attribute vec4 at, lit; varying vec3 w; varying vec4 v, l; void main() { w = position; v = at; l = lit; ${VIEW} }`

/** the wear of the road (wear.ts), and one pattern of its grain that repeats: cheaper than working noise out for every dot */
const worn = () => { const t = new THREE.DataTexture(WEAR, ACROSS, N, THREE.RGFormat); t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
function road() {
  const g = strip((i) => { const w = W[i]; return [[w, 0], [w * 0.5, 0], [0, 0], [-w * 0.5, 0], [-w, 0]] })
  return new THREE.Mesh(g, paint({ vertex: ALONG, uniforms: { uWorn: { value: worn() } }, fragment: `uniform sampler2D uWorn; varying vec3 w; varying vec4 v, l; ${WET} ${LAMPS}
    void main() {
      vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; float s = v.x, d = v.y, e = v.z - abs( d ), fine = smoothstep( 26.0, 4.0, dist );
      // seen from below it is the underside
      if ( E.y < 0.0 ) { gl_FragColor = vec4( air( vec3( 0.012 ), w ), 1.0 ); return; }
      float big = ns( vec2( s * 0.21, d * 0.8 ) ), mid = ns( vec2( s * 0.9, d * 2.1 ) ); vec2 worn = texture2D( uWorn, vec2( d / v.z * 0.5 + 0.5, s / ${LONG.toFixed(3)} ) ).rg;
      float pud = smoothstep( 0.34, 0.52, worn.x * ( 0.55 + 0.9 * big ) + ( mid - 0.5 ) * 0.16 ) * ( 1.0 - l.w );
      float grain = mix( 0.5, h2( floor( w.xz * 60.0 ) ), fine ), patch_ = ns( vec2( s * 0.02, d * 0.25 ) );
      vec3 a = vec3( 0.040, 0.041, 0.046 ) * ( 0.62 + 0.5 * grain + 0.35 * patch_ ); float rough = 1.0;
      // mended places, a seam where two pieces of the bridge meet, covers of iron, and rubber on the way into the bends
      float cell = floor( s / 23.0 ), lay_ = h1( cell * 3.7 ); if ( lay_ > 0.45 ) { float side = floor( h1( cell + 9.0 ) * 3.0 ) - 1.0; vec2 m = vec2( abs( s - ( cell + 0.5 ) * 23.0 ) - 3.0 - 5.0 * lay_, abs( d - side * v.z * 0.62 ) - v.z * 0.26 ); float q = max( m.x, m.y ); a *= 1.0 - 0.30 * smoothstep( 0.05, -0.05, q ); a *= 1.0 - 0.5 * smoothstep( 0.05, 0.0, abs( q ) ) * fine; }
      float joint = abs( fract( s / 38.0 + 0.5 ) - 0.5 ) * 38.0; a = mix( a, vec3( 0.09, 0.09, 0.10 ), smoothstep( 0.26 + fwidth( s ), 0.20, joint ) ); a *= 1.0 - 0.85 * smoothstep( 0.05, 0.02, abs( joint - 0.02 ) ) * fine;
      float hole = floor( s / 46.0 ), way = ( h1( hole + 5.0 ) - 0.5 ) * 1.3 * v.z; vec2 k = vec2( s - ( hole + 0.5 ) * 46.0, d - way ); float iron = length( k ); if ( iron < 0.55 && l.w < 0.5 ) { float ring = smoothstep( 0.03, 0.0, abs( iron - 0.40 ) ); vec2 t2 = abs( fract( k * 9.0 ) - 0.5 ); a = mix( a, vec3( 0.075, 0.07, 0.07 ) * ( 0.55 + 0.7 * step( 0.22, max( t2.x, t2.y ) ) ), smoothstep( 0.43, 0.41, iron ) ); a *= 1.0 - 0.8 * ring; rough = 0.7; }
      float rub = worn.y * smoothstep( 0.55, 0.80, ns( vec2( s * 0.035, d * 1.9 + 0.8 * ns( vec2( s * 0.02, 3.0 ) ) ) ) ) * smoothstep( 0.2, 0.5, ns( vec2( s * 0.07, d * 4.0 ) ) ); a *= 1.0 - 0.62 * rub;
      // paint: lanes, edges, the line
      float px = max( fwidth( d ), 0.004 ), lane = v.z / 3.0, x = abs( abs( d ) - lane ), dash = step( fract( s / 11.0 ), 0.42 );
      float line = smoothstep( 0.085 + px, 0.085, x ) * dash + smoothstep( 0.10 + px, 0.10, abs( e - 0.75 ) ); line *= ( 0.62 + 0.38 * mid ) * ( 1.0 - 0.6 * rub );
      float go = s - ${(LINE * DOT).toFixed(2)}; if ( abs( go ) < 1.6 ) line = mix( 0.03, 1.0, mod( floor( go / 0.8 + 8.0 ) + floor( d / 0.8 + 40.0 ), 2.0 ) );
      a = mix( a, vec3( 0.55 ), line * 0.9 );
      float whip = l.w * ( 0.42 + 0.95 * smoothstep( 0.42, 0.10, abs( fract( s / 9.0 ) - 0.5 ) ) );
      vec3 light = lamps( s, d, v.z, 0.0 ) * ( 1.0 - l.w ) * 0.9 + l.rgb + vec3( 0.040, 0.046, 0.074 ) + whip * vec3( 1.0, 0.66, 0.36 ) * 0.95 + beam( w ) * vec3( 0.92, 0.96, 1.0 ) * 2.9;
      vec3 c = a * light;
      // water on it: a skin everywhere, deeper in the hollows, and rings where the drops land
      float dry = l.w * 0.72, f = 0.03 + 0.97 * pow( max( 1.0 - max( E.y, 0.0 ), 0.0 ), 5.0 ); vec2 r = ( vec2( ns( w.xz * 2.6 + t * 1.7 ), ns( w.zx * 2.6 - t * 1.9 ) ) - 0.5 ) * mix( 0.085, 0.020, pud );
      if ( dist < 26.0 && l.w < 0.5 ) { vec2 g = w.xz * 2.4, id = floor( g ), o = fract( g ) - 0.5; float beat = t * 2.4 + h2( id ) * 9.0, n = floor( beat ), age = fract( beat ); o -= ( vec2( h2( id + n ), h2( id - n ) ) - 0.5 ) * 0.5; float q = length( o ); r += normalize( o + 1e-4 ) * sin( ( q - age * 0.42 ) * 42.0 ) * smoothstep( 0.09, 0.0, abs( q - age * 0.42 ) ) * ( 1.0 - age ) * 0.10 * ( 0.35 + 0.65 * pud ) * smoothstep( 26.0, 10.0, dist ); }
      vec3 n = normalize( vec3( r.x, 1.0, r.y ) ), R = reflect( -E, n ); R.y = max( R.y, 0.015 );
      vec3 m = wet( w, normalize( R ), 24.0, mix( 3.1, 0.7, pud ) );
      c *= 1.0 - 0.45 * pud * ( 1.0 - dry ); c += m * mix( 0.62 * rough, 1.05, pud ) * ( 1.0 - dry ) * clamp( f * 1.3 + 0.05 + 0.03 * pud, 0.0, 0.92 );
      gl_FragColor = vec4( air( c, w ), 1.0 );
    }`, more: { side: THREE.DoubleSide } }))
}

/** The low walls with a line of light along them: blue on the left, red on the right, so that the way ahead can be read at any speed. */
function walls() {
  const l = strip((i) => { const w = W[i]; return [[w, 0], [w + 0.06, 0.62], [w + 0.06, 0.62], [w + 0.08, 0.78], [w + 0.08, 0.78], [w + 0.16, 1.02], [w + 0.34, 1.02], [w + 0.42, -1.5], [w * 0.55, -2.3], [0, -2.3]] })
  const r = strip((i) => { const w = -W[i]; return [[w, 0], [w - 0.06, 0.62], [w - 0.06, 0.62], [w - 0.08, 0.78], [w - 0.08, 0.78], [w - 0.16, 1.02], [w - 0.34, 1.02], [w - 0.42, -1.5], [w * 0.55, -2.3], [0, -2.3]] })
  const g = mergeGeometries([l, r])!
  return new THREE.Mesh(g, paint({ vertex: ALONG, fragment: `varying vec3 w; varying vec4 v, l; ${LAMPS}
    void main() {
      vec3 n = normalize( cross( dFdx( w ), dFdy( w ) ) + vec3( 0.0, 1e-12, 0.0 ) ), E = normalize( cameraPosition - w ); if ( dot( n, E ) < 0.0 ) n = -n; float s = v.x, run = v.w, in_ = step( abs( v.y ), v.z + 0.17 ), dist = distance( w, cameraPosition ); if ( in_ < 0.5 && cameraPosition.y < uLevel ) discard; // the mirror looks up from under the road
      float joint = smoothstep( 0.03 + fwidth( s ), 0.03, abs( fract( s / 4.0 ) - 0.5 ) * 4.0 ), stain = ns( vec2( s * 0.5, run * 3.0 ) );
      vec3 a = vec3( 0.20, 0.205, 0.215 ) * ( 0.55 + 0.6 * stain ) * ( 1.0 - 0.6 * joint );
      vec3 light = lamps( s, v.y, v.z, 0.5 ) * ( 0.25 + 0.55 * max( n.y, 0.0 ) ) * ( 1.0 - l.w ) + l.rgb * 0.8 + vec3( 0.045, 0.05, 0.08 ) + l.w * vec3( 1.0, 0.72, 0.42 ) * 0.7 + beam( w ) * vec3( 0.92, 0.96, 1.0 ) * 1.7;
      vec3 c = a * light * ( in_ > 0.5 ? 1.0 : 0.45 );
      // the wet sheen of it, and the line of light
      c += haze( reflect( -E, n ) ) * 0.25 * pow( max( 1.0 - max( dot( n, E ), 0.0 ), 0.0 ), 3.0 );
      float h = run, tube = step( 0.62, h ) * step( h, 0.80 ) * in_ * step( 0.03, fract( s / 8.0 ) );
      vec3 hue = v.y > 0.0 ? vec3( 0.10, 0.62, 1.0 ) : vec3( 1.0, 0.13, 0.26 ); c = mix( c, hue * 2.3 + 0.12, tube );
      c += hue * 0.10 * in_ * exp( -abs( h - 0.7 ) * 5.0 );
      gl_FragColor = vec4( air( c, w ), 1.0 );
    }`, more: { side: THREE.DoubleSide } }))
}

function tunnel() {
  const [p, q] = TUNNEL, arch = (i: number): [number, number][] => { const w = W[i] + 0.4, o: [number, number][] = [[w, 0.9]]; for (let k = 0; k <= 12; k++) { const b = (k / 12) * Math.PI; o.push([Math.cos(b) * (w + 0.1), 3.4 + Math.sin(b) * 3.7]) } o.push([-w, 0.9]); return o }
  const inside = new THREE.Mesh(strip(arch, p, q), paint({ vertex: ALONG, fragment: `varying vec3 w; varying vec4 v, l;
    void main() {
      float s = v.x, run = v.w, d = v.y; vec2 g = vec2( s / 0.62, run / 0.31 ), f = fract( g ), px = fwidth( g ); float tile = smoothstep( 0.0, 0.05 + px.x, f.x ) * smoothstep( 0.0, 0.08 + px.y, f.y ); tile = mix( tile, 0.85, clamp( max( px.x, px.y ) * 1.4, 0.0, 1.0 ) );
      vec3 a = mix( vec3( 0.50, 0.46, 0.38 ), vec3( 0.62, 0.60, 0.54 ), ns( floor( g ) * 0.37 ) ) * ( 0.6 + 0.4 * tile ); a = mix( a, vec3( 0.03, 0.18, 0.30 ), smoothstep( 0.02, 0.0, abs( run - 2.0 ) - 0.16 ) );
      // lamps in two rows, four metres long with a gap as wide: at speed they beat
      float beat = abs( fract( s / 9.0 ) - 0.5 ) * 9.0, row = abs( abs( d ) - v.z * 0.46 ), lampy = smoothstep( 0.30, 0.22, row ) * smoothstep( 2.25, 2.10, beat ); float near = exp( -max( beat - 2.0, 0.0 ) * 0.55 );
      float over = 0.12 + 1.05 * exp( -row * 0.50 ) * near + 0.10 * near; a *= 1.0 - 0.45 * smoothstep( 0.55, 0.9, ns( vec2( s * 0.35, run * 0.22 ) ) ) * smoothstep( 6.0, 1.0, run );
      vec3 c = a * vec3( 1.0, 0.66, 0.35 ) * over * 0.62 + a * beam( w ) * 1.2; c = mix( c, vec3( 6.2, 4.1, 2.2 ), lampy );
      // a green sign for the way out, every so often, on both sides
      float out_ = abs( fract( s / 45.0 ) - 0.5 ) * 45.0; if ( out_ < 0.55 && abs( run - 1.35 ) < 0.24 ) c = vec3( 0.05, 1.5, 0.45 ) * ( 0.5 + 0.8 * step( 0.12, abs( fract( out_ * 3.0 ) - 0.5 ) ) );
      gl_FragColor = vec4( air( c, w ), 1.0 );
    }` }))
  // from outside: a plain long roof, and a lit ring at both ends
  const out = strip((i) => { const w = W[i] + 1.4; return [[w, -1.5], [w, 7.4], [w - 1, 8], [-w + 1, 8], [-w, 7.4], [-w, -1.5]] }, p, q, 6)
  const shell = new THREE.Mesh(out, paint({ vertex: ALONG, fragment: 'varying vec3 w; varying vec4 v, l; void main() { vec3 n = normalize( cross( dFdx( w ), dFdy( w ) ) + vec3( 0.0, 1e-12, 0.0 ) ); gl_FragColor = vec4( air( vec3( 0.03, 0.028, 0.03 ) * ( 0.7 + 0.5 * abs( n.y ) ) + vec3( 0.05, 0.026, 0.012 ) * smoothstep( 6.0, -1.5, v.w ), w ), 1.0 ); }', more: { side: THREE.DoubleSide } }))
  return [inside, shell]
}

/** Things of steel and concrete put together from simple shapes: one colour each, and how much of it is light. */
class Heap {
  parts: THREE.BufferGeometry[] = []
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, c: string, glow = 0) {
    const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m), n = q.attributes.position.count, a = new Float32Array(n * 4), col = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b, glow], i * 4)
    q.deleteAttribute('uv'); q.setAttribute('tint', new THREE.BufferAttribute(a, 4)); this.parts.push(q); return this
  }
  box(m: THREE.Matrix4, w: number, h: number, d: number, x: number, y: number, z: number, c: string, glow = 0, r?: THREE.Euler) { const g = new THREE.BoxGeometry(w, h, d); if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(r)); return this.add(g.translate(x, y, z), m, c, glow) }
  mesh() { return new THREE.Mesh(mergeGeometries(this.parts)!, paint({ vertex: `attribute vec4 tint; varying vec3 w, n; varying vec4 c; void main() { w = position; n = normal; c = tint; ${VIEW} }`, fragment: `varying vec3 w, n; varying vec4 c;
    void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ); vec3 r = reflect( -E, N ); vec3 o = c.rgb * ( vec3( 0.055, 0.06, 0.09 ) * ( 0.7 + 0.5 * N.y ) + vec3( 0.42, 0.25, 0.12 ) * ( 0.35 + 0.65 * abs( N.x * 0.7 + N.z * 0.7 ) ) + beam( w ) ) + haze( r ) * 0.22 * pow( max( 1.0 - abs( dot( N, E ) ), 0.0 ), 3.0 );
      gl_FragColor = vec4( air( o + c.rgb * c.a, w ), 1.0 ); }` })) }
}
/** Flat pictures cut from one sheet, all in one mesh. */
class Cards {
  private pos: number[] = []; private uv: number[] = []; private k: number[] = []; private ix: number[] = []
  /** facing whoever comes along the road (-x of the frame) */
  add(m: THREE.Matrix4, w: number, h: number, x: number, y: number, z: number, r: Rect, glow: number, turn = 0) {
    const n = this.pos.length / 3, v = new THREE.Vector3(), c = Math.cos(turn), s = Math.sin(turn)
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x + ((s * a * w) / 2), y + (b * h) / 2, z + ((c * a * w) / 2)).applyMatrix4(m); this.pos.push(v.x, v.y, v.z); this.uv.push(a < 0 ? r[0] : r[2], b < 0 ? r[1] : r[3]); this.k.push(glow) }
    this.ix.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  mesh(map: THREE.Texture) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(this.k, 1)); g.setIndex(this.ix)
    return new THREE.Mesh(g, paint({ vertex: `attribute float k; varying vec3 w; varying vec2 u; varying float g; void main() { w = position; u = uv; g = k; ${VIEW} }`, fragment: 'uniform sampler2D map; varying vec3 w; varying vec2 u; varying float g; void main() { rel = 0.22; vec3 a = texture2D( map, u ).rgb; gl_FragColor = vec4( gl_FrontFacing ? air( a * g + a * beam( w ) * 0.5, w ) : vec3( 0.01 ), 1.0 ); }', uniforms: { map: { value: map } }, more: { side: THREE.DoubleSide } }))
  }
}
/** Soft halos round every lamp, always turned to the camera. */
function halos(list: { p: THREE.Vector3; c: THREE.Color; r: number }[]) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2), p = new Float32Array(list.length * 4), c = new Float32Array(list.length * 3); g.index = q.index; g.setAttribute('position', q.attributes.position)
  list.forEach((o, i) => { p.set([o.p.x, o.p.y, o.p.z, o.r], i * 4); c.set([o.c.r, o.c.g, o.c.b], i * 3) }); g.setAttribute('spot', new THREE.InstancedBufferAttribute(p, 4)); g.setAttribute('hue', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = list.length
  const m = new THREE.Mesh(g, paint({ vertex: `attribute vec4 spot; attribute vec3 hue; varying vec2 q; varying vec3 c; void main() { q = position.xy; float d = distance( spot.xyz, cameraPosition ); c = hue * exp( -d * 0.0022 ) * smoothstep( 1.0, 5.0, d ); vec4 v = viewMatrix * vec4( spot.xyz, 1.0 ); v.xy += position.xy * spot.w * ( 1.0 + d * 0.004 ); v.z += 0.6; gl_Position = projectionMatrix * v; }`,
    fragment: 'varying vec2 q; varying vec3 c; void main() { float r = length( q ); gl_FragColor = vec4( c * ( exp( -r * r * 60.0 ) * 1.6 + 0.20 * exp( -r * 5.0 ) + 0.05 * exp( -r * 2.2 ) ) * smoothstep( 1.0, 0.6, r ), 1.0 ); }', more: ADD }))
  m.renderOrder = 2e5; return m
}
/** Yellow arrows round the outside of the tight bends, running the way to go. */
function arrows() {
  const at: [number, number, number][] = []
  for (let i = 0; i < N; i++) if (Math.abs(K[i]) > 1 / 95 && Math.round(i * DOT) % 7 === 0) at.push([i, -Math.sign(K[i]), Math.sign(K[i])])
  // right beside the camera they are small, or one would cover half the picture
  const g = new THREE.PlaneGeometry(2.2, 0.97), way = new Float32Array(at.length * 2), m = new THREE.InstancedMesh(g, paint({ vertex: `attribute vec2 way; varying vec3 w; varying vec2 u, q; void main() { vec3 m = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz; w = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz; w = mix( m, w, smoothstep( 3.5, 11.0, distance( m, cameraPosition ) ) ); u = uv; q = way; ${VIEW} }`,
    fragment: `varying vec3 w; varying vec2 u, q; void main() { vec2 p = u; p.x = q.x > 0.0 ? 1.0 - p.x : p.x; float x = p.x * 2.26 - abs( p.y - 0.5 ) * 0.9, on = step( 0.28, fract( x * 0.62 ) ) * step( fract( x * 0.62 ), 0.78 ), edge = step( 0.06, p.y ) * step( p.y, 0.94 ), run = 0.42 + 0.75 * smoothstep( 0.55, 1.0, sin( q.y * 0.55 - t * 7.0 ) * 0.5 + 0.5 );
      gl_FragColor = vec4( gl_FrontFacing ? air( vec3( 1.0, 0.62, 0.06 ) * on * edge * run * 1.5 + 0.01, w ) : vec3( 0.01 ), 1.0 ); }`, more: { side: THREE.DoubleSide } }), at.length)
  at.forEach(([i, side, dir], k) => { way.set([dir, k * dir], k * 2); m.setMatrixAt(k, stand(i, side * (W[i] + 0.62), 1.62).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2 + side * -0.5 + (side > 0 ? 0 : 0)))) })
  g.setAttribute('way', new THREE.InstancedBufferAttribute(way, 2)); m.frustumCulled = false; return m
}

const dot = (metres: number) => wrap(LINE + Math.round(metres / DOT))
/** metres after the line where the signs hang over the road, one project each */
const OVER = [96, 560, 700, 905, 1060, 1405, 1560, 1760, 1935, 2130]
/** boards with pictures: metres after the line, side (left is 1), and how far from the wall */
const BOARDS: [number, number, number][] = [[150, 1, 7], [205, 1, 7], [500, -1, 6], [640, 1, 6], [830, -1, 7], [985, -1, 7], [1110, 1, 6], [1880, 1, 5], [2080, -1, 6], [2475, 1, 7]]
/** names in lights on both sides, between the towers */
const TUBES = [1365, 1400, 1452, 1500, 1540, 1600, 1652, 1700, 1745, 1800, 1850, 1905, 1960, 2010, 2060, 2110, 2160]
const ARCHES = [1470, 1508, 1546, 1584, 1622, 1660, 1698]

export interface Built { root: THREE.Group; floor: THREE.Object3D[]; /** not for the cars' mirrors: the cars work these out themselves */ soft: THREE.Object3D[]; /** the three lamps of the start */ lights: { value: THREE.Vector4 } }
export function build(s: Sheets): Built {
  const root = new THREE.Group(), heap = new Heap(), words = new Cards(), shots = new Cards(), lamps: Parameters<typeof halos>[0] = [], white = new THREE.Color(1, 1, 1)
  const amber = new THREE.Color(1.0, 0.56, 0.22), at = new THREE.Vector3(), bend = (m: THREE.Matrix4, x: number, y: number, z: number) => at.set(x, y, z).applyMatrix4(m).clone()
  // lamps, every so many metres, left and right in turn
  for (let j = 0; j * LAMP < LONG; j++) {
    const i = Math.round((j * LAMP) / DOT); if (i >= N || inTunnel(i, 6)) continue
    const side = j % 2 ? -1 : 1, m = stand(i, side * (W[i] + 0.25)), z = side // to the right is +z, so a lamp on the left reaches that way
    heap.box(m, 0.16, HEAD + 0.4, 0.16, 0, (HEAD + 0.4) / 2, 0, '#5a6068'); heap.box(m, 0.10, 0.10, 2.7, 0, HEAD + 0.35, z * 1.3, '#5a6068'); heap.box(m, 0.34, 0.12, 1.0, 0, HEAD + 0.24, z * 2.4, '#ffc98a', 2.6)
    lamps.push({ p: bend(m, 0, HEAD + 0.1, z * 2.4), c: amber, r: 4.6 })
  }
  // legs under it
  for (let i = 0; i < N; i += Math.round(38 / DOT)) { if (Y[i] > 8 && !inTunnel(i, 20)) { const m = stand(i, 0); heap.add(new THREE.CylinderGeometry(1.0, 1.15, 26, 10).translate(0, -15.2, 0), m, '#6b6a68'); heap.box(m, 1.6, 1.3, W[i] * 1.5, 0, -2.9, 0, '#6b6a68') } }
  const gantry = (i: number, h: number) => { const m = stand(i, 0), w = W[i] + 0.7; for (const z of [-w, w]) heap.box(m, 0.42, h + 0.6, 0.42, 0, (h + 0.6) / 2, z, '#747b84'); for (const y of [h, h + 1.1]) heap.box(m, 0.22, 0.22, w * 2, 0, y, 0, '#747b84'); for (let k = -5; k <= 5; k++) heap.box(m, 0.12, 1.5, 0.12, 0, h + 0.55, (k / 5) * w * 0.92, '#747b84', 0, new THREE.Euler(k % 2 ? 0.75 : -0.75, 0, 0)); return m }
  OVER.forEach((s_, k) => {
    const i = dot(s_), m = gantry(i, 7.1), wide = 12.6, high = (wide * 224) / 1024, r = s.road[k % s.road.length]; heap.box(m, 0.16, high + 0.2, wide + 0.2, -0.32, 7.7, 0, '#22262c'); words.add(m, wide, high, -0.46, 7.7, 0, r, 0.95); words.add(m, wide, high, -0.20, 7.7, 0, r, 0.4, Math.PI)
    for (const z of [-4, 0, 4]) lamps.push({ p: bend(m, -1.6, 9.5, z), c: white.clone().multiplyScalar(0.25), r: 1.6 }); shed(wrap(i - 9), new THREE.Color(0.30, 0.42, 0.75), 0.55, 7)
  })
  // the start: a bridge of lamps with his name on it
  { const i = wrap(LINE + 4), m = gantry(i, 7.6), w = W[i]; heap.box(m, 0.5, 1.7, w * 1.7, -0.2, 8.3, 0, '#0c0d11'); words.add(m, w * 1.62, (w * 1.62 * 150) / S2, -0.5, 8.35, 0, s.top, 1.5); shed(wrap(LINE - 6), new THREE.Color(1, 0.85, 0.6), 0.8, 9) }
  BOARDS.forEach(([s_, side, off], k) => {
    const shot = s.shots[k % Math.max(1, s.shots.length)]; if (!shot) return
    const i = dot(s_), turn = side * -0.42, m = stand(i, side * (W[i] + off), 0, turn), w = 14.6, h = (w * 512) / 682, y = 8.6
    heap.box(m, 0.4, h + 0.5, w + 0.5, 0.28, y, 0, '#15171c'); heap.box(m, 0.6, 24, 0.6, 0.7, y - 11, -2.6, '#4a4e55'); heap.box(m, 0.6, 24, 0.6, 0.7, y - 11, 2.6, '#4a4e55'); shots.add(m, w, h, 0, y, 0, shot.at, 0.92)
    // whoever sees it from behind reads the name, on a frame with struts and a row of lamps under it
    { const p = projects.findIndex((q) => q.id === shot.id), hb = (w * 0.9 * 224) / 1024, steel = '#5b626c'; if (p >= 0 && p < s.road.length) words.add(m, w * 0.9, hb, 1.02, y + 0.8, 0, s.road[p], 0.62, Math.PI); heap.box(m, 0.06, hb + 0.3, w * 0.9 + 0.3, 0.97, y + 0.8, 0, '#22262c')
      for (const q of [-1, 1]) { heap.box(m, 0.14, 0.14, w + 0.3, 0.6, y + q * h * 0.47, 0, steel); heap.box(m, 0.14, h, 0.14, 0.6, y, q * w * 0.49, steel); heap.box(m, 0.10, Math.hypot(h, w / 2) * 0.94, 0.10, 0.62, y, (q * w) / 4, steel, 0, new THREE.Euler(q * Math.atan2(w / 2, h), 0, 0)) }
      heap.box(m, 1.1, 0.06, w * 0.9, 1.3, y - h * 0.40, 0, '#2c3036'); for (const q of [-4, 0, 4]) { heap.box(m, 0.12, 0.10, 0.9, 1.5, y - h * 0.36, q, '#fff0d8', 2.2); lamps.push({ p: bend(m, 1.7, y - h * 0.32, q), c: white.clone().multiplyScalar(0.18), r: 1.6 }) } }
    const c = new THREE.Color(NEON[k % NEON.length]); for (const q of [-1, 1]) { heap.box(m, 0.12, 0.12, w + 0.7, -0.02, y + (q * (h + 0.5)) / 2, 0, NEON[k % NEON.length], 1.8); heap.box(m, 0.12, h + 0.6, 0.12, -0.02, y, (q * (w + 0.6)) / 2, NEON[k % NEON.length], 1.8) }
    shed(wrap(i - 8), c.lerp(white, 0.55), 0.6, 11)
  })
  TUBES.forEach((s_, k) => {
    const i = dot(s_); if (inTunnel(i, 5)) return
    const side = k % 2 ? 1 : -1, r = s.tube[k % s.tube.length], h = 9.2, w = (h * (r[2] - r[0])) / (r[3] - r[1]), m = stand(i, side * (W[i] - 0.95)), y = 9.7, c = new THREE.Color(NEON[(k % s.tube.length) % NEON.length])
    heap.box(m, 0.22, 15.6, 0.22, 0.25, 7.0, -side * 1.75, '#3c4047'); for (const q of [6.2, 9.7, 13.2]) heap.box(m, 0.10, 0.10, 1.75, 0.25, q, -side * 0.9, '#3c4047'); heap.box(m, 0.26, h, w, 0.16, y, 0, '#0b0b10'); words.add(m, w, h, 0, y, 0, r, 1.75); words.add(m, w, h, 0.31, y, 0, r, 1.2, Math.PI); lamps.push({ p: bend(m, -0.5, y, 0), c: c.clone().multiplyScalar(0.55), r: 7 }); shed(i, c, 0.85, 8)
  })
  ARCHES.forEach((s_, k) => {
    const i = dot(s_), m = stand(i, 0), w = W[i] + 0.55, c = new THREE.Color().lerpColors(new THREE.Color('#ff1f6a'), new THREE.Color('#1fb4ff'), k / (ARCHES.length - 1)), hex = `#${c.getHexString()}`
    const pts: THREE.Vector3[] = []; for (let a = 0; a <= 24; a++) { const b = (a / 24) * Math.PI, q = Math.cos(b), u = Math.sin(b); pts.push(new THREE.Vector3(0, 0.9 + 9.4 * Math.pow(u, 0.42), Math.sign(q) * Math.pow(Math.abs(q), 0.42) * w)) }
    heap.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.11, 6), m, hex, 2.6); heap.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.22, 5).translate(0.24, 0.05, 0), m, '#202329')
    shed(i, c, 0.8, 9); for (const z of [-w, w]) lamps.push({ p: bend(m, 0, 6, z * 0.97), c: c.clone().multiplyScalar(0.35), r: 6 })
  })
  // round the outside of the bends the names stand where everybody looks: on the screens (side.ts), turned to whoever comes in
  BENDS.forEach((b, k) => { for (const [q, u] of [0.30, 0.62].entries()) { const i = wrap(b.from + Math.round(b.n * u)); if (inTunnel(i, 14)) continue; const m = stand(i, b.side * (W[i] + 0.55), 0, b.side * -1.02), r = s.road[(k * 2 + q + 3) % s.road.length], w = 8.2, h = (w * 224) / 1024; heap.box(m, 0.12, h + 0.24, w + 0.24, 0.10, 3.15, 0, '#101217'); words.add(m, w, h, 0, 3.15, 0, r, 1.0) } })
  hang((...a) => { heap.box(...a) }, stand, (p, c, r) => { lamps.push({ p: p.clone(), c, r }) })
  // the rings of the tunnel
  for (const [q, back] of [[TUNNEL[0], -1], [TUNNEL[1], 1]] as const) {
    const m = stand(q, 0, 0), w = W[q]; for (const z of [-1, 1]) heap.box(m, 1.6, 11, 3.2, back * 0.2, 3.6, z * (w + 2.2), '#6e6c68'); heap.box(m, 1.6, 2.6, w * 2 + 7.6, back * 0.2, 9.0, 0, '#6e6c68')
    const pts: THREE.Vector3[] = []; for (let a = 0; a <= 20; a++) { const b = (a / 20) * Math.PI; pts.push(new THREE.Vector3(back * 1.05, 3.4 + Math.sin(b) * 3.75, Math.cos(b) * (w + 0.35))) } pts.unshift(new THREE.Vector3(back * 1.05, 0.9, w + 0.35)); pts.push(new THREE.Vector3(back * 1.05, 0.9, -w - 0.35))
    heap.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.13, 6), m, '#ffb25e', 2.6); shed(q, amber, 0.6, 10)
  }
  const lights = { value: new THREE.Vector4() }
  // the lamps of the start: three red, then all green
  { const i = wrap(LINE + 4), m = stand(i, 0), g = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [], n: number[] = []; for (let k = 0; k < 3; k++) { const z = (k - 1) * 2.1; heap.box(m, 0.4, 1.7, 1.7, -0.3, 6.35, z, '#0c0d11'); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { bend(m, -0.55, 6.35 + b * 1.6, z + a * 1.6); pos.push(at.x, at.y, at.z); uv.push(a, b); n.push(k) } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('n', new THREE.Float32BufferAttribute(n, 1))
    const q = new THREE.Mesh(g, paint({ uniforms: { uOn: lights }, vertex: `attribute float n; uniform vec4 uOn; varying vec2 u; varying vec3 w, c; void main() { w = position; u = uv; float on = n < 0.5 ? uOn.x : n < 1.5 ? uOn.y : uOn.z; c = mix( vec3( 1.0, 0.05, 0.03 ) * ( 0.05 + 3.0 * on ), vec3( 0.1, 1.0, 0.35 ) * 2.6, uOn.w ); ${VIEW} }`, fragment: 'varying vec2 u; varying vec3 w, c; void main() { float r = length( u ) * 1.6; gl_FragColor = vec4( c * ( smoothstep( 0.68, 0.6, r ) + 0.16 * exp( -r * 2.4 ) * smoothstep( 1.6, 1.0, r ) ), 1.0 ); }', more: { ...ADD, side: THREE.DoubleSide } })); q.renderOrder = 2e5; root.add(q) }

  // what the arrows and the wall lights shed is in the walls' own shader; the rest is known now, so the road can be laid
  const r = road(), w = walls(), sea = water(), all: THREE.Object3D[] = [r, w, ...tunnel(), heap.mesh(), words.mesh(s.words), shots.mesh(s.pictures), arrows(), screens(), crowd(), ramps(), sea, dome()]
  for (const o of all) { o.frustumCulled = false; o.matrixAutoUpdate = false }
  r.renderOrder = 6; w.renderOrder = 4; const soft = halos(lamps); root.add(...all, soft)
  return { root, floor: [r, sea], soft: [soft], lights }
}
const S2 = 2048

/** The harbour: black, and full of the lights of the other shore. */
function water() {
  const g = new THREE.PlaneGeometry(9000, 6000).rotateX(-Math.PI / 2).translate(-600, 0.9, -300)
  const m = new THREE.Mesh(g, paint({ vertex: `varying vec3 w; void main() { w = position; ${VIEW} }`, fragment: `varying vec3 w; ${WET}
    void main() { vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec2 q = w.xz; vec2 r = ( vec2( ns( q * 0.16 + t * 0.5 ), ns( q.yx * 0.16 - t * 0.45 ) ) - 0.5 ) * 0.13 + ( vec2( ns( q * 0.9 + t ), ns( q.yx * 0.9 - t ) ) - 0.5 ) * 0.09 * smoothstep( 500.0, 60.0, dist );
      vec3 n = normalize( vec3( r.x, 1.0, r.y ) ), R = reflect( -E, n ); R.y = max( R.y, 0.01 ); float f = 0.02 + 0.98 * pow( max( 1.0 - max( dot( n, E ), 0.0 ), 0.0 ), 5.0 );
      vec3 c = vec3( 0.004, 0.009, 0.014 ) + wet( w, normalize( R ), 900.0, 2.6 ) * min( f * 1.1, 0.8 ); gl_FragColor = vec4( air( c, w ), 1.0 ); }` }))
  m.renderOrder = 9e4; return m
}
function dome() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(9000, 24, 14), paint({ vertex: `varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * viewMatrix * vec4( position + cameraPosition, 1.0 ); gl_Position = p.xyww; }`, fragment: `varying vec3 d;
    void main() { vec3 e = normalize( d ); vec2 p = e.xz / ( max( e.y, 0.0 ) + 0.16 ); float n = ns( p * 1.3 + t * 0.012 ) * 0.6 + ns( p * 3.1 - t * 0.02 ) * 0.4; vec3 c = haze( e ) * ( 0.62 + 0.85 * n * smoothstep( 0.02, 0.4, e.y ) + 0.3 * smoothstep( 0.25, 0.0, e.y ) ); gl_FragColor = vec4( c, 1.0 ); }`, more: { side: THREE.BackSide, depthWrite: false } }))
  m.renderOrder = 1e5; return m
}
export { AIR, UP, UPWARDS }
