import { shows as shown } from '../extras'
import * as THREE from 'three'
import { projects } from '../../data/content'
import { STATIONS } from '../data'
import { bulbSheet } from '../neon'
import { sky } from './light'

/** After dark the big blank walls by the harbour carry light shows, as they do in the real city. Here each one is a
 * recording of a project, thrown on the wall by a lamp far off, so it follows every curve and buttress. */

export const SHOWS = 6
export const show = {
  // plain numbers: hundreds of walls are handed these for every picture, and three would write lists of objects out again each time
  uShow: { value: new Float32Array(16 * SHOWS) }, uDir: { value: new Float32Array(4 * SHOWS) },
  uFilm: { value: Array.from({ length: SHOWS }, () => null as THREE.Texture | null) },
  uName: { value: null as THREE.Texture | null },
  uBulbs: { value: null as THREE.Texture | null },
}
/** `w` wide and `h` high, thrown at `at` from the direction `from`; `spot` is where to stand for it,
 * `look` what to look at from there when it is not the middle, `name` how tall the letters of the name are. */
interface Screen { id: string; at: [number, number, number]; from: [number, number, number]; w: number; deep: number; spot: [number, number]; face: number; look?: [number, number, number]; name?: number }
const SCREENS: Screen[] = [
  { id: 'pokersim', at: [-103, 27, 141], from: [-0.84, 0.05, 0.54], w: 37, deep: 26, spot: [-130, 163], face: 2.2 },
  { id: 'tickforge', at: [-234, 43, 12], from: [0.21, 0.03, 0.98], w: 46, deep: 22, spot: [-210, 82], face: -2.86 },
  { id: 'highwater', at: [72, 14.6, 40], from: [0.95, 0.16, 0.06], w: 38, deep: 40, spot: [131, 50], face: -1.78, look: [72, 14.6, 26], name: 68 },
  { id: 'splatforge', at: [93, 27, 94], from: [0.12, 0.08, -1], w: 24, deep: 30, spot: [97, 58], face: -0.55 },
  { id: 'urbanflow', at: [-161, 28, 46], from: [0.05, 0.05, -1], w: 36, deep: 12, spot: [-130, -5], face: -0.5 },
  { id: 'scholarlens', at: [-104, 18.3, 20], from: [0.05, 0.05, -1], w: 18.8, deep: 7, spot: [-88, -9.5], face: -0.5 },
]
const RATIO = 1.45 // width to height: the film with its name underneath

export const SHOW_GLSL = `
  uniform mat4 uShow[ ${SHOWS} ]; uniform vec4 uDir[ ${SHOWS} ]; uniform sampler2D uFilm[ ${SHOWS} ]; uniform sampler2D uName;
  vec3 film( int i, vec2 q ) { if ( i == 0 ) return texture2D( uFilm[ 0 ], q ).rgb; if ( i == 1 ) return texture2D( uFilm[ 1 ], q ).rgb; if ( i == 2 ) return texture2D( uFilm[ 2 ], q ).rgb; if ( i == 3 ) return texture2D( uFilm[ 3 ], q ).rgb; if ( i == 4 ) return texture2D( uFilm[ 4 ], q ).rgb; return texture2D( uFilm[ 5 ], q ).rgb; }
  /** what is thrown on this spot, and how far it covers the wall's own look */
  vec4 shows( vec3 w, vec3 n ) {
    vec4 c = vec4( 0.0 ); if ( uDusk < 0.12 ) return c;
    for ( int i = 0; i < ${SHOWS}; i++ ) {
      vec3 p = ( uShow[ i ] * vec4( w, 1.0 ) ).xyz; if ( p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0 || abs( p.z ) > 1.0 ) continue;
      float front = smoothstep( 0.08, 0.3, dot( n, uDir[ i ].xyz ) ); vec3 f; float bar = 0.20;
      if ( p.y < bar ) { float a = textureLod( uName, vec2( p.x, 1.0 - ( float( i ) + 1.0 - p.y / bar ) / ${SHOWS}.0 ), 0.0 ).r; f = vec3( 1.0, 0.98, 0.94 ) * a * 1.7 + vec3( 0.012, 0.016, 0.03 ); }
      else { f = film( i, vec2( p.x, ( p.y - bar ) / ( 1.0 - bar ) ) ); f = f * f * 1.25 + f * 0.25; }
      vec2 e = min( p.xy, 1.0 - p.xy ); c += vec4( f, 1.0 ) * front * smoothstep( 0.0, 0.012, min( e.x, e.y * 0.7 ) );
    }
    return c * smoothstep( 0.12, 0.42, uDusk );
  }`

/** Pictures in bulbs on the fronts that face the water, as the hotels there hang them every winter: middle, size, which picture.
 * All of these walls look south, so a picture is simply laid on in x and y. */
