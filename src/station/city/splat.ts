import * as THREE from 'three'
import { sky } from './light'

/**
 * A real vehicle on the square: the truck splatforge learned from 219 photographs, cut out of its scene
 * (station/city/truck.py) and drawn here as what it is, some 286,000 soft ellipsoids laid over one another
 * from back to front. A worker keeps them in order as the camera moves.
 */

const WIDE = 1536
const VERT = `
  uniform highp sampler2D uData; uniform vec2 uPix; uniform vec3 uLit; uniform float uSize; in float idx; out vec2 q; out vec4 c;
  vec4 at( int i ) { return texelFetch( uData, ivec2( i % ${WIDE}, i / ${WIDE} ), 0 ); }
  void main() {
    int i = int( idx ) * 3; vec4 a = at( i ), b = at( i + 1 ), d = at( i + 2 ); gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
    vec4 v = modelViewMatrix * vec4( a.xyz, 1.0 ); if ( v.z > -0.12 ) return;
    mat3 S = mat3( a.w, b.x, b.y, b.x, b.z, b.w, b.y, b.w, d.x ), W = mat3( modelViewMatrix ), V = W * S * transpose( W ) * uSize;
    // the ellipsoid as an ellipse on the picture, in pixels
    vec2 f = vec2( projectionMatrix[0][0], projectionMatrix[1][1] ) * uPix * 0.5; float z = -v.z; vec3 jx = vec3( f.x / z, 0.0, f.x * v.x / ( z * z ) ), jy = vec3( 0.0, f.y / z, f.y * v.y / ( z * z ) );
    float xx = dot( jx, V * jx ) + 0.25, xy = dot( jx, V * jy ), yy = dot( jy, V * jy ) + 0.25, m = ( xx + yy ) * 0.5, r = sqrt( max( ( xx - yy ) * ( xx - yy ) * 0.25 + xy * xy, 0.0 ) );
    vec2 e = abs( xy ) > 1e-5 ? normalize( vec2( xy, m + r - xx ) ) : ( xx >= yy ? vec2( 1.0, 0.0 ) : vec2( 0.0, 1.0 ) ); vec2 s = min( sqrt( vec2( m + r, max( m - r, 0.05 ) ) ), 512.0 );
    q = position.xy * 2.7; vec4 p = projectionMatrix * v; vec2 o = e * q.x * s.x + vec2( -e.y, e.x ) * q.y * s.y;
    c = vec4( floor( d.y / 256.0 ), mod( d.y, 256.0 ), floor( d.z / 256.0 ), mod( d.z, 256.0 ) ) / 255.0; c.rgb = pow( c.rgb, vec3( 2.2 ) ) * uLit;
    gl_Position = vec4( p.xy + o / uPix * 2.0 * p.w, p.z, p.w );
  }`
const FRAG = `in vec2 q; in vec4 c; out vec4 o; void main() { float r = dot( q, q ); if ( r > 7.3 ) discard; float a = c.a * exp( -0.5 * r ); o = vec4( c.rgb * a, a ); }`

/** Far ones first, by counting how many lie at each depth. */
const SORT = `let P; onmessage = ( e ) => { if ( e.data.P ) { P = e.data.P; return } const [ x, y, z ] = e.data.d, n = P.length / 3, D = new Float32Array( n ); let lo = 1e9, hi = -1e9;
  for ( let i = 0; i < n; i++ ) { const v = D[ i ] = P[ i * 3 ] * x + P[ i * 3 + 1 ] * y + P[ i * 3 + 2 ] * z; if ( v < lo ) lo = v; if ( v > hi ) hi = v }
  const B = 65536, c = new Uint32Array( B + 1 ), k = ( B - 1 ) / ( hi - lo || 1 ), K = new Uint16Array( n ); for ( let i = 0; i < n; i++ ) c[ ( K[ i ] = ( ( hi - D[ i ] ) * k ) | 0 ) + 1 ]++; for ( let i = 0; i < B; i++ ) c[ i + 1 ] += c[ i ];
  const o = new Float32Array( n ); for ( let i = 0; i < n; i++ ) o[ c[ K[ i ] ]++ ] = i; postMessage( o, [ o.buffer ] ) }`

