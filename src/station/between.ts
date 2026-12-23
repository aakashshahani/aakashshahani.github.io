import * as THREE from 'three'
import type { Engine } from './engine'
import { sign } from './signs'
import { Omens } from './omens'
import { Storm } from './storm'

/**
 * What passes the train's windows between stations. Trains to the Island cross under Victoria
 * Harbour, so the water is there, with the city's light coming down through it and the harbour's
 * pink dolphins. The last stop is on the open sea, in a typhoon. Trains into Kowloon run under Nathan Road, so its shops, flats and old neon signs go by.
 */

const NOISE = `
  float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }`

/** A dolphin: a tapering body, beak, fins and flukes, that swims by bending. */
function dolphin(time: { value: number }, phase: number) {
  const pts: number[] = [], idx: number[] = [], N = 72, M = 24
  const shape = new THREE.SplineCurve([[0, 0.012], [0.025, 0.036], [0.075, 0.046], [0.115, 0.066], [0.155, 0.118], [0.22, 0.168], [0.33, 0.215], [0.45, 0.232], [0.58, 0.205], [0.72, 0.138], [0.85, 0.072], [0.95, 0.036], [1, 0.02]].map(([a, b]) => new THREE.Vector2(a, b)))
  const table = shape.getPoints(240)
  const girth = (u: number) => { const i = Math.max(1, table.findIndex((q) => q.x >= u - 1e-6)), a = table[i - 1], b = table[i]; return a.y + ((b.y - a.y) * (u - a.x)) / Math.max(1e-6, b.x - a.x) }
  for (let i = 0; i <= N; i++) { const u = i / N, r = girth(u); for (let j = 0; j <= M; j++) { const a = (j / M) * Math.PI * 2; pts.push(1.25 - u * 2.5, Math.cos(a) * r * 1.02 - 0.055 * Math.max(0, 1 - u / 0.2) ** 0.7, Math.sin(a) * r * 0.86) } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
  const fin = (v: [number, number, number][]) => { const s = pts.length / 3; for (const p of v) pts.push(...p); for (let i = 1; i < v.length - 1; i++) idx.push(s, s + i, s + i + 1) }
  fin([[0.18, 0.2, 0], [-0.02, 0.36, 0], [-0.2, 0.44, 0], [-0.19, 0.3, 0], [-0.16, 0.18, 0]])
  for (const s of [-1, 1]) { fin([[0.55, -0.12, s * 0.16], [0.36, -0.26, s * 0.4], [0.2, -0.32, s * 0.5], [0.25, -0.2, s * 0.3], [0.3, -0.12, s * 0.17]]); fin([[-1.12, 0, 0], [-1.3, 0, s * 0.2], [-1.44, 0, s * 0.42], [-1.36, 0, s * 0.18], [-1.28, 0, 0]]) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); g.computeVertexNormals()
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { t: time, ph: { value: phase } },
    vertexShader: `uniform float t, ph; varying vec3 n_; varying vec3 w; varying vec3 o; void main() { vec3 p = position; o = position; float b = smoothstep( 0.7, -1.4, p.x ); p.y += sin( t * 5.2 + ph + p.x * 1.7 ) * 0.17 * b * b + sin( t * 5.2 + ph + 2.2 ) * 0.03; n_ = normalize( mat3( modelMatrix ) * normal ); w = ( modelMatrix * vec4( p, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`,
    fragmentShader: `uniform float t; varying vec3 n_; varying vec3 w; varying vec3 o; ${NOISE}
      void main() { vec3 m = normalize( n_ ); if ( ! gl_FrontFacing ) m = -m; float up = m.y * 0.5 + 0.5;
        float ca = pow( n( w.xy * 1.6 + vec2( t * 0.7, t * 0.4 ) ) * n( w.xz * 1.9 - t * 0.5 ) * 2.4, 2.0 );
        vec3 skin = mix( vec3( 1.0, 0.50, 0.54 ), vec3( 0.88, 0.34, 0.42 ), n( o.xy * 5.0 ) );
        vec3 c = skin * ( vec3( 0.03, 0.10, 0.12 ) + vec3( 0.32, 0.55, 0.58 ) * up * up + vec3( 0.7, 0.95, 0.9 ) * ca * up );
        float eye = smoothstep( 0.024, 0.014, distance( o.xy, vec2( 0.76, -0.035 ) ) ); c *= 1.0 - eye;
        c += vec3( 0.75, 0.86, 0.9 ) * 0.25 * pow( clamp( 1.0 - abs( dot( m, normalize( cameraPosition - w ) ) ), 0.0, 1.0 ), 3.0 );
        float d = distance( cameraPosition, w ); c = mix( vec3( 0.006, 0.035, 0.045 ), c, exp( -d * 0.115 ) ); gl_FragColor = vec4( c, 1.0 ); }`,
  }))
}

