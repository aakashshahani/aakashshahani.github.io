import * as THREE from 'three'
import { compiled } from './compiled.ts'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { breath } from './breath'
import type { Engine } from './engine'
import { Fireworks } from './fireworks'
import { SEATS, beenAway } from './stands'
import type { Ground } from './people'
import { Below, ON_MAP } from './below'
import { landmarks } from './landmarks'
import { patch } from './materials'
import { sign } from './signs'
import { poster } from './poster'

/**
 * The lookout on Victoria Peak at night: a small stone terrace, and all of the city under it.
 * Every tower stands at its real latitude and longitude, at its real distance and height. The view is
 * along -z, which is north-east here (52 degrees from north), so Kowloon's tallest tower is on the left
 * and Wan Chai on the right. The terrace is at y = 0 and the sea is 392 metres below.
 */

type Three = [number, number, number]
type P2 = [number, number]
const EYE = { lat: 22.2762, lon: 114.1482 }, SEA = 392
const COS = Math.cos((52 * Math.PI) / 180), SIN = Math.sin((52 * Math.PI) / 180)
const at = (lat: number, lon: number): P2 => {
  const e = (lon - EYE.lon) * 102900, n = (lat - EYE.lat) * 111000
  return [e * COS - n * SIN, -(e * SIN + n * COS)]
}
const east = (x: number, z: number) => x * COS - z * SIN
const line = (s: string): P2[] => s.split(' ').map((q) => { const [a, b] = q.split(',').map(Number); return at(22 + a / 10000, 114 + b / 10000) })

/** The two shores, from maps. */
const ISLAND = line('2790,1180 2835,1270 2865,1345 2885,1400 2880,1465 2890,1520 2882,1570 2872,1600 2868,1614 2852,1632 2838,1665 2835,1690 2857,1718 2857,1742 2840,1755 2833,1790 2845,1840 2880,1900 2930,1990 2935,2050 2915,2120 2895,2190 2850,2290 2800,2400 2600,2500 2300,2300 2300,1300')
const KOWLOON = line('3850,1150 3500,1240 3400,1420 3300,1530 3180,1562 3045,1542 3003,1558 2993,1600 3004,1640 2988,1664 2956,1662 2954,1676 2935,1683 2931,1700 2923,1742 2952,1792 2995,1832 3013,1885 3052,1932 3110,1950 3200,1962 3210,1985 3052,2130 3060,2142 3190,2060 3150,2130 3100,2200 3000,2300 2915,2370 2900,2480 3300,2700 3900,2500')
const NORTH = ISLAND.slice(0, 24)

const within = (p: P2[], x: number, z: number) => {
  let odd = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd
  return odd
}
const gap = (p: P2[], x: number, z: number) => {
  let best = 1e12
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], dx = p[i][0] - ax, dz = p[i][1] - az
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), ex = x - ax - dx * k, ez = z - az - dz * k
    best = Math.min(best, ex * ex + ez * ez)
  }
  return Math.sqrt(best)
}
const steps = (t: P2[], v: number) => {
  for (let i = 1; i < t.length; i++) if (v < t[i][0]) { const k = Math.max(0, (v - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * k }
  return t[t.length - 1][1]
}
const ease = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k) }
/** How high the island is, by how far from the water: flat streets, then a slope that keeps getting steeper. */
const SLOPE: P2[] = [[0, 4], [380, 6], [520, 16], [650, 45], [800, 95], [950, 150], [1080, 205], [1200, 285], [1330, 392], [1600, 470], [3000, 430]]
const FALL: P2[] = [[0, 2], [50, 46], [100, 96], [200, 172], [330, 232], [500, 286], [700, 334], [1000, 374], [1400, 386]]
/** the real city, once it is there */
let real: Below | null = null
const lift = (x: number, z: number) => {
  if (real?.has(x, z)) return real.height(x, z)
  if (!within(ISLAND, x, z)) return within(KOWLOON, x, z) ? 4 : 0
  const open = ease(1.45, 0.98, Math.atan2(Math.abs(x), -z))
  const s = gap(NORTH, x, z) - 330 * ease(500, 1500, east(x, z)), d = Math.hypot(x, z)
  const wild = steps(SLOPE, s) + (s > 700 ? 14 * Math.sin(x * 0.011) * Math.sin(z * 0.009 + 1) : 0)
  // nothing stands between the terrace and the city: the ground drops away over the whole width of the view
  const far = wild + (Math.min(wild, SEA - steps(FALL, d)) - wild) * open
  if (d > 280) return far
  const near = SEA - 1.6 + (z > 6 ? (z - 6) * 0.42 : 0) - (z < -3.3 ? 2.2 + (-z - 3.3) * 0.93 : 0)
  return near + (far - near) * ease(50, 280, d)
}

function dice(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
}

// ---------------------------------------------------------------- shaders shared by everything far away

const HASH = `
  float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }`
/** Humid air: thickest and warmest down between the towers, thin at the height of the terrace. */
const HAZE = `
  vec3 air( vec3 c, vec3 w ) {
    vec3 v = w - cameraPosition; float d = length( v ), up = max( 0.0, w.y + ${SEA.toFixed(1)} );
    float thick = 1.0 - exp( -pow( d / 7600.0, 1.3 ) * ( 0.60 + 0.70 * exp( -up / 150.0 ) ) );
    vec3 warm = mix( vec3( 0.036, 0.034, 0.047 ), vec3( 0.120, 0.080, 0.056 ), exp( -up / 210.0 ) );
    warm *= 0.62 + 0.5 * exp( -pow( v.x / max( 400.0, -v.z ) - 0.10, 2.0 ) * 2.2 );
    return mix( c, warm, thick );
  }`
/** The depth of things some way nearer: lines and lights that lie on a wall kilometres away would flicker with it. */
const NEARER = `
  vec4 nearer( vec4 v, float k ) { vec4 a = projectionMatrix * v, b = projectionMatrix * vec4( v.xyz * ( 1.0 - k ), 1.0 ); a.z = b.z / b.w * a.w; return a; }`

/** Windows. Up close each is itself; further off, where a window is smaller than a dot of the screen, whole
 * groups of them share one light, so that the far city stays sharp and still. */
const towers = (t: object, size: object) => new THREE.ShaderMaterial({
  uniforms: { t, uSize: size } as Record<string, THREE.IUniform>,
  vertexShader: `
    attribute vec3 spot, size; attribute vec4 look, tint; uniform vec2 uSize;
    varying vec3 vP, vW; flat varying vec3 vN, vS; flat varying vec4 vLook, vTint; flat varying float vL;
    void main() {
      vec3 p = position * size; vP = p; vN = normal; vS = size; vLook = look; vTint = tint;
      float a = cos( tint.w ), b = sin( tint.w );
      vec4 w = modelMatrix * vec4( spot + vec3( p.x * a + p.z * b, p.y, p.z * a - p.x * b ), 1.0 ); vW = w.xyz;
      vec4 v = viewMatrix * w; gl_Position = projectionMatrix * v;
      float dot_ = length( ( modelMatrix * vec4( spot, 1.0 ) ).xyz - cameraPosition ) * 2.0 / ( projectionMatrix[1][1] * uSize.y );
      vL = max( 0.0, log2( dot_ * 0.82 ) );
    }`,
  fragmentShader: `
    uniform float t; varying vec3 vP, vW; flat varying vec3 vN, vS; flat varying vec4 vLook, vTint; flat varying float vL;
    ${HASH}${HAZE}
    vec3 lamps( vec2 g, vec2 pg, float l, float home ) {
      float k = exp2( l ), s = vLook.x; vec2 u = g / k, id = floor( u ), q = u - id, px = pg / k;
      float r = h( id + s * 91.7 + l * 13.0 ), r2 = h( id * 1.7 + s * 37.0 + 3.7 ), r3 = h( id * 2.3 + s * 11.0 + 8.1 );
      vec2 lo = l < 0.5 ? ( home > 0.5 ? vec2( 0.17, 0.27 ) : vec2( 0.05, 0.26 ) ) : vec2( 0.06, 0.10 );
      vec2 m = smoothstep( lo - px, lo + px, q ) * smoothstep( lo - px, lo + px, 1.0 - q );
      m = mix( m, 1.0 - 2.0 * lo, clamp( px * 1.3 - 0.45, 0.0, 1.0 ) );
      float row = h( vec2( id.y, s * 37.1 + l ) ), col = h( vec2( id.x, s * 17.3 + l ) ), lit = vLook.z, e;
      lit *= home > 0.5 ? ( col < 0.22 ? 0.12 : 1.12 ) : ( row > 0.80 ? 2.3 : row < 0.34 ? 0.25 : 0.9 );
      if ( l < 0.5 ) e = step( 1.0 - lit, r ) * ( 0.14 + 1.25 * r2 * r2 ) + 0.010;
      else e = min( lit, 1.0 ) * 0.40 * ( 0.10 + 3.1 * r2 * r2 * r2 );
      e *= 1.0 + 0.35 * step( 0.93, r3 ) * sin( t * ( 1.0 + 3.0 * r ) + r * 60.0 );
      vec3 c = home > 0.5 ? ( r3 < 0.46 ? vec3( 1.0, 0.60, 0.28 ) : r3 < 0.76 ? vec3( 1.0, 0.83, 0.60 ) : vec3( 0.80, 0.93, 1.0 ) ) : mix( vec3( 1.0, 0.76, 0.46 ), vec3( 0.78, 0.92, 1.0 ), step( r3 * 0.35 + s * 0.65, vLook.w ) );
      // no two buildings are the same colour or equally awake
      c = mix( c, home > 0.5 ? vec3( 0.88, 0.95, 1.0 ) : c, 0.55 * step( 0.72, fract( s * 29.0 ) ) );
      return c * e * m.x * m.y * ( 0.55 + 0.95 * fract( s * 41.0 ) );
    }
    void main() {
      float s = vLook.x, kind = vLook.y; vec3 c;
      if ( vN.y > 0.5 ) {
        // roofs: concrete lit by the sky's glow, a parapet, tanks and machines
        vec2 q = vP.xz, e2 = vS.xz * 0.5 - abs( q ); float e = min( e2.x, e2.y ), px = max( fwidth( e ), 0.02 );
        c = mix( vec3( 0.020, 0.018, 0.020 ), vec3( 0.032, 0.027, 0.024 ), h( vec2( s, 2.0 ) ) );
        float calm = clamp( 1.6 - px * 0.9, 0.0, 1.0 );
        c += calm * ( 0.018 * ( 1.0 - smoothstep( 0.35, 0.35 + px, e ) ) - 0.012 * step( 0.72, h( floor( q / 3.1 ) + s * 7.0 ) ) );
        c += vec3( 1.0, 0.80, 0.52 ) * calm * 0.5 * step( 0.965, h( floor( q / 2.2 ) + s * 5.0 ) ) * step( 0.5, fract( s * 9.0 ) );
      } else {
        bool side = abs( vN.x ) > 0.5; float wide = side ? vS.z : vS.x, along = ( side ? vP.z : vP.x ) + wide * 0.5, home = 1.0 - step( 0.5, kind );
        vec2 cell = home > 0.5 ? vec2( 2.5 + 0.9 * fract( s * 7.0 ), 3.0 ) : vec2( 1.7 + 2.2 * fract( s * 7.0 ), 3.9 );
        cell.x = wide / max( 1.0, floor( wide / cell.x + 0.5 ) );
        vec2 g = vec2( along, vP.y ) / cell, pg = max( fwidth( g ), 1e-4 );
        float l = floor( vL ), f = smoothstep( 0.35, 0.65, vL - l ), up = vP.y / vS.y;
        c = lamps( g, pg, l, home ); if ( f > 0.0 ) c = mix( c, lamps( g, pg, l + 1.0, home ), f );
        c *= kind > 3.5 ? 1.8 : 1.0;
        // walls: their own colour under the sky, the street's light from below
        float face = side ? 0.7 : 1.0;
        c += vTint.rgb * ( 0.030 + 0.05 * exp( -vP.y / 60.0 ) ) * face;
        c += vec3( 1.0, 0.50, 0.18 ) * ( 0.40 * exp( -vP.y / 9.0 ) + 0.115 * exp( -vP.y / 32.0 ) ) * ( 0.5 + 0.5 * h( vec2( floor( along / 9.0 ), s ) ) );
        float wash = fract( s * 53.3 ); vec3 tone = wash > 0.97 ? vec3( 0.35, 0.60, 1.0 ) : wash > 0.94 ? vec3( 0.95, 0.97, 1.0 ) : vec3( 1.0, 0.74, 0.44 );
        if ( kind > 1.5 && kind < 2.5 ) c += tone * ( 0.05 + 0.22 * ( fract( s * 91.0 ) > 0.5 ? up * up : exp( -up * 2.4 ) ) ) * face;
        // a line of light under the roof
        if ( wash > 0.90 ) c += tone * 0.9 * smoothstep( 3.2 + pg.y * 3.0, 2.4, vS.y - vP.y ) * face;
        if ( kind > 2.5 && kind < 3.5 ) { // a whole front that plays colours
          float rows = mix( smoothstep( 0.30, 0.12, abs( fract( g.y ) - 0.5 ) ), 0.40, clamp( pg.y * 1.3 - 0.3, 0.0, 1.0 ) );
          float w1 = 0.5 + 0.5 * sin( up * 9.0 - t * 0.7 + s * 20.0 ), w2 = 0.5 + 0.5 * sin( up * 3.0 + t * 0.23 + s * 9.0 );
          c = c * 0.7 + mix( mix( vec3( 0.10, 0.30, 1.0 ), vec3( 0.85, 0.94, 1.0 ), w1 ), vec3( 0.75, 0.16, 0.9 ), w2 * w2 * 0.55 ) * rows * ( 0.10 + 0.75 * w1 * w1 ) * face;
        }
      }
      gl_FragColor = vec4( air( c, vW ), 1.0 );
    }`,
})

