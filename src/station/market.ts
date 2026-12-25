import * as THREE from 'three'
import { poster } from './poster'
import type { Engine } from './engine'
import type { Ground } from './people'
import { sign } from './signs'
import { STOPS, SEATS, beenAway, still } from './stands'
import * as sound from './sound'
import { model } from './model'
import { Lion } from './lion'
import { Hung, pick } from './loose'
import { AWNING, BAMBOO, Bag, CARTON, CLOTH, COOLER, FLAT_V, GOLDEN, GOODS, Glow, LAMP, LIGHT, METAL, NOISE, PLASTER, SANS, SEEN, SHUTTER, SIGN_V, SOLID_F, SOLID_V, TILES, WET, WHITE_TILE, breath, dice, frame, hue, put, ring, tube, words, type C, type Cell, type Three } from './night'

/** A market lane at night, off the neon street: things to eat, a wall of goldfish, a game going on, and a
 * temple at the far end. The lane runs along x; the temple stands across it at x = 17. */

const WALL = 5.6, DEEP = 9.4, TEMPLE = 17
const ART = { w: 2048, h: 2048 }
type Draw = (c: C, w: number, h: number) => void
const paper = (back: string, draw: Draw, rim = ''): Draw => (c, w, h) => { c.fillStyle = back; c.fillRect(0, 0, w, h); if (rim) { c.strokeStyle = rim; c.lineWidth = 12; c.strokeRect(13, 13, w - 26, h - 26) } draw(c, w, h) }
const strip = (s: string): Draw => paper('#b3141a', (c, w, h) => [...s].forEach((ch, i) => put(c, ch, w / 2, (h / s.length) * (i + 0.53), Math.min(w * 0.72, (h / s.length) * 0.86), '#f3cf62')))
const TILES_ = ['一萬', '九萬', '中', '發', '白', 'o3', 'o8', '/5']
const TILE_NAMES = ['one of characters', 'nine of characters', 'red dragon', 'green dragon', 'white dragon', 'three of dots', 'eight of dots', 'five of bamboo']
/** where the four players keep their tiles, round the mahjong table */
const HANDS: [number, number][] = [[7.6, 3.62], [7.6, 4.28], [7.27, 3.95], [7.93, 3.95]]
const CELLS: Record<string, { at: Cell; draw: Draw }> = {
  gate: { at: [0, 0, 1536, 320], draw: (c, w, h) => { tube(c, '#ff4fa3', frame(16, 16, w - 32, h - 32, 40), 8); tube(c, '#ffb52e', frame(40, 40, w - 80, h - 80, 26), 4); words(c, '夜市', 330, h / 2 + 6, 190, '#ffd05a'); words(c, 'NIGHT MARKET', 985, h / 2 + 4, 112, '#4fe9ff', false, SANS) } },
  waffle: { at: [0, 320, 768, 256], draw: paper('#ffd23c', (c, w, h) => { put(c, '雞蛋仔', w * 0.36, h * 0.40, 142, '#c81e1e'); put(c, 'EGG WAFFLES', w * 0.36, h * 0.83, 46, '#5a2408', SANS); for (let j = 0; j < 5; j++) for (let i = 0; i < 4 - (j % 2 ? 1 : 0); i++) { const x = w * 0.78 + i * 42 + (j % 2 ? 21 : 0), y = 46 + j * 40, g = c.createRadialGradient(x - 6, y - 7, 2, x, y, 21); g.addColorStop(0, '#fff0b8'); g.addColorStop(0.5, '#eda63a'); g.addColorStop(1, '#a75a12'); c.fillStyle = g; ring(x, y, 20)(c); c.fill() } }, '#c81e1e') },
  tea: { at: [768, 320, 768, 256], draw: (c, w, h) => { tube(c, '#2dff9a', frame(14, 14, w - 28, h - 28, 30), 7); words(c, '絲襪奶茶', w * 0.44, h * 0.42, 128, '#ffcf8a'); words(c, 'MILK TEA', w * 0.44, h * 0.82, 50, '#2dff9a', false, SANS); tube(c, '#ffe9cf', (k) => { k.beginPath(); k.moveTo(w - 142, 92); k.lineTo(w - 128, 196); k.lineTo(w - 72, 196); k.lineTo(w - 58, 92); k.closePath() }, 6) } },
  fish: { at: [0, 576, 768, 256], draw: paper('#f4f1e6', (c, w, h) => { put(c, '金魚', w * 0.34, h * 0.42, 168, '#d32416'); put(c, 'GOLDFISH', w * 0.34, h * 0.86, 44, '#173a5e', SANS); c.fillStyle = '#f0641e'; c.beginPath(); c.ellipse(w * 0.76, h * 0.45, 64, 40, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(w * 0.83, h * 0.45); c.quadraticCurveTo(w * 0.93, h * 0.12, w * 0.95, h * 0.4); c.quadraticCurveTo(w * 0.93, h * 0.52, w * 0.96, h * 0.82); c.quadraticCurveTo(w * 0.88, h * 0.72, w * 0.83, h * 0.45); c.fill(); c.fillStyle = '#111'; ring(w * 0.71, h * 0.4, 8)(c); c.fill() }, '#173a5e') },
  wok: { at: [768, 576, 768, 256], draw: paper('#0f5a3c', (c, w, h) => { put(c, '大牌檔', w / 2, h * 0.42, 158, '#fdf6dc'); put(c, 'OPEN TILL LATE', w / 2, h * 0.86, 40, '#f3cf62', SANS) }, '#f3cf62') },
  mahjong: { at: [0, 832, 512, 256], draw: (c, w, h) => { tube(c, '#3aa0ff', frame(14, 14, w - 28, h - 28, 30), 7); words(c, '麻雀', w / 2, h / 2 + 6, 160, '#ff5a4a') } },
  temple: { at: [1536, 640, 256, 704], draw: paper('#5a0d10', (c, w, h) => { [...'天后廟'].forEach((ch, i) => put(c, ch, w / 2, 134 + i * 218, 178, '#ffd76a')); void h }, '#d9a441') },
  menu: { at: [1536, 0, 512, 640], draw: paper('#f6efd8', (c, w) => { put(c, '餐牌', w / 2, 66, 78, '#b3141a'); for (const [i, [a, b, en]] of [['熱奶茶', '$20', 'HOT MILK TEA'], ['凍奶茶', '$22', 'ICED MILK TEA']].entries()) { put(c, a, w * 0.36, 228 + i * 220, 90, '#26201a'); put(c, b, w * 0.82, 228 + i * 220, 72, '#b3141a', SANS); put(c, en, w / 2, 318 + i * 220, 38, '#26201a', SANS) } }, '#b3141a') },
  dimsum: { at: [0, 1520, 768, 256], draw: paper('#b3141a', (c, w, h) => { put(c, '點心', w * 0.32, h * 0.42, 164, '#ffe08a'); put(c, 'DIM SUM', w * 0.32, h * 0.85, 48, '#fdf6dc', SANS); for (let i = 0; i < 3; i++) { const x = w * 0.77 + (i - 1) * 62, y = h * 0.45 + (i === 1 ? -34 : 22); c.fillStyle = '#c89a52'; c.beginPath(); c.arc(x, y, 50, 0, 7); c.fill(); c.fillStyle = '#f7ecd0'; c.beginPath(); c.arc(x, y, 41, 0, 7); c.fill(); for (let k = 0; k < 3; k++) { const a = k * 2.09 + i; c.fillStyle = i === 1 ? '#f3c02c' : '#ffd9cf'; c.beginPath(); c.arc(x + Math.cos(a) * 18, y + Math.sin(a) * 18, 14, 0, 7); c.fill() } } }, '#ffd23c') },
  fruit: { at: [768, 1520, 768, 256], draw: paper('#f4f1e6', (c, w, h) => { put(c, '生果', w * 0.33, h * 0.42, 164, '#1d7a3a'); put(c, 'FRUIT', w * 0.33, h * 0.86, 46, '#c81e1e', SANS); for (const [x, y, r, k] of [[0.70, 0.60, 48, '#f08a1a'], [0.86, 0.60, 48, '#f0b020'], [0.78, 0.33, 48, '#d8202a']] as const) { c.fillStyle = k; c.beginPath(); c.arc(w * x, h * y, r, 0, 7); c.fill(); c.fillStyle = '#2a7a3a'; c.beginPath(); c.ellipse(w * x + 12, h * y - r, 20, 8, -0.5, 0, 7); c.fill() } }, '#1d7a3a') },
  ...Object.fromEntries(['十蚊三個', '包甜', '靚', '廿蚊一斤'].map((s, i) => [`tag${i}`, { at: [1552 + (i % 2) * 240, 1360 + (i >> 1) * 150, 224, 134] as Cell, draw: paper(i % 2 ? '#ffe14a' : '#fdfaf0', (c: C, w: number, h: number) => put(c, s, w / 2, h / 2 + 4, Math.min(100, (w * 0.86) / s.length), '#c81e1e'), '#c81e1e') }])),
  left: { at: [1792, 640, 128, 704], draw: strip('國泰民安') },
  right: { at: [1920, 640, 128, 704], draw: strip('風調雨順') },
  ...Object.fromEntries(['炒蜆', '煲仔飯', '乾炒牛河', '椒鹽魷魚', '避風塘炒蟹'].map((s, i) => [`dish${i}`, { at: [512 + i * 128, 832, 128, 512] as Cell, draw: paper(i % 2 ? '#f7d23a' : '#f4f1e6', (c: C, w: number, h: number) => [...s].forEach((ch, j) => put(c, ch, w / 2, 24 + ((h - 48) / 5) * (j + 0.5) + ((5 - s.length) * (h - 48)) / 10, 82, '#b3141a'))) }])),
  ...Object.fromEntries(TILES_.map((s, i) => [`tile${i}`, { at: [i * 128, 1344, 128, 176] as Cell, draw: paper('#f3efe2', (c: C, w: number, h: number) => {
    if (s[0] === 'o') { const n = Number(s[1]); for (let k = 0; k < n; k++) { const col = n === 3 ? 0.25 + k * 0.25 : k % 2 ? 0.7 : 0.3, row = n === 3 ? 0.22 + k * 0.28 : 0.16 + Math.floor(k / 2) * 0.225; c.strokeStyle = ['#1d6b3a', '#b3141a', '#1d3f78'][k % 3]; c.lineWidth = 9; ring(w * col, h * row, 15)(c); c.stroke() } } else if (s[0] === '/') for (let k = 0; k < 5; k++) { c.fillStyle = k === 2 ? '#b3141a' : '#1d6b3a'; c.fillRect(w * [0.22, 0.7, 0.46, 0.22, 0.7][k] , h * [0.12, 0.12, 0.36, 0.6, 0.6][k], 11, h * 0.27) } else if (s === '白') { c.strokeStyle = '#1d3f78'; c.lineWidth = 9; c.strokeRect(24, 24, w - 48, h - 48) } else if (s.length === 1) put(c, s, w / 2, h * 0.53, 112, s === '中' ? '#b3141a' : '#1d6b3a')
    else { put(c, s[0], w / 2, h * 0.28, 74, '#1d3f78'); put(c, s[1], w / 2, h * 0.72, 80, '#b3141a') }
  }) }])),
}

const LANE_F = `varying vec3 w; ${LIGHT} ${NOISE} ${WET}
  void main() {
    vec3 V = normalize( cameraPosition - w ); vec2 p = w.xz; float d = distance( w, cameraPosition ), near = 1.0 - smoothstep( 6.0, 22.0, d );
    // worn granite slabs, a gutter down either side
    vec2 q = p / vec2( 0.92, 0.46 ); q.x += 0.5 * step( 0.5, fract( q.y * 0.5 ) ); vec2 id = floor( q ), f = fract( q ), px = fwidth( q );
    float joint = max( 1.0 - smoothstep( 0.006, 0.014 + px.x, min( f.x, 1.0 - f.x ) ), 1.0 - smoothstep( 0.012, 0.028 + px.y, min( f.y, 1.0 - f.y ) ) ) * ( 1.0 - smoothstep( 0.2, 0.6, px.y ) );
    float grain = mix( 0.5, ns( p * 90.0 ) * 0.5 + ns( p * 37.0 ) * 0.5, near );
    vec3 a = vec3( 0.105, 0.102, 0.098 ) * ( 0.66 + 0.5 * h1( id ) ) * ( 0.62 + 0.76 * grain ) * mix( 1.0, 0.5, smoothstep( 0.5, 0.85, ns( p * 0.9 + 20.0 ) ) );
    float gutter = smoothstep( 0.13, 0.08, abs( abs( p.y ) - 2.75 ) ) * step( p.x, 13.4 ); a *= 1.0 - 0.65 * gutter * step( 0.4, fract( p.x * 14.0 ) );
    float pool = max( smoothstep( 0.47, 0.63, ns( p * vec2( 0.45, 0.8 ) + 31.0 ) * 0.6 + ns( p * 2.1 + 5.0 ) * 0.4 ), gutter * 0.6 );
    vec2 e = vec2( 0.02, 0.0 ); float b0 = ns( p * 27.0 ), tilt = ( h1( id + 7.0 ) - 0.5 ) * 0.014 * near;
    vec2 rough = vec2( ns( ( p + e.xy ) * 27.0 ) - b0, ns( ( p + e.yx ) * 27.0 ) - b0 ) * near * 0.07 * ( 1.0 - pool ); vec2 dr = drops( p + 3.0, d ) * pool * 0.05;
    vec3 N = normalize( vec3( rough.x + tilt * ( 1.0 - pool ) + dr.x, 1.0, rough.y + tilt * ( 1.0 - pool ) + dr.y ) );
    float up = clamp( dot( N, V ), 0.0, 1.0 ), fr = 0.035 + 0.965 * pow( 1.0 - up, 4.4 );
    vec3 g = lit( w + vec3( 0.0, 0.6, 0.0 ) ), c = a * ( g + NIGHT ) * mix( 1.0, 0.5, pool ) * ( 1.0 - joint * 0.6 );
    c += seen( w, N, V, mix( 2.4, 0.8, pool ), mix( 0.034, 0.004, pool ) ) * mix( fr * 1.1 + 0.018, fr * 1.15 + 0.045, pool ) * ( 1.0 - joint * 0.5 );
    gl_FragColor = vec4( air( c, w ), 1.0 );
  }`

export class Market {
  root = new THREE.Group()
  ground: Ground = {
    edges: [-20, 13.0, -2.35, 2.35], camera: [-22.4, 13.4, -2.55, 2.55], back: 2.8, roof: 2.75, side: -0.4,
    blocks: [[11.2, 12.2, -0.55, 0.55], [8.5, 10.6, -0.5, 0.75]],
    lens: (cx, cz) => [cx, cz, 2.6],
    height: () => 0,
  }
  start = { x: -18.6, z: 0.3, heading: Math.PI / 2 }
  exit = { x: -19.8, z: 0 }
  /** stools and chairs, for whoever is sitting there: place, and which way they face */
  seats: { x: number; z: number; face: number }[] = []
  private t = { value: 0 }
  box: { uGlow: { value: THREE.Data3DTexture | null }; uWay: { value: THREE.Data3DTexture | null }; t: { value: number } } = { uGlow: { value: null }, uWay: { value: null }, t: this.t }
  lion!: Lion
  private e: Engine
  private glow = new Glow()
  private solid = new Bag()
  private faces = new Bag()
  private bulbs: { at: Three; r: number; c: Three }[] = []
  private steam: [number, number, number, number][] = []
  private fire = { value: 0.4 }
  private lamp = new THREE.PointLight('#ffd9a0', 9, 9, 1.5)
  private flare = new THREE.PointLight('#ff8a30', 0, 9, 1.6)
  private paint!: THREE.ShaderMaterial
  private r = dice(21)
  /** the stools that are left for him */
  mine = SEATS.market
  /** what can be pressed */
  drumAt = { x: 10.5, y: 0.95, z: -2.75 }
  private rail = new Bag()
  private shirts: { from: number; to: number; x: number; amp: number; late: number }[] = []
  /** the red lanterns, which swing when pressed, and so do the bags of goldfish */
  private red = new Bag()
  private lamps: Hung[] = []
  private lanterns!: THREE.Mesh
  private still0!: Float32Array
  private bagged: Hung[] = []
  private sway!: THREE.InstancedBufferAttribute
  /** where the finger is over the tanks, how much the fish have come to it, and how much it frightened them */
  private school = new THREE.Vector4()
  private down = new THREE.Vector2()
  private tap = { x: 0, y: 0, at: -1e9 }
  private quick = new THREE.Vector2()
  private hanging!: THREE.Mesh
  private rest!: Float32Array
  private tile = new THREE.Group()
  private print!: THREE.BufferAttribute
  private turned = 0
  private drawn = 9
  private slide = 9
  private from: [number, number] = [7.6, 3.62]
  private to: [number, number] = [7.6, 3.95]
  private cup!: THREE.Mesh
  private lot!: THREE.Mesh
  private shaken = -1
  private incense!: THREE.Mesh
  private smoke!: THREE.InstancedBufferGeometry
  private drumBody!: THREE.Mesh
  private strokes = -1
  private struck = 9
  private bowl!: THREE.Group
  private heap!: THREE.Mesh
  private serving = -1
  private tossed = 9
  private flame = 0
  private who = new THREE.Vector4()
  private mouse = new THREE.Vector2(9, 9)
  private moved = 0
  private eye = new THREE.Vector3()
  private was = new THREE.Vector2()
  private seen = 0
  private clock = 0
  private quiet = still()

  constructor(e: Engine) {
    this.e = e
    this.root.add(new THREE.HemisphereLight('#6a5048', '#4a3020', 1.3), this.lamp, this.flare, poster('market'))
    this.flare.position.set(4.6, 1.6, -4.4)
    // the goldfish turn to whatever points at them
    const point = (q: PointerEvent) => { this.mouse.set((q.clientX / innerWidth) * 2 - 1, 1 - (q.clientY / innerHeight) * 2); this.moved = performance.now() }
    addEventListener('pointermove', point, { passive: true }); addEventListener('pointerdown', point, { passive: true })
    // a press that did not turn into a drag, for whatever hangs there
    addEventListener('pointerdown', (q: PointerEvent) => this.down.set(q.clientX, q.clientY), { passive: true })
    addEventListener('pointerup', (q: PointerEvent) => { if (Math.hypot(q.clientX - this.down.x, q.clientY - this.down.y) < 9 && !(q.target as Element).closest?.('button, a')) this.tap = { x: (q.clientX / innerWidth) * 2 - 1, y: 1 - (q.clientY / innerHeight) * 2, at: performance.now() } }, { passive: true })
  }

  async build() {
    const her = model('goddess')
    let since = performance.now()
    const run = async (all: (() => void)[]) => { for (const j of all) { j(); if (performance.now() - since > 12) { await breath(); since = performance.now() } } }
    await run([() => this.houses(1), () => this.houses(-1), () => this.overhead(), () => this.waffles(), () => this.steamers(), () => this.tea(), () => this.fish(), () => this.wok(), () => this.mahjong(), () => this.fruit(), () => this.temple(), () => this.coils(), () => this.odds(), () => this.farEnd()])
    const g0 = (await her).rotateY(-Math.PI / 2).scale(1.12, 1.12, 1.12).translate(18.93, 0.46 + 1.0, 0), part = g0.getAttribute('part'), paint = ['#b5181c', '#c42420', '#e8b04a', '#e9bd98', '#14100e', '#f0bc4c', '#f3e6c4', '#7a1a12'].map((x, i) => hue(x, i === 4 ? 0.5 : 0.85))
    this.solid.shape(g0, (i) => { const k = part.getX(i); return [paint[k], k === 2 || k === 5 ? GOLDEN : 0] })
    let c!: C
    const art = sign(ART.w, ART.h, (q) => { c = q; q.fillStyle = '#000'; q.fillRect(0, 0, ART.w, ART.h) })
    await run(Object.values(CELLS).map(({ at, draw }) => () => { c.save(); c.beginPath(); c.rect(...at); c.clip(); c.translate(at[0], at[1]); draw(c, at[2], at[3]); c.restore() }))
    art.needsUpdate = true
    const [g, w] = this.glow.textures()
    this.box.uGlow.value = g; this.box.uWay.value = w
    await breath()
    await run([
      () => this.add(this.solid, SOLID_V, SOLID_F),
      () => this.paint = this.add(this.faces, SIGN_V, `${SEEN} ${LIGHT} uniform sampler2D uArt;
        void main() { vec3 a = texture2D( uArt, u, -0.4 ).rgb;
          if ( k.x < 0.5 ) a *= k.y * ( 0.86 + 0.14 * sin( w.x * 7.0 + w.y * 5.0 ) );
          else if ( k.x < 1.5 ) a *= lit( w + n * 0.35 ) * k.y + NIGHT;
          else { float m = max( a.r, max( a.g, a.b ) ), on = 0.96 + 0.04 * sin( t * 11.0 + k.z ); a = ( a * ( 0.5 + 2.6 * m * m ) + textureLod( uArt, u, 4.0 ).rgb * 0.16 ) * on * k.y + vec3( 0.004 ); }
          gl_FragColor = vec4( air( a, w ), 1.0 ); }`, { side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, { uArt: { value: art } }).material as THREE.ShaderMaterial,
      () => { this.hanging = this.add(this.rail, SOLID_V, SOLID_F); this.rest = (this.hanging.geometry.getAttribute('position').array as Float32Array).slice() },
      () => { this.lanterns = this.add(this.red, SOLID_V, SOLID_F); this.still0 = (this.lanterns.geometry.getAttribute('position').array as Float32Array).slice() },
      () => this.floor(), () => this.sky(), () => this.cards(), () => this.bags(), () => this.dance(), () => this.loose(),
    ])
  }

  private add(b: Bag, v: string, f: string, o: THREE.ShaderMaterialParameters = {}, more: Record<string, THREE.IUniform> = {}) {
    const m = b.mesh(new THREE.ShaderMaterial({ uniforms: { ...this.box, ...more }, vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, ...o }))
    m.matrixAutoUpdate = false
    this.root.add(m)
    return m
  }

  // -------------------------------------------------------------- shapes
  /** Something turned on a wheel: radius and height, from the bottom up. */
  private turn(x: number, y: number, z: number, line: [number, number][], c: Three, sides = 14, kind = 0, k1 = 0) {
    for (let i = 0; i < line.length - 1; i++) this.solid.rod([x, y + line[i][1], z], [x, y + line[i + 1][1], z], line[i][0], c, sides, kind, k1, line[i + 1][0])
  }
  private disc(x: number, y: number, z: number, r: number, c: Three, sides = 14, kind = 0) {
    for (let i = 0; i < sides; i += 2) { const p = (k: number): Three => [x + Math.cos((k / sides) * 6.2832) * r, y, z + Math.sin((k / sides) * 6.2832) * r]; this.solid.quad([x, y, z], p(i + 2), p(i + 1), p(i), [0, 1, 0], c, kind) }
  }
  private ball(x: number, y: number, z: number, r: number, c: Three, sides = 8, kind = 0, squash = 1) { this.turn(x, y, z, [[0.02 * r, -r * squash], [r * 0.7, -r * 0.7 * squash], [r, 0], [r * 0.7, r * 0.7 * squash], [0.02 * r, r * squash]], c, sides, kind) }
  /** A picture from the sheet. dir: which way it faces along its axis. how: 0 lit from within, 1 printed, 2 neon. */
  private face(id: string, x: number, y: number, z: number, w: number, h: number, axis: 'x' | 'z', dir: number, how: number, k = 1) {
    const [cx, cy, cw, ch] = CELLS[id].at, e = 0.0008, u: Cell = [cx / ART.w + e, 1 - (cy + ch) / ART.h + e, (cx + cw) / ART.w - e, 1 - cy / ART.h - e]
    const rx = axis === 'z' ? (dir * w) / 2 : 0, rz = axis === 'x' ? (-dir * w) / 2 : 0
    this.faces.quad([x - rx, y - h / 2, z - rz], [x + rx, y - h / 2, z + rz], [x + rx, y + h / 2, z + rz], [x - rx, y + h / 2, z - rz], axis === 'z' ? [0, 0, dir] : [dir, 0, 0], [1, 1, 1], how, k, this.r() * 9, 0, u)
  }
  private shine(x: number, y: number, z: number, c: string, k: number, reach = 7) { this.glow.add(x, y, z, hue(c), k, reach) }
  private bulb(x: number, y: number, z: number, k = 1, c = '#ffcf8a') { this.ball(x, y, z, 0.055, hue(c, 6 * k), 6, LAMP, 1.25); this.bulbs.push({ at: [x, y, z], r: 0.55 * k, c: hue(c) }) }
  private tubeLamp(x: number, y: number, z: number, w: number, c = '#f2f6ff') { this.solid.box(x, y + 0.04, z, w + 0.1, 0.05, 0.1, hue('#9a9a96', 0.4)); this.solid.box(x, y, z, w, 0.035, 0.035, hue(c, 7), LAMP); this.bulbs.push({ at: [x, y, z], r: 0.8, c: hue(c, 0.6) }) }
  /** A canopy of striped canvas on poles, sloping to the lane. */
  private canopy(x0: number, x1: number, s: number, back: number, lip: number, y: number, c: string) {
    const B = this.solid, n = Math.round((x1 - x0) / 0.3), w = (x1 - x0) / n, z0 = s * back, z1 = s * lip
    for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w, col = i % 2 ? hue('#d8d2c2', 0.7) : hue(c, 0.8), sag = 0.05; B.quad([a, y - 0.42, z1], [b, y - 0.42, z1], [b, y, z0], [a, y, z0], [0, 0.95, -s * 0.3], col, 0); B.quad([a, y - 0.42 - 0.2 - sag * (i % 2), z1], [b, y - 0.42 - 0.2 - sag * (i % 2), z1], [b, y - 0.42, z1], [a, y - 0.42, z1], [0, 0, -s], col, 0) }
    for (const x of [x0 + 0.05, x1 - 0.05]) { B.rod([x, 0, z1 + s * 0.06], [x, y - 0.42, z1 + s * 0.06], 0.02, hue('#8a8c8e', 0.6), 6, METAL); B.rod([x, y - 0.42, z1 + s * 0.06], [x, y, z0], 0.016, hue('#8a8c8e', 0.6), 5, METAL) }
  }

  // -------------------------------------------------------------- the lane
  private houses(s: number) {
    const B = this.solid, r = this.r, paints = ['#8f8a78', '#6f8478', '#9a7a68', '#7c8894', '#a39272', '#7b6f86']
    for (let x = -45; x < 21; x += 5) {
      const w = 5, open = s < 0 && x >= 0 && x < 10, back = open ? DEEP : WALL, z = s * back, h = 11 + Math.floor(r() * 3) * 3, c = hue(paints[Math.floor(r() * 6)], 0.62), kind = r() < 0.4 ? TILES : PLASTER, seed = r() * 9
      B.quad([x, 0, z], [x + w, 0, z], [x + w, h, z], [x, h, z], [0, 0, -s], c, kind, seed)
      B.box(x, h / 2, z - s * 0.08, 0.12, h, 0.22, hue('#4c4a46', 0.5)) // the pipe where two houses meet
      for (let f = 1; f * 3 + 1.2 < h; f++) for (const q of [1.3, 3.5]) {
        const y = f * 3 + 1.15, on = r() < 0.52, warm = r() < 0.7
        B.box(x + q, y, z - s * 0.02, 1.35, 1.35, 0.1, hue('#55534e', 0.5), METAL)
        B.quad([x + q - 0.6, y - 0.6, z - s * 0.08], [x + q + 0.6, y - 0.6, z - s * 0.08], [x + q + 0.6, y + 0.6, z - s * 0.08], [x + q - 0.6, y + 0.6, z - s * 0.08], [0, 0, -s], on ? hue(warm ? '#ffbe72' : '#bcdcff', 0.34 + r() * 0.4) : hue('#141a20', 0.6), on ? LAMP : METAL, 0, 0, 0, undefined, on ? hue(warm ? '#c8742c' : '#5a86b8', 0.3) : undefined)
        B.box(x + q, y, z - s * 0.1, 0.05, 1.2, 0.05, hue('#6a6a66', 0.4)); B.box(x + q, y + 0.1, z - s * 0.1, 1.2, 0.05, 0.05, hue('#6a6a66', 0.4))
        if (on && f < 3) this.shine(x + q, y, z - s * 0.8, warm ? '#ffbe72' : '#a8ccff', 0.14, 4)
        if (r() < 0.45) B.box(x + q + 0.2, y - 0.98, z - s * 0.32, 0.8, 0.5, 0.5, hue('#b8b4a4', 0.5), COOLER, 1.6)
        if (r() < 0.36) { const out = 1.1; B.rod([x + q - 0.7, y + 0.85, z - s * out], [x + q + 0.8, y + 0.85, z - s * out], 0.016, hue('#8a6a3a'), 4, BAMBOO); for (let i = 0; i < 3; i++) { const a = x + q - 0.6 + i * 0.46, col = hue(['#c8c4ba', '#a83a3a', '#3a5a92', '#c89a3a', '#5a8a6a'][Math.floor(r() * 5)], 0.7), l = 0.5 + r() * 0.4; B.quad([a, y + 0.84 - l, z - s * out], [a + 0.38, y + 0.84 - l, z - s * out], [a + 0.38, y + 0.84, z - s * out], [a, y + 0.84, z - s * out], [0, 0, -s], col, CLOTH, r()) } }
      }
      // shut for the night, where no stall stands in front
      if (!open) { B.quad([x + 0.35, 0, z - s * 0.05], [x + w - 0.35, 0, z - s * 0.05], [x + w - 0.35, 2.7, z - s * 0.05], [x + 0.35, 2.7, z - s * 0.05], [0, 0, -s], hue(['#4a5a5e', '#5e4a42', '#3e5448'][Math.floor(r() * 3)], 0.8), SHUTTER, seed); B.box(x + w / 2, 2.85, z - s * 0.15, w - 0.4, 0.3, 0.3, hue('#3a3a3a', 0.6), METAL) }
    }
    if (s < 0) for (const x of [0, 10]) B.quad([x, 0, -WALL], [x, 0, -DEEP], [x, 12, -DEEP], [x, 12, -WALL], [x ? -1 : 1, 0, 0], hue('#7a7466', 0.6), PLASTER, 4)
  }

  private overhead() {
    const B = this.solid
    // the way in
    for (const z of [-2.75, 2.75]) { B.rod([-17.2, 0, z], [-17.2, 5.2, z], 0.1, hue('#8c1a1c', 0.7), 10, METAL); B.box(-17.2, 0.2, z, 0.4, 0.4, 0.4, hue('#5a5854', 0.6), PLASTER, 2) }
    B.box(-17.2, 4.35, 0, 0.22, 1.32, 5.5, hue('#1a1210'), METAL)
    for (const d of [-1, 1]) this.face('gate', -17.2 + d * 0.13, 4.35, 0, 5.3, 1.16, 'x', d, 2, 1.1)
    for (const z of [-1.8, 0, 1.8]) for (const d of [-0.9, 0.9]) this.shine(-17.2 + d, 4.2, z, '#ff9a90', 0.9, 7)
    this.bulbs.push({ at: [-17.2, 4.35, 0], r: 4.2, c: hue('#ff7aa0', 0.45) })
    // strings of bare bulbs from side to side, and red lanterns between them
    for (let i = 0, x = -15.6; x < 13; x += 1.9, i++) {
      const za = i % 2 ? -3.0 : 3.0, zb = -za, P = (k: number): Three => [x + k * 1.7, 3.75 - Math.sin(k * Math.PI) * 0.42 + (x > 10 ? 0.4 : 0), za + (zb - za) * k]
      for (let k = 0; k < 8; k++) { B.rod(P(k / 8), P((k + 1) / 8), 0.007, hue('#1a1a1a'), 3); if (k) { const p = P(k / 8); this.bulb(p[0], p[1] - 0.09, p[2]) } }
      this.shine(x + 0.85, 3.2, 0, '#ffca86', 0.62, 6.5)
      if (i % 2 === 0) for (const z of [-1.75, 1.75]) this.lantern(x + 1.0, 4.15, z, 0.26)
    }
  }
  private lantern(x: number, y: number, z: number, r: number) {
    const room = this.solid, from = this.red.v; this.solid = this.red
    const red = hue('#ff1c0a', 0.62), n = 6
    for (let i = 0; i < n; i++) { const a = -1.2 + (2.4 * i) / n, b = a + 2.4 / n; this.solid.rod([x, y + Math.sin(a) * r * 0.86, z], [x, y + Math.sin(b) * r * 0.86, z], Math.cos(a) * r, [red[0] * (0.65 + 0.35 * Math.cos(a)), red[1], red[2]], 14, LAMP, 0, Math.cos(b) * r) }
    for (const e of [-1, 1]) this.turn(x, y + e * r * 0.86, z, [[r * 0.4, -0.02], [r * 0.4, 0.03]], hue('#e0b040', 0.9), 10, LAMP)
    this.solid.rod([x, y - r * 0.9, z], [x, y - r * 0.9 - 0.24, z], 0.03, hue('#e8281a', 0.6), 5, LAMP, 0, 0.012)
    this.solid.rod([x, y + r * 0.9, z], [x, y + r + 0.4, z], 0.006, hue('#111'), 3)
    this.solid = room; this.lamps.push(new Hung(x, y, z, r, r + 0.4, from, this.red.v))
    this.bulbs.push({ at: [x, y, z], r: r * 3.4, c: hue('#ff2a10', 0.5) })
    this.shine(x, y - 0.4, z, '#ff4a28', 0.34, 4.5)
  }

  // -------------------------------------------------------------- egg waffles
  /** The sheet itself: rows of small round balls joined at the edges. A flat one lies on y; a rolled one stands in its bag. */
  private waffle(x: number, y: number, z: number, roll = 0, k = 1) {
    const B = this.solid, gold = [hue('#e9a03c', 0.85 * k), hue('#d98a2a', 0.8 * k), hue('#f0b050', 0.9 * k)]
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      const u = (i + (j % 2 ? 0.5 : 0)) * 0.046, v = j * 0.041
      if (Math.hypot(u, v) > 0.145) continue
      const c = gold[Math.floor(this.r() * 3)]
      if (!roll) { this.ball(x + u, y + 0.012, z + v, 0.0235, c, 7); continue }
      const a = u * 9 * roll
      this.ball(x + Math.sin(a) * 0.075, y + v, z - Math.cos(a) * 0.075, 0.0235, c, 7)
    }
    if (!roll) B.box(x, y + 0.004, z, 0.22, 0.008, 0.2, hue('#c87a24', 0.7 * k))
    else this.turn(x, y - 0.24, z, [[0.035, 0], [0.095, 0.2]], hue('#efe6d2', 0.8), 9)
  }
  private waffles() {
    const B = this.solid, x = -13, z = 3.35, steel = hue('#b4b8ba', 0.62)
    B.box(x, 0.48, z + 0.2, 2.9, 0.96, 0.9, hue('#c9271c', 0.8), 0); B.box(x, 0.97, z + 0.1, 3.0, 0.04, 1.12, steel, METAL)
    for (let i = 0; i < 5; i++) B.box(x - 1.2 + i * 0.6, 0.5, z - 0.26, 0.05, 0.86, 0.02, hue('#ffd23c', 0.8))
    this.canopy(x - 1.6, x + 1.6, 1, 4.6, 2.72, 2.75, '#c9271c')
    this.face('waffle', x, 3.18, 2.95, 2.7, 0.9, 'z', -1, 0, 1.15); B.box(x, 3.18, 3.03, 2.8, 1.0, 0.12, hue('#5a1410'), METAL)
    this.tubeLamp(x, 2.24, 3.3, 2.2, '#ffe6bc'); this.shine(x, 1.9, 2.9, '#ffd9a0', 2.1, 6); this.shine(x, 3.1, 2.2, '#ffd23c', 0.8, 5)
    // three pairs of irons on gas, one of them open
    for (let i = 0; i < 3; i++) {
      const a = x - 1.05 + i * 0.52
      B.box(a, 1.03, z + 0.12, 0.42, 0.09, 0.4, hue('#26262a'), METAL)
      this.turn(a, 1.08, z + 0.12, [[0.17, 0], [0.185, 0.035]], hue('#34343a'), 16, METAL)
      if (i === 1) { this.disc(a, 1.118, z + 0.12, 0.17, hue('#2a2a2e'), 16, METAL); this.waffle(a, 1.12, z + 0.12); for (let q = 0; q < 14; q++) { const an = (q / 14) * 6.283, b = (r: number): Three => [a + Math.cos(an) * r, 1.31 + Math.sin(an) * r, z + 0.32]; B.quad(b(0), [a + Math.cos(an + 0.45) * 0.18, 1.31 + Math.sin(an + 0.45) * 0.18, z + 0.32], b(0.18), b(0), [0, 0, -1], hue('#3a3a40'), METAL) } this.steam.push([a, 1.2, z + 0.1, 0.42]) } else { this.turn(a, 1.115, z + 0.12, [[0.185, 0.01], [0.17, 0.05], [0.01, 0.056]], hue('#3c3c42'), 16, METAL) }
      B.rod([a, 1.13, z - 0.08], [a, 1.13, z - 0.3], 0.014, hue('#8a5a2a'), 6)
    }
    // ready to go, in paper, standing in a rack
    B.box(x + 0.75, 1.14, z - 0.12, 1.15, 0.03, 0.26, steel, METAL)
    for (let i = 0; i < 5; i++) this.waffle(x + 0.32 + i * 0.215, 1.34, z - 0.14, 1, 1.05)
    // fish balls and dumplings on sticks, in their pots
    for (const [i, c] of [['0', '#e6b03a'], ['1', '#f2cf4a']] as const) {
      const a = x + 0.5 + Number(i) * 0.5; B.box(a, 1.02, z + 0.3, 0.42, 0.1, 0.32, steel, METAL); B.box(a, 1.075, z + 0.3, 0.37, 0.01, 0.27, hue('#a85a14', 0.6), GOLDEN)
      for (let j = 0; j < 7; j++) { const q = a - 0.15 + (j % 4) * 0.1, y = 1.12, zz = z + 0.22 + Math.floor(j / 4) * 0.12; for (let k = 0; k < 4; k++) this.ball(q + k * 0.008, y + k * 0.045, zz - k * 0.012, 0.026, hue(c, 0.8), 7); B.rod([q, y - 0.02, zz], [q + 0.05, y + 0.3, zz - 0.08], 0.004, hue('#d8b878', 0.8), 3) }
    }
    this.steam.push([x + 0.75, 1.15, z + 0.3, 0.55])
    for (let i = 0; i < 3; i++) B.box(x - 1.15 + i * 0.36, 0.2, 4.9 - (i % 2) * 0.2, 0.34, 0.4, 0.34, hue('#a08050', 0.7), CARTON, i)
  }

  // -------------------------------------------------------------- dim sum
  /** A bamboo steamer, and what is in it if the lid is off: 1 prawn dumplings, 2 pork ones, 3 buns. */
  private basket(x: number, y: number, z: number, r: number, fill = 0) {
    const B = this.solid, cane = hue('#c8964e', 0.62), dark = hue('#8a5e2a', 0.6)
    this.turn(x, y, z, [[r, 0], [r, 0.075]], cane, 20, BAMBOO); this.turn(x, y + 0.02, z, [[r + 0.004, 0], [r + 0.004, 0.012]], dark, 20); this.turn(x, y + 0.055, z, [[r + 0.004, 0], [r + 0.004, 0.01]], dark, 20)
    if (!fill) { this.turn(x, y + 0.075, z, [[r + 0.006, 0], [r + 0.006, 0.02], [r * 0.6, 0.045], [0.01, 0.052]], hue('#d8ac64', 0.7), 20, BAMBOO); for (let i = 0; i < 6; i++) { const a = (i / 6) * 3.1416; B.rod([x - Math.cos(a) * r * 0.9, y + 0.105, z - Math.sin(a) * r * 0.9], [x + Math.cos(a) * r * 0.9, y + 0.105, z + Math.sin(a) * r * 0.9], 0.004, dark, 4) } return }
    if (fill > 3) return // another stands on it
    this.disc(x, y + 0.045, z, r * 0.95, hue('#efe2c2', 0.9), 20)
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + x * 3, px = x + Math.cos(a) * r * 0.48, pz = z + Math.sin(a) * r * 0.48, k = r / 0.15
      if (fill === 1) { this.turn(px, y + 0.045, pz, [[0.034 * k, 0], [0.04 * k, 0.016 * k], [0.026 * k, 0.034 * k], [0.004, 0.04 * k]], hue('#ffdccb', 0.95), 9, METAL); for (let j = 0; j < 5; j++) { const q = a + (j - 2) * 0.35; B.rod([px + Math.cos(q) * 0.034 * k, y + 0.05, pz + Math.sin(q) * 0.034 * k], [px, y + 0.045 + 0.04 * k, pz], 0.004 * k, hue('#fff0e4', 0.95), 4) } }
      else if (fill === 2) { this.turn(px, y + 0.045, pz, [[0.03 * k, 0], [0.036 * k, 0.034 * k], [0.033 * k, 0.042 * k]], hue('#f0b92a', 0.95), 10); this.ball(px, y + 0.045 + 0.04 * k, pz, 0.026 * k, hue('#c98a5e', 0.8), 8, 0, 0.5); this.ball(px, y + 0.045 + 0.053 * k, pz, 0.009 * k, hue('#ff7a1e', 1), 6, METAL) }
      else { this.ball(px, y + 0.045 + 0.018 * k, pz, 0.042 * k, hue('#fbf6ea', 0.95), 10, 0, 0.8); this.ball(px, y + 0.045 + 0.05 * k, pz, 0.012 * k, hue('#a8342a', 0.8), 6) }
    }
  }
  private steamers() {
    const B = this.solid, x = -7.7, z = 3.35, steel = hue('#b4b8ba', 0.62)
    B.box(x, 0.46, z + 0.2, 2.9, 0.92, 0.95, hue('#e8e2d2', 0.7), WHITE_TILE); B.box(x, 0.94, z + 0.1, 3.0, 0.05, 1.15, steel, METAL)
    this.canopy(x - 1.6, x + 1.6, 1, 4.6, 2.72, 2.75, '#d8901e')
    this.face('dimsum', x, 3.18, 2.95, 2.7, 0.9, 'z', -1, 0, 1.1); B.box(x, 3.18, 3.03, 2.8, 1.0, 0.12, hue('#5a1410'), METAL)
    this.tubeLamp(x, 2.24, 3.3, 2.2, '#fff0cc'); this.shine(x, 1.9, 2.9, '#ffe2b0', 2.2, 6); this.shine(x, 3.1, 2.2, '#ff5a3a', 0.6, 5)
    // towers of baskets over the boiler, the top ones open towards the lane
    for (const [i, n] of [5, 8, 6, 9].entries()) { const a = x - 1.2 + i * 0.44; B.box(a, 1.0, z + 0.35, 0.4, 0.08, 0.4, steel, METAL); for (let k = 0; k < n; k++) this.basket(a, 1.04 + k * 0.077, z + 0.35, 0.18, k < n - 1 ? 9 : i % 2 ? 0 : 3); this.steam.push([a, 1.1 + n * 0.077, z + 0.32, 0.6]) }
    // and one of each to look at, tipped up on a step
    for (let i = 0; i < 3; i++) { this.basket(x + 0.72 + i * 0.36, 1.0, z - 0.14, 0.15, 1 + (i % 3)); this.steam.push([x + 0.72 + i * 0.36, 1.1, z - 0.1, 0.24]) }
    for (let i = 0; i < 4; i++) this.basket(x - 1.2 + i * 0.36, 0.97, z - 0.2, 0.15, 1 + ((i + 1) % 3))
    // sauces, chopsticks in a tin
    for (const [i, c] of ['#b3241a', '#2a1a10', '#d8a02a'].entries()) this.turn(x + 0.74 + i * 0.13, 0.97, z + 0.3, [[0.04, 0], [0.04, 0.12], [0.016, 0.17], [0.014, 0.21]], hue(c, 0.8), 10, METAL)
    this.turn(x + 1.3, 0.97, z + 0.28, [[0.05, 0], [0.05, 0.13]], hue('#c8302a', 0.8), 12, METAL); for (let i = 0; i < 9; i++) B.rod([x + 1.3, 1.0, z + 0.28], [x + 1.3 + this.r() * 0.07 - 0.035, 1.24, z + 0.28 + this.r() * 0.07 - 0.035], 0.004, hue('#d8b070', 0.8), 4)
  }

  // -------------------------------------------------------------- milk tea
  private tea() {
    const B = this.solid, x = -7.5, z = -3.35, steel = hue('#c4c8ca', 0.62)
    // a small shop, open to the lane
    for (const e of [-1, 1]) B.box(x + e * 1.85, 1.5, -4.2, 0.16, 3.0, 2.8, hue('#1f6a4c', 0.7), TILES, 2)
    B.quad([x - 1.8, 0, -5.5], [x + 1.8, 0, -5.5], [x + 1.8, 3, -5.5], [x - 1.8, 3, -5.5], [0, 0, 1], hue('#d9d6c8', 0.75), WHITE_TILE, 0, 1.0)
    B.box(x, 3.04, -4.2, 3.9, 0.1, 2.9, hue('#cfcabb', 0.4))
    B.box(x, 3.5, -2.9, 3.8, 1.0, 0.14, hue('#0e1a16'), METAL); this.face('tea', x, 3.5, -2.81, 3.0, 0.94, 'z', 1, 2, 1.05)
    this.shine(x, 3.4, -2.0, '#8affc0', 0.9, 6); this.shine(x, 2.4, -4.0, '#fff2dc', 1.6, 6); this.shine(x, 1.8, -2.9, '#fff0d8', 1.5, 5)
    for (const e of [-0.9, 0.9]) this.tubeLamp(x + e, 2.92, -4.1, 1.3)
    this.bulbs.push({ at: [x, 3.5, -2.8], r: 2.6, c: hue('#6affb0', 0.35) })
    B.box(x, 0.5, z, 3.4, 1.0, 0.62, hue('#e6e0cc', 0.75), WHITE_TILE, 0, 0.8); B.box(x, 1.02, z, 3.5, 0.05, 0.74, steel, METAL)
    this.face('menu', x + 1.2, 1.95, -5.42, 0.95, 1.18, 'z', 1, 0, 0.85)
    for (let i = 0; i < 2; i++) B.quad([x - 1.6, 1.35 + i * 0.75, -5.38], [x + 0.55, 1.35 + i * 0.75, -5.38], [x + 0.55, 1.95 + i * 0.75, -5.38], [x - 1.6, 1.95 + i * 0.75, -5.38], [0, 0, 1], hue('#c8b48a'), GOODS, 3 + i, 0.9, 1)
    // two tall pots on the ring, the cloth bag in one, and the tea being pulled from the other
    for (const [a, h] of [[-1.25, 0.34], [-0.82, 0.34]]) { this.turn(x + a, 1.05, z, [[0.13, 0], [0.135, h], [0.145, h + 0.01], [0.12, h + 0.012]], hue('#d0a070', 0.7), 18, METAL); B.rod([x + a, 1.34, z + 0.13], [x + a, 1.40, z + 0.42], 0.012, hue('#3a2414'), 6) }
    this.turn(x - 1.25, 1.12, z, [[0.02, 0], [0.075, 0.08], [0.11, 0.27]], hue('#7a4a26', 0.8), 12); this.steam.push([x - 1.2, 1.4, z, 0.55], [x - 0.8, 1.4, z, 0.45])
    this.turn(x - 0.36, 1.62, z - 0.02, [[0.1, 0], [0.105, 0.25], [0.11, 0.26]], hue('#d0a070', 0.7), 16, METAL) // held up high
    this.turn(x - 0.36, 1.05, z + 0.02, [[0.1, 0], [0.105, 0.2]], hue('#d0a070', 0.7), 16, METAL)
    // cups, and glasses of it iced
    for (let i = 0; i < 6; i++) {
      const a = x + 0.05 + i * 0.17
      if (i < 3) { this.turn(a, 1.05, z + 0.16, [[0.055, 0.004], [0.075, 0.012]], hue('#ece6d6', 0.8), 14); this.turn(a, 1.06, z + 0.16, [[0.028, 0], [0.044, 0.06], [0.046, 0.066]], hue('#ece6d6', 0.85), 14); this.disc(a, 1.118, z + 0.16, 0.042, hue('#b06a34', 0.85), 12) } else { this.turn(a, 1.05, z + 0.15, [[0.03, 0], [0.042, 0.15]], hue('#c07a40', 0.9), 12); this.turn(a, 1.2, z + 0.15, [[0.042, 0], [0.044, 0.025]], hue('#d8d4c8', 0.8), 12); B.rod([a, 1.1, z + 0.15], [a + 0.03, 1.31, z + 0.14], 0.004, hue('#d8302a'), 4) }
    }
    // a glass case with egg tarts and pineapple buns
    for (let j = 0; j < 2; j++) { B.box(x + 1.3, 1.09 + j * 0.2, z, 0.62, 0.014, 0.4, steel, METAL); for (let i = 0; i < 8; i++) { const a = x + 1.08 + (i % 4) * 0.145, b = z - 0.08 + Math.floor(i / 4) * 0.17; if (j) { this.turn(a, 1.3, b, [[0.04, 0], [0.056, 0.03]], hue('#c88a3a', 0.8), 10); this.disc(a, 1.327, b, 0.05, hue('#ffc42a', 1.0), 10) } else this.turn(a, 1.1, b, [[0.055, 0], [0.066, 0.025], [0.045, 0.058], [0.004, 0.068]], hue('#d9962f', 0.85), 10, PLASTER, i) } }
    for (const [a, b] of [[-0.31, 0.2], [0.31, 0.2], [-0.31, -0.2], [0.31, -0.2]]) B.rod([x + 1.3 + a, 1.05, z + b], [x + 1.3 + a, 1.5, z + b], 0.008, steel, 4, METAL)
    B.box(x + 1.3, 1.5, z, 0.66, 0.02, 0.44, steel, METAL); B.box(x + 1.3, 1.48, z, 0.5, 0.015, 0.02, hue('#ffdca0', 6), LAMP)
  }

  // -------------------------------------------------------------- goldfish
  private hung: [number, number, number, number][] = []
  private fish() {
    const B = this.solid, x = -2.4, z = 4.05
    B.box(x, 1.55, z + 0.18, 4.4, 2.7, 0.1, hue('#b8d4d8', 0.55), WHITE_TILE, 0, 0.62)
    this.face('fish', x, 3.36, 3.1, 2.7, 0.9, 'z', -1, 0, 1.1); B.box(x, 3.36, 3.18, 2.8, 1.0, 0.12, hue('#173a5e', 0.6), METAL)
    this.canopy(x - 2.3, x + 2.3, 1, 4.6, 3.0, 2.92, '#1f5f9a')
    for (const y of [2.42, 1.98, 1.54, 1.1]) { B.rod([x - 2.1, y + 0.23, z], [x + 2.1, y + 0.23, z], 0.012, hue('#9a9ea0', 0.7), 5, METAL); for (let i = 0; i < 13; i++) this.hung.push([x - 1.98 + i * 0.33, y, z - 0.06, this.r()]) }
    this.tubeLamp(x - 1, 2.52, 3.55, 1.7, '#e6f6ff'); this.tubeLamp(x + 1, 2.52, 3.55, 1.7, '#e6f6ff')
    for (const e of [-1.3, 0, 1.3]) this.shine(x + e, 1.9, 3.3, '#d2ecff', 1.0, 5.5)
    // tanks along the bottom
    for (let i = 0; i < 3; i++) { const a = x - 1.45 + i * 1.45; B.box(a, 0.2, 3.75, 1.36, 0.4, 0.5, hue('#3a4244', 0.6), METAL); B.box(a, 0.62, 3.75, 1.32, 0.42, 0.46, hue('#12606c', 0.42), LAMP); B.box(a, 0.86, 3.75, 1.36, 0.06, 0.5, hue('#22282a'), METAL); for (let j = 0; j < 9; j++) this.hung.push([a - 0.22 + this.r() * 0.44, 0.52 + this.r() * 0.2, 3.5, -1 - this.r()]) }
    this.shine(x, 0.7, 3.1, '#3ad0e0', 0.55, 4)
  }

  // -------------------------------------------------------------- the open-air kitchen
  private wok() {
    const B = this.solid, green = hue('#1a7a52', 0.72), steel = hue('#a8acae', 0.6), x = 4.6
    // the green tin stall
    B.box(x + 0.4, 0.5, -4.7, 3.4, 1.0, 0.9, green, METAL); B.box(x + 0.4, 1.02, -4.7, 3.5, 0.05, 1.0, steel, METAL)
    B.box(x + 0.4, 2.62, -4.8, 3.7, 0.08, 1.7, green, METAL); for (const e of [-1.35, 2.15]) for (const d of [-4.1, -5.5]) B.rod([x + e, 0, d], [x + e, 2.6, d], 0.035, green, 6, METAL)
    B.quad([x - 1.3, 1.05, -5.5], [x + 2.1, 1.05, -5.5], [x + 2.1, 2.6, -5.5], [x - 1.3, 2.6, -5.5], [0, 0, 1], hue('#a89a78'), GOODS, 7, 0.8, 1)
    this.face('wok', x + 0.4, 3.12, -3.93, 2.7, 0.86, 'z', 1, 0, 1.0); B.box(x + 0.4, 3.12, -4.0, 2.8, 0.94, 0.1, hue('#0a3a26'), METAL)
    for (let i = 0; i < 5; i++) this.face(`dish${i}`, x - 1.0 + i * 0.66, 2.24, -3.98, 0.2, 0.68, 'z', 1, 1, 0.75)
    this.bulb(x - 0.6, 2.4, -4.4, 1.6); this.bulb(x + 1.5, 2.4, -4.4, 1.6); this.shine(x + 0.4, 2.1, -4.2, '#ffd08a', 1.9, 6.5); this.shine(x, 1.5, -4.4, '#ff8a3a', 0.7, 5); this.shine(x + 0.4, 3.0, -3.0, '#ffe8b0', 0.8, 5)
    // two rings, two woks
    for (const a of [-0.1, 1.05]) { this.turn(x + a, 1.05, -4.6, [[0.16, 0], [0.2, 0.09]], hue('#2a2624'), 14, METAL); this.turn(x + a, 1.08, -4.6, [[0.05, 0.01], [0.19, 0.07], [0.29, 0.17], [0.295, 0.18]], hue('#201e1e'), 18, METAL); B.rod([x + a, 1.24, -4.32], [x + a, 1.32, -3.95], 0.016, hue('#6a4420'), 6) }
    for (let i = 0; i < 14; i++) this.ball(x + 1.05 + Math.cos(i * 2.4) * 0.05 * Math.sqrt(i), 1.17, -4.6 + Math.sin(i * 2.4) * 0.05 * Math.sqrt(i), 0.035, hue(['#d86a2a', '#7ab04a', '#e8d8b0'][i % 3], 0.75), 6, 0, 0.6)
    this.steam.push([x + 1.05, 1.25, -4.6, 1.0], [x - 0.1, 1.5, -4.6, 1.3])
    for (let i = 0; i < 4; i++) { this.turn(x + 1.7, 1.06 + i * 0.03, -4.55, [[0.07, 0], [0.12, 0.028]], hue('#e6e2d6', 0.8), 14) }
    for (let i = 0; i < 3; i++) this.turn(x + 1.4 + i * 0.13, 1.05, -4.95, [[0.04, 0], [0.04, 0.16], [0.016, 0.21], [0.016, 0.26]], hue(['#5a1a10', '#c8a030', '#2a1a12'][i], 0.7), 8, METAL)
    // tables out in front and to the side
    for (const [i, [a, b]] of [[1.35, -3.85], [8.1, -4.0], [7.6, -6.9]].entries()) {
      this.turn(a, 0.70, b, [[0.46, 0], [0.47, 0.03]], hue('#c8452e', 0.7), 22); this.disc(a, 0.732, b, 0.465, hue('#d8d0bc', 0.75), 22)
      for (const q of [0.6, 2.2, 3.8, 5.3]) B.rod([a + Math.cos(q) * 0.36, 0, b + Math.sin(q) * 0.36], [a - Math.cos(q) * 0.1, 0.7, b - Math.sin(q) * 0.1], 0.014, steel, 5, METAL)
      for (const q of [0.15, 1.75, 3.3, 4.9]) this.stool(a + Math.cos(q + i) * 0.78, b + Math.sin(q + i) * 0.78, a, b)
      for (let j = 0; j < 3; j++) { const q = j * 2.1 + i, u = a + Math.cos(q) * 0.2, v = b + Math.sin(q) * 0.2; this.turn(u, 0.735, v, [[0.05, 0], [0.105, 0.022]], hue('#e8e4d8', 0.85), 14); for (let k = 0; k < 7; k++) this.ball(u + Math.cos(k * 2.4) * 0.05, 0.765, v + Math.sin(k * 2.4) * 0.05, 0.024, hue([['#c85a24', '#e09a3a'], ['#5a9a3a', '#e8dcb0'], ['#b83a1e', '#f0b050']][j][k % 2], 0.85), 6, 0, 0.7) }
      for (let j = 0; j < 3; j++) { const q = j * 2.1 + i + 1, u = a + Math.cos(q) * 0.33, v = b + Math.sin(q) * 0.33; if (j < 2) this.turn(u, 0.735, v, [[0.034, 0], [0.034, 0.15], [0.013, 0.2], [0.013, 0.26]], hue('#1e6a34', 0.6), 10, METAL); this.turn(u - 0.09, 0.735, v + 0.03, [[0.025, 0], [0.032, 0.085]], hue('#d8a030', 0.9), 9) }
      this.turn(a + 0.02, 0.735, b, [[0.035, 0], [0.04, 0.1]], hue('#c8302a', 0.7), 9); for (let k = 0; k < 6; k++) B.rod([a + 0.02, 0.8, b], [a + 0.02 + Math.cos(k) * 0.03, 0.96, b + Math.sin(k) * 0.03], 0.003, hue('#e8d8b0', 0.8), 3)
    }
    this.bulb(8.0, 2.7, -5.4, 2.2); B.rod([8, 2.8, -5.4], [8, 5, -5.4], 0.006, hue('#111'), 3); this.shine(8.0, 2.4, -5.2, '#ffcf8a', 1.8, 7); this.shine(1.4, 2.3, -4.6, '#ffcf8a', 0.9, 6); this.shine(6.5, 2.6, -7.6, '#ffcf8a', 1.6, 8); this.shine(2.0, 2.8, -7.4, '#ffb070', 1.0, 7)
  }
  private stool(x: number, z: number, tx: number, tz: number) {
    const c = hue('#d8241c', 0.8)
    this.turn(x, 0.42, z, [[0.15, 0], [0.155, 0.025]], c, 14); this.disc(x, 0.446, z, 0.153, c, 14)
    for (const q of [0.78, 2.36, 3.93, 5.5]) this.solid.rod([x + Math.cos(q) * 0.17, 0, z + Math.sin(q) * 0.17], [x + Math.cos(q) * 0.12, 0.43, z + Math.sin(q) * 0.12], 0.018, c, 4, 0, 0, 0.024)
    this.seats.push({ x, z, face: Math.atan2(tx - x, tz - z) })
  }

  // -------------------------------------------------------------- fruit
  /** Boxes of fruit on steps, under the red plastic lampshades that every market in the city uses. */
  private fruit() {
    const B = this.solid, r = this.r, round = (a: number, h: number, b: number, q: number, c: Three, sides = 9, tall = 1) => B.shape(new THREE.SphereGeometry(q, sides, Math.ceil(sides * 0.7)).scale(1, tall, 1).translate(a, h, b), () => [c, 0]), x = 2.8, wood = hue('#8a6238', 0.7)
    type Kind = { c: string[]; r: number; tall?: number; big?: boolean }
    const orange: Kind = { c: ['#f07a10', '#f58a1c', '#e86c0c'], r: 0.043 }, apple: Kind = { c: ['#b81a1e', '#c8302a', '#d84a2a'], r: 0.043 }, pear: Kind = { c: ['#c8c83a', '#a8c040'], r: 0.044, tall: 1.2 }, mango: Kind = { c: ['#f0a818', '#f4b82a', '#e89420'], r: 0.05, tall: 0.72 }
    const dragon: Kind = { c: ['#d81a6a', '#e02a78', '#c01458'], r: 0.062, tall: 1.25 }, lychee: Kind = { c: ['#a82028', '#b83a34', '#8a1a22'], r: 0.024 }, grape: Kind = { c: ['#3a1440', '#4a1a50', '#2a0e34'], r: 0.02, tall: 1.1 }, lime: Kind = { c: ['#4a8a1e', '#5a9a28'], r: 0.034 }
    const rows: Kind[][] = [[orange, dragon, apple, mango, lychee], [mango, lime, orange, grape, pear], [apple, pear, dragon, orange, mango], [grape, orange, lime, apple, dragon]]
    rows.forEach((row, j) => {
      const z = 3.0 + j * 0.36, y = 0.60 + j * 0.17
      B.box(x, y / 2, z + 0.02, 3.7, y, 0.36, wood, CARTON, j); B.box(x, y + 0.045, z - 0.165, 3.74, 0.09, 0.02, wood, CARTON, j + 4)
      row.forEach((q, i) => {
        const x0 = x - 1.85 + i * 0.74; B.box(x0, y + 0.045, z, 0.02, 0.09, 0.35, wood, CARTON, i)
        // a pyramid: every layer sits in the hollows of the one below
        const step = q.r * 2.02, n = Math.floor(0.70 / step), m = Math.floor(0.32 / step), tall = q.tall ?? 1
        for (let k = 0; k < (q.r < 0.03 ? 3 : 2) + (j % 2 && i % 2 ? 1 : 0); k++) for (let a = k; a < n - k * 0.4; a++) for (let b = 0; b < m - k * 0.5; b++) if (k || r() < 0.98) {
          const c = hue(q.c[Math.floor(r() * q.c.length)], 0.62 + r() * 0.14), u = x0 + 0.04 + q.r + (a - k * 0.5) * step + (r() - 0.5) * 0.006, v = z - 0.15 + q.r + (b + k * 0.5) * step, h = y + 0.012 + q.r * tall + k * q.r * tall * 1.5
          round(u, h, v, q.r, c, q.r < 0.03 ? 6 : 9, tall)
          if (q === dragon) for (let f = 0; f < 5; f++) { const g = f * 1.257 + r(); B.rod([u + Math.cos(g) * q.r * 0.8, h + q.r * 0.1, v + Math.sin(g) * q.r * 0.8], [u + Math.cos(g) * q.r * 1.35, h + q.r * 1.0, v + Math.sin(g) * q.r * 1.35], 0.011, hue('#7aa83a', 0.8), 3, 0, 0, 0.002) }
          else if (q.r > 0.04 && q !== mango) B.rod([u, h + q.r * tall * 0.9, v], [u + 0.004, h + q.r * tall + 0.014, v], 0.003, hue('#4a3418', 0.6), 3)
        }
        if ((i + j) % 2 === 0) { const a = x0 + 0.40, h = y + 0.27; B.rod([a, y, z - 0.13], [a, h, z - 0.13], 0.004, hue('#d8d0b8', 0.6), 3); this.face(`tag${(i + j * 2) % 4}`, a, h + 0.03, z - 0.136, 0.2, 0.12, 'z', -1, 1, 0.9) }
      })
    })
    // melons on the ground in front, one cut open; durians at the end; bananas on hooks
    for (let i = 0; i < 9; i++) { const a = x - 1.6 + i * 0.31, h = i % 3 === 1 ? 0.15 : 0.14; round(a, h, 2.62 + (i % 2) * 0.05, h, hue(i % 2 ? '#1f5a24' : '#2f6e2c', 0.75), 18, 0.95) }
    { const a = x + 1.35, z = 2.6; B.box(a, 0.10, z, 0.62, 0.2, 0.36, wood, CARTON, 2); for (const e of [-1, 1]) { this.turn(a + e * 0.15, 0.2, z, [[0.06, 0], [0.12, 0.06], [0.135, 0.13]], hue('#2a5e26', 0.7), 16); this.disc(a + e * 0.15, 0.331, z, 0.133, hue('#e8e4c0', 0.8), 16); this.disc(a + e * 0.15, 0.333, z, 0.118, hue('#d8202a', 0.95), 16); for (let k = 0; k < 9; k++) { const g = k * 2.4, d = 0.03 * Math.sqrt(k); this.ball(a + e * 0.15 + Math.cos(g) * d, 0.334, z + Math.sin(g) * d, 0.006, hue('#1a0e0a', 0.6), 4) } } }
    for (let i = 0; i < 5; i++) { const a = x - 1.5 + i * 0.26, y = 1.32 + (i % 2) * 0.03, z = 4.42; round(a, y, z, 0.13, hue('#7a8a2e', 0.7), 12, 1.15); for (let k = 0; k < 44; k++) { const v = 1 - (k + 0.5) / 22, s = Math.sqrt(Math.max(0, 1 - v * v)), g = k * 2.4, p = (m: number): Three => [a + Math.cos(g) * s * m, y + v * m * 1.15, z + Math.sin(g) * s * m]; B.rod(p(0.118), p(0.158), 0.02, hue('#94a03a', 0.75), 4, 0, 0, 0.002) } }
    B.box(x, 0.6, 4.46, 3.7, 1.2, 0.4, wood, CARTON, 9); B.rod([x - 1.8, 2.12, 3.0], [x + 1.8, 2.12, 3.0], 0.012, hue('#9a9ea0', 0.7), 5, METAL)
    for (const a of [-1.55, -0.35, 0.8, 1.6]) for (let k = 0; k < 8; k++) { const g = -1.2 + k * 0.343, c = hue(['#f0c81e', '#e8b81a'][k % 2], 0.85), p = (t: number, d: number): Three => [x + a + Math.sin(g) * d * 0.75, 2.06 - t, 3.0 - 0.03 + Math.cos(g) * 0.05 - d * 0.35]; B.rod(p(0, 0.015), p(0.08, 0.075), 0.010, c, 6, 0, 0, 0.018); B.rod(p(0.08, 0.075), p(0.19, 0.125), 0.018, c, 6, 0, 0, 0.017); B.rod(p(0.19, 0.125), p(0.25, 0.165), 0.017, c, 6, 0, 0, 0.005) }
    // the lamps
    for (const a of [-1.35, -0.45, 0.45, 1.35]) { const y = 1.92, z = 3.62; B.rod([x + a, y + 0.26, z], [x + a, 2.72, z], 0.006, hue('#1a1a1a'), 3); this.turn(x + a, y, z, [[0.21, 0], [0.19, 0.07], [0.10, 0.19], [0.05, 0.22], [0.045, 0.27]], hue('#d00c06', 0.95), 20, LAMP); this.bulb(x + a, y + 0.03, z, 1.15, '#ffd9a0'); this.shine(x + a, 1.65, z - 0.15, '#ffe0c0', 0.62, 4.5) }
    this.canopy(x - 1.98, x + 1.98, 1, 4.8, 2.72, 2.85, '#1f7a42')
    this.face('fruit', x, 3.28, 2.95, 2.7, 0.9, 'z', -1, 0, 1.0); B.box(x, 3.28, 3.03, 2.8, 1.0, 0.12, hue('#123a20'), METAL)
    // weighed by hand
    B.rod([x + 1.72, 2.1, 3.2], [x + 1.72, 1.78, 3.2], 0.004, hue('#1a1a1a'), 3); this.turn(x + 1.72, 1.6, 3.2, [[0.10, 0.05], [0.105, 0.18], [0.03, 0.2]], hue('#c8302a', 0.8), 14, METAL); this.turn(x + 1.72, 1.36, 3.2, [[0.05, 0], [0.13, 0.03]], hue('#b8bcc0', 0.7), 16, METAL)
  }

  // -------------------------------------------------------------- mahjong
  private mahjong() {
    const B = this.solid, x = 7.6, z = 3.95, y = 0.75, ivory = hue('#f0ead8', 0.85), jade = hue('#1f8a5a', 0.8)
    B.box(x, y - 0.03, z, 0.94, 0.05, 0.94, hue('#5a3418', 0.7), METAL); B.box(x, y, z, 0.86, 0.012, 0.86, hue('#156a42', 0.75))
    for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) B.rod([x + a, 0, z + b], [x + a, y, z + b], 0.024, hue('#5a3418', 0.6), 5)
    // walls two high, each player's hand standing up, and what has been thrown away in the middle
    const tile = (a: number, b: number, h: number, turned: boolean) => { const w = turned ? 0.036 : 0.026, d = turned ? 0.026 : 0.036; B.box(a, h + 0.006, b, w, 0.012, d, ivory); B.box(a, h + 0.0165, b, w, 0.009, d, jade) }
    for (let i = 0; i < 17; i++) for (let k = 0; k < 2; k++) for (const e of [-1, 1]) { const a = (i - 8) * 0.0275; if (!(e > 0 && i > 10)) tile(x + a, z + e * 0.27, y + 0.006 + k * 0.022, false); if (!(e < 0 && i < 5)) tile(x + e * 0.27, z + a, y + 0.006 + k * 0.022, true) }
    for (let i = 0; i < 13; i++) for (const e of [-1, 1]) { const a = (i - 6) * 0.0275; B.box(x + a, y + 0.025, z + e * 0.37, 0.026, 0.037, 0.012, ivory); B.box(x + a, y + 0.025, z + e * 0.362, 0.026, 0.037, 0.008, jade); B.box(x + e * 0.37, y + 0.025, z + a, 0.012, 0.037, 0.026, ivory); B.box(x + e * 0.362, y + 0.025, z + a, 0.008, 0.037, 0.026, jade) }
    for (let i = 0; i < 26; i++) { const a = x + ((i % 6) - 2.5) * 0.045 + this.r() * 0.012, b = z + (Math.floor(i / 6) - 2) * 0.052 + this.r() * 0.012; B.box(a, y + 0.013, b, 0.027, 0.02, 0.037, ivory); this.up(`tile${i % 8}`, a, y + 0.0245, b, 0.025, 0.035) }
    for (const [a, b] of [[0, -0.86], [0, 0.86], [-0.86, 0], [0.86, 0]]) this.stool(x + a, z + b, x, z)
    this.canopy(x - 1.9, x + 1.9, 1, 5.4, 2.7, 2.95, '#2a4a9a')
    this.bulb(x, 2.05, z, 2.4, '#ffe2b0'); this.turn(x, 2.08, z, [[0.24, 0], [0.05, 0.13]], hue('#1f6a4c', 0.8), 16, METAL); B.rod([x, 2.2, z], [x, 2.8, z], 0.006, hue('#111'), 3); this.shine(x, 1.75, z, '#ffdca4', 2.0, 5.5)
    B.box(x, 3.42, 3.0, 2.0, 1.02, 0.12, hue('#0c1220'), METAL); this.face('mahjong', x, 3.42, 2.92, 1.88, 0.94, 'z', -1, 2, 1.1); this.shine(x, 3.3, 2.2, '#ff8a90', 0.7, 5); this.bulbs.push({ at: [x, 3.42, 2.85], r: 2.2, c: hue('#ff6a80', 0.35) })
  }
  /** A picture lying face up. */
  private up(id: string, x: number, y: number, z: number, w: number, h: number) {
    const [cx, cy, cw, ch] = CELLS[id].at, u: Cell = [cx / ART.w, 1 - (cy + ch) / ART.h, (cx + cw) / ART.w, 1 - cy / ART.h]
    this.faces.quad([x + w / 2, y, z - h / 2], [x - w / 2, y, z - h / 2], [x - w / 2, y, z + h / 2], [x + w / 2, y, z + h / 2], [0, 1, 0], [1, 1, 1], 1, 1.1, 0, 0, u)
  }

  // -------------------------------------------------------------- the temple
  private temple() {
    const B = this.solid, X = TEMPLE, red = hue('#a01a14', 0.75), stone = hue('#a09a8c', 0.7), gold = hue('#e0a83a', 0.9), jade = hue('#1f6e4a', 0.8)
    for (let i = 0; i < 3; i++) B.box(14.6 + i * 0.32 + 2, 0.08 + i * 0.15, 0, 4.4, 0.16, 8.6 - i * 0.1, stone, PLASTER, i) // steps
    const y0 = 0.46
    // grey brick, a red door standing open on a room full of light
    const wall = hue('#8c9088', 0.62)
    for (const s of [-1, 1]) {
      B.box(X, y0 + 1.7, s * 3.3, 0.3, 3.4, 2.4, wall, TILES, 3)
      B.box(X - 0.17, y0 + 0.4, s * 3.3, 0.06, 0.8, 2.4, stone, PLASTER, 5)
      B.box(X + 0.1, y0 + 1.45, s * 1.62, 0.1, 2.9, 0.9, red, METAL) // the doors, folded back
      for (const y of [0.5, 0.95, 1.4, 1.85, 2.3]) for (const e of [-0.28, 0, 0.28]) this.ball(X + 0.03, y0 + y, s * 1.62 + e, 0.045, gold, 7, METAL)
      this.face(s > 0 ? 'right' : 'left', X - 0.2, y0 + 1.55, s * 2.45, 0.42, 2.3, 'x', -1, 1, 0.9)
      // columns with stone feet, red paint and gilded heads
      for (const zz of [1.5, 4.1]) { this.turn(15.1, y0, s * zz, [[0.27, 0], [0.27, 0.12], [0.2, 0.2]], stone, 14, PLASTER, 1); this.turn(15.1, y0 + 0.2, s * zz, [[0.165, 0], [0.16, 2.85]], red, 16, METAL); this.turn(15.1, y0 + 2.8, s * zz, [[0.19, 0], [0.24, 0.2]], gold, 12, GOLDEN) }
      this.lantern(15.0, y0 + 2.35, s * 2.8, 0.36)
    }
    // the beams under the eaves, painted and gilded, and the board with its name
    B.box(15.1, y0 + 3.2, 0, 0.24, 0.36, 8.6, hue('#1f5a7a', 0.7), METAL); for (let i = 0; i < 22; i++) { B.box(14.97, y0 + 3.2, -4.1 + i * 0.39, 0.03, 0.22, 0.26, i % 2 ? gold : hue('#c8321e', 0.8), i % 2 ? GOLDEN : 0) }
    for (let i = 0; i < 30; i++) B.box(15.4, y0 + 3.45, -4.2 + i * 0.29, 2.0, 0.09, 0.09, red)
    B.box(X, y0 + 3.2, 0, 0.3, 0.5, 9.0, wall, TILES, 3)
    B.box(14.86, y0 + 2.62, 0, 0.12, 1.55, 0.66, gold, GOLDEN); this.face('temple', 14.79, y0 + 2.62, 0, 0.56, 1.45, 'x', -1, 1, 1.5)
    // the roof: rows of green glazed tile running down, a ridge with its ends turned up
    const eave = y0 + 3.45, top = eave + 1.75, xe = 14.05, xr = 16.6
    for (let i = 0; i < 48; i++) {
      const z = -4.75 + i * 0.2, lift = Math.pow(Math.abs(z) / 4.75, 5) * 0.4, seg = 5
      for (let k = 0; k < seg; k++) { const f = (q: number): Three => [xe + (xr - xe) * q, eave + lift * (1 - q) + (top - eave) * (q * 0.75 + q * q * 0.25), z]; B.rod(f(k / seg), f((k + 1) / seg), 0.062, [jade[0] * (0.8 + (i % 3) * 0.16), jade[1] * (0.8 + (i % 3) * 0.16), jade[2] * (0.8 + (i % 3) * 0.16)], 6, METAL) }
      this.ball(xe - 0.01, eave + lift, z, 0.075, gold, 8, GOLDEN)
      B.quad([xe, eave + lift - 0.05, z - 0.1], [xe, eave + lift - 0.05, z + 0.1], [xr, top - 0.05, z + 0.1], [xr, top - 0.05, z - 0.1], [-0.6, 0.8, 0], [jade[0] * 0.4, jade[1] * 0.4, jade[2] * 0.4])
    }
    for (let i = 0; i < 38; i++) { const z = -4.7 + i * 0.25, u = Math.abs(z) / 4.7, y = top + Math.pow(u, 4) * 0.75; B.box(xr, y + 0.12, z, 0.26, 0.34, 0.27, i % 2 ? hue('#2a7a8a', 0.8) : jade, METAL); B.box(xr, y + 0.33, z, 0.32, 0.07, 0.27, gold, GOLDEN); if (i % 3 === 1 && u < 0.8) this.ball(xr, y + 0.5, z, 0.12, hue(['#c8321e', '#e0a83a', '#2a6ab0'][(i / 3 | 0) % 3], 0.8), 8, METAL) }
    this.ball(xr, top + 0.72, 0, 0.26, hue('#ff6a2a', 0.9), 14, GOLDEN); for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const a = k / 9; this.solid.rod([xr, top + 0.55 + Math.sin(a * 6) * 0.14, s * (0.6 + a * 1.7)], [xr, top + 0.55 + Math.sin((a + 0.11) * 6) * 0.14, s * (0.6 + (a + 0.11) * 1.7)], 0.075 * (1 - a * 0.7), hue('#2a9a6a', 0.9), 7, METAL) } // two dragons and a pearl
    // inside: gold, red cloth and candles
    B.quad([19.6, y0, 2.4], [19.6, y0, -2.4], [19.6, 4, -2.4], [19.6, 4, 2.4], [-1, 0, 0], hue('#8a1a10', 0.8), PLASTER, 2)
    for (const s of [-1, 1]) B.quad([X, y0, s * 2.4], [19.6, y0, s * 2.4], [19.6, 4, s * 2.4], [X, 4, s * 2.4], [0, 0, -s], hue('#7a2014', 0.8), PLASTER, 3)
    B.quad([X, 3.9, -2.4], [19.6, 3.9, -2.4], [19.6, 3.9, 2.4], [X, 3.9, 2.4], [0, -1, 0], hue('#3a1a10', 0.7)); B.box(18.2, y0 - 0.05, 0, 3, 0.1, 5, stone, PLASTER, 3)
    B.box(18.8, y0 + 0.5, 0, 0.8, 1.0, 2.6, hue('#b01a14', 0.9)); for (let i = 0; i < 9; i++) B.box(18.38, y0 + 0.72, -1.1 + i * 0.275, 0.03, 0.4, 0.16, gold, GOLDEN)
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832, r0 = 0.34, r1 = i % 2 ? 0.78 : 0.62, y = y0 + 2.12; B.rod([19.34, y + Math.sin(a) * r0, Math.cos(a) * r0], [19.34, y + Math.sin(a) * r1, Math.cos(a) * r1], 0.017, gold, 5, GOLDEN, 0, 0.007) } // light, in carved gold, behind the goddess
    B.box(19.42, y0 + 1.9, 0, 0.06, 2.3, 1.9, hue('#5e0f10', 0.8), PLASTER, 2); for (const s of [-1, 1]) B.box(19.38, y0 + 1.9, s * 0.95, 0.09, 2.3, 0.07, gold, GOLDEN); B.box(19.38, y0 + 3.03, 0, 0.09, 0.07, 1.97, gold, GOLDEN)
    for (let i = 0; i < 8; i++) { const z = -1.15 + i * 0.33; B.rod([18.55, y0 + 1.0, z], [18.55, y0 + 1.2, z], 0.022, hue('#d8241c'), 6); this.ball(18.55, y0 + 1.23, z, 0.022, hue('#ffc060', 9), 5, LAMP, 1.6); this.bulbs.push({ at: [18.55, y0 + 1.23, z], r: 0.35, c: hue('#ffa040', 0.9) }) }
    this.shine(18.2, 2.0, 0, '#ffa24a', 3.4, 6); this.shine(16.0, 2.6, 0, '#ffb060', 1.6, 6); for (const s of [-1, 1]) this.shine(14.2, 2.6, s * 2.8, '#ff6a3a', 1.0, 6); this.shine(13.6, 5.2, 0, '#ffd0a0', 1.4, 7); for (const s of [-1, 1]) this.shine(13.4, 5.6, s * 3, '#ffd0a0', 1.0, 6)
    // the bronze burner in front, sticks smoking in it
    const bx = 11.7, bronze = hue('#7a5a2c', 0.75)
    B.box(bx, 0.12, 0, 0.8, 0.24, 0.8, stone, PLASTER, 6); for (const q of [0.5, 2.6, 4.7]) B.rod([bx + Math.cos(q) * 0.22, 0.24, Math.sin(q) * 0.22], [bx + Math.cos(q) * 0.26, 0.55, Math.sin(q) * 0.26], 0.045, bronze, 7, METAL)
    this.turn(bx, 0.5, 0, [[0.18, 0], [0.34, 0.1], [0.38, 0.26], [0.33, 0.38], [0.4, 0.44], [0.4, 0.47]], bronze, 22, METAL); this.disc(bx, 0.93, 0, 0.36, hue('#8a8478', 0.6), 18)
    for (const s of [-1, 1]) { B.rod([bx, 0.92, s * 0.38], [bx, 1.16, s * 0.46], 0.035, bronze, 6, METAL); B.rod([bx, 1.16, s * 0.46], [bx, 1.2, s * 0.32], 0.035, bronze, 6, METAL) }
    for (let i = 0; i < 26; i++) { const q = i * 2.4, d = 0.055 * Math.sqrt(i), a = bx + Math.cos(q) * d, b = Math.sin(q) * d, h = 1.2 + this.r() * 0.16; B.rod([a, 0.92, b], [a + 0.01, h, b + 0.012], 0.006, hue('#b8321e', 0.8), 4); this.ball(a + 0.01, h, b + 0.012, 0.009, hue('#ff5a1a', 9), 4, LAMP) }
    this.shine(bx, 1.4, 0, '#ff9a50', 0.5, 3.5); for (let i = 0; i < 3; i++) this.steam.push([bx - 0.1 + i * 0.1, 1.25, -0.1 + i * 0.1, 0.9])
    // the table with the cups of sticks
    for (const s of [-1, 1]) { B.box(12.9, 0.4, s * 1.9, 0.6, 0.8, 1.3, hue('#8a1712', 0.8)); B.box(12.9, 0.81, s * 1.9, 0.68, 0.03, 1.4, hue('#c8321e', 0.7), METAL) }
    for (let j = 0; j < 4; j++) { const z = 1.5 + j * 0.27, room = this.solid; if (!j) this.solid = new Bag(); this.turn(12.8, 0.825, z, [[0.055, 0], [0.06, 0.2]], hue('#a8743a', 0.8), 12, BAMBOO); for (let i = 0; i < 16; i++) { const q = i * 2.4, d = 0.011 * Math.sqrt(i); this.solid.rod([12.8 + Math.cos(q) * d, 0.85, z + Math.sin(q) * d], [12.8 + Math.cos(q) * d * 2.4, 1.13 + this.r() * 0.05, z + Math.sin(q) * d * 2.4], 0.0045, hue('#d8b070', 0.9), 4); this.ball(12.8 + Math.cos(q) * d * 2.4, 1.15, z + Math.sin(q) * d * 2.4, 0.006, hue('#d8241c'), 4) }
      if (!j) { this.cup = this.piece(this.solid, 12.8, 0.825, z); this.solid = room } }
    for (let j = 0; j < 7; j++) { this.ball(12.85 + (j % 2) * 0.09, 0.88 + (j > 4 ? 0.08 : 0), -1.75 - (j % 5) * 0.085, 0.05, hue('#ff8a1a', 0.85), 9) } // oranges
    this.shine(9.4, 3.0, 0, '#ffe0b0', 1.5, 6); this.shine(8.0, 1.8, -0.6, '#ffd8a0', 0.8, 5)
    this.shine(12.4, 1.9, 1.7, '#ffc88a', 0.9, 4); this.shine(12.4, 1.9, -1.7, '#ffc88a', 0.7, 4)
  }
  /** Something made where it stands, then given a middle of its own so that it can move. */
  private piece(b: Bag, x: number, y: number, z: number) {
    const m = this.add(b, SOLID_V, SOLID_F)
    m.geometry.translate(-x, -y, -z); m.position.set(x, y, z); m.matrixAutoUpdate = true
    return m
  }
  /** What he can set going: the lot that falls from the cup, his incense, his noodles, and the tile that is played. */
  private loose() {
    const real = this.solid
    let b = this.solid = new Bag()
    b.box(0, 0, 0, 0.014, 0.3, 0.005, hue('#e2bd7c', 0.95)); b.box(0, 0.132, 0, 0.016, 0.04, 0.006, hue('#d8241c', 0.9))
    this.lot = this.piece(b, 0, 0, 0)
    b = this.solid = new Bag()
    for (let i = -1; i < 2; i++) { const z = 0.02 + i * 0.07; b.rod([11.38, 0.9, z * 0.5], [11.33, 1.62, z], 0.011, hue('#e8b03a', 0.95), 6); this.ball(11.33, 1.63, z, 0.022, hue('#ff6a1a', 9), 6, LAMP) }
    this.incense = this.add(b, SOLID_V, SOLID_F)
    // a plate of fried noodles, on his table by the wok
    this.bowl = new THREE.Group()
    b = this.solid = new Bag()
    this.turn(0, 0, 0, [[0.06, 0], [0.11, 0.022]], hue('#eee9dc', 0.85), 20); this.disc(0, 0.012, 0, 0.09, hue('#eee9dc', 0.85), 20)
    for (const e of [0.012, 0.028]) b.rod([0.06, 0.03, -0.11 + e], [0.2, 0.02, 0.05 + e], 0.004, hue('#d8b070', 0.8), 4)
    const dish = this.add(b, SOLID_V, SOLID_F)
    b = this.solid = new Bag()
    for (let i = 0; i < 46; i++) { const q = i * 2.4, d = 0.062 * Math.sqrt(i / 46), y = 0.02 + 0.04 * (1 - i / 46), x = Math.cos(q) * d, z = Math.sin(q) * d; b.rod([x - 0.03 * Math.sin(q), y, z + 0.03 * Math.cos(q)], [x + 0.03 * Math.sin(q + 0.5), y + 0.008, z - 0.03 * Math.cos(q + 0.5)], 0.0055, hue(i % 3 ? '#e0a83a' : '#c8862a', 0.9), 4) }
    for (let i = 0; i < 9; i++) { const q = i * 2.1, d = 0.05 * Math.sqrt((i + 1) / 9); this.ball(Math.cos(q) * d, 0.06, Math.sin(q) * d, 0.014, hue(['#4f9a2e', '#c8321e', '#f0e0b0'][i % 3], 0.85), 6, 0, 0.6) }
    this.heap = this.add(b, SOLID_V, SOLID_F)
    this.solid = real
    for (const m of [dish, this.heap]) { m.matrixAutoUpdate = true; this.bowl.add(m) }
    this.bowl.position.set(1.29, 0.736, -3.5); this.root.add(this.bowl)
    // the tile that is played: ivory with a green back, and its own picture
    const t = new Bag()
    t.box(0, -0.0045, 0, 0.027, 0.009, 0.037, hue('#1f8a5a', 0.8)); t.box(0, 0.0055, 0, 0.027, 0.011, 0.037, hue('#f0ead8', 0.85))
    const body = this.piece(t, 0, 0, 0); body.position.set(0, 0, 0)
    const f = new Bag(); f.quad([0.0125, 0.0113, -0.0175], [-0.0125, 0.0113, -0.0175], [-0.0125, 0.0113, 0.0175], [0.0125, 0.0113, 0.0175], [0, 1, 0], [1, 1, 1], 1, 1.1)
    const flat = this.paint
    const face = f.mesh(new THREE.ShaderMaterial({ uniforms: flat.uniforms, vertexShader: SIGN_V.replace('w = position;', 'w = ( modelMatrix * vec4( position, 1.0 ) ).xyz;'), fragmentShader: flat.fragmentShader }))
    this.print = face.geometry.getAttribute('uv') as THREE.BufferAttribute
    this.picture(2)
    this.tile.add(body, face); this.tile.position.set(this.to[0], 0.79, this.to[1])
    this.root.add(this.tile)
    this.reset()
  }
  private picture(i: number) {
    this.turned = i
    const at = CELLS[`tile${i}`].at, u0 = at[0] / ART.w, u1 = (at[0] + at[2]) / ART.w, v0 = 1 - (at[1] + at[3]) / ART.h, v1 = 1 - at[1] / ART.h
    this.print.setXY(0, u0, v0); this.print.setXY(1, u1, v0); this.print.setXY(2, u1, v1); this.print.setXY(3, u0, v1)
    this.print.needsUpdate = true
  }

  // -------------------------------------------------------------- what he can do here
  /** A tile off the wall, held up for him to read. */
  draw() {
    this.picture((this.turned + 1 + Math.floor(Math.random() * (TILES_.length - 1))) % TILES_.length)
    this.drawn = 0; this.slide = 9
    sound.clack(1, 2)
    return { zh: /^[o/]/.test(TILES_[this.turned]) ? '' : TILES_[this.turned], en: TILE_NAMES[this.turned] }
  }
  /** The cup shaken until one lot works its way up and drops on the table. The rattle is sound.rattle(). */
  shake() { this.shaken = 0 }
  /** Three sticks of incense in the burner, and the bowl struck once. */
  light() {
    if (!this.incense.visible) { this.incense.visible = true; this.smoke.instanceCount = this.steam.length * 8 }
    sound.softBell()
  }
  /** Fried noodles: the cook tosses them, and they are put down at his table. */
  noodles() { this.serving = 0; this.tossed = 0; this.bowl.visible = false }
  /** He strikes the drum himself: the drummer answers, and the lion jumps. */
  hitDrum() { this.strokes = 0; this.struck = 0; this.lion.perk() }
  lettuce() { return this.lion.lettuce() }
  /** The shirts set swinging from `x` along the rail. */
  brush(x = -14) {
    if (!this.quiet) for (const q of this.shirts) if (Math.abs(q.x - x) < 0.6) q.amp = Math.max(q.amp, 0.55 * (1 - Math.abs(q.x - x)))
    sound.hangers()
  }
  /** Everything as he found it. */
  reset() {
    this.shaken = this.serving = this.strokes = -1
    this.drawn = this.slide = this.tossed = this.struck = 9
    this.clock = 0
    this.lot.visible = this.incense.visible = this.bowl.visible = false
    this.cup.position.y = 0.825; this.cup.rotation.set(0, 0, 0)
    this.smoke.instanceCount = (this.steam.length - 1) * 8
    this.lion.reset()
    for (const q of this.shirts) q.amp = 0
    this.swing(0)
    for (const q of [...this.lamps, ...this.bagged]) q.stop()
    this.dangle(0)
    this.school.set(0, 0, 0, 0)
  }

  private swing(dt: number) {
    const at = this.hanging.geometry.getAttribute('position') as THREE.BufferAttribute, p = at.array as Float32Array, o = this.rest
    for (const q of this.shirts) {
      q.amp *= Math.exp(-dt * 1.1); q.late += dt * 5.5
      if (q.amp < 0.002) q.amp = 0
      const a = q.amp * Math.sin(q.late), c = Math.cos(a), s = Math.sin(a)
      for (let i = q.from; i < q.to; i++) { const y = o[i * 3 + 1] - 1.75, z = o[i * 3 + 2] + 3.3; p[i * 3 + 1] = 1.75 + y * c - z * s; p[i * 3 + 2] = -3.3 + y * s + z * c }
    }
    at.needsUpdate = true
  }

  /** A press on a lantern or a bag sets it swinging. Only what is swinging is worked out again. */
  private poke() {
    const c = this.e.camera, to = this.eye.set(this.tap.x, this.tap.y, 0.5).unproject(c).sub(c.position).normalize()
    this.tap.at = -1e9
    const hit = pick([...this.lamps, ...this.bagged], c.position, to)
    if (hit && !this.quiet) { hit.push(to.x < 0 ? -1 : 1); this.dangle(0) }
  }
  private dangle(dt: number) {
    const at = this.lanterns.geometry.getAttribute('position') as THREE.BufferAttribute, p = at.array as Float32Array
    for (const q of this.lamps) if (q.moving) { q.step(dt); q.turn(this.still0, p); at.needsUpdate = true }
    for (let i = 0; i < this.bagged.length; i++) { const q = this.bagged[i]; if (q.moving) { this.sway.setY(i, q.step(dt)); this.sway.needsUpdate = true } }
  }

  private act(dt: number, cam: THREE.Vector3, him: { x: number; z: number }) {
    const ease = THREE.MathUtils.smoothstep
    // the shirts, when he walks close along the rail
    const moving = Math.hypot(him.x - this.was.x, him.z - this.was.y) > dt * 0.3
    this.was.set(him.x, him.z)
    if (moving && him.z < -1.75 && him.x > -15.8 && him.x < -12.2 && this.shirts.every((q) => q.amp < 0.12)) this.brush(him.x)
    if (this.shirts.some((q) => q.amp > 0)) this.swing(dt)
    if (performance.now() - this.tap.at < 300) this.poke()
    this.dangle(dt)
    // mahjong: a tile goes down into the middle every few seconds, or is being held up
    if (this.drawn < 3) {
      this.drawn += dt
      const up = this.quiet ? (this.drawn < 2.6 ? 1 : 0) : ease(this.drawn, 0, 0.45) * (1 - ease(this.drawn, 2.4, 3.0))
      this.tile.position.set(7.6, 0.79 + up * 0.66, 3.95 - up * 0.55)
      this.tile.rotation.set(-up * 1.45, 0, 0); this.tile.scale.setScalar(1 + up * 4.5)
    } else {
      if ((this.clock -= dt) < 0) {
        this.clock = 2.2 + Math.random() * 2.6; this.slide = 0
        this.from = HANDS[Math.floor(Math.random() * 4)]
        this.to[0] = 7.6 + (Math.random() - 0.5) * 0.3; this.to[1] = 3.95 + (Math.random() - 0.5) * 0.3
        this.picture(Math.floor(Math.random() * TILES_.length))
      }
      const was = this.slide
      this.slide += dt
      const k = this.quiet ? 1 : ease(this.slide, 0, 0.4)
      this.tile.position.set(this.from[0] + (this.to[0] - this.from[0]) * k, 0.79 + Math.sin(k * Math.PI) * 0.09, this.from[1] + (this.to[1] - this.from[1]) * k)
      this.tile.rotation.set(0, (this.to[0] * 40) % 1, 0); this.tile.scale.setScalar(1)
      if (was < 0.4 && this.slide >= 0.4) sound.clack(0.8 / (1 + (Math.hypot(him.x - 7.6, him.z - 3.95) / 2.6) ** 2))
    }
    // the cup: shaken, one lot creeps up out of it and drops
    if (this.shaken >= 0) {
      const k = (this.shaken += dt), go = this.quiet ? 0 : 1 - ease(k, 1.3, 1.6)
      this.cup.rotation.set(Math.sin(k * 31) * 0.07 * go, 0, (0.18 + Math.sin(k * 24) * 0.14) * go)
      this.cup.position.y = 0.825 + Math.abs(Math.sin(k * 27)) * 0.03 * go
      const rise = ease(k, 0.5, 1.45), fall = ease(k, 1.45, 1.75)
      this.lot.visible = k > 0.5 || this.quiet
      this.lot.position.set(12.8 - 0.08 * fall, (0.98 + 0.2 * rise) * (1 - fall) + 0.835 * fall, 1.5 - 0.22 * fall)
      this.lot.rotation.set((Math.PI / 2) * fall, 0, 0.25 * rise * (1 - fall) + 1.1 * fall)
      if (this.quiet) { this.lot.position.set(12.72, 0.835, 1.28); this.lot.rotation.set(Math.PI / 2, 0, 1.1) }
      if (k > 1.75) this.shaken = -1
    }
    // the noodles arrive, and go down while he sits to them
    if (this.serving >= 0) {
      this.serving += dt
      if (!this.bowl.visible && this.serving > 1.8) { this.bowl.visible = true; this.heap.scale.setScalar(1); sound.plate() }
      const s = this.mine[0]
      if (this.bowl.visible && Math.hypot(him.x - s.x, him.z - s.z) < 0.35) this.heap.scale.setScalar(Math.max(0.001, this.heap.scale.x - dt / 16))
    }
    // the drum he struck
    this.struck += dt
    if (this.strokes >= 0) {
      const n = this.strokes === 0 ? -1 : Math.floor(this.strokes / 0.19), now = Math.floor((this.strokes += dt) / 0.19)
      if (now !== n && now < 4) this.lion.onBeat?.([0, 0, 1, 0][now])
      if (this.strokes > 0.74) this.strokes = -1
    }
    this.drumBody.scale.y = 1 - (this.quiet ? 0 : 0.05 * Math.max(0, Math.sin(this.struck * 34)) * Math.exp(-this.struck * 4))
    // where somebody is pointing, on the wall of goldfish
    const pointing = performance.now() - this.moved < 4000
    if (pointing) {
      const c = this.e.camera
      this.eye.set(this.mouse.x, this.mouse.y, 0.5).unproject(c).sub(c.position)
      const k = (3.99 - c.position.z) / this.eye.z
      if (k > 0) this.who.set(c.position.x + this.eye.x * k, c.position.y + this.eye.y * k, 0, 0)
    }
    this.who.z = pointing ? 1 : 0
    this.who.w = him !== cam && him.z > 0.9 ? him.x : 999
    this.tanks(dt, pointing)
  }

  /** A finger held to the glass and the fish come to it; moved quickly, and they are off. */
  private tanks(dt: number, pointing: boolean) {
    const s = this.school, c = this.e.camera, q = this.quick, fast = q.x < 9 && dt > 0 && q.distanceTo(this.mouse) > dt * 1.7
    q.copy(this.mouse)
    if (!pointing && s.z === 0 && s.w === 0) return
    let on = false, x = s.x, y = s.y
    if (pointing) {
      this.eye.set(this.mouse.x, this.mouse.y, 0.5).unproject(c).sub(c.position)
      const k = (3.5 - c.position.z) / this.eye.z; x = c.position.x + this.eye.x * k; y = c.position.y + this.eye.y * k
      on = k > 0 && x > -4.7 && x < -0.1 && y > 0.3 && y < 2.7
    }
    if (on) { const by = s.z < 0.02 ? 1 : Math.min(1, dt * 3); s.x += (x - s.x) * by; s.y += (y - s.y) * by }
    if (on && fast && !this.quiet) s.w = 1
    else s.w = s.w < 0.01 ? 0 : s.w * Math.exp(-dt * 1.3)
    const want = on && y < 1.1 ? 1 : 0
    s.z += (want - s.z) * Math.min(1, dt * 1.6)
    if (!want && s.z < 0.01) s.z = 0
  }

  /** Coils of incense: each hangs as a wide cone and burns for days. The red card carries the name of whoever paid for it. */
  private coils() {
    const B = this.solid
    for (let i = 0; i < 11; i++) {
      const z = -3.5 + (i % 6) * 1.4 + (i > 5 ? 0.7 : 0), x = i > 5 ? 16.2 : 15.6, y = 3.55 + (i % 3) * 0.12, turns = 7, seg = 22, R = 0.42, H = 0.62
      if (Math.abs(z) > 3.9) continue
      const at = (k: number): Three => { const u = k / (turns * seg), a = (k / seg) * 6.2832; return [x + Math.cos(a) * (0.03 + R * u), y - H * u, z + Math.sin(a) * (0.03 + R * u)] }
      for (let k = 0; k < turns * seg; k++) B.rod(at(k), at(k + 1), 0.011, hue('#a8823a', 0.85), 4)
      const e = at(turns * seg); this.ball(...e, 0.02, hue('#ff6a1a', 9), 5, LAMP); this.steam.push([e[0], e[1], e[2], 0.6])
      B.rod([x, y, z], [x, y + 0.4, z], 0.005, hue('#3a2a1a'), 3); B.box(x, y - 0.5, z, 0.01, 0.34, 0.1, hue('#e0241a', 0.95)); B.rod([x, y, z], [x, y - 0.34, z], 0.003, hue('#c8321e'), 3)
    }
  }

  /** A T-shirt on its hanger, edge on to the rail: body, sloping shoulders, two short sleeves. */
  private shirt(x: number, y: number, z: number, c: Three, k: number) {
    const room = this.solid, from = this.rail.v; this.solid = this.rail
    const at = (dz: number, dy: number): Three => [x + dz * 0.12 + (k - 0.5) * 0.05 * -dy, y + dy, z + dz], n: Three = [-0.98, 0, 0.2], l = 0.72 + k * 0.1, w = 0.21 + k * 0.03
    const piece = (a: Three, b: Three, d: Three, e: Three) => this.solid.quad(a, b, d, e, n, c, CLOTH, k)
    piece(at(-w, -l), at(w, -l), at(w - 0.01, -0.16), at(0.01 - w, -0.16)); piece(at(0.01 - w, -0.16), at(w - 0.01, -0.16), at(0.075, -0.075), at(-0.075, -0.075))
    for (const s of [-1, 1]) piece(at(s * (w - 0.01), -0.33), at(s * (w + 0.11), -0.32), at(s * (w + 0.10), -0.22), at(s * (w - 0.03), -0.14))
    this.solid.rod(at(0, -0.09), at(0, 0.02), 0.004, hue('#b8bcc0', 0.7), 3, METAL)
    this.solid = room; this.shirts.push({ from, to: this.rail.v, x, amp: 0, late: k * 2 })
  }
  /** Where the lane comes out: the street it crosses, a lit shop and flats above it. And the price list on the side of the tea stall. */
  private farEnd() {
    const B = this.solid, r = dice(77), x = -50, Q = (y0: number, y1: number, z0: number, z1: number, out: number, c: Three, kind: number, low?: Three) => B.quad([x + out, y0, z1], [x + out, y0, z0], [x + out, y1, z0], [x + out, y1, z1], [1, 0, 0], c, kind, 2, 0, 0, undefined, low)
    Q(0, 24, -9, 9, 0, hue('#7c7468', 0.62), TILES)
    for (let f = 0; f < 6; f++) for (let i = 0; i < 7; i++) { const z = -7.8 + i * 2.6, y = 5.0 + f * 3.0, on = r() < 0.5, warm = r() < 0.7; Q(y - 0.8, y + 0.8, z - 0.8, z + 0.8, 0.04, hue('#4a4844', 0.5), METAL); Q(y - 0.7, y + 0.7, z - 0.7, z + 0.7, 0.08, on ? hue(warm ? '#ffbe72' : '#bcdcff', 0.4 + r() * 0.4) : hue('#141a20', 0.6), on ? LAMP : METAL, on ? hue(warm ? '#c8742c' : '#5a86b8', 0.3) : undefined); B.box(x + 0.12, y, z, 0.05, 1.4, 0.06, hue('#5a5a56', 0.4)); if (r() < 0.4) B.box(x + 0.35, y - 1.15, z + 0.2, 0.5, 0.5, 0.8, hue('#b8b4a4', 0.5), COOLER, 1.6) }
    // the shop: shelves behind glass, a lit band over it, and its neighbours shut
    Q(0, 2.7, -3.4, 1.8, 0.05, hue('#fff0d2', 0.85), LAMP, hue('#c89a62', 0.45)); for (const y of [0.55, 1.0, 1.45, 1.9]) for (let i = 0; i < 20; i++) Q(y, y + 0.18 + r() * 0.16, -3.3 + i * 0.25, -3.09 + i * 0.25, 0.08, hue(['#8c2a22', '#b08a3a', '#2f5a48', '#33507a', '#8a7a62'][Math.floor(r() * 5)], 0.5), LAMP)
    for (const z of [-3.4, -0.8, 0.5, 1.8]) B.box(x + 0.14, 1.35, z, 0.08, 2.7, 0.08, hue('#3a3c3e', 0.5), METAL)
    B.box(x + 0.5, 3.15, -0.8, 1.0, 0.7, 5.6, hue('#1a1210'), METAL); Q(2.9, 3.4, -3.5, 1.9, 1.02, hue('#2fae7a', 0.8), LAMP)
    for (const z of [-6.4, 5.2]) Q(0, 2.8, z - 2.3, z + 2.3, 0.05, hue('#4a5a5e', 0.8), SHUTTER)
    B.box(x + 1.5, 6.6, 3.0, 0.16, 1.5, 2.8, hue('#1a1210'), METAL); B.box(x + 0.75, 6.6, 3.0, 1.5, 0.12, 0.12, hue('#1a1210'), METAL); this.face('mahjong', x + 1.6, 6.6, 3.0, 2.6, 1.3, 'x', 1, 2, 1.1)
    B.box(x + 1.5, 0.07, 0, 3.0, 0.14, 18, hue('#8a8680', 0.5), PLASTER, 1) // the pavement over there
    this.shine(x + 2.2, 1.8, -0.8, '#ffe2b0', 2.2, 9); this.shine(x + 2, 5.6, 3.2, '#ff7a90', 1.0, 7); this.shine(x + 3.5, 4.5, 0, '#ffd09a', 1.6, 12)
    this.bulbs.push({ at: [x + 0.8, 1.8, -0.8], r: 4.5, c: hue('#ffd9a0', 0.4) }, { at: [x + 1.8, 6.6, 3.0], r: 3.0, c: hue('#ff7aa0', 0.4) })
    // the tea stall's side wall is the first thing on the left as he comes in
    const side = -9.43
    B.box(side - 0.03, 1.66, -3.42, 0.06, 1.46, 1.18, hue('#3a2a1c', 0.6), METAL); this.face('menu', side - 0.075, 1.66, -3.42, 1.08, 1.35, 'x', -1, 1, 1.15)
    B.box(side - 0.16, 2.54, -3.42, 0.05, 0.05, 1.15, hue('#9a9a96', 0.4)); B.box(side - 0.16, 2.5, -3.42, 0.035, 0.035, 1.05, hue('#fff0d8', 7), LAMP); this.shine(side - 0.8, 2.1, -3.6, '#fff0d8', 1.5, 5); this.bulbs.push({ at: [side - 0.18, 2.5, -3.42], r: 0.7, c: hue('#fff0d8', 0.5) })
  }

  /** What fills the gaps between stalls. */
  private odds() {
    const B = this.solid, r = this.r
    for (const [x, z] of [[-10.4, 3.9], [-9.9, 4.3], [-16.0, -3.6], [-10.6, -3.9], [-4.6, -3.7], [-4.2, -4.2], [5.25, 4.2], [10.6, 3.7]]) for (let k = 0; k < 2 + Math.floor(r() * 3); k++) B.box(x + r() * 0.08, 0.19 + k * 0.37, z, 0.52, 0.36, 0.42, hue(['#a3835a', '#8a6a42', '#c8bfa8', '#4a6a8a'][Math.floor(r() * 4)], 0.75), CARTON, r() * 5)
    // a rail of shirts, and a table of small things for sale
    B.rod([-15.6, 1.75, -3.3], [-12.4, 1.75, -3.3], 0.016, hue('#9a9ea0', 0.7), 5, METAL); for (const x of [-15.6, -12.4]) B.rod([x, 0, -3.3], [x, 1.75, -3.3], 0.016, hue('#9a9ea0', 0.7), 5, METAL)
    for (let i = 0; i < 17; i++) { const x = -15.4 + i * 0.175, c = hue(['#9c2c26', '#c4beae', '#2f4a78', '#b88a3a', '#3a6e54', '#a65a78', '#26282c'][Math.floor(r() * 7)], 0.7); this.shirt(x, 1.75, -3.3, c, r()) }
    this.canopy(-15.8, -12.2, -1, 4.8, 2.72, 2.75, '#2a7a4a'); this.tubeLamp(-14, 2.24, -3.3, 2.2); this.shine(-14, 1.9, -2.9, '#fff0dc', 1.7, 6)
    B.box(-2.4, 0.42, -3.5, 3.4, 0.84, 0.9, hue('#a81e2e', 0.8), CLOTH, 0.3); this.canopy(-4.2, -0.6, -1, 4.8, 2.72, 2.75, '#c87a1e'); this.tubeLamp(-2.4, 2.24, -3.3, 2.2, '#ffe8c4'); this.shine(-2.4, 1.8, -2.9, '#ffe2b4', 1.7, 6)
    for (let i = 0; i < 46; i++) { const x = -3.95 + (i % 16) * 0.206, z = -3.12 - Math.floor(i / 16) * 0.25, c = hue(['#e8b030', '#c8281e', '#2a8a6a', '#3a6ac8', '#e8e2d2', '#8a3aa8'][Math.floor(r() * 6)], 0.85), k = Math.floor(r() * 3); if (k === 0) this.ball(x, 0.9, z, 0.05, c, 8, METAL); else if (k === 1) this.turn(x, 0.85, z, [[0.045, 0], [0.06, 0.05], [0.02, 0.13], [0.03, 0.17]], c, 9, METAL); else B.box(x, 0.88, z, 0.1, 0.07, 0.08, c, GOLDEN) }
    for (let i = 0; i < 9; i++) { const x = -3.9 + i * 0.38; B.rod([x, 2.3, -3.0], [x, 1.95, -3.0], 0.003, hue('#a8281e'), 3); this.ball(x, 1.9, -3.0, 0.045, hue(['#c8281e', '#e8b030'][i % 2], 0.9), 8, METAL); B.rod([x, 1.86, -3.0], [x, 1.7, -3.0], 0.014, hue('#c8281e', 0.8), 4, 0, 0, 0.022) } // knots and charms
    B.quad([-4.1, 0.95, -5.3], [-0.7, 0.95, -5.3], [-0.7, 2.6, -5.3], [-4.1, 2.6, -5.3], [0, 0, 1], hue('#c8a878'), GOODS, 12, 0.7, 1)
    void AWNING
  }

  // -------------------------------------------------------------- light and air
  private floor() {
    const b = new Bag()
    b.quad([-60, 0, DEEP], [24, 0, DEEP], [24, 0, -DEEP], [-60, 0, -DEEP], [0, 1, 0], [1, 1, 1])
    const m = b.mesh(new THREE.ShaderMaterial({ uniforms: { ...this.box, uMirror: this.e.mirrorTex }, vertexShader: FLAT_V, fragmentShader: LANE_F }))
    this.root.add(m); this.e.floor.push(m)
  }
  private sky() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(300, 20, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 q; void main() { q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec3 q; void main() { vec3 d = normalize( q ); gl_FragColor = vec4( mix( vec3( 0.060, 0.036, 0.044 ), vec3( 0.016, 0.014, 0.028 ), smoothstep( -0.02, 0.5, d.y ) ), 1.0 ); }' }))
    m.renderOrder = -1; m.frustumCulled = false
    this.root.add(m)
  }
  private many(n: number, set: (i: number) => { at: Three; more: [number, number, number, number]; c: Three }, v: string, f: string, blending: THREE.Blending, order: number) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 3), b = new Float32Array(n * 4), c = new Float32Array(n * 3)
    g.index = q.index; g.setAttribute('position', q.attributes.position)
    for (let i = 0; i < n; i++) { const s = set(i); a.set(s.at, i * 3); b.set(s.more, i * 4); c.set(s.c, i * 3) }
    g.setAttribute('at', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('more', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = n
    const head = 'varying vec2 u; varying vec3 c, w; varying vec4 m;'
    const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...this.box, fire: this.fire, who: { value: this.who }, school: { value: this.school } }, vertexShader: `attribute vec3 at, tint; attribute vec4 more; ${head} uniform float t; uniform vec4 who, school; void main() { vec3 rx = vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ), ry = vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] ); u = position.xy * 2.0; c = tint; m = more; ${v} gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`, fragmentShader: `${head} ${f}`, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide }))
    o.frustumCulled = false; o.renderOrder = order
    this.root.add(o)
    return o
  }
  private cards() {
    const H = this.bulbs, S = this.steam, n = 8
    S.push([11.33, 1.65, 0.02, 0.5]) // over his incense: the last, so it can be left out until it is lit
    this.many(H.length, (i) => ({ at: H[i].at, more: [H[i].r, 0, 0, 0], c: H[i].c }),
      'float d = distance( at, cameraPosition ); m.y = smoothstep( 0.6, 3.0, d ) * exp( -d * 0.02 ); w = at + normalize( cameraPosition - at ) * min( 0.12, d * 0.4 ) + ( rx * position.x + ry * position.y ) * more.x * 2.0;',
      'void main() { float r = length( u ), k = pow( max( 1.0 - r, 0.0 ), 2.6 ); gl_FragColor = vec4( c * k * m.y * 0.34, 1.0 ); }', THREE.AdditiveBlending, 7)
    const smoke = this.many(S.length * n, (i) => { const p = S[Math.floor(i / n)]; return { at: [p[0], p[1], p[2]], more: [(i % n) / n, p[3], i * 1.7, 0], c: [1, 1, 1] } },
      'float l = fract( t * 0.15 + more.x ); m = vec4( l, more.yz, 0.0 ); vec3 q = at + vec3( sin( l * 5.0 + more.z ) * 0.16 * l + l * l * 0.3, l * 1.9, cos( l * 4.0 + more.z ) * 0.12 * l ) * more.y; w = q + ( rx * position.x + ry * position.y ) * ( 0.16 + l * 0.95 ) * more.y;',
      `${LIGHT} ${NOISE} void main() { float r = length( u ); float a = smoothstep( 1.0, 0.1, r ) * ( ns( u * 1.6 + vec2( m.z, m.z * 0.3 - t * 0.3 ) ) * 0.7 + ns( u * 3.6 + m.z - t * 0.2 ) * 0.3 ); a *= smoothstep( 0.0, 0.1, m.x ) * pow( 1.0 - m.x, 1.5 ) * 0.34; gl_FragColor = vec4( lit( w ) * 0.42 + 0.02, a ); }`, THREE.NormalBlending, 8)
    this.smoke = smoke.geometry as THREE.InstancedBufferGeometry
    // the fire under the wok, that leaps when he tosses it
    this.many(3, (i) => ({ at: [4.5, [1.1, 1.32, 1.3][i], -4.6 + i * 0.03], more: [i, [0.5, 0.75, 0.6][i], i * 3.1, 0], c: [1, 1, 1] }),
      'w = at + vec3( rx.x, 0.0, rx.z ) * position.x * more.y * 1.1 + vec3( 0.0, ( position.y + 0.5 ) * more.y * ( more.x < 0.5 ? 0.55 : 1.9 ), 0.0 );',
      `uniform float t, fire; ${NOISE} void main() { float y = u.y * 0.5 + 0.5, big = m.x < 0.5 ? 0.75 : fire; float sway = ( ns( vec2( y * 2.6 - t * 3.4, m.z ) ) - 0.5 ) * y * 1.5; float x = abs( u.x + sway ), tongue = ns( vec2( u.x * 3.2 + m.z, y * 2.2 - t * 5.2 ) ) * 0.7 + ns( vec2( u.x * 7.0, y * 5.0 - t * 8.0 ) + m.z ) * 0.3;
        float body = smoothstep( 0.0, 0.32, ( 1.0 - y ) * big * 1.25 + tongue * 0.55 * big - x * 0.75 - y * 0.42 - 0.16 ) * smoothstep( 1.0, 0.72, abs( u.x ) ) * smoothstep( 0.0, 0.08, y ) * smoothstep( 1.0, 0.8, y ); body *= step( 0.03, big );
        vec3 a = mix( vec3( 1.0, 0.16, 0.02 ), vec3( 1.0, 0.62, 0.16 ), body ); a = mix( a, vec3( 0.25, 0.45, 1.0 ), smoothstep( 0.16, 0.0, y ) * 0.7 ); gl_FragColor = vec4( a * body * body * 2.6, 1.0 ); }`, THREE.AdditiveBlending, 9)
    // tea falling from one pot to the other
    this.many(1, () => ({ at: [-7.86 + 0.1, 1.42, -3.36], more: [0, 0, 0, 0], c: hue('#a85a24') }),
      'w = at + rx * position.x * 0.02 * ( 1.0 + 0.3 * sin( t * 20.0 + position.y * 9.0 ) ) + vec3( 0.0, position.y * 0.46, 0.0 );',
      `${LIGHT} void main() { float e = 1.0 - u.x * u.x; gl_FragColor = vec4( c * ( lit( w ) + 0.05 ) * ( 0.6 + 0.8 * pow( e, 3.0 ) + 0.4 * step( 0.8, fract( u.y * 3.0 + t * 5.0 ) ) ), 0.92 * smoothstep( 0.0, 0.3, e ) ); }`, THREE.NormalBlending, 6)
  }
  /** Bags of water with a fish or two in each; and the fish in the tanks, which are the ones with a minus sign. */
  private bags() {
    const H = this.hung
    const hung = this.many(H.length, (i) => ({ at: [H[i][0], H[i][1], H[i][2]], more: [H[i][3], 0, 0, 0], c: H[i][3] < 0 || this.r() < 0.8 ? hue(['#ff5a10', '#ff7a1a', '#ff3a14'][i % 3]) : [[0.05, 0.05, 0.06], [0.9, 0.86, 0.8]][i % 2] as Three }),
      'float s = more.x < 0.0 ? 0.12 : 0.36; vec3 q = at; if ( more.x < 0.0 ) q.x += sin( t * ( 0.25 - 0.2 * more.x ) + more.x * 40.0 ) * 0.35; m.y = more.x < 0.0 ? sign( cos( t * ( 0.25 - 0.2 * more.x ) + more.x * 40.0 ) ) : 1.0; q.x += more.x < 0.0 ? 0.0 : sin( t * 0.7 + more.x * 30.0 ) * 0.004; q.x += sin( more.y ) * 0.4 * ( 0.37 - position.y ); if ( more.x < 0.0 && school.z + school.w > 0.0 ) { float mid = -2.4 + 1.45 * floor( ( at.x + 2.4 ) / 1.45 + 0.5 ), jit = fract( more.x * 17.3 ) - 0.5, come = school.z * ( 1.0 - school.w ) * ( 1.0 - smoothstep( 0.7, 1.3, abs( mid - school.x ) ) ), off = school.w * ( 1.0 - smoothstep( 0.6, 1.6, distance( q.xy, school.xy ) ) ), side = q.x > school.x ? 1.0 : -1.0; q.x = mix( q.x, school.x + jit * 0.3, come * 0.9 ); q.y = mix( q.y, clamp( school.y, 0.5, 0.74 ) + fract( more.x * 7.7 ) * 0.1 - 0.05, come * 0.8 ); q.x = clamp( q.x + side * off * 0.55, mid - 0.56, mid + 0.56 ); q.y -= off * 0.06; if ( come > 0.35 && abs( school.x - q.x ) > 0.04 ) m.y = school.x > q.x ? 1.0 : -1.0; if ( off > 0.2 ) m.y = side; } if ( more.x >= 0.0 ) { float by = who.z > 0.5 ? 1.0 - smoothstep( 0.45, 0.8, distance( at.xy, who.xy ) ) : 0.0, to = who.x; if ( by <= 0.0 ) { by = 1.0 - smoothstep( 0.9, 1.3, abs( who.w - at.x ) ); to = who.w; } m.z = to > at.x ? 1.0 : -1.0; if ( school.w > 0.35 ) m.z = -m.z; m.w = by; } w = q + vec3( position.x * s, position.y * s * ( more.x < 0.0 ? 0.7 : 1.12 ), 0.0 ); u.x = -u.x;',
      `${LIGHT} ${NOISE}
      // one goldfish, looking left or right, about one unit long
      vec4 swim( vec2 p, float beat ) { float tail = smoothstep( 0.1, 0.9, p.x ); p.y += sin( t * 6.0 + beat - p.x * 4.0 ) * 0.10 * tail; float body = length( vec2( p.x + 0.12, p.y * 1.9 ) ) - 0.36, fan = max( abs( p.y ) - ( p.x - 0.12 ) * 0.85, max( p.x - 0.72 - 0.10 * cos( p.y * 14.0 ), 0.12 - p.x ) ), fin = max( abs( p.x + 0.05 ) - 0.16, abs( p.y - 0.26 ) - 0.08 ); float a = smoothstep( 0.04, -0.02, body ), b = smoothstep( 0.04, -0.03, min( fan, fin ) ) * 0.62; vec3 q = c * ( 1.0 + 0.7 * smoothstep( 0.2, -0.1, p.y ) ) + vec3( 0.5, 0.3, 0.1 ) * smoothstep( 0.10, 0.0, abs( p.y + 0.06 ) ) * a * 0.4; q = mix( q, vec3( 0.0 ), smoothstep( 0.055, 0.03, length( p - vec2( -0.34, -0.05 ) ) ) ); return vec4( q, max( a, b ) ); }
      void main() {
        if ( m.x < 0.0 ) { vec4 f = swim( vec2( u.x * m.y, -u.y ), m.x * 50.0 ); gl_FragColor = vec4( f.rgb * 1.1, f.a ); return; }
        // the bag: round at the bottom, gathered to a knot at the top, water two thirds of the way up
        float y = u.y, wide = y < 0.35 ? sqrt( max( 0.0, 1.0 - pow( max( 0.0, -y - 0.35 ) / 0.62, 2.0 ) ) ) * 0.80 : mix( 0.80, 0.07, smoothstep( 0.35, 0.74, y ) ); if ( y > 0.8 ) wide = 0.07 + ( y - 0.8 ) * 1.1;
        float e = abs( u.x ) / max( wide, 0.001 ); if ( e > 1.0 || y < -0.97 ) discard;
        float water = step( y, 0.24 + 0.012 * sin( t * 1.6 + m.x * 40.0 + u.x * 4.0 ) ); vec3 l = lit( w + vec3( 0.0, 0.0, -0.4 ) );
        vec3 a = mix( vec3( 0.55, 0.62, 0.64 ), vec3( 0.42, 0.78, 0.82 ), water ) * l * 0.34; float alpha = mix( 0.16, 0.42, water );
        float s = m.x * 60.0, go = sin( t * 0.33 + s ), dir = cos( t * 0.33 + s ) > 0.0 ? -1.0 : 1.0; if ( m.w > 0.05 ) { dir = m.z; go = mix( go, -0.8 * m.z, m.w ); } vec4 f = swim( ( u - vec2( go * 0.26, -0.28 + 0.10 * sin( t * 0.5 + s ) ) ) * vec2( dir, -1.0 ) / 0.52, s ); float in_ = f.a * water; a = mix( a, f.rgb * ( l * 0.75 + 0.12 ), in_ ); alpha = max( alpha, in_ );
        if ( fract( s * 0.37 ) > 0.45 ) { go = sin( t * 0.27 + s * 2.0 ); dir = cos( t * 0.27 + s * 2.0 ) > 0.0 ? -1.0 : 1.0; if ( m.w > 0.05 ) { dir = m.z; go = mix( go, -0.55 * m.z, m.w ); } f = swim( ( u - vec2( go * 0.24, -0.62 + 0.06 * sin( t * 0.4 + s ) ) ) * vec2( dir, -1.0 ) / 0.40, s + 2.0 ); in_ = f.a * water; a = mix( a, f.rgb * ( l * 0.65 + 0.10 ), in_ ); alpha = max( alpha, in_ ); }
        float shine = smoothstep( 0.10, 0.0, abs( u.x / max( wide, 0.05 ) + 0.62 ) ) * smoothstep( -0.8, -0.2, y ) * 0.8 + smoothstep( 0.86, 1.0, e ) * 0.55 + smoothstep( 0.02, 0.0, abs( y - 0.24 ) ) * 0.5; a += l * shine * 0.42; alpha = max( alpha, min( shine, 0.8 ) );
        if ( y > 0.70 && y < 0.80 ) { a = vec3( 0.8, 0.08, 0.05 ) * l; alpha = 1.0; }
        gl_FragColor = vec4( a, alpha );
      }`, THREE.NormalBlending, 5)
    this.sway = (hung.geometry as THREE.InstancedBufferGeometry).getAttribute('more') as THREE.InstancedBufferAttribute
    this.bagged = H.filter((h) => h[3] >= 0).map((h) => new Hung(h[0], h[1], h[2], 0.16, 0.24))
  }

  private dance() {
    const l = this.lion = new Lion(this.box)
    l.shadow()
    l.root.position.set(9.55, 0, 0.12)
    l.step(0.01)
    this.drumBody = l.drum(10.5, -2.75)
    this.root.add(l.root, this.drumBody)
  }

  /** A wok in full flame: quiet, then he tosses it. */
  /** `him`: where he stands. Without it the camera, which is close behind him, has to do. */
  step(dt: number, cam: THREE.Vector3, him: { x: number; z: number } = cam) {
    const now = performance.now()
    if (beenAway(this.seen, now)) this.reset()
    this.seen = now
    this.t.value += dt
    this.lion.step(dt, him, him === cam ? 5.5 : 3.6)
    this.act(dt, cam, him)
    const t = this.t.value, k = (t % 5.6) / 5.6
    let up = Math.max(0, 1 - Math.abs(k - 0.12) / 0.10) + 0.8 * Math.max(0, 1 - Math.abs(k - 0.34) / 0.08)
    // each toss is heard by whoever is near, and his own order gets a great flare of its own
    if (up > 0.5 && this.flame <= 0.5) sound.wokToss(1 / (1 + (Math.hypot(him.x - 4.6, him.z + 4.6) / 3.2) ** 2))
    this.flame = up
    this.tossed += dt
    if (this.tossed < 1.8 && !this.quiet) up = Math.max(up, Math.abs(Math.sin(this.tossed * 5.2)))
    this.fire.value = 0.22 + 0.78 * up + 0.06 * Math.sin(t * 17)
    this.flare.intensity = 5 + 34 * up + Math.sin(t * 23) * 1.5
    let near = STOPS[0]
    for (const s of STOPS) if (Math.abs(s.x - cam.x) < Math.abs(near.x - cam.x)) near = s
    this.lamp.position.x += (near.x - this.lamp.position.x) * Math.min(1, dt * 3)
    this.lamp.position.z += ((near.z ? Math.sign(near.z) * 2.5 : 0) - this.lamp.position.z) * Math.min(1, dt * 3)
    this.lamp.position.y = 2.3
  }
}
