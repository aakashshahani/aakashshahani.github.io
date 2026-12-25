import * as THREE from 'three'
import { skills } from '../data/content'
import type { Engine } from './engine'
import type { Ground } from './people'
import { sign } from './signs'
import * as sound from './sound'
import { EXITS, SEATS, beenAway, hands, type Seat } from './stands'
import { Bag, FLAT_V, GOLDEN, LAMP, LIGHT, METAL, NOISE, PLASTER, SANS, SEEN, SIGN_V, SOLID_F, SOLID_V, STACK, TILES, WET, breath, hue, put, type C, type Cell, type Three } from './night'

/** A cha chaan teng, the tea café of old Hong Kong: booths down both sides, fans turning, milk tea and pineapple
 * buns at the counter, and over it the menu, five set meals of what he works with. It runs along x, the street
 * door behind him, the counter ahead. */

const X0 = -6.4, X1 = 7.6, Z = 3.1, H = 3.1
const MOSAIC = 20, WOOD = 21, VINYL = 22, FORMICA = 23, PAINT = 24
const TUBES = [-5.2, -2.2, 0.9, 5.2, 6.8]
const BOOTHS = [-3.9, -1.95, 0, 1.95]
/** which booth is his: nobody sits there and nothing is left on its tables */
const MINE = 1
/** the fans: slow, fast, off */
const FAN = [1, 2.2, 0]
export type Dish = 'tea' | 'lemon' | 'toast' | 'bun'

/** The light in here: tubes along the ceiling, and what the pale walls give back. Same names as outside, so the same shapes can be lit by it. */
const INDOORS = `
  precision highp float; uniform float t, lamps;
  const vec3 NIGHT = vec3( 0.0 );
  vec3 lit( vec3 p ) {
    vec3 g = vec3( 0.100, 0.093, 0.080 ) * ( 0.55 + 0.38 * smoothstep( 0.0, 2.4, p.y ) );
    ${TUBES.map((x) => `{ vec3 d = vec3( ${x.toFixed(2)}, ${(H - 0.16).toFixed(2)}, 0.0 ) - p; d.z = sign( d.z ) * max( abs( d.z ) - 0.95, 0.0 ); g += vec3( 0.93, 0.97, 0.89 ) * 0.56 / ( 0.75 + dot( d, d ) ); }`).join('\n    ')}
    // and a lamp low over every table
    float z = abs( p.z ) - 2.05; ${BOOTHS.map((x) => `{ vec3 d = vec3( ${x.toFixed(2)} - p.x, 1.80 - p.y, z ); float down = smoothstep( -0.12, 0.35, d.y / ( length( d ) + 0.02 ) ); g += vec3( 1.0, 0.60, 0.24 ) * 0.86 * ( 0.10 + 0.90 * down ) / ( 0.30 + dot( d, d ) * 1.5 ); }`).join(' ')}
    // less of it reaches the corners, where two walls meet or a wall meets the ceiling
    float side = max( ${Z.toFixed(2)} - abs( p.z ), 0.0 ), top = max( ${H.toFixed(2)} - p.y, 0.0 ), end = min( max( p.x - ${X0.toFixed(2)}, 0.0 ), max( ${X1.toFixed(2)} - p.x, 0.0 ) );
    g *= ( 1.0 - 0.46 * exp( -( side + top ) * 4.2 ) ) * ( 1.0 - 0.34 * exp( -( side + end ) * 4.0 ) ) * ( 1.0 - 0.34 * exp( -( top + end ) * 4.0 ) );
    return g * lamps * mix( 1.0, 0.72, smoothstep( 0.9, 0.2, p.y ) * smoothstep( 0.8, 1.3, abs( p.z ) ) ); // under the tables
  }
  vec3 way( vec3 p ) { vec3 a = vec3( 0.0 ); float s = 0.35; ${TUBES.map((x) => `{ vec3 d = vec3( ${x.toFixed(2)}, ${(H - 0.16).toFixed(2)}, 0.0 ) - p; float l = 1.0 / ( 0.75 + dot( d, d ) ); a += normalize( d ) * l; s += l; }`).join(' ')} return a / s; }
  vec3 air( vec3 c, vec3 p ) { return c + vec3( 0.010, 0.0085, 0.006 ) * min( distance( p, cameraPosition ), 14.0 ) * 0.22; }
  vec3 across( vec3 p, vec3 r ) { // the tubes, as something shiny sees them
    if ( r.y < 0.02 ) return vec3( 0.10, 0.085, 0.06 ); vec3 q = p + r * ( ( ${H.toFixed(2)} - p.y ) / r.y ); vec3 g = vec3( 0.16, 0.135, 0.10 );
    ${TUBES.map((x) => `g += vec3( 5.0, 4.4, 3.4 ) * smoothstep( 0.16, 0.04, abs( q.x - ${x.toFixed(2)} ) ) * smoothstep( 1.0, 0.85, abs( q.z ) );`).join(' ')} return g; }`

