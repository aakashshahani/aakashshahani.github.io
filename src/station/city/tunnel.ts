import * as THREE from 'three'
import { compiled } from '../compiled'
import type { Engine } from '../engine'
import { TUBE } from './isle-map'
import type { Part } from './where'

/** The road tunnel under the harbour, for the taxi: two lanes one way, tiled walls, tubes of light. It lies high over the water, where nothing
 * else is, and is only drawn while he is in it, so the rest of the city need not know. It is all one shape, painted by the shader. */

/** From the middle of the road out and up: how far to the side, how high, and what it is made of. */
const SIDE: [number, number, number][] = [[0, 0, 0], [3.9, 0, 0], [3.9, 0.2, 1], [4.0, 0.2, 1], [4.0, 0.9, 1], [4.75, 0.9, 1], [4.85, 3.9, 2], [4.2, 4.95, 3], [3.2, 5.35, 3], [0, 5.4, 3]]
const VERT = 'attribute float part; varying vec3 w, n; flat varying float k; void main() { w = position; n = normal; k = part; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }'
const FRAG = `varying vec3 w, n; flat varying float k; uniform vec4 uTube; uniform float uHigh;
  float hh( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float nn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hh( i ), hh( i + vec2( 1, 0 ) ), f.x ), mix( hh( i + vec2( 0, 1 ) ), hh( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  const vec3 LAMP = vec3( 1.0, 0.86, 0.62 );
  // two rows of light along the ceiling
  float rows( vec3 p, vec3 m ) { float s = 0.0; for ( int i = 0; i < 2; i++ ) { vec2 d = vec2( i == 0 ? -2.7 : 2.7, 5.2 ) - p.xy; float l = max( length( d ), 0.25 ); s += max( dot( m.xy, d / l ), 0.0 ) / l; } return s * ( 0.86 + 0.14 * cos( p.z * 1.0472 ) ); }
  void main() {
    vec3 p = vec3( w.x - uTube.x, w.y - uHigh, w.z ), E = cameraPosition - w, m = normalize( n ); float dist = length( E ), px = length( fwidth( w ) ); E /= dist; if ( dot( m, E ) < 0.0 ) m = -m;
    float side = abs( p.x ), worn = nn( w.xz * 0.6 ) * 0.6 + nn( w.xz * 3.1 ) * 0.4, fine = smoothstep( 0.35, 0.05, px ), gloss = 0.0; vec3 a, own = vec3( 0.0 );
    if ( k < 0.5 ) {
      a = vec3( 0.062, 0.060, 0.058 ) * ( 0.8 + 0.4 * worn ) * ( 1.0 + ( hh( floor( w.xz * 55.0 ) ) - 0.5 ) * 0.7 * smoothstep( 25.0, 6.0, dist ) ); a *= 1.0 - 0.22 * exp( -pow( ( abs( side - 1.95 ) - 0.75 ) * 3.0, 2.0 ) );
      float line = smoothstep( 0.075 + px * 0.5, 0.05, side ) * step( fract( w.z / 9.0 ), 0.28 ) + smoothstep( 0.065 + px * 0.5, 0.04, min( abs( side - 3.55 ), 9.0 ) ); a = mix( a, vec3( 0.42 ), min( line, 1.0 ) * 0.8 * min( 1.0, 0.12 / px ) ); gloss = 0.35;
    } else if ( k < 1.5 ) a = m.y > 0.5 ? vec3( 0.20 ) * ( 0.8 + 0.4 * worn ) : mix( vec3( 0.40, 0.33, 0.06 ), vec3( 0.05 ), step( 0.5, fract( w.z / 2.0 ) ) ) * ( 0.7 + 0.3 * worn );
    else if ( k < 2.5 ) {
      vec2 q = vec2( w.z / 0.3, p.y / 0.15 ), f = abs( fract( q ) - 0.5 ), e = fwidth( q ) + 0.02; float joint = max( smoothstep( 0.5 - e.x * 1.4, 0.5, f.x ), smoothstep( 0.5 - e.y * 1.4, 0.5, f.y ) ) * smoothstep( 0.12, 0.02, px );
      a = mix( vec3( 0.56, 0.53, 0.44 ), vec3( 0.07, 0.22, 0.20 ), smoothstep( 0.01, -0.01, abs( p.y - 3.05 ) - 0.15 ) ) * ( 0.93 + 0.14 * hh( floor( q ) ) * fine ) * ( 1.0 - 0.4 * joint ); a *= mix( 0.62, 1.0, smoothstep( 0.9, 2.2, p.y + 0.5 * nn( w.zz * 0.31 ) ) ); gloss = 0.55;
      // a red box with a hose every forty metres, and a green sign that shows the way out over it
      vec2 b = vec2( mod( w.z, 40.0 ) - 20.0, p.y - 1.75 ); if ( abs( b.x ) < 0.55 && abs( b.y ) < 0.6 ) { a = vec3( 0.36, 0.025, 0.02 ) * ( 0.7 + 0.3 * smoothstep( 0.0, 0.05, 0.6 - abs( b.y ) ) ); gloss = 0.3; }
      b.y -= 1.12; if ( abs( b.x ) < 0.42 && abs( b.y ) < 0.17 ) own = mix( vec3( 0.02, 0.55, 0.20 ), vec3( 0.9 ), step( abs( abs( b.x ) - 0.12 ), 0.09 ) * step( abs( b.y ), 0.09 ) );
    } else {
      a = vec3( 0.15, 0.145, 0.135 ) * ( 0.75 + 0.5 * worn ) * ( 1.0 - 0.3 * smoothstep( 0.04, 0.0, abs( fract( w.z / 6.0 ) - 0.5 ) * 6.0 ) );
      own = LAMP * 5.5 * smoothstep( 0.13 + px * 0.5, 0.10, abs( side - 2.7 ) ) * smoothstep( 0.47, 0.455, abs( fract( w.z / 3.0 ) - 0.5 ) ) * min( 1.0, 0.24 / px );
      // over each lane, whether it is open: a green arrow
      vec2 g = vec2( side - 1.95, mod( w.z, 70.0 ) - 35.0 ); if ( abs( g.x ) < 0.4 && abs( g.y ) < 0.5 ) { a = vec3( 0.01 ); own = vec3( 0.03, 1.4, 0.35 ) * max( step( abs( g.x ), 0.07 ), step( abs( abs( g.x ) - abs( g.y + 0.4 ) ), 0.08 ) * step( abs( g.x ), 0.3 ) ); }
    }
    vec3 o = a * LAMP * ( 0.16 + rows( p, m ) * 1.15 ) + own;
    // both rows seen again in the tiles and, stretched, in the road
    if ( gloss > 0.0 ) { vec3 r = reflect( -E, m ); if ( r.y > 0.01 ) { float s = ( 5.2 - p.y ) / r.y, x = p.x + r.x * s, soft = 0.25 + s * ( k < 0.5 ? 0.13 : 0.035 ); o += LAMP * gloss * ( 0.05 + 0.95 * pow( 1.0 - max( dot( E, m ), 0.0 ), 4.0 ) ) * 1.5 * ( exp( -pow( ( x - 2.7 ) / soft, 2.0 ) ) + exp( -pow( ( x + 2.7 ) / soft, 2.0 ) ) ) * 0.3 / soft * smoothstep( 6.0, 4.0, abs( x ) ); } }
    o = mix( o, vec3( 0.30, 0.235, 0.15 ), 1.0 - exp( -dist * 0.0055 ) );
    if ( w.z < uTube.y + 0.2 || w.z > uTube.y + uTube.w - 0.2 ) o = vec3( 0.42, 0.36, 0.30 ); // the open air, a long way off
    gl_FragColor = vec4( o, 1.0 );
  }`