export class Between {
  root = new THREE.Group()
  sea = new THREE.Group()
  neon = new THREE.Group()
  storm = new Storm(NOISE)
  private time = { value: 0 }
  private pod: { m: THREE.Mesh; y: number; z: number; k: number }[] = []
  private signs: { m: THREE.Object3D; v: number }[] = []
  private hull!: THREE.Mesh
  omens: Omens
  lamp = new THREE.PointLight('#5fd0d8', 0, 9, 1.4)
  speed = 0
  on = false
  private e: Engine

  constructor(e: Engine) {
    this.e = e
    this.water()
    this.street()
    this.lamp.position.set(0, 2.0, 1.2)
    e.platform.add(this.lamp)
    this.omens = new Omens(this.time)
    this.root.add(this.sea, this.neon, this.storm.root, this.omens.root)
    this.root.visible = false
    e.scene.add(this.root)
  }

  private water() {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(70, 26), new THREE.ShaderMaterial({
      uniforms: { t: this.time },
      vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform float t; varying vec3 p; ${NOISE}
        void main() {
          float up = clamp( ( p.y + 5.0 ) / 15.0, 0.0, 1.0 );
          vec3 c = mix( vec3( 0.002, 0.012, 0.020 ), vec3( 0.012, 0.115, 0.135 ), up * up );
          // shafts of light, leaning, each in the colour of the sign above it
          float x = p.x + ( 10.0 - p.y ) * 0.32 + t * 1.1;
          float s = pow( n( vec2( x * 0.42, t * 0.10 ) ), 2.6 ) * 1.6 + pow( n( vec2( x * 1.25 + 9.0, t * 0.17 ) ), 3.6 );
          vec3 tone = 0.5 + 0.5 * cos( vec3( 0.0, 2.1, 4.2 ) + n( vec2( x * 0.13, 3.0 ) ) * 9.0 );
          c += mix( vec3( 0.32, 0.72, 0.70 ), tone, 0.62 ) * s * up * up * 0.42;
          // the city on the surface, seen from underneath, broken by the swell
          float y = p.y - 7.2; vec2 q = vec2( ( p.x + t * 1.1 ) / ( 0.5 + y * 0.12 ), 9.0 / ( 0.4 + abs( y ) ) );
          q += vec2( n( q * 1.7 + t * 0.8 ), n( q.yx * 1.3 - t * 0.6 ) ) * 1.5;
          float lit = smoothstep( 0.70, 0.94, n( q * vec2( 1.1, 2.2 ) ) ) * smoothstep( 0.0, 1.4, y );
          c += ( 0.45 + 0.55 * cos( vec3( 0.0, 2.1, 4.2 ) + n( q * 0.4 ) * 8.0 ) ) * lit * 1.7;
          gl_FragColor = vec4( c, 1.0 );
        }`,
    }))
    back.position.set(0, 2, 15); back.rotation.y = Math.PI
    this.sea.add(back)
    // drifting specks and bubbles, quick because the train is
    const N = 900, a = new Float32Array(N * 3), r = new Float32Array(N)
    for (let i = 0; i < N; i++) { a.set([(Math.random() - 0.5) * 40, -3 + Math.random() * 10, 0.7 + Math.random() ** 1.4 * 11], i * 3); r[i] = Math.random() }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)).setAttribute('r', new THREE.BufferAttribute(r, 1))
    const specks = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.time },
      vertexShader: 'uniform float t; attribute float r; varying float k; void main() { vec3 p = position; p.x = mod( p.x + t * ( 2.6 + r ) + 20.0, 40.0 ) - 20.0; p.y += sin( t * ( 0.5 + r ) + r * 40.0 ) * 0.25; vec4 v = modelViewMatrix * vec4( p, 1.0 ); k = 0.25 + 0.75 * r; gl_PointSize = ( 5.0 + 22.0 * r * r * r ) / -v.z * 3.0; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying float k; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; float a = k > 0.86 ? smoothstep( 1.0, 0.86, d ) * smoothstep( 0.5, 0.95, d ) + 0.6 * smoothstep( 0.25, 0.0, distance( gl_PointCoord, vec2( 0.35 ) ) ) : exp( -d * d * 5.0 ); gl_FragColor = vec4( vec3( 0.45, 0.85, 0.85 ) * a * k * 0.34, 1.0 ); }',
    }))
    specks.frustumCulled = false
    this.sea.add(specks)
    for (const [y, z, k, s] of [[1.55, 4.4, 0, 1.0], [2.2, 6.2, 2.1, 1.0], [0.9, 7.4, 4.0, 0.9], [2.7, 9.0, 5.2, 1.0]]) {
      const m = dolphin(this.time, k)
      m.scale.setScalar(s); m.frustumCulled = false
      this.sea.add(m); this.pod.push({ m, y, z, k })
    }
    // a ferry's hull going over
    this.hull = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12).scale(7, 0.9, 1.9), new THREE.MeshBasicMaterial({ color: '#010507' }))
    this.hull.position.set(-20, 7.4, 9.5)
    this.sea.add(this.hull)
  }

  private street() {
    // the shops' name boards, all in one strip
    const SHOPS: [string, string, string][] = [['茶餐廳', '#0d6b45', '#fff6d8'], ['金行', '#a3121a', '#ffd76a'], ['藥房', '#f2f4f2', '#c3161c'], ['燒臘飯店', '#f0b21c', '#a3121a'], ['鐘錶', '#10141c', '#f1ead6'], ['海鮮酒家', '#8e1016', '#ffe7a6'], ['麵家', '#f6efdc', '#1b1b1b'], ['涼茶', '#1d5b3a', '#f7e7a8']]
    const boards = sign(4096, 128, (c) => SHOPS.forEach(([w, bg, ink], i) => {
      c.fillStyle = bg; c.fillRect(i * 512, 0, 512, 128)
      c.font = '700 88px "StationSong", serif'; c.fillStyle = ink; c.textAlign = 'center'
      ;[...w].forEach((ch, j) => c.fillText(ch, i * 512 + 256 + (j - (w.length - 1) / 2) * 104, 96))
    }))
    // old shophouses: open shops at the bottom, flats above, the wet road giving it all back
    const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 30), new THREE.ShaderMaterial({
      uniforms: { t: this.time, boards: { value: boards } },
      vertexShader: 'varying vec3 w; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
      fragmentShader: `uniform float t; uniform sampler2D boards; varying vec3 w; ${NOISE}
        float in_( float v, float a, float b, float s ) { return smoothstep( a - s, a + s, v ) * smoothstep( b + s, b - s, v ); }
        float cap( vec2 p, vec2 a, vec2 b, float r ) { vec2 d = b - a; return length( p - a - d * clamp( dot( p - a, d ) / dot( d, d ), 0.0, 1.0 ) ) - r; }
        vec3 hue( float k ) { return 0.5 + 0.5 * cos( vec3( 0.0, 2.1, 4.2 ) + k ); }
        vec3 shop( vec2 q, vec3 rd, float id ) {
          // look into a real depth of room: which wall does the eye meet first
          vec3 size = vec3( 3.4, 2.5, 4.2 ), o = vec3( q, 0.0 );
          float tz = size.z / rd.z, tx = ( ( rd.x > 0.0 ? size.x : 0.0 ) - o.x ) / ( abs( rd.x ) < 1e-4 ? 1e-4 : rd.x ), ty = ( ( rd.y > 0.0 ? size.y : 0.0 ) - o.y ) / ( abs( rd.y ) < 1e-4 ? 1e-4 : rd.y );
          float d = min( tz, min( tx, ty ) ); vec3 e = o + rd * d;
          vec3 tone = mix( vec3( 1.0, 0.74, 0.42 ), vec3( 0.86, 0.95, 0.92 ), step( 0.6, h( vec2( id, 4.0 ) ) ) );
          vec3 c = tone * 0.20;
          if ( d == ty ) c = rd.y > 0.0 ? tone * ( 0.22 + 2.2 * in_( fract( e.x / 1.7 ), 0.44, 0.56, 0.02 ) * in_( fract( e.z / 1.4 ), 0.12, 0.88, 0.02 ) ) : tone * 0.10;
          else {
            // shelves of goods on the walls
            vec2 s = d == tz ? e.xy : e.zy; vec2 g = vec2( s.x / 0.16, s.y / 0.42 ); float r = h( floor( g ) + id );
            float good = in_( fract( g.x ), 0.10, 0.90, 0.06 ) * smoothstep( 0.35 + 0.5 * r, 0.30 + 0.5 * r, fract( g.y ) ) * step( 0.25, s.y ) * step( s.y, 2.1 );
            c = mix( c, tone * ( 0.015 + 0.42 * mix( mix( vec3( 0.62, 0.40, 0.18 ), vec3( 0.55, 0.12, 0.08 ), step( 0.55, r ) ), mix( vec3( 0.75, 0.70, 0.58 ), hue( r * 30.0 ) * 0.6, 0.35 ), step( 0.42, fract( r * 7.7 ) ) ) * ( 0.25 + 0.75 * h( vec2( r, 2.0 ) ) ) ), good * 0.92 );
            c *= 0.45 + 0.55 * smoothstep( 0.0, 2.3, e.y );
          }
          // the counter
          c = mix( c, tone * 0.10, in_( q.x + rd.x / rd.z * 1.4, 0.5, 2.3, 0.03 ) * step( q.y + rd.y / rd.z * 1.4, 0.95 ) );
          return c * 0.72 * ( 1.0 - 0.10 * min( d, 7.0 ) );
        }
        vec3 city( vec2 q, vec3 rd ) {
          float sid = floor( q.x / 3.75 ), sx = q.x - sid * 3.75, bid = floor( sid / 2.0 ), r = h( vec2( bid, 1.7 ) );
          // light thrown on the walls by the signs
          vec3 spill = mix( vec3( 0.62, 0.55, 0.50 ), hue( n( vec2( q.x * 0.16, 2.0 ) ) * 14.0 ), 0.42 ) * ( 0.35 + n( vec2( q.x * 0.5, q.y * 0.4 ) ) );
          float dirt = 0.55 + 0.45 * n( vec2( q.x * 2.6, q.y * 0.35 ) ) * n( q * 5.0 + 3.0 );
          vec3 wall = mix( vec3( 0.42, 0.40, 0.35 ), mix( vec3( 0.36, 0.46, 0.42 ), vec3( 0.55, 0.38, 0.32 ), step( 0.6, r ) ), step( 0.3, r ) ) * dirt;
          vec3 c = wall * ( vec3( 0.018, 0.017, 0.022 ) + spill * 0.075 * exp( -abs( q.y - 3.6 ) * 0.16 ) );
          if ( q.y < 3.25 ) {
            float k = h( vec2( sid, 9.1 ) ), open = step( 0.22, k );
            float hole = in_( sx, 0.18, 3.57, 0.015 ) * step( q.y, 2.5 );
            float rib = 0.6 + 0.4 * sin( q.y * 62.0 );
            vec3 inside = open > 0.5 ? shop( vec2( sx - 0.18, q.y ), rd, sid ) : vec3( 0.045, 0.047, 0.052 ) * rib + spill * 0.03 * rib;
            c = mix( c, inside, hole );
            float board = in_( sx, 0.06, 3.69, 0.015 ) * in_( q.y, 2.56, 3.22, 0.012 );
            vec2 uv = vec2( ( mod( sid * 3.0, 8.0 ) + clamp( 1.0 - ( sx - 0.06 ) / 3.63, 0.01, 0.99 ) ) / 8.0, clamp( ( q.y - 2.56 ) / 0.66, 0.0, 1.0 ) );
            c = mix( c, textureLod( boards, uv, 0.0 ).rgb * ( open > 0.5 ? 0.62 : 0.10 ), board );
          } else {
            float y = q.y - 3.25, f = floor( y / 2.9 ), fy = y - f * 2.9, col = floor( q.x / 1.875 ), fx = q.x - col * 1.875, k = h( vec2( col, f + 20.0 ) );
            // floor slabs stick out and shade what is under them
            c *= 1.0 - 0.55 * smoothstep( 2.35, 2.8, fy ); c = mix( c, wall * ( 0.03 + spill * 0.11 ), in_( fy, 2.76, 2.9, 0.012 ) );
            float win = in_( fx, 0.26, 1.62, 0.012 ) * in_( fy, 0.95, 2.3, 0.012 );
            vec3 glow = k > 0.80 ? vec3( 0.30, 0.42, 0.62 ) * ( 0.75 + 0.25 * sin( t * 9.0 + k * 90.0 ) ) : k > 0.62 ? vec3( 0.72, 0.90, 0.86 ) : vec3( 1.0, 0.70, 0.36 );
            float cur = 0.45 + 0.55 * smoothstep( 0.2, 0.9, abs( fract( fx * 5.0 + k * 3.0 ) - 0.5 ) * 2.0 );
            float drawn = step( fx, 0.26 + 1.36 * fract( k * 7.3 ) );
            vec3 pane = k > 0.40 ? glow * mix( 0.34 + 0.25 * smoothstep( 0.95, 2.3, fy ), 0.24 * cur, drawn ) : vec3( 0.008, 0.010, 0.014 ) + spill * 0.02;
            // frames and the iron grille
            float bar = max( in_( fx, 0.92, 0.97, 0.008 ), in_( fy, 1.92, 1.96, 0.008 ) ); bar = max( bar, step( 0.5, fract( k * 13.0 ) ) * in_( fract( fx * 7.0 ), 0.44, 0.56, 0.04 ) * 0.7 );
            c = mix( c, pane * ( 1.0 - 0.85 * bar ), win );
            // an air conditioner under every other window, and the damp it leaves
            float ac = step( 0.45, fract( k * 5.1 ) ); vec2 a = vec2( fx - 0.62, fy - 0.58 );
            c *= 1.0 - 0.45 * ac * in_( a.x, -0.12, 0.14, 0.1 ) * step( a.y, -0.2 );
            float unit = ac * in_( a.x, -0.36, 0.36, 0.01 ) * in_( a.y, -0.22, 0.22, 0.01 );
            c = mix( c, ( vec3( 0.05 ) + spill * 0.13 ) * ( 0.65 + 0.8 * a.y ) * ( 1.0 - 0.6 * smoothstep( 0.18, 0.16, length( a - vec2( 0.1, 0.0 ) ) ) * ( 0.6 + 0.4 * step( 0.5, fract( length( a - vec2( 0.1, 0.0 ) ) * 28.0 ) ) ) ), unit );
          }
          // people on the pavement, out of focus and dark against the shops
          for ( int i = 0; i < 2; i ++ ) {
            float dir = i == 0 ? 1.0 : -1.0, X = q.x + dir * t * 1.15 + float( i ) * 31.4, id = floor( X / 1.5 ), r2 = h( vec2( id, 5.0 + float( i ) ) );
            if ( r2 > 0.42 ) continue;
            float s = 0.88 + 0.2 * h( vec2( id, 8.0 ) ), st = sin( t * 5.6 + r2 * 60.0 ), wide = 0.8 + 0.5 * h( vec2( id, 12.0 ) );
            vec2 u = vec2( ( X - ( id + 0.5 ) * 1.5 - 0.35 * ( h( vec2( id, 14.0 ) ) - 0.5 ) ) * dir, q.y ) / s;
            float d = cap( u, vec2( 0.0, 0.92 ), vec2( -0.03, 1.32 ), 0.145 * wide ), coat = cap( u, vec2( 0.0, 0.95 ), vec2( 0.0, 0.62 ), 0.13 * wide );
            d = min( d, mix( d, coat, step( 0.2, r2 ) ) );
            vec2 kn = vec2( -0.05 + st * 0.13, 0.48 ), kf = vec2( -0.05 - st * 0.13, 0.48 );
            d = min( d, min( cap( u, vec2( 0.0, 0.86 ), kn, 0.08 ), cap( u, kn, vec2( st * 0.24 + 0.05, 0.05 ), 0.055 ) ) );
            d = min( d, min( cap( u, vec2( 0.0, 0.86 ), kf, 0.08 ), cap( u, kf, vec2( -st * 0.24 + 0.05, 0.05 ), 0.055 ) ) );
            d = min( d, min( cap( u, vec2( -0.02, 1.32 ), vec2( -0.05 - st * 0.12, 1.02 ), 0.05 ), cap( u, vec2( -0.05 - st * 0.12, 1.02 ), vec2( 0.06 - st * 0.17, 0.80 ), 0.042 ) ) );
            d = min( d, length( ( u - vec2( -0.045, 1.585 ) ) * vec2( 1.08, 0.88 ) ) - 0.098 );
            d = min( d, cap( u, vec2( -0.03, 1.40 ), vec2( -0.04, 1.52 ), 0.055 ) );
            if ( r2 > 0.3 ) d = min( d, cap( u, vec2( 0.05 - st * 0.17, 0.62 ), vec2( 0.05 - st * 0.17, 0.48 ), 0.10 ) );
            vec3 cloth = mix( vec3( 0.007, 0.007, 0.009 ), mix( vec3( 0.7 ), hue( r2 * 70.0 ), 0.3 ) * 0.05 * fract( r2 * 23.0 ), 0.8 * step( 0.9, u.y ) * step( u.y, 1.45 ) );
            c = mix( c, cloth, smoothstep( 0.055, -0.045, d ) );
          }
          return c;
        }
        void main() {
          vec3 rd = normalize( w - cameraPosition ); vec2 q = vec2( w.x - t * 3.1, w.y + 0.9 ); vec3 c;
          if ( q.y > 0.0 ) c = city( q, rd );
          else {
            // the road is wet: the street again, upside down, pulled long by the ripples
            float y = -q.y; vec2 j = vec2( n( vec2( q.x * 2.2, y * 9.0 ) ) - 0.5, n( vec2( q.x * 1.3 + 7.0, y * 6.0 ) ) - 0.5 ) * ( 0.10 + y * 0.16 ); rd.y = abs( rd.y );
            c = ( city( vec2( q.x + j.x, y * 0.9 + abs( j.y ) * 1.4 ), rd ) + city( vec2( q.x - j.x, y * 1.15 + abs( j.y ) * 3.0 ), rd ) ) * 0.24;
            c *= 0.35 + 0.65 * smoothstep( 0.25, 0.75, n( vec2( q.x * 0.6, y * 2.4 ) ) ); c += vec3( 0.006, 0.006, 0.008 );
            c = mix( vec3( 0.03, 0.03, 0.032 ), c, smoothstep( 0.0, 0.10, y ) );
          }
          gl_FragColor = vec4( max( c, 0.0 ), 1.0 );
        }`,
    }))
    back.position.set(0, 5, 11.6); back.rotation.y = Math.PI
    this.neon.add(back)
    const WORDS: [string, string, string, boolean][] = [['大押', '#ff3b30', '#34ff9a', true], ['麻雀', '#ff4fa3', '#ffd23a', true], ['冰室', '#43c7ff', '#ff5a4a', false], ['海鮮酒家', '#ff3b30', '#ffd23a', true], ['金行', '#ffc52e', '#ff3b30', false], ['茶餐廳', '#34ff9a', '#ff4fa3', true], ['藥房', '#ff3b30', '#43c7ff', false], ['燒臘飯店', '#ff7a1f', '#34ff9a', true], ['夜總會', '#c86bff', '#ff4fa3', true], ['涼茶', '#34ff9a', '#ffd23a', false], ['麵家', '#ffd23a', '#ff3b30', false], ['旅館', '#43c7ff', '#ffffff', true], ['理髮', '#ff5a7a', '#43c7ff', false], ['鐘錶', '#ffc52e', '#43c7ff', true]]
    WORDS.forEach(([w, c1, c2, tall], i) => {
      const n = w.length, W = tall ? 256 : 200 * n + 70, H = tall ? 205 * n + 70 : 270
      const t = sign(W, H, (c) => {
        c.fillStyle = '#040304'; c.fillRect(0, 0, W, H)
        c.lineJoin = c.lineCap = 'round'
        const tube = (draw: () => void, color: string, k: number) => {
          c.globalCompositeOperation = 'lighter'
          for (const [lw, blur, al] of [[k * 2.4, 34, 0.35], [k * 1.2, 16, 0.6]]) { c.lineWidth = lw; c.shadowBlur = blur; c.shadowColor = color; c.globalAlpha = al; c.strokeStyle = color; draw() }
          c.shadowBlur = 0; c.globalAlpha = 0.95; c.lineWidth = k * 0.5; c.strokeStyle = '#fff'; draw()
          c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'
        }
        tube(() => { c.beginPath(); c.roundRect(16, 16, W - 32, H - 32, 26); c.stroke() }, c2, 7)
        c.font = '700 168px "StationSong", serif'; c.textAlign = 'center'
        tube(() => { [...w].forEach((ch, j) => c.strokeText(ch, tall ? W / 2 : 135 + j * 200, tall ? 190 + j * 205 : 195)) }, c1, 6)
      })
      const k = 0.0062, m = new THREE.Mesh(new THREE.PlaneGeometry(W * k, H * k), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.5, 1.5, 1.5), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }))
      const z = 3 + ((i * 5) % 7) * 1.25
      m.position.set(-20 + i * 3.05, 1.25 + ((i * 3) % 5) * 0.62, z)
      m.rotation.y = Math.PI
      const low = m.clone(); low.scale.y = -1; low.position.y = -1.8 - m.position.y; (low.material as THREE.Material) = (m.material as THREE.MeshBasicMaterial).clone(); (low.material as THREE.MeshBasicMaterial).color.setScalar(0.22)
      this.neon.add(m, low)
      this.signs.push({ m, v: 3.1 }, { m: low, v: 3.1 })
    })
  }

  /** Hide the platform and let the other place in. */
  show(what: 'sea' | 'neon' | 'storm' | null, to = '') {
    this.omens.show(what && to)
    this.on = !!what
    this.root.visible = !!what
    this.sea.visible = what === 'sea'
    this.neon.visible = what === 'neon'
    this.storm.root.visible = what === 'storm'
    if (what === 'storm') this.storm.start()
    for (const c of this.e.platform.children) if (c !== this.e.train && c !== this.lamp && c.name !== 'man') c.visible = !what
    this.time.value = 0
    if (!what) this.lamp.intensity = 0
  }

  step(dt: number) {
    if (!this.on) return
    this.time.value += dt
    const t = this.time.value
    if (this.storm.root.visible) this.storm.step(dt, this.lamp)
    else if (this.sea.visible) {
      this.pod.forEach(({ m, y, z, k }, i) => {
        const come = 1 - Math.exp(-Math.max(0, t - 0.3 - i * 0.3) * 1.3)
        m.position.set(-8 + come * (9.3 + [0, 1.9, -1.6, 1.2][i]) + Math.sin(t * 0.55 + k) * 0.9, y + Math.sin(t * 1.05 + k) * 0.32, z)
        m.rotation.z = Math.cos(t * 1.05 + k) * 0.2
        m.rotation.y = 0.1 * Math.sin(t * 0.4 + k)
      })
      this.hull.position.x = -24 + t * 4
      this.lamp.color.set('#58c9cf'); this.lamp.intensity = 9 + Math.sin(t * 2.3) * 2.6 + Math.sin(t * 5.1) * 1.4
    } else {
      for (const s of this.signs) { s.m.position.x += s.v * dt; if (s.m.position.x > 21) s.m.position.x -= 42.7 }
      const a = ['#ff4d6a', '#ffb13d', '#49c8ff', '#ff4fa3', '#b56bff'], i = (t * 0.8) % 5; this.lamp.color.set(a[Math.floor(i)]).lerp(new THREE.Color(a[(Math.floor(i) + 1) % 5]), THREE.MathUtils.smoothstep(i % 1, 0.3, 0.9)); this.lamp.intensity = 9
    }
  }
}
