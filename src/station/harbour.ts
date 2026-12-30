import * as THREE from 'three'
import type { Engine } from './engine'
import { Skyline } from './skyline'
import { sign } from './signs'
import { STATIONS } from './data'
import { Drones } from './drones'
import { Fireworks } from './fireworks'
import { christmas, Neon } from './neon'
import { FIR, Street } from './street'
import { landmarks, type Hero } from './landmarks'

/**
 * Victoria Harbour at night from the promenade at Tsim Sha Tsui East, looking south.
 * Towers stand in their real directions and are as tall as they really are (metres). -z is south,
 * so +x is west. Everything is drawn here: no photographs.
 */

const HERE = { lat: 22.293, lon: 114.175 }
/** The far shore stands closer than it is, as a longer lens would show it: true heights and true
 * directions, two thirds of the distance. */
const NEAR = 0.68
/** The landmarks at the six stops, as signs on the skyline: where, how high, how far off, and the colour of the light. */
const SIGNS: [number, number, number, string, string][] = [
  [178, 84, -812, '#ff3b30', 'exchange'], [318, 56, -806, '#22c55e', 'teahouse'], [440, 82, -802, '#ffb020', 'neon'],
  [566, 58, -796, '#22b8ff', 'stalls'], [880, 62, -600, '#b26bff', 'summit'], [1172, 50, -520, '#2f6bff', 'seawall'],
]
const at = (lat: number, lon: number): [number, number] => [(HERE.lon - lon) * 102900 * NEAR, (lat - HERE.lat) * 111000 * NEAR]

/** Small numbers from a seed, the same on every visit. */
function dice(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
}

const HAZE = new THREE.Color('#1a1a26')
/** From the world back to the harbour's own metres. Whoever sails across stays where he is and the harbour
 * moves, so patterns that belong to a place are drawn in these. */
const home = { value: new THREE.Matrix4() }

/** Lit windows, floor by floor: some offices dark, some warm, some cool, whole floors left on. */
const towerMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uHaze: { value: HAZE } },
  vertexShader: `
    attribute vec4 look; attribute vec3 tint;
    varying vec3 vP; flat varying vec3 vN; flat varying vec4 vLook; flat varying vec3 vTint; varying vec3 vW; flat varying float vH; flat varying float vOut;
    void main() {
      vOut = length( instanceMatrix[3].xz ); vec4 w = modelMatrix * instanceMatrix * vec4( position, 1.0 );
      vec3 s = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) );
      vP = ( position + vec3( 0.5, 0.0, 0.5 ) ) * s; vN = normal; vLook = look; vTint = tint; vW = w.xyz; vH = s.y;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    uniform vec3 uHaze;
    varying vec3 vP; flat varying vec3 vN; flat varying vec4 vLook; flat varying vec3 vTint; varying vec3 vW; flat varying float vH; flat varying float vOut;
    float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
    void main() {
      vec3 c = vec3( 0.010, 0.011, 0.015 );
      float far = length( vW.xz );
      if ( abs( vN.y ) < 0.5 ) {
        float along = abs( vN.x ) > 0.5 ? vP.z : vP.x;
        vec2 cell = vec2( vLook.y, 3.7 );
        vec2 g = vec2( along, vP.y ) / cell, id = floor( g ), f = fract( g );
        vec2 px = fwidth( g );
        vec2 lo = smoothstep( vec2( 0.14, 0.24 ) - px, vec2( 0.14, 0.24 ) + px, f ) * ( 1.0 - smoothstep( vec2( 0.86, 0.78 ) - px, vec2( 0.86, 0.78 ) + px, f ) );
        float pane = mix( lo.x * lo.y, 0.42, clamp( max( px.x, px.y ) * 1.1 - 0.25, 0.0, 1.0 ) );
        float r = h( id + vLook.x * 91.7 ), row = h( vec2( id.y, vLook.x * 37.1 ) );
        float on = step( 1.0 - vLook.z * ( row > 0.86 ? 2.1 : row < 0.2 ? 0.35 : 1.0 ), r );
        float warm = h( id * 1.7 + vLook.x * 13.0 );
        vec3 lamp = mix( vec3( 1.0, 0.66, 0.34 ), vec3( 0.82, 0.92, 1.0 ), smoothstep( 0.35, 0.75, warm * 0.55 + vLook.w * 0.6 ) );
        c += lamp * pane * on * ( 0.10 + 0.95 * pow( h( id + 3.7 ), 2.2 ) );
        c += lamp * pane * 0.014;
        // glass picks up a little of the city, more near the street
        c += vTint * 0.05 * ( 0.35 + 0.65 * step( 0.5, fract( vLook.x * 7.3 ) ) ) * ( abs( vN.z ) > 0.5 ? 1.0 : 0.45 ) + vec3( 0.16, 0.115, 0.07 ) * exp( -vP.y / 17.0 );
        // some are washed with light from the roof down, or from the street up
        float wash = fract( vLook.x * 17.9 );
        if ( wash > 0.8 ) c += mix( vec3( 1.0, 0.72, 0.42 ), vec3( 0.6, 0.78, 1.0 ), step( 0.9, wash ) ) * 0.16 * exp( -( vH - vP.y ) / 34.0 );
        // and along the water many are floodlit whole: bright walls, ribbed by their floors, brighter from the foot or the crown
        float flood = fract( vLook.x * 53.3 );
        if ( flood > 0.80 && vOut < 1250.0 ) {
          vec3 tone = flood > 0.95 ? vec3( 0.50, 0.72, 1.0 ) : flood > 0.88 ? vec3( 0.92, 0.96, 1.0 ) : vec3( 1.0, 0.80, 0.54 );
          float rib = mix( 0.45 + 0.55 * step( 0.38, f.y ), 0.79, clamp( px.y * 1.4 - 0.2, 0.0, 1.0 ) ), up = vP.y / vH;
          c += tone * rib * ( 0.06 + 0.26 * ( fract( flood * 91.0 ) > 0.5 ? up * up : exp( -up * 2.4 ) ) ) * ( abs( vN.z ) > 0.5 ? 1.0 : 0.45 ) * ( 0.75 + 0.25 * r ) * ( 1.0 - 0.72 * pane * ( 1.0 - on ) );
        }
      } else c += vec3( 0.012 );
      float air = 1.0 - exp( -far / 5200.0 );
      c = mix( c, uHaze * ( 0.55 + 0.7 * exp( -vW.y / 190.0 ) ), air );
      gl_FragColor = vec4( c, 1.0 );
    }`,
})

/** A front of rooms seen through glass: each has a back wall, floor, ceiling and sides at their real
 * depth, so they shift as you walk past. */