const MORE = `if ( kind == ${MOSAIC} ) {
      // little square tiles, a darker one here and there, and a band of colour at the top
      vec2 g = q / 0.052, f = abs( fract( g ) - 0.5 ), px = fwidth( g ), id = floor( g ); float s = 1.0 - smoothstep( 0.25, 0.8, max( px.x, px.y ) );
      a = mix( a, a * ( 0.80 + 0.34 * h1( id ) ), s ); if ( k.y > 0.5 ) { float m = mod( id.x + id.y, 8.0 ), o = mod( id.x - id.y, 8.0 ); a = mix( a, vec3( 0.055, 0.20, 0.13 ), max( step( m, 0.5 ), step( o, 0.5 ) ) * s * 0.9 ); }
      a *= mix( 0.93, 1.0 - 0.42 * max( smoothstep( 0.42 - px.x, 0.47, f.x ), smoothstep( 0.42 - px.y, 0.47, f.y ) ), s ); gloss = 0.55;
    } else if ( kind == ${PAINT} ) {
      // gloss paint over forty years: patchy, browner towards the ceiling, a crack or two, and the shadow under each strip of paper
      float old = ns( q * 0.9 + 3.0 ) * 0.6 + ns( q * 3.4 ) * 0.4, top = abs( n.y ) > 0.5 ? 0.55 : smoothstep( 2.2, 3.1, w.y );
      a *= 0.86 + 0.24 * old; a = mix( a, a * vec3( 0.90, 0.76, 0.54 ), smoothstep( 0.42, 0.85, ns( q * vec2( 1.7, 0.6 ) + 9.0 ) ) * top * 0.75 );
      float c = abs( ns( q * 1.6 + ns( q * 5.0 ) * 0.5 ) - 0.5 ); a *= 1.0 - 0.34 * smoothstep( 0.010, 0.002, c ) * smoothstep( 0.60, 0.72, ns( q * 0.8 + 21.0 ) ); a *= 0.97 + 0.06 * ns( q * 40.0 );
      if ( abs( n.z ) > 0.5 ) { float i = clamp( floor( ( w.x + 4.9 ) / 0.68 + 0.5 ), 0.0, 11.0 ); vec2 d = abs( vec2( w.x + 4.9 - i * 0.68 - 0.012, w.y - 2.105 ) ) - vec2( 0.135, 0.54 ); a *= 1.0 - 0.42 * smoothstep( 0.05, -0.02, max( d.x, d.y ) ); }
      gloss = 0.22;
    } else if ( kind == ${WOOD} ) { vec2 g = abs( n.y ) > 0.5 ? w.zx : vec2( w.x + w.z, w.y ); if ( k.y > 0.5 ) g = g.yx; a *= 0.62 + 0.5 * ns( vec2( g.x * 2.0, g.y * 34.0 ) + 3.0 ) + 0.16 * ns( vec2( g.x * 5.0, g.y * 120.0 ) ); gloss = 0.4;
    } else if ( kind == ${VINYL} ) { float pad = abs( fract( ( u.x ) * k.y ) - 0.5 ); a *= 0.72 + 0.4 * smoothstep( 0.5, 0.42, pad ); a *= 0.9 + 0.2 * ns( q * 60.0 ); gloss = 0.8;
    } else if ( kind == ${FORMICA} ) { a *= 0.94 + 0.10 * ns( q * 26.0 ); a = mix( a, a * 0.7, smoothstep( 0.62, 0.72, ns( q * vec2( 90.0, 70.0 ) ) ) * 0.5 ); gloss = 0.9;
    } else if ( kind == ${PLASTER} || kind == ${TILES} ) {`

const FLOOR_F = `varying vec3 w; ${INDOORS} ${NOISE} ${WET}
  void main() {
    vec3 V = normalize( cameraPosition - w ); vec2 p = w.xz, g = p / 0.05, id = floor( g ), f = abs( fract( g ) - 0.5 ), px = fwidth( g );
    float s = 1.0 - smoothstep( 0.3, 0.9, max( px.x, px.y ) ), row = abs( p.y );
    // white, with a green key along the aisle and red diamonds down the middle
    vec3 white = vec3( 0.50, 0.47, 0.40 ), green = vec3( 0.045, 0.17, 0.12 ), red = vec3( 0.38, 0.07, 0.045 ), a = white;
    float lane = abs( id.y + 0.5 ), m = mod( id.x, 24.0 ) - 11.5; float dia = abs( m ) + lane;
    if ( dia < 7.0 && dia > 4.6 ) a = green; if ( dia < 3.2 ) a = red;
    if ( ( lane > 12.0 && lane < 13.0 ) || ( lane > 15.0 && lane < 16.0 ) ) a = green; if ( lane > 13.0 && lane < 15.0 && mod( id.x, 4.0 ) < 2.0 ) a = red;
    if ( lane > 17.0 && mod( id.x, 6.0 ) < 1.0 && mod( id.y, 6.0 ) < 1.0 ) a = green;
    a = mix( mix( white, green, 0.16 ), a, mix( 0.55, 1.0, s ) );
    a *= mix( 1.0, 0.82 + 0.34 * h1( id ), s ) * ( 1.0 - 0.45 * s * max( smoothstep( 0.42 - px.x, 0.47, f.x ), smoothstep( 0.42 - px.y, 0.47, f.y ) ) ) * ( 0.78 + 0.34 * ns( p * 1.1 + 4.0 ) );
    a *= mix( 0.42, 1.0, smoothstep( 1.45, 0.80, row ) + step( 3.1, p.x ) * 0.6 ); // in the shade of the booths
    vec3 N = normalize( vec3( ( h1( id ) - 0.5 ) * 0.03 * s, 1.0, ( h1( id + 9.0 ) - 0.5 ) * 0.03 * s ) ); float fr = 0.04 + 0.7 * pow( 1.0 - clamp( dot( N, V ), 0.0, 1.0 ), 4.0 );
    gl_FragColor = vec4( air( a * lit( w + vec3( 0.0, 0.3, 0.0 ) ) * 1.15 + seen( w, N, V, 2.2, 0.02 ) * fr, w ), 1.0 );
  }`