/** The facades of the towers from landmarks.ts, all in one: what was set for each block now comes with its corners. */
const heroSkin = (t: object) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { t } as Record<string, THREE.IUniform>,
  vertexShader: `
    attribute vec3 q, m, tint, wash, how; attribute vec4 cell; attribute vec2 kind;
    varying vec3 p, w, vn; flat varying vec3 vTint, vWash, vHow; flat varying vec4 vCell; flat varying vec2 vKind;
    void main() { p = q; vn = m; vTint = tint; vWash = wash; vHow = how; vCell = cell; vKind = kind; w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`,
  fragmentShader: `
    uniform float t; varying vec3 p, w, vn; flat varying vec3 vTint, vWash, vHow; flat varying vec4 vCell; flat varying vec2 vKind;
    ${HASH}${HAZE}
    void main() {
      vec3 N = normalize( vn ); vec2 e = normalize( N.xz + 1e-5 ); float along = p.x * e.y - p.z * e.x;
      vec2 g = vec2( along, p.y ) / vCell.xy, id = floor( g ), f = fract( g ), px = max( fwidth( g ), 1e-4 );
      vec2 lit = vCell.zw; float top = vKind.y, k = vKind.x;
      float fine = clamp( max( px.x, px.y ) * 1.2 - 0.45, 0.0, 1.0 ), side = 0.55 + 0.45 * abs( e.y ), up = clamp( p.y / top, 0.0, 1.0 );
      vec3 c = vTint * 0.045 * side + vec3( 1.0, 0.55, 0.22 ) * ( 0.20 * exp( -p.y / 9.0 ) + 0.05 * exp( -p.y / 40.0 ) );
      if ( abs( N.y ) > 0.75 && k < 4.5 ) c = vec3( 0.030, 0.030, 0.034 ) + vWash * 0.05 * vHow.y;
      else {
        float r = h( id + vTint.rg * 9.0 ), row = h( vec2( id.y, vTint.b * 37.0 ) ), on = step( 1.0 - lit.x * ( row > 0.85 ? 2.2 : row < 0.18 ? 0.3 : 1.0 ), r );
        vec3 lamp = mix( vec3( 1.0, 0.70, 0.38 ), vec3( 0.86, 0.94, 1.0 ), step( h( id * 1.7 ), lit.y ) );
        float power = vHow.x * exp( -up * 2.6 ) + vHow.y * pow( up, 3.0 ) + vHow.z, some = 0.10 + 0.9 * pow( h( id + 3.7 ), 2.0 );
        vec2 a = smoothstep( vec2( 0.10, 0.22 ) - px, vec2( 0.10, 0.22 ) + px, f ) * smoothstep( vec2( 0.10, 0.22 ) - px, vec2( 0.10, 0.22 ) + px, 1.0 - f );
        if ( k < 0.5 ) { c += lamp * mix( a.x * a.y, 0.5, fine ) * on * some * side; c += vWash * power * ( 0.55 + 0.45 * mix( step( 0.35, f.y ), 0.65, fine ) ) * side; }
        else if ( k < 1.5 ) {
          float rib = mix( smoothstep( 0.30, 0.16, abs( f.x - 0.5 ) ), 0.45, clamp( px.x * 1.2 - 0.3, 0.0, 1.0 ) ), band = mix( step( 0.30, f.y ), 0.7, clamp( px.y * 1.2 - 0.3, 0.0, 1.0 ) );
          c += lamp * on * band * ( 1.0 - 0.6 * rib ) * some * side + vWash * power * ( 0.25 + rib ) * side * ( 0.8 + 0.2 * row );
        } else if ( k < 2.5 ) { float o = smoothstep( 0.36 + px.x, 0.36 - px.x, length( ( f - 0.5 ) * vec2( 1.0, vCell.y / vCell.x ) ) ); c += vWash * power * ( 1.0 - 0.85 * o ) * side + lamp * o * on * some * side; }
        else if ( k < 3.5 ) { float o = smoothstep( 0.20 + px.x, 0.20 - px.x, length( ( f - 0.5 ) * vec2( 1.0, vCell.y / vCell.x ) ) ); c += lamp * on * 0.16 * side + vWash * power * mix( o * 2.4, 0.35, fine ) * side; }
        else if ( k < 4.5 ) {
          float tube = mix( smoothstep( 0.24, 0.10, abs( f.y - 0.5 ) ), 0.36, clamp( px.y * 1.2 - 0.3, 0.0, 1.0 ) );
          c += mix( vec3( 0.04, 0.22, 1.0 ), vec3( 0.10, 0.75, 1.0 ), 0.5 + 0.5 * sin( up * 7.0 - t * 0.5 ) ) * tube * ( 0.35 + 0.9 * up ) * side + lamp * on * 0.22 * side;
        } else c = vWash * vHow.z * side;
      }
      gl_FragColor = vec4( air( c, w ), 1.0 );
    }`,
})

/** The land and the sea in one skin, so that no shore flickers: a drawn map says which is which and where the streets
 * are. The sea mirrors a picture of the city taken once, from as far under the water as the terrace is above it. */
const ground = (t: object, far: THREE.Texture, near: THREE.Texture, mirror: object, matrix: THREE.Matrix4, F: number[], N: number[]) => new THREE.ShaderMaterial({
  uniforms: { t, uFar: { value: far }, uNear: { value: near }, uMirror: mirror, uM: { value: matrix }, uUnder: { value: real?.map.value ?? null }, uReal: { value: real ? 1 : 0 }, uF: { value: new THREE.Vector4(...F) }, uN: { value: new THREE.Vector4(...N) } } as Record<string, THREE.IUniform>,
  vertexShader: 'varying vec3 w; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
  fragmentShader: `
    uniform float t, uReal; uniform sampler2D uFar, uNear, uMirror, uUnder; uniform mat4 uM; ${ON_MAP} uniform vec4 uF, uN; varying vec3 w;
    ${HASH}${HAZE}
    void main() {
      vec2 a = ( w.xz - uF.xy ) / uF.zw, b = ( w.xz - uN.xy ) / uN.zw;
      vec3 m = texture2D( uFar, vec2( a.x, 1.0 - a.y ) ).rgb, k = texture2D( uNear, vec2( b.x, 1.0 - b.y ) ).rgb;
      vec2 e = min( b, 1.0 - b ); m = mix( m, k, smoothstep( 0.0, 0.05, min( e.x, e.y ) ) );
      float alt = w.y + ${SEA.toFixed(1)}, d = length( w - cameraPosition ), land = smoothstep( 0.35, 0.65, m.b ); vec2 om = onMap( w.xz ); vec2 gm = texture2D( uUnder, om ).rg; m.rg *= 1.0 - uReal * step( 0.5, gm.g ); land *= 1.0 - uReal * step( 0.5, gm.g ) * step( gm.r, 0.047 ) * step( abs( om.x - 0.5 ), 0.5 ) * step( abs( om.y - 0.5 ), 0.5 ); vec3 c = vec3( 0.0 );
      if ( land > 0.0 ) {
        float grow = smoothstep( 150.0, 215.0, alt ), leaf = n( w.xz * 0.16 ) * 0.6 + n( w.xz * 0.5 ) * 0.4;
        vec3 wood = vec3( 0.0065, 0.0085, 0.0070 ) * ( 0.35 + 1.4 * leaf * leaf ) + vec3( 0.020, 0.012, 0.006 ) * exp( -max( 0.0, alt - 120.0 ) / 60.0 );
        c = mix( vec3( 0.022, 0.018, 0.015 ) * ( 0.5 + n( w.xz * 0.05 ) ), wood, grow );
        c += vec3( 1.0, 0.47, 0.145 ) * ( 0.10 * m.r + 1.9 * m.r * m.r * ( 0.30 + 1.25 * pow( n( w.xz * 0.075 ), 1.6 ) + 0.25 * step( 0.8, n( w.xz * 0.23 ) ) ) ) + vec3( 0.95, 0.90, 0.82 ) * 1.5 * m.g * m.g;
      }
      if ( land < 1.0 ) {
        vec2 p = w.xz; float fade = 1.0 / ( 1.0 + d * 0.0009 );
        float r1 = n( p * 0.045 + vec2( t * 0.10, t * 0.07 ) ) - 0.5, r2 = n( p * vec2( 0.13, 0.10 ) - vec2( t * 0.2, t * 0.11 ) ) - 0.5, r3 = n( p * 0.31 + t * 0.35 ) - 0.5;
        float patch_ = smoothstep( 0.30, 0.75, n( p * 0.0032 + 3.0 ) * 0.6 + n( p * vec2( 0.012, 0.007 ) + t * 0.01 ) * 0.4 ); // calm lanes and ruffled ones
        vec4 q = uM * vec4( p.x, 0.0, p.y, 1.0 ); vec2 uv = q.xy / q.w * 0.5 + 0.5;
        vec3 s = vec3( 0.0 ); float sum = 0.0; float rough = 0.6 + 0.8 * patch_;
        for ( int i = -4; i <= 5; i ++ ) { // light smears towards you far more than sideways
          float f = float( i ), g = exp( -f * f * 0.075 );
          vec2 o = vec2( ( r1 * 0.0030 + r2 * 0.0035 ) * fade * rough, f * 0.026 * rough + ( r1 * 0.050 + r2 * 0.060 + r3 * 0.030 * fade ) * rough );
          vec2 u = uv + o; s += textureLod( uMirror, vec2( u.x, max( 0.004, u.y ) ), 0.8 ).rgb * g * step( u.x, 1.0 ) * step( 0.0, u.x ); sum += g;
        }
        s /= sum; float top = max( s.r, max( s.g, s.b ) ); s = mix( vec3( dot( s, vec3( 0.3, 0.5, 0.2 ) ) ), s, 0.8 ) * vec3( 0.86, 1.0, 1.14 ) * top * 1.9 / ( 0.10 + top ); // the bright ones win
        float glint = 0.45 + 1.7 * smoothstep( 0.05, 0.40, r2 + r3 * 0.7 * fade + r1 * 0.5 );
        vec3 sea = vec3( 0.0026, 0.0044, 0.0085 ) + vec3( 0.0078, 0.0070, 0.0092 ) * ( 0.4 + patch_ * 0.9 ) + s * 1.15 * glint;
        c = mix( sea, c, land );
      }
      gl_FragColor = vec4( mix( c, air( c, w ), 0.45 + 0.55 * land ), 1.0 );
    }`,
})

/** Lamps, cars, boats' lights, red lights on roofs, aircraft: each a dot that keeps a size on screen however far it is. */
const dots = (t: object, size: object) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { t, uSize: size } as Record<string, THREE.IUniform>,
  vertexShader: `
    attribute vec3 way, hue; attribute vec4 how; uniform float t; uniform vec2 uSize; varying vec3 c;
    ${NEARER}
    void main() {
      vec3 p = position + way * fract( how.x + t * how.y ); vec4 w = modelMatrix * vec4( p, 1.0 ), v = viewMatrix * w;
      float d = length( v.xyz ), px = how.z * projectionMatrix[1][1] * uSize.y * 0.5 / d, least = uSize.y / 440.0;
      gl_PointSize = clamp( px, least, least * 5.0 );
      float blink = how.w < 0.01 ? 1.0 : how.w < 10.0 ? smoothstep( 0.2, 0.75, sin( t * how.w + how.x * 60.0 ) ) : step( 0.93, fract( t * 0.9 + how.x ) );
      c = hue * blink * ( 0.35 + 0.65 * min( 1.0, px / least ) ) * exp( -d / 9000.0 );
      if ( how.y > 0.0 ) { float f = fract( how.x + t * how.y ); c *= smoothstep( 0.0, 0.03, f ) * smoothstep( 1.0, 0.97, f ); }
      gl_Position = nearer( v, 0.018 );
    }`,
  fragmentShader: 'varying vec3 c; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( c * smoothstep( 1.0, 0.25, r ), 1.0 ); }',
})

/** Nothing below the terrace shows in its wet stone, so all of it is left out of the mirror of the floor: the mirror looks
 * only at what is above y = 0, and this ball around the city ends just under that. */
const under = (g: THREE.BufferGeometry) => { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, SEA - 40000, -4000), 39998); return g }

// ---------------------------------------------------------------- the plan of the city

/** lat, lon (of 22 and 114, in ten thousandths), the streets' angle, block length and depth, lowest and highest roof,
 * how rare the high ones are, share of homes, share of windows lit, how full the blocks are */
type District = [number, number, number, number, number, number, number, number, number, number, number]
const DISTRICTS: District[] = [
  // the island, west to east
  [2850, 1290, 30, 80, 46, 40, 130, 1.5, 0.9, 0.36, 0.9], [2862, 1365, 24, 80, 44, 50, 140, 1.4, 0.9, 0.38, 0.95], [2868, 1430, 12, 74, 42, 40, 130, 1.5, 0.85, 0.38, 0.95], [2838, 1430, 20, 80, 46, 70, 140, 1.1, 0.97, 0.36, 0.85],
  [2866, 1495, -8, 78, 44, 40, 150, 1.5, 0.45, 0.36, 0.95], [2843, 1500, 30, 66, 40, 45, 130, 1.4, 0.9, 0.38, 0.95], [2812, 1492, 40, 74, 44, 95, 165, 1.0, 1, 0.38, 0.92], [2800, 1530, 44, 70, 44, 90, 170, 1.0, 1, 0.38, 0.9],
  [2852, 1545, -26, 84, 48, 60, 170, 1.4, 0.1, 0.42, 0.95], [2822, 1552, 48, 62, 40, 50, 130, 1.4, 0.75, 0.40, 0.95], [2818, 1585, -34, 88, 54, 70, 180, 1.1, 0.05, 0.44, 0.9], [2768, 1568, 35, 90, 60, 60, 150, 1.0, 1, 0.34, 0.45],
  [2790, 1640, -20, 104, 66, 80, 200, 1.0, 0.1, 0.42, 0.75], [2790, 1705, 3, 92, 50, 60, 170, 1.3, 0.35, 0.40, 0.95], [2768, 1735, 6, 78, 46, 50, 165, 1.4, 0.8, 0.38, 0.95], [2800, 1770, 4, 92, 50, 60, 170, 1.4, 0.35, 0.40, 0.95],
  [2798, 1845, -20, 86, 48, 60, 180, 1.4, 0.5, 0.42, 0.95], [2760, 1855, 25, 92, 56, 80, 170, 1.0, 1, 0.36, 0.6], [2870, 1940, -38, 88, 48, 60, 150, 1.2, 0.8, 0.38, 0.95], [2905, 2030, -12, 92, 50, 60, 160, 1.2, 0.85, 0.38, 0.95], [2870, 2130, 16, 100, 56, 70, 160, 1.1, 0.8, 0.38, 0.95], [2820, 2230, 28, 100, 60, 70, 140, 1.1, 0.95, 0.38, 0.8],
  // Kowloon, from the point northward
  [2965, 1722, 4, 84, 48, 34, 120, 1.6, 0.3, 0.42, 0.95], [2968, 1768, -24, 104, 62, 45, 100, 1.2, 0.1, 0.40, 0.9], [2972, 1682, 2, 110, 54, 60, 130, 1.2, 0.15, 0.40, 0.95], [3030, 1610, 2, 150, 90, 60, 200, 1.3, 0.8, 0.34, 0.5],
  [3040, 1712, 3, 78, 46, 34, 110, 1.9, 0.8, 0.42, 1], [3070, 1650, 2, 90, 60, 60, 190, 1.0, 0.95, 0.38, 0.8], [3120, 1702, 5, 76, 44, 36, 120, 2.0, 0.85, 0.42, 1], [3190, 1692, 6, 76, 44, 36, 140, 2.0, 0.85, 0.44, 1], [3170, 1620, 4, 110, 70, 80, 180, 1.0, 0.98, 0.36, 0.85],
  [3090, 1790, 30, 96, 58, 50, 140, 1.3, 0.95, 0.36, 0.75], [3050, 1845, -30, 90, 54, 55, 150, 1.2, 0.85, 0.38, 0.95], [3160, 1880, 18, 88, 50, 40, 130, 1.5, 0.85, 0.38, 0.95], [3260, 1650, 40, 84, 48, 36, 150, 1.6, 0.85, 0.40, 1], [3340, 1600, 38, 100, 60, 70, 160, 1.0, 0.95, 0.38, 0.9],
  [3260, 1770, 10, 110, 74, 14, 50, 1.6, 1, 0.34, 0.6], [3290, 1870, 24, 92, 52, 40, 130, 1.4, 0.9, 0.38, 0.95], [3410, 1920, 8, 110, 64, 90, 140, 0.9, 1, 0.40, 0.85], [3370, 2010, -18, 110, 64, 80, 140, 1.0, 1, 0.40, 0.85], [3250, 2030, -34, 120, 74, 70, 140, 1.0, 0.8, 0.38, 0.75],
  [3180, 2230, -40, 110, 62, 60, 150, 1.1, 0.6, 0.38, 0.95], [3090, 2290, -40, 120, 70, 80, 160, 1.0, 0.9, 0.38, 0.85], [3400, 1700, 20, 130, 84, 60, 140, 1.0, 1, 0.36, 0.4], [3440, 1480, 40, 130, 80, 80, 170, 1.0, 0.95, 0.36, 0.7],
]
/** Main roads, which carry cars: lamps, white lights one way and red the other. */
const ROADS: [string, number, number][] = [
  ['2872,1420 2874,1480 2866,1535 2852,1568 2832,1602 2810,1640 2802,1690 2804,1755 2824,1828 2868,1900', 14, 1], ['2858,1430 2850,1500 2828,1562 2800,1605 2783,1645 2772,1690 2774,1760 2796,1830', 9, 0.8],
  ['2836,1440 2822,1490 2808,1528 2792,1556 2782,1580', 8, 0.6], ['2822,1450 2805,1480 2788,1512 2772,1540 2760,1566', 7, 0.5], ['2738,1590 2768,1598 2792,1620 2812,1636', 10, 0.8], ['2738,1590 2748,1640 2752,1690 2738,1740', 7, 0.5],
  ['2940,1716 3000,1719 3060,1716 3130,1706 3200,1692 3290,1640', 13, 1], ['2942,1690 3010,1684 3100,1676 3180,1664', 9, 0.8], ['2940,1692 2950,1760 2990,1808 3036,1850 3080,1900', 13, 1], ['3010,1636 3080,1632 3170,1612 3260,1580 3360,1500', 16, 1.2],
  ['3010,1716 3040,1780 3060,1850 3130,1905 3230,1950 3290,2030 3230,2150 3130,2230', 14, 1], ['3170,1640 3180,1760 3220,1850 3290,1960', 10, 0.8], ['2872,1905 2934,1985 2932,2080 2890,2190 2846,2290', 13, 1], ['3330,1600 3350,1720 3370,1850 3380,2000 3330,2130', 13, 1],
]

