import * as THREE from 'three'
import { sign } from './signs'

/**
 * On the way to some stops the ride starts to turn into what is there: prices stand up like a skyline on the way to the
 * old exchange, red packets fall past the shops before the night market, taxi lights arc over the street before the neon.
 * (To the sea wall there is a typhoon outside, Storm.)
 */

const HASH = 'float h1( float p ) { p = fract( p * 0.1031 ); p *= p + 33.33; p *= p + p; return fract( p ); }\n'

/** Many copies of one shape, each with four numbers of its own. */
function many(shape: THREE.BufferGeometry, n: number, seed: number) {
  const g = new THREE.InstancedBufferGeometry()
  g.index = shape.index
  for (const k of Object.keys(shape.attributes)) g.setAttribute(k, shape.getAttribute(k))
  const r = new Float32Array(n * 4)
  for (let i = 0; i < r.length; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; r[i] = seed / 4294967296 }
  g.setAttribute('r', new THREE.InstancedBufferAttribute(r, 4))
  g.instanceCount = n
  return g
}

export class Omens {
  root = new THREE.Group()
  private time: { value: number }
  private parts: Record<string, THREE.Object3D> = {}

  constructor(time: { value: number }) {
    this.time = time
    this.parts.exchange = this.book()
    this.parts.stalls = this.packets()
    this.parts.neon = this.trips()
    for (const p of Object.values(this.parts)) { p.visible = false; p.traverse((o) => { o.frustumCulled = false }); this.root.add(p) }
  }

  show(id: string | null) {
    for (const [k, p] of Object.entries(this.parts)) p.visible = k === id
  }