const STREET_F = `varying vec3 w; uniform sampler2D view; ${INDOORS} ${NOISE}
  // the street outside, out of focus: a photograph of this site's own neon street, taken through a wide lens
  vec3 far( vec2 p ) { vec3 c = texture2D( view, vec2( 0.5 - p.x / 37.0, ( p.y + 4.0 ) / 15.0 ) ).rgb; return c * c * 0.52; }
  float lies( float a, float b, float v, float e ) { return smoothstep( a - e, a + e, v ) * smoothstep( b + e, b - e, v ); }
  vec3 street( vec2 g, vec2 V ) {
    vec3 c = far( g + V * 14.0 ); vec2 p = g + V * 6.5;
    for ( int i = 0; i < 3; i++ ) { // what goes by: a bus, a taxi, a minibus
      float f = float( i ), way = i == 1 ? -1.0 : 1.0, l = i == 0 ? 5.4 : i == 1 ? 2.1 : 3.2, h = i == 0 ? 4.3 : i == 1 ? 1.45 : 2.5, x = ( mod( t * ( 4.6 + f * 1.3 ) + f * 23.0, 74.0 ) - 37.0 ) * way, q = p.x - x;
      vec3 body = i == 0 ? vec3( 0.085, 0.012, 0.012 ) : i == 1 ? vec3( 0.075, 0.006, 0.008 ) : vec3( 0.075, 0.080, 0.070 ), glow = i == 1 ? vec3( 0.03, 0.035, 0.05 ) : vec3( 0.46, 0.40, 0.29 );
      float on = lies( -l, l, q, 0.22 ) * lies( 0.2, h, p.y, 0.18 ), pane = lies( -l + 0.3, l - 0.3, q, 0.2 ) * ( i == 0 ? lies( 1.35, 2.05, p.y, 0.16 ) + lies( 3.0, 3.75, p.y, 0.16 ) : i == 1 ? lies( 0.95, 1.3, p.y, 0.14 ) * 0.8 : lies( 1.3, 1.95, p.y, 0.16 ) ) * ( 0.80 + 0.20 * sin( q * 5.2 ) );
      c = mix( c, mix( body, glow, clamp( pane, 0.0, 1.0 ) ), on * 0.94 );
      c += vec3( 1.0, 0.90, 0.68 ) * smoothstep( 0.30, 0.20, length( p - vec2( x + way * l, 0.72 ) ) ) * 0.9 + vec3( 1.0, 0.04, 0.03 ) * smoothstep( 0.26, 0.17, length( p - vec2( x - way * l, 0.80 ) ) ) * 0.6;
    }
    return c;
  }
  void main() {
    vec3 V = normalize( w - cameraPosition ); vec2 g = w.zy, d = V.zy / max( abs( V.x ), 0.16 ); vec3 c = street( g, d );
    // rain: beads that hold still, each with the street upside down in it, and a few that run
    vec2 q = g * 26.0, id = floor( q ), o = fract( q ) - 0.5 + ( vec2( h1( id + 3.0 ), h1( id + 8.0 ) ) - 0.5 ) * 0.5; float r = 0.10 + 0.20 * h1( id + 5.0 ), b = step( 0.62, h1( id ) ) * smoothstep( r, r * 0.72, length( o ) );
    vec2 k = vec2( g.x * 9.0, g.y ); float lane = floor( k.x ), go = fract( g.y * 0.42 + t * ( 0.05 + 0.07 * h0( lane ) ) + h0( lane + 4.0 ) ), e = ( fract( k.x ) - 0.5 + 0.18 * sin( g.y * 9.0 + lane ) ) / 9.0; vec2 run = vec2( e, ( go - 0.08 ) / 0.42 ) * 30.0;
    float drop = step( 0.55, h0( lane + 9.0 ) ) * smoothstep( 0.42, 0.28, length( run * vec2( 1.0, 0.7 ) ) ), tail = step( 0.55, h0( lane + 9.0 ) ) * smoothstep( 0.010, 0.004, abs( e ) ) * smoothstep( 0.45, 0.08, go ) * step( 0.08, go );
    if ( b > 0.0 ) c = mix( c, far( g + d * 14.0 - o / r * vec2( 9.0, 4.5 ) ) * 1.25, b * 0.85 );
    if ( drop > 0.0 ) c = mix( c, far( g + d * 14.0 - run * vec2( 14.0, 7.0 ) ) * 1.35, drop );
    c = mix( c, far( g + d * 14.0 + vec2( 5.0, 0.0 ) ) * 1.1, tail * 0.5 );
    c += across( w, reflect( V, vec3( 1.0, 0.0, 0.0 ) ) ) * 0.05;
    gl_FragColor = vec4( c, 1.0 );
  }`

// ---------------------------------------------------------------- everything printed
const ART = { w: 2048, h: 1536 }
const GROUPS = ['語言', '機器學習', '系統', '數據', '基建']
const SETS = ['A', 'B', 'C', 'D', 'E']
const DISHES = ['絲襪奶茶', '凍檸茶', '菠蘿油', '西多士', '公仔麵', '乾炒牛河', '紅豆冰', '蛋撻', '鴛鴦', '叉燒飯']
const CELLS: Record<string, { at: Cell; draw: (c: C, w: number, h: number) => void }> = {
  menu: { at: [0, 0, 2048, 512], draw: (c, w, h) => {
    c.fillStyle = '#fbf4de'; c.fillRect(0, 0, w, h)
    skills.forEach((g, i) => {
      const cw = w / skills.length, x = i * cw
      c.fillStyle = i % 2 ? '#0f5a3c' : '#b3141a'; c.fillRect(x + 6, 6, cw - 12, 92)
      put(c, `${SETS[i]}餐`, x + 66, 54, 58, '#ffe39a')
      put(c, GROUPS[i], x + 128 + (cw - 140) / 2, 36, 40, '#fff8e4')
      put(c, g.group, x + 128 + (cw - 140) / 2, 76, g.group.length > 16 ? 24 : 28, '#fff8e4', SANS)
      const step = (h - 116) / Math.max(8, g.items.length), size = Math.min(38, step * 0.92)
      g.items.forEach((s, j) => put(c, s, x + cw / 2, 112 + step * (j + 0.5), s.length > 21 ? size * 0.74 : size, '#241b14', SANS))
      if (i) { c.fillStyle = '#d9c99a'; c.fillRect(x - 1, 108, 3, h - 120) }
    })
  } },
  name: { at: [0, 512, 1024, 192], draw: (c, w, h) => { c.fillStyle = '#0c4a34'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f3cf62'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24); put(c, '今日餐牌', w * 0.3, h / 2 + 4, 116, '#ffe39a'); put(c, 'TODAY’S MENU', w * 0.735, h / 2 + 4, 62, '#fff8e4', SANS) } },
  ...Object.fromEntries(DISHES.map((s, i) => [`dish${i}`, { at: [i * 128, 704, 128, 512] as Cell, draw: (c: C, w: number, h: number) => { c.fillStyle = ['#f6d437', '#f7f1e0', '#f2a7b4', '#f7f1e0'][i % 4]; c.fillRect(0, 0, w, h); [...s].forEach((ch, j) => put(c, ch, w / 2, 36 + (h - 72) * ((j + 0.5) / s.length), Math.min(100, ((h - 72) / s.length) * 0.92), '#b3141a')) } }])),
  notice: { at: [1280, 704, 384, 256], draw: (c, w, h) => { c.fillStyle = '#f7f1e0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b3141a'; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20); put(c, '敬請搭枱', w / 2, 92, 82, '#b3141a'); put(c, 'PLEASE SHARE TABLES', w / 2, 186, 34, '#241b14', SANS) } },
  clock: { at: [1664, 704, 256, 256], draw: (c, w) => { c.fillStyle = '#f8f4e8'; c.fillRect(0, 0, w, w); c.strokeStyle = '#20201e'; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; c.lineWidth = i % 3 ? 5 : 11; c.beginPath(); c.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); c.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); c.stroke() } } },
}