interface Tower { x: number; z: number; w: number; d: number; h: number; y: number; look: [number, number, number, number]; tint: Three; turn: number }
/** Towers that people know, besides those in landmarks.ts. */
const KNOWN: [number, number, number, number, number, number, number, string][] = [ // lat, lon, wide, deep, high, turn, kind, colour
  [2866, 1571, 48, 30, 205, -20, 1, '#8fa0b8'], [2863, 1529, 44, 40, 228, 0, 2, '#7d8fa6'], [2850, 1556, 44, 40, 160, -26, 1, '#90a4b4'], [2784, 1612, 44, 40, 206, -20, 1, '#46525e'], [2809, 1617, 44, 34, 185, -28, 1, '#6d8396'], [2773, 1655, 46, 40, 213, 10, 1, '#8c8071'], [2768, 1642, 46, 40, 200, 10, 0, '#8c8071'], [2779, 1668, 46, 40, 213, 10, 2, '#8c8071'],
  [2797, 1656, 32, 32, 121, 10, 2, '#c99a3a'], [2814, 1668, 40, 40, 126, -10, 1, '#7d8a96'], [2803, 1762, 46, 42, 190, 4, 1, '#66727f'], [2806, 1722, 44, 40, 178, 4, 1, '#66727f'], [2782, 1822, 44, 40, 194, 10, 1, '#777'], [2815, 1842, 38, 36, 168, -20, 1, '#667'], [2790, 1800, 40, 40, 200, 10, 0, '#777'],
  [3045, 1597, 52, 34, 270, 12, 0, '#9a8a78'], [3049, 1590, 48, 30, 256, 12, 0, '#9a8a78'], [3041, 1613, 92, 24, 251, 4, 0, '#8a8f98'], [3049, 1627, 76, 30, 231, 4, 0, '#8d8375'], [3062, 1605, 40, 34, 256, 4, 0, '#8a8f98'], [3066, 1610, 40, 34, 240, 4, 0, '#8a8f98'], [3058, 1612, 40, 34, 236, 4, 0, '#8a8f98'],
  [2972, 1737, 34, 34, 261, 8, 2, '#8a8f98'], [2943, 1743, 44, 42, 284, -20, 2, '#b7a27f'], [2954, 1722, 40, 30, 130, 4, 3, '#445'], [3185, 1688, 46, 40, 255, 4, 3, '#7787a0'], [2985, 1667, 60, 30, 138, 4, 2, '#8a8371'], [2976, 1668, 60, 30, 138, 4, 2, '#8a8371'], [2967, 1669, 60, 30, 138, 4, 2, '#8a8371'], [2951, 1684, 50, 40, 100, 4, 3, '#556'],
  [3008, 1594, 116, 14, 88, 10, 3, '#222'], [3000, 1722, 34, 34, 200, 4, 1, '#667'], [3014, 1735, 34, 34, 180, 4, 0, '#776'], [3130, 1690, 40, 34, 220, 4, 0, '#776'], [2952, 1790, 60, 40, 70, -30, 3, '#446'], [2967, 1801, 60, 40, 64, -34, 3, '#446'], [3120, 2236, 50, 44, 200, -40, 1, '#667'], [3112, 2246, 44, 44, 180, -40, 3, '#667'],
]

const LABELS: [string, number, number, number][] = [
  ['International Commerce Centre, 484 m', 3034, 1602, 450], ['Two IFC, 412 m', 2851, 1592, 380], ['The Center, 346 m', 2846, 1547, 300], ['Bank of China Tower, 367 m', 2793, 1614, 330], ['HSBC Building, 179 m', 2801, 1594, 165], ['Cheung Kong Center, 283 m', 2795, 1602, 260], ['Jardine House, 179 m', 2828, 1590, 165],
  ['Central Plaza, 374 m', 2799, 1736, 330], ['Hopewell Centre, 216 m', 2747, 1716, 200], ['Convention and Exhibition Centre', 2849, 1730, 40], ['Star Ferry pier, Tsim Sha Tsui', 2937, 1686, 14], ['Victoria Dockside, 284 m', 2943, 1743, 260], ['Lion Rock, 495 m', 3525, 1870, 470],
]

/** what the two street maps cover: west edge, far edge, wide, deep */
const FAR = [-5200, -8600, 11400, 9400], NEAR = [-1300, -1900, 3200, 2200]
const LAMPS = [{ x: 8.05, z: -2.75 }, { x: -5.2, z: 3.75 }]

export class Peak {
  root = new THREE.Group()
  /** all that lies far below, with the sea at its y = 0 */
  city = new THREE.Group()
  ground: Ground = {
    edges: [-9, 9, -2.8, 3.5], camera: [-9.2, 9.2, -3.12, 6.2], back: 3.2, roof: 4.2, over: 0.62,
    // turned round, with the railing close behind it, it hangs no higher than anywhere else, or it would look down on his head
    lens: (cx, cz, x, z) => {
      const ease = THREE.MathUtils.smoothstep, k = cz < z ? Math.max(ease(z - cz, 0.4, 1.3), ease(3.2 - Math.hypot(cx - x, cz - z), 0.3, 1.5)) : 0
      this.ground.over = 0.62 * (1 - k); return [cx, cz, 4.2]
    },
    blocks: [[-4.0, -3.2, -3.0, -2.35], [4.6, 5.4, -3.0, -2.35], [-2.0, 0.2, 3.1, 4.2], [7.85, 8.25, -3.0, -2.5], [-5.4, -5.0, 3.3, 4.2]],
    height: () => 0,
  }
  start = { x: 0.6, z: 2.5, heading: Math.PI }
  exit = { x: -8.1, z: 3.2 }
  scopes = [{ x: -3.6, z: -2.0 }, { x: 5.0, z: -2.0 }]
  view: { p: Three; t: Three; fov: number } = { p: [1.2, 2.2, 0.1], t: [1.45, 1.55, -4], fov: 50 }
  names = LABELS.map(([name, la, lo, h]) => { const [x, z] = at(22 + la / 10000, 114 + lo / 10000); return { name, at: new THREE.Vector3(x, h - SEA, z) } })
  /** a show over the harbour: soon after he gets there, and again every few minutes */
  shells: Fireworks
  private due = 7
  /** Fireworks, now: asked for, so they go up even for somebody who has asked for less movement. */
  show() { this.due = 0.4; this.asked = true }
  private asked = false
  private seen = 0
  /** the bench he can sit on */
  mine = SEATS.peak
  calm = false
  private e: Engine
  private time = { value: 0 }
  private mirror = { value: null as THREE.Texture | null }
  private boxes: Tower[] = []
  private hot: number[][] = [] // lights: place 3, way 3, colour 3, how 4
  private halos: number[][] = [] // place 3, wide, high, colour 3
  private heroes: { x: number; z: number; r: number }[] = []

  constructor(e: Engine) {
    this.e = e
    this.city.position.y = -SEA
    const ifc = this.names[1].at, pier = this.names[10].at
    this.shells = new Fireworks(() => { const k = 0.3 + Math.random() * 0.45, a = (Math.random() - 0.5) * 1100, dx = pier.x - ifc.x, dz = pier.z - ifc.z, l = Math.hypot(dx, dz); return [ifc.x + dx * k - (dz / l) * a, 210 + Math.random() * 190 - SEA, ifc.z + dz * k + (dx / l) * a] }, 1.7, -SEA)
    this.root.add(this.shells.points, poster('peak'))
    this.root.add(this.city)
  }

  /** Everything is made in pieces, with a breath between them, so that the page goes on moving. */
  async build() {
    real = await Below.open(this.e, SEA).catch((err) => { console.warn('the city below did not load', err); return null })
    if (real) this.city.add(real.root)
    this.famous(); await breath()
    const maps = this.plan(); await breath()
    this.fill(); await breath()
    this.roads(); this.ships(); await breath()
    this.towers(); await breath()
    const near = this.streets(maps, 0); await breath()
    const far = this.streets(maps, 1); await breath()
    await this.land(near, far); await breath()
    this.lights(); this.sky(); await breath()
    this.wood(); await breath()
    await this.terrace(); await breath()
    this.trees(); await breath()
    await this.reflect()
  }

  private lamp(x: number, y: number, z: number, c: THREE.Color | string, k: number, size: number, o: { way?: Three; pace?: number; phase?: number; blink?: number } = {}) {
    const q = typeof c === 'string' ? new THREE.Color(c) : c
    this.hot.push([x, y, z, ...(o.way ?? [0, 0, 0]), q.r * k, q.g * k, q.b * k, o.phase ?? (Math.abs(x * 0.137 + z * 0.0713) % 1), o.pace ?? 0, size, o.blink ?? 0])
  }
  private halo(x: number, y: number, z: number, w: number, h: number, c: string, k: number) { const q = new THREE.Color(c); this.halos.push([x, y, z, w, h, q.r * k, q.g * k, q.b * k]) }
  private box(x: number, z: number, w: number, d: number, h: number, turn: number, o: { kind?: number; lit?: number; cool?: number; seed: number; tint?: string; y?: number }) {
    const c = new THREE.Color(o.tint ?? '#778')
    this.boxes.push({ x, z, w, d, h, y: o.y ?? 3, turn, look: [o.seed, o.kind ?? 0, o.lit ?? 0.35, o.cool ?? 0.5], tint: [c.r, c.g, c.b] })
  }

