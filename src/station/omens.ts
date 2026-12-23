import * as THREE from 'three'
import type { Engine } from './engine'
import { sign } from './signs'

/**
 * On the way to a project the ride starts to turn into it: an order book stands up like a skyline,
 * cards fall past the shops, taxi trips arc over the street, papers drift in the harbour, or the
 * water gets into the train. (For splatforge the picture itself breaks into splats: Engine.splat.)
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
  private flood: THREE.Mesh
  private level = { value: 0 }
  private e: Engine

  constructor(e: Engine, time: { value: number }) {
    this.e = e
    this.time = time
    this.parts.tickforge = this.book()
    this.parts.pokersim = this.cards()
    this.parts.urbanflow = this.trips()
    this.parts.scholarlens = this.papers()
    for (const p of Object.values(this.parts)) { p.visible = false; p.traverse((o) => { o.frustumCulled = false }); this.root.add(p) }
    this.flood = this.water()
  }

  show(id: string | null) {
    for (const [k, p] of Object.entries(this.parts)) p.visible = k === id
    this.flood.visible = id === 'highwater'
    this.level.value = 0
  }
  /** How deep the water in the car is, in metres. */
  fill(v: number) { this.level.value = v; this.flood.position.y = v }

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

  private cards() {
    const faces: [string, string][] = [['A', '♠'], ['K', '♥'], ['Q', '♦'], ['J', '♣'], ['10', '♥'], ['A', '♥'], ['7', '♦'], ['9', '♠']]
    const map = sign(2048, 320, (c) => faces.forEach(([v, s], i) => {
      const x = i * 256 + 14, red = s === '♥' || s === '♦'
      c.fillStyle = '#000'; c.fillRect(i * 256, 0, 256, 320)
      c.fillStyle = '#f7f4ec'; c.beginPath(); c.roundRect(x, 2, 228, 316, 20); c.fill()
      c.fillStyle = red ? '#c4121d' : '#15161a'; c.textAlign = 'center'
      c.font = '700 60px "StationSans", sans-serif'; c.fillText(v, x + 40, 62)
      c.font = '46px "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols2", serif'; c.fillText(s + '\uFE0E', x + 40, 112)
      c.font = '150px "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols2", serif'; c.fillText(s + '\uFE0E', x + 122, 232)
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

  /** Pages under water. A thread joins two that say the opposite (red) or the same (green). */
  private papers() {
    const PAIRS = 30, map = sign(512, 704, (c) => {
      c.fillStyle = '#f6f3ea'; c.fillRect(0, 0, 512, 704); c.fillStyle = '#2a2d33'
      c.fillRect(96, 48, 320, 17); c.fillRect(150, 76, 212, 13)
      let s = 3; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
      for (const x of [44, 268]) for (let y = 122; y < 664; y += 13) {
        if (x === 44 && y > 430 && y < 570) continue
        if (r() < 0.07) continue
        c.globalAlpha = 0.62
        for (let q = x; q < x + 200;) { const w = 8 + r() * 30; c.fillRect(q, y, Math.min(w, x + 200 - q), 5); q += w + 6 }
      }
      c.globalAlpha = 1; c.strokeStyle = '#2a2d33'; c.lineWidth = 2.5; c.strokeRect(50, 442, 186, 116)
      c.beginPath(); for (let i = 0; i < 24; i++) c.lineTo(56 + i * 7.6, 542 - 82 * (1 - Math.exp(-i / 6)) + r() * 8); c.stroke()
    })
    const at = `vec3 page( vec4 r ) { float s = 0.95 + r.y * 0.5; return vec3( mod( r.x * 28.0 + t * s, 28.0 ) - 14.0, 0.1 + r.z * 3.1 + 0.16 * sin( t * 0.9 + r.w * 20.0 ), 2.0 + r.w * 6.0 ); }`
    const g = many(new THREE.PlaneGeometry(0.72, 0.99, 8, 10), PAIRS * 2, 33), r = g.getAttribute('r') as THREE.InstancedBufferAttribute
    for (let i = 0; i < PAIRS; i++) { const a = i * 2, b = a + 1; r.setXYZW(b, (r.getX(a) + 0.05 + r.getX(b) * 0.05) % 1, r.getY(a), r.getZ(b), Math.min(1, Math.max(0, r.getW(a) + (r.getW(b) - 0.5) * 0.3))) }
    const kind = new Float32Array(PAIRS * 2).map((_, i) => ((i >> 1) % 3 === 0 ? 1 : 0))
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(kind, 1))
    const sheets = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { t: this.time, map: { value: map } },
      vertexShader: `uniform float t; attribute vec4 r; attribute float kind; varying vec2 u; varying float far, bend; flat varying float same; ${at}
        void main() { u = uv; same = kind; vec3 p = position; float a = sin( p.x * 3.2 + p.y * 2.0 + t * 1.5 + r.w * 30.0 ); p.z += 0.075 * a; bend = a;
          float y = 3.1416 + 0.75 * sin( t * 0.45 + r.w * 40.0 ), z = 0.7 * ( r.z - 0.5 ) + 0.2 * sin( t * 0.6 + r.x * 30.0 );
          p.xy = mat2( cos( z ), sin( z ), -sin( z ), cos( z ) ) * p.xy; p.xz = mat2( cos( y ), sin( y ), -sin( y ), cos( y ) ) * p.xz;
          vec4 v = modelViewMatrix * vec4( p + page( r ), 1.0 ); far = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 u; varying float far, bend; flat varying float same; void main() {
        vec3 c = texture2D( map, u ).rgb; float mark = step( abs( u.y - 0.53 ), 0.036 ) * step( abs( u.x - 0.715 ), 0.205 );
        vec3 ink = same > 0.5 ? vec3( 0.10, 0.95, 0.45 ) : vec3( 1.0, 0.13, 0.10 );
        c = c * vec3( 0.30, 0.62, 0.62 ) * ( 0.62 + 0.24 * bend ); c = mix( c, ink * ( 0.35 + 0.9 * c.g ), mark * 0.85 );
        gl_FragColor = vec4( mix( vec3( 0.004, 0.035, 0.045 ), c, exp( -far * 0.085 ) ), 1.0 ); }`,
    }))
    const line = many(new THREE.PlaneGeometry(1, 1, 30, 1).translate(0.5, 0, 0), PAIRS, 1), a = new Float32Array(PAIRS * 4), b = new Float32Array(PAIRS * 4), k = new Float32Array(PAIRS)
    for (let i = 0; i < PAIRS; i++) { for (let j = 0; j < 4; j++) { a[i * 4 + j] = r.array[i * 8 + j]; b[i * 4 + j] = r.array[i * 8 + 4 + j] } k[i] = kind[i * 2] }
    line.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); line.setAttribute('b', new THREE.InstancedBufferAttribute(b, 4)); line.setAttribute('kind', new THREE.InstancedBufferAttribute(k, 1))
    const threads = new THREE.Mesh(line, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: this.time },
      vertexShader: `uniform float t; attribute vec4 a, b; attribute float kind; varying float k, side, show; flat varying float same; ${at}
        void main() { k = position.x; side = position.y * 2.0; same = kind; vec3 p = page( a ), q = page( b ), d = q - p; show = step( length( d ), 7.0 ) * smoothstep( 0.8, 2.2, t );
          vec3 o = mix( p, q, k ) + vec3( 0.0, -0.45 * 4.0 * k * ( 1.0 - k ) + 0.04 * sin( k * 9.0 + t * 2.0 ), -0.06 ); vec2 e = normalize( vec2( -d.y, d.x ) + 1e-4 );
          o.xy += e * position.y * 0.045; gl_Position = projectionMatrix * modelViewMatrix * vec4( o, 1.0 ); }`,
      fragmentShader: `uniform float t; varying float k, side, show; flat varying float same; void main() { float a = exp( -side * side * 6.0 ), run = exp( -pow( ( fract( k - t * 0.45 ) - 0.5 ) * 9.0, 2.0 ) );
        gl_FragColor = vec4( ( same > 0.5 ? vec3( 0.08, 1.0, 0.45 ) : vec3( 1.0, 0.10, 0.08 ) ) * a * show * ( 0.75 + 2.0 * run ), 1.0 ); }`,
    }))
    return new THREE.Group().add(sheets, threads)
  }

  /** The harbour, inside the car. */
  private water() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 2.72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: this.time, level: this.level },
      vertexShader: 'varying vec3 w; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
      fragmentShader: `uniform float t, level; varying vec3 w; ${HASH}
        float h( vec2 p ) { return h1( p.x * 1.31 + p.y * 57.7 ); }
        float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        float wave( vec2 p ) { return n( p * 2.1 + vec2( t * 0.9, t * 0.35 ) ) * 0.60 + n( p * 5.3 - vec2( t * 1.3, -t * 0.7 ) ) * 0.24 + n( p * 13.0 + t * 1.7 ) * 0.07 + 0.35 * sin( p.x * 1.1 - t * 2.1 ); }
        void main() {
          vec2 p = w.xz; float s = 0.02, a = wave( p ); vec2 g = vec2( wave( p + vec2( s, 0.0 ) ) - a, wave( p + vec2( 0.0, s ) ) - a ) / s;
          vec3 N = normalize( vec3( -g.x * 0.065, 1.0, -g.y * 0.065 ) ), V = normalize( cameraPosition - w ), R = reflect( -V, N );
          // what it mirrors: the windows' light on one side, the dark wall on the other, the ceiling's two strips
          float up = max( R.y, 0.02 ); vec3 hit = w + R * ( 2.29 - w.y ) / up; float side = R.z > 0.0 ? ( -0.05 - w.z ) / R.z : ( w.z + 2.75 ) / -R.z; float y = w.y + R.y * side;
          float bay = abs( fract( ( w.x + R.x * side ) / 6.0 + 0.5 ) - 0.5 ) * 6.0;
          float glass = R.z > 0.0 ? smoothstep( 0.85, 0.95, y ) * smoothstep( 2.0, 1.9, y ) * step( min( abs( bay ), abs( bay - 3.0 ) ), 1.15 ) : 0.0;
          float cz = min( abs( hit.z + 0.85 ), abs( hit.z + 2.35 ) ), strip = y > 2.29 ? smoothstep( 0.16, 0.05, cz ) : 0.0;
          vec3 sky = vec3( 0.006, 0.030, 0.036 ) + vec3( 0.03, 0.22, 0.25 ) * glass + vec3( 0.05, 0.16, 0.18 ) * strip;
          float F = 0.03 + 0.97 * pow( 1.0 - max( dot( N, V ), 0.0 ), 4.0 );
          vec2 cp = p * 5.0 + g * 0.06; float ca = pow( 1.0 - abs( n( cp + t * 0.6 ) - n( cp * 1.27 - t * 0.5 + 9.0 ) ), 14.0 );
          vec3 c = vec3( 0.002, 0.018, 0.022 ) + vec3( 0.02, 0.13, 0.13 ) * ca * 0.5; c = mix( c, sky, F ) + sky * 0.10;
          float wall = min( abs( w.z + 0.05 ), abs( w.z + 2.75 ) ); c += vec3( 0.10, 0.22, 0.22 ) * smoothstep( 0.05, 0.0, wall ) * n( p * 9.0 + t ) * 0.5;
          gl_FragColor = vec4( c, mix( 0.70, 0.95, F ) * smoothstep( 0.0, 0.06, level ) ); }`,
    }))
    m.position.set(0, 0, -1.4)
    m.visible = false
    m.renderOrder = 8
    this.e.train.add(m)
    this.e.floor.push(m)
    return m
  }
}