export class Truck {
  root = new THREE.Group()
  count = 0
  private mesh: THREE.Mesh | null = null
  private worker: Worker | null = null
  private busy = false
  private from = new THREE.Vector3(9, 9, 9)
  private asked = false
  private uni = { uData: { value: null as THREE.Texture | null }, uPix: { value: new THREE.Vector2() }, uLit: { value: new THREE.Vector3(1, 1, 1) }, uSize: { value: 1 } }
  /** how large each splat is drawn, 1 being the size it was trained to */
  size(k: number) { this.uni.uSize.value = k * k }
  /** round it, slowly */
  shot(time: number, orbit: number, tilt: number) {
    const o = this.root.position, a = 0.75 + time * 0.07 + orbit, r = 6.9
    return { p: [o.x + Math.sin(a) * r, o.y + 2.0 + tilt * 4, o.z + Math.cos(a) * r] as [number, number, number], t: [o.x, o.y + 0.95, o.z] as [number, number, number], fov: 50 }
  }
  private get: (f: string) => Promise<Uint8Array>
  private floor: THREE.Object3D[]
  constructor(get: (f: string) => Promise<Uint8Array>, floor: THREE.Object3D[]) {
    this.get = get; this.floor = floor
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 q; void main() { vec2 a = smoothstep( vec2( 1.0 ), vec2( 0.55, 0.30 ), abs( q ) ); gl_FragColor = vec4( 0.0, 0.0, 0.0, 0.72 * a.x * a.y ); }' }))
    dark.position.y = 0.03; dark.renderOrder = 2; this.root.add(dark)
  }
  private file: Promise<Uint8Array> | null = null
  private idle = 0
  /** The file itself, asked for ahead of time; asked for again if it did not come. */
  private fetch() { return this.file ??= this.get('splat/truck.gz').catch((e) => { this.file = null; throw e }) }
  private async open() {
    const b = await this.fetch(), v = new DataView(b.buffer, b.byteOffset), n = v.getUint32(0, true), lo = [4, 8, 12].map((o) => v.getFloat32(o, true)), hi = [16, 20, 24].map((o) => v.getFloat32(o, true))
    let o = 28; const col = (k: number) => { const c = b.subarray(o + k * n, o + (k + 1) * n); return c }
    const xyz = [0, 1, 2, 3, 4, 5].map(col); o += 6 * n; const rot = [0, 1, 2, 3].map(col); o += 4 * n; const size = [0, 1, 2].map(col); o += 3 * n; const ink = [0, 1, 2, 3].map(col)
    const P = new Float32Array(n * 3), high = Math.ceil((n * 3) / WIDE), T = new Float32Array(WIDE * high * 4), q = [0, 0, 0, 0], m = new Float64Array(9)
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) P[i * 3 + k] = lo[k] + ((xyz[k][i] | (xyz[k + 3][i] << 8)) / 65535) * (hi[k] - lo[k])
      const w = (rot[0][i] | (rot[1][i] << 8) | (rot[2][i] << 16) | (rot[3][i] << 24)) >>> 0, big = w >>> 30, r = [(w >>> 20) & 1023, (w >>> 10) & 1023, w & 1023].map((t) => (t / 1023 - 0.5) * Math.SQRT2)
      q[big] = Math.sqrt(Math.max(0, 1 - r[0] * r[0] - r[1] * r[1] - r[2] * r[2])); for (let k = 0; k < 3; k++) q[(big + k + 1) % 4] = r[k]
      const [x, y, z, s] = q; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - z * s); m[2] = 2 * (x * z + y * s); m[3] = 2 * (x * y + z * s); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - x * s); m[6] = 2 * (x * z - y * s); m[7] = 2 * (y * z + x * s); m[8] = 1 - 2 * (x * x + y * y)
      const e = [0, 1, 2].map((k) => Math.exp((size[k][i] / 255) * 9 - 9) ** 2), cov = (a: number, c: number) => m[a * 3] * m[c * 3] * e[0] + m[a * 3 + 1] * m[c * 3 + 1] * e[1] + m[a * 3 + 2] * m[c * 3 + 2] * e[2]
      T.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], cov(0, 0), cov(0, 1), cov(0, 2), cov(1, 1), cov(1, 2), cov(2, 2), ink[0][i] * 256 + ink[1][i], ink[2][i] * 256 + ink[3][i], 0], i * 12)
      if (i % 40000 === 39999) await new Promise((r) => setTimeout(r)) // in pieces, so that nobody notices
    }
    const data = new THREE.DataTexture(T, WIDE, high, THREE.RGBAFormat, THREE.FloatType); data.needsUpdate = true; this.uni.uData.value = data
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    const idx = new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i), 1); idx.setUsage(THREE.DynamicDrawUsage); g.setAttribute('idx', idx); g.instanceCount = 0
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))
    mesh.frustumCulled = false; mesh.renderOrder = 4; this.root.add(mesh); this.mesh = mesh; this.count = n
    this.floor.push(mesh) // its order is right for one eye only, so the mirror goes without
    const url = URL.createObjectURL(new Blob([SORT], { type: 'text/javascript' })); this.worker = new Worker(url); URL.revokeObjectURL(url); this.worker.postMessage({ P }, [P.buffer])
    this.worker.onmessage = (ev) => { this.busy = false; (idx.array as Float32Array).set(ev.data); idx.needsUpdate = true; g.instanceCount = n }
  }
  private c = new THREE.Vector3(); private i = new THREE.Matrix4()
  step(cam: THREE.PerspectiveCamera, film: { width: number; height: number }) {
    const d = cam.position.distanceTo(this.root.position)
    if (d < 110 && !this.asked) { this.asked = true; void this.open().catch((e) => { console.warn('the truck did not load', e); setTimeout(() => { this.asked = false }, 5000) }) }
    if (!this.file && ++this.idle > 400) void this.fetch().catch(() => { this.idle = -2000 }) // the city stands and nothing else is loading: so that it is there when it is asked for
    if (!this.mesh) return
    this.mesh.visible = d < 170; this.uni.uPix.value.set(film.width, film.height)
    const k = THREE.MathUtils.smoothstep(sky.uDusk.value, 0, 0.7); this.uni.uLit.value.set(0.92 - 0.36 * k, 0.82 - 0.30 * k, 0.77 - 0.29 * k)
    if (!this.mesh.visible || this.busy || !this.worker) return
    const dir = cam.getWorldDirection(this.c).transformDirection(this.i.copy(this.root.matrixWorld).invert())
    if (dir.distanceToSquared(this.from) < 0.0006) return
    this.from.copy(dir); this.busy = true; this.worker.postMessage({ d: dir.toArray() })
  }
}
