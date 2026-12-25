import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { breath } from './breath'
import type { Engine } from './engine'
import type { Ground } from './people'
import { projects } from '../data/content'
import { sign } from './signs'
import { BUSY, PIECES, Switches } from './switches.ts'
import { buzz } from './shopsounds.ts'
import * as sound from './sound'
import { beenAway } from './stands'

/**
 * A shopping street on Hong Kong Island at night, after rain. It runs along x: trams in the middle,
 * a lane each side of them, a pavement and a wall of old buildings on both sides. +z is the side he walks on.
 *
 * Nothing here is lit by lamps of three's. Every sign, shop and street lamp puts its colour into a
 * coarse box of light (one point a metre), and all the shaders read their light from that box.
 */

export type C = CanvasRenderingContext2D
export type Cell = [number, number, number, number]
export type Three = [number, number, number]
export const SONG = '"StationSong", "Noto Serif TC", "PMingLiU", serif', SANS = '"StationSans", sans-serif'
const RED = '#ff3b30', GREEN = '#2dff9a', BLUE = '#3aa0ff', PINK = '#ff4fa3', GOLD = '#ffb52e', WHITE = '#ffe9cf', CYAN = '#4fe9ff'
const FRONT = 10.4
export const KERB = 6.4, UP = 0.12
/** where people cross and where the trams stop: the same places as in traffic.ts */
const CROSS = -12, TRAM = 10
/** the hole in the pavement where the stairs go down to the trains */
const HOLE = { x0: -28.4, x1: -23.2, z0: 6.95, z1: 8.75 }

export function dice(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
}
const known = new Map<string, Three>()
/** A colour as light, not as a screen number. */
export function hue(c: string, k = 1): Three {
  let v = known.get(c)
  if (!v) known.set(c, (v = new THREE.Color(c).toArray() as Three))
  return [v[0] * k, v[1] * k, v[2] * k]
}
export { breath }

// ---------------------------------------------------------------- shapes

/** Collects boxes and planes into one large mesh. Buffers that double are many times quicker than merging thousands of small geometries. */
export class Bag {
  p = new Float32Array(3 * 4096); n = new Int8Array(3 * 4096); c = new Float32Array(3 * 4096); u = new Float32Array(2 * 4096); k = new Float32Array(4 * 4096)
  i = new Uint32Array(8192)
  v = 0
  m = 0
  private room(v: number, i: number) {
    if ((this.v + v) * 3 > this.p.length) {
      const grow = <T extends Float32Array | Int8Array>(a: T) => { const b = new (a.constructor as new (n: number) => T)(a.length * 2); b.set(a); return b }
      this.p = grow(this.p); this.n = grow(this.n); this.c = grow(this.c); this.u = grow(this.u); this.k = grow(this.k)
    }
    if (this.m + i > this.i.length) { const b = new Uint32Array(this.i.length * 2); b.set(this.i); this.i = b }
  }
  private put(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: Three, u: number, v: number, k: number, a: number, b: number, d: number) {
    const i = this.v++
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z
    this.n[i * 3] = nx * 127; this.n[i * 3 + 1] = ny * 127; this.n[i * 3 + 2] = nz * 127
    this.c[i * 3] = c[0]; this.c[i * 3 + 1] = c[1]; this.c[i * 3 + 2] = c[2]
    this.u[i * 2] = u; this.u[i * 2 + 1] = v
    this.k[i * 4] = k; this.k[i * 4 + 1] = a; this.k[i * 4 + 2] = b; this.k[i * 4 + 3] = d
  }
  /** Four corners, anticlockwise from the bottom left as you look at it. The last four numbers mean what the shader takes them to mean. */
  quad(a: Three, b: Three, c: Three, d: Three, n: Three, col: Three, kind = 0, k1 = 0, k2 = 0, k3 = 0, uv: Cell = [0, 0, 1, 1], low: Three = col) {
    this.room(4, 6)
    const o = this.v, [nx, ny, nz] = n
    this.put(...a, nx, ny, nz, low, uv[0], uv[1], kind, k1, k2, k3)
    this.put(...b, nx, ny, nz, low, uv[2], uv[1], kind, k1, k2, k3)
    this.put(...c, nx, ny, nz, col, uv[2], uv[3], kind, k1, k2, k3)
    this.put(...d, nx, ny, nz, col, uv[0], uv[3], kind, k1, k2, k3)
    const i = this.i, m = this.m
    i[m] = o; i[m + 1] = o + 1; i[m + 2] = o + 2; i[m + 3] = o; i[m + 4] = o + 2; i[m + 5] = o + 3
    this.m += 6
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: Three, kind = 0, k1 = 0, k2 = 1, uv: Cell = [0, 0, 1, 1]) {
    const X = w / 2, Y = h / 2, Z = d / 2
    this.quad([x - X, y - Y, z + Z], [x + X, y - Y, z + Z], [x + X, y + Y, z + Z], [x - X, y + Y, z + Z], [0, 0, 1], c, kind, k1, k2, 0, uv)
    this.quad([x + X, y - Y, z - Z], [x - X, y - Y, z - Z], [x - X, y + Y, z - Z], [x + X, y + Y, z - Z], [0, 0, -1], c, kind, k1, k2, 0, uv)
    this.quad([x + X, y - Y, z + Z], [x + X, y - Y, z - Z], [x + X, y + Y, z - Z], [x + X, y + Y, z + Z], [1, 0, 0], c, kind, k1, k2, 0, uv)
    this.quad([x - X, y - Y, z - Z], [x - X, y - Y, z + Z], [x - X, y + Y, z + Z], [x - X, y + Y, z - Z], [-1, 0, 0], c, kind, k1, k2, 0, uv)
    this.quad([x - X, y + Y, z + Z], [x + X, y + Y, z + Z], [x + X, y + Y, z - Z], [x - X, y + Y, z - Z], [0, 1, 0], c, kind, k1, k2, 0, uv)
    this.quad([x - X, y - Y, z - Z], [x + X, y - Y, z - Z], [x + X, y - Y, z + Z], [x - X, y - Y, z + Z], [0, -1, 0], c, kind, k1, k2, 0, uv)
  }
  /** A pipe or pole between two points. Its ends are open unless they are asked for. */
  rod(a: Three, b: Three, r: number, c: Three, sides = 5, kind = 0, k1 = 0, r2 = r, k2 = 1) {
    const d: Three = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1
    const t = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [0, 1, 0]
    let e: Three = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]]
    const q = Math.hypot(...e); e = [e[0] / q, e[1] / q, e[2] / q]
    const f: Three = [(d[1] * e[2] - d[2] * e[1]) / l, (d[2] * e[0] - d[0] * e[2]) / l, (d[0] * e[1] - d[1] * e[0]) / l]
    this.room(sides * 2, sides * 6)
    const o = this.v
    for (let i = 0; i < sides; i++) {
      const h = (i / sides) * Math.PI * 2, x = Math.cos(h), y = Math.sin(h), n: Three = [e[0] * x + f[0] * y, e[1] * x + f[1] * y, e[2] * x + f[2] * y]
      this.put(a[0] + n[0] * r, a[1] + n[1] * r, a[2] + n[2] * r, ...n, c, i / sides, 0, kind, k1, k2, 0)
      this.put(b[0] + n[0] * r2, b[1] + n[1] * r2, b[2] + n[2] * r2, ...n, c, i / sides, l, kind, k1, k2, 0)
      const j = (i + 1) % sides, m = this.m
      this.i[m] = o + i * 2; this.i[m + 1] = o + j * 2; this.i[m + 2] = o + j * 2 + 1; this.i[m + 3] = o + i * 2; this.i[m + 4] = o + j * 2 + 1; this.i[m + 5] = o + i * 2 + 1
      this.m += 6
    }
  }
  /** A finished shape, put somewhere, each point with a colour and a kind. */
  shape(g: THREE.BufferGeometry, look: (i: number) => [Three, number], glow = 1) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), idx = g.index!
    this.room(p.count, idx.count)
    while ((this.v + p.count) * 3 > this.p.length || this.m + idx.count > this.i.length) this.room(p.count, idx.count)
    const o = this.v
    for (let i = 0; i < p.count; i++) { const [c, kind] = look(i); this.put(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), c, 0, 0, kind, 0, glow, 0) }
    for (let i = 0; i < idx.count; i++) this.i[this.m + i] = o + idx.getX(i)
    this.m += idx.count
  }
  mesh(m: THREE.Material) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.v * 3), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, this.v * 3), 3, true))
    g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.v * 3), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(this.u.slice(0, this.v * 2), 2))
    g.setAttribute('look', new THREE.BufferAttribute(this.k.slice(0, this.v * 4), 4))
    g.setIndex(new THREE.BufferAttribute(this.i.slice(0, this.m), 1))
    g.computeBoundingSphere()
    return new THREE.Mesh(g, m)
  }
}

// ---------------------------------------------------------------- the box of light

const BOX = { x: -64, y: 0, z: -14, w: 128, h: 32, d: 28 }
type Light = [number, number, number, Three, number, number]
export class Glow {
  private rgb = new Float32Array(BOX.w * BOX.h * BOX.d * 3)
  private way = new Float32Array(BOX.w * BOX.h * BOX.d * 3)
  /** the light of the signs apart from the rest, because signs can go out */
  private signs: Float32Array | null = null
  private box: THREE.Data3DTexture | null = null
  add(x: number, y: number, z: number, c: Three, k: number, reach = 9) { this.pour(this.rgb, x, y, z, c, k, reach) }
  sign(x: number, y: number, z: number, c: Three, k: number, reach = 9) { this.pour((this.signs ??= new Float32Array(this.rgb.length)), x, y, z, c, k, reach) }
  /** the light of one sign alone, and from which metre of the street to which it reaches */
  alone(lights: Light[]) {
    const own = new Float32Array(this.rgb.length); for (const [x, y, z, c, k, reach] of lights) this.pour(own, x, y, z, c, k, reach, false)
    return { own, x0: Math.max(0, Math.floor(Math.min(...lights.map((l) => l[0] - l[5])) - BOX.x)), x1: Math.min(BOX.w, Math.ceil(Math.max(...lights.map((l) => l[0] + l[5])) - BOX.x) + 1) }
  }
  /** Work out columns x0 to x1 again: signs beyond `front` are dark, and of each in `less` only the share `on` is left. */
  again(x0: number, x1: number, front: number, less: { own: Float32Array; on: number }[]) {
    const a = this.box?.image.data as Uint16Array | undefined, H = THREE.DataUtils.toHalfFloat, S = this.signs; if (!a || !S) return
    for (let i = Math.max(0, x0); i < Math.min(BOX.w, x1); i++) {
      const lit = Math.min(1, Math.max(0, (front - (BOX.x + i + 0.5)) / 5))
      for (let j = 0; j < BOX.h * BOX.d; j++) { const o = j * BOX.w + i; for (let q = 0; q < 3; q++) { const n = o * 3 + q; let v = S[n]; if (v) for (const l of less) v -= l.own[n] * (1 - l.on); a[o * 4 + q] = H(Math.min(60, Math.max(0, this.rgb[n] + v * lit))) } }
    }
    this.box!.needsUpdate = true
  }
  private pour(to: Float32Array, x: number, y: number, z: number, c: Three, k: number, reach: number, way = true) {
    const lum = (c[0] + c[1] + c[2]) / 3 + 0.02, R = reach * reach
    const x0 = Math.max(0, Math.floor(x - reach - BOX.x)), x1 = Math.min(BOX.w - 1, Math.ceil(x + reach - BOX.x))
    const y0 = Math.max(0, Math.floor(y - reach)), y1 = Math.min(BOX.h - 1, Math.ceil(y + reach))
    const z0 = Math.max(0, Math.floor(z - reach - BOX.z)), z1 = Math.min(BOX.d - 1, Math.ceil(z + reach - BOX.z))
    for (let k_ = z0; k_ <= z1; k_++) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const dx = x - (BOX.x + i + 0.5), dy = y - (j + 0.5), dz = z - (BOX.z + k_ + 0.5), q = dx * dx + dy * dy + dz * dz
      if (q > R) continue
      const e = 1 - q / R, l = (k * e * e) / (1 + q * 0.62), o = ((k_ * BOX.h + j) * BOX.w + i) * 3, s = (l * lum) / Math.sqrt(q + 0.3)
      to[o] += c[0] * l; to[o + 1] += c[1] * l; to[o + 2] += c[2] * l; if (!way) continue
      this.way[o] += dx * s; this.way[o + 1] += dy * s; this.way[o + 2] += dz * s
    }
  }
  textures() {
    const H = THREE.DataUtils.toHalfFloat, n = BOX.w * BOX.h * BOX.d, one = H(1)
    const pack = (f: (i: number, o: Uint16Array) => void) => {
      const a = new Uint16Array(n * 4)
      for (let i = 0; i < n; i++) { f(i, a); a[i * 4 + 3] = one }
      const t = new THREE.Data3DTexture(a, BOX.w, BOX.h, BOX.d)
      t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter
      t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true
      return t
    }
    const { way, signs } = this, rgb = signs ? this.rgb.map((v, i) => v + signs[i]) : this.rgb
    return [
      this.box = pack((i, a) => { for (let q = 0; q < 3; q++) a[i * 4 + q] = H(Math.min(60, rgb[i * 3 + q])) }),
      // which way most of it comes from, and how much of it agrees
      pack((i, a) => { const l = (rgb[i * 3] + rgb[i * 3 + 1] + rgb[i * 3 + 2]) / 3 + 1e-4; for (let q = 0; q < 3; q++) a[i * 4 + q] = H(Math.max(-1, Math.min(1, way[i * 3 + q] / l))) }),
    ]
  }
}

// ---------------------------------------------------------------- shaders

export const NOISE = `
  float h1( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float h0( float x ) { return fract( sin( x * 91.17 ) * 4375.85 ); }
  float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }`
/** Light from the box, and the wet air that everything far away is seen through. */
export const LIGHT = `
  precision highp sampler3D;
  uniform sampler3D uGlow, uWay; uniform float t;
  vec3 lit( vec3 p ) { vec3 g = texture( uGlow, ( p - vec3( ${BOX.x}.0, 0.0, ${BOX.z}.0 ) ) / vec3( ${BOX.w}.0, ${BOX.h}.0, ${BOX.d}.0 ) ).rgb; return mix( vec3( dot( g, vec3( 0.34 ) ) ), g, 0.82 ); }
  vec3 way( vec3 p ) { return texture( uWay, ( p - vec3( ${BOX.x}.0, 0.0, ${BOX.z}.0 ) ) / vec3( ${BOX.w}.0, ${BOX.h}.0, ${BOX.d}.0 ) ).rgb; }
  const vec3 NIGHT = vec3( 0.017, 0.016, 0.027 );
  vec3 haze( float y ) { return mix( vec3( 0.056, 0.035, 0.045 ), vec3( 0.019, 0.016, 0.030 ), smoothstep( 0.0, 40.0, y ) ); }
  vec3 air( vec3 c, vec3 p ) {
    float d = distance( p, cameraPosition ), f = 1.0 - exp( -pow( d * 0.0125, 1.5 ) );
    vec3 a = lit( mix( cameraPosition, p, 0.38 ) ) + lit( mix( cameraPosition, p, 0.74 ) );
    return mix( c, haze( p.y ) + a * 0.012, f ) + a * 0.0011 * min( d, 34.0 ) * 0.5;
  }
  // what stands across the street, as a blur of its lights: for glass and other shiny things
  vec3 across( vec3 p, vec3 r ) {
    float k = ( ( r.z > 0.0 ? 9.6 : -9.6 ) - p.z ) / ( abs( r.z ) < 0.001 ? 0.001 : r.z );
    vec3 q = p + r * clamp( k, 0.0, 40.0 );
    return lit( q ) * step( 0.0, k ) * exp( -max( q.y - 14.0, 0.0 ) * 0.1 );
  }`
const PLACE = 'varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k; attribute vec4 look; attribute vec3 color;'
export const SEEN = 'varying vec3 w; varying vec3 n; varying vec3 c; varying vec2 u; flat varying vec4 k;'

/** Kinds of surface. */
export const PLASTER = 1, TILES = 2, SHUTTER = 3, METAL = 4, COOLER = 5, CLOTH = 6, ROOM = 7, GOODS = 8, LAMP = 9, BAMBOO = 10, AWNING = 11, STACK = 12, CARTON = 13, GOLDEN = 14, WHITE_TILE = 15

export const SOLID_V = `${PLACE} uniform float t;
  void main() {
    vec3 p = position;
    if ( abs( look.x - ${CLOTH}.0 ) < 0.5 ) { float s = ( 1.0 - uv.y ); p.z += ( sin( t * 1.1 + look.y * 6.3 + p.x * 1.7 ) + 0.5 * sin( t * 2.3 + look.y * 11.0 ) ) * 0.07 * s; p.x += sin( t * 0.8 + look.y * 9.0 ) * 0.03 * s; }
    w = ( modelMatrix * vec4( p, 1.0 ) ).xyz; n = normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
  }`
export const SOLID_F = `${SEEN} ${LIGHT} ${NOISE}
  void main() {
    vec3 V = normalize( cameraPosition - w ), N = normalize( n ); if ( dot( N, V ) < 0.0 ) N = -N;
    int kind = int( k.x + 0.5 ); vec3 a = c; float gloss = 0.05, d = distance( w, cameraPosition ), near = 1.0 - smoothstep( 14.0, 40.0, d );
    if ( kind == ${LAMP} ) { gl_FragColor = vec4( air( c, w ), 1.0 ); return; }
    vec2 q = abs( n.z ) > 0.5 ? w.xy : abs( n.x ) > 0.5 ? w.zy : w.xz;
    if ( kind == ${PLASTER} || kind == ${TILES} ) {
      // years of rain: streaks down from every ledge, patches of new paint, soot near the ground
      float run = ns( vec2( q.x * 1.5, q.y * 0.13 ) + k.y ) * 0.7 + ns( vec2( q.x * 6.0, q.y * 0.3 ) + k.y ) * 0.3, spot = ns( q * 0.55 + k.y * 3.0 ) * 0.46 + ns( q * 2.1 + k.y ) * 0.32 + ns( q * 8.0 ) * 0.22, fine = ns( q * 21.0 ) * 0.5 + ns( q * 67.0 ) * 0.5;
      a *= mix( 1.0, 0.5, smoothstep( 0.45, 0.85, run ) ) * mix( 0.6, 1.22, spot ) * mix( 1.0, 0.62 + 0.76 * fine, near );
      a = mix( a, a * vec3( 0.55, 0.42, 0.3 ), smoothstep( 0.74, 0.92, ns( q * vec2( 1.3, 0.5 ) + 40.0 + k.y ) ) * 0.7 );
      if ( kind == ${PLASTER} ) a *= 1.0 - 0.2 * smoothstep( 0.66, 0.70, spot ) + 0.22 * smoothstep( 0.30, 0.27, spot );
      if ( kind == ${TILES} ) {
        vec2 g = q / vec2( 0.095, 0.045 ), f = abs( fract( g ) - 0.5 ), px = fwidth( g );
        float s = 1.0 - smoothstep( 0.15, 0.7, max( px.x, px.y ) );
        a *= mix( 1.0, ( 0.8 + 0.42 * h1( floor( g ) ) ) * ( 1.0 - 0.5 * max( smoothstep( 0.44 - px.x, 0.5, f.x ), smoothstep( 0.4 - px.y, 0.5, f.y ) ) ), s ); gloss = 0.22;
      }
    } else if ( kind == ${SHUTTER} ) {
      float s = fract( w.y / 0.085 ), px = fwidth( w.y / 0.085 );
      float rib = mix( 0.5 + 0.5 * sin( s * 6.283 ), 0.5, smoothstep( 0.2, 0.7, px ) );
      N = normalize( N + vec3( 0.0, ( rib - 0.5 ) * 1.1 * ( 1.0 - smoothstep( 0.2, 0.7, px ) ), 0.0 ) );
      a *= ( 0.6 + 0.5 * rib ) * mix( 0.6, 1.1, ns( w.xy * vec2( 2.0, 0.5 ) + k.y ) ); a = mix( a, vec3( 0.09, 0.05, 0.03 ), smoothstep( 0.7, 0.9, ns( w.xy * vec2( 5.0, 1.1 ) + k.y ) ) * 0.5 ); gloss = 0.4;
    } else if ( kind == ${METAL} ) gloss = 0.7;
    else if ( kind == ${COOLER} ) {
      if ( abs( n.z ) > 0.5 ) {
        vec2 f = ( u - vec2( 0.36, 0.5 ) ) * vec2( k.y, 1.0 ); float r = length( f ), px = fwidth( r );
        a *= mix( 1.0, 0.25 + 0.3 * step( 0.5, fract( r * 16.0 ) ) * near, smoothstep( 0.42 + px, 0.42 - px, r ) );
        a *= mix( 1.0, 0.62 + 0.38 * step( 0.4, fract( u.y * 14.0 ) ), step( 0.78, u.x ) * near );
      }
      a *= mix( 0.55, 1.05, ns( q * vec2( 9.0, 2.0 ) ) ); gloss = 0.15;
    } else if ( kind == ${BAMBOO} ) a *= mix( 0.7, 1.15, ns( vec2( u.x * 3.0, u.y * 2.2 ) ) ) * ( 1.0 - 0.35 * smoothstep( 0.93, 0.97, fract( u.y * 2.4 ) ) );
    else if ( kind == ${AWNING} ) a = mix( a, vec3( 0.62, 0.58, 0.5 ), step( 0.5, fract( u.x * k.y ) ) * k.z ) * mix( 0.5, 1.0, ns( w.xz * 3.0 ) );
    vec3 l;
    if ( kind == ${CARTON} ) { // tape along the top, a printed mark, dents at the edges
      vec2 e = min( u, 1.0 - u ); a *= mix( 0.62, 1.0, smoothstep( 0.0, 0.08, min( e.x, e.y ) ) ) * ( 0.8 + 0.3 * ns( q * vec2( 5.0, 14.0 ) + k.y ) ); a = mix( a, a * 1.5 + 0.03, step( abs( u.x - 0.5 ), 0.07 ) * step( 0.55, u.y ) );
      a *= 1.0 - 0.6 * step( abs( u.x - 0.26 ), 0.12 ) * step( abs( u.y - 0.3 ), 0.1 ) * step( 0.35, fract( u.y * 18.0 ) );
    }
    if ( kind == ${ROOM} || kind == ${GOODS} || kind == ${STACK} || kind == ${GOLDEN} || kind == ${WHITE_TILE} ) {
      if ( kind == ${WHITE_TILE} ) { vec2 g = q / vec2( 0.3, 0.15 ), f = min( fract( g ), 1.0 - fract( g ) ), px = fwidth( g ); a *= ( 0.86 + 0.2 * h1( floor( g ) ) ) * ( 1.0 - 0.45 * max( 1.0 - smoothstep( 0.012, 0.012 + px.x, f.x ), 1.0 - smoothstep( 0.024, 0.024 + px.y, f.y ) ) ); }
      if ( kind == ${GOLDEN} ) { vec3 r = reflect( -V, N ); float b = smoothstep( 0.1, 0.9, 0.5 + 0.5 * sin( r.y * 5.0 + r.x * 3.0 + w.x * 9.0 ) ); a = a * ( 0.12 + 1.3 * b * b ) + vec3( 1.0, 0.8, 0.45 ) * pow( b, 12.0 ) * 0.5; }
      if ( kind == ${STACK} ) a *= abs( n.y ) > 0.5 ? 0.9 : ( 0.45 + 0.55 * h0( floor( w.y / 0.011 ) ) ) * ( 0.8 + 0.3 * ns( q * vec2( 30.0, 160.0 ) ) );
      if ( kind == ${GOODS} ) { // shelves of things to buy, too small and too many to make one by one
        float long_ = step( 0.80, h0( k.y + 1.9 ) ); vec2 g = u / mix( vec2( 0.12, 0.38 ), vec2( 0.10, 0.96 ), long_ ); float row = floor( g.y ); g.x = g.x * ( 0.55 + 0.8 * h0( row + k.y ) ) + h0( row * 3.1 + k.y ) * 9.0;
        vec2 id = floor( g ), f = fract( g ); float s = h1( id + k.y ), s2 = h1( id * 1.7 + k.y + 5.0 ), tall = mix( 0.45, 0.72, long_ ) + mix( 0.42, 0.2, long_ ) * h0( floor( id.x / 3.0 ) + row * 7.0 + k.y );
        float set = h0( floor( id.x / 4.0 ) + row * 5.0 + k.y ); // the same thing several times over, then the next
        vec3 one = set < 0.2 ? vec3( 0.42, 0.045, 0.035 ) : set < 0.38 ? vec3( 0.62, 0.40, 0.07 ) : set < 0.6 ? vec3( 0.58, 0.54, 0.44 ) : set < 0.74 ? vec3( 0.07, 0.22, 0.09 ) : set < 0.88 ? vec3( 0.05, 0.12, 0.30 ) : vec3( 0.20, 0.10, 0.05 );
        one = mix( c * 0.6, one, k.w + 0.2 ); one *= 0.55 + 0.6 * s2;
        float form = long_ > 0.5 ? 0.0 : floor( h0( set * 7.0 + 0.3 ) * 3.0 ), half_ = form > 1.5 ? 0.33 : 0.42, neck = form > 1.5 ? smoothstep( tall * 0.62, tall * 0.74, f.y ) : 0.0; half_ = mix( half_, 0.13, neck ); // 0 packets, 1 tins, 2 bottles
        float side = abs( f.x - 0.5 ) / half_, round_ = form > 0.5 ? sqrt( max( 1.0 - side * side, 0.0 ) ) : 1.0 - 0.35 * smoothstep( 0.8, 1.0, side );
        one *= 0.30 + 0.85 * round_; if ( form > 0.5 ) one += vec3( 0.16 ) * smoothstep( 0.1, 0.0, abs( ( f.x - 0.5 ) / half_ + 0.42 ) );
        float in_ = step( 0.12, h1( id + 11.0 + k.y ) ) * step( side, 1.0 ) * step( 0.055, f.y ) * step( f.y, tall );
        float label = step( abs( f.y - tall * 0.42 ), tall * 0.2 ) * step( side, form > 0.5 ? 1.0 : 0.76 ) * step( 0.42, h0( set * 3.0 ) );
        vec3 card = mix( vec3( 0.62, 0.59, 0.50 ), one * 0.6, step( 0.55, ns( vec2( f.x * 9.0 + id.x * 5.0, f.y * 46.0 ) ) ) * step( abs( f.y - tall * 0.42 ), tall * 0.13 ) * near );
        one = mix( one, card * ( 0.35 + 0.7 * round_ ), label * 0.85 ); one = mix( one, one * 0.35 + 0.05, step( tall * 0.93, f.y ) );
        vec3 back = c * 0.12 * ( 1.0 - 0.7 * f.y );
        a = mix( back, one * ( 1.1 - 0.75 * f.y ), in_ ); a = mix( a, vec3( 0.42, 0.40, 0.36 ), step( f.y, 0.055 ) ); a = mix( a, c * 0.33, smoothstep( 24.0, 60.0, d ) );
      }
      l = vec3( 1.0, 0.95, 0.87 ) * k.z * ( 0.30 + 0.62 * smoothstep( 0.0, 2.7, w.y ) ) * ( 0.68 + 0.26 * abs( N.z ) + 0.22 * N.y ) * ( 0.72 + 0.4 * ns( q * 0.9 + 5.0 ) );
      l *= 0.86 + 0.14 * dot( N, V );
    } else {
      vec3 g = lit( w + N * 0.45 ), dir = way( w + N * 0.45 ); float m = min( length( dir ), 1.0 ); vec3 D = dir / max( m, 0.001 );
      float hit = max( dot( N, D ) * 0.72 + 0.28, 0.0 );
      l = g * mix( 0.62, hit * 1.35, m ) + NIGHT * ( 0.8 + 0.4 * N.y );
      vec3 H = normalize( D + V ); l += 0.0;
      a = a * l + g * m * pow( max( dot( N, H ), 0.0 ), 28.0 ) * gloss * 0.7 + across( w, reflect( -V, N ) ) * gloss * 0.12;
      if ( kind == ${CLOTH} ) a += c * lit( w - N * 0.6 ) * 0.25;
      gl_FragColor = vec4( air( a, w ), 1.0 ); return;
    }
    gl_FragColor = vec4( air( a * l, w ), 1.0 );
  }`

