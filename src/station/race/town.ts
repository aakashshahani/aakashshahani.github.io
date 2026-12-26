import * as THREE from 'three'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { ease } from '../engine'
import { orderAt } from '../placing'
import { paint, VIEW } from './shade'
import { thin } from './thin'

/** The city round the circuit: the real middle of Hong Kong and the shore across the water, from the Lands Department's 3D map,
 * in the same files as the city's own blocks (see city/blocks.ts), with only what can be seen from this road. Its light is made
 * here: windows, shops along the pavements, and lines of light up some of the towers. */

interface Part { q: number; nv: number; ni: number; v: [number, number]; i: [number, number] }
interface Entry { id: string; o: [number, number]; s: number; p: number; lo: [number, number, number]; hi: [number, number, number] }
const SY = 560 / 65535, OY = 40

const VERT = `attribute float what; varying vec3 w, from; varying vec2 u; flat varying float dice; varying float even;
  void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; even = max( mod( what, 256.0 ) / 240.0, smoothstep( 26.0, 46.0, w.y ) ); // high up there is nothing but towers
   from = w - cameraPosition; u = uv; dice = floor( what / 256.0 ); ${VIEW} }`
const FRAG = `uniform sampler2D map; varying vec3 w, from; varying vec2 u; flat varying float dice; varying float even;
  vec3 neon( float k ) { return k < 0.24 ? vec3( 1.0, 0.10, 0.34 ) : k < 0.48 ? vec3( 0.10, 0.75, 1.0 ) : k < 0.66 ? vec3( 1.0, 0.62, 0.16 ) : k < 0.84 ? vec3( 0.55, 0.22, 1.0 ) : vec3( 0.20, 1.0, 0.62 ); }
  void main() {
    vec3 n = normalize( cross( dFdx( from ), dFdy( from ) ) + vec3( 0.0, 1e-12, 0.0 ) ); if ( dot( n, from ) > 0.0 ) n = -n; float dist = length( from );
    vec3 a = texture2D( map, u ).rgb; float green = smoothstep( 1.02, 1.10, a.g / max( max( a.r, a.b * 1.1 ), 0.01 ) ) * smoothstep( 0.75, 0.55, even ) * smoothstep( 170.0, 70.0, dist ); float down = smoothstep( 15.0, 7.0, w.y ) * smoothstep( 260.0, 60.0, dist ); a = mix( a, vec3( 0.045, 0.043, 0.050 ), down * ( 0.86 - 0.3 * smoothstep( 0.5, 0.8, even ) ) ); float lum = dot( a, vec3( 0.3, 0.59, 0.11 ) ), wall = smoothstep( 0.55, 0.3, abs( n.y ) ) * smoothstep( 0.40, 0.62, even ), h = max( w.y - 4.0, 0.0 );
    float leaf = smoothstep( 1.03, 1.14, a.g / max( max( a.r, a.b * 1.1 ), 0.01 ) );
    vec3 c = a * ( vec3( 0.050, 0.056, 0.088 ) * ( 0.75 + 0.5 * n.y ) + vec3( 1.0, 0.50, 0.21 ) * ( 0.62 * exp( -h / 9.0 ) * smoothstep( 0.1, 0.6, even + 0.25 ) + 0.07 * exp( -h / 60.0 ) ) * ( 1.0 - 0.75 * leaf ) );
    c *= 1.0 - 0.85 * green; vec3 glow = vec3( 0.0 ); // the scan's trees are crumpled up close: there they are only a dark shape
    if ( wall > 0.0 && leaf < 0.6 ) {
      // the pieces of one wall agree on which way it runs: in steps of five degrees
      float way = floor( atan( n.x, n.z ) * 11.459 + 0.5 ) / 11.459; vec2 side = vec2( cos( way ), -sin( way ) ), g = vec2( dot( w.xz, side ) / 2.9, w.y / 3.5 ), id = floor( g ), q = fract( g ), px = fwidth( g );
      float blur = smoothstep( 0.3, 1.0, max( px.x, px.y ) ), many = exp2( max( 0.0, ceil( log2( max( px.x, px.y ) * 1.6 ) ) ) ); vec2 far = floor( g / many );
      float floor_ = h2( vec2( id.y, dice ) ), on = step( h2( id + dice * 1.7 ), floor_ > 0.86 ? 0.9 : 0.30 ), pane = smoothstep( 0.05, 0.12, q.x ) * smoothstep( 0.95, 0.88, q.x ) * smoothstep( 0.16, 0.24, q.y ) * smoothstep( 0.90, 0.82, q.y );
      float room = 0.45 + 0.8 * smoothstep( 0.2, 0.95, q.y ), some = h2( far + dice * 3.1 );
      float lit = mix( on * pane * room, 0.05 + 1.0 * some * some * some, blur );
      vec3 warm = mix( vec3( 1.0, 0.66, 0.34 ), vec3( 0.72, 0.87, 1.0 ), step( 0.55, h2( vec2( dice, floor_ * 7.0 ) ) ) ) * ( 0.35 + 0.95 * h2( id + 21.0 ) );
      float glass = mix( 0.55, 1.0, smoothstep( 0.30, 0.10, lum ) );
      glow = warm * lit * glass * 0.62 * smoothstep( 7.0, 11.0, w.y ) * wall * ( 1.0 - 0.5 * down );
      // shops along the pavement
      float shop = h2( vec2( floor( g.x / 2.3 ), dice ) ), front = smoothstep( 4.0, 4.6, w.y ) * smoothstep( 8.4, 7.4, w.y ); glow += mix( vec3( 1.0, 0.78, 0.5 ), neon( h1( shop * 91.0 ) ), 0.55 ) * front * step( 0.35, shop ) * ( 0.5 + 0.9 * shop ) * 0.8 * wall * smoothstep( 30.0, 130.0, dist );
      // lines of light up some of the towers, a slow wave running through them
      float k = h1( dice * 13.7 ), tall = smoothstep( 24.0, 34.0, w.y ); if ( k > 0.45 && tall > 0.0 ) {
        float each = k > 0.75 ? 6.0 : 4.0, x = abs( fract( g.x / each ) - 0.5 ) * each * 2.9, wide = max( 0.16, px.x * 2.9 * 0.7 ), line = smoothstep( wide * 1.5, wide * 0.5, x ) * min( 1.0, 0.16 / wide + 0.12 );
        glow += neon( h1( dice * 5.3 ) ) * line * tall * ( 0.55 + 0.45 * sin( w.y * 0.05 - t * 0.9 + dice ) ) * 1.5 * wall;
      }
    }
    c += a * beam( w ) * vec3( 0.9, 0.95, 1.0 ) * 0.8;
    gl_FragColor = vec4( air( c + glow, w ), 1.0 );
  }`