export class Tunnel {
  root: THREE.Mesh
  /** what whatever drives here is lit by: no sky at all, and lamps everywhere */
  part: Part & { uGround: { value: THREE.Texture | null } }
  constructor() {
    const p: number[] = [], n: number[] = [], k: number[] = [], id: number[] = [], { x, z, long, y } = TUBE, STEPS = 42
    for (const s of [-1, 1]) for (let i = 1; i < SIDE.length; i++) {
      const [ax, ay] = SIDE[i - 1], [bx, by, part] = SIDE[i], l = Math.hypot(bx - ax, by - ay), nx = (-(by - ay) / l) * s, ny = (bx - ax) / l
      for (let j = 0; j <= STEPS; j++) { const at = p.length / 3; for (const [u, v] of [[ax, ay], [bx, by]]) { p.push(x + u * s, y + v, z + (long * j) / STEPS); n.push(nx, ny, 0); k.push(part) } if (j) id.push(at - 2, at - 1, at, at, at - 1, at + 1) }
    }
    for (const e of [0, long]) { const at = p.length / 3; for (const [u, v] of [[-5, 0], [5, 0], [-5, 5.5], [5, 5.5]]) { p.push(x + u, y + v, z + e); n.push(0, 0, 1); k.push(3) } id.push(at, at + 1, at + 2, at + 2, at + 1, at + 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(k, 1)); g.setIndex(id)
    this.root = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTube: { value: new THREE.Vector4(x, z, 10, long) }, uHigh: { value: y } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide })); this.root.frustumCulled = false; this.root.visible = false
    const dot = (d: Uint8Array<ArrayBuffer> | Uint16Array<ArrayBuffer>, form: THREE.PixelFormat) => { const t = new THREE.DataTexture(d, 1, 1, form, d instanceof Uint16Array ? THREE.HalfFloatType : THREE.UnsignedByteType); t.needsUpdate = true; return t }
    this.part = { uArea: { value: new THREE.Vector4(x - 20, z, 40, long) }, uTall: { value: dot(new Uint16Array([THREE.DataUtils.toHalfFloat((y + 5.4) / 320)]), THREE.RedFormat) }, uLamp: { value: dot(new Uint8Array([168, 156, 124, Math.round((y / 64) * 255)]), THREE.RGBAFormat) }, uGround: { value: dot(new Uint16Array([THREE.DataUtils.toHalfFloat(y)]), THREE.RedFormat) } }
  }
  ready(e: Engine) { this.root.visible = true; return compiled(e.renderer, this.root, e.camera, e.scene).finally(() => { this.root.visible = false }) }
}