const rooms = (w: number, h: number, shop: boolean) => new THREE.ShaderMaterial({
  uniforms: { cell: { value: new THREE.Vector2(w, h) }, shop: { value: shop ? 1 : 0 }, home },
  vertexShader: 'uniform mat4 home; varying vec3 w; flat varying vec3 n; flat varying float id; flat varying vec3 eye; void main() { vec4 q = modelMatrix * vec4( position, 1.0 ); w = ( home * q ).xyz; eye = ( home * vec4( cameraPosition, 1.0 ) ).xyz; n = normal; id = floor( ( home * modelMatrix )[3].x + 0.5 ); gl_Position = projectionMatrix * viewMatrix * q; }',
  fragmentShader: `uniform vec2 cell; uniform float shop; varying vec3 w; flat varying vec3 n; flat varying float id; flat varying vec3 eye;
    float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
    void main() {
      if ( abs( n.y ) > 0.5 ) { gl_FragColor = vec4( 0.004, 0.004, 0.005, 1.0 ); return; }
      bool side = abs( n.x ) > 0.5;
      vec2 at = vec2( side ? w.z : w.x, w.y ); vec2 g = at / cell, c = floor( g ), f = fract( g );
      vec3 e = w - eye; vec3 dir = normalize( vec3( side ? e.z : e.x, e.y, abs( side ? e.x : e.z ) ) );
      float a = h( c + id * 0.37 ), b = h( c * 1.7 + 9.1 + id ), k = h( c + 31.7 );
      // the ray into the room, to whichever wall it meets first
      float D = shop > 0.5 ? 6.0 : 4.5; vec3 o = vec3( f * cell, 0.0 );
      vec3 t = vec3( ( dir.x > 0.0 ? cell.x - o.x : -o.x ) / dir.x, ( dir.y > 0.0 ? cell.y - o.y : -o.y ) / dir.y, D / dir.z );
      float m = min( t.x, min( t.y, t.z ) ); vec3 p = o + dir * m;
      vec3 warm = mix( vec3( 1.0, 0.70, 0.40 ), vec3( 1.0, 0.88, 0.72 ), b );
      vec3 paint = mix( vec3( 0.62, 0.50, 0.40 ), vec3( 0.72, 0.68, 0.62 ), k );
      // every shop has colours of its own
      float own = h( vec2( floor( c.x / 2.0 ) + 3.0, 7.7 ) ) * 6.0; vec3 brand = own < 1.0 ? vec3( 0.62, 0.08, 0.10 ) : own < 2.0 ? vec3( 0.05, 0.40, 0.42 ) : own < 3.0 ? vec3( 0.10, 0.15, 0.36 ) : own < 4.0 ? vec3( 0.82, 0.42, 0.46 ) : own < 5.0 ? vec3( 0.07, 0.34, 0.16 ) : vec3( 0.80, 0.50, 0.12 );
      if ( shop > 0.5 ) paint = mix( paint, brand, 0.62 );
      vec3 q = paint; float lamp = 0.35 + 0.65 * smoothstep( 0.0, cell.y, p.y );
      if ( m == t.y ) q = dir.y > 0.0 ? vec3( 0.9 ) + 1.6 * step( length( fract( p.xz / 1.4 ) - 0.5 ), 0.10 ) : vec3( 0.30, 0.22, 0.16 );
      else if ( m == t.z ) {
        if ( shop > 0.5 ) { vec2 s = vec2( p.x / 0.42, p.y / 0.62 ), i = floor( s ), r = fract( s ); float goods = step( 0.12, r.x ) * step( r.x, 0.85 ) * step( 0.1, r.y ) * step( r.y, 0.35 + 0.5 * h( i + c ) ) * step( p.y, cell.y * 0.6 );
          q = mix( paint * 0.8, vec3( 0.42, 0.33, 0.25 ) * ( 0.4 + 1.1 * h( i + c * 3.0 ) ) + 0.10 * cos( vec3( 0.0, 1.7, 3.6 ) + h( i * 1.3 + c ) * 6.28 ), goods * 0.9 ); q *= 1.0 - 0.6 * step( r.y, 0.07 ) * step( p.y, cell.y * 0.6 ); }
        else { float bed = step( p.y, 1.1 ) * step( abs( p.x - cell.x * 0.45 ), 1.1 ); q = mix( paint, vec3( 0.85, 0.82, 0.78 ), bed ); float art = step( abs( p.x - cell.x * 0.45 ), 0.6 ) * step( abs( p.y - 1.9 ), 0.32 ); q = mix( q, vec3( 0.25, 0.3, 0.36 ), art ); }
      } else { float spot = 0.5 + 0.5 * cos( p.z * 4.2 ); q *= 0.30 + 0.75 * spot * smoothstep( 0.2, 1.0, p.y / cell.y ); q *= 1.0 - 0.45 * step( 0.5, shop ) * step( p.y, 2.4 ) * step( 0.25, fract( p.z / 1.1 ) ); }
      float on = shop > 0.5 ? mix( 0.10, 1.0, step( 0.22, a ) ) : step( 0.72, a );
      vec3 lit = q * warm * lamp * ( shop > 0.5 ? 0.54 : 0.42 ) * ( 0.45 + 0.75 * k ) * on;
      if ( shop > 0.5 ) { // figures in the window, dressed for the season
        vec2 s = o.xy + dir.xy * ( 1.1 / dir.z ); float i = floor( s.x / 1.55 ), x = s.x - ( i + 0.5 ) * 1.55 - 0.2 * ( h( vec2( i, c.x ) ) - 0.5 ), y = s.y - 0.95, wear = h( vec2( i + 5.0, c.x * 3.0 ) );
        float skirt = step( 0.45, h( vec2( i + 2.0, c.x ) ) ), wide = y < 0.85 ? mix( abs( abs( x ) - 0.10 ) < 0.075 ? 1.0 : 0.0, 1.0, skirt * step( 0.35, y ) ) * ( 0.17 + skirt * 0.14 * smoothstep( 0.9, 0.35, y ) ) : y < 1.45 ? 0.17 + 0.07 * smoothstep( 0.95, 1.38, y ) : y < 1.52 ? 0.05 : 0.0;
        float body = step( abs( x ), wide ) * step( 0.0, y ), head = step( length( vec2( x, ( y - 1.64 ) * 0.8 ) ), 0.115 ), here = step( 0.42, h( vec2( i + 9.0, c.x * 2.0 ) ) ) * step( 0.0, s.x ) * step( s.x, cell.x ) * step( f.y, 0.98 );
        vec3 cloth = ( wear < 0.2 ? vec3( 0.10, 0.12, 0.20 ) : wear < 0.4 ? vec3( 0.42, 0.27, 0.14 ) : wear < 0.6 ? vec3( 0.07, 0.065, 0.06 ) : wear < 0.8 ? vec3( 0.40, 0.05, 0.06 ) : vec3( 0.55, 0.50, 0.42 ) ) * ( y < 0.85 && skirt < 0.5 ? 0.45 : 1.0 );
        lit = mix( lit, ( head > 0.5 ? vec3( 0.20, 0.155, 0.12 ) : cloth ) * ( 0.62 + 0.38 * smoothstep( -0.2, 0.2, x ) ) * 0.70 * on, max( body, head ) * here );
        lit = mix( lit, vec3( 0.20, 0.17, 0.14 ) * on, step( s.y, 0.95 ) * step( 0.90, s.y ) ); if ( s.y < 0.90 ) lit = brand * 0.16 * on;
      }
      // curtains part drawn, glowing
      if ( shop < 0.5 ) { float drawn = b * 0.62; float cu = step( f.x, drawn ) + step( 1.0 - drawn, f.x ) * step( 0.4, k ); lit = mix( lit, warm * vec3( 0.19, 0.155, 0.12 ) * ( 0.75 + 0.25 * sin( f.x * 120.0 ) ) * on, clamp( cu, 0.0, 1.0 ) ); }
      // glass: a little of the sky, and the lamps outside
      lit += vec3( 0.007, 0.008, 0.012 ) + vec3( 0.02, 0.014, 0.01 ) * exp( -w.y / 12.0 );
      // frames and stone
      vec2 px = fwidth( g ), edge = shop > 0.5 ? vec2( 0.035, 0.05 ) : vec2( 0.11, 0.16 );
      vec2 in_ = smoothstep( edge - px, edge + px, f ) * smoothstep( edge - px, edge + px, 1.0 - f );
      float bar = shop > 0.5 ? smoothstep( 0.008, 0.012, abs( f.x - 0.5 ) ) : 1.0;
      vec3 stone = mix( vec3( 0.044, 0.037, 0.031 ), vec3( 0.026, 0.024, 0.024 ), step( 0.5, h( vec2( id, 1.0 ) ) ) ) * ( 0.5 + 1.8 * exp( -w.y / 22.0 ) );
      stone *= 0.85 + 0.3 * h( floor( at * vec2( 0.8, 1.6 ) ) );
      if ( shop > 0.5 && f.y > 0.80 ) { // a lit band over each one, in its colour
        in_ = vec2( smoothstep( 0.02 - px.x, 0.02 + px.x, f.x ) * smoothstep( 0.02 - px.x, 0.02 + px.x, 1.0 - f.x ), smoothstep( 0.825 - px.y, 0.825 + px.y, f.y ) * smoothstep( 0.965 + px.y, 0.965 - px.y, f.y ) ); bar = 1.0; lit = mix( vec3( dot( brand, vec3( 0.33 ) ) ), brand, 0.8 ) * ( 0.22 + 0.34 * smoothstep( 0.81, 0.97, f.y ) ) * on; }
      gl_FragColor = vec4( mix( stone, lit, in_.x * in_.y * bar ), 1.0 );
    }`,
})