export class Town {
  root = new THREE.Group()
  private list: { box: THREE.Box3; meshes: THREE.Mesh[]; full: THREE.BufferGeometry[]; plain: THREE.BufferGeometry[] }[] = []
  private ktx: KTX2Loader
  private from: string
  constructor(renderer: THREE.WebGLRenderer, from: string) {
    this.from = from
    this.ktx = new KTX2Loader().setTranscoderPath('/station/basis/').setWorkerLimit(Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) >> 1))).detectSupport(renderer)
  }
  async load(done?: (k: number) => void) {
    const [all] = await Promise.all([fetch(`${this.from}/index.json`).then((r) => { if (!r.ok) throw new Error('the city round the circuit did not come'); return r.json() as Promise<Entry[]> }), MeshoptDecoder.ready])
    let k = 0; const queue = [...all]
    await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { for (let e; (e = queue.shift());) { await this.block(e); done?.(++k / all.length) } }))
    this.ktx.dispose()
  }
  private async block(e: Entry) {
    const b = await (await fetch(`${this.from}/${e.id}.hk`)).arrayBuffer(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { parts: Part[] }, meshes: THREE.Mesh[] = [], full: THREE.BufferGeometry[] = [], plain: THREE.BufferGeometry[] = []
    await Promise.all(head.parts.map(async (p) => {
      const map = await this.ktx.loadAsync(`${this.from}/${e.id}_${p.q}.ktx2`); map.anisotropy = 4; map.onUpdate = () => { for (const m of map.mipmaps ?? []) (m as { data: unknown }).data = null }
      const v = new Uint8Array(p.nv * 12), i = new Uint8Array(p.ni * 4)
      MeshoptDecoder.decodeVertexBuffer(v, p.nv, 12, new Uint8Array(b, 4 + n + p.v[0], p.v[1])); MeshoptDecoder.decodeIndexBuffer(i, p.ni, 4, new Uint8Array(b, 4 + n + p.i[0], p.i[1]))
      const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Uint16Array(v.buffer), 6)
      g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('what', new THREE.InterleavedBufferAttribute(ib, 1, 3)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(i.buffer), 1))
      const less = new THREE.BufferGeometry(); for (const k of ['position', 'what', 'uv']) less.setAttribute(k, g.getAttribute(k)); less.setIndex(new THREE.BufferAttribute(thin(new Uint16Array(v.buffer), 6, new Uint32Array(i.buffer), e.s, SY, 4), 1)); full.push(g); plain.push(less)
      const m = new THREE.Mesh(g, paint({ vertex: VERT, fragment: FRAG, uniforms: { map: { value: map } }, more: { side: THREE.DoubleSide } }))
      m.scale.set(e.s, SY, e.s); m.position.set(e.o[0], -OY, e.o[1]); m.frustumCulled = false; m.updateMatrixWorld(); m.matrixAutoUpdate = false; meshes.push(m); this.root.add(m)
    }))
    this.list.push({ box: new THREE.Box3(new THREE.Vector3(...e.lo), new THREE.Vector3(...e.hi)), meshes, full, plain })
  }
  private frustum = new THREE.Frustum(); private m = new THREE.Matrix4(); private inv = new THREE.Matrix4()
  /** What this camera sees of it. The mirror leaves out what is far away and low, and makes do with the plain version, as does whatever is far off. */
  see(cam: THREE.Camera, mirror: boolean) {
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, this.inv.copy(cam.matrixWorld).invert()))
    const far = mirror ? [2600, 1500, 900, 600][ease.level] : 1e9, near = mirror ? 0 : [1300, 800, 300, 130][ease.level]
    for (const q of this.list) { const d = q.box.distanceToPoint(cam.position), on = d < far && this.frustum.intersectsBox(q.box) && !(mirror && q.box.max.y < cam.position.y + 12); const g = d < near ? q.full : q.plain; q.meshes.forEach((m, i) => { m.visible = on; m.geometry = g[i]; m.renderOrder = orderAt(d) }) }
  }
  dispose() { for (const q of this.list) for (const [i, m] of q.meshes.entries()) { q.full[i].dispose(); q.plain[i].dispose(); (m.material as THREE.Material).dispose() } }
}