  /** The towers people know. Those from landmarks.ts come as some seventy pieces and leave as one. */
  private famous() {
    const from = landmarks(at, this.time)
    from.root.updateMatrixWorld(true)
    const parts: THREE.BufferGeometry[] = [], KEEP: THREE.Object3D[] = []
    from.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      if (real) { const c = o instanceof THREE.InstancedMesh ? (o.computeBoundingSphere(), o.boundingSphere!) : (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere!), q = c.center.clone().applyMatrix4(o.matrixWorld); if (real.has(q.x, q.z)) return }
      const m = o.material as THREE.ShaderMaterial
      if (o instanceof THREE.InstancedMesh) {
        // rods of light: never thinner than the screen can show from here
        const a = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color()
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, a); a.decompose(p, q, s); o.getColorAt(i, c)
          const least = p.length() * 0.00105, k = s.x / Math.max(s.x, least)
          s.x = s.y = Math.max(s.x, least); o.setMatrixAt(i, a.compose(p, q, s)); o.setColorAt(i, c.multiplyScalar(0.3 + 0.62 * k))
        }
        o.material = new THREE.ShaderMaterial({
          vertexShader: `varying vec3 c; varying vec3 w; ${NEARER} void main() { c = instanceColor; vec4 q = modelMatrix * instanceMatrix * vec4( position, 1.0 ); w = q.xyz; gl_Position = nearer( viewMatrix * q, 0.007 ); }`,
          fragmentShader: `varying vec3 c; varying vec3 w; ${HAZE} void main() { gl_FragColor = vec4( air( c, w ), 1.0 ); }`,
        })
        under(o.geometry); o.boundingSphere = o.geometry.boundingSphere; o.frustumCulled = true
        KEEP.push(o)
        return
      }
      if (!m.uniforms?.cell) { o.updateMatrixWorld(); o.matrix.copy(o.matrixWorld); o.matrix.decompose(o.position, o.quaternion, o.scale); (o.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide; KEEP.push(o); return }
      const g = o.geometry.clone(), n = g.getAttribute('position').count, u = m.uniforms
      const set = (name: string, v: number[]) => { const a = new Float32Array(n * v.length); for (let i = 0; i < n; i++) a.set(v, i * v.length); g.setAttribute(name, new THREE.BufferAttribute(a, v.length)) }
      g.setAttribute('q', g.getAttribute('position').clone()); g.setAttribute('m', g.getAttribute('normal').clone())
      g.deleteAttribute('uv')
      set('tint', u.tint.value.toArray()); set('wash', u.wash.value.toArray()); set('how', u.how.value.toArray().map((v: number) => v * (m.defines!.KIND === 1 ? 0.62 : 1)))
      set('cell', [...u.cell.value.toArray(), ...u.lit.value.toArray()]); set('kind', [Number(m.defines!.KIND), u.top.value])
      parts.push(g.applyMatrix4(o.matrixWorld))
    })
    if (parts.length) this.city.add(new THREE.Mesh(under(mergeGeometries(parts)!), heroSkin(this.time)))
    if (KEEP.length) this.city.add(...KEEP)
    for (const q of from.heroes) this.heroes.push({ x: q.x, z: q.z, r: q.w * 0.62 + 8 })
    for (const q of from.glow) this.halos.push([q.x, q.y, q.z, q.w * 0.9, q.h * 0.9, q.c.r * 0.5, q.c.g * 0.5, q.c.b * 0.5])
    const r = dice(41)
    for (const [la, lo, w, d, h, turn, kind, tint] of KNOWN) {
      const [x, z] = at(22 + la / 10000, 114 + lo / 10000), a = ((52 + turn) * Math.PI) / 180, s = r()
      this.heroes.push({ x, z, r: Math.min(60, Math.max(w, d) * 0.6 + 8) })
      this.box(x, z, w, d, h, a, { kind, lit: kind === 0 ? 0.42 : 0.5, cool: 0.4 + r() * 0.5, seed: s, tint, y: lift(x, z) })
      this.box(x, z, w * 0.6, d * 0.6, h + 7, a, { kind: 1, lit: 0.2, seed: r(), tint, y: lift(x, z) })
      this.box(x, z, w * 1.35, d * 1.5, 18 + r() * 14, a, { kind: 1, lit: 0.8, cool: 0.25, seed: r() * 0.88 / 53.3, tint, y: lift(x, z) })
      if (h > 170) this.lamp(x, h + 14, z, '#ff2a18', 2.2, 5, { blink: r() < 0.4 ? 1.6 : 0 })
    }
    // the tallest: 484 metres, tapering a little at the foot and at the top, with a crown that plays colours
    {
      const [x, z] = at(22.3034, 114.1602), a = ((52 + 8) * Math.PI) / 180
      this.heroes.push({ x, z, r: 70 })
      this.box(x, z, 170, 120, 34, a, { kind: 1, lit: 0.8, cool: 0.3, seed: 0.01 })
      for (const [w, h, k, l] of [[64, 300, 1, 0.5], [61, 392, 1, 0.5], [57.5, 440, 1, 0.55], [54, 468, 3, 0.2], [50, 484, 3, 0.1]]) this.box(x, z, w, w, h, a, { kind: k, lit: l, cool: 0.85, seed: 0.314, tint: '#8fa3c4' })
      this.box(x, z, 40, 65.3, 482, a, { kind: 3, lit: 0.1, cool: 0.8, seed: 0.314, tint: '#8fa3c4' })
      this.halo(x, 440, z, 420, 330, '#6f9cff', 0.34); this.halo(x, 220, z, 330, 620, '#8fb0ff', 0.10)
      for (const q of [-1, 1]) this.lamp(x + q * 24, 490, z, '#ff2a18', 2.4, 6, { blink: 1.4 })
    }
    // the Convention Centre's roofs over the water, like a bird's wings, seen from above
    {
      const [x, z] = at(22.2849, 114.1730), a = ((52 + 4) * Math.PI) / 180, shells: THREE.BufferGeometry[] = []
      this.heroes.push({ x, z, r: 130 })
      for (const [cx, w, h, dz, k] of [[0, 130, 30, 0, 1], [-72, 92, 18, 8, 0.8], [74, 96, 19, 8, 0.8]]) {
        const g = new THREE.PlaneGeometry(w, 120, 30, 8), p = g.getAttribute('position') as THREE.BufferAttribute, c: number[] = []
        for (let i = 0; i < p.count; i++) {
          const u = (p.getX(i) / w) * 2, v = p.getY(i) / 120
          p.setXYZ(i, cx + (u * w) / 2, 24 + h * (1 - u * u) ** 0.75 * (1 - 0.5 * (v + 0.5) ** 2) - (v + 0.5) * 6, dz - v * 110)
          const l = (0.10 + 0.16 * (1 - u * u) + 0.05 * Math.max(0, Math.sin(v * 60))) * k; c.push(l * 1.0, l * 0.86, l * 0.64)
        }
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); shells.push(g)
      }
      const m = new THREE.Mesh(mergeGeometries(shells)!, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))
      m.position.set(x, 0, z); m.rotation.y = a; if (!real?.has(x, z)) this.city.add(m)
      this.box(x, z, 236, 92, 24, a, { kind: 1, lit: 0.95, cool: 0.1, seed: 0.005 }); this.box(x + 40, z + 90, 200, 90, 40, a, { kind: 1, lit: 0.6, cool: 0.3, seed: 0.006 })
      this.halo(x, 34, z, 420, 170, '#ffc983', 0.4)
    }
  }

  /** Which district every block belongs to: the nearest. */
  private blocks: { x: number; z: number; k: number; a: number; w: number; d: number; y: number }[] = []
  private plan() {
    const seeds = DISTRICTS.map((d) => at(22 + d[0] / 10000, 114 + d[1] / 10000))
    const r = dice(5)
    DISTRICTS.forEach((d, k) => {
      const [sx, sz] = seeds[k], a = ((52 + d[2]) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), W = d[3], D = d[4], R = 1250
      for (let i = -Math.ceil(R / W); i * W < R; i++) for (let j = -Math.ceil(R / D); j * D < R; j++) {
        // every other row is moved along, and the streets do not quite line up, as here
        const u = (i + (j % 2 ? 0.31 : 0)) * W, v = j * D, x = sx + u * ca + v * sa, z = sz + v * ca - u * sa
        const off = Math.atan2(x, -z)
        if (z > 160 || Math.hypot(x, z) < 330 || off > 1.05 || (k > 21 && Math.hypot(x, z) > 8200)) continue // hidden by the hill, or by the haze
        const own = (x - sx) ** 2 + (z - sz) ** 2
        if (own > R * R || seeds.some(([a2, b2], q) => q !== k && (x - a2) ** 2 + (z - b2) ** 2 < own)) continue
        const shore = k < 22 ? ISLAND : KOWLOON
        if (!within(shore, x, z) || gap(shore, x, z) < Math.min(W, D) * 0.62 + 16) continue
        const y = lift(x, z)
        if (y > 185 || (y > 110 && r() < (y - 110) / 105)) continue
        this.blocks.push({ x, z, k, a, w: W, d: D, y })
      }
    })
    return this.blocks
  }

  private fill() {
    const r = dice(17), WALL = ['#8a8076', '#7d7f86', '#94866f', '#6f7780', '#a09488', '#80746c', '#8b9096']
    const tight = this.heroes.map((h) => [h.x, h.z, h.r])
    for (const b of this.blocks) {
      const d = DISTRICTS[b.k], far = Math.hypot(b.x, b.z), ca = Math.cos(b.a), sa = Math.sin(b.a), road = 11
      if (r() > d[10]) { // a playground, a garden, a car park
        for (let i = 0; i < 3; i++) this.lamp(b.x + (r() - 0.5) * 50, b.y + 9, b.z + (r() - 0.5) * 30, r() < 0.4 ? '#e8f2ff' : '#ffb566', 1.0, 2.6)
        continue
      }
      const L = b.w - road, D = b.d - road, big = d[5] > 65
      const cols = Math.max(1, Math.round(L / (big ? 34 : far > 4200 ? 46 : far > 2600 ? 34 : 24))), rows = D > 38 && !big && far < 3400 ? 2 : 1
      if (big && r() < 0.6) this.put(b, 0, 0, L * 0.98, D * 0.98, 9 + r() * 16, r() < 0.6 ? 1 : 0, 0.7, r, WALL, ca, sa, tight)
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const u = ((i + 0.5) / cols - 0.5) * L, v = ((j + 0.5) / rows - 0.5) * D, home = r() < d[8]
        let h = d[5] + (d[6] - d[5]) * r() ** d[7]
        if (big) h = d[5] + (d[6] - d[5]) * (((b.x * 0.013 + b.z * 0.027) % 1 + 1) % 1) ** d[7] * (0.88 + r() * 0.2)
        const w = (L / cols) * (big ? 0.62 + r() * 0.24 : 0.86 + r() * 0.13), dd = (D / rows) * (big ? 0.60 + r() * 0.24 : 0.84 + r() * 0.14)
        this.put(b, u, v, w, dd, h, home ? 0 : r() < 0.16 ? 2 : r() < 0.02 && far > 1700 ? 3 : 1, d[9] * (0.65 + r() * 0.7), r, WALL, ca, sa, tight, far)
      }
    }
  }
  private put(b: { x: number; z: number; y: number; a: number }, u: number, v: number, w: number, d: number, h: number, kind: number, lit: number, r: () => number, wall: string[], ca: number, sa: number, tight: number[][], far = 9999) {
    const x = b.x + u * ca + v * sa, z = b.z + v * ca - u * sa
    if (tight.some(([hx, hz, hr]) => (x - hx) ** 2 + (z - hz) ** 2 < (hr + w * 0.4) ** 2)) return
    const o = { kind, lit, cool: r(), seed: r(), tint: wall[Math.floor(r() * wall.length)], y: b.y - 6 }
    h += 6
    if (far < 1250 && kind === 0 && h > 62) { // homes in tall towers have the plan of a cross, for a window in every room
      this.box(x, z, w, d * 0.46, h, b.a, o); this.box(x, z, w * 0.42, d, h, b.a, { ...o, seed: (o.seed * 1.37) % 1 })
      if (far < 700) this.box(x, z, w * 0.72, d * 0.72, h - 3, b.a, { ...o, seed: (o.seed * 2.71) % 1 })
      this.box(x, z, w * 0.24, d * 0.24, h + 7, b.a, { ...o, lit: 0.04 })
      if (h > 120 && r() < 0.5) this.lamp(x, b.y + h + 3, z, '#ff2a18', 1.6, 3.5, { blink: r() < 0.3 ? 1.5 : 0 })
    } else {
      this.box(x, z, w, d, h, b.a, o)
      if (far < 1500 || (h > 110 && r() < 0.25)) this.box(x + (r() - 0.5) * w * 0.3, z, w * (0.25 + r() * 0.3), d * (0.3 + r() * 0.2), h + 3 + r() * 5, b.a, { ...o, lit: 0.05 })
    }
    if (h > 150 && r() < 0.25) this.lamp(x, b.y + h + 5, z, '#ff2a18', 1.8, 4)
  }

  /** Lamps and cars on the main roads. */
  private ways: { p: P2[]; w: number }[] = []
  private roads() {
    const r = dice(23)
    for (const [s, w, busy] of ROADS) {
      const p = line(s); this.ways.push({ p, w })
      for (let i = 1; i < p.length; i++) {
        const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l
        for (let q = 0; q < l; q += 34) for (const side of [-1, 1]) { const k = q / l, x = ax + (bx - ax) * k + nx * side * w * 0.62, z = az + (bz - az) * k + nz * side * w * 0.62; this.lamp(x, lift(x, z) + 10, z, '#ffab52', 1.25, 2.6) }
        for (let q = 0; q < l; q += 26 / busy) for (const side of [-1, 1]) {
          const o = (0.18 + 0.2 * r()) * w * side, y0 = lift(ax, az) + 3, y1 = lift(bx, bz) + 3, away = side > 0
          const from: Three = away ? [ax + nx * o, y0, az + nz * o] : [bx + nx * o, y1, bz + nz * o], to: Three = away ? [bx + nx * o, y1, bz + nz * o] : [ax + nx * o, y0, az + nz * o]
          // driving away from the terrace they show red, towards it white
          const red = to[2] < from[2]
          this.lamp(...from, red ? '#ff2b14' : '#fff0d4', red ? 0.9 : 1.15, 2.0, { way: [to[0] - from[0], to[1] - from[1], to[2] - from[2]], pace: (10 + r() * 6) / l, phase: r() })
        }
      }
    }
    // street corners
    for (const b of this.blocks) {
      const ca = Math.cos(b.a), sa = Math.sin(b.a), d = Math.hypot(b.x, b.z), n = d < 2200 ? 4 : d < 5200 ? 2 : 1
      for (let i = 0; i < n; i++) { const u = (r() - 0.5) * b.w, v = b.d * 0.5 * (r() < 0.5 ? 1 : -1), x = b.x + u * ca + v * sa, z = b.z + v * ca - u * sa; this.lamp(x, b.y + 8, z, r() < 0.72 ? '#ffa64d' : r() < 0.6 ? '#eaf4ff' : ['#ff4a6a', '#5affc0', '#6aa0ff'][Math.floor(r() * 3)], 0.7 + r() * 0.8, 2.4) }
    }
    // along both shores
    for (const [shore, a, b] of [[ISLAND, 0, 24], [KOWLOON, 4, 28]] as [P2[], number, number][]) for (let i = a + 1; i <= b; i++) {
      const [ax, az] = shore[i - 1], [bx, bz] = shore[i], l = Math.hypot(bx - ax, bz - az)
      for (let q = 0; q < l; q += 27) this.lamp(ax + ((bx - ax) * q) / l, 7, az + ((bz - az) * q) / l, r() < 0.75 ? '#ffb766' : '#e8f0ff', 1.5, 3)
    }
    // houses and the road on the slopes above the towers
    for (let i = 0; i < 900; i++) { const x = -1500 + r() * 6500, z = 200 - r() * 3000, y = lift(x, z); if (y > 180 && y < 430 && Math.hypot(x, z) > 260 && Math.sin(y * 0.09 + x * 0.003) > 0.55) this.lamp(x, y + 7, z, r() < 0.8 ? '#ffb060' : '#fff', 0.9, 2.4) }
  }

  private fleet: number[][] = [] // from 3, way 3, phase, pace, size, colour 3
  private ships() {
    const r = dice(31)
    const go = (a: [number, number], b: [number, number], n: number, secs: number, size: number, c: Three) => {
      const [ax, az] = at(22 + a[0] / 10000, 114 + a[1] / 10000), [bx, bz] = at(22 + b[0] / 10000, 114 + b[1] / 10000)
      for (let i = 0; i < n; i++) { const flip = i % 2, o = (i % 2 ? 1 : -1) * 40, from = flip ? [bx, bz] : [ax, az], to = flip ? [ax, az] : [bx, bz]; this.fleet.push([from[0] + o, 0, from[1] + o * 0.4, to[0] - from[0], 0, to[1] - from[1], (i + r() * 0.5) / n, 1 / secs, size, ...c]) }
    }
    const cream: Three = [1.0, 0.82, 0.52], white: Three = [0.85, 0.94, 1.0], amber: Three = [1.0, 0.62, 0.30]
    go([2878, 1612], [2932, 1684], 3, 330, 1, cream); go([2858, 1748], [2928, 1698], 2, 300, 1, cream) // the Star Ferry's two lines
    go([2925, 1480], [2905, 1700], 4, 620, 0.9, white); go([2960, 1450], [2893, 1850], 5, 900, 1.3, amber); go([2900, 1660], [2880, 1880], 3, 700, 0.8, white); go([2920, 1700], [2960, 2100], 4, 1100, 1.2, amber)
    go([3050, 1440], [2930, 1560], 4, 900, 1.6, amber); go([3130, 1450], [2960, 1380], 4, 1000, 1.8, white); go([2950, 1880], [2905, 2250], 3, 900, 1.0, white)
    for (let i = 0; i < 26; i++) { const [x, z] = at(22.292 + r() * 0.03, 114.128 + r() * 0.024); this.lamp(x, 12, z, r() < 0.6 ? '#ffd9a0' : '#e6f2ff', 1.3, 3.4); this.fleet.push([x, 0, z, 0.01, 0, 0.004, r(), 0, 1.1 + r(), ...(r() < 0.5 ? amber : white)]) } // at anchor
    // a liner at the pier in Tsim Sha Tsui, and one at Kai Tak
    for (const [la, lo, a] of [[2962, 1652, 78], [3070, 2120, -42]]) {
      const [x, z] = at(22 + la / 10000, 114 + lo / 10000), t = ((52 + a) * Math.PI) / 180
      for (const [w, d, h] of [[290, 34, 20], [262, 32, 38], [200, 28, 50], [60, 22, 60]]) this.box(x, z, w, d, h, t, { kind: 4, lit: 0.9, cool: 0.35, seed: 0.0123, tint: '#d8dce4', y: 0 })
      this.halo(x, 30, z, 460, 150, '#dfeaff', 0.28)
    }
    // the Star Ferry piers and Ocean Terminal
    for (const [la, lo, w, d, h, a] of [[2872, 1607, 90, 26, 12, 40], [2880, 1590, 80, 24, 12, 40], [2888, 1572, 80, 24, 12, 40], [2937, 1682, 70, 24, 12, 10], [2956, 1662, 380, 60, 26, 88]]) { const [x, z] = at(22 + la / 10000, 114 + lo / 10000); this.box(x, z, w, d, h, ((52 + a) * Math.PI) / 180, { kind: 4, lit: 0.8, cool: 0.2, seed: 0.0101, y: 1 }) }
    // aircraft going down to the airport in the west, one behind the other, and one climbing out over the ridge
    for (const [a, b, secs, n] of [[[7000, 900, -9500], [-9000, 520, -7600], 150, 3], [[-6000, 700, -9000], [3000, 2600, -10500], 120, 1]] as [Three, Three, number, number][]) for (let i = 0; i < n; i++) {
      const way: Three = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], o = { way, pace: 1 / secs, phase: i / n }
      this.lamp(...a, '#fff4dc', 2.6, 16, o); this.lamp(a[0] + 26, a[1] + 4, a[2], '#ff3020', 3, 10, { ...o, blink: 20 }); this.lamp(a[0] - 26, a[1] + 4, a[2], '#ffffff', 4, 14, { ...o, phase: i / n + 1e-7, blink: 20 })
    }
  }

  private towers() {
    // nearest first: what stands behind is then never painted at all
    if (real) this.boxes = this.boxes.filter((b) => b.look[1] === 4 || !real!.has(b.x, b.z))
    const all = this.boxes.sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z), n = all.length
    const spot = new Float32Array(n * 3), size = new Float32Array(n * 3), look = new Float32Array(n * 4), tint = new Float32Array(n * 4)
    all.forEach((b, i) => { spot.set([b.x, b.y, b.z], i * 3); size.set([b.w, b.h, b.d], i * 3); look.set(b.look, i * 4); tint.set([...b.tint, b.turn], i * 4) })
    const one = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), g = new THREE.InstancedBufferGeometry(), index = [...one.index!.array]
    index.splice(18, 6) // nobody sees them from below
    g.setIndex(index); g.setAttribute('position', one.getAttribute('position')); g.setAttribute('normal', one.getAttribute('normal'))
    for (const [k, v, m] of [['spot', spot, 3], ['size', size, 3], ['look', look, 4], ['tint', tint, 4]] as [string, Float32Array, number][]) g.setAttribute(k, new THREE.InstancedBufferAttribute(v, m))
    g.instanceCount = n
    const mesh = new THREE.Mesh(under(g), towers(this.time, this.e.mirrorSize))
    mesh.name = 'towers'
    this.city.add(mesh)
  }

  /** The map the ground is painted from: blue is land, red the lamps' amber, green white light. */
  private streets(blocks: { x: number; z: number; k: number; a: number; w: number; d: number }[], wide: number) {
    const [x0, z0, w, h] = wide ? FAR : NEAR, N = 2048
    const el = document.createElement('canvas'); el.width = el.height = N
    const c = el.getContext('2d', { willReadFrequently: false })!, r = dice(3)
    c.fillStyle = '#000'; c.fillRect(0, 0, N, N)
    c.setTransform(N / w, 0, 0, N / h, (-x0 * N) / w, (-z0 * N) / h)
    c.fillStyle = '#0000ff'
    for (const p of [ISLAND, KOWLOON]) { c.beginPath(); p.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.fill() }
    c.globalCompositeOperation = 'lighter'
    c.lineJoin = 'round'
    const of = new Map<number, typeof blocks>()
    for (const b of blocks) if (b.x > x0 - 90 && b.x < x0 + w + 90 && b.z > z0 - 90 && b.z < z0 + h + 90) { const l = of.get(b.k); if (l) l.push(b); else of.set(b.k, [b]) }
    for (const l of of.values()) {
      c.beginPath()
      for (const b of l) {
        const ca = Math.cos(b.a), sa = Math.sin(b.a), q = (u: number, v: number): P2 => [b.x + u * b.w * 0.5 * ca + v * b.d * 0.5 * sa, b.z + v * b.d * 0.5 * ca - u * b.w * 0.5 * sa]
        c.moveTo(...q(-1, -1)); c.lineTo(...q(1, -1)); c.lineTo(...q(1, 1)); c.lineTo(...q(-1, 1)); c.closePath()
      }
      c.strokeStyle = 'rgb(52,0,0)'; c.lineWidth = 17; c.stroke()
      c.strokeStyle = 'rgb(118,18,0)'; c.lineWidth = wide ? 8 : 6; c.stroke()
    }
    // streets of shops are whiter
    for (const l of of.values()) for (const b of l) if (r() < 0.34) {
      const ca = Math.cos(b.a), sa = Math.sin(b.a), v = b.d * 0.5
      c.beginPath(); c.moveTo(b.x - b.w * 0.5 * ca + v * sa, b.z + v * ca + b.w * 0.5 * sa); c.lineTo(b.x + b.w * 0.5 * ca + v * sa, b.z + v * ca - b.w * 0.5 * sa)
      c.strokeStyle = `rgb(30,${60 + Math.floor(r() * 110)},0)`; c.lineWidth = 9; c.stroke()
    }
    for (const { p, w: lane } of this.ways) {
      c.beginPath(); p.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)))
      c.strokeStyle = 'rgb(70,0,0)'; c.lineWidth = lane * 2.8; c.stroke()
      c.strokeStyle = 'rgb(110,46,0)'; c.lineWidth = lane * 1.3; c.stroke()
    }
    // the promenades
    c.strokeStyle = 'rgb(120,40,0)'; c.lineWidth = 12
    for (const p of [NORTH, KOWLOON.slice(3)]) { c.beginPath(); p.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.stroke() }
    const t = new THREE.CanvasTexture(el)
    t.anisotropy = 8
    return t
  }

  private under = new THREE.PerspectiveCamera()
  private async land(near: THREE.Texture, far: THREE.Texture) {
    // rings that widen with distance: every triangle looks about the same size from the terrace
    const A = 192, R = 92, pos = new Float32Array((A + 1) * R * 3), idx: number[] = []
    for (let j = 0; j < R; j++) {
      if (j % 24 === 23) await breath()
      const d = 2.2 * Math.pow(11600 / 2.2, j / (R - 1))
      for (let i = 0; i <= A; i++) { const a = (i / A) * Math.PI * 2, x = Math.sin(a) * d, z = -Math.cos(a) * d; pos.set([x, real?.has(x, z) ? (real.height(x, z) > 12 ? real.height(x, z) - 9 : 0) : lift(x, z), z], (j * (A + 1) + i) * 3) }
    }
    for (let j = 0; j < R - 1; j++) for (let i = 0; i < A; i++) { const o = j * (A + 1) + i; idx.push(o, o + A + 1, o + 1, o + 1, o + A + 1, o + A + 2) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx)
    const c = this.under // as far under the sea as the terrace is over it, looking level
    c.position.set(0, -SEA * 2 - 1.7, 0); c.updateMatrixWorld()
    c.near = 40; c.far = 9000
    c.projectionMatrix.makePerspective(-1.7 * 40, 1.7 * 40, 0.62 * 40, 0, 40, 9000)
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    const m = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, new THREE.Matrix4().copy(c.matrixWorld).invert()).multiply(new THREE.Matrix4().makeTranslation(0, -SEA, 0))
    const mesh = new THREE.Mesh(under(g), ground(this.time, far, near, this.mirror, m, FAR, NEAR))
    mesh.material.side = THREE.DoubleSide
    mesh.name = 'ground'
    this.city.add(mesh)
  }

  /** The city as the harbour sees it, taken once: it stands still, and the terrace is far too small to change the angle. */
  private async reflect() {
    const { renderer } = this.e, rt = new THREE.WebGLRenderTarget(2048, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    const hide = this.city.children.filter((o) => ['ground', 'wood', 'fleet', 'ridge'].includes(o.name)), home = this.city.parent!
    const alone = new THREE.Scene()
    this.root.updateMatrixWorld(true)
    for (const o of hide) o.visible = false
    const culled = this.city.children.map((o) => o.frustumCulled)
    for (const o of this.city.children) o.frustumCulled = false
    alone.add(this.city)
    real?.look(this.under)
    renderer.setRenderTarget(rt)
    const ready = compiled(renderer, alone, this.under)
    renderer.setRenderTarget(null)
    home.add(this.city)
    await ready
    alone.add(this.city)
    const tm = renderer.toneMapping
    renderer.toneMapping = THREE.NoToneMapping
    renderer.setRenderTarget(rt)
    renderer.clear()
    renderer.render(alone, this.under)
    renderer.setRenderTarget(null)
    renderer.toneMapping = tm
    home.add(this.city)
    for (const o of hide) o.visible = true
    this.city.children.forEach((o, i) => { o.frustumCulled = culled[i] })
    this.mirror.value = rt.texture
  }

  private lights() {
    const n = this.hot.length, a = [3, 3, 3, 4].map((k) => new Float32Array(n * k))
    this.hot.forEach((q, i) => { a[0].set(q.slice(0, 3), i * 3); a[1].set(q.slice(3, 6), i * 3); a[2].set(q.slice(6, 9), i * 3); a[3].set(q.slice(9, 13), i * 4) })
    const g = new THREE.BufferGeometry()
    ;['position', 'way', 'hue', 'how'].forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(a[i], i === 3 ? 4 : 3)))
    const p = new THREE.Points(under(g), dots(this.time, this.e.mirrorSize))
    p.renderOrder = 3
    this.city.add(p)

    // light hanging in the air: over streets, round the famous towers, above whole districts
    for (const [la, lo, w, h, c, k] of [[3050, 1715, 1500, 420, '#ffab5e', 0.16], [3190, 1690, 1900, 480, '#ffb068', 0.17], [3320, 1700, 2600, 480, '#ff9f5a', 0.13], [3180, 2200, 2400, 420, '#ffae6a', 0.12], [3390, 1950, 2600, 420, '#ffb274', 0.11], [2850, 1560, 900, 300, '#ffb775', 0.13], [2795, 1625, 800, 300, '#ffc58c', 0.12], [2788, 1740, 1300, 320, '#ffb06a', 0.13], [2890, 2020, 1900, 360, '#ffb06a', 0.12], [2850, 1440, 1000, 280, '#ffa55c', 0.10], [2812, 1520, 700, 240, '#ffa55c', 0.08], [3400, 1500, 2400, 400, '#ffb880', 0.10], [2945, 1700, 900, 220, '#e8c8a0', 0.12]] as [number, number, number, number, string, number][]) { const [x, z] = at(22 + la / 10000, 114 + lo / 10000); this.halo(x, h * 0.18, z, w, h, c, k) }
    const m = this.halos.length, spot = new Float32Array(m * 3), wh = new Float32Array(m * 2), hue = new Float32Array(m * 3)
    this.halos.forEach((q, i) => { spot.set(q.slice(0, 3), i * 3); wh.set(q.slice(3, 5), i * 2); hue.set(q.slice(5, 8), i * 3) })
    const card = (attrs: [string, Float32Array, number][], count: number, base: THREE.BufferGeometry) => {
      const q = new THREE.InstancedBufferGeometry(); q.setIndex(base.index); for (const k of ['position', 'uv', 'color']) if (base.getAttribute(k)) q.setAttribute(k, base.getAttribute(k))
      for (const [k, v, s] of attrs) q.setAttribute(k, new THREE.InstancedBufferAttribute(v, s))
      q.instanceCount = count; return under(q)
    }
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
    const halo = new THREE.Mesh(card([['spot', spot, 3], ['wh', wh, 2], ['hue', hue, 3]], m, new THREE.PlaneGeometry(1, 1)), new THREE.ShaderMaterial({ ...add,
      vertexShader: `attribute vec3 spot, hue; attribute vec2 wh; varying vec2 u; varying vec3 c; ${NEARER} void main() { u = uv * 2.0 - 1.0; vec4 v = viewMatrix * modelMatrix * vec4( spot, 1.0 ); c = hue * exp( -length( v.xyz ) / 8000.0 ); v.xy += position.xy * wh; gl_Position = nearer( v, 0.05 ); }`,
      fragmentShader: 'varying vec2 u; varying vec3 c; void main() { float r = min( 1.0, length( u ) ); gl_FragColor = vec4( c * ( 0.34 * pow( 1.0 - r, 2.4 ) + 0.22 * exp( -r * r * 26.0 ) * ( 1.0 - r ) ), 1.0 ); }',
    }))
    halo.renderOrder = 4
    this.city.add(halo)

    // thin searchlights from roofs on both shores
    const beams: number[][] = [[2851, 1592, 415, 0.30, 0.45, 0.62, 1.0], [2793, 1614, 330, -0.25, 0.45, 1.0, 0.8], [2799, 1736, 320, 0.2, 1.0, 0.8, 0.5], [3034, 1602, 480, -0.3, 0.5, 0.7, 1.0], [2943, 1743, 284, 0.25, 0.75, 0.6, 1.0], [2972, 1737, 260, -0.15, 0.5, 0.9, 1.0], [2828, 1590, 180, -0.4, 0.8, 0.9, 1.0]]
    const bs = new Float32Array(beams.length * 3), bh = new Float32Array(beams.length * 3), bt = new Float32Array(beams.length * 2)
    beams.forEach(([la, lo, y, tilt, r, gg, b], i) => { const [x, z] = at(22 + la / 10000, 114 + lo / 10000); bs.set([x, y, z], i * 3); bh.set([r, gg, b], i * 3); bt.set([tilt, i * 1.7], i * 2) })
    const beam = new THREE.Mesh(card([['spot', bs, 3], ['hue', bh, 3], ['tilt', bt, 2]], beams.length, new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)), new THREE.ShaderMaterial({ ...add, uniforms: { t: this.time },
      vertexShader: 'attribute vec3 spot, hue; attribute vec2 tilt; uniform float t; varying vec2 u; varying vec3 c; void main() { u = uv; c = hue; vec4 v = viewMatrix * modelMatrix * vec4( spot, 1.0 ); float a = tilt.x + 0.22 * sin( t * 0.13 + tilt.y ), k = -v.z / 1500.0; vec2 d = vec2( sin( a ), cos( a ) ); v.xy += d * position.y * 620.0 * k + vec2( d.y, -d.x ) * position.x * mix( 3.0, 26.0, position.y ) * k; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec2 u; varying vec3 c; void main() { float a = pow( max( 0.0, 1.0 - abs( u.x * 2.0 - 1.0 ) ), 1.5 ) * pow( max( 0.0, 1.0 - u.y ), 2.0 ); gl_FragColor = vec4( c * a * 0.075, 1.0 ); }',
    }))
    beam.renderOrder = 4
    this.city.add(beam)

    // boats: a dark hull, two lit decks, a roof, and the light each lays on the water
    const f = this.fleet, F = f.length, A = [3, 3, 3, 3].map((k) => new Float32Array(F * k))
    f.forEach((q, i) => { A[0].set(q.slice(0, 3), i * 3); A[1].set(q.slice(3, 6), i * 3); A[2].set(q.slice(6, 9), i * 3); A[3].set(q.slice(9, 12), i * 3) })
    const boat = mergeGeometries(([[36, 3, 9, 1.5, 0.03], [33, 2.2, 8.6, 4.2, 1.5], [33, 0.7, 9.4, 5.6, 0.06], [30, 2.0, 8, 7.0, 1.2], [31, 0.6, 9, 8.3, 0.12], [4, 2.4, 5, 9.8, 0.5]] as number[][]).map(([l, h, w, y, k]) => { const q = new THREE.BoxGeometry(l, h, w).translate(0, y, 0); q.setAttribute('color', new THREE.Float32BufferAttribute(new Array(72).fill(k), 3)); return q }))!
    const at4: [string, Float32Array, number][] = [['spot', A[0], 3], ['way', A[1], 3], ['how', A[2], 3], ['hue', A[3], 3]]
    const move = 'attribute vec3 spot, way, how, hue; uniform float t; varying vec3 c; vec3 here() { return ( modelMatrix * vec4( spot + way * fract( how.x + t * how.y ), 1.0 ) ).xyz; }'
    const hulls = new THREE.Mesh(card(at4, F, boat), new THREE.ShaderMaterial({ uniforms: { t: this.time },
      vertexShader: `${move} attribute vec3 color; varying vec3 w; varying float a; ${NEARER} void main() { c = mix( vec3( 1.0 ), hue, 0.9 ) * color.r; vec2 d = normalize( way.xz ); vec3 p = position * how.z; a = position.x; w = here() + vec3( p.x * d.x - p.z * d.y, p.y, p.x * d.y + p.z * d.x ); gl_Position = nearer( viewMatrix * vec4( w, 1.0 ), 0.012 ); }`,
      fragmentShader: `varying vec3 c, w; varying float a; ${HAZE} void main() { gl_FragColor = vec4( air( c * ( c.r > 0.3 ? 0.6 + 0.4 * step( 0.3, fract( a / 3.0 ) ) : 1.0 ), w ), 1.0 ); }`,
    }))
    const trail = new THREE.Mesh(card(at4, F, new THREE.PlaneGeometry(1, 1)), new THREE.ShaderMaterial({ ...add, uniforms: { t: this.time },
      vertexShader: `${move} varying vec2 u; ${NEARER} void main() { u = uv; vec3 o = here(); vec2 d = normalize( cameraPosition.xz - o.xz ); float s = how.z; c = hue * exp( -length( o - cameraPosition ) / 6000.0 ); vec3 w = o + vec3( d.x * ( 0.5 + position.y ) * 210.0 * s + d.y * position.x * 30.0 * s, 0.4, d.y * ( 0.5 + position.y ) * 210.0 * s - d.x * position.x * 30.0 * s ); gl_Position = nearer( viewMatrix * vec4( w, 1.0 ), 0.02 ); }`,
      fragmentShader: `uniform float t; varying vec2 u; varying vec3 c; ${HASH} void main() { float r = n( vec2( u.x * 5.0, u.y * 34.0 + t * 0.8 ) ); gl_FragColor = vec4( c * pow( max( 0.0, 1.0 - abs( u.x * 2.0 - 1.0 ) ), 1.6 ) * pow( 1.0 - u.y, 1.7 ) * ( 0.15 + 1.1 * r * r ) * 0.75, 1.0 ); }`,
    }))
    hulls.name = trail.name = 'fleet'; trail.renderOrder = 2
    this.city.add(hulls, trail)
  }

  private sky() {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 40, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { t: this.time },
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform float t; varying vec3 d; ${HASH}
        float fbm( vec2 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 5; i ++ ) { s += a * n( p ); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
        void main() {
          vec3 q = normalize( d ); float up = max( q.y, 0.0 ), over = 0.42 + 0.58 * exp( -1.3 * pow( q.x / max( 0.25, -q.z ) - 0.10, 2.0 ) );
          vec3 c = mix( vec3( 0.088, 0.069, 0.064 ) * over, vec3( 0.026, 0.026, 0.037 ) * ( 0.6 + 0.4 * over ), smoothstep( 0.0, 0.16, up ) );
          c = mix( c, vec3( 0.0060, 0.0080, 0.0150 ), smoothstep( 0.10, 0.62, up ) );
          vec2 p = q.xz / ( up + 0.13 ) * 1.2 + vec2( t * 0.005, 0.0 );
          float cl = smoothstep( 0.40, 0.86, fbm( p + fbm( p * 1.6 ) * 0.8 ) ) * smoothstep( 0.015, 0.14, up );
          c += vec3( 0.100, 0.076, 0.070 ) * cl * exp( -up * 3.0 ) * over * 1.1;
          vec2 s = q.xz / ( q.y + 0.4 ) * 160.0; float st = step( 0.9965, h( floor( s ) ) ) * smoothstep( 0.5, 0.1, length( fract( s ) - 0.5 ) );
          c += vec3( 0.7, 0.8, 1.0 ) * st * 0.35 * smoothstep( 0.30, 0.7, up ) * ( 1.0 - cl );
          gl_FragColor = vec4( c, 1.0 );
        }`,
    }))
    dome.renderOrder = -10; dome.name = 'sky'
    this.root.add(dome)
    // the hills behind Kowloon, one range behind the other
    const PEAKS: [number, number, number, number, number][] = [ // lat, lon, high, half width in radians, range
      [3525, 1870, 495, 0.05, 0], [3500, 1690, 457, 0.09, 0], [3550, 1560, 369, 0.1, 0], [3560, 2010, 460, 0.06, 0], [3575, 2175, 577, 0.09, 0], [3405, 2235, 602, 0.08, 0], [3300, 2390, 420, 0.09, 0], [3180, 2480, 330, 0.09, 0], [2970, 2420, 260, 0.08, 0], [3450, 1030, 334, 0.12, 0],
      [4106, 1243, 957, 0.16, 1], [3900, 1600, 532, 0.10, 1], [4060, 1650, 647, 0.10, 1], [4080, 2460, 702, 0.12, 1], [3900, 2100, 480, 0.1, 1], [3500, 2700, 500, 0.12, 1], [3000, 700, 460, 0.2, 1],
    ]
    const pos: number[] = [], idx: number[] = [], deep: number[] = []
    for (const [range, R] of [[1, 10700], [0, 8300]]) {
      const M = 560, o = pos.length / 3
      const tops = PEAKS.filter((q) => q[4] === range).map(([la, lo, H, w]) => { const [x, z] = at(22 + la / 10000, 114 + lo / 10000); return [Math.atan2(x, -z), SEA + ((H - SEA) * R) / Math.hypot(x, z), w] })
      for (let i = 0; i <= M; i++) {
        const a = -1.75 + (i / M) * 3.3
        let y = tops.reduce((m, [b, H, w]) => Math.max(m, H * Math.exp(-(((a - b) / w) ** 2) * 0.5)), range ? 300 : 215)
        y += 30 * (1 - 2 * Math.abs(Math.sin(a * 17 + range * 2))) * Math.abs(Math.sin(a * 5.3 + 1)) + 16 * (1 - 2 * Math.abs(Math.sin(a * 41 + 1))) + 9 * Math.sin(a * 97 + 2 * Math.sin(a * 23)) + 6 * Math.sin(a * 211 + 3 * Math.sin(a * 51)) + 4 * Math.sin(a * 463)
        // the lion lying on its ridge: a head with a steep face to the west, a long back to the east
        if (!range) { const u = (a - tops[0][0]) * 1000; y += u > -9 && u < 7 ? 34 * Math.min(1, (u + 9) / 2) * (u > 2 ? 1 - (u - 2) / 9 : 1) : u >= 7 && u < 40 ? 15 * (1 - (u - 7) / 33) : 0 }
        pos.push(Math.sin(a) * R, 0, -Math.cos(a) * R, Math.sin(a) * R, y, -Math.cos(a) * R); deep.push(range, range)
        if (i < M) idx.push(o + i * 2, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 3)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('deep', new THREE.Float32BufferAttribute(deep, 1)); g.setIndex(idx)
    const ridge = new THREE.Mesh(under(g), new THREE.ShaderMaterial({ side: THREE.DoubleSide,
      vertexShader: 'attribute float deep; varying vec3 w; varying float k; void main() { k = deep; w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
      fragmentShader: `varying vec3 w; varying float k; ${HAZE} void main() { vec3 c = air( vec3( 0.004, 0.005, 0.006 ), w ); gl_FragColor = vec4( c * mix( 0.62, 0.86, k ), 1.0 ); }`,
    }))
    ridge.name = 'ridge'
    this.city.add(ridge)
  }

  /** The hillside falling away under the terrace: the crowns of trees, edged by the light of the city beyond them. */
  private wood() {
    const r = dice(11), spot: number[] = [], size: number[] = []
    for (let i = 0; i < 9000 && spot.length < 1650 * 3; i++) {
      const back = i % 4 === 0, a = back ? Math.PI + (r() - 0.5) * 2.7 : (r() - 0.5) * 3.8, d = back ? 12 + 110 * r() ** 1.3 : 9 + 330 * r() ** 1.7, x = Math.sin(a) * d, z = -Math.cos(a) * d, s = (2.7 + r() * 2.9) * (0.75 + d / 160)
      if ((Math.abs(x) < 10.6 + s && z > -4.6 - s * 0.6 && z < 13 + s)) continue
      const y = lift(x, z); if (y > SEA + 60) continue
      spot.push(x, y + s * 0.15, z); size.push(s * (0.8 + r() * 0.5), s * (0.75 + r() * 0.5), r() * 6.28)
    }
    const ico = new THREE.IcosahedronGeometry(1, 1), p = ico.getAttribute('position'), keep: number[] = []
    for (let i = 0; i < p.count; i += 3) if (p.getY(i) + p.getY(i + 1) + p.getY(i + 2) > -0.4) for (let k = 0; k < 3; k++) { const v = new THREE.Vector3().fromBufferAttribute(p, i + k), l = 1 + 0.16 * Math.sin(v.x * 7 + v.z * 5) * Math.sin(v.y * 8 + v.z * 6); keep.push(v.x * l, v.y * l, v.z * l) }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3))
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spot), 3)); g.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(size), 3))
    g.instanceCount = spot.length / 3
    const m = new THREE.Mesh(under(g), new THREE.ShaderMaterial({ uniforms: { t: this.time },
      vertexShader: 'attribute vec3 spot, size; varying vec3 w, q, k; void main() { float a = cos( size.z ), b = sin( size.z ); vec3 p = vec3( position.x * a + position.z * b, position.y, position.z * a - position.x * b ); k = p; q = p * size.xyx + spot; w = ( modelMatrix * vec4( q, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
      fragmentShader: `varying vec3 w, q, k; ${HASH}
        void main() {
          vec3 N = normalize( normalize( k ) + 0.9 * vec3( n( q.xz * 0.9 ) - 0.5, 0.0, n( q.zx * 0.9 + 7.0 ) - 0.5 ) ), V = normalize( cameraPosition - w ); float d = length( cameraPosition - w );
          vec3 f = abs( normalize( k ) ); vec2 p = ( f.y > f.x && f.y > f.z ? q.xz : f.x > f.z ? q.zy : q.xy ) * 2.3 + 0.7 * n( q.xz * 1.7 + q.y ); float a = n( p ), b = n( p * 2.7 + 5.0 ), leaf = a * 0.6 + b * 0.4;
          float close = smoothstep( 60.0, 12.0, d ); leaf = mix( leaf, a * 0.25 + n( p * 5.3 ) * 0.4 + n( p * 11.0 + 3.0 ) * 0.35, close );
          if ( dot( N, V ) < 0.55 * leaf - 0.02 ) discard; // a ragged edge
          float edge = pow( 1.0 - max( 0.0, dot( N, V ) ), 2.0 );
          vec3 c = vec3( 0.0085, 0.0130, 0.0095 ) * ( 0.25 + 1.9 * leaf * leaf ) * ( 0.45 + 0.75 * max( 0.0, N.y ) );
          c += vec3( 0.042, 0.028, 0.019 ) * leaf * leaf * ( edge * 0.8 + 0.25 * max( 0.0, -N.z ) ) * smoothstep( 5.0, 90.0, d );
          c += vec3( 0.050, 0.036, 0.018 ) * leaf * max( 0.0, N.z * 0.5 + N.y * 0.5 ) * exp( -max( 0.0, d - 8.0 ) / 9.0 );
          gl_FragColor = vec4( c, 1.0 );
        }`,
    }))
    m.name = 'wood'
    this.city.add(m)
  }

  // ---------------------------------------------------------------- the terrace

  private async terrace() {
    const r = dice(9)
    // granite flags, laid in courses, worn and a little damp
    const cut: [number, number, number, number, number][] = []
    for (let y = 0, j = 0; y < 1024; j++) { const h = [128, 96, 160, 128, 128, 160, 96, 128][j % 8]; for (let x = j % 2 ? -70 : 0; x < 1024;) { const w = 120 + Math.floor(r() * 4) * 40; cut.push([x, y, w, h, r()]); x += w } y += h }
    const flags = (colour: boolean) => sign(1024, 1024, (c, W, H) => {
      c.fillStyle = colour ? '#3c3934' : '#000'; c.fillRect(0, 0, W, H)
      for (const [x, y, w, h, s] of cut) {
        const v = colour ? 104 + s * 46 : 150 + s * 40
        c.fillStyle = `rgb(${v},${v * (colour ? 0.965 : 1)},${v * (colour ? 0.91 : 1)})`
        for (const o of x + w > W ? [0, -W] : [0]) { c.beginPath(); c.roundRect(x + o + 3, y + 3, w - 6, h - 6, 5); c.fill() }
      }
      const q = dice(5)
      for (let i = 0; i < 26000; i++) { const v = q(); c.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.05 + q() * 0.16})` : `rgba(255,250,240,${0.03 + q() * 0.12})`; c.fillRect(q() * W, q() * H, 1 + q() * 2.4, 1 + q() * 2.4) }
      for (let i = 0; i < 40; i++) { const x = q() * W, y = q() * H, s = 30 + q() * 120, g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(12,10,8,${0.10 + q() * 0.16})`); g.addColorStop(1, 'rgba(12,10,8,0)'); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2) }
    })
    const map = flags(true), bump = flags(false)
    for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 3.7, 1 / 3.7) }
    bump.colorSpace = THREE.NoColorSpace
    await breath()
    const wet = sign(256, 256, (c, W, H) => { c.fillStyle = '#c4c4c4'; c.fillRect(0, 0, W, H); const q = dice(8); for (let i = 0; i < 44; i++) { const x = q() * W, y = q() * H, s = 14 + q() * 44; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s); g.addColorStop(0, 'rgba(70,70,70,.5)'); g.addColorStop(1, 'rgba(70,70,70,0)'); c.fillStyle = g; c.fillRect(x + ox - s, y + oy - s, s * 2, s * 2) } } })
    wet.wrapS = wet.wrapT = THREE.RepeatWrapping; wet.repeat.set(1 / 5.3, 1 / 5.3); wet.colorSpace = THREE.NoColorSpace
    const flat = (w: number, d: number, x: number, y: number, z: number) => { const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), p = g.getAttribute('position'), u = g.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), -p.getZ(i)); return g }
    const room = { probe: new THREE.Vector3(0, 1.8, 0), min: new THREE.Vector3(-400, -400, -400), max: new THREE.Vector3(400, 400, 400) }
    const floor = new THREE.Mesh(flat(19.5, 7.8, 0, 0, 0.5), patch(new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughnessMap: wet, roughness: 0.62, color: '#b4b4b2' }), { room, mirror: this.e.mirrorTex, mirrorSize: this.e.mirrorSize, lm: false }))
    this.e.floor.push(floor)
    this.root.add(floor)

    // rubble granite: the wall behind, the plinth under the railing and the face below it
    const rubble = (colour: boolean) => sign(1024, 512, (c, W, H) => {
      c.fillStyle = colour ? '#24211d' : '#101010'; c.fillRect(0, 0, W, H)
      const q = dice(21)
      for (let y = 0, j = 0; y < H; j++) { const h = [74, 58, 86, 66, 78, 70, 80][j % 7]; for (let x = -((j * 47) % 90); x < W;) {
        const w = 70 + q() * 110, v = colour ? 74 + q() * 62 : 130 + q() * 80, warm = 0.86 + q() * 0.1
        c.fillStyle = colour ? `rgb(${v},${v * (warm + 0.07)},${v * warm})` : `rgb(${v},${v},${v})`
        c.beginPath(); const k = () => (q() - 0.5) * 9; c.moveTo(x + 7 + k(), y + 6 + k()); c.lineTo(x + w * 0.5, y + 4 + k() * 0.6); c.lineTo(x + w - 5 + k(), y + 6 + k()); c.lineTo(x + w - 4, y + h * 0.5); c.lineTo(x + w - 6 + k(), y + h - 6 + k()); c.lineTo(x + w * 0.45, y + h - 4 + k() * 0.6); c.lineTo(x + 6 + k(), y + h - 6 + k()); c.closePath(); c.fill()
        x += w } y += h }
      for (let i = 0; i < 9000; i++) { const v = q(); c.fillStyle = v < 0.55 ? 'rgba(0,0,0,.16)' : 'rgba(255,248,235,.10)'; c.fillRect(q() * W, q() * H, 1 + q() * 4, 1 + q() * 3) }
      if (colour) for (let i = 0; i < 60; i++) { const x = q() * W, y = H - q() ** 2 * H, s = 16 + q() * 60, g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, 'rgba(28,44,18,.34)'); g.addColorStop(1, 'rgba(28,44,18,0)'); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2) }
    })
    await breath()
    const rm = rubble(true), rb = rubble(false)
    for (const t of [rm, rb]) t.wrapS = t.wrapT = THREE.RepeatWrapping
    rb.colorSpace = THREE.NoColorSpace
    /** a block of masonry with the picture laid on it in metres */
    const block = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), p = g.getAttribute('position'), n = g.getAttribute('normal'), u = g.getAttribute('uv') as THREE.BufferAttribute
      for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i), b = Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i); u.setXY(i, a / 2.4 + 0.13, b / 1.2) }
      return g
    }
    const wall = new THREE.MeshStandardMaterial({ map: rm, bumpMap: rb, bumpScale: 3, roughness: 0.93 })
    this.root.add(new THREE.Mesh(mergeGeometries([
      block(16.9, 0.72, 0.42, 1.28, 0.36, 4.56), block(0.6, 1.24, 0.6, -7.2, 0.62, 4.5), block(0.6, 1.24, 0.6, -9.35, 0.62, 4.5),
      block(19.7, 4, 0.36, 0, -2.02, -3.22), block(0.36, 4, 7.7, -9.68, -2.02, 0.6), block(0.36, 4, 7.7, 9.68, -2.02, 0.6), block(19.4, 0.26, 0.3, 0, 0.13, -3.22), block(0.3, 0.26, 7.6, -9.66, 0.13, 0.6), block(0.3, 0.26, 7.6, 9.66, 0.13, 0.6),
    ])!, wall))

    await breath()
    // everything painted: colours in the corners, one mesh for the dull things and one for the metal
    const dull: THREE.BufferGeometry[] = [], metal: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = []
    const add = (to: THREE.BufferGeometry[], g: THREE.BufferGeometry, c: string, k = 1) => {
      const q = g.index ? g.toNonIndexed() : g, n = q.getAttribute('position').count, v = new THREE.Color(c).multiplyScalar(k), a = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) a.set([v.r, v.g, v.b], i * 3)
      q.deleteAttribute('uv'); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); to.push(q)
    }
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.16).translate(x, y, z)
    const tube = (a: number, b: number, h: number, x: number, y: number, z: number, n = 14) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z)
    const STONE = '#8d8779', GREEN = '#17392c', IRON = '#1a1d1c'
    // coping stones, each a little different
    for (let x = -9.6; x < 9.5; x += 0.96) add(dull, box(0.95, 0.09, 0.42, x + 0.48, 0.305, -3.22), STONE, 0.85 + r() * 0.3)
    for (const s of [-1, 1]) for (let z = -2.9; z < 4.2; z += 0.96) add(dull, box(0.42, 0.09, 0.95, s * 9.66, 0.305, z + 0.45), STONE, 0.85 + r() * 0.3)
    for (let x = -7.1; x < 9.6; x += 1.12) add(dull, box(1.11, 0.1, 0.56, x + 0.56, 0.77, 4.56), STONE, 0.82 + r() * 0.34)
    for (const x of [-7.2, -9.35]) { add(dull, box(0.74, 0.12, 0.74, x, 1.3, 4.5), STONE); add(dull, new THREE.SphereGeometry(0.2, 20, 14).translate(x, 1.54, 4.5), STONE, 1.05) }
    // the railing: posts, a broad handrail, thin uprights
    const rail = (x0: number, z0: number, x1: number, z1: number) => {
      const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
      const bar = (h: number, d: number, y: number) => add(metal, new RoundedBoxGeometry(l, h, d, 2, Math.min(h, d) * 0.45).rotateY(a).translate(mx, y, mz), GREEN)
      bar(0.05, 0.085, 1.1); bar(0.028, 0.034, 0.98); bar(0.028, 0.034, 0.47)
      const n = Math.round(l / 0.125), posts = Math.round(l / 1.6)
      for (let i = 0; i <= n; i++) { const k = i / n; if (Math.abs(k * posts - Math.round(k * posts)) * (l / posts) < 0.05) continue; add(metal, new THREE.CylinderGeometry(0.0085, 0.0085, 0.52, 6).translate(x0 + (x1 - x0) * k, 0.725, z0 + (z1 - z0) * k), GREEN) }
      for (let i = 0; i <= posts; i++) { const k = i / posts, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; add(metal, box(0.062, 0.76, 0.062, x, 0.72, z), GREEN); add(metal, box(0.13, 0.022, 0.13, x, 0.361, z), GREEN); add(metal, new THREE.SphereGeometry(0.047, 14, 10).translate(x, 1.158, z), GREEN, 1.2) }
    }
    rail(-9.66, -3.22, 9.66, -3.22); rail(-9.66, -3.22, -9.66, 4.2); rail(9.66, -3.22, 9.66, 4.2)
    // two coin telescopes: grey enamel, black rubber, brass where hands have been
    for (const [i, { x }] of this.scopes.entries()) {
      const z = -2.72, head: [THREE.BufferGeometry, string, number][] = [], GREY = '#7f8b90'
      add(metal, tube(0.17, 0.19, 0.035, x, 0.018, z, 28), IRON); add(metal, tube(0.085, 0.13, 0.1, x, 0.085, z, 24), GREY); add(metal, tube(0.052, 0.058, 0.92, x, 0.55, z, 20), GREY); add(metal, tube(0.075, 0.075, 0.03, x, 0.9, z, 20), IRON)
      add(metal, new RoundedBoxGeometry(0.21, 0.24, 0.17, 3, 0.035).translate(x, 1.06, z), GREY)
      add(metal, box(0.11, 0.13, 0.008, x, 1.08, z + 0.087), '#c9ccca', 0.8); add(metal, box(0.05, 0.007, 0.01, x, 1.11, z + 0.091), '#050505'); add(metal, box(0.034, 0.034, 0.012, x + 0.028, 1.05, z + 0.09), '#8a6a2c')
      add(metal, tube(0.04, 0.05, 0.08, x, 1.21, z, 18), IRON)
      for (const s of [-1, 1]) { add(metal, box(0.018, 0.2, 0.06, x + s * 0.178, 1.36, z), IRON); add(metal, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16).rotateZ(Math.PI / 2).translate(x + s * 0.195, 1.42, z), '#8a6a2c') }
      add(metal, box(0.37, 0.02, 0.06, x, 1.262, z), IRON)
      head.push([new RoundedBoxGeometry(0.315, 0.17, 0.27, 5, 0.075), GREY, 1], [new RoundedBoxGeometry(0.2, 0.04, 0.2, 3, 0.018).translate(0, 0.09, 0), GREY, 1.1])
      for (const s of [-1, 1]) head.push([tube(0.066, 0.058, 0.13, 0, 0, 0, 26).rotateX(-Math.PI / 2).translate(s * 0.078, 0, -0.185), GREY, 1], [new THREE.TorusGeometry(0.066, 0.008, 8, 26).translate(s * 0.078, 0, -0.25), IRON, 1], [new THREE.CircleGeometry(0.058, 24).rotateY(Math.PI).translate(s * 0.078, 0, -0.251), '#0b1a2c', 1], [tube(0.024, 0.03, 0.07, 0, 0, 0, 18).rotateX(Math.PI / 2).translate(s * 0.034, 0.005, 0.155), IRON, 1], [new THREE.TorusGeometry(0.024, 0.008, 8, 18).translate(s * 0.034, 0.005, 0.192), '#0a0a0a', 1], [tube(0.012, 0.012, 0.1, s * 0.2, -0.03, 0.05, 10), '#0a0a0a', 1])
      for (const [g, c, k] of head) add(metal, g.rotateX(-0.17).rotateY(i ? 0.25 : -0.12).translate(x, 1.42, z), c, k)
    }
    // the bench: iron ends, five slats and a back
    for (const x of [-1.75, -0.05]) { for (const [w, h, d, y, z, t] of [[0.05, 0.44, 0.05, 0.22, 3.42, 0], [0.05, 0.88, 0.05, 0.42, 3.92, 0.14], [0.05, 0.05, 0.52, 0.42, 3.66, 0], [0.055, 0.03, 0.4, 0.66, 3.62, 0], [0.04, 0.24, 0.04, 0.54, 3.46, 0]]) add(metal, new RoundedBoxGeometry(w, h, d, 1, 0.008).rotateX(t).translate(x, y, z), IRON) }
    for (let i = 0; i < 5; i++) add(dull, box(1.95, 0.036, 0.082, -0.9, 0.46, 3.42 + i * 0.097), '#7a4d2a', 0.8 + r() * 0.4)
    for (let i = 0; i < 3; i++) add(dull, box(1.95, 0.08, 0.03, -0.9, 0.6 + i * 0.115, 3.885 + i * 0.017), '#7a4d2a', 0.8 + r() * 0.4)
    // two old street lamps: a fluted post and a glass lantern
    for (const { x, z } of LAMPS) {
      const prof = ([[0.15, 0], [0.15, 0.08], [0.12, 0.1], [0.115, 0.34], [0.085, 0.42], [0.066, 0.5], [0.05, 0.62], [0.043, 1.6], [0.036, 2.62], [0.06, 2.64], [0.06, 2.68], [0.03, 2.72], [0.034, 2.8], [0.1, 2.86]] as P2[]).map(([a, b]) => new THREE.Vector2(a, b))
      add(metal, new THREE.LatheGeometry(prof, 20).translate(x, 0, z), IRON); for (let i = 0; i < 8; i++) add(metal, tube(0.006, 0.0085, 1.95, x + Math.cos(i * 0.785) * 0.043, 1.62, z + Math.sin(i * 0.785) * 0.043, 5), IRON)
      add(metal, box(0.5, 0.022, 0.022, x, 2.5, z), IRON)
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832; add(metal, new THREE.CylinderGeometry(0.009, 0.009, 0.38, 5).rotateZ(-0.16).rotateY(-a).translate(x + Math.cos(a) * 0.137, 3.05, z + Math.sin(a) * 0.137), IRON) }
      add(metal, new THREE.CylinderGeometry(0.03, 0.2, 0.15, 6).rotateY(Math.PI / 6).translate(x, 3.31, z), IRON); add(metal, new THREE.CylinderGeometry(0.185, 0.185, 0.02, 6).rotateY(Math.PI / 6).translate(x, 3.235, z), IRON); add(metal, new THREE.SphereGeometry(0.035, 12, 8).translate(x, 3.42, z), IRON)
      add(glow, new THREE.CylinderGeometry(0.155, 0.098, 0.36, 6).rotateY(Math.PI / 6).translate(x, 3.05, z), '#ffb566', 1.5); add(glow, new THREE.SphereGeometry(0.05, 14, 10).translate(x, 3.05, z), '#ffe2b0', 5)
      const l = new THREE.PointLight('#ffcc96', 24, 20, 1.7)
      l.position.set(x, 3.02, z); this.root.add(l)
    }
    // behind the wall: a small green and white pavilion where the path comes up from the tram
    {
      const X = 4.4, Z = 10.6, Y = 0.35, R = 2.5
      add(dull, new THREE.CylinderGeometry(R + 0.45, R + 0.6, 0.3, 8).translate(X, Y, Z), STONE)
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * 6.2832, x = X + Math.cos(a) * R, z = Z + Math.sin(a) * R, b = ((i + 1.5) / 8) * 6.2832, x2 = X + Math.cos(b) * R, z2 = Z + Math.sin(b) * R, l = Math.hypot(x2 - x, z2 - z), t = Math.atan2(-(z2 - z), x2 - x)
        add(dull, tube(0.11, 0.13, 2.5, x, Y + 1.4, z, 16), '#c9c5b8'); add(dull, box(0.34, 0.1, 0.34, x, Y + 2.62, z), '#d4d0c4'); add(dull, box(0.32, 0.12, 0.32, x, Y + 0.2, z), '#d4d0c4')
        add(dull, new THREE.BoxGeometry(l + 0.1, 0.3, 0.2).rotateY(t).translate((x + x2) / 2, Y + 2.8, (z + z2) / 2), '#c9c5b8')
        if (i !== 5 && i !== 1) { for (const y of [0.45, 1.0]) add(dull, new THREE.BoxGeometry(l, 0.06, 0.07).rotateY(t).translate((x + x2) / 2, Y + y, (z + z2) / 2), GREEN, 2); for (let k = 1; k < 9; k++) add(dull, new THREE.BoxGeometry(0.035, 0.5, 0.035).translate(x + ((x2 - x) * k) / 9, Y + 0.72, z + ((z2 - z) * k) / 9), GREEN, 2) }
        // ribs down the tiled roof
        const c = Math.cos(a), s = Math.sin(a), rib = new THREE.CylinderGeometry(0.05, 0.07, 3.4, 6).rotateZ(Math.PI / 2 - 0.42).rotateY(-a); add(dull, rib.translate(X + c * 1.55, Y + 3.62, Z + s * 1.55), '#8fd8b8')
      }
      add(dull, new THREE.CylinderGeometry(0.1, R + 0.75, 1.42, 8, 6).rotateY(Math.PI / 8).translate(X, Y + 3.65, Z), '#5fb592'); add(dull, new THREE.CylinderGeometry(R + 0.75, R + 0.75, 0.08, 8).rotateY(Math.PI / 8).translate(X, Y + 2.95, Z), '#d4d0c4')
      add(dull, new THREE.SphereGeometry(0.17, 14, 10).translate(X, Y + 4.5, Z), '#c9c5b8')
      add(glow, new THREE.CylinderGeometry(R - 0.1, R - 0.1, 0.02, 8).rotateY(Math.PI / 8).translate(X, Y + 2.9, Z), '#ffb35c', 0.34); add(glow, new THREE.SphereGeometry(0.13, 14, 10).translate(X, Y + 2.72, Z), '#ffe0ac', 3.5)
      // the path, and steps up to it through the gap in the wall
      for (let i = 0; i < 5; i++) add(dull, box(1.5, 0.16, 0.42, -8.27, 0.02 + i * 0.13, 4.95 + i * 0.38), STONE, 0.8)
    }
    // bulbs strung on poles along the wall and back to the pavilion, and lamps going up the path through the trees
    const bulbs: Three[] = [], EAVE = 3.35
    const string = (a: Three, b: Three, sag: number) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(4, Math.round(l / 0.42)), p = (k: number): Three => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k]
      for (let i = 0; i < n; i++) { const u = p(i / n), v = p((i + 1) / n), d = new THREE.Vector3(v[0] - u[0], v[1] - u[1], v[2] - u[2]), m = d.length(); add(dull, new THREE.CylinderGeometry(0.006, 0.006, m, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2), IRON); if (i) bulbs.push([u[0], u[1] - 0.05, u[2]]) }
    }
    const POLES = [-6.6, -2.6, 1.4, 5.4, 9.4]
    POLES.forEach((x, i) => { add(metal, tube(0.022, 0.03, 2.6, x, 2.1, 4.72, 10), IRON); if (i) string([POLES[i - 1], 3.36, 4.72], [x, 3.36, 4.72], 0.34) })
    for (const [x, to] of [[-2.6, 2.2], [1.4, 3.1], [5.4, 5.1], [9.4, 6.9]]) string([x, 3.36, 4.72], [to, EAVE, 8.35], 0.22)
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832; bulbs.push([4.4 + Math.cos(a) * 3.12, 3.18, 10.6 + Math.sin(a) * 3.12]) }
    for (const [x, y, z] of bulbs) add(glow, new THREE.SphereGeometry(0.033, 8, 6).translate(x, y, z), '#ffc67a', 3.2)
    const up: Three[] = [[-9.4, 9], [-13.5, 13], [-19, 16], [-24, 22], [-19, 29], [-10, 33], [0, 37], [10, 36], [19, 31], [27, 27]].map(([x, z]) => [x, Math.max(2.4, lift(x, z) - SEA + 5.6), z])
    for (const [x, y, z] of up) add(glow, new THREE.SphereGeometry(0.16, 12, 8).translate(x, y, z), '#ffd49a', 3.4)
    const shine = new THREE.BufferGeometry(); shine.setAttribute('position', new THREE.Float32BufferAttribute([...bulbs, ...up].flat(), 3)); shine.setAttribute('wide', new THREE.Float32BufferAttribute([...bulbs.map(() => 0.42), ...up.map(() => 3.6)], 1))
    const warm = new THREE.Points(shine, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSize: this.e.mirrorSize },
      vertexShader: 'attribute float wide; uniform vec2 uSize; void main() { vec4 v = viewMatrix * vec4( position, 1.0 ); gl_PointSize = min( 300.0, wide * projectionMatrix[1][1] * uSize.y * 0.5 / -v.z ); gl_Position = projectionMatrix * v; }',
      fragmentShader: 'void main() { float r = min( 1.0, length( gl_PointCoord - 0.5 ) * 2.0 ); gl_FragColor = vec4( vec3( 1.0, 0.58, 0.24 ) * ( 0.20 * pow( 1.0 - r, 2.5 ) ), 1.0 ); }' }))
    warm.frustumCulled = false; warm.renderOrder = 6; this.root.add(warm)
    for (const [x, y, z, k, d] of [[4.4, 2.9, 10.6, 16, 13], [-0.6, 3.1, 4.5, 9, 10]]) { const l = new THREE.PointLight('#ffc282', k, d, 1.7); l.position.set(x, y, z); this.root.add(l) }
    const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.35 })
    this.root.add(new THREE.Mesh(mergeGeometries(dull)!, paint), new THREE.Mesh(mergeGeometries(metal)!, steel), new THREE.Mesh(mergeGeometries(glow)!, new THREE.MeshBasicMaterial({ vertexColors: true })))
    // soft dark where things meet the floor
    const soft = sign(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.5, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h) })
    const shade = (w: number, d: number, x: number, z: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0.006, z)
    const under_ = new THREE.Mesh(mergeGeometries([...this.scopes.map((s) => shade(0.75, 0.75, s.x, -2.72)), ...LAMPS.map((l) => shade(0.6, 0.6, l.x, l.z)), shade(2.5, 1.0, -0.9, 3.66), shade(19.8, 0.5, 0, -3.05), shade(17.4, 0.7, 1.2, 4.34)])!, new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }))
    under_.renderOrder = 1
    this.root.add(under_)
    // light in the damp air round each lamp, and the moths in it
    const moth = new Float32Array(LAMPS.length * 16 * 3), kind = new Float32Array(LAMPS.length * 16 * 2)
    for (let i = 0; i < LAMPS.length * 16; i++) { const l = LAMPS[Math.floor(i / 16)]; moth.set([l.x, 3.05, l.z], i * 3); kind.set([i % 16 ? 1 : 0, r()], i * 2) }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(moth, 3)); mg.setAttribute('kind', new THREE.BufferAttribute(kind, 2))
    const fly = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.time, uSize: this.e.mirrorSize },
      vertexShader: `attribute vec2 kind; uniform float t; uniform vec2 uSize; varying float k; varying float b;
        void main() { vec3 p = position; k = kind.x; float a = t * ( 1.3 + kind.y * 2.6 ) + kind.y * 40.0, q = kind.y * 17.0;
          if ( k > 0.5 ) p += vec3( cos( a ) * ( 0.22 + 0.34 * abs( sin( a * 0.31 + q ) ) ), 0.30 * sin( a * 0.77 + q ) + 0.05 * sin( t * 9.0 + q ), sin( a * 1.13 ) * ( 0.22 + 0.34 * abs( cos( a * 0.27 + q ) ) ) );
          b = 0.35 + 0.65 * abs( sin( t * 31.0 + q * 9.0 ) ); vec4 v = viewMatrix * vec4( p, 1.0 );
          gl_PointSize = min( 420.0, ( k > 0.5 ? 0.030 : 2.3 ) * projectionMatrix[1][1] * uSize.y * 0.5 / -v.z ); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'varying float k, b; void main() { float r = min( 1.0, length( gl_PointCoord - 0.5 ) * 2.0 ); gl_FragColor = vec4( k > 0.5 ? vec3( 1.0, 0.80, 0.52 ) * smoothstep( 1.0, 0.3, r ) * b * 0.9 : vec3( 1.0, 0.60, 0.27 ) * ( 0.10 * pow( 1.0 - r, 3.0 ) + 0.16 * exp( -r * r * 60.0 ) ), 1.0 ); }',
    }))
    fly.frustumCulled = false; fly.renderOrder = 6
    this.root.add(fly)
  }

  /** Two old trees lean in from the ends of the terrace, and bushes reach up between the uprights. */
  private trees() {
    const r = dice(77), wood: THREE.BufferGeometry[] = [], put: { p: THREE.Vector3; s: number; hang: number }[] = []
    const limb = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => { const d = b.clone().sub(a), l = d.length(); wood.push(new THREE.CylinderGeometry(r1, r0, l, 7).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z)) }
    const grow = (a: THREE.Vector3, dir: THREE.Vector3, l: number, w: number, depth: number) => {
      let p = a.clone(), d = dir.clone()
      for (let i = 0; i < 3; i++) {
        d.add(new THREE.Vector3((r() - 0.5) * 0.34, (r() - 0.44) * 0.3, (r() - 0.5) * 0.34)).normalize()
        const q = p.clone().addScaledVector(d, l / 3); limb(p, q, w * (1 - i * 0.24), w * (0.76 - i * 0.24))
        if (depth < 2) for (let k = 0; k < (depth ? 3 : 2); k++) grow(q, d.clone().add(new THREE.Vector3((r() - 0.5) * 1.7, (r() - 0.45) * 0.9, (r() - 0.5) * 1.7)).normalize(), l * (0.45 + r() * 0.18), w * 0.42, depth + 1)
        if (depth > 0) for (let k = 0; k < (depth === 2 ? 3 : 1); k++) put.push({ p: p.clone().lerp(q, r()).add(new THREE.Vector3((r() - 0.5) * 0.55, (r() - 0.5) * 0.4, (r() - 0.5) * 0.55)), s: 1.15 + r() * 0.75, hang: 0.3 + r() * 0.7 })
        p = q
      }
    }
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
    limb(V(-10.9, -2, -3.4), V(-10.5, 1.4, -3.5), 0.26, 0.2); limb(V(-10.5, 1.4, -3.5), V(-9.7, 3.5, -3.9), 0.2, 0.14)
    grow(V(-9.7, 3.5, -3.9), V(0.95, 0.25, -0.1).normalize(), 5.2, 0.12, 0); grow(V(-9.7, 3.5, -3.9), V(0.35, 0.8, 0.5).normalize(), 4.2, 0.12, 0); grow(V(-10.3, 2.2, -3.6), V(0.5, 0.5, -0.8).normalize(), 3.2, 0.08, 1); grow(V(-9.7, 3.5, -3.9), V(-0.6, 0.7, 0.3).normalize(), 3.6, 0.1, 0)
    limb(V(11.2, -2, -2.9), V(10.8, 1.8, -3.2), 0.24, 0.19); limb(V(10.8, 1.8, -3.2), V(10.2, 3.9, -3.8), 0.19, 0.13)
    grow(V(10.2, 3.9, -3.8), V(-0.95, 0.12, -0.2).normalize(), 4.4, 0.11, 0); grow(V(10.2, 3.9, -3.8), V(-0.3, 0.9, 0.4).normalize(), 3.8, 0.1, 0); grow(V(10.2, 3.9, -3.8), V(0.5, 0.7, 0.4).normalize(), 3.4, 0.1, 0)
    // two more rise from the slope just in front, and hang over the top of the view
    for (const [x, z, y, to, l] of [[-6.4, -5.0, 3.25, 0.9, 4.8], [7.3, -5.3, 3.75, -0.9, 3.9]]) {
      limb(V(x - to * 1.1, -7, z - 0.4), V(x - to * 0.4, 0.4, z), 0.17, 0.13); limb(V(x - to * 0.4, 0.4, z), V(x, y, z + 0.2), 0.13, 0.09)
      grow(V(x, y, z + 0.2), V(to, 0.16, 0.15).normalize(), l, 0.075, 0); grow(V(x, y, z + 0.2), V(-to * 0.8, 0.5, 0.2).normalize(), l * 0.8, 0.07, 0); grow(V(x, y, z + 0.2), V(to * 0.3, 0.9, -0.2).normalize(), l * 0.8, 0.07, 0)
    }
    // bushes just outside the railing, dark against the lights, lowest in the middle
    for (let i = 0; i < 420; i++) { const x = -10.6 + r() * 21.2, edge = ease(2.5, 9, Math.abs(x - 1)); put.push({ p: V(x, -1.5 + r() * (0.9 + edge * 1.5) + 0.25 * Math.sin(x * 2.1), -3.75 - r() * 1.5), s: 0.9 + r() * 0.8, hang: -0.5 }) }
    for (let i = 0; i < 300; i++) { const s = r() < 0.5 ? -1 : 1; put.push({ p: V(s * (10.0 + r() * 1.3), -0.9 + r() * (1.5 + r()), -3 + r() * 7.4), s: 0.9 + r() * 0.8, hang: -0.5 }) }
    for (let i = 0; i < 340; i++) { const x = -6.4 + r() * 16.4; put.push({ p: V(x, 0.35 + r() * (0.55 + 0.25 * Math.sin(x * 1.7)), 5.05 + r() * 0.9), s: 0.8 + r() * 0.7, hang: -0.5 }) }
    // a sprig: seven pointed leaves along a twig, each folded a little at its middle
    const sp: number[] = [], sn: number[] = [], sc: number[] = []
    for (let i = 0; i < 7; i++) {
      const a = i % 2 ? 1 : -1, y = 0.05 + i * 0.042, l = 0.15 - Math.abs(i - 2.5) * 0.012, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5 * (r() - 0.5), 0.9 * (r() - 0.5), i === 6 ? 1.5 : a > 0 ? 0.55 : Math.PI - 0.55)).setPosition(0, y, 0)
      const q = [[0, 0, 0], [l * 0.45, l * 0.19, 0.012], [l, 0, -0.01], [l * 0.45, -l * 0.19, 0.012]].map((v) => V(v[0], v[1], v[2]).applyMatrix4(m))
      for (const [f, g, h] of [[0, 2, 1], [0, 3, 2]]) { const nn = q[g].clone().sub(q[f]).cross(q[h].clone().sub(q[f])).normalize(); for (const k of [f, g, h]) { sp.push(...q[k].toArray()); sn.push(...nn.toArray()); sc.push(k === 0 ? 0.6 : 1) } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3))
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.6 })
    mat.onBeforeCompile = (s) => { s.uniforms.uT = this.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 o_ = instanceMatrix[3].xyz; float a_ = uT * 1.3 + o_.x * 0.9 + o_.z * 1.7; transformed.xz += vec2( sin( a_ ), cos( a_ * 1.31 ) ) * 0.022 * ( 0.5 + 0.5 * sin( uT * 0.37 + o_.x * 0.3 ) );') }
    mat.customProgramCacheKey = () => 'peak-leaf'
    const leaves = new THREE.InstancedMesh(g, mat, put.length), o = new THREE.Object3D(), c = new THREE.Color()
    put.forEach((q, i) => { o.position.copy(q.p); o.rotation.set((r() - 0.5) * 1.8 + (q.hang > 0 ? Math.PI * 0.62 * q.hang : 0), r() * 6.28, (r() - 0.5) * 1.6); o.scale.setScalar(q.s); o.updateMatrix(); leaves.setMatrixAt(i, o.matrix); leaves.setColorAt(i, c.setHSL(0.26 + r() * 0.07, 0.42, 0.055 + r() * 0.075)) })
    leaves.computeBoundingSphere()
    this.root.add(leaves, new THREE.Mesh(mergeGeometries(wood)!, new THREE.MeshStandardMaterial({ color: '#2a241e', roughness: 0.95 })))
  }

  step(dt: number, _cam: THREE.Vector3) {
    this.time.value += dt
    real?.look(this.e.camera)
    const now = performance.now()
    if (beenAway(this.seen, now)) this.asked = false
    this.seen = now
    if (this.calm && !this.asked) return
    if ((this.due -= dt) < 0) { this.due = 150; this.shells.start(48) }
    this.shells.step(dt)
  }
}