/** Windows: a room behind each lit one, with a ceiling, a back wall and a lamp, and curtains part of the way across. */
const WINDOW_F = `${SEEN} ${LIGHT} ${NOISE}
  void main() {
    float s = k.x, W = k.y, H = k.z, side = sign( w.z ), a = h0( s ), b = h0( s + 3.7 ), e = h0( s + 9.1 ), d = distance( w, cameraPosition );
    vec3 V = normalize( w - cameraPosition ), R = vec3( side > 0.0 ? -V.x : V.x, V.y, max( V.z * side, 0.02 ) );
    vec2 p = vec2( ( u.x - 0.5 ) * W, u.y * H );
    vec3 g = across( w, vec3( V.x, V.y, -V.z ) ), glass = g * ( 0.05 + 0.25 * pow( 1.0 - R.z, 3.0 ) ) + vec3( 0.004, 0.005, 0.008 ), c_ = glass;
    if ( a < k.w ) {
      vec3 warm = b < 0.5 ? vec3( 1.0, 0.66, 0.34 ) : b < 0.8 ? vec3( 0.92, 0.95, 0.88 ) : b < 0.9 ? vec3( 0.62, 0.85, 1.0 ) : vec3( 1.0, 0.45, 0.5 );
      float power = 0.32 + 0.85 * h0( s + 1.3 );
      vec3 lo = vec3( -W * 0.5 - 0.7, -0.95, -0.001 ), hi = vec3( W * 0.5 + 0.7, H + 0.42, 2.9 );
      vec3 q = ( mix( lo, hi, step( 0.0, R ) ) - vec3( p, 0.0 ) ) / R; float z = min( min( q.x, q.y ), q.z ); vec3 at = vec3( p, 0.0 ) + R * z;
      vec3 lamp = vec3( ( e - 0.5 ) * W * 0.6, H + 0.36, 1.35 );
      vec3 wall = mix( vec3( 0.78, 0.74, 0.62 ), 0.5 + 0.35 * cos( 6.283 * ( e + vec3( 0.0, 0.33, 0.67 ) ) ), 0.35 );
      float l = 0.16 + 1.5 / ( 1.0 + dot( at - lamp, at - lamp ) * 1.1 );
      vec3 in_ = wall * l;
      if ( z == q.z ) { // things against the back wall
        vec2 f = floor( at.xy * vec2( 1.7, 2.3 ) + s ); float o = h1( f );
        in_ *= mix( 1.0, 0.28 + 0.4 * h1( f + 3.0 ), step( at.y, 0.35 + 0.9 * h0( floor( at.x * 1.7 + s ) + s ) ) );
        in_ = mix( in_, vec3( 0.3, 0.5, 0.9 ) * ( 0.6 + 0.5 * ns( vec2( t * 3.0, s ) ) ), step( 0.93, b ) * step( abs( at.x ), 0.5 ) * step( abs( at.y - 0.6 ), 0.3 ) ); in_ *= 0.85 + 0.15 * o;
      } else if ( z == q.y && R.y > 0.0 ) in_ = mix( in_, vec3( 3.0 ), smoothstep( 0.30, 0.22, max( abs( at.x - lamp.x ) * 0.45, abs( at.z - lamp.z ) * 2.4 ) ) );
      c_ = in_ * warm * power * 0.85;
      float pull = h0( s + 5.5 ), open = pull < 0.25 ? 0.0 : pull < 0.75 ? 0.16 + 0.3 * e : 0.5; // shut, part drawn, or no curtain
      float x = abs( u.x - 0.5 + ( e - 0.5 ) * 0.12 );
      if ( x > open ) {
        vec3 dye = mix( vec3( 0.95, 0.86, 0.68 ), 0.55 + 0.45 * cos( 6.283 * ( h0( s + 7.7 ) + vec3( 0.0, 0.33, 0.67 ) ) ), 0.55 );
        float fold = 0.72 + 0.28 * sin( u.x * W * 34.0 + 2.0 * ns( vec2( u.x * 9.0, s ) ) );
        if ( b > 0.72 ) fold = 0.66 + 0.4 * step( 0.3, fract( u.y * H * 11.0 ) ) * ( 1.0 - smoothstep( 14.0, 30.0, d ) ) + 0.2 * smoothstep( 14.0, 30.0, d );
        c_ = dye * warm * power * fold * ( 0.30 + 0.34 * exp( -length( ( u - vec2( 0.5 + ( e - 0.5 ) * 0.4, 0.85 ) ) * vec2( W, H ) ) * 0.8 ) );
      }
      c_ += glass * 0.6;
    }
    // aluminium frames, or the old steel ones with small panes
    vec2 cells = e > 0.72 ? vec2( floor( W / 0.42 + 0.5 ), 3.0 ) : vec2( max( 2.0, floor( W / 0.8 + 0.5 ) ), 1.0 );
    vec2 f = u * cells, m = min( fract( f ), 1.0 - fract( f ) ) / cells * vec2( W, H ), px = fwidth( u * vec2( W, H ) );
    float rim = e > 0.72 ? 0.016 : 0.028, bar = max( 1.0 - smoothstep( rim, rim + px.x, m.x ), 1.0 - smoothstep( rim, rim + px.y, m.y ) );
    if ( e <= 0.72 ) bar = max( bar, ( 1.0 - smoothstep( 0.02, 0.02 + px.y, abs( u.y - 0.7 ) * H ) ) );
    vec3 metal = ( e > 0.72 ? vec3( 0.05, 0.16, 0.12 ) : vec3( 0.17, 0.17, 0.165 ) ) * ( lit( w - vec3( 0.0, 0.0, side * 0.6 ) ) + NIGHT );
    gl_FragColor = vec4( air( mix( c_, metal, bar ), w ), 1.0 );
  }`

/** A wet surface that shows the engine's mirror picture, bent by ripples and smeared where it is only damp. */
export const WET = `
  uniform sampler2D uMirror; uniform mat4 projectionMatrix;
  vec3 seen( vec3 p, vec3 N, vec3 V, float lod, float smear ) {
    vec3 r = reflect( -V, N ); r.y = max( r.y, 0.02 ); vec3 q = p + r * 7.0; q.y = -q.y;
    vec4 s = projectionMatrix * viewMatrix * vec4( q, 1.0 ); vec2 v = s.xy / s.w * 0.5 + 0.5; v.x = 1.0 - v.x; v = clamp( v, 0.004, 0.996 );
    vec3 m = vec3( 0.0 ); float all = 0.0;
    float shift = ( h1( gl_FragCoord.xy ) - 0.5 ) * smear;
    for ( int i = -4; i <= 4; i ++ ) { float g = 1.0 - 0.19 * abs( float( i ) ); m += min( textureLod( uMirror, vec2( v.x, clamp( v.y + float( i ) * smear + shift, 0.004, 0.996 ) ), lod ).rgb, vec3( 7.0 ) ) * g; all += g; }
    return m / all;
  }
  // drops still falling from signs and wires
  vec2 drops( vec2 p, float d ) {
    if ( d > 16.0 ) return vec2( 0.0 );
    vec2 i = floor( p * 1.3 ), f = fract( p * 1.3 ) - 0.5; float s = h1( i ), k = fract( t * ( 0.45 + 0.3 * s ) + s * 7.0 );
    if ( h1( i + floor( t * ( 0.45 + 0.3 * s ) + s * 7.0 ) * 0.37 ) < 0.8 ) return vec2( 0.0 );
    f -= ( vec2( h0( s * 5.0 ), h0( s * 9.0 ) ) - 0.5 ) * 0.4; float r = length( f );
    return f / max( r, 0.01 ) * sin( ( r - k * 0.42 ) * 70.0 ) * exp( -abs( r - k * 0.42 ) * 26.0 ) * ( 1.0 - k );
  }`
export const FLAT_V = 'varying vec3 w; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }'
const ROAD_F = `varying vec3 w; ${LIGHT} ${NOISE} ${WET} uniform sampler2D uArt;
  float rail( float z ) { float r = abs( abs( abs( z ) - 1.5 ) - 0.5335 ); return r; }
  float band( float x, float half_, float px ) { return 1.0 - smoothstep( half_, half_ + px, abs( x ) ); }
  void main() {
    vec3 V = normalize( cameraPosition - w ); vec2 p = w.xz; float d = distance( w, cameraPosition ), px = fwidth( p.y ), pxx = fwidth( p.x ), near = 1.0 - smoothstep( 7.0, 26.0, d );
    float grain = mix( 0.5, ns( p * 95.0 ) * 0.5 + ns( p * 41.0 ) * 0.5, near );
    float pool = smoothstep( 0.51, 0.68, ns( p * vec2( 0.26, 0.6 ) + 3.0 ) * 0.58 + ns( p * vec2( 0.9, 1.9 ) + 7.0 ) * 0.30 + ns( p * 6.0 ) * 0.12 );
    pool = max( pool, smoothstep( 5.5, 6.15, abs( p.y ) ) * smoothstep( 0.2, 0.5, ns( vec2( p.x * 0.35, 2.0 ) ) ) );
    vec3 a = vec3( 0.050, 0.050, 0.054 ) * ( 0.62 + 0.76 * grain );
    // the tram track is its own strip of concrete, patched over the years
    float bed = band( p.y, 2.62, px ); a = mix( a, vec3( 0.082, 0.079, 0.074 ) * ( 0.7 + 0.6 * grain ) * ( 0.82 + 0.3 * h1( floor( vec2( p.x / 3.0, p.y / 1.31 ) ) ) ), bed * 0.8 );
    a *= 1.0 - 0.5 * bed * band( fract( p.x / 3.0 ) - 0.5, 0.004, pxx / 3.0 );
    vec2 pt = floor( p / vec2( 7.3, 2.6 ) ); vec2 pf = fract( p / vec2( 7.3, 2.6 ) ); // dug up and filled in again
    if ( h1( pt + 4.0 ) > 0.72 && pf.x > 0.12 && pf.x < 0.7 && pf.y > 0.2 && pf.y < 0.85 && bed < 0.5 ) { a *= 0.62; pool *= 0.6; }
    // paint: worn double yellow at the kerbs, the edge of the tram lane, lane lines
    float worn = smoothstep( 0.22, 0.5, ns( p * 5.0 ) * 0.6 + ns( p * 19.0 ) * 0.4 + 0.12 ), z = abs( p.y ), cx = p.x - float( ${CROSS} ), cross_ = step( abs( cx ), 2.3 );
    float yellow = ( band( z - 6.16, 0.045, px ) + band( z - 5.98, 0.045, px ) ) * ( 1.0 - cross_ );
    float white = band( z - 2.86, 0.05, px ) * ( 1.0 - cross_ );
    white = max( white, band( abs( cx ) - 2.0, 0.05, pxx ) * step( z, 6.2 ) * step( fract( p.y / 0.6 ), 0.55 ) ); // the way across, between two broken lines
    white = max( white, band( cx - 2.75 * sign( p.y ), 0.10, pxx ) * step( z, 5.9 ) );
    // which way to look, in the words everybody here knows
    float side = sign( p.y ); vec2 q = vec2( ( cx * side + 1.0 ) / 2.0, ( 5.9 - z ) / 0.82 );
    if ( q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 ) white = max( white, texture2D( uArt, vec2( q.x * 512.0 / 2048.0, 1.0 - ( 816.0 + ( 1.0 - q.y ) * 208.0 ) / 1024.0 ) ).r );
    a = mix( a, vec3( 0.50, 0.49, 0.45 ), white * worn * 0.85 ); a = mix( a, vec3( 0.52, 0.33, 0.04 ), min( yellow, 1.0 ) * worn * 0.85 );
    // covers and gullies
    vec2 mh = vec2( mod( p.x + 5.0, 17.0 ) - 8.5, p.y - 4.4 * sign( p.y ) ); float lid = 1.0 - smoothstep( 0.33, 0.33 + px, length( mh ) );
    a = mix( a, vec3( 0.045, 0.043, 0.04 ) * ( 0.7 + 0.6 * step( 0.5, fract( ( mh.x + mh.y ) * 11.0 ) ) * near ), lid );
    vec2 gr = vec2( mod( p.x + 2.0, 13.0 ) - 6.5, z - 6.2 ); if ( abs( gr.x ) < 0.26 && abs( gr.y ) < 0.17 ) a = vec3( 0.03 ) * step( 0.45, fract( gr.x * 14.0 ) );
    pool *= 1.0 - 0.7 * lid;
    float steel = 1.0 - smoothstep( 0.028, 0.028 + px, rail( p.y ) ), slot = 1.0 - smoothstep( 0.016, 0.016 + px, abs( rail( p.y ) - 0.05 ) ); slot *= bed;
    a *= 1.0 - 0.8 * slot; a = mix( a, vec3( 0.16, 0.15, 0.14 ), steel );
    vec2 e = vec2( 0.02, 0.0 ); float b0 = ns( p * 23.0 ); vec2 rough = vec2( ns( ( p + e.xy ) * 23.0 ) - b0, ns( ( p + e.yx ) * 23.0 ) - b0 ) * near;
    vec2 wave = vec2( ns( p * 1.7 + t * 0.35 ) - 0.5, ns( p * 1.7 + 9.0 - t * 0.3 ) - 0.5 ) * 0.0035;
    vec3 N = normalize( vec3( 0.0, 1.0, 0.0 ) + vec3( 1.0, 0.0, 0.0 ) * ( rough.x * 0.09 * ( 1.0 - pool ) + wave.x * pool ) + vec3( 0.0, 0.0, 1.0 ) * ( rough.y * 0.09 * ( 1.0 - pool ) + wave.y * pool ) );
    vec2 dr = drops( p, d ) * pool * 0.05; N = normalize( N + vec3( dr.x, 0.0, dr.y ) );
    float up = clamp( dot( N, V ), 0.0, 1.0 ), fr = 0.035 + 0.965 * pow( 1.0 - up, 4.2 );
    vec3 g = lit( w + vec3( 0.0, 0.6, 0.0 ) );
    vec3 c = a * ( g * 0.95 + NIGHT ) * mix( 1.0, 0.45, pool );
    vec3 m = seen( w, N, V, mix( 2.2, 0.5, pool ), mix( 0.042, 0.004, pool ) );
    c += m * mix( fr * 1.5 + 0.022, fr * 1.15 + 0.035, pool ) * mix( 0.6 + 0.8 * grain, 1.0, pool ) * ( 1.0 - slot );
    c += steel * ( m * 0.42 + g * 0.05 );
    gl_FragColor = vec4( air( c, w ), 1.0 );
  }`
const PAVE_F = `varying vec3 w; ${LIGHT} ${NOISE} ${WET}
  void main() {
    vec3 V = normalize( cameraPosition - w ); vec2 p = w.xz; float z = abs( p.y ), d = distance( w, cameraPosition ), near = 1.0 - smoothstep( 6.0, 22.0, d );
    // concrete blocks, two of one shade to every one of another
    vec2 q = p / vec2( 0.225, 0.1125 ); q.x += 0.5 * step( 0.5, fract( q.y * 0.5 ) ); vec2 id = floor( q ), f = fract( q ), px = fwidth( q );
    float joint = max( 1.0 - smoothstep( 0.012, 0.03 + px.x, min( f.x, 1.0 - f.x ) ), 1.0 - smoothstep( 0.025, 0.06 + px.y, min( f.y, 1.0 - f.y ) ) ) * ( 1.0 - smoothstep( 0.2, 0.6, px.y ) );
    float grain = mix( 0.5, ns( p * 88.0 ) * 0.5 + ns( p * 37.0 ) * 0.5, near ), row = step( 0.5, fract( id.y / 16.0 ) );
    vec3 a = mix( vec3( 0.098, 0.094, 0.090 ), vec3( 0.098, 0.066, 0.056 ), step( 0.7, h1( id ) * 0.6 + row * 0.38 ) ) * ( 0.70 + 0.35 * h1( id + 2.0 ) ) * ( 0.7 + 0.6 * grain );
    a *= mix( 1.0, 0.55, smoothstep( 0.55, 0.85, ns( p * 1.1 + 20.0 ) ) );
    a *= mix( 0.45, 1.0, smoothstep( -0.05, 0.75, 10.4 - z ) );
    float kerb = step( z, 6.66 ); a = mix( a, vec3( 0.21, 0.205, 0.19 ) * ( 0.7 + 0.5 * grain ) * ( 1.0 - 0.6 * ( 1.0 - smoothstep( 0.006, 0.02, abs( fract( p.x / 0.9 ) - 0.5 ) * 0.9 ) ) ), kerb );
    vec2 k = vec2( abs( p.x - float( ${CROSS} ) ), z - 7.0 ); // studs where you cross, for people who feel their way
    float studs = step( k.x, 1.8 ) * step( 6.66, z ) * step( z, 7.86 );
    if ( studs > 0.5 ) { vec2 s = fract( p / 0.075 ) - 0.5; float o = smoothstep( 0.34, 0.24, length( s ) ) * near; a = vec3( 0.42, 0.27, 0.035 ) * ( 0.55 + 0.5 * o ) * ( 0.7 + 0.5 * grain ) * mix( 0.6, 1.0, ns( p * 3.0 ) ); joint *= 0.6; }
    if ( z < 6.68 && z > 6.63 ) a *= 0.4;
    float pool = smoothstep( 0.46, 0.62, ns( p * vec2( 0.5, 0.9 ) + 11.0 ) * 0.6 + ns( p * 2.3 + 5.0 ) * 0.4 );
    float tilt = ( h1( id + 7.0 ) - 0.5 ) * 0.02 * near; vec2 e = vec2( 0.02, 0.0 ); float b0 = ns( p * 27.0 );
    vec2 rough = vec2( ns( ( p + e.xy ) * 27.0 ) - b0, ns( ( p + e.yx ) * 27.0 ) - b0 ) * near * 0.07 * ( 1.0 - pool ); vec2 dr = drops( p + 3.0, d ) * pool * 0.05;
    vec3 N = normalize( vec3( rough.x + tilt * ( 1.0 - pool ) + dr.x, 1.0, rough.y + tilt * ( 1.0 - pool ) + dr.y ) );
    float up = clamp( dot( N, V ), 0.0, 1.0 ), fr = 0.035 + 0.965 * pow( 1.0 - up, 4.4 );
    vec3 g = lit( w + vec3( 0.0, 0.6, 0.0 ) ), c = a * ( g + NIGHT ) * mix( 1.0, 0.5, pool ) * ( 1.0 - joint * 0.55 );
    vec3 m = seen( w, N, V, mix( 2.4, 0.8, pool ), mix( 0.034, 0.004, pool ) );
    c += m * mix( fr * 1.1 + 0.016, fr * 1.1 + 0.035, pool ) * ( 1.0 - joint * 0.5 );
    gl_FragColor = vec4( air( c, w ), 1.0 );
  }`

