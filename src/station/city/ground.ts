import type { Sight } from '../placing'
import * as THREE from 'three'
import type { Blocks } from './blocks'
import { HOLE } from './gate'
import { laid, treads } from '../under'
import { DAYLIGHT, FIELD, NOISE, sky, WETTING } from './light'
import { ROAD_GLSL, roads } from './road'

/** The ground of the harbour front: the scan's own colours, laid on a clean sheet that follows the real heights.
 * Close by, asphalt, stone and grass get the grain that a picture from the air cannot hold. */

/** the part covered by the picture of roads, land and grass */
export const MASK = { x: -560, z: -160, w: 1152, d: 376 }
const SIZE = 125

export const shine = { uMirror: { value: null as THREE.Texture | null }, /** the view the mirror was painted for: it may be a picture or two old */ uLook: { value: new THREE.Matrix4() }, uWet: { value: 0.0 }, uLevel: { value: 0 },
  /** how far the rain has soaked in, 0 to 1, and whether it is still coming down: the first drops leave spots, and afterwards the dips dry last */
  uSoak: { value: new THREE.Vector2(0, 1) }, uTread: { value: treads.at } }

let rained = 0
/** It takes a quarter of a minute of rain until all is wet, and a minute and a half until it is dry again. `to`: how hard it is meant to rain. */
export function soak(dt: number, r: number, to: number) {
  const s = shine.uSoak.value; treads.step(dt)
  if (Math.abs(r - rained) > 0.3) { if (r > rained || to < 0.5) s.set(r, 1) } // put to another hour at once
  else if (r > 0.05) { s.x = Math.min(1, s.x + (dt * r) / 14); s.y = Math.min(1, s.y + dt) }
  else { s.x = Math.max(0, s.x - dt / 90); s.y = Math.max(0, s.y - dt) }
  rained = r
}