  /** Buyers on one side, sellers on the other, the best prices in the middle. */
  private book() {
    const g = many(new THREE.BoxGeometry(0.088, 1, 0.22).translate(0, 0.5, 0), 260, 5)
    const at = new Float32Array(260)
    for (let i = 0; i < 260; i++) at[i] = i - 129.5
    g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 1))
    const row = (z: number, k: number) => {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.time, k: { value: k }, z: { value: z } },
        vertexShader: `uniform float t, k, z; attribute float at; attribute vec4 r; varying float y, top, side; varying vec3 n_; ${HASH}
          float size( float i ) { float b = floor( t * 2.6 + h1( i * 3.1 + k ) * 7.0 ), f = smoothstep( 0.0, 0.35, fract( t * 2.6 + h1( i * 3.1 + k ) * 7.0 ) ); return mix( h1( i * 1.7 + b * 0.37 + k ), h1( i * 1.7 + ( b + 1.0 ) * 0.37 + k ), f ); }
          void main() {
            float d = abs( at ), lane = floor( d / 3.0 );
            top = ( 0.10 + 0.32 * sqrt( lane ) + 0.62 * size( lane * sign( at ) ) * ( 0.25 + 0.04 * lane ) ) * smoothstep( 0.0, 1.6, t - d * 0.011 );
            vec3 p = position; y = p.y * top; p.y = y; side = sign( at ); n_ = normal;
            p += vec3( at * 0.116 + side * 0.16 + 0.35 * sin( t * 0.6 ) - 0.3, -0.35, z );
            gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
          }`,
        fragmentShader: `uniform float k; varying float y, top, side; varying vec3 n_; void main() {
          vec3 c = side > 0.0 ? vec3( 0.03, 1.0, 0.42 ) : vec3( 1.0, 0.09, 0.10 );
          float edge = smoothstep( 0.035, 0.0, top - y ), rung = 0.7 + 0.3 * step( 0.18, fract( y * 11.0 ) );
          gl_FragColor = vec4( ( c * ( 0.10 + 0.34 * y / max( top, 0.01 ) ) * rung + mix( c, vec3( 1.0 ), 0.35 ) * edge * 1.5 ) * k * ( 0.55 + 0.45 * abs( n_.z ) ), 1.0 ); }`,
      }))
      return m
    }
    return new THREE.Group().add(row(3.4, 1), row(5.6, 0.5), row(8.2, 0.26))
  }

  /** Red packets, with good wishes on them in gold. */
  private packets() {
    const map = sign(2048, 320, (c) => ['福', '囍', '壽', '春', '財', '吉', '旺', '滿'].forEach((s, i) => {
      const x = i * 256
      c.fillStyle = '#a80f18'; c.fillRect(x, 0, 256, 320); c.strokeStyle = '#e8b54a'; c.lineWidth = 7; c.strokeRect(x + 24, 14, 208, 292)
      c.fillStyle = '#e8b54a'; c.beginPath(); c.moveTo(x + 24, 14); c.lineTo(x + 128, 84); c.lineTo(x + 232, 14); c.fill()
      c.font = '700 150px "StationSong", serif'; c.textAlign = 'center'; c.fillText(s, x + 128, 246)
    }))
    const m = new THREE.Mesh(many(new THREE.PlaneGeometry(0.62, 0.86), 90, 9), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { t: this.time, map: { value: map } },
      vertexShader: `uniform float t; attribute vec4 r; varying vec2 u; varying vec3 n_; varying float far; flat varying float id;
        mat3 turn( vec3 a, float s ) { float c = cos( s ), d = sin( s ), o = 1.0 - c; return mat3( o * a.x * a.x + c, o * a.x * a.y + a.z * d, o * a.x * a.z - a.y * d, o * a.x * a.y - a.z * d, o * a.y * a.y + c, o * a.y * a.z + a.x * d, o * a.x * a.z + a.y * d, o * a.y * a.z - a.x * d, o * a.z * a.z + c ); }
        void main() { u = uv; id = floor( r.x * 7.99 );
          mat3 R = turn( normalize( vec3( r.y - 0.5, r.z - 0.5, 0.35 * r.w + 0.05 ) ), t * ( 1.1 + r.w * 1.7 ) + r.x * 40.0 );
          vec3 p = R * position; n_ = R * vec3( 0.0, 0.0, 1.0 );
          p += vec3( mod( r.w * 91.7 + t * ( 1.6 + r.y ), 24.0 ) - 12.0, mod( r.z * 7.0 - t * ( 0.75 + r.x * 0.7 ), 7.0 ) - 1.3, 1.5 + r.y * r.y * 8.5 );
          p.x += 0.35 * sin( t * 1.3 + r.x * 30.0 ); vec4 v = modelViewMatrix * vec4( p, 1.0 ); far = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform sampler2D map; uniform float t; varying vec2 u; varying vec3 n_; varying float far; flat varying float id;
        void main() {
          vec2 q = abs( u - 0.5 ) * vec2( 0.62, 0.86 ); vec2 e = q - vec2( 0.31, 0.43 ) + 0.05; if ( length( max( e, 0.0 ) ) > 0.05 ) discard;
          vec3 n = normalize( n_ ); bool face = gl_FrontFacing; if ( ! face ) n = -n;
          vec3 c = texture2D( map, vec2( ( id + 0.055 + u.x * 0.89 ) / 8.0, u.y ) ).rgb;
          if ( ! face ) { vec2 g = fract( ( mat2( 0.707, -0.707, 0.707, 0.707 ) * ( u * vec2( 0.62, 0.86 ) ) ) * 16.0 ) - 0.5; float rim = step( max( e.x, e.y ), 0.018 ); c = mix( vec3( 0.9, 0.87, 0.8 ), mix( vec3( 0.46, 0.015, 0.03 ), vec3( 0.85, 0.62, 0.30 ), smoothstep( 0.10, 0.05, abs( abs( g.x ) + abs( g.y ) - 0.36 ) ) ), rim ); }
          // the signs light them from the street, the car from this side
          vec3 light = vec3( 0.16 ) + vec3( 1.0, 0.35, 0.40 ) * max( n.x, 0.0 ) * 0.8 + vec3( 0.25, 0.75, 1.0 ) * max( -n.x, 0.0 ) * 0.7 + vec3( 1.0, 0.85, 0.6 ) * max( -n.z, 0.0 ) * 0.42 + vec3( 1.0, 0.7, 0.3 ) * max( n.y, 0.0 ) * 0.4;
          gl_FragColor = vec4( c * light * exp( -far * 0.05 ), 1.0 ); }`,
    }))
    return m
  }

  private trips() {
    const N = 40, strip = new THREE.PlaneGeometry(1, 1, N, 1).translate(0.5, 0, 0)
    return new THREE.Mesh(many(strip, 190, 21), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: this.time },
      vertexShader: `uniform float t; attribute vec4 r; varying float k, side, on; varying vec3 c;
        vec3 at( float s, float x, float len, float high ) { return vec3( x + ( s - 0.5 ) * len, -0.55 + high * 4.0 * s * ( 1.0 - s ), 1.8 + r.w * 8.5 ); }
        void main() { k = position.x; side = position.y * 2.0;
          float dir = r.y > 0.5 ? 1.0 : -1.0, len = ( 2.2 + 7.0 * r.z ) * dir, high = 0.7 + abs( len ) * ( 0.22 + 0.22 * r.x ), x = mod( r.x * 53.0 + t * 1.5, 30.0 ) - 15.0;
          vec3 p = at( k, x, len, high ), d = normalize( at( k + 0.01, x, len, high ) - p ); p += vec3( -d.y, d.x, 0.0 ) * position.y * 0.05;
          float head = fract( t * ( 0.30 + 0.25 * r.z ) + r.x * 13.0 ) * 1.7; on = exp( -max( 0.0, head - k ) * 5.5 ) * step( k, head ) + 0.045;
          on += 2.2 * smoothstep( 0.03, 0.0, abs( head - k ) ); c = r.z > 0.86 ? vec3( 0.65, 0.85, 1.0 ) : vec3( 1.0, 0.62, 0.10 );
          on *= smoothstep( 0.0, 1.2, t ) * ( 1.0 - 0.07 * r.w * 8.5 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }`,
      fragmentShader: 'varying float k, side, on; varying vec3 c; void main() { float a = exp( -side * side * 5.0 ); gl_FragColor = vec4( mix( c, vec3( 1.0 ), 0.35 * a * min( on, 1.0 ) ) * a * on * 1.25, 1.0 ); }',
    }))
  }
}