export class Harbour {
  root = new THREE.Group()
  private time = { value: 0 }
  private air = new THREE.HemisphereLight('#3b3650', '#1a1410', 0.8)
  private eye = new THREE.Vector3()
  drones = new Drones()
  private icons: Hero[] = []
  /** the signs on rooftops across the water: each can be tapped */
  private names: { x: number; y: number; z: number; w: number; h: number; id: string; c: THREE.Color; face: THREE.MeshBasicMaterial }[] = []
  /** what else is on the water. Whoever sails across moves them out of the way: see ferry.ts */
  ferry = new THREE.Group()
  junk = new THREE.Group()
  private beams: THREE.Mesh[] = []
  water!: THREE.Mesh
  dome!: THREE.Mesh
  /** what else is wanted when the real shores are put in (crossing.ts) */
  get stay() { return [this.dome, this.water, this.ferry, this.junk, ...this.beams] }
  get far(): { x: number; z: number }[] { return [...this.icons, ...this.beams.map((b) => b.position)] }
  floor!: THREE.Mesh
  private boxes: { m: THREE.Matrix4; look: [number, number, number, number]; tint: THREE.Color }[] = []
  private lines: number[] = []
  private lineColor: number[] = []

  constructor(e: Engine) {
    this.city()
    this.sky()
    this.sea(e)
    this.boats()
    this.shore(e)
    this.root.add(this.drones.points, this.drones.lamp, this.shells.lamp) // every lamp is there from the start: one more later on and all the shaders are built again
    this.root.visible = false
    e.scene.add(this.root)
  }