export class Cafe {
  root = new THREE.Group()
  ground: Ground = { edges: [-6.0, 3.05, -0.55, 0.55], camera: [X0 + 0.25, 3.6, -0.95, 0.95], back: 2.1, roof: 2.35, side: 0.46, blocks: [], height: () => 0 }
  start = { x: -5.3, z: 0, heading: Math.PI / 2 }
  seats: { x: number; z: number; face: number }[] = []
  /** the booth that is left for him */
  mine = SEATS.cafe
  /** past this he has walked out of the street door */
  exit = EXITS.cafe
  /** what can be pressed */
  catAt = { x: 4.44, y: 1.22, z: 0.76 }
  fanAt = { x: -5.62, y: 1.45, z: -Z + 0.04 }
  private dishes = {} as Record<Dish, THREE.Mesh>
  private clock!: THREE.InstancedMesh
  private told = 0
  private set = 0
  private spin = 1
  private waved = 0
  /** how often it has been pressed lately, how far its arm has gone round, and how long the lamps have still to blink */
  private eager = 0
  private swung = 0
  private blink = 0
  private glows: THREE.PointLight[] = []
  private seen = 0
  private m = new THREE.Matrix4()
  private box = { t: { value: 0 }, lamps: { value: 1 } }
  private e: Engine
  private solid = new Bag()
  private faces = new Bag()
  private fans: THREE.Object3D[] = []
  private paw!: THREE.Object3D
  private steam: Three[] = []

  constructor(e: Engine) {
    this.e = e
    const a = new THREE.PointLight('#ffe2b4', 7, 8, 1.4), b = new THREE.PointLight('#ffe2b4', 7, 8, 1.4)
    a.position.set(-2.4, 2.7, 0); b.position.set(3.4, 2.7, 0)
    this.glows = [a, b]
    this.root.add(new THREE.HemisphereLight('#f4ecd4', '#5a4630', 1.15), a, b)
  }