/** Signs. look: which tube set (its phase), brightness, colour order, fault. */
export const SIGN_V = `${PLACE} void main() { w = position; n = normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const POWER = `
  uniform float t, uDark; uniform vec4 uBlown[ ${BUSY} ], uPieces[ ${BUSY} ];
  // has somebody pressed this one? uBlown: which sign, along which axis its letters stand, where they begin, one over how long it is
  float struck( float id, vec3 p ) {
    float on = step( p.x, uDark );
    for ( int i = 0; i < ${BUSY}; i++ ) if ( uBlown[ i ].x == id ) { float f = clamp( ( p[ int( uBlown[ i ].y ) ] - uBlown[ i ].z ) * uBlown[ i ].w, 0.0, 0.999 ) * ${PIECES}.0; on *= uPieces[ i ][ int( f ) ]; }
    return on;
  }
  float power( vec4 k, vec2 u ) {
    float on = 0.965 + 0.035 * sin( t * 11.0 + k.x * 2.1 );
    if ( k.w > 0.5 && k.w < 1.5 ) { float s = fract( t / ( 9.0 + fract( k.x * 0.37 ) * 7.0 ) + k.x * 0.17 ); on *= 1.0 - 0.82 * step( 0.86, s ) * step( 0.42, fract( sin( floor( t * 17.0 ) + k.x ) * 437.5 ) ); } // a tired transformer
    if ( k.w > 2.5 && k.w < 3.5 && u.y < 0.078 ) on *= 0.05 + 0.6 * step( 0.94, fract( sin( floor( t * 13.0 ) ) * 437.5 ) ); // half of it has gone
    if ( k.w > 1.5 && k.w < 2.5 ) on *= 0.72 + 0.28 * step( 0.5, fract( t * 0.45 + k.x * 0.3 ) );
    return on;
  }
  vec3 dye( vec3 a, float s ) { return s < 0.5 ? a : s < 1.5 ? a.brg : s < 2.5 ? a.gbr : s < 3.5 ? a.rbg : a.grb; }`

// ---------------------------------------------------------------- what is written on the signs

export function tube(c: C, color: string, draw: (c: C) => void, w = 7) {
  c.lineJoin = c.lineCap = 'round'
  c.strokeStyle = color
  c.save(); c.shadowColor = color; c.shadowBlur = 20; c.globalAlpha = 0.9; c.lineWidth = w; draw(c); c.stroke(); c.restore()
  c.save(); c.globalAlpha = 0.8; c.strokeStyle = '#fff'; c.lineWidth = w * 0.32; draw(c); c.stroke(); c.restore()
}
const poly = (...p: [number, number][]) => (c: C) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))) }
export const ring = (x: number, y: number, r: number, a = 0, b = Math.PI * 2) => (c: C) => { c.beginPath(); c.arc(x, y, r, a, b) }
export const frame = (x: number, y: number, w: number, h: number, r = 18) => (c: C) => { c.beginPath(); c.roundRect(x, y, w, h, r) }
const curve = (d: string) => (c: C) => {
  c.beginPath()
  for (const [, k, n] of d.matchAll(/([MQCL])([^MQCL]*)/g)) {
    const v = n.trim().split(/[ ,]+/).map(Number)
    if (k === 'M') c.moveTo(v[0], v[1]); else if (k === 'L') c.lineTo(v[0], v[1])
    else if (k === 'Q') c.quadraticCurveTo(v[0], v[1], v[2], v[3]); else c.bezierCurveTo(v[0], v[1], v[2], v[3], v[4], v[5])
  }
}
/** Letters outlined in tube, over the painted letters the tube is fixed to. */
export function words(c: C, s: string, x: number, y: number, size: number, color: string, down = false, font = SONG, gap = 1.08, fill = 0.24) {
  c.font = `700 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
  const one = (ch: string, px: number, py: number) => {
    c.save(); c.shadowColor = color; c.shadowBlur = 18; c.strokeStyle = color; c.lineWidth = Math.max(5, size * 0.05); c.strokeText(ch, px, py); c.fillStyle = color; c.globalAlpha = fill; c.fillText(ch, px, py); c.restore()
    c.save(); c.globalAlpha = 0.85; c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.6, size * 0.015); c.strokeText(ch, px, py); c.restore()
  }
  if (!down) one(s, x, y)
  else [...s].forEach((ch, i) => one(ch, x, y + i * size * gap))
}

const NEON = { w: 2048, h: 2048 }, SHEET = { w: 2048, h: 1536 }, ART = { w: 2048, h: 1024 }
const inkOf = (id: string) => projects.find((p) => p.id === id)?.name ?? id
/** The four shops. Each has a trade that does by hand what the project does in code. */
const SHOPS = [
  { id: 'tradepulse', x: -18, trade: '找換', color: GOLD, more: GREEN }, // rates that change by the minute: a money changer
  { id: 'fraudguard', x: -6, trade: '鎖匠', color: CYAN, more: RED }, // keeping thieves out: a locksmith
  { id: 'newsrec', x: 6, trade: '報紙', color: WHITE, more: PINK }, // news: a paper stand
  { id: 'jobhunt', x: 18, trade: '職業介紹', color: PINK, more: BLUE }, // jobs: an agency with cards in the window
]
const plate = (i: number, icon: (c: C) => void) => (c: C) => {
  const s = SHOPS[i], name = inkOf(s.id)
  tube(c, s.more, frame(18, 18, 988, 348, 40), 7)
  icon(c)
  c.font = `700 100px ${SANS}`
  words(c, name, 660, 146, Math.min(172, (620 / c.measureText(name).width) * 100), s.color, false, SANS, 1, 0.62)
  ;[...s.trade].forEach((ch, k, a) => words(c, ch, 654 + (k - (a.length - 1) / 2) * 128, 278, 104, s.more))
}
const TUBES: Record<string, { at: Cell; draw: (c: C) => void }> = {
  tradepulse: { at: [0, 0, 1024, 384], draw: plate(0, (c) => { // an old coin, and a minute's candles across it
    tube(c, GOLD, ring(184, 192, 130), 9); tube(c, GOLD, ring(184, 192, 108), 4); tube(c, GOLD, frame(150, 158, 68, 68, 6), 7)
    for (const [x, y, h, up] of [[92, 210, 40, 1], [118, 186, 36, 0], [250, 176, 44, 1], [276, 150, 46, 1]] as const) { tube(c, up ? GREEN : RED, frame(x - 8, y, 16, h, 2), 5); tube(c, up ? GREEN : RED, poly([x, y - 14], [x, y]), 4); tube(c, up ? GREEN : RED, poly([x, y + h], [x, y + h + 14]), 4) } }) },
  fraudguard: { at: [1024, 0, 1024, 384], draw: plate(1, (c) => { // a padlock with a key in front
    tube(c, CYAN, curve('M112,176 L112,128 Q112,54 178,54 Q244,54 244,128 L244,176'), 9); tube(c, CYAN, frame(82, 176, 192, 150, 18), 8)
    tube(c, GOLD, ring(138, 250, 30), 7); tube(c, GOLD, poly([168, 250], [312, 250], [312, 278]), 7); tube(c, GOLD, poly([282, 250], [282, 272]), 7) }) },
  newsrec: { at: [0, 384, 1024, 384], draw: plate(2, (c) => { // a folded paper
    tube(c, WHITE, frame(70, 74, 210, 240, 8), 8); tube(c, WHITE, curve('M280,120 L318,120 L318,286 Q318,314 292,314 L250,314'), 7)
    tube(c, PINK, poly([96, 112], [254, 112]), 9); tube(c, BLUE, frame(96, 142, 72, 66, 4), 6); for (const y of [146, 174, 202]) tube(c, WHITE, poly([190, y], [254, y]), 5); for (const y of [236, 262, 288]) tube(c, WHITE, poly([96, y], [254, y]), 5) }) },
  jobhunt: { at: [1024, 384, 1024, 384], draw: plate(3, (c) => { // a briefcase, looked over
    tube(c, PINK, frame(66, 134, 236, 172, 20), 8); tube(c, PINK, curve('M144,134 L144,104 Q144,86 162,86 L206,86 Q224,86 224,104 L224,134'), 7); tube(c, PINK, curve('M66,204 Q184,252 302,204'), 6)
    tube(c, GOLD, ring(246, 236, 50), 8); tube(c, GOLD, poly([282, 272], [326, 318]), 11) }) },
  seafood: { at: [0, 768, 320, 1280], draw: (c) => {
    tube(c, BLUE, frame(16, 16, 288, 1248, 34), 7); tube(c, CYAN, frame(34, 34, 252, 1212, 22), 4)
    tube(c, GOLD, curve('M60,132 Q112,66 186,100 Q214,112 226,120 L262,84 L254,126 L262,168 L226,132 Q200,166 150,172 Q92,180 60,132')); tube(c, WHITE, ring(98, 122, 6), 5); for (const x of [134, 162]) tube(c, GOLD, ring(x, 130, 20, -1.2, 1.2), 4)
    words(c, '海鮮酒家', 160, 330, 226, RED, true) } }, // seafood restaurant
  mahjong: { at: [320, 768, 320, 1280], draw: (c) => {
    tube(c, PINK, frame(16, 16, 288, 1248, 10), 8)
    for (const [i, x] of [92, 228].entries()) { tube(c, GREEN, frame(x - 48, 48, 96, 132, 14), 6); if (i) for (const d of [-20, 0, 20]) tube(c, BLUE, poly([x + d, 72], [x + d, 156]), 6); else { tube(c, RED, ring(x, 114, 30), 6); tube(c, GREEN, ring(x, 114, 12), 5) } }
    words(c, '麻雀耍樂', 160, 330, 226, GREEN, true) } }, // mahjong
  hotel: { at: [640, 768, 256, 1280], draw: (c) => {
    tube(c, RED, frame(14, 14, 228, 1252, 110), 8); tube(c, GOLD, curve('M128,54 L142,94 L184,94 L150,118 L162,158 L128,134 L94,158 L106,118 L72,94 L114,94 L128,54'), 6)
    words(c, '酒店', 128, 290, 190, GOLD, true, SONG, 1.12); words(c, 'HOTEL', 128, 690, 128, RED, true, SANS, 0.98) } },
  pawn: { at: [896, 768, 512, 640], draw: (c) => { // a bat holding a coin: any pawnshop in the city
    const wings = (k: number) => { const X = (x: number) => 256 + (x - 256) * k, Y = (y: number) => 150 + (y - 150) * k, half = [[240, 66], [228, 106], [180, 48, 96, 52], [44, 56, 12, 112], [66, 106, 80, 164], [118, 132, 146, 186], [186, 156, 210, 214], [236, 218, 256, 262]], q = (p: number[], f: (x: number) => number) => (p.length === 2 ? `L${X(f(p[0]))},${Y(p[1])}` : `Q${X(f(p[0]))},${Y(p[1])} ${X(f(p[2]))},${Y(p[3])}`)
      return curve(`M256,${Y(98)} ${half.map((p) => q(p, (x) => x)).join(' ')} M256,${Y(98)} ${half.map((p) => q(p, (x) => 512 - x)).join(' ')}`) }
    tube(c, GREEN, wings(1), 9); tube(c, GREEN, wings(0.72), 5); for (const x of [242, 270]) tube(c, GOLD, ring(x, 122, 4), 4)
    tube(c, RED, ring(256, 452, 164), 9); tube(c, GOLD, ring(256, 452, 144), 4); words(c, '押', 256, 458, 206, RED) } },
  goose: { at: [896, 1408, 512, 640], draw: (c) => { // roast meats
    c.save(); c.translate(0, 40)
    tube(c, GOLD, curve('M110,160 Q84,100 132,76 Q172,64 174,108 Q172,160 206,188 Q304,160 392,204 Q442,190 466,160 Q454,250 384,284 Q304,324 212,290 Q152,254 156,180 Q152,148 110,160'), 8)
    tube(c, GOLD, poly([264, 304], [260, 350], [236, 360]), 6); tube(c, GOLD, poly([312, 302], [314, 350], [294, 362]), 6); tube(c, RED, curve('M250,226 Q316,210 366,238'), 6); tube(c, WHITE, ring(138, 102, 5), 5); c.restore()
    words(c, '燒', 146, 510, 200, RED); words(c, '臘', 366, 510, 200, RED) } },
  noodle: { at: [1408, 768, 640, 640], draw: (c) => { // wonton noodles
    tube(c, WHITE, curve('M110,250 L530,250 Q520,400 400,420 L240,420 Q120,400 110,250'), 9); tube(c, RED, curve('M130,290 Q320,322 510,290'), 6); for (const x of [220, 280, 340]) tube(c, GOLD, curve(`M${x},246 Q${x + 30},210 ${x},176 Q${x - 30},140 ${x + 6},104`), 6)
    tube(c, PINK, poly([380, 246], [520, 60]), 6); tube(c, PINK, poly([420, 246], [560, 84]), 6); words(c, '雲吞麵', 320, 528, 176, GOLD) } },
  tea: { at: [1408, 1408, 320, 640], draw: (c) => { // herbal tea and its gourd
    tube(c, GREEN, curve('M160,40 Q116,60 128,108 Q140,136 116,158 Q56,200 92,262 Q160,316 228,262 Q264,200 204,158 Q180,136 192,108 Q204,60 160,40'), 8); tube(c, GREEN, poly([160, 40], [178, 12]), 6); words(c, '涼茶', 160, 398, 168, GREEN, true, SONG, 1.05) } },
  suit: { at: [1728, 1408, 320, 640], draw: (c) => { // a tailor
    tube(c, BLUE, curve('M112,40 L56,72 L30,250 L76,256 L82,150 L82,300 L238,300 L238,150 L244,256 L290,250 L264,72 L208,40'), 7); tube(c, WHITE, poly([112, 40], [160, 150], [208, 40]), 6); tube(c, RED, poly([160, 70], [148, 96], [160, 140], [172, 96], [160, 70]), 5); for (const y of [184, 224]) tube(c, WHITE, ring(160, y, 5), 5)
    words(c, '洋服', 160, 398, 168, PINK, true, SONG, 1.05) } },
}