  private box(x: number, z: number, w: number, d: number, y0: number, y1: number, o: { lit?: number; cool?: number; bay?: number; tint?: string; turn?: number; seed?: number } = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.turn ?? 0), new THREE.Vector3(w, y1 - y0, d))
    this.boxes.push({ m, look: [o.seed ?? (x * 0.0137 + z * 0.0071) % 1, o.bay ?? 3.4, o.lit ?? 0.35, o.cool ?? 0.4], tint: new THREE.Color(o.tint ?? '#334') })
  }
  private line(a: [number, number, number], b: [number, number, number], color: string, k = 1) {
    const c = new THREE.Color(color).multiplyScalar(k)
    this.lines.push(...a, ...b)
    this.lineColor.push(c.r, c.g, c.b, c.r, c.g, c.b)
  }
  private glow: { x: number; y: number; z: number; w: number; h: number; c: THREE.Color }[] = []
  /** A lit sign on a roof, and the haze it lights. With an `id` it stands for one of the stops. */
  private roofSign(x: number, y: number, z: number, w: number, h: number, color: string, words = '', id = '') {
    const c = new THREE.Color(color)
    const t = sign(512, 128, (g, W, H) => {
      g.fillStyle = `#${c.clone().multiplyScalar(words ? 0.25 : 1).getHexString()}`
      g.fillRect(0, 0, W, H)
      if (words) { g.fillStyle = '#fff'; g.font = `700 ${Math.min(98, (W - 40) / words.length)}px "StationSong", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words, W / 2, H / 2 + 5) }
    })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(2.2, 2.2, 2.2) }))
    m.position.set(x, y, z)
    if (id) m.rotation.y = Math.atan2(-x, -z) * 0.85 // turned to whoever stands on this side
    this.root.add(m)
    this.glow.push({ x, y, z: z + 4, w: id ? w * 1.9 : w * 3.4, h: id ? h * 4.4 : h * 9, c })
    if (id) this.names.push({ x, y, z, w, h, id, c, face: m.material })
  }

  private city() {
    const r = dice(7)
    const icons = landmarks(at, this.time)
    this.root.add(icons.root)
    { const [x, z] = at(22.2836, 114.1735); this.icons = [...icons.heroes.filter((q) => q.name), { x, z: z + 60, w: 250, h: 42, name: 'Convention and Exhibition Centre' }] }
    this.glow.push(...icons.glow.map((q) => ({ ...q, x: q.x * 0.95, z: q.z * 0.95 })))
    // others by the water that are not modelled one by one
    for (const [la, lo, w, h, lit, cool, tint] of [
      [22.2772, 114.1655, 44, 213, 0.5, 0.3, '#665'], [22.2768, 114.1642, 44, 200, 0.5, 0.3, '#665'], [22.2782, 114.1822, 40, 194, 0.45, 0.4, '#665'], [22.2815, 114.1842, 38, 168, 0.4, 0.4, '#556'],
      [22.2803, 114.1762, 46, 190, 0.35, 0.6, '#4a5568'], [22.2806, 114.1722, 44, 178, 0.4, 0.6, '#4a5568'],
    ] as [number, number, number, number, number, number, string][]) { const [x, z] = at(la, lo); this.box(x, z, w, w * 0.9, 0, h, { lit, cool, tint }) }
    // the Convention Centre's roofs, low on the water, like a bird's wings
    {
      const [x, z] = at(22.2836, 114.1735)
      const shell = (cx: number, w: number, h: number, dz: number, k: number) => {
        const g = new THREE.PlaneGeometry(w, 74, 40, 6), p = g.getAttribute('position') as THREE.BufferAttribute
        for (let i = 0; i < p.count; i++) { const u = (p.getX(i) / w) * 2, v = p.getY(i) / 74; p.setXYZ(i, cx + (u * w) / 2, 17 + h * (1 - u * u) ** 0.75 - (v + 0.5) * 8, dz - v * 60) }
        g.computeVertexNormals()
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color('#8b8672').multiplyScalar(k), side: THREE.DoubleSide }))
        m.position.set(x, 0, z)
        this.root.add(m)
        for (let i = 0; i < 40; i++) { const u0 = i / 20 - 1, u1 = (i + 1) / 20 - 1, y = (u: number) => 17 + h * Math.max(0, 1 - u * u) ** 0.75; this.line([x + cx + (u0 * w) / 2, y(u0), z + dz + 31], [x + cx + (u1 * w) / 2, y(u1), z + dz + 31], '#ffe2a8', 1.5) }
      }
      shell(0, 118, 25, 10, 0.32); shell(-74, 84, 15, 4, 0.2); shell(76, 88, 16, 4, 0.2)
      this.box(x, z, 230, 60, 0, 17, { lit: 0.9, cool: 0.15, bay: 5 }); this.box(x, z + 4, 104, 66, 16, 32, { lit: 0.85, cool: 0.1, bay: 4 })
      for (const y of [7, 12]) this.line([x - 115, y, z + 32], [x + 115, y, z + 32], '#2f6bff', 1.7)
      this.glow.push({ x, y: 22, z: z + 50, w: 330, h: 120, c: new THREE.Color('#ffc983').multiplyScalar(0.42) })
    }
    // everything else, thickest by the water and climbing the slope behind
    const hero = [...icons.heroes.map((q) => [q.x, q.z, q.h, q.w]), ...this.boxes.slice(0, 6).map((b) => [b.m.elements[12], b.m.elements[14], b.m.elements[5], b.m.elements[0]])]
    const low = (x: number, z: number, w: number) => hero.reduce((m, [a, b, h, hw]) => (h > 100 && z > b && Math.abs(Math.atan2(x, -z) - Math.atan2(a, -b)) < (w * 0.75 + hw * 0.6) / Math.hypot(a, b) ? Math.min(m, (h * 0.36 * Math.hypot(x, z)) / Math.hypot(a, b)) : m), 999)
    const fill = (n: number, x0: number, x1: number, zz: (x: number) => number, depth: number, h0: number, h1: number, rise: number) => {
      for (let i = 0; i < n; i++) {
        const far = x0 + (x1 - x0) * r(), back = r() ** 1.3 * depth, x = far * NEAR, z = (zz(far) - back) * NEAR
        if (hero.some(([a, b]) => Math.abs(a - x) < 46 && Math.abs(b - z) < 46)) continue
        const slender = r() < 0.35, w = slender ? 17 + r() * 9 : 24 + r() * 22, h = h0 + (h1 - h0) * r() ** 1.7 + back * rise * 0.12
        const home = r() < 0.55
        const y = back * rise * 0.42
        const top = Math.min(y + h, low(x, z, w))
        this.box(x, z, w, w * (0.7 + r() * 0.5), 0, top, { lit: home ? 0.16 + r() * 0.16 : 0.05 + r() * 0.34, cool: home ? 0.02 : r(), bay: home ? 3 : 2.6 + r() * 1.4, turn: (r() - 0.5) * 0.5, seed: r(), tint: ['#445', '#554a40', '#3a4a55', '#4a4a4a'][Math.floor(r() * 4)] })
        if (r() < 0.12) this.line([x - w / 2, top, z + w / 2], [x + w / 2, top, z + w / 2], ['#5fa8ff', '#ff5a5a', '#ffd38a', '#7dffcf', '#d18bff'][Math.floor(r() * 5)], 1.8)
      }
    }
    const shoreZ = (x: number) => (x < 520 ? -1190 - Math.abs(x - 150) * 0.16 : -1230 + (x - 520) * 0.36) // the reclaimed front runs north towards Central
    fill(120, -1500, 520, shoreZ, 430, 34, 140, 0.55)
    fill(130, 420, 2300, shoreZ, 560, 34, 140, 0.6)
    fill(150, -4200, -1300, () => -2000, 900, 40, 130, 0.25)
    fill(60, 2200, 3600, () => -760, 500, 40, 150, 0.4)
    // rooftop signs, spread along the front
    for (const [x, y, z, w, h, c, t] of [[-250, 150, -1270, 46, 13, '#ff2b2b', ''], [-420, 128, -1290, 40, 12, '#24c7ff', ''], [330, 142, -1230, 52, 13, '#ff5a1f', '香港'], [-640, 116, -1320, 44, 12, '#ff3a2f', ''], [-900, 108, -1380, 44, 12, '#ffb52e', ''], [1920, 120, -760, 44, 12, '#ff2b2b', '']] as [number, number, number, number, number, string, string][]) {
      const sx = x * NEAR, sz = z * NEAR, sy = Math.min(y * 0.78, low(sx, sz, w) - 4)
      this.box(sx, sz - 16, w * 0.9, 28, 0, sy - h / 2, { lit: 0.4, cool: 0.7 })
      this.roofSign(sx, sy, sz, w, h, c, t)
    }
    for (const [x, y, z, c, id] of SIGNS) {
      this.box(x, z - 18, 88, 30, 0, y - 12, { lit: 0.4, cool: 0.6, turn: Math.atan2(-x, -z) * 0.85 }) // each on a block of its own by the water, with nothing in front
      this.roofSign(x, y, z, 104, 26, c, STATIONS.find((s) => s.id === id)!.zh, id)
    }
    // street lamps and piers along the far shore
    for (let i = 0; i < 260; i++) { const x = -2600 + i * 19 + r() * 9, z = shoreZ(Math.max(-1500, Math.min(2300, x))) + 26; this.line([x * NEAR, 5 + r() * 3, z * NEAR], [x * NEAR + 5, 5 + r() * 3, z * NEAR], r() < 0.8 ? '#ffb766' : '#e8f0ff', 1.6) }

    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    const look = new Float32Array(this.boxes.length * 4), tint = new Float32Array(this.boxes.length * 3)
    this.boxes.forEach((b, i) => { look.set(b.look, i * 4); tint.set([b.tint.r, b.tint.g, b.tint.b], i * 3) })
    g.setAttribute('look', new THREE.InstancedBufferAttribute(look, 4))
    g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3))
    const city = new THREE.InstancedMesh(g, towerMaterial(), this.boxes.length)
    this.boxes.forEach((b, i) => city.setMatrixAt(i, b.m))
    city.frustumCulled = false
    this.root.add(city)
    const lg = new THREE.BufferGeometry()
    lg.setAttribute('position', new THREE.Float32BufferAttribute(this.lines, 3))
    lg.setAttribute('color', new THREE.Float32BufferAttribute(this.lineColor, 3))
    const ls = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true }))
    ls.frustumCulled = false
    this.root.add(ls)
    // light hanging in the humid air
    const el = document.createElement('canvas')
    el.width = el.height = 128
    const c = el.getContext('2d')!, gr = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [s, v] of [[0, 0.55], [0.15, 0.3], [0.4, 0.1], [0.7, 0.025], [1, 0]]) gr.addColorStop(s, `rgba(255,255,255,${v})`)
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128)
    const map = new THREE.CanvasTexture(el)
    for (const q of this.glow) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: q.c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
      s.position.set(q.x, q.y, q.z).multiplyScalar(0.985); s.scale.set(q.w, q.h, 1)
      this.root.add(s)
    }
    const cone = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), beam = (c: THREE.Color) => new THREE.Mesh(cone, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: c } },
      vertexShader: 'varying vec2 u; void main() { u = uv; vec3 p = position; p.x *= mix( 0.12, 1.0, uv.y ); gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }',
      fragmentShader: 'uniform vec3 c; varying vec2 u; void main() { float a = pow( max( 0.0, 1.0 - abs( u.x * 2.0 - 1.0 ) ), 1.6 ) * pow( clamp( 1.0 - u.y, 0.0, 1.0 ), 1.7 ); gl_FragColor = vec4( c * a * 0.10, 1.0 ); }',
    }))
    // searchlights from the roofs: the nightly light show
    for (const [la, lo, h, tilt, col] of [[22.2851, 114.1592, 405, 0.5, '#7fb0ff'], [22.2793, 114.1614, 300, -0.35, '#9dffcf'], [22.2799, 114.1736, 310, 0.3, '#ffd59a'], [22.2795, 114.1602, 283, 0.1, '#c9a0ff'], [22.2806, 114.1712, 180, -0.5, '#7fd6ff']] as [number, number, number, number, string][]) {
      const [x, z] = at(la, lo)
      const m = beam(new THREE.Color(col))
      m.position.set(x, h, z); m.scale.set(17, 620, 1); m.userData = { tilt }
      this.beams.push(m); this.root.add(m)
    }
    // and one on every building with a name, dark until somebody plays it
    this.skyline = new Skyline(beam)
    for (const q of this.names) this.skyline.add(q.id, { x: q.x, y: q.y + q.h / 2, z: q.z - 2 }, q.c, (k) => q.face.color.setScalar(2.2 + 5 * k))
    for (const q of this.icons) this.skyline.add(q.name, { x: q.x, y: q.h, z: q.z })
    this.root.add(this.skyline.root)
  }

  private sky() {
    const dome = this.dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { t: this.time },
      vertexShader: 'varying vec3 d; void main() { d = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `
        uniform float t; varying vec3 d;
        float sq( float x ) { return x * x; }
        float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
        float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        float fbm( vec2 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 5; i ++ ) { s += a * n( p ); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
        void main() {
          vec3 q = normalize( d ); float up = max( q.y, 0.0 );
          float city = 0.45 + 0.55 * exp( -1.21 * sq( q.x / max( 0.2, -q.z ) - 0.45 ) );
          vec3 c = mix( vec3( 0.075, 0.060, 0.072 ) * city * 1.2, vec3( 0.010, 0.013, 0.026 ), smoothstep( 0.0, 0.42, up ) );
          vec2 p = q.xz / ( up + 0.16 ) * 1.4 + vec2( t * 0.004, 0.0 );
          float cl = smoothstep( 0.44, 0.86, fbm( p + fbm( p * 1.7 ) * 0.7 ) ) * smoothstep( 0.02, 0.16, up );
          c += vec3( 0.105, 0.078, 0.082 ) * cl * exp( -up * 3.2 ) * city * 1.35;
          gl_FragColor = vec4( c, 1.0 );
        }`,
    }))
    dome.renderOrder = -10
    this.root.add(dome)
    // the Peak and its neighbours, dark, with a few houses and the road up
    const r = dice(3), pts: number[] = [], idx: number[] = []
    // each summit in its own direction, as tall in the view as it is from here
    const peaks = ([[22.2759, 114.1455, 552], [22.2700, 114.1400, 494], [22.262, 114.172, 432], [22.263, 114.183, 425], [22.2665, 114.193, 428], [22.267, 114.158, 440], [22.2655, 114.1635, 420], [22.275, 114.215, 430], [22.277, 114.133, 420], [22.262, 114.205, 436]] as [number, number, number][])
      .map(([la, lo, h]) => { const [x, z] = at(la, lo), d = Math.hypot(x, z), b = Math.max(-1.05, Math.min(1.12, Math.atan2(x, -z))), px = Math.tan(b) * 2350; return [px, (h * Math.hypot(px, 2350)) / d] })
    const ridge = (x: number) => peaks.reduce((m, [px, h]) => Math.max(m, h * Math.exp(-(((x - px) / (620 + Math.abs(px) * 0.2)) ** 2))), 170) + 16 * Math.sin(x * 0.011) + 9 * Math.sin(x * 0.027 + 1) + 6 * Math.sin(x * 0.061)
    const N = 220
    for (let i = 0; i <= N; i++) { const x = -6500 + (i / N) * 12500; pts.push(x, 0, -2100, x, ridge(x), -2350) }
    for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx)
    this.root.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0b0b12', side: THREE.DoubleSide })))
    const dots: number[] = []
    for (let i = 0; i < 420; i++) { const x = -1500 + r() * 5200, k = 0.32 + r() * 0.55 + 0.1 * Math.sin(x * 0.004); dots.push(x, ridge(x) * Math.min(0.94, k), -2100 - 250 * k + 14) }
    const dg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dots, 3))
    this.root.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: new THREE.Color('#ffb76a').multiplyScalar(0.9), size: 2.1, sizeAttenuation: false })))
  }

  /** The water bends the mirror picture of the city into long broken streaks. */
  private sea(e: Engine) {
    const m = new THREE.ShaderMaterial({
      uniforms: { t: this.time, uMirror: e.mirrorTex, uSize: e.mirrorSize, home },
      vertexShader: 'uniform mat4 home; varying vec3 w; varying vec2 own; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; own = ( home * vec4( w, 1.0 ) ).xz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
      fragmentShader: `
        uniform float t; uniform sampler2D uMirror; uniform vec2 uSize; varying vec3 w; varying vec2 own;
        float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
        float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        float wave( vec2 p ) { return n( p * 0.55 + vec2( t * 0.5, t * 0.32 ) ) * 0.6 + n( p * vec2( 1.3, 1.7 ) - vec2( t * 0.62, -t * 0.4 ) ) * 0.3 + n( p * 4.1 + t * 0.9 ) * 0.13 + n( p * 0.09 + t * 0.12 ) * 0.9; }
        void main() {
          vec3 v = cameraPosition - w; float far = length( v ); v /= far;
          vec2 p = own * vec2( 1.0, 0.75 ); float s = 0.12 + far * 0.0016;
          float a = wave( p ), dx = ( wave( p + vec2( s, 0.0 ) ) - a ) / s, dz = ( wave( p + vec2( 0.0, s ) ) - a ) / s;
          float calm = 1.0 / ( 1.0 + far * 0.011 );
          vec2 uv = gl_FragCoord.xy / uSize; uv.x = 1.0 - uv.x;
          vec3 c = vec3( 0.0 ); float sum = 0.0;
          for ( int i = 0; i < 9; i ++ ) { // light smears towards you far more than sideways
            float k = float( i ) / 8.0, g = 1.0 - k * 0.72;
            vec2 o = vec2( dx * 0.030 * calm + dx * 0.0035, abs( dz ) * 0.055 * calm + k * ( 0.07 + 0.15 * calm ) + dz * 0.012 );
            c += textureLod( uMirror, uv + o, 1.0 + k * 1.6 ).rgb * g; sum += g;
          }
          c /= sum;
          // rough water throws the dull sky away and keeps the lights
          float lum = max( c.r, max( c.g, c.b ) ); c *= mix( 0.30, 1.42, smoothstep( 0.05, 0.34, lum ) );
          float facing = 0.03 + 0.97 * pow( 1.0 - clamp( v.y + dz * 0.10 * calm, 0.0, 1.0 ), 5.0 );
          c = c * ( 0.22 + 0.95 * facing ) * ( 0.62 + 0.75 * smoothstep( 0.55, 1.35, a ) );
          c += vec3( 0.004, 0.007, 0.010 );
          c = mix( c, vec3( 0.03, 0.028, 0.036 ), 1.0 - exp( -far / 6500.0 ) );
          gl_FragColor = vec4( c, 1.0 );
        }`,
    })
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(12000, 4000).rotateX(-Math.PI / 2), m)
    this.water.position.set(0, -2.4, -2003.2)
    this.root.add(this.water)
    e.floor.push(this.water)
  }

  private boats() {
    const lampM = (c: string, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })
    const put = (g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o }
    // Star Ferry: green hull, white upper deck, two rows of lit windows, the same at both ends
    const F = this.ferry
    const side = sign(2048, 640, (c, w, h) => {
      c.clearRect(0, 0, w, h)
      const g = c.createLinearGradient(0, 330, 0, 640)
      g.addColorStop(0, '#0d3524'); g.addColorStop(0.5, '#082318'); g.addColorStop(1, '#02090a')
      c.fillStyle = g
      c.beginPath(); c.moveTo(0, 372); c.lineTo(2048, 372); c.quadraticCurveTo(1990, 560, 1850, 640); c.lineTo(198, 640); c.quadraticCurveTo(58, 560, 0, 372); c.fill()
      c.fillStyle = '#8f8a78'; c.fillRect(6, 366, 2036, 9); c.fillRect(120, 205, 1808, 8)
      // the lower deck, painted green, and the upper, cream
      c.fillStyle = '#0c2d1f'; c.fillRect(130, 213, 1788, 153)
      c.fillStyle = '#3b382e'; c.fillRect(200, 70, 1648, 135)
      c.fillStyle = '#6d6857'; c.fillRect(170, 54, 1708, 18)
      const room = (x: number, y: number, W: number, H: number, k: number) => {
        const q = c.createLinearGradient(0, y, 0, y + H)
        q.addColorStop(0, `rgba(255,226,170,${k})`); q.addColorStop(0.5, `rgba(232,172,98,${k * 0.8})`); q.addColorStop(1, `rgba(96,58,26,${k * 0.7})`)
        c.fillStyle = '#120c07'; c.fillRect(x, y, W, H); c.fillStyle = q; c.fillRect(x + 2, y + 2, W - 4, H - 4)
      }
      for (let i = 0; i < 26; i++) {
        room(222 + i * 62, 92, 54, 72, 0.95 - ((i * 7) % 5) * 0.09)
        room(160 + i * 67, 238, 55, 74, 0.66 - ((i * 5) % 4) * 0.1)
        if (i % 3 !== 1) { c.fillStyle = '#1a100a'; c.beginPath(); c.arc(248 + i * 62, 142, 8, 0, 7); c.fill(); c.fillRect(238 + i * 62, 148, 21, 16) } // people at the rail
      }
      c.strokeStyle = '#b9b29a'; c.lineWidth = 5
      for (let i = 0; i < 11; i++) { c.beginPath(); c.arc(260 + i * 153, 345, 12, 0, 7); c.stroke() }
      c.fillStyle = '#c9c2a8'; c.font = '700 50px "StationSong", serif'; c.fillText('天星小輪', 880, 462)
    })
    const flat = (m: THREE.Texture, k: number) => new THREE.MeshBasicMaterial({ map: m, color: new THREE.Color(k, k, k), transparent: true, side: THREE.DoubleSide })
    put(F, new THREE.PlaneGeometry(35, 10.9), flat(side, 0.8), 0, 5.2, 4)
    put(F, new THREE.BoxGeometry(27, 4.6, 7.6), lampM('#0a0e0c', 1), 0, 7.0, 0)
    put(F, new THREE.BoxGeometry(29.5, 0.25, 8.2), lampM('#3a372c', 0.5), 0, 9.55, 0)
    for (const s of [-1, 1]) { put(F, new THREE.BoxGeometry(2.6, 1.9, 4), lampM('#4b4738', 0.5), s * 10, 10.6, 0); put(F, new THREE.PlaneGeometry(2.1, 0.7), lampM('#ffcf8a', 0.5), s * 10, 10.9, 2.02); put(F, new THREE.CylinderGeometry(0.06, 0.06, 6), lampM('#777', 0.4), s * 7, 12.4, 0) }
    put(F, new THREE.CylinderGeometry(0.95, 1.05, 3.2, 20), lampM('#6b6654', 0.45), 0, 11.2, 0)
    put(F, new THREE.CylinderGeometry(0.97, 0.97, 0.7, 20), lampM('#101010', 1), 0, 12.6, 0)
    put(F, new THREE.SphereGeometry(0.17, 8, 6), lampM('#ffffff', 6), 7, 15.5, 0)
    F.position.set(-160, -2.4, -150)
    // the red-sailed junk
    const J = this.junk
    const jh = new THREE.Shape([[-13, 4.4], [-11, 0.4], [9, 0], [14, 3.2], [9, 2.6], [-7, 2.6]].map(([x, y]) => new THREE.Vector2(x, y)))
    put(J, new THREE.ExtrudeGeometry(jh, { depth: 5, bevelEnabled: false }).translate(0, 0, -2.5), lampM('#4a2412', 0.5), 0, 0, 0)
    for (let i = 0; i < 18; i++) put(J, new THREE.SphereGeometry(0.16, 8, 6), lampM('#ffc06a', 3), -8 + (i % 9) * 2, 3.3, i < 9 ? 2.5 : -2.5)
    const sail = (x: number, w: number, h: number) => {
      const s = new THREE.Shape([[0, 0], [w, 0.8], [w * 0.92, h * 0.55], [w * 0.55, h], [-w * 0.08, h * 0.86]].map(([a, b]) => new THREE.Vector2(a, b)))
      const g = new THREE.ShapeGeometry(s, 8)
      const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: `varying vec3 p; void main() { float rib = smoothstep( 0.04, 0.0, abs( fract( p.y / 1.9 + p.x * 0.03 ) - 0.5 ) ); vec3 c = vec3( 0.62, 0.035, 0.025 ) * ( 0.22 + 0.95 * exp( -p.y / 7.0 ) ); gl_FragColor = vec4( mix( c, c * 0.35, rib ), 1.0 ); }` })
      put(J, g, m, x, 4.2, 0)
      put(J, new THREE.CylinderGeometry(0.13, 0.16, h + 2.5, 8), lampM('#2a1a10', 0.6), x + 0.3, 4 + h / 2, -0.1)
    }
    sail(-9, 6, 10); sail(-3, 8, 14.5); sail(5.5, 5.4, 9.5)
    J.position.set(120, -2.4, -230)
    this.root.add(F, J, this.street.root)
  }

  /** The promenade: wet granite, a steel rail, lamps, and Exit J of East Tsim Sha Tsui station. */
  private shore(e: Engine) {
    const g = this.root
    const stone = new THREE.ShaderMaterial({
      uniforms: { uMirror: e.mirrorTex, uSize: e.mirrorSize, home },
      vertexShader: 'uniform mat4 home; varying vec3 w; varying vec3 v_; void main() { vec4 q = modelMatrix * vec4( position, 1.0 ); w = ( home * q ).xyz; v_ = cameraPosition - q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: `
        uniform sampler2D uMirror; uniform vec2 uSize; varying vec3 w; varying vec3 v_;
        float h( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
        float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        void main() {
          vec2 q = w.xz / vec2( 1.2, 0.6 ); q.x += step( 0.5, fract( q.y * 0.5 ) ) * 0.5;
          vec2 id = floor( q ), f = fract( q ), px = fwidth( q );
          float joint = max( 1.0 - smoothstep( 0.006, 0.012 + px.x, min( f.x, 1.0 - f.x ) ), 1.0 - smoothstep( 0.012, 0.022 + px.y, min( f.y, 1.0 - f.y ) ) );
          float grain = n( w.xz * 90.0 ) * 0.5 + n( w.xz * 38.0 ) * 0.5;
          vec3 base = vec3( 0.16, 0.155, 0.15 ) * ( 0.72 + 0.4 * h( id ) ) * ( 0.8 + 0.4 * grain );
          float wet = smoothstep( 0.40, 0.66, n( w.xz * 0.55 ) * 0.6 + n( w.xz * 1.9 + 4.0 ) * 0.4 );
          // light: a row of lamps, and the glow of the station's way in
          float lamp = 0.0; float mid = clamp( floor( ( w.x - 3.0 ) / 11.0 + 0.5 ), 0.0, 8.0 ); for ( int i = -3; i <= 3; i ++ ) { vec2 d = w.xz - vec2( ( mid + float( i ) ) * 11.0 + 3.0, 6.4 ); lamp += 1.0 / ( 1.0 + dot( d, d ) * 0.075 ); }
          vec2 k = w.xz - vec2( -15.2, 1.4 ); float door = 1.0 / ( 1.0 + dot( k, k ) * 0.10 );
          vec2 v2 = w.xz - vec2( 9.1, 6.0 ); float van = 1.0 / ( 1.0 + dot( v2, v2 ) * 0.42 );
          vec2 v3 = w.xz - vec2( ${FIR.x.toFixed(2)}, ${FIR.z.toFixed(2)} ); van += ${christmas() ? '1.1' : '0.0'} / ( 1.0 + dot( v3, v3 ) * 0.16 );
          vec3 light = vec3( 1.0, 0.86, 0.66 ) * van * 0.7 + vec3( 1.0, 0.74, 0.47 ) * lamp * 0.42 + vec3( 0.95, 0.98, 1.0 ) * door * 0.85 + vec3( 0.05, 0.055, 0.08 );
          vec3 c = base * light * mix( 1.0, 0.5, wet );
          vec2 uv = gl_FragCoord.xy / uSize; uv.x = 1.0 - uv.x;
          vec3 v = normalize( v_ ); float fr = 0.04 + 0.96 * pow( 1.0 - clamp( v.y, 0.0, 1.0 ), 5.0 );
          vec3 m = vec3( 0.0 ); float lod = mix( 4.6, 1.0, wet );
          for ( int i = 0; i < 5; i ++ ) m += textureLod( uMirror, uv + vec2( ( grain - 0.5 ) * 0.004, float( i ) * mix( 0.03, 0.008, wet ) ), lod ).rgb;
          c += m / 5.0 * fr * mix( 0.45, 1.0, wet ) + m / 5.0 * wet * 0.05;
          c *= 1.0 - joint * 0.6;
          gl_FragColor = vec4( c, 1.0 );
        }`,
    })
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(190, 13).rotateX(-Math.PI / 2), stone)
    this.floor.position.set(50, 0, 3.3)
    g.add(this.floor)
    e.floor.push(this.floor)
    const env = (c: string, rough: number, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, envMapIntensity: 1.6 })
    const steel = env('#b9bdc2', 0.28, 1), dark = env('#16181c', 0.45, 0.4), pale = env('#8d8a84', 0.8)
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o }
    add(new THREE.BoxGeometry(190, 0.28, 0.5), pale, 50, 0.14, -3.0)
    add(new THREE.BoxGeometry(190, 3, 0.2), dark, 50, -1.6, -3.2)
    // rail
    const rail = (y: number, r: number, m = steel) => { const o = add(new THREE.CylinderGeometry(r, r, 190, 14), m, 50, y, -2.95); o.rotation.z = Math.PI / 2 }
    rail(1.12, 0.036)
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.85, 0.09), steel, 127), M = new THREE.Matrix4()
    for (let i = 0; i < 127; i++) posts.setMatrixAt(i, M.makeTranslation(-45 + i * 1.5, 0.7, -2.95))
    g.add(posts)
    // the cables, in lengths from post to post
    const cables = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.014, 0.014), new THREE.MeshBasicMaterial({ color: '#5b5450' }), 508)
    for (let i = 0; i < 508; i++) cables.setMatrixAt(i, M.makeTranslation(-44.25 + (i % 127) * 1.5, 0.42 + Math.floor(i / 127) * 0.16, -2.95))
    g.add(cables)
    // warm strip under the handrail
    add(new THREE.BoxGeometry(190, 0.012, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc98a').multiplyScalar(1.3) }), 50, 1.078, -2.93)
    // lamps
    for (let i = -3; i <= 11; i++) {
      const x = i * 11 + 3
      add(new THREE.CylinderGeometry(0.055, 0.075, 5.2, 12), dark, x, 2.6, 6.6)
      add(new THREE.BoxGeometry(0.24, 0.07, 1.5), dark, x, 5.2, 6.0)
      add(new THREE.BoxGeometry(0.16, 0.02, 1.1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a8').multiplyScalar(5) }), x, 5.155, 5.9)
    }
    // Exit J: a glass box over the stairs, open towards you as you walk along the water
    const ex = -15, gl = new THREE.MeshStandardMaterial({ color: '#0a1014', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.2, envMapIntensity: 2 })
    const lampW = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4e2').multiplyScalar(4) })
    const inner = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { home },
      vertexShader: 'uniform mat4 home; varying vec3 w; varying vec3 n; void main() { vec4 q = modelMatrix * vec4( position, 1.0 ); w = ( home * q ).xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: `varying vec3 w; varying vec3 n; void main() {
        vec2 q = abs( n.x ) > 0.5 ? w.zy : w.xy; vec2 f = abs( fract( q / vec2( 0.6, 0.3 ) ) - 0.5 );
        float joint = smoothstep( 0.485, 0.495, max( f.x, f.y ) );
        // the station's light comes up from below; the canopy's lamps fall off on the way down
        float deep = clamp( ( -16.0 - w.x ) / 7.0, 0.0, 1.0 );
        float lamp = 0.22 * exp( -abs( w.y - 2.4 ) / 1.5 ) + 0.13 + 0.52 * deep * deep;
        vec3 c = mix( vec3( 0.80, 0.73, 0.62 ), vec3( 0.84, 0.84, 0.80 ), deep ) * lamp * ( 1.0 - 0.35 * joint );
        gl_FragColor = vec4( c * 0.55, 1.0 ); }`,
    })
    add(new THREE.BoxGeometry(8.4, 0.22, 4.4), dark, ex - 4, 3.15, 1.4)
    for (const z of [-0.7, 3.5]) {
      add(new THREE.BoxGeometry(8, 2.4, 0.03), gl, ex - 4, 1.85, z)
      add(new THREE.BoxGeometry(8, 0.66, 0.16), pale, ex - 4, 0.33, z)
      for (let i = 0; i <= 4; i++) add(new THREE.BoxGeometry(0.07, 3.05, 0.1), steel, ex - i * 2, 1.52, z)
    }
    for (const z of [0.3, 2.5]) add(new THREE.BoxGeometry(7.4, 0.03, 0.12), lampW, ex - 4.2, 3.02, z)
    // steps down, lit from above
    for (let i = 0; i < 22; i++) {
      const s = add(new THREE.BoxGeometry(0.32, 0.17, 3.9), new THREE.MeshBasicMaterial({ color: new THREE.Color('#a39d92').multiplyScalar(0.13 + i * 0.012) }), ex - 0.75 - i * 0.3, -0.085 - i * 0.16, 1.4)
      s.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 3.9).translate(0.15, 0.087, 0), new THREE.MeshBasicMaterial({ color: '#8f7a22' })))
    }
    for (const z of [-0.62, 3.42]) add(new THREE.BoxGeometry(8, 4.4, 0.05), inner, ex - 4.4, -2.1, z)
    add(new THREE.BoxGeometry(0.1, 7, 4.2), inner, ex - 8.2, -2.6, 1.4)
    // the ceiling goes down with the steps, with its lights and the handrails
    const slope = Math.atan(0.16 / 0.3), L = 7.4, sx = ex - 1.7 - (L / 2) * Math.cos(slope), sy = 3.02 - (L / 2) * Math.sin(slope)
    const down = new THREE.Group()
    down.position.set(sx, sy, 1.4); down.rotation.z = slope
    g.add(down)
    down.add(new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 4.1), inner))
    for (const z of [-1.1, 1.1]) for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.03, 0.14), lampW); m.position.set(-2.8 + i * 1.8, -0.05, z); down.add(m) }
    for (const z of [-1.86, 1.86]) for (const y of [-2.42, -2.68]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, L, 10).rotateZ(Math.PI / 2), steel); m.position.set(0.6, y, z); down.add(m) }
    const hole = add(new THREE.PlaneGeometry(6.9, 3.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false }), ex - 4.05, 0.004, 1.4)
    hole.renderOrder = -5
    ;(stone as THREE.ShaderMaterial).fragmentShader = stone.fragmentShader.replace('void main() {\n          vec2 q', `void main() {\n          if ( w.x < ${(ex - 0.6).toFixed(2)} && w.x > ${(ex - 7.5).toFixed(2)} && w.z > -0.6 && w.z < 3.4 ) discard;\n          vec2 q`)
    g.remove(hole)
    // its sign, as on the real one: line colour, name, exit letter
    const face = sign(1408, 224, (c, w, h) => {
      c.fillStyle = '#141c29'; c.fillRect(0, 0, w, h)
      c.fillStyle = '#ffcd1f'; c.fillRect(34, 32, 160, 160)
      c.fillStyle = '#141c29'; c.font = '700 150px "StationSans", sans-serif'; c.textAlign = 'center'; c.fillText('J', 114, 165)
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = '700 92px "StationSong", serif'; c.fillText('尖東站', 236, 112)
      c.font = '600 50px "StationSans", sans-serif'; c.fillText('East Tsim Sha Tsui Station', 238, 178)
      c.font = '700 60px "StationSong", serif'; c.fillText('維港文化匯', 950, 104)
      c.font = '500 40px "StationSans", sans-serif'; c.fillText('Victoria Dockside', 952, 172)
    })
    const band = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.668), new THREE.MeshBasicMaterial({ map: face, color: new THREE.Color(0.85, 0.85, 0.85) }))
    band.position.set(ex + 0.24, 3.02, 1.4); band.rotation.y = Math.PI / 2
    g.add(band)
    add(new THREE.BoxGeometry(0.2, 0.74, 4.4), dark, ex + 0.12, 3.02, 1.4)
    for (const [x, y, z, c, k] of [[3, 4.9, 5.2, '#ffcf96', 26], [-8, 4.9, 5.2, '#ffcf96', 26], [14, 4.9, 5.2, '#ffcf96', 26], [-15.5, 2.7, 1.4, '#fff1dc', 12]] as [number, number, number, string, number][]) {
      const l = new THREE.PointLight(c, k, 16, 1.8)
      l.position.set(x, y, z)
      g.add(l)
    }
    const far = new THREE.DirectionalLight('#8f9bd8', 0.55) // the city across the water, on his front
    far.position.set(40, 14, -60)
    g.add(far, far.target, this.air) // its target goes along, or its direction would change as the harbour moves
    // the ground behind, a hedge, and the lit shopfronts of the dockside
    add(new THREE.PlaneGeometry(400, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0c0b0d' }), 0, -0.02, 39)
    add(new THREE.BoxGeometry(190, 0.75, 1.1), env('#0f1a10', 0.95), 50, 0.37, 9.9)
    // the buildings of Tsim Sha Tsui behind you: rooms with depth, not painted windows
    const hotel = rooms(4.2, 3.5, false), arcade = rooms(7.5, 6.2, true)
    const back = dice(11), towers: { x: number; z: number }[] = []
    for (let i = 0; i < 13; i++) {
      let w = 20 + back() * 16, z = 0
      const h = 34 + back() * 72, d = 24, x = -150 + i * 25
      z = 48 + back() * 22
      if (i > 4 && i < 9) { w = 23; z = 48; towers.push({ x, z: z - d / 2 - 0.25 }) } // the ones that wear lights stand in one row
      add(new THREE.BoxGeometry(w, h, d), hotel, x, 6 + h / 2, z).renderOrder = -1
      const crown = new THREE.Color(back() > 0.5 ? '#ffd9a0' : '#bcd4ff').multiplyScalar(0.7)
      add(new THREE.BoxGeometry(w + 0.3, 0.4, d + 0.3), new THREE.MeshBasicMaterial({ color: crown }), x, 6 + h, z)
    }
    add(new THREE.BoxGeometry(330, 6.2, 14), arcade, 0, 3.1, 37)
    add(new THREE.BoxGeometry(330, 0.5, 15.6), new THREE.MeshBasicMaterial({ color: '#15120f' }), 0, 6.4, 37)
    add(new THREE.BoxGeometry(330, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc98a').multiplyScalar(2.2) }), 0, 6.12, 29.4)
    this.neon = new Neon(towers)
    this.root.add(this.neon.root)
  }

  /** The landmark under a point of the picture (-1 to 1), and where its top is in that picture. */
  what(x: number, y: number, c: THREE.Camera): { name: string; x: number; y: number; id?: string } | null {
    const p = new THREE.Vector3(), q = new THREE.Vector3()
    for (const s of this.names) { // the signs first: they are small, so a little more than the sign itself counts
      p.set(s.x - s.w * 0.55, s.y - s.h * 0.75, s.z).applyMatrix4(this.root.matrixWorld).project(c); q.set(s.x + s.w * 0.55, s.y + s.h * 0.75, s.z).applyMatrix4(this.root.matrixWorld).project(c)
      if (p.z < 1 && x > p.x && x < q.x && y > p.y && y < q.y) return { name: STATIONS.find((k) => k.id === s.id)!.name, x: (p.x + q.x) / 2, y: q.y, id: s.id }
    }
    const top = new THREE.Vector3(), foot = new THREE.Vector3()
    let best: { name: string; x: number; y: number } | null = null, near = 1e9
    for (const q of this.icons) {
      top.set(q.x, q.h, q.z).applyMatrix4(this.root.matrixWorld); foot.set(q.x, 0, q.z).applyMatrix4(this.root.matrixWorld)
      const d = Math.hypot(top.x - c.position.x, top.z - c.position.z)
      top.project(c); foot.project(c)
      if (top.z > 1 || d > near) continue
      const half = Math.max(0.012, Math.abs(top.y - foot.y) * (q.w / q.h) * 0.5 / (c as THREE.PerspectiveCamera).aspect)
      if (Math.abs(x - top.x) < half && y < top.y + 0.02 && y > foot.y) { best = { name: q.name, x: top.x, y: top.y }; near = d }
    }
    return best
  }

  /** every building with a name, to be played */
  skyline!: Skyline
  shells = new Fireworks()
  street = new Street()
  private neon!: Neon
  /** For whoever has stamped all six stations. */
  fireworks() { if (!this.shells.points.parent) this.root.add(this.shells.points); this.shells.start() }

  step(dt: number, camera: THREE.Vector3) {
    this.root.updateMatrixWorld()
    home.value.copy(this.root.matrixWorld).invert()
    const eye = this.eye.copy(camera).applyMatrix4(home.value)
    this.air.position.set(0, 1, 0).applyMatrix4(home.value) // a sky light shines from where it stands to the world's middle
    this.time.value += dt
    this.street.step(dt, eye.x, eye.z)
    this.shells.step(dt)
    this.neon.step(dt)
    this.drones.step(dt)
    const t = this.time.value
    this.ferry.position.x = 20 - 230 * Math.cos(t * 0.0226 + 1.12) // over and back: she is the same at both ends
    this.ferry.position.y = -2.5 + Math.sin(t * 0.9) * 0.08
    this.ferry.rotation.x = Math.sin(t * 0.7) * 0.008
    const a = t * 0.0081 + 0.6 // out and back on a long loop, the bow first
    this.junk.position.x = 210 * Math.cos(a); this.junk.position.z = -230 + 22 * Math.sin(a)
    this.junk.rotation.y = Math.atan2(-22 * Math.cos(a), -210 * Math.sin(a))
    this.junk.rotation.x = Math.sin(t * 0.6) * 0.02
    this.skyline.step(dt, eye, t)
    for (const [i, b] of this.beams.entries()) {
      b.rotation.y = Math.atan2(eye.x - b.position.x, eye.z - b.position.z)
      b.rotation.z = b.userData.tilt + Math.sin(t * 0.16 + i * 1.3) * 0.42
    }
  }
}