  async build() {
    let since = performance.now()
    const run = async (all: (() => void)[]) => { for (const j of all) { j(); if (performance.now() - since > 12) { await breath(); since = performance.now() } } }
    await run([() => this.shell(), ...[-1, 1].flatMap((s) => BOOTHS.map((x, i) => () => this.booth(x, s, i))), () => this.counter(), () => this.shelf(), () => this.papers(), () => this.cat(), () => this.switchPlate()])
    let c!: C
    const art = sign(ART.w, ART.h, (q) => { c = q; q.fillStyle = '#000'; q.fillRect(0, 0, ART.w, ART.h) })
    await run(Object.values(CELLS).map(({ at, draw }) => () => { c.save(); c.beginPath(); c.rect(...at); c.clip(); c.translate(at[0], at[1]); draw(c, at[2], at[3]); c.restore() }))
    art.needsUpdate = true
    const solid = SOLID_F.replace(LIGHT, INDOORS).replace(`if ( kind == ${PLASTER} || kind == ${TILES} ) {`, MORE)
    const view = new THREE.TextureLoader().load('/station/glass.webp')
    view.wrapS = view.wrapT = THREE.MirroredRepeatWrapping
    const mat = (f: string, v = SOLID_V, o: THREE.ShaderMaterialParameters = {}, more: Record<string, THREE.IUniform> = {}) => new THREE.ShaderMaterial({ uniforms: { ...this.box, ...more }, vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, ...o })
    const things = mat(solid)
    await run([
      () => { this.root.add(this.solid.mesh(things)) },
      () => { this.root.add(this.faces.mesh(mat(`${SEEN} ${INDOORS} uniform sampler2D uArt; void main() { vec3 a = texture2D( uArt, u, -0.6 ).rgb; a *= k.x < 0.5 ? vec3( k.y ) : lit( w + n * 0.3 ) * k.y; gl_FragColor = vec4( air( a, w ), 1.0 ); }`, SIGN_V, { side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, { uArt: { value: art } }))) },
      () => {
        const f = new Bag(); f.quad([X0, 0, Z], [X1, 0, Z], [X1, 0, -Z], [X0, 0, -Z], [0, 1, 0], [1, 1, 1])
        const m = f.mesh(mat(FLOOR_F, FLAT_V, {}, { uMirror: this.e.mirrorTex })); this.root.add(m); this.e.floor.push(m)
        const g = new Bag(); g.quad([X0, 0.5, -Z], [X0, 0.5, Z], [X0, 2.7, Z], [X0, 2.7, -Z], [1, 0, 0], [1, 1, 1]); this.root.add(g.mesh(mat(STREET_F, FLAT_V, {}, { view: { value: view } })))
      },
      () => this.turning(things), () => this.vapour(), () => this.served(things), () => this.hands(),
    ])
  }

  // -------------------------------------------------------------- shapes
  private turn(x: number, y: number, z: number, line: [number, number][], c: Three, sides = 16, kind = 0, bag = this.solid) { for (let i = 0; i < line.length - 1; i++) bag.rod([x, y + line[i][1], z], [x, y + line[i + 1][1], z], line[i][0], c, sides, kind, 0, line[i + 1][0]) }
  private disc(x: number, y: number, z: number, r: number, c: Three, sides = 16, kind = 0) { for (let i = 0; i < sides; i += 2) { const p = (k: number): Three => [x + Math.cos((k / sides) * 6.2832) * r, y, z + Math.sin((k / sides) * 6.2832) * r]; this.solid.quad([x, y, z], p(i + 2), p(i + 1), p(i), [0, 1, 0], c, kind) } }
  private ball(x: number, y: number, z: number, r: number, c: Three, sides = 14, kind = 0, squash = 1) { const line: [number, number][] = []; for (let i = 0; i <= 6; i++) { const a = (i / 6 - 0.5) * Math.PI; line.push([Math.max(0.01 * r, Math.cos(a) * r), Math.sin(a) * r * squash]) } this.turn(x, y, z, line, c, sides, kind) }
  private face(id: string, x: number, y: number, z: number, w: number, h: number, axis: 'x' | 'z', dir: number, how: number, k = 1) {
    const [cx, cy, cw, ch] = CELLS[id].at, e = 0.0008, u: Cell = [cx / ART.w + e, 1 - (cy + ch) / ART.h + e, (cx + cw) / ART.w - e, 1 - cy / ART.h - e]
    const rx = axis === 'z' ? (dir * w) / 2 : 0, rz = axis === 'x' ? (-dir * w) / 2 : 0
    this.faces.quad([x - rx, y - h / 2, z - rz], [x + rx, y - h / 2, z + rz], [x + rx, y + h / 2, z + rz], [x - rx, y + h / 2, z - rz], axis === 'z' ? [0, 0, dir] : [dir, 0, 0], [1, 1, 1], how, k, 0, 0, u)
  }

  // -------------------------------------------------------------- the room
  private shell() {
    const B = this.solid, tile = hue('#a9d3b8', 0.72), cream = hue('#f2e4c0', 0.72), green = hue('#0f5a3c', 0.8), teak = hue('#7a4424', 0.7), L = X1 - X0, mid = (X0 + X1) / 2
    for (const s of [-1, 1]) {
      B.quad([X0, 0, s * Z], [X1, 0, s * Z], [X1, 1.32, s * Z], [X0, 1.32, s * Z], [0, 0, -s], tile, MOSAIC, 1)
      B.quad([X0, 1.32, s * Z], [X1, 1.32, s * Z], [X1, H, s * Z], [X0, H, s * Z], [0, 0, -s], cream, PAINT)
      B.box(mid, 1.34, s * (Z - 0.02), L, 0.06, 0.05, green, FORMICA); B.box(mid, H - 0.05, s * (Z - 0.05), L, 0.1, 0.1, cream)
    }
    B.quad([X0, H, -Z], [X1, H, -Z], [X1, H, Z], [X0, H, Z], [0, -1, 0], cream, PAINT)
    for (const x of [-5.6, -2.7, 0.3, 3.3]) B.box(x, H - 0.09, 0, 0.22, 0.18, 2 * Z, cream, PAINT)
    B.quad([X1, 0, -Z], [X1, 0, Z], [X1, 1.9, Z], [X1, 1.9, -Z], [-1, 0, 0], hue('#f0ece0', 0.75), MOSAIC); B.quad([X1, 1.9, -Z], [X1, 1.9, Z], [X1, H, Z], [X1, H, -Z], [-1, 0, 0], cream, PAINT)
    for (const x of TUBES) for (const s of [-1, 1]) { B.box(x, H - 0.1, s * 0.55, 0.16, 0.05, 1.0, hue('#e8e6dc', 0.8)); B.rod([x, H - 0.145, s * 0.08], [x, H - 0.145, s * 1.02], 0.018, hue('#fff2d8', 3.4), 8, LAMP) }
    // the street end: a green steel frame, small panes, a door in the middle
    B.quad([X0, 0, -Z], [X0, 0, Z], [X0, 0.5, Z], [X0, 0.5, -Z], [1, 0, 0], tile, MOSAIC, 1); B.box(X0 + 0.03, 2.9, 0, 0.1, 0.42, 2 * Z, green, FORMICA)
    for (let i = 0; i <= 8; i++) { const z = -Z + (i / 8) * 2 * Z; B.box(X0 + 0.04, 1.6, z, 0.07, 2.25, i === 3 || i === 5 ? 0.09 : 0.045, green, METAL) }
    for (const y of [0.52, 1.2, 1.95, 2.68]) B.box(X0 + 0.04, y, 0, 0.07, 0.05, 2 * Z, green, METAL)
    B.box(X0 + 0.1, 1.1, 0.5, 0.05, 0.5, 0.03, hue('#d8a030', 0.9), GOLDEN); void teak
  }

  private booth(x: number, s: number, i: number) {
    const B = this.solid, teak = hue('#8c5534', 0.78), hide = hue('#9a1c1a', 0.78), top = hue('#f3ead2', 0.8), steel = hue('#b8bcc0', 0.7), z0 = 0.86, z1 = Z - 0.02, zc = s * (z0 + z1) / 2, long = z1 - z0
    for (const d of [-1, 1]) {
      const bx = x + d * 0.70
      B.box(bx, 0.21, zc, 0.42, 0.42, long, teak, WOOD); B.box(bx - d * 0.01, 0.455, zc, 0.46, 0.09, long, hide, VINYL, 4)
      B.box(bx + d * 0.225, 0.74, zc, 0.07, 0.56, long - 0.06, hide, VINYL, 4)
      if (d < 0 || i === BOOTHS.length - 1) { const px = x + d * 0.975; B.box(px, 0.66, zc, 0.05, 1.32, long, teak, WOOD, 1); B.box(px, 1.34, zc, 0.09, 0.05, long + 0.02, teak, WOOD); B.box(px, 0.67, s * z0, 0.1, 1.34, 0.07, teak, WOOD, 1) }
    }
    B.box(x, 0.745, zc + s * 0.03, 0.62, 0.03, long - 0.06, top, FORMICA); B.box(x, 0.745, zc + s * 0.03, 0.635, 0.018, long - 0.045, steel, METAL)
    B.rod([x, 0, zc + s * 0.1], [x, 0.73, zc + s * 0.1], 0.03, steel, 10, METAL); this.turn(x, 0, zc + s * 0.1, [[0.2, 0], [0.19, 0.02], [0.03, 0.06]], steel, 16, METAL)
    // the lamp over it
    { const a = x, b = s * 2.05, shade = hue('#0f6a44', 0.85); B.rod([a, H, b], [a, 1.98, b], 0.006, hue('#20201e', 0.6), 5); this.turn(a, 1.80, b, [[0.17, 0], [0.155, 0.045], [0.09, 0.12], [0.03, 0.17], [0.03, 0.2]], shade, 24, FORMICA); this.turn(a, 1.797, b, [[0.166, 0], [0.150, 0.045], [0.085, 0.115]], hue('#ffdf9c', 1.5), 24, LAMP); this.ball(a, 1.83, b, 0.04, hue('#fff0c8', 5), 10, LAMP) }
    // what is on the table
    const at = (u: number, v: number): [number, number] => [x + u, s * (z0 + v)]
    { const [a, b] = at(0.02, 1.9); this.turn(a, 0.76, b, [[0.035, 0], [0.04, 0.11]], hue('#c8241e', 0.8), 12); for (let k = 0; k < 7; k++) { const q = k * 0.9; B.rod([a + Math.cos(q) * 0.015, 0.77, b + Math.sin(q) * 0.015], [a + Math.cos(q) * 0.035, 0.98, b + Math.sin(q) * 0.035], 0.003, hue('#f0dcb0', 0.8), 4) } }
    { const [a, b] = at(0.12, 1.95); this.turn(a, 0.76, b, [[0.03, 0], [0.032, 0.09], [0.02, 0.1]], hue('#f4f0e4', 0.8), 12) }
    if (i !== MINE) if ((i + (s > 0 ? 1 : 0)) % 2) { this.tea(...at(-0.17, 0.5)); this.bun(...at(-0.15, 0.78)); this.lemon(...at(0.19, 0.42)) } else { this.lemon(...at(-0.18, 0.45)); this.toast(...at(0.14, 0.62)); this.tea(...at(0.18, 0.95)) }
    for (const d of [-1, 1]) this.seats.push({ x: x + d * 0.66, z: s * (z0 + 0.62), face: d < 0 ? Math.PI / 2 : -Math.PI / 2 })
  }
  private plate(a: number, b: number, r: number) { this.turn(a, 0.76, b, [[r * 0.6, 0], [r, 0.018], [r * 0.97, 0.02]], hue('#f4efe2', 0.85), 20); this.disc(a, 0.769, b, r * 0.9, hue('#f4efe2', 0.85), 20); this.turn(a, 0.779, b, [[r * 0.93, 0], [r * 0.99, 0.001]], hue('#1d6b3a', 0.8), 20) }
  /** Milk tea in the thick white cup with a green line round it. */
  private tea(a: number, b: number) { this.plate(a, b, 0.085); this.turn(a, 0.772, b, [[0.03, 0], [0.042, 0.03], [0.046, 0.068]], hue('#f8f4ea', 0.9), 18); this.turn(a, 0.825, b, [[0.0462, 0], [0.0465, 0.006]], hue('#b3141a', 0.8), 18); this.disc(a, 0.832, b, 0.043, hue('#b8764a', 0.7), 16, FORMICA); this.steam.push([a, 0.86, b]) }
  /** Iced lemon tea, the slices pressed against the glass. */
  private lemon(a: number, b: number) { this.turn(a, 0.76, b, [[0.03, 0], [0.038, 0.135]], hue('#a4551c', 0.75), 16, FORMICA); this.disc(a, 0.893, b, 0.036, hue('#c07a30', 0.8), 14, FORMICA); this.turn(a, 0.895, b, [[0.038, 0], [0.039, 0.02]], hue('#dfe8ea', 0.8), 16, FORMICA); for (const q of [0.3, 2.4, 4.4]) { const y = 0.80 + q * 0.014; this.solid.rod([a + Math.cos(q) * 0.030, y, b + Math.sin(q) * 0.030], [a + Math.cos(q) * 0.0385, y, b + Math.sin(q) * 0.0385], 0.024, hue('#ffe04a', 0.9), 14); } this.solid.rod([a, 0.80, b], [a + 0.03, 0.98, b + 0.02], 0.004, hue('#e8302a', 0.9), 6) }
  /** A pineapple bun: no pineapple in it, only a crust that cracks like one, and a slab of cold butter. */
  private bun(a: number, b: number, y = 0.775, plate = true, butter = true) {
    if (plate) this.plate(a, b, 0.1)
    this.turn(a, y, b, [[0.052, 0], [0.062, 0.018], [0.060, 0.026]], hue('#d8923e', 0.75), 18)
    if (butter) this.solid.box(a, y + 0.031, b, 0.105, 0.011, 0.07, hue('#ffe27a', 0.9), FORMICA)
    const o = butter ? 0.036 : 0.026; this.turn(a, y + o, b, [[0.061, 0], [0.060, 0.014], [0.046, 0.034], [0.022, 0.044], [0.001, 0.046]], hue('#eaa83c', 0.8), 18)
    for (let i = -2; i <= 2; i++) for (const w of [0, 1]) { const c = hue('#b8691c', 0.7), half = Math.sqrt(Math.max(0, 0.05 ** 2 - (i * 0.021) ** 2)), h = (k: number) => y + o + 0.0455 - Math.pow(Math.hypot(i * 0.021, k) / 0.061, 2) * 0.036; let p: Three | null = null; for (let k = -2; k <= 2; k++) { const v = (k / 2) * half, n: Three = w ? [a + v, h(v), b + i * 0.021] : [a + i * 0.021, h(v), b + v]; if (p) this.solid.rod(p, n, 0.0022, c, 4); p = n } }
  }
  /** French toast, fried, with butter and syrup. */
  private toast(a: number, b: number) { this.plate(a, b, 0.12); this.solid.box(a, 0.80, b, 0.13, 0.045, 0.13, hue('#d08a34', 0.75), STACK); this.solid.box(a, 0.8235, b, 0.12, 0.004, 0.12, hue('#b8661c', 0.75), FORMICA); this.solid.box(a + 0.01, 0.832, b - 0.01, 0.04, 0.014, 0.04, hue('#ffe67a', 0.95), FORMICA) }

  private counter() {
    const B = this.solid, steel = hue('#c4c8cc', 0.66), white = hue('#f0ece0', 0.75), green = hue('#0f5a3c', 0.8), x = 4.2
    B.quad([x, 0, -Z], [x, 0, 1.9], [x, 1.02, 1.9], [x, 1.02, -Z], [-1, 0, 0], white, MOSAIC, 1); B.quad([x, 0, 1.9], [x + 0.6, 0, 1.9], [x + 0.6, 1.02, 1.9], [x, 1.02, 1.9], [0, 0, 1], white, MOSAIC, 1)
    B.box(x + 0.3, 1.045, -0.6, 0.7, 0.05, 5.05, steel, METAL); B.box(x - 0.02, 0.06, -0.6, 0.06, 0.12, 5.0, green, FORMICA)
    // the glass case, full of buns and tarts, lit from inside
    const z0 = -2.7, z1 = -0.65, zc = (z0 + z1) / 2, L = z1 - z0
    for (const z of [z0, z1]) for (const q of [0.04, 0.54]) B.rod([x + q, 1.07, z], [x + q, 1.72, z], 0.012, steel, 6, METAL)
    B.box(x + 0.29, 1.73, zc, 0.56, 0.03, L + 0.04, steel, METAL); B.rod([x + 0.08, 1.70, z0 + 0.05], [x + 0.08, 1.70, z1 - 0.05], 0.012, hue('#ffe2a8', 4), 8, LAMP)
    for (const y of [1.08, 1.40]) { B.box(x + 0.3, y, zc, 0.48, 0.012, L - 0.04, steel, METAL); for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const a = x + 0.14 + j * 0.155, b = z0 + 0.13 + i * 0.162; if (y < 1.2) this.bun(a, b, y + 0.006, false, false); else { this.turn(a, y + 0.006, b, [[0.034, 0], [0.052, 0.03]], hue('#d09038', 0.75), 14); this.disc(a, y + 0.033, b, 0.047, hue('#ffcc3a', 1.0), 14, FORMICA) } } }
    // the till, a calculator's worth of green light, and jars
    B.box(x + 0.32, 1.17, 1.25, 0.4, 0.2, 0.42, hue('#3a3c3e', 0.6)); B.box(x + 0.24, 1.33, 1.25, 0.05, 0.13, 0.3, hue('#2a2c2e', 0.6)); B.box(x + 0.212, 1.33, 1.25, 0.004, 0.07, 0.22, hue('#3aff9a', 1.3), LAMP)
    for (let i = 0; i < 4; i++) { const b = -0.35 + i * 0.24; this.turn(x + 0.2, 1.07, b, [[0.075, 0], [0.08, 0.16], [0.06, 0.19]], hue(['#d8b070', '#a86a34', '#e8d8b0', '#c85a3a'][i], 0.75), 16, FORMICA); this.turn(x + 0.2, 1.26, b, [[0.065, 0], [0.065, 0.03], [0.01, 0.035]], hue('#c8241e', 0.8), 16) }
    // over it, the menu
    B.box(x + 0.16, 2.53, 0, 0.14, 1.12, 5.45, green, FORMICA); this.face('menu', x + 0.085, 2.46, 0, 5.2, 0.91, 'x', -1, 0, 1.0); this.face('name', x + 0.085, 3.005, 0, 0.88, 0.165, 'x', -1, 0, 1.0)
    for (const s of [-1, 1]) B.rod([x + 0.16, H, s * 2.4], [x + 0.16, 3.0, s * 2.4], 0.015, steel, 6, METAL)
  }