const VERT = `uniform sampler2D uGround; varying vec3 w; varying vec2 u; uniform vec2 at;
  void main() { vec3 p = position; w = vec3( at.x + p.x * ${SIZE}.0, 0.0, at.y + p.z * ${SIZE}.0 ); u = p.xz; w.y = textureLod( uGround, ( w.xz - vec2( ${FIELD.x}.0, ${FIELD.z}.0 ) ) / vec2( ${FIELD.w}.0, ${FIELD.d}.0 ), 0.0 ).r; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = `uniform mat4 uLook; uniform sampler2D map, uMask, uGround, uMirror; uniform float uWet, uLevel, uFar; uniform mat4 projectionMatrix; varying vec3 w; varying vec2 u; ${NOISE} ${DAYLIGHT} ${WETTING} ${ROAD_GLSL}
  void main() {
    vec4 k = ( texture2D( uMask, ( w.xz - vec2( ${MASK.x}.0, ${MASK.z}.0 ) ) / vec2( ${MASK.w}.0, ${MASK.d}.0 ) ) * 255.0 - 128.0 ) / 127.0 * 4.0; // metres inside road, land, grass
    if ( k.g < 0.0 ) discard;
    ${HOLE}
    vec3 E = cameraPosition - w; float dist = length( E ); E /= dist; vec3 a = pow( texture2D( map, u ).rgb, vec3( 1.0 ) ); float lum = dot( a, vec3( 0.3, 0.59, 0.11 ) );
    float road = smoothstep( -0.05, 0.05, k.r ), grass = smoothstep( 0.0, 0.3, k.b ) * ( 1.0 - road ), near = 1.0 - smoothstep( 6.0, 38.0, dist );
    vec2 e = vec2( 1.0, 0.0 ); vec2 G = ( w.xz - vec2( ${FIELD.x}.0, ${FIELD.z}.0 ) ) / vec2( ${FIELD.w}.0, ${FIELD.d}.0 ); vec2 px = 1.0 / vec2( ${FIELD.w}.0, ${FIELD.d}.0 );
    vec3 n = normalize( vec3( textureLod( uGround, G - e.xy * px, 0.0 ).r - textureLod( uGround, G + e.xy * px, 0.0 ).r, 2.0, textureLod( uGround, G - e.yx * px, 0.0 ).r - textureLod( uGround, G + e.yx * px, 0.0 ).r ) );
    // grain
    vec2 wg = mod( w.xz, 16.0 ); float g1 = grit( wg * 55.0 ), g2 = grit( wg * 23.0 + 7.0 ), g4 = grit( wg * 160.0 ); float rough = 0.0;
    vec3 soft = textureLod( map, u, 5.0 ).rgb, calm = mix( a, soft, 0.62 * near ); // close to, the picture from the air is a blur: keep its colour, add the grain
    vec3 stone = mix( calm, vec3( dot( calm, vec3( 0.3, 0.55, 0.15 ) ) ) * vec3( 1.06, 1.0, 0.92 ), 0.6 * near ) * ( 1.0 + near * ( ( g1 - 0.5 ) * 0.30 + ( g4 - 0.5 ) * 0.34 ) ); 
    // slabs: the joints of the paving, 60 cm by 30, seen close
    vec2 s = w.xz / vec2( 0.6, 0.3 ); s.x += 0.5 * mod( floor( s.y ), 2.0 ); vec2 f = abs( fract( s ) - 0.5 ), fw = fwidth( s ) + 0.012; float joint = max( smoothstep( 0.5 - fw.x * 1.2, 0.5, f.x ), smoothstep( 0.5 - fw.y * 1.6, 0.5, f.y ) ) * near;
    stone *= ( 1.0 - joint * 0.34 ) * ( 1.0 + near * 0.14 * ( h2( floor( s ) ) - 0.5 ) );
    // where the picture from the air has nothing to show, under a building, it is white: no paving is paler than this
    float pale = dot( soft, vec3( 0.3, 0.59, 0.11 ) ), bare = smoothstep( 0.38, 0.62, pale ); stone *= mix( vec3( 1.0 ), vec3( 1.06, 0.92, 0.74 ), bare ) * clamp( mix( 0.34, 0.17, bare ) / max( pale, 0.01 ), 0.0, 1.0 ) * clamp( 0.15 / max( pale, 0.01 ), 1.0, 2.4 ); // nor darker than this: the shadows of another day
    float paint = smoothstep( 0.03, 0.10, dot( a - soft, vec3( 0.4, 0.5, 0.1 ) ) ); vec3 tar = mix( mix( calm, vec3( dot( calm, vec3( 0.33 ) ) ) * vec3( 0.92, 0.95, 1.0 ), 0.75 ) * 0.72, a * 1.15, paint ) * ( 1.0 + near * ( ( g4 - 0.5 ) * 0.75 + ( g1 - 0.5 ) * 0.4 ) ) + near * vec3( 0.05 ) * step( 0.93, g4 ) * 0.5;
    // where the roads are drawn anew, nothing is left of the photograph but its tone: its shadows fell on another day
    if ( road > 0.0 ) {
      vec4 v = painted( w.xz, dist );
      if ( v.a > 0.0 ) {
        float edge = clamp( fwidth( v.r ) * 0.8, 0.010, 0.25 ), chip = ns( w.xz * 2.9 ) * 0.4 + ns( w.xz * 13.0 ) * 0.6, on = smoothstep( -edge, edge, v.r + 0.02 * smoothstep( 20.0, 90.0, dist ) - 0.009 * chip );
        on *= 1.0 - mix( 0.25, 0.62 * smoothstep( 0.54, 0.76, chip * 0.7 + g1 * 0.2 + g4 * 0.25 ), near );
        vec3 bed = vec3( 0.112, 0.108, 0.102 ) * pow( v.b, 1.9 ) * mix( 1.0, clamp( pale / 0.16, 0.6, 1.5 ), 0.14 ) * ( 1.0 + near * ( ( g4 - 0.5 ) * 0.62 + ( g1 - 0.5 ) * 0.30 ) ) + near * vec3( 0.030 ) * step( 0.93, g4 );
        tar = mix( tar, mix( bed, mix( vec3( 0.66, 0.64, 0.59 ), vec3( 0.66, 0.36, 0.035 ), v.g ) * ( 0.84 + 0.16 * v.b ) * ( 0.90 + 0.2 * g4 * near ), on ), v.a );
      }
    }
    vec3 lawn = mix( a, vec3( 0.075, 0.13, 0.035 ), 0.35 + 0.61 * smoothstep( 0.02, -0.005, a.g - max( a.r, a.b ) ) ) * ( 0.72 + 0.6 * mix( 0.5, g2 * 0.5 + g4 * 0.5, near ) );
    vec3 c = mix( mix( stone, lawn, grass ), tar, road );
    // the kerb: a pale stone edge along every road, and the gutter's shade beside it
    float kerb = smoothstep( -0.26, -0.22, k.r ) * smoothstep( 0.03, -0.01, k.r ) * step( abs( k.r ), 3.0 ); c = mix( c, vec3( 0.30, 0.28, 0.26 ) * ( 0.85 + 0.3 * g1 ), kerb * 0.8 ); c *= 1.0 - 0.45 * smoothstep( 0.0, 0.05, k.r ) * smoothstep( 0.4, 0.05, k.r );
    n = normalize( n + near * vec3( g1 - 0.5, 0.0, g2 - 0.5 ) * mix( 0.12, 0.35, grass ) );
    vec3 o = c * ( light( w, n ) + vec3( 0.082, 0.073, 0.064 ) * ( 1.0 - smoothstep( 0.0, 0.6, uDusk ) ) ); // and what the houses throw back at each other down to the pavement
    // after rain: a thin film everywhere and puddles where the ground dips, with the street upside down in them
    float dip = dips( w.xz ), soak = soaked( w.xz, dip, near );
    float damp = mix( min( uWet, 0.6 * smoothstep( 0.25, 0.8, uDusk ) ), 1.0, soak ), pud = damp * ( 1.0 - grass ) * pool( dip + road * 0.06, soak ), film = damp * mix( 0.42, 0.6, soak ) * ( 1.0 - grass );
    if ( damp > 0.01 ) {
      o *= 1.0 - ( 0.42 + 0.16 * soak ) * max( film, pud ); float fr = 0.03 + 0.97 * pow( 1.0 - max( dot( vec3( 0.0, 1.0, 0.0 ), E ), 0.0 ), 5.0 );
      vec4 q = uLook * vec4( w, 1.0 ); vec2 v = q.xy / q.w * 0.5 + 0.5; v.x = 1.0 - v.x; vec2 jig = ( vec2( g1, g2 ) - 0.5 ) * mix( 0.05, 0.006, pud ) / ( 1.0 + dist * 0.03 ); v += jig;
      float wake; v += ripples( w.xz, dist, pud, soak, wake );
      float lod = mix( 3.2, 0.4, pud ); vec3 m = ( textureLod( uMirror, clamp( v, 0.002, 0.998 ), lod ).rgb * 0.4 + textureLod( uMirror, clamp( v + vec2( 0.0, 0.03 ), 0.002, 0.998 ), lod + 1.0 ).rgb * 0.3 + textureLod( uMirror, clamp( v - vec2( 0.0, 0.03 ), 0.002, 0.998 ), lod + 1.0 ).rgb * 0.3 );
      o += min( m, vec3( 5.0 ) ) * fr * mix( film * 0.9, 0.95, pud ) * smoothstep( 1.6, 0.4, abs( w.y - uLevel ) ); o *= 1.0 + 0.5 * wake;
    }
    gl_FragColor = vec4( air( o, w ), 1.0 );
  }`

const WALL = `varying vec3 w; varying vec2 u; ${NOISE} ${DAYLIGHT}
  void main() { vec3 n = normalize( cross( dFdx( w ), dFdy( w ) ) ), E = cameraPosition - w; if ( dot( n, E ) < 0.0 ) n = -n; vec2 b = vec2( u.x / 1.4 + 0.5 * mod( floor( w.y / 0.55 ), 2.0 ), w.y / 0.55 ), f = abs( fract( b ) - 0.5 ); float j = max( smoothstep( 0.47, 0.5, f.x ), smoothstep( 0.44, 0.5, f.y ) );
    vec3 a = vec3( 0.20, 0.185, 0.165 ) * ( 0.7 + 0.5 * h2( floor( b ) ) ) * ( 0.7 + 0.6 * ns( u * 6.0 ) ) * ( 1.0 - 0.5 * j ); a = mix( vec3( 0.035, 0.045, 0.03 ), a, smoothstep( 1.4, 2.3, w.y + 0.5 * ns( vec2( u.x, 1.0 ) ) ) ); gl_FragColor = vec4( air( a * light( w, n ), w ), 1.0 ); }`

export class Pavement {
  root = new THREE.Group()
  private grid = (n: number) => { const g = new THREE.PlaneGeometry(1, 1, n, n).rotateX(-Math.PI / 2).translate(0.5, 0, 0.5); return g }
  private fine = this.grid(125)
  private rough = this.grid(25)
  private tiles: { m: THREE.Mesh; x: number; z: number; near: THREE.Texture | null; far: THREE.Texture; busy: boolean; from: string }[] = []
  private blocks: Blocks
  private from: string
  constructor(blocks: Blocks, from: string) { this.blocks = blocks; this.from = from }

  /** A tile may come from another piece's folder. */
  async build(tiles: [number, number, string?][], height: THREE.Texture, mask: THREE.Texture, quay: [number, number][][], level: (x: number, z: number) => number) {
    await Promise.all(tiles.map(async ([cx, cz, from = this.from]) => {
      const far = await this.blocks.picture(`${from}/g${cx}_${cz}_0s.ktx2`, 4)
      const m = new THREE.Mesh(this.rough, new THREE.ShaderMaterial({ uniforms: { ...sky, ...shine, ...roads, map: { value: far }, uMask: { value: mask }, uGround: { value: height }, at: { value: new THREE.Vector2(cx * SIZE, cz * SIZE) } }, vertexShader: VERT, fragmentShader: FRAG }))
      m.frustumCulled = false
      this.root.add(m); this.tiles.push({ m, x: (cx + 0.5) * SIZE, z: (cz + 0.5) * SIZE, near: null, far, busy: false, from })
    }))
    laid.uGround.value = height
    // the wall down to the water
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    for (const line of quay) {
      let run = 0
      line.forEach(([x, z], i) => {
        if (i) run += Math.hypot(x - line[i - 1][0], z - line[i - 1][1])
        // the height a step inland: the edge itself lies half in the water
        let top = -9; for (let a = 0; a < 8; a++) top = Math.max(top, level(x + Math.cos(a * 0.785) * 1.5, z + Math.sin(a * 0.785) * 1.5))
        pos.push(x, top + 0.03, z, x, -1, z); uv.push(run, top, run, -1)
        if (i && !(z < -99.2 && line[i - 1][1] < -99.2 && this.from !== '/city/quay')) { // not where the detailed ground merely ends
          const k = pos.length / 3 - 4; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3) }
      })
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
    this.root.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...sky }, vertexShader: 'varying vec3 w; varying vec2 u; void main() { w = position; u = uv; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: WALL, side: THREE.DoubleSide })))
  }
  get meshes() { return this.tiles.map((t) => t.m) }
  private box = new THREE.Box3()
  step(cam: THREE.Vector3, sight: Sight) {
    for (const t of this.tiles) {
      this.box.min.set(t.x - SIZE / 2 - 1, -8, t.z - SIZE / 2 - 1); this.box.max.set(t.x + SIZE / 2 + 1, 40, t.z + SIZE / 2 + 1); t.m.visible = sight.box(this.box)
      const d = Math.max(Math.abs(cam.x - t.x), Math.abs(cam.z - t.z)) - SIZE / 2, close = Math.hypot(Math.max(d, 0), Math.max(cam.y - 20, 0)) < 110
      t.m.geometry = close ? this.fine : this.rough
      const map = (t.m.material as THREE.ShaderMaterial).uniforms.map
      if (close && !t.near && !t.busy) {
        t.busy = true
        const name = `${t.from}/g${Math.floor(t.x / SIZE)}_${Math.floor(t.z / SIZE)}_0.ktx2`
        void this.blocks.picture(name, 8).then((x) => { t.near = x; map.value = x }).catch(() => new Promise((r) => setTimeout(r, 10000))).finally(() => { t.busy = false })
      } else if (!close && t.near && d > 220) { t.near.dispose(); t.near = null; map.value = t.far }
    }
  }
}