const HUNG: [number, number, number, number][] = [[-76, 37, 33, 0], [248, 36, 27, 1], [281, 36, 27, 2], [314, 34, 25, 3]]
export const BULB_GLSL = `
  uniform sampler2D uBulbs;
  vec3 bulbs( vec3 w, vec3 n ) {
    if ( uDusk < 0.2 || n.z < 0.35 || w.z < 128.0 || w.z > 172.0 ) return vec3( 0.0 );
    vec4 b[ ${HUNG.length} ]; ${HUNG.map((h, i) => `b[ ${i} ] = vec4( ${h.map((v) => v.toFixed(1)).join(', ')} );`).join(' ')}
    for ( int i = 0; i < ${HUNG.length}; i++ ) {
      vec2 u = ( w.xy - b[ i ].xy ) / b[ i ].z + 0.5; if ( u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0 ) continue;
      const float N = 72.0; vec2 g = u * N, c = ( floor( g ) + 0.5 ) / N, f = fract( g ) - 0.5; vec2 at = vec2( mod( b[ i ].w, 2.0 ), 1.0 - floor( b[ i ].w / 2.0 ) ) * 0.5;
      vec3 k = textureLod( uBulbs, at + c * 0.5, 1.5 ).rgb; float px = length( w - cameraPosition ) * 0.0011 * N / b[ i ].z;
      float bulb = mix( smoothstep( 0.36 + px, 0.30 - px * 0.6, length( f ) ) * 2.3, 0.75, smoothstep( 0.3, 0.9, px ) );
      // drawn from the ground up, held, and drawn again
      float s = fract( t / 24.0 + b[ i ].w * 0.23 ), up = smoothstep( 0.0, 0.03, s * 6.0 - u.y ) * ( 1.0 - smoothstep( 0.97, 1.0, s ) );
      return ( k * k * bulb * ( 0.82 + 0.18 * sin( t * 3.1 + h2( floor( g ) ) * 6.28 ) ) + k * 0.10 ) * up * 1.9 * smoothstep( 0.2, 0.5, uDusk );
    }
    return vec3( 0.0 );
  }`

export interface Sight { id: string; x: number; z: number; face: number; at: THREE.Vector3; w: number }

export class Shows {
  sights: Sight[] = []
  private films: { id: string; v: HTMLVideoElement | null; still: THREE.Texture; at: THREE.Vector3 }[] = []
  build(near: (x: number, z: number) => [number, number]) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 142 * SHOWS
    const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'
    SCREENS.forEach((s, i) => {
      const p = projects.find((q) => q.id === s.id)!, y = i * 142
      g.font = `700 ${s.name ?? 82}px "StationSans", sans-serif`; g.fillText(p.name, 34, y + 98)
      // the line after it as large as there is room for: it is read from across a road
      const x = 34 + g.measureText(p.name).width + 30, font = (px: number) => { g.font = `600 ${px}px "StationSans", sans-serif` }; font(46)
      font(Math.min(s.name ? 36 : 46, (46 * (1024 - x - 34)) / g.measureText(WHAT[s.id]).width)); g.fillText(WHAT[s.id], x, y + 96)
      const at = new THREE.Vector3(...s.at), from = new THREE.Vector3(...s.from).normalize(), right = new THREE.Vector3(0, 1, 0).cross(from).normalize(), up = from.clone().cross(right), h = s.w / RATIO
      // the wall's points to a square from 0 to 1, and how deep they lie
      const m = new THREE.Matrix4().set(right.x / s.w, right.y / s.w, right.z / s.w, 0.5 - right.dot(at) / s.w, up.x / h, up.y / h, up.z / h, 0.5 - up.dot(at) / h, from.x / s.deep, from.y / s.deep, from.z / s.deep, -from.dot(at) / s.deep, 0, 0, 0, 1)
      show.uShow.value.set(m.elements, i * 16); show.uDir.value.set([from.x, from.y, from.z, 1], i * 4)
      const still = new THREE.TextureLoader().load(`/station/live/${s.id}.webp`); still.generateMipmaps = true
      show.uFilm.value[i] = still
      this.films.push({ id: s.id, v: null, still, at })
      const [x0, z0] = near(...s.spot); this.sights.push({ id: s.id, x: x0, z: z0, face: s.face, at: s.look ? new THREE.Vector3(...s.look) : at, w: s.w })
    })
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; show.uName.value = t; show.uBulbs.value = bulbSheet()
  }
  private tick = 0
  /** Only the two nearest films run; the others hold a frame. */
  step(dt: number, eye: THREE.Vector3, still: boolean, card: THREE.WebGLRenderer) {
    if ((this.tick -= dt) > 0) return
    this.tick = 0.6
    const lit = sky.uDusk.value > 0.12, order = this.films.map((f, i) => ({ f, i, d: f.at.distanceTo(eye) * (f.v ? 0.85 : 1) })).sort((a, b) => a.d - b.d)
    order.forEach(({ f, i }, n) => {
      const on = lit && !still && n < 2
      if (on && !f.v) {
        const v = f.v = document.createElement('video')
        Object.assign(v, { crossOrigin: 'anonymous', src: `/station/live/${f.id}.mp4`, muted: true, loop: true, playsInline: true, preload: 'auto' })
        // some browsers play a film but hand over a black picture: the wall keeps its still one until the film is seen to show
        let tries = 0
        const begin = () => { if (f.v !== v) return; if (!shown(card, v)) { if (tries++ < 6) setTimeout(begin, 700); return } show.uFilm.value[i] = new THREE.VideoTexture(v) }
        v.addEventListener('playing', begin, { once: true })
        void v.play().catch(() => {})
      } else if (!on && f.v) { const t = show.uFilm.value[i]; f.v.pause(); f.v.removeAttribute('src'); f.v.load(); f.v = null; if (t !== f.still) t?.dispose(); show.uFilm.value[i] = f.still }
    })
  }
  stop() { for (const [i, f] of this.films.entries()) if (f.v) { f.v.pause(); f.v.removeAttribute('src'); f.v.load(); f.v = null; show.uFilm.value[i]?.dispose(); show.uFilm.value[i] = f.still } }
}
const WHAT = Object.fromEntries(STATIONS.map((s) => [s.id, s.what]))