/** Lit boxes of coloured plastic with the letters cut out of film. */
const board = (paper: string, draw: (c: C, w: number, h: number) => void, rim = '') => (c: C, w: number, h: number) => {
  c.fillStyle = paper; c.fillRect(0, 0, w, h)
  if (rim) { c.strokeStyle = rim; c.lineWidth = 12; c.strokeRect(14, 14, w - 28, h - 28) }
  draw(c, w, h)
}
export const put = (c: C, s: string, x: number, y: number, size: number, color: string, font = SONG, width = 1e4) => { c.font = `700 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(s, x, y, width) }
const tall = (paper: string, ink: string, s: string, rim: string) => board(paper, (c, w, h) => [...s].forEach((ch, i) => put(c, ch, w / 2, (h / s.length) * (i + 0.52), 212, ink)), rim)
const wide = (paper: string, ink: string, s: string, en: string, size: number, rim = '') => board(paper, (c, w, h) => { put(c, s, w / 2, h * 0.41, size, ink, SONG, w - 50); put(c, en, w / 2, h * 0.83, h * 0.17, ink, SANS, w - 60) }, rim)
const BOARDS: Record<string, { at: Cell; draw: (c: C, w: number, h: number) => void; glow: string }> = {
  dried: { at: [0, 0, 256, 1024], glow: '#ffd23a', draw: tall('#ffd32e', '#b3121a', '參茸海味', '#b3121a') }, // ginseng, antler and dried seafood
  bones: { at: [256, 0, 256, 1024], glow: '#fff2dc', draw: tall('#fbf3e2', '#c4151c', '跌打醫館', '') }, // bone setter
  gold: { at: [512, 0, 256, 1024], glow: '#ff3a26', draw: tall('#c40f17', '#ffd766', '珠寶金行', '#ffd766') }, // jeweller
  herbs: { at: [768, 0, 256, 1024], glow: '#d9ffe4', draw: tall('#eefaf0', '#0b7a3e', '中醫診所', '#0b7a3e') }, // Chinese medicine clinic
  cafe: { at: [1024, 0, 1024, 256], glow: '#ff4a2e', draw: wide('#d3161c', '#fff6d8', '茶餐廳', 'RESTAURANT', 150) },
  drugs: { at: [1024, 256, 1024, 256], glow: '#eafff0', draw: wide('#f6fbf4', '#0a8a45', '藥房', 'DISPENSARY', 158, '#0a8a45') },
  watch: { at: [1024, 512, 1024, 256], glow: '#ffcf56', draw: wide('#1a1410', '#ffcf56', '辦館', 'WINES  SPIRITS', 158, '#ffcf56') },
  teeth: { at: [1024, 768, 1024, 256], glow: '#d8ecff', draw: wide('#eef6fb', '#1560b8', '書局', 'BOOKSHOP', 158) },
  hair: { at: [0, 1024, 512, 256], glow: '#ff6fc0', draw: wide('#e0257f', '#fff', '涼茶', 'HERBAL TEA', 146) },
  wash: { at: [512, 1024, 512, 256], glow: '#7fd0ff', draw: wide('#1c74c9', '#fff', '雜貨', 'GENERAL STORE', 146) },
  bread: { at: [1024, 1024, 512, 256], glow: '#ffcf7a', draw: wide('#ffd88a', '#7a3a10', '燒臘', 'ROAST MEATS', 146) },
  class: { at: [1536, 1024, 512, 256], glow: '#fff36a', draw: wide('#ffe92e', '#1b3fa8', '補習', 'TUITION', 146) },
  pool: { at: [0, 1280, 512, 256], glow: '#4dff9a', draw: wide('#0c7a48', '#f7ffe0', '士多', 'CORNER STORE', 146) },
  tools: { at: [512, 1280, 512, 256], glow: '#fff0d0', draw: wide('#f3e6c8', '#a3171b', '五金', 'HARDWARE', 146, '#a3171b') },
  sweet: { at: [1024, 1280, 512, 256], glow: '#ffd9c0', draw: wide('#fff0e4', '#c23a55', '麵家', 'NOODLES', 146) },
  paper: { at: [1536, 1280, 512, 256], glow: '#c8f4ff', draw: wide('#d9f3fb', '#1b4f7a', '文具', 'STATIONERY', 146) },
}

/** Pictures inside the shops, and paint on the road. */
const PRINTS: Record<string, { at: Cell; draw: (c: C, w: number, h: number) => void }> = {
  rates: { at: [0, 0, 512, 640], draw: (c, w, h) => {
    c.fillStyle = '#0a0b0d'; c.fillRect(0, 0, w, h); c.fillStyle = '#7d1015'; c.fillRect(0, 0, w, 84); put(c, '外幣找換', w / 2, 44, 58, '#ffd766')
    put(c, '買入', 336, 110, 28, '#cfc7b2'); put(c, '賣出', 452, 110, 28, '#cfc7b2')
    ;[['美元', 'USD', '7.81', '7.86'], ['人民幣', 'CNY', '1.16', '1.19'], ['日圓', 'JPY', '4.78', '4.91'], ['歐元', 'EUR', '8.41', '8.56'], ['英鎊', 'GBP', '9.82', '9.98'], ['澳元', 'AUD', '5.03', '5.14'], ['加元', 'CAD', '5.55', '5.67'], ['台幣', 'TWD', '0.23', '0.25']].forEach(([a, b, p, q], i) => {
      const y = 158 + i * 62
      c.fillStyle = i % 2 ? '#101317' : '#16191e'; c.fillRect(8, y - 29, w - 16, 58)
      put(c, a, 74, y, 38, '#fff', SONG, 116); put(c, b, 202, y + 2, 34, '#9fb4c8', SANS)
      c.shadowBlur = 9; c.shadowColor = '#ff3a20'; put(c, p, 336, y + 2, 46, '#ff5a3a', SANS); c.shadowColor = '#22ff8a'; put(c, q, 452, y + 2, 46, '#4dffa0', SANS); c.shadowBlur = 0
    }) } },
  price: { at: [512, 0, 384, 640], draw: (c, w, h) => {
    c.fillStyle = '#1c0507'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffcf56'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24)
    put(c, '今日金價', w / 2, 72, 66, '#ffd766')
    // one-minute candles, because that is what the shop's namesake makes
    const r = dice(5); let y = 400
    for (let i = 0; i < 17; i++) { const o = y; y += (r() - 0.57) * 104; y = Math.max(190, Math.min(470, y)); const x = 40 + i * 18.6; c.fillStyle = c.strokeStyle = y < o ? '#35f08a' : '#ff4a38'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + 6, Math.min(o, y) - 6 - r() * 22); c.lineTo(x + 6, Math.max(o, y) + 6 + r() * 22); c.stroke(); c.fillRect(x, Math.min(o, y), 12, Math.max(4, Math.abs(y - o))) }
    c.strokeStyle = '#4a2a1a'; c.lineWidth = 1.5; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(30, 170 + i * 66); c.lineTo(w - 30, 170 + i * 66); c.stroke() }
    put(c, '足金', 110, 566, 58, '#ffd766'); put(c, '999.9', 256, 568, 64, '#ff5a3a', SANS) } },
  keys: { at: [896, 0, 640, 512], draw: (c, w, h) => { // blanks on hooks, row over row
    c.fillStyle = '#6b1a16'; c.fillRect(0, 0, w, h); const r = dice(9)
    for (let y = 0; y < 8; y++) for (let x = 0; x < 20; x++) {
      const px = 18 + x * 31.6, py = 10 + y * 63, m = ['#d8b45a', '#c9ccd0', '#b9bcc2', '#e2c878', '#a86f42'][Math.floor(r() * 5)], k = 0.86 + r() * 0.2
      c.save(); c.translate(px, py); c.rotate((r() - 0.5) * 0.14); c.scale(k, k); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(2, 24, 8, 32); c.fillStyle = m
      c.beginPath(); if (y % 3 === 1) c.roundRect(-11, 2, 22, 21, 5); else c.arc(0, 12, 11, 0, 7); c.fill(); c.fillRect(-3.5, 20, 7, 34); for (let q = 0; q < 4; q++) c.fillRect(3, 30 + q * 6, 2 + ((q * 7 + x) % 3), 4)
      c.fillStyle = '#3a0d0b'; c.beginPath(); c.arc(0, 8, 3.4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-3, 22, 1.6, 30); c.restore()
    } } },
  cards: { at: [1536, 0, 512, 512], draw: (c, w, h) => { // jobs on coloured card
    c.fillStyle = '#d9d2c0'; c.fillRect(0, 0, w, h); const r = dice(21), J = ['店員', '廚師', '司機', '文員', '會計', '護理員', '倉務員', '侍應', '保安', '技工', '收銀', '地盤']
    for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) {
      c.save(); c.translate(88 + x * 168, 66 + y * 127); c.rotate((r() - 0.5) * 0.05); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-73, -53, 152, 112)
      c.fillStyle = ['#ffe66a', '#ff9fb4', '#fdfdf6', '#9fe6b0', '#a8d8ff', '#ffc37a'][(x + y * 5) % 6]; c.fillRect(-77, -57, 152, 112)
      put(c, '聘', -52, -34, 34, '#c4151c'); put(c, J[y * 3 + x], 20, -32, 36, '#1a1a1e', SONG, 104); put(c, `$${15 + Math.floor(r() * 14)},${r() > 0.5 ? '000' : '500'}`, 0, 8, 38, '#c4151c', SANS)
      c.fillStyle = '#5a5a60'; for (const q of [30, 40]) c.fillRect(-62, q, 90 + r() * 36, 3.4); c.fillStyle = '#d33'; c.beginPath(); c.arc(0, -54, 5, 0, 7); c.fill(); c.restore()
    } } },
  papers: { at: [896, 512, 640, 256], draw: (c, w, h) => { // four front pages
    const r = dice(33); c.fillStyle = '#555'; c.fillRect(0, 0, w, h)
    ;['號外', '天氣', '體育', '財經'].forEach((s, i) => {
      const x = i * 160; c.fillStyle = ['#f2efe6', '#f6f1da', '#eef0ee', '#f3dccb'][i]; c.fillRect(x + 3, 3, 154, h - 6); c.fillStyle = ['#c4151c', '#1560b8', '#0b7a3e', '#1a1a1e'][i]; c.fillRect(x + 3, 3, 154, 54); put(c, s, x + 80, 32, 46, '#fff')
      const g = c.createLinearGradient(x, 70, x + 150, 160); g.addColorStop(0, ['#40536b', '#8fb7d8', '#3f8a4c', '#7a5a3a'][i]); g.addColorStop(1, ['#c98f5a', '#e9eef2', '#d8d060', '#2c3040'][i]); c.fillStyle = g; c.fillRect(x + 12, 104, 136, 72)
      c.fillStyle = '#1a1a1e'; c.fillRect(x + 12, 68, 136, 12); c.fillRect(x + 12, 85, 92, 11); c.fillStyle = '#77736c'; for (let y = 184; y < 244; y += 6) for (let q = 0; q < 3; q++) c.fillRect(x + 12 + q * 47, y, 36 + r() * 6, 2.6) }) } },
  covers: { at: [1536, 512, 512, 256], draw: (c, w, h) => { // magazines, two rows
    const r = dice(41); c.fillStyle = '#2a2624'; c.fillRect(0, 0, w, h)
    for (let i = 0; i < 14; i++) {
      const x = (i % 7) * 73 + 3, y = Math.floor(i / 7) * 128 + 6, a = r() * 360, g = c.createLinearGradient(x, y, x, y + 116); g.addColorStop(0, `hsl(${a} 70% 62%)`); g.addColorStop(1, `hsl(${a + 60} 60% 30%)`); c.fillStyle = g; c.fillRect(x, y, 68, 116)
      c.fillStyle = `hsl(${a + 180} 50% 78%)`; c.beginPath(); if (i % 3 === 0) c.arc(x + 34, y + 62, 19, 0, 7); else if (i % 3 === 1) c.rect(x + 12, y + 48, 44, 32); else c.ellipse(x + 34, y + 70, 24, 13, 0.4, 0, 7); c.fill()
      put(c, ['時裝', '旅遊', '飲食', '電影', '攝影', '汽車', '音樂'][i % 7], x + 34, y + 20, 27, '#fff'); c.fillStyle = 'rgba(255,255,255,.8)'; for (const q of [94, 101, 108]) c.fillRect(x + 7, y + q, 24 + r() * 26, 2.6)
    } } },
  ticker: { at: [0, 640, 896, 64], draw: (c, w, h) => { c.fillStyle = '#0a0203'; c.fillRect(0, 0, w, h); put(c, '美元 7.84   日圓 4.84   歐元 8.38   英鎊 10.01   足金 999.9', w / 2, h / 2 + 2, 44, '#ff4a2a', SONG, w - 20) } },
  way: { at: [0, 704, 896, 112], draw: (c, w, h) => { // the station's own sign, as over its gates
    c.fillStyle = '#141c29'; c.fillRect(0, 0, w, h); c.fillStyle = '#0b8a4b'; c.fillRect(14, 12, 88, 88); put(c, '出', 58, 46, 50, '#fff'); put(c, 'EXIT', 58, 86, 22, '#fff', SANS); c.fillStyle = '#ffcd1f'; c.fillRect(116, 12, 88, 88); put(c, 'A', 160, 60, 78, '#141c29', SANS)
    put(c, '往月台', 336, 58, 62, '#fff'); put(c, 'To platforms', 588, 60, 48, '#fff', SANS); c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.moveTo(816, 20); c.lineTo(816, 86); c.moveTo(786, 58); c.lineTo(816, 90); c.lineTo(846, 58); c.stroke() } },
  look: { at: [0, 816, 512, 208], draw: (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); put(c, '望右', 130, 104, 118, '#fff'); put(c, 'LOOK', 374, 62, 82, '#fff', SANS); put(c, 'RIGHT', 374, 148, 82, '#fff', SANS); c.fillRect(228, 176, 70, 8) } },
  notes: { at: [512, 816, 384, 208], draw: (c, w, h) => { // paper stuck to shut shutters
    c.fillStyle = '#f4f0e4'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe92e'; c.fillRect(0, 0, 192, 208); put(c, '招', 96, 58, 88, '#c4151c'); put(c, '租', 96, 150, 88, '#c4151c'); c.fillStyle = '#fbfbf7'; c.fillRect(196, 0, 188, 208); put(c, '通渠', 290, 50, 66, '#1560b8'); put(c, '搬屋', 290, 118, 66, '#c4151c'); c.fillStyle = '#444'; for (const q of [164, 176, 188]) c.fillRect(214, q, 150, 5) } },
  menus: { at: [896, 768, 768, 256], draw: (c, w, h) => { // bills on the piers: food, film, a sale
    c.fillStyle = '#7d1015'; c.fillRect(0, 0, w, h)
    ;['叉燒飯', '雲吞麵', '油雞飯', '凍檸茶'].forEach((s, i) => { put(c, s, 84, 34 + i * 62, 42, '#ffe9b0', SONG, 132); put(c, `$${[52, 46, 54, 24][i]}`, 208, 36 + i * 62, 44, '#fff', SANS) })
    const g = c.createLinearGradient(256, 0, 512, 256); g.addColorStop(0, '#0b2a5a'); g.addColorStop(0.6, '#c2456a'); g.addColorStop(1, '#ffb15a'); c.fillStyle = g; c.fillRect(256, 0, 256, 256); for (let k = 0; k < 2; k++) for (let i = 0; i < 15; i++) { const h = 40 + ((i * 53 + k * 29) % 70) + (1 - k) * 26; c.fillStyle = k ? '#0c0a18' : '#3a1f45'; c.fillRect(254 + i * 18, 256 - h, 17, h); if (k) { c.fillStyle = '#ffd98a'; for (let y = 262 - h; y < 250; y += 7) for (let q = 0; q < 3; q++) if ((i * 7 + y * 3 + q * 5) % 4 < 2) c.fillRect(257 + i * 18 + q * 5, y, 2.4, 3) } } put(c, '夜香港', 384, 76, 72, '#fff')
    c.fillStyle = '#ffe92e'; c.fillRect(512, 0, 256, 256); put(c, '大減價', 640, 82, 78, '#c4151c'); put(c, '-50%', 640, 180, 92, '#c4151c', SANS) } },
  man: { at: [1664, 768, 128, 256], draw: (c, w, h) => { // wait
    c.fillStyle = '#050505'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff2a1c'; c.beginPath(); c.arc(64, 34, 13, 0, 7); c.fill(); c.beginPath(); c.roundRect(46, 50, 36, 34, 8); c.fill(); c.fillRect(48, 80, 14, 38); c.fillRect(66, 80, 14, 38); c.fillStyle = c.strokeStyle = '#1fff7a'; c.beginPath(); c.arc(68, 160, 13, 0, 7); c.fill(); c.lineCap = 'round'; c.lineWidth = 17; c.beginPath(); c.moveTo(66, 186); c.lineTo(62, 206); c.stroke(); c.lineWidth = 11; for (const q of [[62, 208, 84, 242], [62, 208, 40, 240], [66, 184, 92, 202], [66, 184, 42, 200]]) { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.stroke() } } },
  tram: { at: [1792, 768, 256, 204], draw: (c, w, h) => { // the stop's plate: a tram, and what it is
    c.fillStyle = '#f2efe2'; c.fillRect(0, 0, w, h); c.fillStyle = '#0f5a38'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14); c.beginPath(); c.roundRect(30, 40, 82, 120, 8); c.fill(); c.fillStyle = '#f2efe2'; for (const y of [54, 98]) for (const x of [40, 64, 88]) c.fillRect(x, y, 16, 26); c.fillStyle = '#0f5a38'; for (const x of [48, 94]) { c.beginPath(); c.arc(x, 164, 10, 0, 7); c.fill() } put(c, '電車', 182, 78, 60, '#0f5a38'); put(c, 'TRAM', 182, 136, 40, '#0f5a38', SANS) } },
}

// ---------------------------------------------------------------- the street

type Sort = 'shutter' | 'goods' | 'cafe' | 'stairs' | 'shop'
interface House { x0: number; x1: number; floors: number; g: number; h: number; paint: string; kind: number; out: number; seed: number; units: Sort[]; far?: boolean }

export class Night {
  root = new THREE.Group()
  ground: Ground = {
    bins: [[4.6, 7], [-16.6, 7], [23, 7]],
    edges: [-26, 26, 6.9, 9.9], camera: [-31, 31, 1.2, 10.05], back: 2.9, roof: 3.1, side: -0.5,
    blocks: [[HOLE.x0 - 0.3, HOLE.x1 + 0.1, HOLE.z0 - 0.4, HOLE.z0 + 0.12], [HOLE.x0 - 0.3, HOLE.x1 + 0.1, HOLE.z1 - 0.12, HOLE.z1 + 0.1], [HOLE.x0 - 1, HOLE.x1 - 0.7, HOLE.z0, HOLE.z1]],
    lens: (cx, cz) => [cx, cz, cz > 9.1 || (cx < -21.8 && cz > 6.4 && cz < 9.2) ? 2.45 : 3.1],
    height: (_x, z) => (Math.abs(z) > KERB ? UP : 0),
  }
  start = { x: -22.4, z: 8.6, heading: Math.PI / 2 } // he stops 2.2 further on, where the first sign can be read whole
  exit = { x: -22.7, z: 7.85 }
  shops: { id: string; x: number; z: number; screen: THREE.Mesh }[] = []

  /** the lamps at the crossing, as the traffic sees them: the lead copies it from Traffic */
  signal: 'green' | 'amber' | 'red' = 'green'
  /** the push buttons at the crossing, one on each pole; `asked` until the walkers get their green */
  buttons = [1, -1].map((s) => ({ x: CROSS + 2.5 * s, y: 1.15, z: s * 6.82 }))
  asked = false
  private wait!: THREE.Mesh
  private seen = 0
  /** Press the button: it clicks, and its lamp stays on until it is time to walk. */
  push() {
    if (this.signal !== 'red') this.asked = true
    if (this.wait) this.wait.visible = this.asked
    sound.pushTick()
  }
  private shown = { value: 2 }
  private t = { value: 0 }
  private e: Engine
  private glow = new Glow()
  box: { uGlow: { value: THREE.Data3DTexture | null }; uWay: { value: THREE.Data3DTexture | null }; t: { value: number } }
  /** everything solid, in five lengths of street, so what is behind the camera is not drawn */
  private solid = Array.from({ length: 5 }, () => new Bag())
  private panes = new Bag()
  private neon = new Bag()
  private back = new Bag()
  private lit = new Bag()
  private glass = new Bag()
  private halos: { x: number; y: number; z: number; r: number; c: Three }[] = []
  private lamp = new THREE.PointLight('#ffd9a8', 0, 7, 1.6)
  private wash = new THREE.PointLight('#ff5a8a', 0, 9, 1.6)
  private r = dice(77)

  constructor(e: Engine) {
    this.e = e
    this.box = { uGlow: { value: null }, uWay: { value: null }, t: this.t }
    // for people and traffic, who are made of three's own materials: the sky's colour and two lamps that go along with whoever looks
    this.root.add(new THREE.HemisphereLight('#5a4660', '#4a2f28', 1.15), this.lamp, this.wash)
    // the shops' screens exist from the start, so something can be hung on them before the street is up
    for (const s of SHOPS) {
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.07), new THREE.MeshBasicMaterial({ color: '#0b0e12' }))
      screen.position.set(s.x + 0.1, 1.72, FRONT + 0.62)
      screen.rotation.y = Math.PI
      screen.name = `screen-${s.id}`
      this.root.add(screen)
      this.shops.push({ id: s.id, x: s.x, z: 9.3, screen })
    }
  }

  /** The street itself, in pieces short enough that the page never stops. */
  async build() {
    const jobs: (() => void)[] = []
    for (const h of this.houses(1)) jobs.push(() => this.house(1, h))
    for (const h of this.houses(-1)) jobs.push(() => this.house(-1, h))
    jobs.push(() => this.shopsInside(), () => this.stairs(), () => this.signs(), () => this.street(), () => this.scaffold(), () => this.clutter(), () => this.waits())
    let since = performance.now()
    const run = async (all: (() => void)[]) => { for (const j of all) { j(); if (performance.now() - since > 12) { await breath(); since = performance.now() } } }
    await run(jobs)
    const [neon, sheet, art] = await Promise.all([this.sheet(NEON, TUBES, '#000', run), this.sheet(SHEET, BOARDS, '#000', run), this.sheet(ART, PRINTS, '#000', run)])
    const [g, w] = this.glow.textures()
    this.box.uGlow.value = g; this.box.uWay.value = w
    await breath()
    await run([() => this.surfaces(), ...this.solid.map((b) => () => this.add(b, SOLID_V, SOLID_F)), () => this.add(this.panes, `${PLACE} void main() { w = position; n = normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`, WINDOW_F), () => this.lights(neon, sheet, art), () => this.ground_(art), () => this.weather(), () => this.screens()])
    this.solid = []
  }

  private async sheet(size: { w: number; h: number }, cells: Record<string, { at: Cell; draw: (c: C, w: number, h: number) => void }>, bg: string, run: (j: (() => void)[]) => Promise<void>) {
    let c!: C
    const t = sign(size.w, size.h, (q) => { c = q; q.fillStyle = bg; q.fillRect(0, 0, size.w, size.h) })
    await run(Object.values(cells).map(({ at, draw }) => () => { c.save(); c.beginPath(); c.rect(...at); c.clip(); c.translate(at[0], at[1]); draw(c, at[2], at[3]); c.restore() }))
    t.needsUpdate = true
    return t
  }
  private add(b: Bag, v: string, f: string, o: THREE.ShaderMaterialParameters = {}, more: Record<string, THREE.IUniform> = {}) {
    const m = b.mesh(new THREE.ShaderMaterial({ uniforms: { ...this.box, ...more }, vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, ...o }))
    m.matrixAutoUpdate = false
    this.root.add(m)
    return m
  }

  // -------------------------------------------------------------- helpers in the street's own terms: s is the side, d is how far out from the fronts

  private at(x: number) { return this.solid[Math.max(0, Math.min(4, Math.floor((x + 65) / 26)))] }
  private b(s: number, x: number, y: number, d: number, w: number, h: number, deep: number, c: Three, kind = 0, k1 = 0, k2 = 1) { this.at(x).box(x, y, s * (FRONT - d), w, h, deep, c, kind, k1, k2) }
  private wall(s: number, x0: number, x1: number, y0: number, y1: number, d: number, c: Three, kind = 0, k1 = 0, k2 = 0, k3 = 0, uv: Cell = [0, 0, 1, 1], low = c) {
    if (x1 - x0 < 0.005 || y1 - y0 < 0.005) return
    const z = s * (FRONT - d), [a, b] = s > 0 ? [x1, x0] : [x0, x1]
    this.at((x0 + x1) / 2).quad([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z], [0, 0, -s], c, kind, k1, k2, k3, uv, low)
  }
  /** A surface that runs back from the street: the side of an opening or of a house. */
  private flank(s: number, x: number, dir: number, y0: number, y1: number, d0: number, d1: number, c: Three, kind = 0, k1 = 0, k2 = 0, k3 = 0) {
    const z0 = s * (FRONT - d0), z1 = s * (FRONT - d1), uv: Cell = [0, 0, Math.abs(d1 - d0), y1 - y0]
    this.at(x).quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [dir, 0, 0], c, kind, k1, k2, k3, uv)
  }
  private slab(s: number, x0: number, x1: number, y: number, dir: number, d0: number, d1: number, c: Three, kind = 0, k1 = 0, k2 = 0) {
    const z0 = s * (FRONT - d0), z1 = s * (FRONT - d1)
    this.at((x0 + x1) / 2).quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, dir, 0], c, kind, k1, k2)
  }
  private shine(s: number, x: number, y: number, d: number, c: string, k: number, reach = 9) { this.glow.add(x, y, s * (FRONT - d), hue(c), k, reach) }

  // -------------------------------------------------------------- houses

  private houses(s: number): House[] {
    const r = dice(s > 0 ? 11 : 29), list: House[] = []
    const paints = ['#8f8468', '#6f8577', '#8d6a63', '#7a8290', '#9a8f7c', '#a08a5c', '#6d7a6a', '#8b7f86', '#77706a', '#93705a']
    const some = (x0: number, x1: number, o: Partial<House> = {}) => {
      const old = r() < 0.55, w = x1 - x0, n = Math.max(2, Math.round(w / 5))
      list.push({ x0, x1, floors: old ? 4 + Math.floor(r() * 4) : 10 + Math.floor(r() * 9), g: 3.9, h: old ? 3.15 : 2.95, paint: paints[Math.floor(r() * paints.length)], kind: r() < 0.5 ? TILES : PLASTER, out: r() < 0.45 ? 0.9 + r() * 0.5 : 0, seed: Math.floor(r() * 1e6), units: Array.from({ length: n }, () => (['goods', 'shutter', 'goods', 'cafe', 'shutter', 'stairs'] as Sort[])[Math.floor(r() * 6)]), ...o })
    }
    const fill = (a: number, b: number) => { for (let x = a; x < b - 1;) { let w = 8.5 + r() * 5; if (b - (x + w) < 7) w = b - x; some(x, x + w, Math.abs(x + w / 2) > 66 ? { far: true } : {}); x += w } }
    fill(-122, s > 0 ? -24 : -26)
    if (s > 0) {
      some(-24, -12, { floors: 6, g: 5, h: 3.1, paint: '#93866a', kind: TILES, out: 0, units: ['shutter', 'shop', 'stairs'] })
      some(-12, 0, { floors: 5, g: 5, h: 3.2, paint: '#6a8574', kind: PLASTER, out: 0, units: ['goods', 'shop', 'shutter'] })
      some(0, 12, { floors: 14, g: 5, h: 3.0, paint: '#94706a', kind: TILES, out: 0, units: ['stairs', 'shop', 'cafe'] })
      some(12, 24, { floors: 5, g: 5, h: 3.2, paint: '#a2905f', kind: PLASTER, out: 0, units: ['cafe', 'shop', 'stairs'] })
      fill(24, 122)
    } else {
      some(-26, -15, { floors: 5, paint: '#8d6a63', kind: PLASTER, out: 1.3, units: ['goods', 'cafe'] })
      some(-15, -4, { floors: 13, paint: '#9a9484', kind: TILES, out: 0, units: ['goods', 'goods'] })
      some(-4, 6, { floors: 4, paint: '#6f8577', kind: PLASTER, out: 1.2, units: ['cafe', 'stairs', 'goods'] })
      some(6, 17, { floors: 8, paint: '#8b8478', kind: PLASTER, out: 0, units: ['shutter', 'goods'] })
      some(17, 29, { floors: 5, paint: '#a08a5c', kind: TILES, out: 1.1, units: ['goods', 'stairs', 'goods'] })
      fill(29, 122)
    }
    return list
  }

  private house(s: number, H: House) {
    const { x0, x1, g, h, out, kind, seed } = H, r = dice(seed), paint = hue(H.paint), top = g + H.floors * h, W = x1 - x0, k1 = r() * 50
    const dark = hue(H.paint, 0.42), pale: Three = hue(H.paint, 1.25), old = H.floors < 9, B = this.at((x0 + x1) / 2)
    // sides, seen where the neighbour is lower, and the roof's edge
    for (const [x, dir] of [[x0, -1], [x1, 1]]) this.flank(s, x, dir, 0, top + 0.9, -12, 0, dark, PLASTER, k1 + 3)
    if (out) { for (const [x, dir] of [[x0, -1], [x1, 1]]) this.flank(s, x + dir * -0.02, dir, g, top + 0.9, 0, out, paint, PLASTER, k1); this.slab(s, x0, x1, g, -1, 0, out, hue(H.paint, 0.7), PLASTER, k1) }
    this.wall(s, x0, x1, top, top + 0.9, out, paint, PLASTER, k1)
    this.b(s, (x0 + x1) / 2, top + 0.95, out, W, 0.14, 0.36, pale, PLASTER)
    // windows floor by floor, in a rhythm that is the same all the way up
    const pitch = old ? 2.0 + r() * 0.7 : 1.9 + r() * 0.5, n = Math.max(2, Math.floor((W - 0.7) / pitch)), ww = Math.min(pitch - 0.42, old ? 1.55 : 1.3), wh = old ? 1.6 : 1.45, sill = 0.85, step = (W - 0.6) / n
    const light = old ? 0.6 : 0.44, eyebrow = r() < 0.7, cages = old && r() < 0.8 ? 0.34 : 0.05
    for (let f = 0; f < H.floors; f++) {
      const y = g + f * h, a = y + sill, b = a + wh
      this.wall(s, x0, x1, y, a, out, paint, kind, k1)
      this.wall(s, x0, x1, b, y + h, out, paint, kind, k1, 0, 0, undefined, hue(H.paint, 0.72))
      if (f % (old ? 1 : 3) === 0) this.b(s, (x0 + x1) / 2, y + 0.03, out + 0.05, W, 0.13, 0.12, pale, PLASTER, k1)
      let left = x0
      for (let i = 0; i < n; i++) {
        const cx = x0 + 0.3 + step * (i + 0.5), l = cx - ww / 2, q = cx + ww / 2, D = out - 0.17
        this.wall(s, left, l, a, b, out, paint, kind, k1)
        left = q
        const z = s * (FRONT - D), [p0, p1] = s > 0 ? [q, l] : [l, q]
        this.panes.quad([p0, a, z], [p1, a, z], [p1, b, z], [p0, b, z], [0, 0, -s], paint, (seed % 97) * 3.1 + f * 7.3 + i * 1.37 + 0.11, ww, wh, H.far ? light * 0.8 : light)
        if (H.far || (Math.abs(cx) > 45 && y > 14)) continue
        this.flank(s, l, 1, a, b, D, out, dark); this.flank(s, q, -1, a, b, D, out, dark)
        this.slab(s, l, q, b, -1, D, out, hue(H.paint, 0.25)); this.slab(s, l, q, a, 1, D, out, pale)
        if (y > 24) continue
        this.b(s, cx, a - 0.04, out + 0.05, ww + 0.16, 0.08, 0.14, pale, PLASTER, k1)
        if (eyebrow) this.b(s, cx, b + 0.12, out + 0.2, ww + 0.3, 0.08, 0.42, pale, PLASTER, k1)
        const near = Math.abs(cx) < 34, k = r()
        // coolers, hung wherever there was room
        if (r() < (old ? 0.62 : 0.8)) {
          const big = r() < 0.3 ? 1 : 0, cw = 0.66 + big * 0.2, ch = 0.42 + big * 0.18, ax = cx + (r() - 0.5) * (ww - cw), ay = k < 0.5 ? a - 0.1 - ch / 2 : b - ch / 2 + 0.02, c = hue(['#a8a596', '#8f8d82', '#b5b1a2', '#7d7a6e'][Math.floor(r() * 4)])
          this.b(s, ax, ay, out + 0.27, cw, ch, 0.5, c, COOLER, cw / ch)
          if (near) { const m = hue('#4a3f36'); for (const e of [-1, 1]) { this.at(cx).rod([ax + e * cw * 0.4, ay - ch / 2 - 0.02, s * (FRONT - out)], [ax + e * cw * 0.4, ay - ch / 2 - 0.02, s * (FRONT - out - 0.54)], 0.016, m, 3); this.at(cx).rod([ax + e * cw * 0.4, ay - ch / 2 - 0.3, s * (FRONT - out)], [ax + e * cw * 0.4, ay - ch / 2 - 0.02, s * (FRONT - out - 0.5)], 0.014, m, 3) }
            this.at(cx).rod([ax + cw * 0.3, ay - ch / 2, s * (FRONT - out - 0.06)], [ax + cw * 0.3 + 0.1, y - 0.1, s * (FRONT - out - 0.04)], 0.014, hue('#b0aca0'), 3) }
        }
        if (!near || y > 21) continue
        if (r() < cages) { // a cage of bars, with things kept in it
          const c = hue(['#6e7274', '#4a5a52', '#7a7468'][Math.floor(r() * 3)]), d = out + 0.5, y0 = a - 0.12, y1 = b + 0.04, z0 = s * (FRONT - out), z1 = s * (FRONT - d), xs = 8
          for (const yy of [y0, (y0 + y1) / 2, y1]) { B.rod([l - 0.06, yy, z1], [q + 0.06, yy, z1], 0.013, c, 3, METAL); for (const x of [l - 0.06, q + 0.06]) B.rod([x, yy, z0], [x, yy, z1], 0.013, c, 3, METAL) }
          for (let j = 0; j <= xs; j++) { const x = l - 0.06 + ((ww + 0.12) * j) / xs; B.rod([x, y0, z1], [x, y1, z1], 0.009, c, 3, METAL) }
          for (const x of [l - 0.06, q + 0.06]) for (let j = 1; j < 3; j++) B.rod([x, y0, z0 + ((z1 - z0) * j) / 3], [x, y1, z0 + ((z1 - z0) * j) / 3], 0.009, c, 3, METAL)
          this.slab(s, l - 0.06, q + 0.06, y0, 1, out, d, hue('#5a564c'))
          for (let j = 0; j < 3; j++) if (r() < 0.7) this.b(s, l + 0.2 + j * 0.45, y0 + 0.13, out + 0.26, 0.2 + r() * 0.14, 0.24, 0.24, hue(['#7a3a22', '#2f5a33', '#3a5a86', '#a89a80', '#8a2a2a'][Math.floor(r() * 5)], 0.8))
        } else if (old && k > 0.62) this.laundry(s, cx, y + 0.62, out, ww, r)
      }
      this.wall(s, left, x1, a, b, out, paint, kind, k1)
    }
    if (H.far) return this.front(s, H, r)
    // pipes down the front, painted the wall's colour and rusting through
    for (let i = 0; i < 3; i++) {
      const x = i === 0 ? x0 + 0.16 : i === 1 ? x1 - 0.2 : x0 + 0.3 + step * Math.floor(1 + r() * (n - 1)), z = s * (FRONT - out - 0.1), c = hue(['#7d7568', '#5e6a60', '#8a5a40'][i], 0.9), y1 = Math.min(top, 34)
      B.rod([x, g + 0.1, z], [x, y1, z], 0.055, c, 6, PLASTER, k1)
      for (let f = 0; f < Math.min(H.floors, 9); f++) this.b(s, x, g + f * h + 0.5, out + 0.09, 0.16, 0.05, 0.16, c)
      if (i === 2) for (let f = 1; f < Math.min(H.floors, 8); f++) if (r() < 0.6) B.rod([x, g + f * h - 0.35, z], [x + (r() - 0.5) * 3, g + f * h - 0.25, z], 0.035, c, 5, PLASTER, k1)
    }
    // cables slung along the front, never quite straight
    for (let i = 0; i < 3; i++) { const y = g + 0.2 + i * 0.09, z = s * (FRONT - out - 0.03); let px = x0, py = y; for (let j = 1; j <= 5; j++) { const nx = x0 + (W * j) / 5, ny = y + (r() - 0.5) * 0.12; B.rod([px, py, z], [nx, ny, z], 0.012, hue('#15130f'), 3); px = nx; py = ny } }
    // on the roof: huts, tanks, aerials
    if (old) {
      const base = top + 0.9
      this.b(s, x0 + W * (0.25 + r() * 0.2), base + 1.1, -2.5 - r(), 2.8 + r() * 1.5, 2.4, 2.4, hue(['#5a6a72', '#6d5a48', '#59645a'][Math.floor(r() * 3)], 0.8), SHUTTER, k1)
      this.at(x1).rod([x1 - 2.2, base, s * (FRONT + 2)], [x1 - 2.2, base + 1.7, s * (FRONT + 2)], 0.75, hue('#6e7a84', 0.7), 10, METAL)
      for (let i = 0; i < 3; i++) { const x = x0 + r() * W, z = s * (FRONT + 0.6 + r()), q = base + 2 + r() * 1.8; B.rod([x, base - 0.3, z], [x, q, z], 0.02, hue('#55565a'), 3); for (let j = 0; j < 5; j++) B.rod([x - 0.45 + j * 0.05, q - j * 0.17, z], [x + 0.45 - j * 0.05, q - j * 0.17, z], 0.01, hue('#55565a'), 3) }
    }
    this.front(s, H, r)
  }

  private laundry(s: number, cx: number, y: number, out: number, w: number, r: () => number) {
    const d = out + 0.72, z = s * (FRONT - d), B = this.at(cx), c = hue('#9a958a')
    for (const x of [cx - w * 0.45, cx + w * 0.45]) B.rod([x, y, s * (FRONT - out)], [x, y + 0.08, z], 0.014, c, 3)
    B.rod([cx - w * 0.62, y + 0.08, z], [cx + w * 0.62, y + 0.08, z], 0.013, c, 4)
    for (let x = cx - w * 0.52; x < cx + w * 0.4;) {
      const k = r(), col = hue(['#d8d2c4', '#3a5a86', '#a8322e', '#d8d2c4', '#3f7a5a', '#c9a45a', '#2a2c34', '#b8708a', '#7fa8c4'][Math.floor(r() * 9)], 0.85), ph = r(), y1 = y + 0.07
      const patch = (a: number, b: number, p: number, q: number, v0: number, v1: number) => B.quad([a, p, z], [b, p, z], [b, q, z], [a, q, z], [0, 0, -s], col, CLOTH, ph, 0, 0, [0, v0, 1, v1])
      if (k < 0.45) { patch(x + 0.1, x + 0.44, y1 - 0.6, y1, 0, 1); for (const e of [0, 1]) B.quad([x + (e ? 0.44 : -0.03), y1 - 0.26, z], [x + (e ? 0.57 : 0.1), y1 - 0.26, z], [x + (e ? 0.44 : 0.1), y1 - (e ? 0 : 0), z], [x + (e ? 0.44 : 0.1), y1 - 0.2, z], [0, 0, -s], col, CLOTH, ph, 0, 0, [0, 0.6, 1, 1]); x += 0.62 } // shirts
      else if (k < 0.7) { patch(x, x + 0.34, y1 - 0.16, y1, 0.8, 1); patch(x, x + 0.15, y1 - 0.86, y1 - 0.16, 0, 0.8); patch(x + 0.19, x + 0.34, y1 - 0.86, y1 - 0.16, 0, 0.8); x += 0.42 } // trousers
      else { const t = 0.3 + r() * 0.35; patch(x, x + t, y1 - 0.5 - r() * 0.35, y1, 0, 1); x += t + 0.07 }
    }
  }

  /** What is at street level: a row of shops, shut or open, and doors to the stairs. */
  private front(s: number, H: House, r: () => number) {
    const { x0, x1, g, units } = H, n = units.length, shop = units.includes('shop'), D = 0.02, paint = hue(H.paint, 0.8)
    let x = x0
    units.forEach((u) => {
      const w = shop ? (u === 'shop' ? 7 : 2.5) : (x1 - x0) / n, a = x, b = x + w, c = (a + b) / 2
      x = b
      if (u === 'shop') return
      const pier = 0.2, l = a + pier, q = b - pier, head = 2.75, far = !!H.far || Math.abs(c) > 50
      this.wall(s, a, l, 0, g, D, paint, TILES, r() * 9); this.wall(s, q, b, 0, g, D, paint, TILES, r() * 9); this.wall(s, l, q, head, g, D, paint, PLASTER, r() * 9)
      if (u === 'shutter') {
        this.flank(s, l, 1, 0, head, -0.2, D, hue('#4a463e')); this.flank(s, q, -1, 0, head, -0.2, D, hue('#4a463e'))
        this.wall(s, l, q, UP, head, -0.18, hue(['#7d8488', '#5f7a86', '#8a8674', '#6a7a68'][Math.floor(r() * 4)]), SHUTTER, r() * 20); this.b(s, c, head - 0.12, 0.05, w - 0.3, 0.32, 0.34, hue('#5d6164'), METAL)
        this.b(s, c, UP + 0.05, -0.14, w - 0.4, 0.09, 0.07, hue('#3a3c3e'), METAL)
        if (!far) { this.print(s, 'notes', l + 0.75, 1.55, -0.16, 0.8, 0.43, 0.16); if (r() < 0.6) this.print(s, 'notes', q - 0.6, 1.2, -0.16, 0.5, 0.27, 0.12) }
      } else if (u === 'stairs') {
        const m = shop ? c : l + 0.75, e0 = m - 0.62, e1 = m + 0.62
        this.wall(s, l, e0, 0, head, D, paint, TILES, 3); this.wall(s, e1, q, 0, head, D, paint, TILES, 3)
        for (const [q0, dir] of [[e0, 1], [e1, -1]]) this.flank(s, q0, dir, 0, head, -4, D, hue('#8fae9c', 0.8), ROOM, 0, 0.32)
        this.slab(s, e0, e1, head, -1, -4, D, hue('#b0aa9a'), ROOM, 0, 0.3); this.slab(s, e0, e1, UP, 1, -1, D, hue('#5a5650'), ROOM, 0, 0.3)
        for (let i = 0; i < 12; i++) { this.wall(s, e0, e1, UP + i * 0.17, UP + (i + 1) * 0.17, -0.9 - i * 0.26, hue('#6f6a60'), ROOM, 0, 0.42 - i * 0.02); this.slab(s, e0, e1, UP + (i + 1) * 0.17, 1, -0.9 - (i + 1) * 0.26, -0.9 - i * 0.26, hue('#8a857a'), ROOM, 0, 0.42 - i * 0.02) }
        this.b(s, m, head - 0.05, -0.6, 0.08, 0.05, 1.1, hue('#eaf6ee', 2.6), LAMP); this.shine(s, m, 2.2, 0.4, '#dff5e4', 0.32, 5)
        if (!far) { // the gate, folded half open, and everybody's letter boxes
          for (let i = 0; i < 7; i++) this.at(c).rod([e0 + 0.05 + i * 0.09, UP, s * (FRONT + 0.06)], [e0 + 0.05 + i * 0.09, 2.3, s * (FRONT + 0.06)], 0.011, hue('#7a7f82'), 4, METAL)
          for (const y of [0.3, 1.2, 2.3]) this.b(s, e0 + 0.33, y, -0.06, 0.62, 0.03, 0.03, hue('#7a7f82'), METAL)
          for (let i = 0; i < 12; i++) this.at(c).box(e1 - 0.05, 1.05 + Math.floor(i / 3) * 0.19, s * (FRONT + 0.35 + (i % 3) * 0.27), 0.08, 0.165, 0.25, hue(i % 5 ? '#8d9294' : '#6f7678', 0.8), ROOM, 0, 0.4)
        }
      } else {
        const cafe = u === 'cafe', warm = cafe || r() < 0.4, tint = cafe ? hue('#c89a62') : hue(['#b8b2a2', '#a8b4b8', '#c0a880', '#9ab0a0'][Math.floor(r() * 4)]), power = (far ? 0.7 : 0.85) + r() * 0.35, seed = r() * 30, deep = shop ? 1.7 : 2.6, colour = cafe ? 0.35 : 0.45 + r() * 0.4
        this.wall(s, l, q, UP, head, -deep, tint, GOODS, seed, power, colour, [0, 0, w, head])
        for (const [q0, dir] of [[l, 1], [q, -1]]) this.flank(s, q0, dir, UP, head, -deep, D, tint, GOODS, seed + 4, power * 0.8, colour)
        this.slab(s, l, q, head, -1, -deep, D, hue('#b8b4a8'), ROOM, 0, power * 0.8); this.slab(s, l, q, UP, 1, -deep, D, hue('#8a7f70'), ROOM, 0, power * 0.7)
        const cold = warm ? '#ffd29a' : '#e8f4ff'
        for (let i = 0; i < 3; i++) this.b(s, l + ((i + 0.5) * (q - l)) / 3, head - 0.06, -deep * 0.45, 0.09, 0.05, 1.3, hue(cold, 4.5), LAMP)
        this.shine(s, c, 1.9, 0.9, cold, 0.85 * power, 7.5); this.shine(s, c, 0.9, 0.2, cold, 0.4 * power, 5)
        // a counter or tables out to the line of the front, with things on it
        const cw = Math.min(q - l - 0.9, 3.2), cc = l + cw / 2 + 0.1
        this.b(s, cc, 0.55, -0.55, cw, 0.86, 0.6, cafe ? hue('#8a2a22') : hue('#a09a8c'), ROOM, 0, power * 0.7); this.b(s, cc, 1.0, -0.55, cw + 0.06, 0.05, 0.68, hue('#c0bcb0'), ROOM, 0, power)
        if (!far) for (const k of w > 4.4 ? [-0.28, 0.3] : [0.05]) this.keepers.push({ x: cc + k * cw, y: UP, z: s * (FRONT + 1.2), sit: false, light: 0.42 * power, front: true })
        if (cafe) this.kitchen(s, cc, cw, power)
        else for (let i = 0; i < 11; i++) { // jars, tins and small packets by the till
          const px = cc - cw / 2 + 0.2 + (i * (cw - 0.4)) / 10, pz = s * (FRONT + 0.5 + (r() - 0.5) * 0.24), col = hue(['#8a2018', '#b08a2a', '#b8b09a', '#2a5a34', '#24446e', '#6a3a1c'][Math.floor(r() * 6)], 0.8), tall_ = 0.1 + r() * 0.14
          if (i % 3) { this.at(c).rod([px, 1.03, pz], [px, 1.03 + tall_, pz], 0.05, col, 10, ROOM, 0, 0.05, power * 0.8); this.at(c).rod([px, 1.03 + tall_, pz], [px, 1.05 + tall_, pz], 0.052, hue('#8a8d90'), 10, ROOM, 0, 0.03, power * 0.8) } else this.at(c).box(px, 1.03 + tall_ / 2, pz, 0.13, tall_, 0.1, col, ROOM, 0, power * 0.8)
        }
        if (!far && shop) { this.b(s, l + 0.03, head / 2, -0.02, 0.06, head, 0.08, hue('#9ea3a6'), METAL); this.b(s, q - 0.03, head / 2, -0.02, 0.06, head, 0.08, hue('#9ea3a6'), METAL) }
        if (!far && !shop && r() < 0.75) this.awning(s, l, q, 2.95, 1.5, hue(['#1f5a3a', '#7a1a1a', '#1f3f7a', '#8a6a2a'][Math.floor(r() * 4)]), r() < 0.5 ? 1 : 0)
      }
      // over most of them, a lit box with the shop's trade
      if (u !== 'stairs' && r() < 0.86) {
        const small = ['hair', 'wash', 'pool', 'tools', 'paper', 'wash', 'hair', 'pool'], long = ['drugs', 'watch', 'teeth'], long_ = w > 4.4 && !shop, id = u === 'cafe' ? (long_ ? 'cafe' : ['sweet', 'bread'][this.turn++ % 2]) : long_ && r() < 0.6 ? long[Math.floor(r() * 3)] : small[(this.turn += 3) % 8]
        const at = BOARDS[id].at, fw = Math.min(w - 0.35, long_ ? 4.4 : 2.1), fh = (fw * at[3]) / at[2], d = 0.24, y = shop ? 2.95 + fh / 2 : 3.05 + fh / 2 + (r() < 0.5 ? 0.1 : 0), on = u !== 'shutter'
        this.b(s, c, y, 0.12, fw + 0.1, fh + 0.1, 0.24, hue('#2a2826'), METAL)
        this.face(this.lit, id, c, y, s * (FRONT - d - 0.012), fw, fh, -s, 'z', [0, on ? 1.15 : 0.12, 0, on && r() < 0.12 ? 1 : 0])
        if (on) this.shine(s, c, y, 0.9, BOARDS[id].glow, 0.75, 7)
      }
    })
  }
  /** The front of a small restaurant: roast ducks and pork on hooks, steam from the noodle pots. */
  /** where somebody stands serving, or waits out of the rain across the road */
  keepers: { x: number; y: number; z: number; sit: boolean; light: number; front: boolean }[] = []
  private kitchen(s: number, x: number, w: number, k: number) {
    const B = this.at(x), z = s * (FRONT + 0.42)
    B.rod([x - w / 2, 2.12, z], [x + w / 2, 2.12, z], 0.014, hue('#c8ccd0'), 4, ROOM, 0)
    this.b(s, x, 2.42, -0.42, w, 0.05, 0.1, hue('#ff9a4a', 3.4), LAMP)
    const n = Math.floor(w / 0.24)
    for (let i = 0; i < n; i++) {
      const q = x - w / 2 + 0.14 + i * 0.24, c = hue(['#8a3a14', '#a04a1a', '#6e2410'][i % 3], 1.2), duck = i % 4 !== 3
      const part = (y0: number, y1: number, a: number, b: number) => B.rod([q, y0, z], [q, y1, z], a, c, 7, ROOM, 0, b)
      B.rod([q, 2.12, z], [q, 1.98, z], 0.006, hue('#c8ccd0'), 3, ROOM)
      if (duck) { part(1.98, 1.84, 0.018, 0.022); part(1.84, 1.72, 0.03, 0.082); part(1.72, 1.52, 0.082, 0.088); part(1.52, 1.4, 0.088, 0.02) } else this.b(s, q, 1.7, -0.42, 0.15, 0.5, 0.06, hue('#b04a20'), ROOM, 0, k)
    }
    this.puffs.push([x + w / 2 - 0.35, 1.15, s * (FRONT + 0.3), 0.5])
  }
  private puffs: [number, number, number, number][] = []

  private awning(s: number, x0: number, x1: number, y: number, deep: number, c: Three, stripe: number) {
    const B = this.at((x0 + x1) / 2), z0 = s * (FRONT - 0.03), z1 = s * (FRONT - deep), y1 = y - 0.42, n = Math.round((x1 - x0) / 0.35), uv: Cell = [0, 0, 1, 1]
    B.quad([x0, y1, z1], [x1, y1, z1], [x1, y, z0], [x0, y, z0], [0, 0.95, -s * 0.3], c, AWNING, n, stripe, 0, uv)
    B.quad([x0, y1 - 0.2, z1], [x1, y1 - 0.2, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, -s], c, AWNING, n, stripe, 0, uv)
    for (const x of [x0 + 0.05, x1 - 0.05]) B.rod([x, y1, z1], [x, y1 + 0.1, z0], 0.015, hue('#8a8d90'), 4, METAL)
    this.drips.push([x0 + this.r() * (x1 - x0), y1 - 0.2, z1], [x0 + this.r() * (x1 - x0), y1 - 0.2, z1])
  }
  private signals = new Bag()
  private drips: Three[] = []
  /** x, z and half sizes of the shadow under each thing */
  private feet: Cell[] = []

  // -------------------------------------------------------------- signs

  private cell(id: string): [Cell, { w: number; h: number }] { return TUBES[id] ? [TUBES[id].at, NEON] : BOARDS[id] ? [BOARDS[id].at, SHEET] : [PRINTS[id].at, ART] }
  /** One picture from a sheet on an upright plane that faces along x or z, readable from the front. */
  private face(b: Bag, id: string, x: number, y: number, z: number, w: number, h: number, dir: number, axis: 'x' | 'z', look: [number, number, number, number], part: Cell = [0, 0, 1, 1]) {
    const [[cx, cy, cw, ch], S] = this.cell(id), k = 0.0015
    const u0 = (cx + part[0] * cw) / S.w + k, u1 = (cx + part[2] * cw) / S.w - k, v1 = 1 - (cy + part[1] * ch) / S.h - k, v0 = 1 - (cy + part[3] * ch) / S.h + k
    // to the right, for someone in front of it
    const rx = axis === 'z' ? dir * (w / 2) : 0, rz = axis === 'x' ? -dir * (w / 2) : 0
    b.quad([x - rx, y - h / 2, z - rz], [x + rx, y - h / 2, z + rz], [x + rx, y + h / 2, z + rz], [x - rx, y + h / 2, z - rz], axis === 'z' ? [0, 0, dir] : [dir, 0, 0], [1, 1, 1], ...look, [u0, v0, u1, v1])
  }
  /** Paper and pictures: look is 1 for this sheet. */
  private print(s: number, id: string, x: number, y: number, d: number, w: number, h: number, k: number, part?: Cell) { this.face(this.lit, id, x, y, s * (FRONT - d), w, h, -s, 'z', [1, k, 0, id === 'ticker' ? 5 : 0], part) }

  private made = 0
  /** every sign that can be pressed; `flat` ones lie on the wall, the others stand out from it */
  private hanging: { id: number; x: number; y: number; z: number; w: number; h: number; flat: boolean; axis: number; lights: Light[]; halo: number }[] = []
  private switches = new Switches()
  private blown = { uDark: { value: 1e6 }, uBlown: { value: Array.from({ length: BUSY }, () => new THREE.Vector4(-1, 0, 0, 1)) }, uPieces: { value: Array.from({ length: BUSY }, () => new THREE.Vector4(1, 1, 1, 1)) } }
  private own = new Map<number, ReturnType<Glow['alone']>>()
  private damp: THREE.InstancedBufferAttribute | null = null
  private wasFront = 1e6
  /** The sign a line of sight meets first. */
  private at_sign(ray: THREE.Ray) {
    let best = null as Night['hanging'][number] | null, near = 48
    for (const s of this.hanging) {
      const o = s.flat ? ray.origin.z : ray.origin.x, d = s.flat ? ray.direction.z : ray.direction.x, k = ((s.flat ? s.z : s.x) - o) / (d || 1e-9); if (k < 0.5 || k > near) continue
      const y = ray.origin.y + ray.direction.y * k, a = s.flat ? ray.origin.x + ray.direction.x * k - s.x : ray.origin.z + ray.direction.z * k - s.z
      if (Math.abs(y - s.y) < s.h / 2 + 0.08 && Math.abs(a) < s.w / 2 + 0.08) { best = s; near = k }
    }
    return best
  }
  /** A press on a sign: it goes out and comes back, and three in a row take the whole street with them. False where there is no sign. */
  press(ray: THREE.Ray) {
    const s = this.at_sign(ray); if (!s) return false
    const what = this.switches.press(s.id); if (what) buzz(s.x, what === 'street')
    return true
  }
  /** All of it at once. */
  trip() { const s = this.hanging; if ([0, 1, 2].map((i) => this.switches.press(s[i].id)).includes('street')) buzz(0, true) }
  set still(v: boolean) { this.switches.still = v }
  private flicker(dt: number) {
    const S = this.switches; if (!S.step(dt)) return
    this.blown.uDark.value = S.front
    const less: { own: Float32Array; on: number }[] = []; let x0 = 1e6, x1 = -1
    for (let i = 0; i < BUSY; i++) {
      const b = S.busy[i], v = this.blown.uBlown.value[i]; if (!b) { v.x = -1; continue }
      const s = this.hanging.find((h) => h.id === b.sign)!, far = s.axis === 1 ? s.h : s.w, mid = [s.x, s.y, s.z][s.axis], way = s.axis === 0 ? -1 : s.axis === 1 ? -1 : 1 // from the top; along the shop, whose wall one looks at from the road, to the left
      v.set(b.sign, s.axis, mid - (way * far) / 2, way / far); this.blown.uPieces.value[i].fromArray(b.on)
      if (!this.own.has(b.sign)) this.own.set(b.sign, this.glow.alone(s.lights))
      const l = this.own.get(b.sign)!; less.push({ own: l.own, on: Math.min(1, b.on.reduce((a, q) => a + q, 0) / PIECES) }); x0 = Math.min(x0, l.x0); x1 = Math.max(x1, l.x1)
    }
    for (const [id, l] of this.own) if (!S.busy.some((b) => b.sign === id)) { x0 = Math.min(x0, l.x0); x1 = Math.max(x1, l.x1); this.own.delete(id) }
    if (S.front !== this.wasFront) { const [a, b] = [this.wasFront, S.front].map((f) => Math.min(BOX.w, Math.max(0, f - BOX.x))); x0 = Math.min(x0, Math.floor(Math.min(a, b)) - 6); x1 = Math.max(x1, Math.ceil(Math.max(a, b)) + 1); this.wasFront = S.front }
    if (x1 > x0) this.glow.again(x0, x1, S.front, less)
    const q = this.damp; if (!q) return
    for (const h of this.hanging) if (h.halo >= 0) { const n = S.busy.findIndex((b) => b.sign === h.id), on = h.x > S.front ? 0 : n < 0 ? 1 : less[n].on, c = this.halos[h.halo].c; q.setXYZ(h.halo, c[0] * on, c[1] * on, c[2] * on) }
    q.needsUpdate = true
  }
  private turn = 0
  /** A sign out over the street on a steel frame, lit on both faces, held by stays from the wall above. */
  private blade(s: number, id: string, x: number, y0: number, size: number, d: number, o: { dye?: number; fault?: number; k?: number; out?: number } = {}) {
    const [[, , cw, ch]] = this.cell(id), h = size, w = (h * cw) / ch, y = y0 + h / 2, z = s * (FRONT - d - w / 2), tubes = !!TUBES[id], i = ++this.made, B = this.at(x), thick = tubes ? 0.2 : 0.3
    const steel = hue('#4b4038'), wall = s * (FRONT - (o.out ?? 0)), end = s * (FRONT - d - w), dark = hue(['#16211c', '#24120f', '#141a26', '#1f1a12'][i % 4])
    B.box(x, y, z, thick, h, w, tubes ? dark : hue('#3a3a3c'), METAL)
    for (const dir of [-1, 1]) {
      const px = x + dir * (thick / 2 + 0.01)
      if (tubes) { this.face(this.back, id, px, y, z, w, h, dir, 'x', [i, o.k ?? 1, o.dye ?? 0, o.fault ?? 0]); this.face(this.neon, id, px + dir * 0.09, y, z, w, h, dir, 'x', [i, o.k ?? 1, o.dye ?? 0, o.fault ?? 0]) } else this.face(this.lit, id, px, y, z, w - 0.08, h - 0.08, dir, 'x', [0, (o.k ?? 1) * 1.25, i, o.fault ?? 0])
    }
    // the frame: two beams back to the wall, ties up to it
    for (const yy of [y0 + h * 0.12, y0 + h * 0.88]) for (const e of [-0.1, 0.1]) B.box(x + e, yy, (wall + end) / 2, 0.06, 0.08, Math.abs(wall - end), steel, METAL)
    B.box(x, y0 + h + 0.05, (wall + end) / 2, 0.08, 0.1, Math.abs(wall - end), steel, METAL)
    for (const e of [-1, 1]) { B.rod([x + e * 0.1, y0 + h + 0.1, end], [x + e * (1.1 + h * 0.12), y0 + h + 1.2 + w * 0.5, wall], 0.012, hue('#6a6660'), 3); B.rod([x + e * 0.1, y0 + h * 0.5, end], [x + e * 1.5, y0 + h * 0.62, wall], 0.01, hue('#6a6660'), 3) }
    // its light: a point for every two metres of it, on each side
    const c = this.tint(id, o.dye), n = Math.max(1, Math.round(h / 2.2)), k = ((o.k ?? 1) * (tubes ? 1.15 : 1.0) * Math.min(1.5, (w * h) / 5 + 0.4)) / n ** 0.6, lights: Light[] = []
    for (let j = 0; j < n; j++) for (const e of [-1.1, 1.1]) lights.push([x + e, y0 + ((j + 0.5) * h) / n, z, c, k, 9.5])
    for (const l of lights) this.glow.sign(...l)
    this.hanging.push({ id: i, x, y, z, w, h, flat: false, axis: h > w ? 1 : 2, lights, halo: this.halos.length })
    this.halos.push({ x, y, z, r: Math.max(w, h) * 0.85 + 1, c })
    this.drips.push([x, y0, z + (this.r() - 0.5) * w])
  }
  private static HUES: Record<string, string> = { tradepulse: '#ffb84a', fraudguard: '#58d8ff', newsrec: '#ffb8c0', jobhunt: '#ff62b8', seafood: '#ff6a78', mahjong: '#8affb0', hotel: '#ff7a3a', pawn: '#ff6a40', goose: '#ff7a38', noodle: '#ffa870', tea: '#3dffa0', suit: '#b070ff' }
  private tint(id: string, dye = 0): Three {
    const [r, g, b] = hue(Night.HUES[id] ?? BOARDS[id].glow)
    return dye === 1 ? [b, r, g] : dye === 2 ? [g, b, r] : dye === 3 ? [r, b, g] : dye === 4 ? [g, r, b] : [r, g, b]
  }

  private signs() {
    // the four that matter: out over the pavement, where someone walking along sees them one behind another
    for (const s of SHOPS) {
      this.blade(1, s.id, s.x + 2.9, 3.72, 1.3, 0.25, { k: 1.15 })
      const w = 5.0, h = (w * 384) / 1024, y = 3.06 + h / 2, z = FRONT - 0.16
      this.b(1, s.x, y, 0.07, w + 0.1, h + 0.06, 0.14, hue('#15171a'), METAL)
      this.face(this.back, s.id, s.x, y, z, w, h, -1, 'z', [++this.made, 1, 0, 0]); this.face(this.neon, s.id, s.x, y, z - 0.09, w, h, -1, 'z', [this.made, 1.1, 0, 0])
      const c = this.tint(s.id), lights: Light[] = [-1.5, 1.5].map((e) => [s.x + e, y, FRONT - 1.1, c, 0.8, 8]); for (const l of lights) this.glow.sign(...l)
      this.hanging.push({ id: this.made, x: s.x, y, z: z - 0.09, w, h, flat: true, axis: 0, lights, halo: -1 })
    }
    // by hand where he can walk, so that no two of a kind stand together
    const L: [number, string, number, number, number, number, { dye?: number; fault?: number; k?: number; out?: number }?][] = [
      [1, 'pawn', -11.9, 5.7, 3.6, 0.5], [1, 'seafood', -0.4, 6.0, 7.6, 1.0, { fault: 1 }], [1, 'dried', 11.6, 5.3, 4.8, 0.3], [1, 'goose', 13.4, 6.9, 3.6, 3.1], [1, 'gold', -13.2, 9.8, 5, 0.3], [1, 'hotel', 23.6, 6.2, 8, 0.6], [1, 'tea', 2.6, 6.6, 4.2, 0.6, { fault: 3 }], [1, 'bones', -22.9, 6.4, 5, 0.2], [1, 'mahjong', -26.4, 6.3, 7.4, 1.6, { dye: 1 }], [1, 'suit', 8.8, 6.6, 3.8, 0.5, { dye: 3 }],
      [1, 'suit', 28.8, 6.1, 4.8, 1.6, { dye: 1 }], [1, 'herbs', 33, 5.2, 5, 0.5], [1, 'seafood', 38.6, 6.4, 8.4, 1.6, { dye: 1 }], [1, 'pawn', 46, 6.0, 4.6, 1.4, { dye: 4 }], [1, 'gold', -34, 5.6, 5, 1.2], [1, 'hotel', -41, 6.4, 8.6, 1.4, { dye: 3 }], [1, 'tea', -48, 6, 5, 1.6], [1, 'mahjong', 54, 6.6, 8.6, 1.5],
      [-1, 'mahjong', -20.6, 6.0, 7.2, 1.7], [-1, 'goose', -13.2, 6.1, 3.9, 0.7], [-1, 'class', -9.4, 4.2, 1.1, 0.2], [-1, 'cafe', -8.8, 7.6, 1.25, 0.3], [-1, 'hotel', -4.7, 6.3, 8.4, 1.4, { fault: 1 }], [-1, 'watch', 1.4, 5.9, 1.35, 1.4], [-1, 'suit', 4.9, 7.4, 4.4, 1.5], [-1, 'noodle', 17.6, 6.0, 4.4, 2.2, { fault: 0 }], [-1, 'gold', 21.9, 5.0, 5.4, 1.4], [-1, 'tea', 25.4, 7.8, 4.8, 1.5, { dye: 3 }], [-1, 'seafood', 30, 6.2, 8.2, 1.8], [-1, 'bones', 34.8, 5.0, 5, 0.5],
      [-1, 'pawn', 40, 6.1, 4.8, 1.2], [-1, 'mahjong', 47, 6.6, 8.6, 1.8, { dye: 2 }], [-1, 'hotel', 55, 7, 9, 1.4], [-1, 'dried', -25.2, 5.1, 5, 1.6], [-1, 'suit', -30.6, 6.3, 5, 1.8, { dye: 1 }], [-1, 'noodle', -37, 6.2, 4.8, 1.6], [-1, 'seafood', -45, 6.6, 8.8, 1.6, { dye: 4 }], [-1, 'goose', -53, 6.2, 5, 1.8],
    ]
    for (const [s, id, x, y, h, d, o] of L) this.blade(s, id, x, y, h, d, o)
    // and on into the haze
    const r = dice(5), all = [...Object.keys(TUBES).slice(4), ...Object.keys(BOARDS).slice(0, 4)]
    for (const e of [-1, 1]) for (let x = 60; x < 116; x += 4.6 + r() * 3) for (const s of [-1, 1]) if (r() < 0.8) { const id = all[Math.floor(r() * all.length)], [[, , w, h]] = this.cell(id); this.blade(s, id, e * (x + s), 5.9 + r() * 4, Math.min(9, (2.4 + r() * 2) * (h / w)), 0.6 + r() * 1.6, { dye: TUBES[id] ? Math.floor(r() * 5) : 0 }) }
    // small lit boxes higher up, flat on the fronts and jutting out
    const ids = Object.keys(BOARDS).slice(4)
    for (let i = 0; i < 34; i++) { const s = r() < 0.5 ? 1 : -1, x = -58 + r() * 116; if (s < 0 && x > 4 && x < 18.5) continue; this.blade(s, ids[(i * 5) % ids.length], x, 8.4 + r() * 9, 0.8 + r() * 0.5, 1.45, { k: 0.8, out: 0 }) }
  }

  // -------------------------------------------------------------- the four shops

  private shopsInside() {
    SHOPS.forEach(({ id, x: c }, i) => {
      const x0 = c - 3.5, x1 = c + 3.5, a = c - 2.3, b = c + 2.35, e = b + 0.12, f = x1 - 0.12, head = 2.9, deep = 3.4, K = 1.0, r = dice(100 + i * 7)
      const skin = hue(['#5a1418', '#243a44', '#3c5a48', '#6a5a7a'][i]), wood = hue(['#7a1c1c', '#5a6468', '#7a5a3a', '#8a8f98'][i]), tint = hue(['#8a4a2a', '#9aa4a8', '#b8a88a', '#b8bab6'][i]), lampc = ['#ffd9a0', '#e6f2ff', '#fff0d2', '#f2f6ff'][i]
      // piers of small tiles, the panel under the glass, the frame
      this.wall(1, x0, a, 0, 5, 0, skin, TILES, i); this.wall(1, f, x1, 0, 5, 0, skin, TILES, i); this.wall(1, a, f, head, 5, 0, skin, TILES, i); this.wall(1, a, b, 0, 0.5, 0, skin, TILES, i)
      const m = hue('#8f9396', 0.7), bar = (x: number, y: number, w: number, h: number) => this.b(1, x, y, 0, w, h, 0.09, m, METAL)
      bar(a, 1.7, 0.07, 2.45); bar(b, 1.55, 0.09, 2.85); bar(f, 1.5, 0.07, 2.8); bar((a + b) / 2, 0.5, b - a, 0.07); bar((a + f) / 2, head, f - a, 0.08); bar((e + f) / 2, 2.35, f - e, 0.05)
      // the room
      this.wall(1, x0 + 0.1, x1 - 0.1, UP, 3.0, -deep, tint, i === 0 ? ROOM : GOODS, [0, 8, 13, 0.5][i], K * 0.8, [0.12, 0.05, 0.9, 0.3][i], [0, 0, 6.8, 2.88])
      for (const [x, dir] of [[x0 + 0.1, 1], [x1 - 0.1, -1]]) this.flank(1, x, dir, UP, 3.0, -deep, 0, tint, i % 3 === 0 ? ROOM : GOODS, 9 + i, K * 0.62, [0.12, 0.05, 0.9, 0.2][i])
      this.slab(1, x0 + 0.1, x1 - 0.1, 3.0, -1, -deep, 0, hue('#c9c5b8'), ROOM, 0, K * 0.8); this.slab(1, x0 + 0.1, x1 - 0.1, UP + 0.004, 1, -deep, 0, hue('#7d7366'), ROOM, 0, K * 0.62)
      for (const x of [-2.1, 0, 2.1]) this.b(1, c + x, 2.94, -1.8, 0.14, 0.06, 1.9, hue(lampc, 5), LAMP)
      this.b(1, (a + b) / 2, 2.83, -0.2, b - a - 0.1, 0.03, 0.05, hue(lampc, 5), LAMP) // a tube behind the top of the frame
      // the stage in the window
      this.b(1, (a + b) / 2, 0.31, -0.6, b - a, 0.42, 1.05, wood, ROOM, 0, K); this.slab(1, a, b, 0.53, 1, -1.12, -0.05, wood, ROOM, 0, K * 1.15)
      // the screen's case, on two rods
      this.b(1, c + 0.1, 1.72, -0.68, 1.98, 1.15, 0.07, hue('#101214'), ROOM, 0, K); for (const q of [-0.7, 0.7]) this.at(c).rod([c + 0.1 + q, 2.3, FRONT + 0.68], [c + 0.1 + q, 3, FRONT + 0.68], 0.012, hue('#c8ccd0'), 5, ROOM)
      this.glass.quad([b, 0.53, FRONT - 0.01], [a, 0.53, FRONT - 0.01], [a, head, FRONT - 0.01], [b, head, FRONT - 0.01], [0, 0, -1], [1, 1, 1], i)
      this.glass.quad([c + 3.36, UP, FRONT + 0.02], [e, UP, FRONT + 0.02], [e, 2.33, FRONT + 0.02], [c + 3.36, 2.33, FRONT + 0.02], [0, 0, -1], [1, 1, 1], i)
      this.b(1, e + 0.12, 1.2, 0.05, 0.03, 0.5, 0.03, hue('#a8acb0', 0.6), METAL); this.b(1, (e + f) / 2, 0.2, -0.02, f - e, 0.14, 0.05, m, METAL)
      this.b(1, (e + f) / 2, UP + 0.008, 0.5, 0.95, 0.016, 0.6, hue('#2a1512')) // the mat
      this.shine(1, c, 2.0, 0.9, lampc, 1.25, 8); this.shine(1, c + 1, 0.6, 0.9, lampc, 0.75, 5); this.shine(1, c - 1.4, 0.7, 0.9, lampc, 0.6, 5)
      const P = (n: string, x: number, y: number, d: number, w: number, h: number, k: number, part?: Cell) => this.print(1, n, c + x, y, -d, w, h, k, part)
      const M = (x: number, y: number, d: number, w: number, h: number, dd: number, col: Three, k = K * 1.15) => this.b(1, c + x, y, -d, w, h, dd, col, ROOM, 0, k)
      this.print(1, 'menus', c - 2.92, 1.72, 0.03, 0.78, 0.78, 0.8, [[0.667, 0, 1, 1], [0.333, 0, 0.667, 1], [0.333, 0, 0.667, 1], [0.667, 0, 1, 1]][i] as Cell)
      this.b(1, c - 2.92, 1.72, 0, 0.86, 0.86, 0.05, hue('#8a8d90'), METAL)
      if (id === 'tradepulse') { // rates either side of the screen, gold on velvet under it
        for (const [n, x, w, h] of [['price', 1.62, 0.92, 1.53], ['rates', -1.55, 1.12, 1.4]] as const) { P(n, x, 1.72, 0.55, w, h, 1.25); M(x, 1.72, 0.6, w + 0.06, h + 0.06, 0.06, hue('#1a1a1c')) }
        P('ticker', 0.03, 2.55, 0.35, 4.4, 0.3, 1.6); M(0.03, 2.55, 0.4, 4.5, 0.34, 0.06, hue('#111'))
        for (let k = 0; k < 7; k++) { const q = -1.9 + k * 0.62; M(q, 0.565, 0.5, 0.54, 0.07, 0.6, hue('#b81226'), 0.8); for (let j = 0; j < 7; j++) { const top = j > 3; this.b(1, c + q - 0.18 + (j % 4) * 0.115 + (top ? 0.06 : 0), top ? 0.685 : 0.63, -(0.45 + (k % 2) * 0.05), 0.088, 0.055, 0.24, hue('#ffae2a'), GOLDEN, 0, 1.25) } }
        for (let k = 0; k < 9; k++) this.at(c).rod([c - 2 + k * 0.5, 0.56, FRONT + 0.22], [c - 2 + k * 0.5, 0.56 + 0.05 + (k % 4) * 0.03, FRONT + 0.22], 0.045, hue('#ffb53a'), 12, GOLDEN, 0, 0.045, 1.2)
        M(0.4, 0.62, 2.2, 5.6, 1.0, 0.5, hue('#5a1a16')); M(0.4, 1.14, 2.2, 5.7, 0.05, 0.62, hue('#c0a070')); for (let k = 0; k < 30; k++) this.at(c).rod([c - 2.4 + k * 0.19, 1.16, FRONT + 2.1], [c - 2.4 + k * 0.19, 2.3, FRONT + 2.1], 0.009, hue('#c8a050'), 5, ROOM); M(0.4, 2.32, 2.1, 5.7, 0.05, 0.05, hue('#c8a050'))
        for (let k = 0; k < 7; k++) M(-2.7 + k * 1.05, 1.6, 3.36, 0.05, 2.9, 0.05, hue('#3a1a0e')); for (const y of [1.2, 2.55]) M(0, y, 3.36, 6.6, 0.06, 0.05, hue('#3a1a0e')); for (let k = 0; k < 3; k++) M(-1.9 + k * 1.6, 2.72, 2.1, 0.34, 0.12, 0.2, hue('#ffcf8a', 2.2), 1); P('rates', 2.6, 2.2, 3.3, 0.9, 1.1, 0.9)
      } else if (id === 'fraudguard') { // walls of keys, safes with their dials, locks
        P('keys', -1.58, 1.76, 0.5, 1.15, 1.5, 1.1, [0, 0, 0.62, 1]); P('keys', 1.72, 1.76, 0.5, 0.95, 1.5, 1.1, [0.45, 0, 1, 1])
        for (const [x, s] of [[-1.75, 0.62], [-0.95, 0.44], [1.6, 0.66], [0.95, 0.42]]) {
          const col = hue(['#3a4a52', '#6a2a22', '#2a3a34'][Math.floor(r() * 3)], 1.2), y = 0.53 + s / 2; M(x, y, 0.42, s, s, s * 0.8, col, 0.9); M(x, y, 0.42 - s * 0.41, s * 0.84, s * 0.84, 0.02, hue('#8a9296'), 0.8)
          const z = FRONT + 0.42 - s * 0.43; this.at(c).rod([c + x - s * 0.1, y + s * 0.08, z], [c + x - s * 0.1, y + s * 0.08, z - 0.035], s * 0.13, hue('#d8dce0'), 14, ROOM); for (let k = 0; k < 3; k++) { const q = (k * Math.PI) / 3; this.at(c).rod([c + x + s * 0.2 - Math.cos(q) * s * 0.12, y - s * 0.1 - Math.sin(q) * s * 0.12, z - 0.03], [c + x + s * 0.2 + Math.cos(q) * s * 0.12, y - s * 0.1 + Math.sin(q) * s * 0.12, z - 0.03], 0.012, hue('#e8d8a0'), 5, ROOM) }
        }
        for (let k = 0; k < 8; k++) { const q = -0.5 + k * 0.17; M(q, 0.6, 0.3, 0.1, 0.12, 0.05, hue(k % 2 ? '#d8a83a' : '#b8bcc2', 1.2)); this.at(c).rod([c + q - 0.03, 0.66, FRONT + 0.3], [c + q - 0.03, 0.72, FRONT + 0.3], 0.008, hue('#d8dce0'), 5, ROOM); this.at(c).rod([c + q + 0.03, 0.66, FRONT + 0.3], [c + q + 0.03, 0.72, FRONT + 0.3], 0.008, hue('#d8dce0'), 5, ROOM); M(q, 0.725, 0.3, 0.075, 0.014, 0.016, hue('#d8dce0')) }
        this.b(1, c - 2.9, 2.55, 0.35, 0.6, 0.5, 0.12, hue('#1a1c1e'), METAL)
      } else if (id === 'newsrec') { // covers in racks, papers in heaps
        for (const x of [-1.6, 1.72]) { P('covers', x, 2.0, 0.5, 1.12, 0.8, 1.15, x < 0 ? [0, 0, 0.72, 1] : [0.28, 0, 1, 1]); P('covers', x, 1.14, 0.42, 1.12, 0.8, 1.1, x < 0 ? [0.28, 0, 1, 1] : [0, 0, 0.72, 1]); M(x, 1.58, 0.47, 1.16, 0.03, 0.12, hue('#c0b49a')); M(x, 0.72, 0.4, 1.16, 0.03, 0.12, hue('#c0b49a')) }
        for (let k = 0; k < 6; k++) { const q = -1.95 + k * 0.78, h = 0.12 + r() * 0.16; this.b(1, c + q, 0.53 + h / 2, -0.33, 0.6, h, 0.42, hue('#cfc9ba'), STACK, 0, 0.8); this.lit.quad([c + q + 0.3, 0.535 + h, FRONT + 0.12], [c + q - 0.3, 0.535 + h, FRONT + 0.12], [c + q - 0.3, 0.55 + h, FRONT + 0.54], [c + q + 0.3, 0.55 + h, FRONT + 0.54], [0, 1, 0], [1, 1, 1], 1, 0.75, 0, 0, [(896 + (k % 2) * 320) / 2048, 1 - 768 / 1024, (1216 + (k % 2) * 320) / 2048, 1 - 512 / 1024]) }
        // and a stand out on the pavement
        const st = (x: number) => { this.feet.push([c + x, FRONT - 0.36, 0.95, 0.5]); this.b(1, c + x, 0.42, 0.36, 1.3, 0.06, 0.5, hue('#5a4a38')); for (const q of [-0.6, 0.6]) this.b(1, c + x + q, 0.26, 0.36, 0.05, 0.28, 0.44, hue('#4a3c2e')); this.b(1, c + x, 0.52, 0.36, 1.2, 0.14, 0.42, hue('#cfc9ba'), STACK, 0, 0.55); this.lit.quad([c + x + 0.62, 0.6, FRONT - 0.58], [c + x - 0.62, 0.6, FRONT - 0.58], [c + x - 0.62, 0.62, FRONT - 0.12], [c + x + 0.62, 0.62, FRONT - 0.12], [0, 1, 0], [1, 1, 1], 1, 0.62, 0, 0, [896 / 2048, 1 - 768 / 1024, 1536 / 2048, 1 - 512 / 1024]) }
        st(-1.2); st(0.75)
      } else { // cards from top to bottom, a desk, two chairs
        P('cards', -1.6, 1.68, 0.12, 1.1, 2.1, 1.0, [0, 0, 0.67, 1]); P('cards', 1.72, 1.68, 0.12, 0.9, 2.1, 1.0, [0.33, 0, 1, 1])
        M(0.9, 0.86, 2.4, 1.9, 0.06, 0.8, hue('#a08a6a')); M(0.9, 0.5, 2.1, 1.8, 0.7, 0.05, hue('#8a7658')); M(0.5, 1.12, 2.4, 0.55, 0.38, 0.05, hue('#22262a')); for (const x of [-1.6, -0.9]) { M(x, 0.55, 2.2, 0.46, 0.06, 0.46, hue('#2a4a7a')); M(x, 0.85, 2.44, 0.46, 0.5, 0.05, hue('#2a4a7a')) }
        P('cards', 0.08, 0.84, 0.2, 2.1, 0.525, 0.9, [0, 0.25, 1, 0.5]); M(0.08, 0.84, 0.24, 2.14, 0.56, 0.03, hue('#7a5a3a'))
      }
      if (i % 2 === 0) this.awning(1, a - 0.2, b + 0.1, 3.02, 0.9, hue(['#7a1a1a', '#1f3f7a', '#1f5a3a'][i % 3]), 1)
    })
  }

  // -------------------------------------------------------------- the way down to the trains

  private stairs() {
    const { x0, x1, z0, z1 } = HOLE, B = this.solid[1], tile = hue('#9aa4ac'), K = 0.62, zm = (z0 + z1) / 2, W = z1 - z0, run = 0.3, rise = 0.165
    for (let i = 0; i < 17; i++) {
      const x = x1 - 0.35 - i * run, y = UP - i * rise
      B.quad([x, y - rise, z1], [x, y - rise, z0], [x, y, z0], [x, y, z1], [1, 0, 0], hue('#4a4844'), ROOM, 0, K * 1.9); B.quad([x, y - rise, z0], [x, y - rise, z1], [x - run, y - rise, z1], [x - run, y - rise, z0], [0, 1, 0], hue('#8d8982'), ROOM, 0, K * 2.4)
      B.box(x - 0.03, y - rise + 0.17, zm, 0.05, 0.012, W, hue('#d8a82a'), ROOM, 0, 1.2)
    }
    B.quad([x1, UP, z0], [x1 - 0.35, UP, z0], [x1 - 0.35, UP, z1], [x1, UP, z1], [0, 1, 0], hue('#8a8680'), ROOM, 0, K)
    for (const [z, n] of [[z0, 1], [z1, -1]]) { B.quad([x0 - 1, -3.4, z], [x1, -3.4, z], [x1, UP, z], [x0 - 1, UP, z], [0, 0, n], tile, WHITE_TILE, 0, K * 2.6, 0, undefined, hue('#5a6268')); B.quad([x0 - 1, -1.0, z + n * 0.004], [x1, -1.0, z + n * 0.004], [x1, -0.8, z + n * 0.004], [x0 - 1, -0.8, z + n * 0.004], [0, 0, n], hue('#1560b8'), ROOM, 0, K * 1.5) }
    B.quad([x0 - 0.05, -3.4, z0], [x0 - 0.05, -3.4, z1], [x0 - 0.05, UP, z1], [x0 - 0.05, UP, z0], [1, 0, 0], tile, WHITE_TILE, 0, K * 1.9, 0, undefined, hue('#7a848c'))
    // a low wall, glass above it, a steel roof with light under it
    const steel = hue('#8f9498', 0.55)
    for (const z of [z0 - 0.06, z1 + 0.06]) {
      B.box((x0 + x1) / 2, 0.28, z, x1 - x0 + 0.1, 0.36, 0.12, hue('#8c8a86'), TILES, 4); B.box((x0 + x1) / 2, 1.2, z, x1 - x0, 0.05, 0.06, steel, METAL); B.box((x0 + x1) / 2, 2.36, z, x1 - x0, 0.05, 0.06, steel, METAL)
      for (let i = 0; i <= 4; i++) B.box(x0 + ((x1 - x0) * i) / 4, 1.4, z, 0.07, 2.5, 0.09, steel, METAL)
      this.glass.quad([x0, 0.46, z], [x1, 0.46, z], [x1, 2.36, z], [x0, 2.36, z], [0, 0, -1], [1, 1, 1], 9)
      const h = z < zm ? z + 0.14 : z - 0.14; B.rod([x1 - 0.2, UP + 0.95, h], [x1 - 0.35 - 16 * run, UP + 0.95 - 16 * rise, h], 0.024, hue('#d8dce0'), 8, ROOM)
    }
    B.box((x0 + x1) / 2 - 0.05, 2.78, zm, x1 - x0 + 0.9, 0.16, W + 0.7, hue('#6a7076')); B.box((x0 + x1) / 2, 2.66, zm, x1 - x0 + 0.5, 0.06, W + 0.3, hue('#5d6266'), METAL)
    for (const z of [zm - 0.5, zm + 0.5]) B.box((x0 + x1) / 2 + 0.1, 2.61, z, x1 - x0 - 0.2, 0.03, 0.12, hue('#eef6ff', 3.0), LAMP)
    // its sign, over the mouth and along the street side
    B.box(x1 + 0.36, 2.98, zm, 0.12, 0.46, W + 0.6, hue('#0d1118'), METAL); this.face(this.lit, 'way', x1 + 0.425, 2.98, zm, W + 0.5, 0.29, 1, 'x', [1, 1.05, 0, 0]); this.face(this.lit, 'way', x1 + 0.295, 2.98, zm, W + 0.5, 0.29, -1, 'x', [1, 1.05, 0, 0])
    B.box(x1 - 1.9, 2.98, z0 - 0.3, 3.0, 0.46, 0.1, hue('#0d1118'), METAL); this.face(this.lit, 'way', x1 - 1.9, 2.98, z0 - 0.355, 2.9, 0.36, -1, 'z', [1, 1.05, 0, 0]); this.face(this.lit, 'way', x1 - 1.9, 2.98, z0 - 0.245, 2.9, 0.36, 1, 'z', [1, 1.05, 0, 0])
    for (const x of [x1 + 0.9, x1 - 1.5, x1 - 3.8]) this.glow.add(x, 1.9, zm, hue('#e4f0ff'), 0.95, 6.5)
    this.halos.push({ x: x1 - 0.6, y: 2.2, z: zm, r: 3.4, c: hue('#cfe2ff', 0.7) })
  }

  // -------------------------------------------------------------- road, wires, lamps, rails

  private street() {
    for (const s of [-1, 1]) {
      for (let x = -120; x < 120; x += 24) this.solid[Math.max(0, Math.min(4, Math.floor((x + 77) / 26)))].quad([x, 0, s * KERB], [x + 24, 0, s * KERB], [x + 24, UP, s * KERB], [x, UP, s * KERB], [0, 0, -s], hue('#8a857c'), PLASTER, 2)
      // railings, open where you cross and at the stairs
      for (let x = -46; x < 46; x += 2) {
        if (Math.abs(x + 1 - CROSS) < 2.2) continue
        const B = this.at(x), z = s * 6.56, c = hue('#8b9092', 0.5)
        for (const y of [1.08, 0.94, 0.26]) B.box(x + 1, y, z, 1.96, y > 1 ? 0.05 : 0.03, 0.035, c, METAL)
        B.box(x + 0.02, 0.6, z, 0.06, 1.0, 0.06, c, METAL); for (let i = 1; i < 13; i++) B.rod([x + i * 0.152, 0.26, z], [x + i * 0.152, 0.94, z], 0.0085, c, Math.abs(x) < 28 ? 4 : 3, METAL)
      }
      // lamps on alternate sides, an arm out over the road
      for (let x = -112; x <= 112; x += 28) {
        const q = x + (s > 0 ? 13.6 : 0), z = s * 6.95, B = this.at(q), c = hue('#5b6063', 0.5)
        B.rod([q, 0, z], [q, 8.6, z], 0.085, c, 8, METAL, 0, 0.055); B.rod([q, 8.6, z], [q, 8.95, s * 4.4], 0.04, c, 6, METAL); B.box(q, 8.93, s * 4.1, 0.26, 0.1, 0.8, c, METAL); B.box(q, 8.87, s * 4.1, 0.2, 0.02, 0.62, hue('#ffbe72', 9), LAMP); B.box(q, 0.55, z, 0.24, 0.9, 0.24, c, METAL); this.feet.push([q, z, 0.4, 0.4]); if (s > 0 && Math.abs(q) < 26) this.ground.blocks.push([q - 0.15, q + 0.15, z - 0.15, z + 0.15])
        for (const [y, k] of [[7.4, 1.5], [4.5, 0.75], [1.8, 0.5]]) this.glow.add(q, y, s * 4.0, hue('#ffab5c'), k, 10)
        this.halos.push({ x: q, y: 8.6, z: s * 4.1, r: 2.6, c: hue('#ffb060', 1.5) })
      }
    }
    // the tram's wires, and the spans that hold them, from wall to wall
    const B = (x: number) => this.at(x), wire = hue('#0b0a0a')
    for (let x = -112; x < 112; x += 14) {
      for (const z of [-1.5, 1.5]) B(x).rod([x, 5.62, z], [x + 14, 5.62, z], 0.011, wire, 3)
      for (const s of [-1, 1]) { let [py, pz] = [7.1, FRONT * s]; for (let j = 1; j <= 5; j++) { const k = j / 5, z = s * FRONT * (1 - k), y = 5.98 + 1.12 * (1 - k) ** 2; B(x).rod([x, py, pz], [x, y, z], 0.01, wire, 3); py = y; pz = z } }
      for (const z of [-1.5, 1.5]) { B(x).rod([x, 5.62, z], [x, 6.04, z], 0.02, hue('#2a2420'), 4); B(x).rod([x - 0.5, 5.7, z], [x + 0.5, 5.7, z], 0.012, wire, 3) }
    }
    // other cables, for telephones and lights, from house to house across the street
    const r = dice(8); for (let i = 0; i < 9; i++) { const x = -44 + i * 11 + r() * 4, dx = (r() - 0.5) * 9, y = 9 + r() * 6; let p: Three = [x, y, -FRONT]; for (let j = 1; j <= 7; j++) { const k = j / 7, q: Three = [x + dx * k, y - 1.5 * 4 * k * (1 - k), -FRONT + 2 * FRONT * k]; B(x).rod(p, q, 0.012, wire, 3); p = q } }
  }

  /** Bamboo tied with nylon, up the front of one house, with green net over it and a work lamp left on inside. */
  private scaffold() {
    const s = -1, x0 = 6.2, x1 = 16.8, B = this.at(11), r = dice(4), top = 27, z = (d: number) => s * (FRONT - d), c = () => hue(['#b08a4a', '#a07a3c', '#c29a58', '#8f7038'][Math.floor(r() * 4)], 0.85)
    for (const d of [0.45, 1.35]) {
      for (let x = x0; x <= x1 + 0.01; x += 1.325) for (let y = 3.6; y < top - 1; y += 5.4) B.rod([x + (r() - 0.5) * 0.12, y - 0.5, z(d + (r() - 0.5) * 0.06)], [x + (r() - 0.5) * 0.12, Math.min(top + r(), y + 5.9), z(d)], 0.045, c(), 6, BAMBOO)
      for (let y = 3.7; y < top; y += d > 1 ? 1.75 : 3.5) B.rod([x0 - 0.5 - r() * 0.4, y + (r() - 0.5) * 0.1, z(d + 0.07)], [x1 + 0.4 + r() * 0.5, y + (r() - 0.5) * 0.14, z(d + 0.07)], 0.04, c(), 6, BAMBOO)
    }
    for (let y = 3.7; y < 22; y += 3.5) for (let x = x0; x <= x1; x += 2.65) B.rod([x, y, z(0)], [x, y, z(1.5)], 0.035, c(), 5, BAMBOO)
    for (const [a, b] of [[x0, x1 - 2], [x1, x0 + 2]]) for (let y = 4; y < 22; y += 9) B.rod([a, y, z(1.45)], [b, y + 9, z(1.45)], 0.04, c(), 6, BAMBOO)
    // the tray that catches what falls, over the pavement
    for (let x = x0; x <= x1; x += 1.325) { B.rod([x, 3.6, z(0.3)], [x, 4.5, z(3.1)], 0.04, c(), 5, BAMBOO); B.rod([x, 0.12, z(1.4)], [x, 3.7, z(1.4)], 0.045, c(), 6, BAMBOO) }
    B.quad([x0 - 0.2, 4.56, z(3.1)], [x1 + 0.2, 4.56, z(3.1)], [x1 + 0.2, 3.66, z(0.2)], [x0 - 0.2, 3.66, z(0.2)], [0, 0.95, 0.3], hue('#6a6f72'), SHUTTER, 2)
    B.rod([x0 - 0.3, 4.52, z(3.1)], [x1 + 0.3, 4.52, z(3.1)], 0.045, c(), 6, BAMBOO)
    for (const [x, y] of [[9, 7.4], [14, 12.5]]) { B.box(x, y, z(0.8), 0.2, 0.2, 0.2, hue('#ffe2ae', 7), LAMP); this.glow.add(x, y, z(1.0), hue('#ffd9a0'), 2.0, 9); this.halos.push({ x, y, z: z(1.6), r: 2.6, c: hue('#ffd9a0', 0.9) }) }
    // the net, in widths that overlap and sag
    const N = new Bag(), W = 2.12
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const a = x0 - 0.15 + i * W, b = a + W + 0.14, y0 = 4.9 + j * 5.4, y1 = y0 + 5.5; if (i === 2 && j === 0) continue; N.quad([a, y0, z(1.52 + (i % 2) * 0.03)], [b, y0, z(1.52 + (i % 2) * 0.03)], [b, y1, z(1.52 + (i % 2) * 0.03)], [a, y1, z(1.52 + (i % 2) * 0.03)], [0, 0, 1], hue('#1f8a4a'), i + j * 5) }
    this.net = N
  }
  private net!: Bag

  /** The red lamp on each push button, in one mesh. */
  private waits() {
    const g = this.buttons.map((q) => new THREE.BoxGeometry(0.07, 0.045, 0.012).translate(q.x, q.y + 0.07, q.z + Math.sign(q.z) * 0.012))
    this.wait = new THREE.Mesh(mergeGeometries(g)!, new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.5, 0.2) }))
    this.wait.visible = false
    this.root.add(this.wait)
  }

  /** The things that stand about. */
  private clutter() {
    const P = (x: number, z: number) => { this.ground.blocks.push([x - 0.45, x + 0.45, z - 0.3, z + 0.3]) }, g = hue('#4f6a5c', 0.55), S = (x: number, y: number, z: number, w: number, h: number, d: number, c: Three, kind = 0, k = 0) => this.at(x).box(x, y, z, w, h, d, c, kind, k)
    // power boxes
    for (const [x, z] of [[-6.9, 7.05], [11.4, 7.05], [-31, -7.1], [2.8, -7.1], [21, -7.1], [31, 7.05]]) { this.feet.push([x, z, 0.75, 0.5]); S(x, 0.77, z, 0.95, 1.3, 0.42, g, METAL); S(x, 1.45, z, 1.0, 0.06, 0.48, hue('#5d7a6a', 0.6)); for (const e of [-0.235, 0.235]) S(x + e, 0.78, z - 0.215 * Math.sign(z), 0.012, 1.15, 0.012, hue('#1c2420')); this.lit.quad([x + 0.2 * Math.sign(z), 0.95, z - 0.217 * Math.sign(z)], [x - 0.2 * Math.sign(z), 0.95, z - 0.217 * Math.sign(z)], [x - 0.2 * Math.sign(z), 1.25, z - 0.217 * Math.sign(z)], [x + 0.2 * Math.sign(z), 1.25, z - 0.217 * Math.sign(z)], [0, 0, 1], [1, 1, 1], 1, 0.22, 0, 0, [704 / 2048, 0.002, 896 / 2048, 1 - 816 / 1024]); if (z > 0 && x < 26) P(x, z) }
    // orange bins, a hydrant, crates and sacks by the kerb
    for (const [x, z] of [[4.6, 7.0], [-16.6, 7.0], [23, 7.0], [-6, -7.0], [15, -7.0]]) { const B = this.at(x); this.feet.push([x, z, 0.45, 0.45]); B.rod([x, UP, z], [x, 0.95, z], 0.23, hue('#d8651a', 0.5), 14); B.rod([x, 0.95, z], [x, 1.08, z], 0.245, hue('#6a3a14', 0.6), 14, 0, 0, 0.16); S(x, 0.8, z + 0.2, 0.26, 0.1, 0.08, hue('#120a06')); if (z > 0) P(x, z) }
    { const x = -3.4, z = 7.0, B = this.at(x), c = hue('#b01a14'); B.rod([x, UP, z], [x, 0.7, z], 0.095, c, 12, METAL); B.rod([x, 0.7, z], [x, 0.84, z], 0.12, c, 12, METAL, 0, 0.03); B.rod([x - 0.2, 0.52, z], [x + 0.2, 0.52, z], 0.055, c, 10, METAL); B.rod([x, UP, z], [x, 0.18, z], 0.15, c, 12, METAL); P(x, z) }
    const r = dice(14)
    for (const [x, z] of [[13.6, 9.9, 7], [-11, 9.95, 5], [-17, -9.7, 7], [19.5, -9.6, 6], [27, 9.8, 6], [-2, -9.8, 5]]) this.feet.push([x - 0.24, z, 0.85, 0.5])
    for (const [x, z, n] of [[13.6, 9.9, 7], [-11, 9.95, 5], [-17, -9.7, 7], [19.5, -9.6, 6], [27, 9.8, 6], [-2, -9.8, 5]]) for (let i = 0; i < n; i++) { const w = 0.42 + r() * 0.12, l = i % 3; S(x - 0.5 + (i % 2) * 0.52 + r() * 0.06, UP + 0.15 + l * 0.3, z + (r() - 0.5) * 0.08, w, 0.28, 0.4, hue(['#9a7a4e', '#a3835a', '#d8d6cc', '#1f5fb0', '#8a6a42'][Math.floor(r() * 5)], 0.85), CARTON, r() * 9) }
    this.ground.blocks.push([12.9, 14.3, 9.6, 10.4], [-11.7, -10.3, 9.65, 10.4])
    // signals where you cross
    for (const [x, s] of [[CROSS + 2.5, 1], [CROSS - 2.5, -1]]) {
      const z = s * 6.72, B = this.at(x), L = this.signals; this.feet.push([x, z, 0.3, 0.3])
      B.rod([x, UP, z], [x, 3.5, z], 0.055, hue('#c8cbcc', 0.6), 10, METAL); for (let i = 0; i < 4; i++) B.rod([x, UP + 0.02 + i * 0.44, z], [x, UP + 0.24 + i * 0.44, z], 0.058, hue('#16181a'), 10, METAL)
      S(x - 0.02 * s, 2.45, z - s * 0.02, 0.34, 0.68, 0.24, hue('#08090a')); this.face(L, 'man', x - 0.02 * s, 2.45, z + s * 0.105, 0.3, 0.6, s, 'z', [3, 0, 0, 0]); this.face(L, 'man', x - 0.02 * s, 2.45, z - s * 0.145, 0.3, 0.6, -s, 'z', [3, 0, 0, 0])
      S(x, 3.55, z, 0.34, 0.95, 0.28, hue('#08090a')); for (const [i, c] of [[0, '#ff2214'], [1, '#ffa01a'], [2, '#1affa0']] as const) for (const e of [-1, 1]) for (const [k, h] of [[0.095, 1], [0.05, 1.6]]) L.rod([x + e * 0.172, 3.85 - i * 0.29, z], [x + e * (0.176 + 0.004 * h), 3.85 - i * 0.29, z], k, hue(c, 2.6 * h), 14, i, 0, 0.001)
      for (const i of [-1, 0, 1]) S(x, 3.82 + i * 0.29 - 0.17, z, 0.5, 0.02, 0.2, hue('#08090a'))
      S(x, 1.15, z + s * 0.07, 0.14, 0.24, 0.1, hue('#e0b020', 0.7)); this.ground.blocks.push([x - 0.15, x + 0.15, z - 0.15, z + 0.15])
    }
    // where the trams stop: a strip of kerb between them and the other traffic, railed on the side that is not theirs
    for (const s of [-1, 1]) {
      const z = s * 2.9, x0 = TRAM - 5.5, x1 = TRAM + 5.5, c = hue('#8b9092', 0.5)
      for (let x = x0; x < x1; x += 2.75) S(x + 1.375, 0.08, z, 2.75, 0.16, 0.56, hue('#77736b', 0.8), PLASTER, 5)
      for (let i = 0; i < 22; i++) S(x0 + 0.25 + i * 0.5, 0.163, z - s * 0.24, 0.25, 0.006, 0.07, hue('#d8a82a', 0.7))
      for (let x = x0 + 0.3; x < x1; x += 1.733) { S(x, 0.68, z + s * 0.24, 0.05, 1.04, 0.05, c, METAL); if (x + 1.8 < x1) { for (const y of [1.18, 0.75, 0.36]) S(x + 0.866, y, z + s * 0.24, 1.73, 0.035, 0.035, c, METAL) } }
      for (const e of [x0 + 0.05, x1 - 0.05]) { const B = this.at(e); B.rod([e, 0.1, z], [e, 1.15, z], 0.12, hue('#d8b02a', 0.8), 14); B.rod([e, 0.5, z], [e, 0.8, z], 0.123, hue('#141414'), 14); B.rod([e, 1.15, z], [e, 1.34, z], 0.1, hue('#ffd98a', 1.6), 14, LAMP); this.glow.add(e, 1.5, z, hue('#ffcf80'), 0.25, 4) }
      const px = TRAM + 3.4 * s, B = this.at(px); B.rod([px, 0.16, z + s * 0.2], [px, 3.0, z + s * 0.2], 0.04, hue('#1f5a3a'), 10, METAL); S(px, 2.75, z + s * 0.2, 0.62, 0.5, 0.08, hue('#0f3a26'), METAL)
      for (const d of [-1, 1]) this.face(this.lit, 'tram', px, 2.75, z + s * 0.2 + d * 0.042, 0.58, 0.46, d, 'z', [1, 1.0, 0, 0])
    }
    // plants outside doors, a trolley, umbrellas in a bucket
    for (const [x, z] of [[-13.6, 10.1], [1.0, 10.1], [22.8, 10.1], [-1.4, -10], [28, -10]]) { this.feet.push([x, z, 0.34, 0.34]); this.at(x).rod([x, UP, z], [x, 0.42, z], 0.13, hue('#7a3a22'), 10, 0, 0, 0.17); for (let i = 0; i < 40; i++) {
      const a = r() * 6.28, k = 0.1 + r() * 0.2, h = 0.6 + r() * 0.5, cx = Math.cos(a), sz = Math.sin(a) * 0.75, m: Three = [x + cx * k * 0.55, h, z + sz * k * 0.55], e: Three = [x + cx * k * 1.7, h - 0.02 - r() * 0.16, z + sz * k * 1.7], t = 0.022 + r() * 0.014, c = hue('#2a5c30', 0.45 + r() * 0.6), B = this.at(x)
      B.quad([x - sz * 0.01, 0.42, z], [x + sz * 0.01, 0.42, z], [m[0] + sz * t, m[1], m[2] - cx * t], [m[0] - sz * t, m[1], m[2] + cx * t], [cx * 0.7, 0.6, sz * 0.7], c); B.quad([m[0] - sz * t, m[1], m[2] + cx * t], [m[0] + sz * t, m[1], m[2] - cx * t], e, e, [cx * 0.3, 0.95, sz * 0.3], c)
    } }
    { const x = 9.9, z = 9.75; this.feet.push([x, z, 0.85, 0.55]); S(x, 0.36, z, 1.1, 0.04, 0.6, hue('#3f6f9a'), METAL); for (const e of [-0.45, 0.45]) for (const f of [-0.22, 0.22]) this.at(x).rod([x + e, UP + 0.08, z + f - 0.02], [x + e, UP + 0.08, z + f + 0.02], 0.075, hue('#111'), 10); for (const f of [-0.27, 0.27]) this.at(x).rod([x + 0.55, 0.36, z + f], [x + 0.62, 1.05, z + f], 0.016, hue('#9aa0a2'), 6, METAL); this.at(x).rod([x + 0.62, 1.05, z - 0.27], [x + 0.62, 1.05, z + 0.27], 0.016, hue('#9aa0a2'), 6, METAL); for (let i = 0; i < 4; i++) S(x - 0.25 + (i % 2) * 0.46, 0.53 + Math.floor(i / 2) * 0.3, z, 0.44, 0.29, 0.46, hue(['#a3835a', '#9a7a4e', '#d8d6cc', '#a3835a'][i], 0.8), CARTON, i); this.ground.blocks.push([x - 0.6, x + 0.7, z - 0.35, z + 0.6]) }
    { const x = -2.1, z = 10.1; this.feet.push([x, z, 0.32, 0.32]); this.at(x).rod([x, UP, z], [x, 0.55, z], 0.15, hue('#8a1a1a'), 12, METAL, 0, 0.17); for (let i = 0; i < 7; i++) { const a = i * 0.9; this.at(x).rod([x, 0.3, z], [x + Math.cos(a) * 0.14, 1.0, z + Math.sin(a) * 0.12], 0.012, hue(['#c4151c', '#1560b8', '#222', '#2f8a4a', '#d8a82a', '#b8708a', '#222'][i]), 5, 0, 0, 0.035) } }
  }

  // -------------------------------------------------------------- putting it on the graphics card

  private lights(neon: THREE.Texture, sheet: THREE.Texture, art: THREE.Texture) {
    // the metal behind the tubes: dark paint, lit by them
    this.add(this.back, SIGN_V, `${SEEN} ${LIGHT.replace('uniform float t;', '')} ${POWER} uniform sampler2D uNeon;
      void main() { float on = power( k, u ) * struck( k.x, w ); vec3 a = dye( textureLod( uNeon, u, 4.6 ).rgb, k.z ), b = dye( textureLod( uNeon, u, 2.6 ).rgb, k.z ), f = dye( texture2D( uNeon, u ).rgb, k.z );
        vec3 g = lit( w + n * 0.5 ); gl_FragColor = vec4( air( ( a * 0.16 + b * 0.17 + f * 0.05 ) * on * k.y + vec3( 0.03 ) * ( g + 0.02 ) + across( w, reflect( normalize( w - cameraPosition ), n ) ) * 0.02, w ), 1.0 ); }`, { side: THREE.FrontSide }, { ...this.blown, uNeon: { value: neon } })
    const tubes = this.add(this.neon, SIGN_V, `${SEEN} ${POWER} uniform sampler2D uNeon;
      void main() { float on = power( k, u ) * struck( k.x, w ), d = distance( w, cameraPosition ); vec3 a = dye( texture2D( uNeon, u, -0.6 ).rgb, k.z ); float m = max( a.r, max( a.g, a.b ) );
        gl_FragColor = vec4( a * ( 0.55 + 2.7 * m * m ) * on * k.y * exp( -pow( d * 0.0105, 1.5 ) ), 1.0 ); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide }, { ...this.blown, uNeon: { value: neon } })
    tubes.renderOrder = 6
    // boxes with tubes inside them, brighter where a tube is and dirty at the edges; and everything printed
    this.add(this.lit, SIGN_V, `${SEEN} ${LIGHT.replace('uniform float t;', '')} ${NOISE} ${POWER} uniform sampler2D uSheet, uArt;
      void main() { vec3 a; float on = 1.0;
        if ( k.x > 0.5 ) { vec2 v = u; if ( k.w > 4.5 ) v.x = 0.001 + fract( u.x / 0.4375 + t * 0.045 ) * 0.4355; a = textureGrad( uArt, v, dFdx( u ), dFdy( u ) ).rgb * k.y; vec3 g = lit( w + n * 0.4 ); a += texture2D( uArt, u ).rgb * g * 0.25 * step( k.y, 0.7 ); }
        else { a = texture2D( uSheet, u, -0.5 ).rgb; on = power( vec4( w.x, k.yzw ), u ) * struck( k.z, w ); a = a * k.y * on * ( 0.82 + 0.22 * sin( w.y * 9.0 ) * sin( w.y * 9.0 ) ) * ( 0.8 + 0.3 * ns( w.yz * 1.6 + w.x ) ); }
        gl_FragColor = vec4( air( a, w ), 1.0 ); }`, { side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, { ...this.blown, uSheet: { value: sheet }, uArt: { value: art } })
    const lamps = this.add(this.signals, SIGN_V, `${SEEN} ${LIGHT} uniform sampler2D uArt; uniform float uShown;
      void main() { vec3 a; if ( k.x > 2.5 ) { float low = step( u.y, 1.0 - 896.0 / 1024.0 ), walk = step( uShown, 0.5 ); a = texture2D( uArt, u ).rgb * ( low == walk ? 1.7 : 0.012 ); } else a = c * ( abs( k.x - uShown ) < 0.5 ? 1.0 : 0.02 );
        gl_FragColor = vec4( air( a, w ), 1.0 ); }`, {}, { uArt: { value: art }, uShown: this.shown })
    lamps.name = 'signals'
    // shop glass only adds: what is across the street, smeared, more of it from the side
    const glass = this.add(this.glass, SIGN_V, `${SEEN} ${LIGHT} ${NOISE}
      void main() { vec3 V = normalize( w - cameraPosition ), N = normalize( n ), R = reflect( V, N ); float f = 0.04 + 0.96 * pow( 1.0 - abs( dot( V, N ) ), 5.0 );
        vec3 q = across( w, R ); float wipe = smoothstep( 0.35, 0.8, ns( w.xy * vec2( 1.3, 2.2 ) ) );
        gl_FragColor = vec4( q * f * 1.3 + ( lit( w - vec3( 0.0, 0.0, 0.5 ) ) ) * 0.010 * wipe, 1.0 ); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    glass.renderOrder = 5
    const net = this.add(this.net, `${PLACE} uniform float t; void main() { vec3 p = position; p.z += sin( t * 0.7 + p.x * 1.3 + p.y * 0.6 ) * 0.05; w = p; n = normal; c = color; u = uv; k = look; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`, `${SEEN} ${LIGHT} ${NOISE}
      void main() { float sag = sin( u.x * 3.14 ) * 0.5 + 0.5, fold = 0.62 + 0.38 * sin( w.x * 9.0 + 2.6 * ns( w.xy * vec2( 1.2, 0.35 ) + k.x ) ) * ns( w.xy * vec2( 2.0, 0.4 ) );
        vec3 g = lit( w + vec3( 0.0, 0.0, 0.6 ) ), b = lit( w - vec3( 0.0, 0.0, 0.7 ) );
        float hem = smoothstep( 0.03, 0.0, min( u.x, 1.0 - u.x ) * 0.6 ) + smoothstep( 0.015, 0.0, min( u.y, 1.0 - u.y ) );
        float weave = 0.5 + 0.12 * ns( w.xy * vec2( 0.8, 2.0 ) ); weave = mix( weave, 0.85, min( hem, 1.0 ) );
        vec3 a = c * fold * ( g * 0.75 + b * 0.55 * sag + NIGHT ) * 1.15; gl_FragColor = vec4( air( a, w ), weave ); }`, { transparent: true, depthWrite: false })
    net.renderOrder = 3
  }

  private ground_(art: THREE.Texture) {
    const u = { ...this.box, uMirror: this.e.mirrorTex, uArt: { value: art } }
    const flat = (rects: Cell[], y: number, f: string) => {
      const b = new Bag(); for (const [x0, x1, z0, z1] of rects) b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [1, 1, 1])
      const m = b.mesh(new THREE.ShaderMaterial({ uniforms: u, vertexShader: FLAT_V, fragmentShader: f }))
      this.root.add(m); this.e.floor.push(m) // out of the mirror's way
    }
    flat([[-124, 124, -KERB, KERB]], 0, ROAD_F)
    flat([[-124, 124, -FRONT - 0.3, -KERB], [HOLE.x1, 124, KERB, FRONT + 0.3], [-124, HOLE.x0, KERB, FRONT + 0.3], [HOLE.x0, HOLE.x1, KERB, HOLE.z0], [HOLE.x0, HOLE.x1, HOLE.z1, FRONT + 0.3]], UP, PAVE_F)
  }

  /** Low cloud lit from under by the city, and the street's own light at either end of it. */
  private surfaces() {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.box, vertexShader: 'varying vec3 q; void main() { q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `varying vec3 q; uniform float t; ${NOISE}
        void main() { vec3 d = normalize( q ); vec2 p = d.xz / max( d.y + 0.12, 0.05 ); float c = ns( p * 1.1 + t * 0.006 ) * 0.6 + ns( p * 2.7 - t * 0.009 ) * 0.28 + ns( p * 6.1 ) * 0.12;
          vec3 s = mix( vec3( 0.020, 0.018, 0.034 ), vec3( 0.062, 0.040, 0.050 ), smoothstep( 0.35, 0.8, c ) );
          s = mix( s, vec3( 0.056, 0.035, 0.045 ), exp( -max( d.y, 0.0 ) * 5.0 ) ); s += vec3( 0.075, 0.035, 0.03 ) * exp( -max( d.y, 0.0 ) * 7.0 ) * pow( abs( d.x ), 14.0 ) * smoothstep( -0.01, 0.10, d.y );
          // where the street bends away: towers beyond, all but lost in the haze
          vec2 e = d.zy / max( abs( d.x ), 0.01 ); for ( int i = 0; i < 2; i ++ ) { float k = float( i ), wide = 0.030 + 0.016 * k; vec2 q = vec2( e.x / wide + k * 0.4 + step( 0.0, d.x ) * 7.0, e.y ); float id = floor( q.x ), top = 0.10 + 0.24 * h0( id + k * 17.0 ) + 0.05 * k;
            if ( e.y > 0.0 && e.y < top && abs( d.x ) > 0.7 ) { s = mix( s, vec3( 0.040, 0.027, 0.036 ), 0.5 ); vec2 c = vec2( fract( q.x ) * 6.0, e.y * 170.0 ), f = fract( c ); s += step( 0.62, h1( floor( c ) + id * 9.0 ) ) * step( 0.25, f.x ) * step( f.x, 0.8 ) * step( 0.3, f.y ) * step( f.y, 0.8 ) * mix( vec3( 0.075, 0.048, 0.026 ), vec3( 0.042, 0.052, 0.066 ), h0( id ) ) * smoothstep( 0.0, 0.12, e.y ) * ( 0.4 + h1( floor( c ) + 3.0 ) ); } } gl_FragColor = vec4( s, 1.0 ); }`,
    }))
    sky.renderOrder = -1; sky.frustumCulled = false
    this.root.add(sky)
  }

  private weather() {
    const F = this.feet, sh = new Bag()
    for (const [x, z, w, d] of F) sh.quad([x - w, UP + 0.006, z + d], [x + w, UP + 0.006, z + d], [x + w, UP + 0.006, z - d], [x - w, UP + 0.006, z - d], [0, 1, 0], [0, 0, 0])
    this.add(sh, SIGN_V, `${SEEN} void main() { vec2 q = abs( u - 0.5 ) * 2.0; float a = smoothstep( 1.0, 0.42, q.x ) * smoothstep( 1.0, 0.42, q.y ); gl_FragColor = vec4( 0.0, 0.0, 0.0, a * 0.72 ); }`, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }).renderOrder = 1
    const spots = (n: number, set: (i: number) => { at: Three; more: [number, number, number, number]; c: Three }, v: string, f: string, blending: THREE.Blending, order: number) => {
      const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 3), b = new Float32Array(n * 4), c = new Float32Array(n * 3)
      g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv)
      for (let i = 0; i < n; i++) { const s = set(i); a.set(s.at, i * 3); b.set(s.more, i * 4); c.set(s.c, i * 3) }
      g.setAttribute('at', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('more', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = n
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, vertexShader: `attribute vec3 at; attribute vec4 more; attribute vec3 tint; varying vec2 u; varying vec3 c; varying vec4 m; varying vec3 w; uniform float t; ${v}`, fragmentShader: `varying vec2 u; varying vec3 c; varying vec4 m; varying vec3 w; ${f}`, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide }))
      m.frustumCulled = false; m.renderOrder = order
      this.root.add(m); return g
    }
    const towards = 'vec3 rx_ = vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ), ry_ = vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] );'
    // the damp air glows round every sign
    const H = this.halos
    const damp = spots(H.length, (i) => ({ at: [H[i].x, H[i].y, H[i].z], more: [H[i].r * 2, 0, 0, 0], c: H[i].c }),
      `void main() { ${towards} u = position.xy * 2.0; c = tint; m = more; w = at; float d = distance( at, cameraPosition ); m.y = smoothstep( 4.0, 13.0, d ) * exp( -d * 0.012 ); float s = min( more.x * 0.55, d * 0.6 ); vec3 p = at + normalize( cameraPosition - at ) * s + ( rx_ * position.x + ry_ * position.y ) * more.x * ( 1.0 - s / d ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
      'void main() { float r = length( u ); float k = pow( max( 1.0 - r, 0.0 ), 2.2 ); gl_FragColor = vec4( c * k * m.y * 0.085, 1.0 ); }', THREE.AdditiveBlending, 7)
    this.damp = damp.getAttribute('tint') as THREE.InstancedBufferAttribute
    // steam from the kitchens and one vent high on a wall
    this.puffs.push([-12.3, 5.4, 9.9, 1], [3.4, 6.2, -9.8, 1.2], [-6.5, 0.1, -4.4, 0.8])
    const n = 9, P = this.puffs.filter((p) => Math.abs(p[0]) < 40)
    spots(P.length * n, (i) => { const p = P[Math.floor(i / n)]; return { at: [p[0], p[1], p[2]], more: [(i % n) / n, p[3], i * 1.7, 0], c: [1, 1, 1] } },
      `void main() { ${towards} float l = fract( t * 0.13 + more.x ); u = uv; m = vec4( l, more.y, more.z, 0.0 ); c = tint; vec3 q = at + vec3( sin( l * 5.0 + more.z ) * 0.25 * l + l * l * 0.7, l * 2.7, 0.0 ) * more.y; float s = ( 0.35 + l * 1.5 ) * more.y; w = q + ( rx_ * position.x + ry_ * position.y ) * s; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`,
      `${LIGHT} ${NOISE} void main() { vec2 q = u - 0.5; float r = length( q ) * 2.0; float a = smoothstep( 1.0, 0.1, r ) * ( ns( u * 3.0 + vec2( m.z, m.z * 0.3 - t * 0.25 ) ) * 0.7 + ns( u * 7.0 + m.z - t * 0.2 ) * 0.3 ); a *= smoothstep( 0.0, 0.12, m.x ) * pow( 1.0 - m.x, 1.4 ) * 0.42; gl_FragColor = vec4( ( lit( w ) * 0.5 + 0.03 ), a ); }`, THREE.NormalBlending, 8)
    // drops from awnings and the feet of signs
    const D = this.drips.filter((p) => Math.abs(p[0]) < 32), r = dice(6)
    spots(D.length * 2, (i) => ({ at: D[i >> 1], more: [r(), 1.2 + r() * 2.6, 0, 0], c: [1, 1, 1] }),
      `void main() { ${towards} float k = fract( t / more.y + more.x ) * more.y, fall = 4.9 * k * k; u = uv; m = vec4( step( fall, at.y - 0.1 ), 0.0, 0.0, 0.0 ); c = tint; w = vec3( at.x, at.y - fall, at.z ); vec3 p = w + rx_ * position.x * 0.011 + vec3( 0.0, position.y * ( 0.03 + k * 0.22 ), 0.0 ); gl_Position = projectionMatrix * viewMatrix * vec4( p, m.x ); if ( m.x < 0.5 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }`,
      `${LIGHT} void main() { gl_FragColor = vec4( ( lit( w ) * 0.5 + 0.05 ) * ( 1.0 - abs( u.x - 0.5 ) * 2.0 ), 1.0 ); }`, THREE.AdditiveBlending, 9)
  }

  /** Something quiet on each shop's screen until the lead hangs a film there. */
  private screens() {
    const draw: Record<string, (c: C) => void> = {
      tradepulse: (c) => { const r = dice(3); let y = 80; for (let i = 0; i < 30; i++) { const o = y; y = Math.max(20, Math.min(124, y + (r() - 0.52) * 26)); c.fillStyle = y < o ? '#2fe08a' : '#ff5a48'; c.fillRect(6 + i * 8.2, Math.min(o, y), 5, Math.max(2, Math.abs(y - o))); c.fillRect(8 + i * 8.2, Math.min(o, y) - 5, 1.2, Math.abs(y - o) + 10) } },
      fraudguard: (c) => { const r = dice(8); for (let i = 0; i < 380; i++) { const bad = r() < 0.05; c.fillStyle = bad ? '#ff5a48' : '#2c7f98'; c.beginPath(); c.arc(bad ? 150 + r() * 80 : r() * 256, bad ? 24 + r() * 46 : 30 + r() * 110, bad ? 2.6 : 1.5, 0, 7); c.fill() } },
      newsrec: (c) => { for (let i = 0; i < 6; i++) { const x = 10 + (i % 3) * 82, y = 12 + Math.floor(i / 3) * 66; c.fillStyle = '#1d2530'; c.fillRect(x, y, 74, 58); c.fillStyle = ['#c98f5a', '#5a86b8', '#4f9a68', '#b85a7a', '#8a6ab8', '#c2b05a'][i]; c.fillRect(x, y, 74, 32); c.fillStyle = '#aeb8c4'; c.fillRect(x + 5, y + 38, 60, 4); c.fillRect(x + 5, y + 46, 42, 3) } },
      jobhunt: (c) => { for (let i = 0; i < 8; i++) { const ok = i % 3 !== 1; c.fillStyle = '#1b222c'; c.fillRect(10, 8 + i * 16.4, 236, 13); c.fillStyle = ok ? '#2fe08a' : '#ff5a48'; c.fillRect(14, 12 + i * 16.4, 5, 5); c.fillStyle = ok ? '#c2ccd8' : '#5a626c'; c.fillRect(26, 12 + i * 16.4, 90 + ((i * 37) % 60), 4); c.fillRect(200, 12 + i * 16.4, 38, 4) } },
    }
    for (const { id, screen } of this.shops) {
      const m = screen.material as THREE.MeshBasicMaterial
      if (m.map) continue // the lead was quicker
      m.map = sign(256, 144, (c, w, h) => { c.fillStyle = '#0a0e14'; c.fillRect(0, 0, w, h); draw[id]?.(c) })
      m.color.setScalar(1); m.needsUpdate = true
    }
  }

  /** Lets somebody made of three's own materials stand in the street's coloured light. `at` is how much, 0 when they are elsewhere. */
  at_ = { value: 1 }
  bathe(mats: THREE.MeshStandardMaterial[]) {
    for (const m of mats) {
      const before = m.onBeforeCompile, key = m.customProgramCacheKey()
      m.onBeforeCompile = (s, r) => {
        before.call(m, s, r)
        Object.assign(s.uniforms, { uGlow: this.box.uGlow, uWay: this.box.uWay, uBathe: this.at_ })
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNight;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 night_ = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\nnight_ = instanceMatrix * night_;\n#endif\nvNight = ( modelMatrix * night_ ).xyz;')
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNight; uniform float uBathe; ${LIGHT.replace('uniform float t;', '').slice(0, LIGHT.replace('uniform float t;', '').indexOf('const vec3 NIGHT'))}`)
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          if ( uBathe > 0.0 ) {
            vec3 nn_ = inverseTransformDirection( normal, viewMatrix ), g_ = lit( vNight + nn_ * 0.4 ), d_ = way( vNight + nn_ * 0.4 ); float m_ = min( length( d_ ), 1.0 ); d_ /= max( m_, 0.001 );
            reflectedLight.indirectDiffuse += material.diffuseColor * g_ * mix( 0.62, max( dot( nn_, d_ ) * 0.72 + 0.28, 0.0 ) * 1.35, m_ ) * uBathe;
            vec3 e_ = inverseTransformDirection( normalize( vViewPosition ), viewMatrix );
            reflectedLight.indirectSpecular += g_ * m_ * pow( max( dot( nn_, normalize( d_ + e_ ) ), 0.0 ), 24.0 ) * ( 1.0 - material.roughness ) * 0.6 * uBathe;
          }`)
      }
      m.customProgramCacheKey = () => `${key}-night`
      m.needsUpdate = true
    }
  }

  step(dt: number, cam: THREE.Vector3) {
    this.t.value += dt
    const now = performance.now()
    if (beenAway(this.seen, now)) { this.asked = false; this.switches.reset(); this.flicker(0) }
    this.flicker(Math.min(dt, 0.05))
    this.seen = now
    if (this.asked && this.signal === 'red') this.asked = false
    if (this.wait) this.wait.visible = this.asked
    this.shown.value = this.signal === 'red' ? 0 : this.signal === 'amber' ? 1 : 2
    // the two real lamps go along: one stands in the nearest shop's door, one over the road
    const i = Math.max(0, Math.min(3, Math.round((cam.x + 18) / 12))), s = SHOPS[i], d = Math.abs(cam.x - s.x) / 6
    this.lamp.position.set(s.x, 2.3, 9.6)
    this.lamp.intensity = 7 * Math.max(0, 1 - d * d)
    this.wash.position.set(cam.x + 3, 4.6, 4.5)
    this.wash.intensity = 4.5
  }
}