  /** Behind the counter: boilers, the cloth bags the tea is pulled through, and shelves. */
  private shelf() {
    const B = this.solid, steel = hue('#c4c8cc', 0.66), x = 7.2
    B.box(x, 0.45, 0, 0.7, 0.9, 2 * Z, steel, METAL); B.box(x, 0.92, 0, 0.74, 0.04, 2 * Z, steel, METAL)
    for (const z of [-1.9, -1.2, 0.9]) { this.turn(x, 0.94, z, [[0.2, 0], [0.21, 0.5], [0.17, 0.56], [0.03, 0.60]], steel, 22, METAL); B.rod([x - 0.2, 1.02, z], [x - 0.3, 1.02, z], 0.018, steel, 8, METAL); this.steam.push([x, 1.62, z], [x - 0.05, 1.7, z + 0.05]) }
    for (const z of [-0.35, 0.15]) { this.turn(x - 0.1, 0.94, z, [[0.09, 0], [0.1, 0.2]], steel, 16, METAL); this.turn(x - 0.1, 1.2, z, [[0.008, 0], [0.06, 0.1], [0.085, 0.24]], hue('#8a5a34', 0.6), 14); this.turn(x - 0.1, 1.44, z, [[0.087, 0], [0.087, 0.015]], steel, 16, METAL); B.rod([x - 0.18, 1.45, z], [x - 0.42, 1.5, z], 0.009, steel, 6, METAL) }
    for (const y of [1.72, 2.12]) { B.box(x + 0.18, y, 0, 0.34, 0.03, 5.4, hue('#8a4e28', 0.66), WOOD); for (let i = 0; i < 26; i++) { const z = -2.6 + i * 0.208, k = Math.floor(i / 4) % 3; if (k === 0) this.turn(x + 0.15, y + 0.015, z, [[0.075, 0], [0.075, 0.2]], hue(['#c8241e', '#1d6b3a'][(i >> 3) % 2], 0.75), 14, FORMICA); else if (k === 1) for (let q = 0; q < 4; q++) this.turn(x + 0.12, y + 0.015 + q * 0.05, z, [[0.04, 0], [0.06, 0.055]], hue('#f4efe2', 0.85), 14); else this.turn(x + 0.15, y + 0.015, z, [[0.05, 0], [0.05, 0.17], [0.02, 0.23], [0.02, 0.28]], hue(['#a4551c', '#d8b070'][i % 2], 0.7), 12, FORMICA) } }
  }

