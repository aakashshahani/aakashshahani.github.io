import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Engine } from './engine'
import { projects } from '../data/content'
import type { Ground } from './people'
import { sign } from './signs'
import * as sound from './sound'
import { SEATS, benchBack, still, type Seat } from './stands'

/**
 * The upper deck of a Star Ferry of the 1950s and 60s: the same at both ends, green below and white
 * above, wooden benches whose backs swing over so that everyone faces forward either way. The deck
 * stands still and the harbour is moved and turned round it. The bow is towards -z.
 * All of it is lit in one shader: two rows of warm lamps under the roof, the cold city outside.
 */

type V3 = [number, number, number]
type P2 = [number, number]

/** the deck's height over the water, and where harbour.ts has its water */
export const DECK = 5.2
const WATER = 2.4
/** half the width inside; half the length of the roof; half the length of the deck */
const W = 4.25, ROOF = 9, END = 16.5, BAY = 2.25
/** the crossing in seconds, for the wake's speed */
export const CROSSING = 75
const ROWS = 11, PITCH = 1.3, FIRST = -((ROWS - 1) / 2) * PITCH
const LAMP = { x: 2.1, y: 2.27 }

const PAINT = 0, WOOD = 1, PLATE = 2, CANVAS = 3, METAL = 4, GLOW = 5, BOARDS = 6, STAR = 7, PRINT = 8
const WHITE: V3 = [0.60, 0.57, 0.49], GREEN: V3 = [0.022, 0.052, 0.036], TEAK: V3 = [0.115, 0.042, 0.017], IRON: V3 = [0.03, 0.045, 0.038], STEEL: V3 = [0.45, 0.46, 0.47]

/** half the width of the deck at a distance from the middle: it draws in towards both ends */
const half = (z: number) => { const t = Math.max(0, (Math.abs(z) - ROOF) / 9.6); return W * Math.sqrt(1 - t * t) }

/** A length of timber or steel along x with eased edges: flat faces, and corners that catch the light. */
function bar(l: number, h: number, d: number, r = Math.min(h, d) * 0.22) {
  const a = h / 2, b = d / 2, pos: number[] = [], nor: number[] = [], idx: number[] = []
  const ring: [number, number, number, number][] = [[a, -b + r, 1, 0], [a, b - r, 1, 0], [a - r, b, 0, 1], [-a + r, b, 0, 1], [-a, b - r, -1, 0], [-a, -b + r, -1, 0], [-a + r, -b, 0, -1], [a - r, -b, 0, -1]]
  for (const x of [-l / 2, l / 2]) for (const [y, z, ny, nz] of ring) { pos.push(x, y, z); nor.push(0, ny, nz) }
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; idx.push(i, i + 8, j, j, i + 8, j + 8) }
  for (const s of [0, 1]) { const at = pos.length / 3; for (const [y, z] of ring) { pos.push(s ? l / 2 : -l / 2, y, z); nor.push(s ? 1 : -1, 0, 0) } for (let i = 1; i < 7; i++) idx.push(at, at + (s ? i + 1 : i), at + (s ? i : i + 1)) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
  return g
}

/** Something flat stood up along a line of points: a bulwark, a coaming, the hull. */
function wall(line: P2[], y0: number, y1: number, face: 1 | -1, foot = line) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = []
  line.forEach(([x, z], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const nx = (face * (b[1] - a[1])) / l, nz = (-face * (b[0] - a[0])) / l
    pos.push(foot[i][0], y0, foot[i][1], x, y1, z); nor.push(nx, 0, nz, nx, 0, nz)
    if (i) { const k = i * 2; if (face > 0) idx.push(k - 2, k - 1, k, k, k - 1, k + 1); else idx.push(k - 2, k, k - 1, k - 1, k, k + 1) }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
  return g
}

let salt = 0
/** Say what a piece is made of, then put it in its place. */
function piece(g: THREE.BufferGeometry, tone: V3, sort: number, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], ao = 1) {
  const p = g.getAttribute('position'), n = p.count, t = new Float32Array(n * 3), s = new Float32Array(n * 2), own = new Float32Array(n * 3)
  salt = (salt * 7.13 + 1.37) % 31
  const uv = g.getAttribute('uv')
  for (let i = 0; i < n; i++) {
    t.set(tone, i * 3); s.set([sort, ao], i * 2)
    if (sort === PRINT && uv) own.set([uv.getX(i), uv.getY(i), 0], i * 3)
    else own.set([p.getX(i) + (sort === STAR ? 0 : salt), p.getY(i), p.getZ(i) + (sort === STAR ? 0 : salt * 0.37)], i * 3)
  }
  g.deleteAttribute('uv')
  g.setAttribute('tone', new THREE.BufferAttribute(t, 3)); g.setAttribute('sort', new THREE.BufferAttribute(s, 2)); g.setAttribute('own', new THREE.BufferAttribute(own, 3))
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i))
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)))
}
/** The same things again at the other end: the boat has no front. */
const both = (list: THREE.BufferGeometry[]) => [...list, ...list.map((g) => g.clone().rotateY(Math.PI))]

const NOISE = `
  float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }`

const boatMaterial = (print: THREE.Texture) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { eye: { value: new THREE.Vector3() }, city: { value: new THREE.Vector3(0, 0, -1) }, near: { value: 0 }, t: { value: 0 }, print: { value: print } },
  vertexShader: `
    attribute vec3 tone, own; attribute vec2 sort; uniform float t;
    varying vec3 P, N, C, O; flat varying float K; varying float A;
    void main() {
      vec4 p = vec4( position, 1.0 ); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3( instanceMatrix ) * n;
      #endif
      // loose canvas stirs, more at its hem
      if ( sort.x > 2.5 && sort.x < 3.5 ) p.x += ( 1.0 - sort.y ) * ( 0.035 * sin( t * 2.3 + p.z * 1.9 ) + 0.02 * sin( t * 5.1 + p.z * 4.3 ) );
      P = p.xyz; N = n; C = tone; O = own; K = sort.x; A = sort.y;
      gl_Position = projectionMatrix * modelViewMatrix * p;
    }`,
  fragmentShader: `
    uniform vec3 eye, city; uniform float near, t; uniform sampler2D print;
    varying vec3 P, N, C, O; flat varying float K; varying float A;
    ${NOISE}
    void main() {
      int k = int( K + 0.5 );
      if ( k == ${GLOW} ) { gl_FragColor = vec4( C, 1.0 ); return; }
      vec3 V = normalize( eye - P ), n = normalize( N ); if ( dot( n, V ) < 0.0 ) n = -n;
      vec3 c = C; float gloss = 0.35, shine = 28.0, wet = 0.0, ao = A;
      float in_ = smoothstep( ${(ROOF + 1.6).toFixed(1)}, ${(ROOF - 0.9).toFixed(1)}, abs( P.z ) ); // under the roof
      if ( k == ${PAINT} ) {
        // many coats of paint: soft lumps, a little dirt running down
        float d = n2( O.xy * 7.0 + O.z * 5.0 ) * 0.5 + n2( vec2( ( P.x + P.z ) * 26.0, P.y * 2.2 ) ) * 0.5;
        c *= 0.84 + 0.24 * d; c = mix( c, c * vec3( 0.62, 0.50, 0.38 ), smoothstep( 0.72, 0.95, d ) * 0.5 );
      } else if ( k == ${WOOD} || k == ${STAR} ) {
        float ring = n2( vec2( O.x * 1.3, ( O.y + O.z ) * 34.0 ) + 3.0 * n2( vec2( O.x * 0.8, O.y * 6.0 ) ) ), fine = n2( vec2( O.x * 9.0, ( O.y + O.z * 1.3 ) * 210.0 ) );
        c *= 0.42 + 0.95 * ring * ( 0.7 + 0.5 * fine ); c = mix( c, c * vec3( 1.35, 1.12, 0.85 ), n2( O.xz * 2.1 ) );
        gloss = 1.0; shine = 70.0;
        if ( k == ${STAR} ) { // a star of small holes drilled through the back, one for each seat
          vec2 q = vec2( ( fract( O.x / 0.54 + 0.5 ) - 0.5 ) * 0.54, O.y ); float a = atan( q.x, q.y ), R = length( q ), sec = 1.2566371;
          a = abs( mod( a + sec * 0.5, sec ) - sec * 0.5 ); vec2 e = R * vec2( cos( a ), sin( a ) ), tip = vec2( 0.088, 0.0 ), in2 = 0.036 * vec2( 0.809, 0.588 );
          float m = min( min( length( e - tip ), length( e - mix( tip, in2, 0.34 ) ) ), min( length( e - mix( tip, in2, 0.68 ) ), length( e - in2 ) ) ); m = min( m, R );
          float w = fwidth( m ); float hole = 1.0 - smoothstep( 0.0066 - w * 0.5, 0.0066 + w, m );
          c *= 1.0 - 0.93 * hole; gloss *= 1.0 - hole;
        }
      } else if ( k == ${PLATE} ) {
        // deck paint, walked through to older coats in the middle, plates welded edge to edge
        float big = n2( P.xz * 0.9 ), mid = n2( P.xz * 3.7 + 7.0 ), small = n2( P.xz * 31.0 );
        float walk = exp( -P.x * P.x * 1.1 ) * in_ + ( 1.0 - in_ ) * 0.55;
        float worn = smoothstep( 0.62, 0.86, walk * 0.55 + big * 0.22 + mid * 0.22 + small * 0.10 );
        c = mix( vec3( 0.095, 0.090, 0.084 ), vec3( 0.215, 0.165, 0.122 ), worn * 0.8 ) * ( 0.75 + 0.35 * small + 0.25 * mid );
        vec2 s = abs( fract( vec2( P.x / 2.1 + 0.5, P.z / 2.25 ) ) - 0.5 ) * vec2( 2.1, 2.25 ); float seam = 1.0 - smoothstep( 0.006, 0.02, min( s.x, s.y ) ); c *= 1.0 - 0.35 * seam;
        // non-slip strips across the way
        float lane = 1.0 - smoothstep( in_ > 0.5 ? 0.62 : 2.3, in_ > 0.5 ? 0.64 : 2.32, abs( P.x ) ), w = fwidth( P.z ) * 0.7;
        float st = ( 1.0 - smoothstep( 0.026 - w, 0.026 + w, abs( fract( P.z / 0.42 ) - 0.5 ) * 0.42 ) ) * lane; c = mix( c, vec3( 0.017 ) + 0.03 * step( 0.80, h( floor( P.xz * 260.0 ) ) ), st * 0.92 );
        gloss = mix( 0.55, 0.12, st ); shine = 34.0;
        // it has rained on the open part
        wet = ( 1.0 - in_ ) * smoothstep( 0.36, 0.62, n2( P.xz * 0.8 + 2.0 ) * 0.6 + n2( P.xz * 2.3 ) * 0.4 ) * ( 1.0 - st * 0.7 ); c *= 1.0 - 0.45 * wet;
        // what the benches and the bulwark keep the light from
        float bank = smoothstep( 0.72, 0.95, abs( P.x ) ) * smoothstep( 3.75, 3.5, abs( P.x ) ) * smoothstep( ${(-FIRST + 0.75).toFixed(2)}, ${(-FIRST + 0.25).toFixed(2)}, abs( P.z ) );
        float row = abs( fract( ( P.z - ${(FIRST).toFixed(3)} ) / ${PITCH} + 0.5 ) - 0.5 ) * ${PITCH}; ao *= 1.0 - bank * mix( 0.35, 0.80, smoothstep( 0.42, 0.14, row ) );
        ao *= 1.0 - 0.6 * exp( -max( 0.0, ${W} - abs( P.x ) ) * 5.0 );
      } else if ( k == ${CANVAS} ) { c *= 0.80 + 0.25 * n2( P.zy * 60.0 ) + 0.12 * sin( P.z * 5.0 + n2( P.zy * 3.0 ) * 4.0 ); gloss = 0.05; ao = 1.0; }
      else if ( k == ${METAL} ) { gloss = 2.2; shine = 90.0; c *= 0.5; }
      else if ( k == ${BOARDS} ) {
        // narrow boards, tongue in groove, under cream gloss paint
        float q = P.x / 0.092, i = floor( q ), f = abs( fract( q ) - 0.5 ), w = fwidth( q ), run = floor( P.z / 3.4 + h( vec2( i, 4.0 ) ) );
        float gap = smoothstep( 0.47 - w, 0.5, f ) * clamp( 1.3 - w * 1.5, 0.25, 1.0 ); c *= ( 0.90 + 0.14 * h( vec2( i, run ) ) ) * ( 1.0 - 0.62 * gap ); c *= 0.93 + 0.1 * n2( vec2( P.x * 40.0, P.z * 1.5 ) );
        gloss = 0.5; shine = 40.0; n = normalize( n + vec3( ( fract( q ) - 0.5 ) * 0.07 * clamp( 1.0 - w, 0.0, 1.0 ), 0.0, 0.0 ) );
      } else if ( k == ${PRINT} ) c = texture2D( print, O.xy ).rgb * 0.62;

      // two rows of lamps: the six nearest
      vec3 R = reflect( -V, n ); float lamp = 0.0, spark = 0.0, mid = clamp( floor( ( P.z + ${ROOF}.0 ) / ${BAY} ), 0.0, 7.0 );
      for ( int j = -1; j <= 1; j ++ ) for ( int s = -1; s <= 1; s += 2 ) {
        float i = mid + float( j ); if ( i < 0.0 || i > 7.0 ) continue;
        vec3 L = vec3( float( s ) * ${LAMP.x}, ${LAMP.y}, ${(-ROOF + BAY / 2).toFixed(3)} + i * ${BAY} ) - P; float d2 = dot( L, L ); L /= sqrt( d2 );
        lamp += max( 0.0, 0.10 + 0.90 * dot( n, L ) ) / ( 0.55 + d2 ); spark += pow( max( 0.0, dot( R, L ) ), shine ) / ( 0.7 + d2 * 0.35 );
      }
      float over = smoothstep( 2.52, 2.62, P.y ); lamp *= 1.0 - over; spark *= 1.0 - over; // the roof's top is in the dark
      vec3 warm = vec3( 1.0, 0.70, 0.38 );
      vec3 light = warm * lamp * 1.35 + vec3( 1.0, 0.76, 0.50 ) * in_ * ( 1.0 - over ) * ( 0.030 + 0.075 * max( -n.y, 0.0 ) );
      // one small lamp under the eaves of each wheelhouse, and the instruments' glow within
      vec3 E = vec3( 0.0, 1.46, sign( P.z ) * 13.58 ) - P; float e2 = dot( E, E ), hut = smoothstep( 13.70, 13.80, abs( P.z ) ), eave = max( 0.0, 0.12 + 0.88 * dot( n, E ) / sqrt( e2 ) ) / ( 0.30 + e2 ) * ( 1.0 - hut );
      light += warm * eave * 0.62; spark += pow( max( 0.0, dot( R, E ) / sqrt( e2 ) ), shine ) / ( 0.7 + e2 ) * 0.5 * ( 1.0 - hut );
      light += vec3( 1.0, 0.42, 0.18 ) * 0.10 * hut * step( abs( P.x ), 1.24 ) * step( P.y, 1.61 ) * step( abs( P.z ), 15.76 );
      // outside: the sky's dull glow, and the city on whatever faces it
      float open = max( 1.0 - in_, 0.30 * smoothstep( -2.0, -${ROOF}.0, P.z ) ), side = smoothstep( 3.2, 4.3, abs( P.x ) );
      light += vec3( 0.030, 0.030, 0.046 ) * ( 0.6 + 0.4 * n.y ) * max( open, over );
      light += vec3( 0.42, 0.52, 0.86 ) * ( 0.05 + 0.20 * near ) * max( 0.0, dot( n, normalize( city + vec3( 0.0, 0.35, 0.0 ) ) ) ) * max( open, side * 0.6 );
      vec3 o = c * light * ao;
      // gloss: the lamps themselves, the lit ceiling, or the skyline low over the rail
      float fr = 0.04 + 0.80 * pow( 1.0 - max( 0.0, dot( n, V ) ), 5.0 ), az = atan( R.x, R.z ) * 34.0;
      vec3 line = mix( vec3( 1.0, 0.66, 0.36 ), vec3( 0.55, 0.74, 1.0 ), h( vec2( floor( az ), 2.0 ) ) ) * ( 0.25 + 1.3 * pow( n2( vec2( az * 0.7, 1.0 ) ), 2.0 ) );
      line = mix( vec3( 0.36, 0.34, 0.36 ), line, clamp( wet * 1.5 + ( k == ${WOOD} ? 0.5 : 0.0 ), 0.0, 1.0 ) ); // paint blurs it to one glow
      vec3 sky = vec3( 0.02, 0.02, 0.03 ) + line * ( 0.18 + 0.75 * near ) * exp( -max( R.y, 0.0 ) * mix( 9.0, 3.6, near ) ) * smoothstep( -0.2, 0.8, dot( normalize( R.xz + 1e-4 ), normalize( city.xz ) ) );
      vec3 up = mix( sky * max( open, 0.25 ), vec3( 0.34, 0.24, 0.14 ), in_ * smoothstep( 0.0, 0.35, R.y ) );
      o += warm * spark * ( 0.21 * gloss + 0.5 * wet ) * ao + up * fr * ( gloss + 1.6 * wet ) * ao;
      gl_FragColor = vec4( o, 1.0 );
    }`,
})

/** Foam: two arms from the bow, a wash along the hull, and a boiling road behind. Drawn in the boat's metres. */
const wakeMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, premultipliedAlpha: true,
  uniforms: { run: { value: 0 }, fast: { value: 0 }, bend: { value: 0 }, t: { value: 0 } },
  vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: `uniform float run, fast, bend, t; varying vec2 p; ${NOISE}
    void main() {
      float z = p.y, aft = max( 0.0, z - 14.0 ), x = p.x - bend * aft * aft * 0.5;
      vec2 q = vec2( x, z - run ); // the water stays where it is
      float a = abs( x + ( n2( q * 0.35 + 9.0 ) - 0.5 ) * min( 3.0, aft * 0.16 ) );
      float n = n2( q * 0.55 ) * 0.42 + n2( q * 1.7 + t * 0.2 ) * 0.33 + n2( q * 5.3 - t * 0.3 ) * 0.25, thin = n2( q * vec2( 9.0, 6.0 ) );
      float s = z + 17.5, arm = 0.8 + s * 0.40 - 0.0006 * s * s, wide = 0.55 + s * 0.055, d = a - arm;
      float bow = step( 0.0, s ) * exp( -d * d / ( wide * wide * ( d > 0.0 ? 0.35 : 1.6 ) ) ) * exp( -s / 34.0 );
      // smaller crests inside the arm, feathered one behind the other
      float feather = step( 0.0, s ) * smoothstep( 0.0, -2.0, d ) * smoothstep( 0.55, 1.0, sin( ( a * 0.72 - z * 0.42 ) * 1.5 ) ) * exp( -s / 60.0 ) * 0.55;
      float hull = 4.6 * sqrt( max( 0.0, 1.0 - pow( clamp( ( abs( z ) - 9.0 ) / 9.5, 0.0, 1.0 ), 2.0 ) ) ), off = a - hull;
      float side = exp( -max( off, 0.0 ) * 0.75 ) * step( abs( z ), 18.0 ) * 1.05;
      float road = smoothstep( 0.0, 5.0, aft ) * exp( -pow( a / ( 3.4 + aft * 0.05 ), 4.0 ) ) * exp( -aft / 70.0 ) * ( 0.75 + 0.5 * n2( vec2( x * 0.3, ( z - run ) * 0.08 ) ) );
      float edge = smoothstep( 0.0, 6.0, aft ) * exp( -pow( ( a - 3.2 - aft * 0.055 ) / 0.9, 2.0 ) ) * exp( -aft / 110.0 );
      float f = ( bow * 1.25 + feather + side + road * 0.95 + edge * 0.7 ) * fast;
      float foam = smoothstep( 0.62, 1.05, n * 0.9 + f * 0.62 ) * smoothstep( 0.02, 0.2, f ); foam *= 0.55 + 0.6 * thin;
      // the lit lower deck on the water beside us
      float lit = exp( -max( off, 0.0 ) * 0.22 ) * smoothstep( 21.0, 12.0, abs( z ) ), warp = n2( q * 0.6 + t * 0.25 ) * 3.0;
      // short bright strokes, each the slope of one ripple, thinning out as the light spreads
      float glint = pow( n2( vec2( q.x * 1.3 + warp, q.y * 3.4 - t * 0.5 ) ), 4.0 ) * ( 0.35 + 1.5 * pow( n2( vec2( q.x * 5.0 - warp, q.y * 11.0 + t * 0.9 ) ), 2.0 ) );
      vec3 c = foam * ( vec3( 0.15, 0.17, 0.21 ) + vec3( 0.50, 0.32, 0.15 ) * lit ) + vec3( 0.55, 0.32, 0.13 ) * lit * ( glint * 1.7 + 0.035 );
      gl_FragColor = vec4( c, clamp( foam * 0.8, 0.0, 1.0 ) );
    }`,
})