  private papers() {
    // strips of paper with the dishes on, along both walls
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const x = -4.9 + i * 0.68; this.face(`dish${(i * 3 + (s > 0 ? 5 : 0)) % DISHES.length}`, x, 2.13, s * (Z - 0.012), 0.27, 1.08, 'z', -s, 1, 1.25) }
    this.face('notice', X1 - 0.02, 2.65, -1.9, 0.66, 0.44, 'x', -1, 1, 1.3); this.face('clock', 3.62, 2.35, -Z + 0.03, 0.42, 0.42, 'z', 1, 1, 1.3)
    this.solid.box(3.62, 2.35, -Z + 0.012, 0.48, 0.48, 0.03, hue('#8a4e28', 0.66), WOOD)
  }

  /** The gold cat by the till, one paw beckoning customers in. */
  private cat() {
    const x = 4.44, z = 0.76, y = 1.07, g = hue('#f0b832', 0.95), B = this.solid
    this.ball(x, y + 0.075, z, 0.075, g, 18, GOLDEN, 1.1); this.ball(x, y + 0.19, z, 0.062, g, 18, GOLDEN, 0.92)
    for (const s of [-1, 1]) { this.turn(x, y + 0.225, z + s * 0.036, [[0.024, 0], [0.001, 0.045]], g, 8, GOLDEN); this.ball(x - 0.054, y + 0.2, z + s * 0.022, 0.008, hue('#120c08', 0.5), 8); this.ball(x - 0.05, y + 0.02, z + s * 0.038, 0.026, g, 10, GOLDEN, 0.8) }
    this.turn(x, y + 0.135, z, [[0.052, 0], [0.056, 0.012]], hue('#c8181c', 0.9), 16); this.ball(x - 0.06, y + 0.128, z, 0.014, hue('#ffe07a', 1), 8, GOLDEN); this.ball(x - 0.062, y + 0.182, z, 0.006, hue('#d84a4a', 0.8), 6); void B
  }

  private switchPlate() {
    const { x, y, z } = this.fanAt, B = this.solid
    B.box(x, y, z - 0.02, 0.16, 0.2, 0.03, hue('#f0ece0', 0.8), FORMICA); B.box(x, y, z + 0.002, 0.05, 0.09, 0.02, hue('#c8241e', 0.8), FORMICA)
  }

  /** What he has ordered, made now and kept out of sight until it is brought. */
  private served(m: THREE.Material) {
    const room = this.solid, make = (draw: () => void) => {
      this.solid = new Bag(); draw()
      const o = this.solid.mesh(m); o.visible = false; this.root.add(o); return o
    }
    this.dishes = { tea: make(() => this.tea(0, 0)), lemon: make(() => this.lemon(0, 0)), toast: make(() => this.toast(0, 0)), bun: make(() => this.bun(0, 0)) }
    this.solid = room
  }
  /** Bring it to where he sits in the booth, or set it on the counter. */
  serve(what: Dish, at?: Seat) {
    const o = this.dishes[what], by = { tea: 0, lemon: -0.2, toast: 0.25, bun: -0.42 }[what]
    if (at) o.position.set(at.x + (at.x < BOOTHS[MINE] ? 0.45 : -0.45), 0, at.z + by * Math.sign(at.z))
    else o.position.set(4.3, 1.075 - 0.76, 0.5 + by * 0.6)
    o.visible = true
    sound.plate()
  }
  /** The gold cat, pressed: it beckons faster every time, and the fifth time the lamps blink. */
  pat() {
    this.eager = this.waved ? this.eager + 1 : 1; this.waved = 2.4; sound.coins()
    if (this.eager === 5) { this.eager = 0; this.blink = 1.2 }
  }
  /** The switch by the door: the fans go faster, stop, and start again. */
  fan() { this.set = (this.set + 1) % FAN.length; sound.switchClick() }
  /** Everything as he found it. */
  reset() {
    this.waved = this.set = this.told = this.eager = this.blink = 0
    this.box.lamps.value = 1
    for (const l of this.glows) l.intensity = 7
    this.spin = 1
    for (const o of Object.values(this.dishes)) o.visible = false
  }
  /** The wall clock's two hands, which tell the time in Hong Kong. */
  private hands() {
    const g = new THREE.BoxGeometry(1, 1, 0.003).translate(0, 0.4, 0)
    this.clock = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#17140f' }), 2)
    this.clock.frustumCulled = false
    this.root.add(this.clock)
    this.tell()
  }
  private tell() {
    const at = hands(new Date())
    for (const [i, a, w, l] of [[0, at.hour, 0.018, 0.11], [1, at.minute, 0.011, 0.18]]) this.clock.setMatrixAt(i, this.m.makeRotationZ(-a).scale({ x: w, y: l, z: 1 } as THREE.Vector3).setPosition(3.62, 2.35, -Z + 0.036 + i * 0.003))
    this.clock.instanceMatrix.needsUpdate = true
  }

  // -------------------------------------------------------------- what moves
  private turning(m: THREE.Material) {
    for (const x of [-3.6, -0.7, 5.9]) {
      const b = new Bag(), iron = hue('#f0e8d0', 0.6)
      b.rod([0, 0.52, 0], [0, 0.1, 0], 0.014, iron, 8, METAL); this.turn(0, 0, 0, [[0.03, -0.02], [0.1, 0.02], [0.1, 0.09], [0.03, 0.12]], iron, 16, METAL, b)
      const g = new THREE.Group(), stem = b.mesh(m), v = new Bag()
      for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.2832, p = (r: number, s: number, y: number): Three => [Math.cos(a) * r - Math.sin(a) * s, y, Math.sin(a) * r + Math.cos(a) * s]; v.quad(p(0.12, -0.05, 0.05), p(0.62, -0.075, 0.055), p(0.62, 0.075, 0.03), p(0.12, 0.05, 0.035), [0, 1, 0], hue('#8a4e28', 0.66)) }
      const vanes = v.mesh(m)
      vanes.frustumCulled = false
      g.position.set(x, H - 0.62, 0); g.add(stem, vanes); this.root.add(g); this.fans.push(vanes)
    }
    const b = new Bag(), gold = hue('#f0b832', 0.95); b.rod([0, 0, 0], [0, 0.085, 0], 0.018, gold, 10, GOLDEN); b.rod([0, 0.075, 0], [0, 0.115, 0], 0.023, gold, 10, GOLDEN, 0, 0.012)
    this.paw = b.mesh(m); this.paw.position.set(4.43, 1.18, 0.76 - 0.075); this.root.add(this.paw)
  }
  private vapour() {
    const S = this.steam, n = 6, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), at = new Float32Array(S.length * n * 3), m = new Float32Array(S.length * n * 2)
    S.forEach((p, i) => { for (let j = 0; j < n; j++) { at.set(p, (i * n + j) * 3); m.set([j / n, p[1] > 1.2 ? 1 : 0.34], (i * n + j) * 2) } })
    g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 3)); g.setAttribute('more', new THREE.InstancedBufferAttribute(m, 2)); g.instanceCount = S.length * n
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.box, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 at; attribute vec2 more; uniform float t; varying vec2 u; varying float l; varying float s; void main() { u = position.xy * 2.0; s = at.x * 3.1 + more.x * 9.0; l = fract( t * 0.22 + more.x + at.z ); vec3 q = at + vec3( sin( l * 5.0 + s ) * 0.10 * l, l * 0.75, cos( l * 4.0 + s ) * 0.08 * l ) * more.y; vec4 v = viewMatrix * vec4( q, 1.0 ); v.xy += position.xy * ( 0.10 + l * 0.5 ) * more.y; gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec2 u; varying float l; varying float s; uniform float t; ${NOISE} void main() { float a = smoothstep( 1.0, 0.1, length( u ) ) * ( ns( u * 1.7 + vec2( s, s * 0.3 - t * 0.4 ) ) * 0.8 + 0.2 ) * smoothstep( 0.0, 0.12, l ) * pow( 1.0 - l, 1.4 ) * 0.26; gl_FragColor = vec4( vec3( 0.75, 0.68, 0.56 ), a ); }` }))
    mesh.frustumCulled = false; mesh.renderOrder = 6
    this.root.add(mesh)
  }
  step(dt: number, calm = false) {
    // not stepped for a while: he was somewhere else, and finds it as it was
    const now = performance.now()
    if (beenAway(this.seen, now)) this.reset()
    this.seen = now
    this.box.t.value += dt
    this.spin += (FAN[this.set] - this.spin) * Math.min(1, dt * 1.4)
    if (!calm) for (let i = 0; i < this.fans.length; i++) this.fans[i].rotation.y += dt * (4.6 + i * 0.5) * this.spin
    this.waved = Math.max(0, this.waved - dt)
    this.swung += dt * (this.waved ? 9 + 4 * (this.eager || 5) : 3.4)
    this.paw.rotation.z = 0.25 + (calm ? (this.waved ? 0.5 : 0) : 0.42 * Math.sin(this.swung))
    if (this.blink > 0) { this.blink = Math.max(0, this.blink - dt); const on = !calm && this.blink > 0 && Math.sin(this.blink * 26) > 0.3 ? 0.35 : 1; this.box.lamps.value = on; for (const l of this.glows) l.intensity = 7 * on }
    if ((this.told += dt) > 5) { this.told = 0; this.tell() }
  }
}