/** Towers of the other shores, which nobody sees from the promenade: windows, a lit foot, and one with a show on its walls. */
const farMaterial = (t: { value: number }) => new THREE.ShaderMaterial({
  uniforms: { t },
  vertexShader: `attribute vec4 look; varying vec3 q, w; flat varying vec3 n, size; flat varying vec4 k;
    void main() { size = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) ); q = ( position + vec3( 0.5, 0.0, 0.5 ) ) * size; n = normal; k = look;
      vec4 p = modelMatrix * instanceMatrix * vec4( position, 1.0 ); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `uniform float t; varying vec3 q, w; flat varying vec3 n, size; flat varying vec4 k; ${NOISE}
    void main() {
      vec3 c = vec3( 0.010, 0.011, 0.015 ); float up = q.y / size.y;
      if ( abs( n.y ) < 0.5 ) {
        vec2 g = vec2( abs( n.x ) > 0.5 ? q.z : q.x, q.y ) / vec2( k.y, 3.7 ), id = floor( g ), f = fract( g ), px = fwidth( g );
        vec2 e = smoothstep( vec2( 0.13, 0.22 ) - px, vec2( 0.13, 0.22 ) + px, f ) * smoothstep( vec2( 0.13, 0.22 ) - px, vec2( 0.13, 0.22 ) + px, 1.0 - f );
        float pane = mix( e.x * e.y, 0.44, clamp( max( px.x, px.y ) * 1.1 - 0.25, 0.0, 1.0 ) ), row = h( vec2( id.y, k.x * 37.1 ) );
        float on = step( 1.0 - k.z * ( row > 0.86 ? 1.9 : row < 0.2 ? 0.35 : 1.0 ), h( id + k.x * 91.7 ) );
        c += mix( vec3( 1.0, 0.68, 0.36 ), vec3( 0.82, 0.92, 1.0 ), step( h( id * 1.7 + k.x ), abs( k.w ) ) ) * pane * ( on * ( 0.10 + 0.95 * pow( h( id + 3.7 ), 2.2 ) ) + 0.014 );
        c += vec3( 0.17, 0.12, 0.07 ) * exp( -q.y / 15.0 );
        if ( k.w < 0.0 ) { // the tallest wears its light show: bands that climb, and a bright crown
          float line = mix( smoothstep( 0.30, 0.12, abs( f.y - 0.5 ) ), 0.42, clamp( px.y * 1.2 - 0.3, 0.0, 1.0 ) ), wave = pow( 0.5 + 0.5 * sin( up * 19.0 - t * 0.9 + 1.2 * sin( up * 5.0 + t * 0.21 ) ), 3.0 );
          c = c * 0.5 + mix( vec3( 0.10, 0.34, 1.0 ), vec3( 0.75, 0.30, 1.0 ), 0.5 + 0.5 * sin( up * 3.0 + t * 0.17 ) ) * line * ( 0.10 + 0.85 * wave ) + vec3( 0.9, 0.95, 1.0 ) * smoothstep( 0.955, 0.965, up ) * 0.9;
        }
        c *= abs( n.x ) > 0.5 ? 0.8 : 1.0;
      }
      float far = length( w.xz ); c = mix( c, vec3( 0.0103, 0.0103, 0.0194 ) * ( 0.8 + 1.2 * exp( -w.y / 160.0 ) ), 1.0 - exp( -far / 4200.0 ) );
      gl_FragColor = vec4( c, 1.0 );
    }`,
})

/** Light from a passing boat lying on the water towards us, and the foam at her side. */
const smearMaterial = (t: { value: number }) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t, c: { value: new THREE.Color() } },
  vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: `uniform float t; uniform vec3 c; varying vec2 p; ${NOISE}
    void main() {
      float a = abs( p.x ), glint = n2( vec2( p.x * 0.35, p.y * 1.1 + t * 0.5 ) ) * 0.55 + n2( vec2( p.x * 1.1 + t * 0.4, p.y * 2.6 ) ) * 0.45;
      float lit = smoothstep( 19.0, 9.0, a + 3.0 * n2( vec2( p.y * 0.8, t * 0.4 ) ) ) * exp( -max( p.y, 0.0 ) / 15.0 ) * smoothstep( 0.0, 3.0, p.y ) * smoothstep( 0.42, 0.72, glint );
      float foam = exp( -abs( p.y - 4.6 ) * 1.5 ) * smoothstep( 24.0, 14.0, a ) * smoothstep( 0.35, 0.8, n2( p * 1.3 + vec2( t * 2.0, 0.0 ) ) );
      gl_FragColor = vec4( c * lit + vec3( 0.13, 0.14, 0.17 ) * foam, 1.0 );
    }`,
})

/** The way across, in the harbour's metres (+x is west, -z is south): out from the promenade towards the
 * Convention Centre, then a long bend to starboard until Central stands over the bow. */
const DRAWN = new THREE.CubicBezierCurve3(new THREE.Vector3(110, 0, -27), new THREE.Vector3(124, 0, -245), new THREE.Vector3(420, 0, -322), new THREE.Vector3(650, 0, -442))
/** The real one, for when the real shores are there: from the ferry pier below the clock tower to the piers of Central. */
const REAL = new THREE.CubicBezierCurve3(new THREE.Vector3(761, 0, -6), new THREE.Vector3(945, 0, -190), new THREE.Vector3(1096, 0, -400), new THREE.Vector3(1256, 0, -621))
DRAWN.arcLengthDivisions = REAL.arcLengthDivisions = 400
let WAY = DRAWN, CENTRAL = [760, -880]
const SLOW = 0.2 // the share of the time spent getting under way, and as much on slowing down
/** how far along at k, and how fast there (1 is full speed) */
const gone = (k: number) => { k = Math.min(1, Math.max(0, k)); const a = (q: number) => q * q * q * (1 - 0.5 * q) * SLOW, full = 1 - SLOW; return (k < SLOW ? a(k / SLOW) : k > 1 - SLOW ? full - a((1 - k) / SLOW) : a(1) + k - SLOW) / full }
const pace = (k: number) => { const q = Math.min(1, Math.max(0, Math.min(k, 1 - k) / SLOW)); return q * q * (3 - 2 * q) }

/** The one project named across the water at a time: where its sign is in the world, and how wide, in metres. */
export interface Named { id: string; name: string; at: THREE.Vector3; wide: number }
/** how much larger than the panel it is written on */
const LARGE = 6.9
export class Ferry {
  root = new THREE.Group()
  /** what rolls: the boat without its water */
  deck = new THREE.Group()
  private boat: THREE.ShaderMaterial
  private wake = wakeMaterial()
  private lamps!: THREE.InstancedMesh
  private at: V3[] = []
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler()
  private v = new THREE.Vector3()
  private one = new THREE.Vector3(1, 1, 1)
  /** the shores that only show from the water: put it in harbour.root for the crossing */
  shores = new THREE.Group()
  private clock = { value: 0 }
  private smears: THREE.Mesh[] = []
  /** where passengers can sit: x, z; they face the bow (heading Math.PI), the seat is 0.43 high */
  seats: P2[] = []
  /** the bench backs: which benches they are on, how far over each has gone, and which way it is going */
  private backs!: THREE.InstancedMesh
  private over = new Float32Array(ROWS * 2)
  private going = new Uint8Array(ROWS * 2)
  private bell!: THREE.InstancedMesh
  private rung = 9
  private quiet = still()
  /** the benches he can swing over (the two front rows, less the one somebody is on), with where to press */
  swingable = [0, 2, 3].map((i) => ({ i, x: (i % 2 ? 1 : -1) * 2.15, y: 0.8, z: FIRST + Math.floor(i / 2) * PITCH }))
  /** the brass bell at the bow */
  bellAt = { x: -0.86, y: 1.4, z: -13.55 }
  /** where he can sit, facing whichever way the bench's back has been put */
  get mine(): Seat[] { return SEATS.ferry.map((q) => ({ ...q, heading: this.going[(q.z < -6 ? 0 : 2) + (q.x > 0 ? 1 : 0)] ? 0 : Math.PI })) }
  private t = 0
  private long = WAY.getLength()
  /** Sail between the real shores from now on. */
  real() { WAY = REAL; CENTRAL = [1608, -886]; this.long = WAY.getLength(); for (const o of this.shores.children) if (!this.smears.includes(o as THREE.Mesh)) o.visible = false }
  start = { x: 0, z: -6.4, heading: Math.PI }
  ground: Ground = {
    edges: [-W + 0.35, W - 0.35, -13.1, 13.1], camera: [-W + 0.25, W - 0.25, -12.7, 12.7], back: 2.9, roof: 2.12, side: 0.62,
    blocks: [
      // the benches, a bank each side of the middle way, with a way through half way along
      ...[-1, 1].flatMap((s) => [-1, 1].map((q) => [Math.min(s * 0.86, s * 3.44), Math.max(s * 0.86, s * 3.44), Math.min(q * 0.42, q * 7.1), Math.max(q * 0.42, q * 7.1)] as [number, number, number, number])),
      // the bulwark draws in towards the ends, in steps; and the lockers against it
      ...[-1, 1].flatMap((s) => [-1, 1].flatMap((q) => [[10.6, 11.8], [11.8, 13.4]].map(([a, b]) => { const x = half(b) - 0.32; return [s > 0 ? x : -9, s > 0 ? 9 : -x, Math.min(q * a, q * b), Math.max(q * a, q * b)] as [number, number, number, number] }))),
      ...[-1, 1].flatMap((s) => [-1, 1].map((q) => [s > 0 ? 3.45 : -5, s > 0 ? 5 : -3.45, Math.min(q * 9.3, q * 11.3), Math.max(q * 9.3, q * 11.3)] as [number, number, number, number])),
      // coils of rope
      ...[-1, 1].flatMap((s) => [-1, 1].map((q) => [s * 1.85 - 0.12, s * 1.85 + 0.12, q * 13.05 - 0.12, q * 13.05 + 0.12] as [number, number, number, number])),
    ],
    // he stands on the deck as it rolls
    height: (x, z) => -Math.sin(this.deck.rotation.x) * z + Math.sin(this.deck.rotation.z) * x,
  }

  private engine: Engine
  private w = new THREE.Vector3()
  private at_ = new THREE.Vector3()
  private looked = 0
  constructor(e: Engine) {
    this.engine = e
    const print = this.print()
    this.boat = boatMaterial(print)
    this.root.add(this.deck)
    this.shell()
    this.benches()
    this.light()
    this.far()
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(110, 190).rotateX(-Math.PI / 2).translate(0, 0, 75), this.wake)
    foam.position.y = -DECK + 0.05
    foam.renderOrder = 2
    this.root.add(foam)
    // the water's mirror is shared by the whole picture: the boat is left out of it, or its deck would lie on the sea
    e.floor.push(this.root)
  }

  /** What is painted on things: a lifebuoy, and the lids of the lockers. */
  private print() {
    return sign(1024, 512, (c, w, h) => {
      c.fillStyle = '#e9e4d4'; c.fillRect(0, 0, w, h)
      c.save(); c.translate(256, 256)
      c.fillStyle = '#c8301c'
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 256, i * Math.PI / 2 + Math.PI / 4 - 0.27, i * Math.PI / 2 + Math.PI / 4 + 0.27); c.fill() }
      c.fillStyle = '#14202a'; c.font = '700 52px "StationSans", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
      const round = (s: string, mid: number, flip: number) => [...s].forEach((q, i) => { c.save(); const a = mid + flip * (i - (s.length - 1) / 2) * 0.185; c.rotate(a); c.translate(0, -211); if (flip < 0) c.rotate(Math.PI); c.fillText(q, 0, 0); c.restore() })
      round('HONG', 0, 1); round('KONG', Math.PI, -1)
      c.restore()
      c.fillStyle = '#d9d3c0'; c.fillRect(512, 0, 512, 160)
      c.fillStyle = '#b3261c'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'
      c.font = '700 74px "StationSong", serif'; c.fillText('救生衣', 768, 74)
      c.font = '700 50px "StationSans", sans-serif'; c.fillText('LIFEJACKETS', 768, 134)
    })
  }

  private add(list: THREE.BufferGeometry[]) { const o = new THREE.Mesh(mergeGeometries(list)!, this.boat); o.frustumCulled = false; this.deck.add(o); return o }

  /** Deck, bulwark, posts, roof, the two wheelhouses, and the hull below. */
  private shell() {
    const list: THREE.BufferGeometry[] = [], ends: THREE.BufferGeometry[] = []
    // the outline of one side, bow to stern
    const zs = [-END, -16, -15.4, -14.8, -14, -13, -12, -11, -10, -ROOF, ROOF, 10, 11, 12, 13, 14, 14.8, 15.4, 16, END]
    const line = (s: number, out = 0): P2[] => zs.map((z) => [s * (half(z) + out), z])
    const ring = [...line(1), ...line(-1).reverse()]
    const floor = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2)
    list.push(piece(floor, [0.04, 0.06, 0.05], PLATE))
    for (const s of [-1, 1]) {
      // the bulwark: green inside and out, a white band at the foot, a varnished rail on top
      list.push(piece(wall(line(s), 0.10, 0.98, s > 0 ? -1 : 1), GREEN, PAINT), piece(wall(line(s), 0, 0.11, s > 0 ? -1 : 1), IRON, PAINT, [0, 0, 0], [0, 0, 0], 0.5))
      list.push(piece(wall(line(s, 0.07), -0.35, 0.98, s > 0 ? 1 : -1), GREEN, PAINT))
      const l = line(s, 0.035)
      for (let i = 1; i < l.length; i++) {
        const [a, b] = [l[i - 1], l[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1])
        list.push(piece(bar(d + 0.03, 0.05, 0.155, 0.018), TEAK, WOOD, [(a[0] + b[0]) / 2, 1.0, (a[1] + b[1]) / 2], [0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0]))
      }
      // ribs that stiffen it
      for (let i = 0; i <= 28; i++) { const z = -15.75 + i * 1.125; if (Math.abs(z % BAY) > 0.01 || Math.abs(z) > ROOF) list.push(piece(new THREE.BoxGeometry(0.09, 0.86, 0.012), GREEN, PAINT, [s * (half(z) - 0.045), 0.54, z], [0, 0, 0], 0.85)) }
      // posts, their brackets and feet, and the long beam they carry
      for (let i = 0; i <= 8; i++) {
        const z = -ROOF + i * BAY, x = s * (W - 0.03)
        list.push(piece(bar(1.5, 0.095, 0.095, 0.02), WHITE, PAINT, [x, 1.73, z], [0, 0, Math.PI / 2]))
        for (const q of [-1, 1]) if ((i || q > 0) && (i < 8 || q < 0)) list.push(piece(bar(0.42, 0.035, 0.05, 0.01), WHITE, PAINT, [x, 2.24, z + q * 0.17], [0, Math.PI / 2, 0]).applyMatrix4(new THREE.Matrix4().makeTranslation(x, 2.24, z + q * 0.17).multiply(new THREE.Matrix4().makeRotationX(q * 0.8)).multiply(new THREE.Matrix4().makeTranslation(-x, -2.24, -(z + q * 0.17)))))
      }
      list.push(piece(bar(ROOF * 2 + 0.2, 0.17, 0.09, 0.012), WHITE, PAINT, [s * (W - 0.03), 2.4, 0], [0, Math.PI / 2, 0]))
      // hull: green, a white strake, and the lower deck's windows
      list.push(piece(wall(line(s, 0.32), -0.62, -0.3, s > 0 ? 1 : -1), WHITE, PAINT), piece(wall(line(s, 0.2), -3.0, -0.6, s > 0 ? 1 : -1), GREEN, PAINT), piece(wall(line(s, 0.34), -DECK - 0.4, -3.0, s > 0 ? 1 : -1, line(s, 0.1)), GREEN, PAINT))
      for (let i = 0; i < 16; i++) list.push(piece(new THREE.BoxGeometry(0.03, 0.8, 0.78), [1.5, 0.98, 0.48], GLOW, [s * (W + 0.21), -1.55, -8.4 + i * 1.12]))
    }
    for (const q of [-1, 1]) { // the short straight piece across each end
      const w = half(END)
      list.push(piece(wall([[-w, q * END], [w, q * END]], 0.1, 0.98, q > 0 ? 1 : -1), GREEN, PAINT), piece(bar(w * 2 + 0.1, 0.05, 0.155, 0.018), TEAK, WOOD, [0, 1.0, q * END]), piece(wall([[-w - 0.2, q * (END + 0.1)], [w + 0.2, q * (END + 0.1)]], -DECK - 0.4, 0.98, q > 0 ? -1 : 1), GREEN, PAINT))
    }
    // the ceiling, a little higher in the middle, with a white beam at every pair of posts
    const roof = (x: number) => 2.5 + 0.09 * (1 - (x / 4.6) ** 2)
    const ceil = new THREE.PlaneGeometry(9.2, ROOF * 2 + 0.7, 14, 1).rotateX(Math.PI / 2), cp = ceil.getAttribute('position'), top = new THREE.PlaneGeometry(9.3, ROOF * 2 + 0.8, 14, 1).rotateX(-Math.PI / 2), tp = top.getAttribute('position')
    for (let i = 0; i < cp.count; i++) { cp.setY(i, roof(cp.getX(i))); tp.setY(i, roof(tp.getX(i)) + 0.13) }
    ceil.computeVertexNormals(); top.computeVertexNormals()
    list.push(piece(ceil, [0.58, 0.52, 0.41], BOARDS), piece(top, WHITE, PAINT))
    for (let i = 0; i <= 8; i++) for (let k = 0; k < 6; k++) { const x0 = -4.2 + k * 1.4, x1 = x0 + 1.4, y0 = roof(x0), y1 = roof(x1); list.push(piece(bar(1.42, 0.12, 0.075, 0.012), WHITE, PAINT, [(x0 + x1) / 2, (y0 + y1) / 2 - 0.06, -ROOF + i * BAY], [0, 0, Math.atan2(y1 - y0, 1.4)])) }
    for (const s of [-1, 1]) {
      list.push(piece(bar(ROOF * 2 + 0.8, 0.17, 0.06, 0.012), WHITE, PAINT, [s * 4.62, 2.55, 0], [0, Math.PI / 2, 0]))
      for (let k = 0; k < 6; k++) { const x0 = -4.6 + k * 1.5333, x1 = x0 + 1.5333, y0 = roof(x0), y1 = roof(x1); list.push(piece(bar(1.56, 0.19, 0.06, 0.012), WHITE, PAINT, [(x0 + x1) / 2, (y0 + y1) / 2 + 0.05, s * (ROOF + 0.38)], [0, 0, Math.atan2(y1 - y0, 1.5333)])) }
      // pipes along the ceiling for the lamps' wires
      list.push(piece(new THREE.CylinderGeometry(0.014, 0.014, ROOF * 2, 8).rotateX(Math.PI / 2), WHITE, PAINT, [s * LAMP.x, 2.535, 0], [0, 0, 0], 0.7))
    }

    // one end of the boat, to be given to the other as well
    const H = -13.75 // the back of the wheelhouse
    const face = (x0: number, x1: number, y0: number, y1: number) => ends.push(piece(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.05), WHITE, PAINT, [(x0 + x1) / 2, (y0 + y1) / 2, H]))
    // lower than a real one, so that whoever stands on deck sees the city over it
    face(-1.25, 1.25, 0, 0.82); face(-1.25, 1.25, 1.42, 1.6)
    for (const [a, b] of [[-1.25, -1.16], [-0.44, -0.36], [0.36, 0.44], [1.16, 1.25]]) face(a, b, 0.8, 1.44)
    for (const s of [-1, 1]) {
      ends.push(piece(new THREE.BoxGeometry(0.05, 0.84, 2.0), WHITE, PAINT, [s * 1.25, 0.42, H - 1]), piece(new THREE.BoxGeometry(0.05, 0.2, 2.0), WHITE, PAINT, [s * 1.25, 1.52, H - 1]))
      for (const z of [0.03, 0.68, 1.33, 1.97]) ends.push(piece(new THREE.BoxGeometry(0.06, 0.66, 0.07), WHITE, PAINT, [s * 1.25, 1.12, H - z]))
      ends.push(piece(new THREE.BoxGeometry(0.06, 0.66, 0.07), WHITE, PAINT, [s * 0.42, 1.12, H - 2]))
    }
    ends.push(piece(new THREE.BoxGeometry(2.5, 0.84, 0.05), WHITE, PAINT, [0, 0.42, H - 2]), piece(new THREE.BoxGeometry(2.5, 0.2, 0.05), WHITE, PAINT, [0, 1.52, H - 2]))
    ends.push(piece(new THREE.BoxGeometry(2.84, 0.07, 2.5), WHITE, PAINT, [0, 1.655, H - 1]), piece(bar(2.86, 0.07, 0.05, 0.01), GREEN, PAINT, [0, 1.655, H + 0.26]))
    // inside: the binnacle, the wheel, a chart lamp turned low
    ends.push(piece(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 14), TEAK, WOOD, [0, 0.62, H - 1.3]), piece(new THREE.SphereGeometry(0.13, 14, 8), [0.6, 0.38, 0.12], METAL, [0, 1.02, H - 1.3]), piece(new THREE.TorusGeometry(0.32, 0.02, 6, 26), TEAK, WOOD, [0, 1.0, H - 0.95]))
    for (let i = 0; i < 8; i++) ends.push(piece(new THREE.CylinderGeometry(0.011, 0.013, 0.84, 6), TEAK, WOOD, [0, 1.0, H - 0.95], [0, 0, (i / 8) * Math.PI]))
    ends.push(piece(new THREE.BoxGeometry(2.4, 0.05, 0.42), TEAK, WOOD, [0, 0.86, H - 1.78]), piece(new THREE.BoxGeometry(0.4, 0.05, 0.09), IRON, PAINT, [-0.78, 1.06, H - 1.78]), piece(new THREE.BoxGeometry(0.34, 0.012, 0.05), [1.7, 0.62, 0.24], GLOW, [-0.78, 1.032, H - 1.77]), piece(new THREE.BoxGeometry(0.32, 0.008, 0.26), [0.34, 0.20, 0.10], GLOW, [-0.78, 0.89, H - 1.74]))
    // the radar: a round green tube in a dark case, its rings and its sweep
    ends.push(piece(new THREE.BoxGeometry(0.36, 0.30, 0.16), IRON, PAINT, [0.78, 1.04, H - 1.78]), piece(new THREE.CylinderGeometry(0.118, 0.118, 0.01, 26).rotateX(Math.PI / 2), [0.006, 0.060, 0.036], GLOW, [0.78, 1.05, H - 1.698]))
    for (const r of [0.04, 0.078, 0.114]) ends.push(piece(new THREE.TorusGeometry(r, 0.0022, 4, 26), [0.05, 0.42, 0.24], GLOW, [0.78, 1.05, H - 1.69]))
    ends.push(piece(new THREE.BoxGeometry(0.110, 0.005, 0.004), [0.16, 1.2, 0.66], GLOW, [0.78 + 0.045, 1.05 + 0.031, H - 1.688], [0, 0, 0.6]))
    for (const [a, b] of [[-0.05, 0.03], [-0.03, 0.07], [0.02, -0.05], [-0.07, -0.02]]) ends.push(piece(new THREE.BoxGeometry(0.014, 0.008, 0.004), [0.12, 0.95, 0.5], GLOW, [0.78 + a, 1.05 + b, H - 1.688]))
    // the lamp under the eaves, in its cage
    ends.push(piece(new THREE.SphereGeometry(0.05, 14, 8), [4.2, 2.9, 1.5], GLOW, [0, 1.49, H + 0.085]), piece(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16), STEEL, METAL, [0, 1.545, H + 0.085]))
    for (let i = 0; i < 2; i++) ends.push(piece(new THREE.TorusGeometry(0.066, 0.005, 5, 18), STEEL, METAL, [0, 1.49, H + 0.085], [0, (i * Math.PI) / 2, 0]))
    // on its roof: a searchlight, a horn, a low rail
    ends.push(piece(new THREE.CylinderGeometry(0.13, 0.11, 0.2, 16).rotateX(Math.PI / 2), STEEL, METAL, [0.95, 1.9, H - 1.5]), piece(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), STEEL, METAL, [0.95, 1.76, H - 1.5]))
    // lockers against the bulwark, a seat's height, with their contents painted on the front
    for (const s of [-1, 1]) {
      ends.push(piece(new THREE.BoxGeometry(0.52, 0.46, 1.86), WHITE, PAINT, [s * 3.86, 0.25, -10.3]), piece(bar(1.94, 0.04, 0.58, 0.012), TEAK, WOOD, [s * 3.85, 0.5, -10.3], [0, Math.PI / 2, 0]))
      const lid = new THREE.PlaneGeometry(1.1, 0.34), uv = lid.getAttribute('uv')
      for (let i = 0; i < 4; i++) uv.setXY(i, 0.5 + uv.getX(i) * 0.5, 1 - 0.3125 * (1 - uv.getY(i)))
      ends.push(piece(lid, WHITE, PRINT, [s * 3.595, 0.27, -10.3], [0, -s * Math.PI / 2, 0]))
      // bitts and a coil of rope by the wheelhouse
      for (const z of [-0.18, 0.18]) ends.push(piece(new THREE.CylinderGeometry(0.085, 0.085, 0.42, 14), IRON, PAINT, [s * 2.3, 0.21, -13.9 + z]), piece(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 14), IRON, PAINT, [s * 2.3, 0.43, -13.9 + z]))
      for (let i = 0; i < 5; i++) ends.push(piece(new THREE.TorusGeometry(0.25 - (i % 3) * 0.022, 0.021, 6, 22).rotateX(Math.PI / 2), [0.19, 0.155, 0.10], CANVAS, [s * 1.85 + (i % 2) * 0.012, 0.022 + i * 0.037, -13.05]))
      // lifebuoys: on the wheelhouse's back and on the bulwark
      const buoy = (at: V3, ry: number) => {
        const g = new THREE.TorusGeometry(0.255, 0.068, 10, 32), p = g.getAttribute('position'), u = g.getAttribute('uv')
        for (let i = 0; i < p.count; i++) u.setXY(i, (0.5 + (p.getX(i) / 0.33) * 0.5) * 0.5, 0.5 + (p.getY(i) / 0.33) * 0.5)
        ends.push(piece(g, WHITE, PRINT, at, [0, ry, 0]))
      }
      buoy([s * 0.86, 0.42, H + 0.1], 0)
      buoy([s * (half(-12.3) - 0.12), 0.56, -12.35], -s * (Math.PI / 2 - 0.42))
      // a loudspeaker, and the side lights: red to port, green to starboard
      ends.push(piece(new THREE.CylinderGeometry(0.035, 0.12, 0.2, 18, 1, true).rotateX(-Math.PI / 2 - 0.25), WHITE, PAINT, [s * 3.92, 2.27, -ROOF + 0.2]), piece(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 14).rotateX(-Math.PI / 2 - 0.25), IRON, PAINT, [s * 3.92, 2.305, -ROOF + 0.07]), piece(new THREE.BoxGeometry(0.03, 0.1, 0.03), IRON, PAINT, [s * 3.92, 2.37, -ROOF + 0.08]))
      ends.push(piece(new THREE.BoxGeometry(0.1, 0.12, 0.3), IRON, PAINT, [s * 1.36, 1.8, H - 1]), piece(new THREE.BoxGeometry(0.03, 0.09, 0.14), s < 0 ? [2.4, 0.08, 0.05] : [0.08, 1.7, 0.5], GLOW, [s * 1.43, 1.8, H - 1]))
    }
    // a fire extinguisher and a mop bucket are never far away
    ends.push(piece(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 14), [0.42, 0.018, 0.012], PAINT, [W - 0.15, 0.62, -ROOF + 0.28]), piece(new THREE.CylinderGeometry(0.02, 0.03, 0.1, 8), IRON, PAINT, [W - 0.15, 0.88, -ROOF + 0.28]))
    // mast and funnel on the roof, for whoever looks back
    ends.push(piece(new THREE.CylinderGeometry(0.035, 0.06, 4.6, 10), WHITE, PAINT, [0, 5.0, -6.2]), piece(new THREE.SphereGeometry(0.09, 10, 8), [7, 6.6, 5.6], GLOW, [0, 7.1, -6.3]), piece(bar(1.5, 0.04, 0.04, 0.008), WHITE, PAINT, [0, 6.1, -6.2]))
    list.push(piece(new THREE.CylinderGeometry(0.85, 1.0, 2.5, 28), WHITE, PAINT, [0, 4.0, 0]), piece(new THREE.CylinderGeometry(0.86, 0.86, 0.6, 28), IRON, PAINT, [0, 5.2, 0]))
    // the arm the bell hangs from, at the bow only
    list.push(piece(new THREE.BoxGeometry(0.035, 0.035, 0.22), IRON, PAINT, [-0.86, 1.57, -13.63]), piece(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6), IRON, PAINT, [-0.86, 1.545, -13.55]))
    this.add([...list, ...both(ends)])

    // canvas blinds, most rolled up to the beam, some let down a hand
    const cloth: THREE.BufferGeometry[] = [], tan: V3 = [0.40, 0.35, 0.25]
    const down = [0.10, 0.16, 0.10, 0.34, 0.12, 0.10, 0.52, 0.12, 0.12, 0.10, 0.28, 0.10, 0.10, 0.44, 0.10, 0.14]
    down.forEach((l, i) => {
      const s = i < 8 ? -1 : 1, z = -ROOF + BAY / 2 + (i % 8) * BAY, x = s * (W + 0.05), r = 0.075 - l * 0.05
      const roll = new THREE.CylinderGeometry(r, r, BAY - 0.22, 14).rotateX(Math.PI / 2)
      cloth.push(piece(roll, tan, CANVAS, [x, 2.3 - l, z], [0, 0, 0], 1 - l * 0.8))
      const sheet = new THREE.PlaneGeometry(BAY - 0.24, l, 12, 3).rotateY(Math.PI / 2), g = piece(sheet, tan, CANVAS, [x, 2.32 - l / 2, z]), so = g.getAttribute('sort'), p = g.getAttribute('position')
      for (let k = 0; k < p.count; k++) so.setY(k, 1 - Math.max(0, 2.32 - p.getY(k)) * 0.8)
      cloth.push(g)
      for (const q of [-0.62, 0.62]) cloth.push(piece(new THREE.BoxGeometry(0.17, l + 0.12, 0.03), [0.10, 0.07, 0.04], PAINT, [x, 2.3 - l / 2, z + q]))
    })
    this.add(cloth)
  }

  /** One bench: a slatted seat on cast iron, and the back that swings over for the way home. */
  private benches() {
    const list: THREE.BufferGeometry[] = [], turns: THREE.BufferGeometry[] = [], L = 2.56
    // passengers face the bow, so the seat slopes down a little towards the back (+z)
    for (let i = 0; i < 6; i++) list.push(piece(bar(L, 0.024, 0.066, 0.008), TEAK, WOOD, [0, 0.428 - i * 0.004 + (i === 0 ? -0.006 : 0), -0.2 + i * 0.076], [i === 0 ? -0.25 : 0.05, 0, 0]))
    const lean = 0.17, back = (y: number, h: number, d: number, sort: number) => turns.push(piece(bar(L - 0.02, h, d, sort === STAR ? 0.006 : 0.012), TEAK, sort, [0, y, 0.215 + (y - 0.45) * lean], [lean, 0, 0]))
    back(0.90, 0.055, 0.04, WOOD); back(0.735, 0.235, 0.018, STAR); back(0.565, 0.05, 0.022, WOOD); back(0.49, 0.05, 0.022, WOOD)
    for (const x of [-L / 2 + 0.05, 0, L / 2 - 0.05]) {
      const iron = (l: number, h: number, d: number, y: number, z: number, a: number) => list.push(piece(bar(l, h, d, 0.007), IRON, PAINT, [x, y, z], [a, Math.PI / 2, 0, ] as V3))
      const leg = (l: number, y: number, z: number, a: number, w = 0.035) => list.push(piece(new THREE.BoxGeometry(0.034, l, w), IRON, PAINT, [x, y, z], [a, 0, 0], 0.7))
      leg(0.43, 0.205, -0.13, 0.22); leg(0.43, 0.205, 0.13, -0.22); leg(0.07, 0.03, -0.18, 1.57, 0.03); leg(0.07, 0.03, 0.18, 1.57, 0.03)
      iron(0.42, 0.03, 0.036, 0.4, 0, 0)
      turns.push(piece(new THREE.BoxGeometry(0.034, 0.52, 0.022), IRON, PAINT, [x, 0.68, 0.245], [lean, 0, 0], 0.7))
      list.push(piece(new THREE.TorusGeometry(0.075, 0.011, 6, 18).rotateY(Math.PI / 2), IRON, PAINT, [x, 0.27, 0], [0, 0, 0], 0.7))
      // the swinging arm turns on a boss at the side of the seat
      if (x) list.push(piece(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12).rotateZ(Math.PI / 2), [0.5, 0.33, 0.12], METAL, [x + Math.sign(x) * 0.03, 0.44, 0.03]))
    }
    const g = mergeGeometries(list)!, im = new THREE.InstancedMesh(g, this.boat, ROWS * 2)
    const backs = this.backs = new THREE.InstancedMesh(mergeGeometries(turns)!, this.boat, ROWS * 2)
    let k = 0
    for (let i = 0; i < ROWS; i++) for (const s of [-1, 1]) {
      if (Math.abs(FIRST + i * PITCH) < 0.7 && ROWS % 2) continue // the way through half way along
      backs.setMatrixAt(k, this.m.makeTranslation(s * 2.15, 0, FIRST + i * PITCH))
      im.setMatrixAt(k++, this.m)
      for (const x of [-1.08, -0.54, 0, 0.54, 1.08]) this.seats.push([s * 2.15 + x, FIRST + i * PITCH])
    }
    im.count = backs.count = k
    im.frustumCulled = backs.frustumCulled = false
    this.deck.add(im, backs)
    this.ship()
  }
  /** The bell on its arm under the wheelhouse roof. */
  private ship() {
    const brass: V3 = [0.5, 0.33, 0.12]
    const shape = [[0.012, 0], [0.045, -0.015], [0.058, -0.06], [0.066, -0.12], [0.092, -0.165], [0.094, -0.18], [0.075, -0.175]].map(([r, y]) => new THREE.Vector2(r, y))
    const g = mergeGeometries([
      piece(new THREE.LatheGeometry(shape, 20), brass, METAL), piece(new THREE.SphereGeometry(0.022, 8, 6), IRON, PAINT, [0, -0.185, 0]),
      piece(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6), IRON, PAINT, [0, -0.12, 0]),
    ])!
    this.bell = new THREE.InstancedMesh(g, this.boat, 1)
    this.bell.frustumCulled = false
    this.hang(0)
    this.deck.add(this.bell)
  }
  private hang(a: number) {
    this.bell.setMatrixAt(0, this.m.makeRotationZ(a).setPosition(this.bellAt.x, 1.52, this.bellAt.z))
    this.bell.instanceMatrix.needsUpdate = true
  }
  private lay(i: number) {
    const { y, z, lean } = benchBack(this.over[i] * this.over[i] * (3 - 2 * this.over[i])), x = (i % 2 ? 1 : -1) * 2.15, at = FIRST + Math.floor(i / 2) * PITCH
    // about the middle of the back as it was built, put where it has got to, and leaning as it does there
    this.backs.setMatrixAt(i, this.m.makeRotationX(lean - 0.17).setPosition(0, 0, 0))
    const e = this.m.elements
    this.m.setPosition(x, y - (e[5] * 0.7 + e[9] * 0.258), at + z - (e[6] * 0.7 + e[10] * 0.258))
    this.backs.setMatrixAt(i, this.m)
    this.backs.instanceMatrix.needsUpdate = true
  }
  /** Push a bench back over to the other side, or back again. */
  swing(i: number) {
    this.going[i] ^= 1
    if (this.quiet) { this.over[i] = this.going[i]; this.lay(i) }
    sound.benchClack()
  }
  /** Strike the bell. */
  ring() { this.rung = 0; sound.shipBell() }
  /** A blast on the horn. */
  hoot() { sound.horn() }

  /** Opal globes on short rods. */
  private light() {
    const globe = mergeGeometries([
      piece(new THREE.SphereGeometry(0.105, 18, 12).scale(1, 0.86, 1), [3.4, 2.5, 1.45], GLOW, [0, -0.2, 0]),
      piece(new THREE.CylinderGeometry(0.058, 0.066, 0.05, 16), [0.5, 0.36, 0.15], METAL, [0, -0.11, 0]),
      piece(new THREE.CylinderGeometry(0.009, 0.009, 0.12, 8), [0.5, 0.36, 0.15], METAL, [0, -0.05, 0]),
      piece(new THREE.CylinderGeometry(0.07, 0.05, 0.02, 16), [0.5, 0.36, 0.15], METAL, [0, 0, 0]),
    ])!
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) this.at.push([s * LAMP.x, 2.53, -ROOF + BAY * (i + 0.5)])
    this.lamps = new THREE.InstancedMesh(globe, this.boat, 16)
    this.lamps.frustumCulled = false
    this.deck.add(this.lamps)
    // the damp air glows round each
    const halo = sign(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [s, v] of [[0, 0.5], [0.12, 0.26], [0.35, 0.08], [0.7, 0.018], [1, 0]]) g.addColorStop(s, `rgba(255,255,255,${v})`); c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); c.fillStyle = g; c.fillRect(0, 0, 128, 128) })
    const p = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.at.flatMap(([x, y, z]) => [x, y - 0.2, z]), 3))
    const air = new THREE.Points(p, new THREE.PointsMaterial({ map: halo, size: 1.5, color: new THREE.Color('#ffb46a').multiplyScalar(0.42), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
    air.frustumCulled = false
    this.deck.add(air)
  }

  /** Kowloon west of the clock tower with the tallest tower in the city, the hills and lights to the west,
   * and the piers of Central the boat is making for. In the harbour's metres, like harbour.ts. */
  private far() {
    let seed = 19
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    const boxes: { m: THREE.Matrix4; k: [number, number, number, number] }[] = [], up = new THREE.Vector3(0, 1, 0)
    const box = (x: number, z: number, w: number, d: number, h: number, lit: number, cool: number, bay = 3.2, turn = 0, y = 0) => boxes.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, turn), new THREE.Vector3(w, h, d)), k: [r(), bay, lit, cool] })
    const fill = (n: number, x0: number, x1: number, z0: number, z1: number, h0: number, h1: number) => { for (let i = 0; i < n; i++) { const w = 18 + r() * 20; box(x0 + (x1 - x0) * r(), z0 + (z1 - z0) * r() ** 1.4, w, w * (0.7 + r() * 0.5), h0 + (h1 - h0) * r() ** 1.8, 0.14 + r() * 0.24, r() < 0.5 ? 0.04 : r(), 2.7 + r() * 1.2, (r() - 0.5) * 0.4) } }
    // the long white blocks by the ocean terminal, then what stands behind
    for (let i = 0; i < 6; i++) box(205 + i * 46, 34 + i * 5, 34, 26, 58 + (i % 3) * 13, 0.42, 0.55, 3.6)
    box(330, -24, 240, 34, 14.8, 0.46, 0.18, 2.3)
    fill(70, 160, 780, 90, 620, 36, 120); fill(46, -820, 180, 100, 620, 40, 130); fill(38, -1900, -230, 60, 520, 28, 105); fill(26, 760, 1500, 900, 1500, 50, 150)
    // Union Square: ICC, 484 m, and the towers round it
    { const [x, z] = [1035, 785]; for (const [w, d] of [[62, 48], [48, 62]]) { box(x, z, w, d, 484, 0.2, -0.8, 3) } box(x, z, 72, 72, 22, 0.8, 0.6, 5) }
    for (const [x, z, h, w] of [[930, 883, 270, 40], [972, 905, 270, 40], [905, 660, 255, 30], [938, 657, 255, 30], [971, 654, 255, 30], [853, 755, 231, 44], [868, 822, 214, 36]]) box(x, z, w, 32, h, 0.36, 0.25, 3)
    // the towns to the west, far off
    for (let i = 0; i < 54; i++) { const a = r(); box(2500 + a * 1500, 100 + a * 2100 + r() * 500, 40, 34, 60 + r() * 110, 0.2 + r() * 0.2, r(), 5) }

    // Central: the quay in front of the wheel and the row of piers, square to the shore
    const front = (x: number) => -836 + (x - 354) * 0.36, face = Math.atan2(-0.339, 0.941), out = (x: number, by: number): P2 => [x - by * 0.339, front(x) + by * 0.941]
    const flat: THREE.BufferGeometry[] = []
    const paint = (g: THREE.BufferGeometry, c: V3) => { const n = g.getAttribute('position').count; g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3)); flat.push(g.index ? g.toNonIndexed() : g) }
    const block = (w: number, h: number, d: number, x: number, y: number, z: number, c: V3, turn = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z), c)
    // the ocean terminal: a long building on its own pier, a band at each floor, lamps along the edge and a deck at the end
    block(272, 3.4, 44, 340, -1.1, -24, [0.034, 0.031, 0.028]); for (let i = 1; i < 5; i++) block(241.2, 0.55, 35.2, 330, i * 3.7, -24, i === 4 ? [0.62, 0.47, 0.27] : [0.15, 0.13, 0.11])
    block(26, 7.2, 34, 459, 3.6, -24, [0.10, 0.085, 0.065]); block(27, 0.4, 35, 459, 7.3, -24, [1.5, 1.05, 0.55])
    for (let i = 0; i < 27; i++) for (const z of [-45.2, -2.8]) { block(0.12, 4, 0.12, 208 + i * 10, 2.4, z, [0.03, 0.03, 0.03]); block(0.6, 0.35, 0.6, 208 + i * 10, 4.5, z, [3, 2.0, 1.0]) }
    { const [x, z] = out(1070, 36); block(460, 4.4, 84, x, -0.9, z, [0.035, 0.032, 0.030], -Math.atan(0.36)) }
    for (let i = 0; i < 44; i++) { const [x, z] = out(866 + i * 9.6, 78); block(0.5, 0.5, 0.5, x, 6.2, z, i % 5 ? [3, 1.9, 0.9] : [2.4, 2.7, 3]); block(0.16, 5, 0.16, x, 3.6, z, [0.03, 0.03, 0.03]); if (i % 2) block(3.4, 1.2, 3, x + 3, 1.9, z - 6, [0.03, 0.05, 0.02]) }
    for (let i = 0; i < 7; i++) {
      const [x, z] = out(884 + i * 58, 122), star = i === 1 || i === 2, L = 92, wide = star ? 24 : 30
      box(x, z, wide, L, 8.6, 0.95, star ? 0 : 0.35, star ? 3.1 : 4.4, face, 1.2)
      block(wide + 3, 2.6, L + 4, x, 0, z, [0.03, 0.028, 0.026], face); block(wide + 3.4, 0.7, L + 4, x, 10.1, z, star ? [0.30, 0.27, 0.20] : [0.10, 0.11, 0.12], face)
      block(wide + 3.6, 0.22, L + 4.4, x, 9.6, z, star ? [2.2, 1.6, 0.85] : [0.9, 1.15, 1.4], face)
      // a pitched roof, and on the ferry's own piers a bright gable to the water
      const roof = new THREE.CylinderGeometry(0.01, wide * 0.56, 4.2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, L / wide / 1.04).rotateY(face).translate(x, 12.5, z)
      paint(roof, star ? [0.035, 0.085, 0.060] : [0.05, 0.055, 0.065])
      const tip = out(884 + i * 58, 122 + L / 2 + 2.4)
      block(wide * 0.7, 5.4, 0.6, tip[0], 5, tip[1], star ? [1.0, 0.72, 0.40] : [0.40, 0.50, 0.62], face)
      block(0.9, 0.9, 0.9, tip[0], 14, tip[1], i % 2 ? [4, 0.3, 0.2] : [0.3, 3, 0.9])
    }
    { // the clock tower between the two, white, lit from its foot
      const [x, z] = out(971, 140), y = (a: number, b: number, w: number, k: number) => block(w, b - a, w, x, (a + b) / 2, z, [0.95 * k, 0.80 * k, 0.56 * k], face)
      y(1, 11, 9, 0.95); y(11, 20, 7.4, 0.75); y(20, 21, 8.6, 1.05); y(21, 27.5, 6.8, 0.6); y(27.5, 28.4, 8, 0.95); y(28.4, 32, 4.6, 0.7)
      paint(new THREE.ConeGeometry(3.6, 4.4, 4).rotateY(Math.PI / 4 + face).translate(x, 34.2, z), [0.05, 0.13, 0.09])
      for (let q = 0; q < 4; q++) { const a = face + (q * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a); paint(new THREE.CircleGeometry(2.3, 24).rotateY(a).translate(x + s * 3.5, 24.3, z + c * 3.5), [2.2, 1.9, 1.35]); for (const [l, t] of [[1.3, 0.9], [1.9, -1.1]]) paint(new THREE.PlaneGeometry(0.28, l).translate(0, l / 2, 0).rotateZ(t).translate(0, 24.3, 3.56).rotateY(a).translate(x, 0, z), [0.05, 0.04, 0.03]) }
    }
    // Kowloon's sea wall and its lamps, dark ground behind it, and the hills beyond the western water
    block(1500, 3.4, 4, 905, -1, -4, [0.03, 0.028, 0.026]); block(1900, 3.4, 4, -1000, -1, -4, [0.03, 0.028, 0.026])
    for (let i = 0; i < 74; i++) { const x = i < 40 ? 165 + i * 34 : -70 - (i - 40) * 48; block(1, 0.9, 1, x + r() * 9, 6 + r() * 3, 2, r() < 0.75 ? [2.4, 1.45, 0.65] : [1.8, 2.1, 2.5]) }
    paint(new THREE.PlaneGeometry(14000, 7000).rotateX(-Math.PI / 2).translate(0, -2.6, 3496), [0.006, 0.007, 0.010])
    const hill = (x0: number, z0: number, x1: number, z1: number, h: number, c: V3, w: number) => {
      const pts: number[] = [], N = 90, y = (u: number) => h * Math.sin(Math.PI * u) ** 0.6 * (0.62 + 0.24 * Math.sin(u * 9 + w) + 0.10 * Math.sin(u * 23 + w * 2) + 0.05 * Math.sin(u * 61))
      for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, P = (u: number, v: number) => [x0 + (x1 - x0) * u, v, z0 + (z1 - z0) * u]; pts.push(...P(a, -3), ...P(b, -3), ...P(b, y(b)), ...P(a, -3), ...P(b, y(b)), ...P(a, y(a))) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.length / 3 * 2, 2)); paint(g, c)
    }
    hill(5600, -2600, 5200, 3400, 520, [0.013, 0.012, 0.018], 1); hill(4300, 900, 2400, 4200, 330, [0.011, 0.011, 0.016], 4); hill(2600, 3900, -3800, 3300, 470, [0.012, 0.011, 0.016], 2.4)
    for (let i = 0; i < 260; i++) { const a = r(), k = r() < 0.7; block(5, 4, 5, 3000 + a * 1900 + r() * 200, 2 + r() * r() * 46, -900 + a * 2600 + r() * 300, k ? [1.5, 0.95, 0.42] : [1.1, 1.3, 1.5]) }
    const solid = new THREE.Mesh(mergeGeometries(flat)!, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), city = new THREE.InstancedMesh(g, farMaterial(this.clock), boxes.length)
    g.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(boxes.flatMap((b) => b.k)), 4))
    boxes.forEach((b, i) => city.setMatrixAt(i, b.m))
    city.frustumCulled = solid.frustumCulled = false
    this.shores.add(solid, city)
    for (const c of ['#ffb15c', '#ff6a3a']) { const m = smearMaterial(this.clock); m.uniforms.c.value.set(c).multiplyScalar(0.6); const o = new THREE.Mesh(new THREE.PlaneGeometry(50, 60).rotateX(-Math.PI / 2).translate(0, 0, 30), m); o.position.y = -WATER + 0.06; o.visible = false; this.smears.push(o); this.shores.add(o) }
  }

  private lent: { l: THREE.PointLight; from: THREE.Object3D; at: THREE.Vector3; c: THREE.Color; k: number; far: number }[] = []
  private moved: { o: THREE.Object3D; at: THREE.Vector3 }[] = []
  /** Cast off: the far shores appear, and the promenade's lamps, which nobody will miss, come along to light
   * whoever stands on the deck. New lights would make every material in the scene be built again. */
  board(harbour: THREE.Object3D) {
    if (this.lent.length) return
    harbour.add(this.shores)
    const all: THREE.PointLight[] = []
    harbour.traverse((o) => { if (o instanceof THREE.PointLight && o.visible) all.push(o) })
    for (const [i, l] of all.slice(0, 3).entries()) {
      this.lent.push({ l, from: l.parent!, at: l.position.clone(), c: l.color.clone(), k: l.intensity, far: l.distance })
      this.root.parent!.add(l) // not on the deck: that is left out of the water's mirror, and with fewer lamps every shader would be built again
      l.color.set('#ffdcb8'); l.intensity = 2.1; l.distance = 10
      l.position.set((i - 1) * LAMP.x, LAMP.y - 0.1, 0)
      this.deck.localToWorld(l.position)
    }
  }
  /** Tied up: everything back where it was. */
  leave() {
    this.shores.removeFromParent()
    for (const { l, from, at, c, k, far } of this.lent) { from.add(l); l.position.copy(at); l.color.copy(c); l.intensity = k; l.distance = far }
    this.lent.length = 0
    this.going.fill(0); this.over.fill(0); this.rung = 9
    for (const q of this.swingable) this.lay(q.i)
    this.hang(0)
    for (const { o, at } of this.moved) { o.position.copy(at); o.rotation.y = 0 }
    this.moved.length = 0
  }

  /** How far the harbour is turned about the boat (radians, about y): set harbour.root.rotation.y to it. */
  turn(k: number) { WAY.getTangentAt(gone(k), this.v); return Math.atan2(this.v.x, -this.v.z) }
  /** Where to put harbour.root, together with turn(k), for the boat to be at k from 0 to 1 of the way. */
  offset(k: number, out: THREE.Vector3) {
    const a = this.turn(k), c = Math.cos(a), s = Math.sin(a)
    WAY.getPointAt(gone(k), out)
    return out.set(-(out.x * c + out.z * s), WATER - DECK, -(out.z * c - out.x * s))
  }
  /** The harbour's own ferry and junk, moved to where they pass us well clear. Call after harbour.step. */
  traffic(ferry: THREE.Object3D, junk: THREE.Object3D, k: number) {
    if (!this.moved.length) for (const o of [ferry, junk]) this.moved.push({ o, at: o.position.clone() })
    // a sister ship on her way home passes to starboard; the junk drifts by to port, further on
    const by = (o: THREE.Object3D, i: number, when: number, right: number, ahead: number, speed: number) => {
      WAY.getPointAt(when, this.v); const { x, z } = this.v
      WAY.getTangentAt(when, this.v); const hx = this.v.x, hz = this.v.z, on = ahead + (gone(k) - when) * speed, s = Math.sign(right)
      o.position.x = x - hz * right + hx * on; o.position.z = z + hx * right + hz * on
      o.rotation.y = Math.atan2(hz * s, -hx * s) // the side with the windows towards us
      const q = this.smears[i]; q.visible = true; q.position.x = o.position.x; q.position.z = o.position.z; q.rotation.y = o.rotation.y
    }
    by(ferry, 0, 0.42, 62, 0, -420)
    by(junk, 1, 0.66, -84, 26, -40)
  }

  /** Across the water the names are lost among the lamps: one at a time, the one ahead, large enough to read. They are on
   * the far shore's own panels (city/panels.ts), which are only there once the real shores have arrived. */
  ahead: Named | null = null
  private panels: THREE.InstancedMesh | null = null
  private signs: { i: number; id: string; at: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }[] = []
  private on = -1
  private since = 0
  private names() {
    this.engine.scene.traverse((o) => {
      const m = o as THREE.InstancedMesh
      if (this.panels || !m.isInstancedMesh || !m.userData.signs || !(m.material as THREE.ShaderMaterial).uniforms?.uHome) return
      this.panels = m
      const how = m.geometry.getAttribute('how'), M = new THREE.Matrix4()
      for (let i = 0; i < m.count; i++) {
        const row = how.getY(i) - 2
        if (row < 0) continue
        const at = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3()
        m.getMatrixAt(i, M); M.decompose(at, q, s)
        this.signs[row] = { i, id: (m.userData.signs as { id: string }[])[row].id, at, q, s }
      }
      this.signs.forEach((_, row) => this.write(row, false))
    })
  }
  /** Written large and clear of the roofs, or only colour, like its neighbours. */
  private write(row: number, on: boolean) {
    const m = this.panels!, { i, at, q, s } = this.signs[row], how = m.geometry.getAttribute('how'), big = LARGE * Math.min(1, this.aspect() * 1.5)
    how.setY(i, on ? row + 2 : 0)
    m.setMatrixAt(i, on ? this.m.compose(this.v.copy(at).setY(at.y + s.y * 1.8), q, this.w.copy(s).multiplyScalar(big)) : this.m.compose(at, q, this.w.set(s.x * 0.2, s.y * 0.68, 1)))
    how.needsUpdate = m.instanceMatrix.needsUpdate = true
  }
  private aspect() { return (this.engine.camera as THREE.PerspectiveCamera).aspect }
  /** The sign nearest the middle of the picture, kept a few seconds, and until another is clearly nearer it. */
  private choose(dt: number) {
    const m = this.panels; if (!m) return
    const cam = this.engine.camera, fwd = cam.getWorldDirection(this.w), eye = cam.getWorldPosition(this.v), at = this.at_
    const off = (row: number) => { const g = this.signs[row]; return fwd.angleTo(at.copy(g.at).setY(g.at.y + g.s.y * 1.8).applyMatrix4(m.matrixWorld).sub(eye)) }
    let best = -1, near = Math.atan(Math.tan((cam as THREE.PerspectiveCamera).fov * Math.PI / 360) * this.aspect()) * 0.9
    this.signs.forEach((_, row) => { const a = off(row); if (a < near) { near = a; best = row } })
    this.since += dt
    if (best !== this.on && (this.on < 0 || (this.since > 3 && (best < 0 || near < off(this.on) - 0.05)))) {
      if (this.on >= 0) this.write(this.on, false)
      this.on = best; this.since = 0
      if (best >= 0) this.write(best, true)
    }
    if (this.on < 0) { this.ahead = null; return }
    const g = this.signs[this.on]
    if (this.ahead?.id !== g.id) this.ahead = { id: g.id, name: projects.find((p) => p.id === g.id)!.name, at: new THREE.Vector3(), wide: 0 }
    this.ahead.at.copy(g.at).setY(g.at.y + g.s.y * 1.8).applyMatrix4(m.matrixWorld)
    this.ahead.wide = g.s.x * LARGE * Math.min(1, this.aspect() * 1.5)
  }
  step(dt: number, k: number, cam: THREE.Vector3) {
    this.t += dt
    if (!this.panels && (this.looked += dt) > 0.5) { this.looked = 0; this.names() }
    this.choose(dt)
    for (let i = 0; i < 4; i++) if (this.over[i] !== this.going[i]) { this.over[i] = this.going[i] ? Math.min(1, this.over[i] + dt * 2.6) : Math.max(0, this.over[i] - dt * 2.6); this.lay(i) }
    if (this.rung < 2.2) { this.rung += dt; this.hang(this.quiet || this.rung >= 2.2 ? 0 : Math.sin(this.rung * 9) * 0.55 * Math.exp(-this.rung * 1.8)) }
    const t = this.t, fast = pace(k), u = this.boat.uniforms, w = this.wake.uniforms
    // a slow roll with a slower one under it, and a slight lift of the bow. She leans a little in the bend
    const sea = 0.45 + 0.55 * fast
    this.deck.rotation.z = (Math.sin(t * 0.62) * 0.0062 + Math.sin(t * 0.37 + 1.3) * 0.0042) * sea
    this.deck.rotation.x = (Math.sin(t * 0.81 + 0.6) * 0.0022 + Math.sin(t * 0.47) * 0.0014) * sea
    this.deck.updateMatrix()
    u.eye.value.copy(cam).applyMatrix4(this.m.copy(this.root.matrixWorld).multiply(this.deck.matrix).invert())
    u.t.value = w.t.value = this.clock.value = t
    u.near.value = 0.12 + 0.88 * gone(k) ** 1.4
    // the towers of Central, from here, in the boat's own directions
    const a = this.turn(k), c = Math.cos(a), s = Math.sin(a)
    WAY.getPointAt(gone(k), this.v)
    const x = CENTRAL[0] - this.v.x, z = CENTRAL[1] - this.v.z, l = Math.hypot(x, z)
    u.city.value.set((x * c + z * s) / l, 0, (z * c - x * s) / l)
    w.fast.value = fast
    w.run.value = (w.run.value + (dt * fast * this.long) / (CROSSING * (1 - SLOW))) % 4096
    w.bend.value = -(this.turn(Math.min(1, k + 0.01)) - this.turn(Math.max(0, k - 0.01))) / Math.max(4, (gone(Math.min(1, k + 0.01)) - gone(Math.max(0, k - 0.01))) * this.long)
    // the lights he is lit by keep to the lamps nearest him
    for (const [i, q] of this.lent.entries()) q.l.position.z = THREE.MathUtils.clamp(cam.z - 3.4 + (i === 1 ? 2.6 : 0), -ROOF + 1.1, ROOF - 1.1)
    // the lamps hang plumb while the deck tilts under them, and then swing past it
    this.at.forEach((p, i) => {
      const q = Math.sin(t * 2.6 + i * 1.7) * 0.012 * sea
      this.q.setFromEuler(this.e.set(-this.deck.rotation.x * 3 + q, 0, -this.deck.rotation.z * 3 + q * 0.7))
      this.lamps.setMatrixAt(i, this.m.compose(this.v.set(p[0], p[1], p[2]), this.q, this.one))
    })
    this.lamps.instanceMatrix.needsUpdate = true
  }
}

/** The engine under the deck: a slow diesel felt more than heard, and water going by. */
export function engineHum(ctx: AudioContext, out: AudioNode) {
  const all = ctx.createGain(), now = ctx.currentTime
  all.gain.setValueAtTime(0, now)
  all.gain.linearRampToValueAtTime(1, now + 2.5)
  all.connect(out)
  const going: AudioScheduledSourceNode[] = []
  const osc = (type: OscillatorType, f: number) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); going.push(o); return o }
  const gain = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g }
  // the cylinders: low notes that swell with every stroke, never quite even
  const body = gain(0.10), low = ctx.createBiquadFilter()
  low.type = 'lowpass'; low.frequency.value = 170; low.Q.value = 0.8
  for (const [f, v] of [[41, 0.9], [41.4, 0.6], [82.3, 0.35], [123, 0.16]]) osc('sawtooth', f).connect(gain(v)).connect(low)
  low.connect(body).connect(all)
  osc('sine', 5.1).connect(gain(0.045)).connect(body.gain)
  osc('sine', 0.23).connect(gain(0.018)).connect(body.gain)
  // water along the hull, coming and going with the roll
  const len = ctx.sampleRate * 3, b = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let q = 0; for (let i = 0; i < len; i++) { q = q * 0.94 + (Math.random() * 2 - 1) * 0.06; d[i] = q * 3.2 } for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[len - 4000 + i] * (1 - i / 4000) }
  const water = (type: BiquadFilterType, f: number, v: number, slow: number) => {
    const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = gain(v)
    s.buffer = b; s.loop = true; s.loopEnd = 3 - 4000 / ctx.sampleRate; s.start(); going.push(s)
    q.type = type; q.frequency.value = f; q.Q.value = 0.5
    s.connect(q).connect(g).connect(all)
    osc('sine', slow).connect(gain(v * 0.45)).connect(g.gain)
  }
  water('bandpass', 520, 0.16, 0.099); water('highpass', 1900, 0.09, 0.13)
  let over = false
  return { stop() { if (over) return; over = true; const t = ctx.currentTime; all.gain.cancelScheduledValues(t); all.gain.setTargetAtTime(0, t, 0.7); for (const s of going) s.stop(t + 4); setTimeout(() => all.disconnect(), 4500) } }
}
