import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { DAYLIGHT, NOISE, sky } from './light'
import { moments, type Hand, type Moment } from './hand'
import { among } from '../aside'
import { load } from '../net'

/** A card table on the waterfront, in front of PokerSim's wall. The hands dealt on it are ones the simulator recorded. */

/** near the promenade, its open side towards the visitor, with the wall behind it */
export const TABLE = { x: -125.9, z: 162.7, turn: -0.807 }
/** where the players sit: the angle round the table, 0 towards the visitor */
export const SEATS = [-1.72, Math.PI, 1.72].map((a) => ({ a, r: 1.34 }))
const WHO = ['The Rock', 'The Maniac', 'The Fish']
/** where a visitor sits who plays along: the open side */
const YOURS = { a: 0, r: 1.34 }
const TOP = 0.76, CARD = [0.128, 0.18], CHIP = [0.026, 0.0085]
/** from the table's own frame to the city's */
export const out = (x: number, z: number): [number, number] => { const c = Math.cos(TABLE.turn), s = Math.sin(TABLE.turn); return [TABLE.x + x * c + z * s, TABLE.z - x * s + z * c] }

const VERT = `attribute vec3 tint; varying vec3 w, n, c; varying vec2 q;
  void main() { vec4 p = vec4( position, 1.0 ); vec3 m = normal; c = vec3( 1.0 );
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; m = mat3( instanceMatrix ) * m;
  #endif
  #ifdef USE_INSTANCING_COLOR
    c = instanceColor;
  #endif
  #ifdef TINTED
    c = tint;
  #endif
  q = uv; w = ( modelMatrix * p ).xyz; n = mat3( modelMatrix ) * m; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = `varying vec3 w, n, c; varying vec2 q; uniform sampler2D map; uniform vec3 uBulb; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ), a = c; if ( dot( N, E ) < 0.0 ) N = -N; float gloss = 0.05;
  #ifdef MAP
    vec4 m = texture2D( map, q ); if ( m.a < 0.5 ) discard; a = m.rgb * m.rgb;
  #endif
  #ifdef CHIP
    float r = length( q - 0.5 ), ang = atan( w.x, w.z ); if ( abs( N.y ) < 0.5 ) a = mix( a, vec3( 0.75 ), step( 0.5, fract( q.x * 6.0 ) ) * 0.85 ); else a = mix( a, vec3( 0.75 ), step( 0.34, r ) * step( 0.5, fract( atan( q.y - 0.5, q.x - 0.5 ) / 6.2832 * 6.0 ) ) * 0.85 );
  #endif
  // the lamp over the table
  vec3 l = uBulb - w; float d = length( l ); l /= d; vec3 lamp = vec3( 1.0, 0.84, 0.62 ) * smoothstep( 0.1, 0.5, uDusk ) * 1.45 / ( 1.0 + d * d * 0.9 ), H = normalize( l + E );
  vec3 o = a * ( light( w, N ) + lamp * max( dot( N, l ), 0.0 ) ) + lamp * pow( max( dot( N, H ), 0.0 ), 60.0 ) * gloss;
  #ifdef GLOW
    o = mix( vec3( 0.6 ) * light( w, N ), vec3( 5.2, 3.7, 2.1 ), smoothstep( 0.1, 0.5, uDusk ) );
  #endif
  gl_FragColor = vec4( air( o, w ), 1.0 ); }`

const RED = '#b3261e', INK = '#17191d'
/** all fifty-two faces and a back, on one sheet */
function sheet() {
  const c = document.createElement('canvas'), W = 128, H = 180; c.width = W * 13; c.height = H * 5; const g = c.getContext('2d')!
  const card = (x: number, y: number) => { g.beginPath(); g.roundRect(x + 2, y + 2, W - 4, H - 4, 12); g.fill() }
  ;['s', 'h', 'd', 'c'].forEach((s, j) => [...'23456789TJQKA'].forEach((r, i) => {
    const x = i * W, y = j * H; g.fillStyle = '#fbfaf6'; card(x, y); g.fillStyle = s === 'h' || s === 'd' ? RED : INK; g.textAlign = 'center'
    g.font = '700 74px "StationSans", sans-serif'; g.fillText(r === 'T' ? '10' : r, x + W / 2, y + 74); suit(g, s, x + W / 2, y + 126, 34)
  }))
  g.fillStyle = '#fbfaf6'; card(0, 4 * H); g.fillStyle = '#1b3a6b'; g.beginPath(); g.roundRect(9, 4 * H + 9, W - 18, H - 18, 7); g.fill()
  g.strokeStyle = '#8fb0df'; g.lineWidth = 2; g.save(); g.clip(); for (let k = -H; k < W + H; k += 14) { g.beginPath(); g.moveTo(k, 4 * H); g.lineTo(k + H, 5 * H); g.moveTo(k + H, 4 * H); g.lineTo(k, 5 * H); g.stroke() } g.restore()
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t
}
/** drawn, so that every machine shows the same four */
function suit(g: CanvasRenderingContext2D, s: string, x: number, y: number, r: number) {
  g.beginPath()
  if (s === 'd') { g.moveTo(x, y - r); g.lineTo(x + r * 0.78, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.78, y) }
  else if (s === 'c') { for (const [a, b] of [[0, -0.48], [-0.5, 0.18], [0.5, 0.18]]) { g.moveTo(x + a * r + r * 0.44, y + b * r); g.arc(x + a * r, y + b * r, r * 0.44, 0, 6.2832) } g.moveTo(x, y - r * 0.2); g.lineTo(x + r * 0.32, y + r); g.lineTo(x - r * 0.32, y + r) }
  else { const k = s === 'h' ? 1 : -1, m = y + (s === 'h' ? 0 : -r * 0.12); g.moveTo(x, m + k * r); g.bezierCurveTo(x - r * 1.5, m - k * r * 0.1, x - r * 0.8, m - k * r * 1.25, x, m - k * r * 0.45); g.bezierCurveTo(x + r * 0.8, m - k * r * 1.25, x + r * 1.5, m - k * r * 0.1, x, m + k * r); if (s === 's') { g.moveTo(x, y); g.lineTo(x + r * 0.32, y + r); g.lineTo(x - r * 0.32, y + r) } }
  g.closePath(); g.fill()
}
function felt() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!, m = 512
  const d = g.createRadialGradient(m, m, 60, m, m, 512); d.addColorStop(0, '#2f8f6c'); d.addColorStop(1, '#1d6b50'); g.fillStyle = d; g.fillRect(0, 0, 1024, 1024)
  const px = g.getImageData(0, 0, 1024, 1024); for (let i = 0; i < px.data.length; i += 4) { const k = (Math.random() - 0.5) * 16; for (let j = 0; j < 3; j++) px.data[i + j] += k } g.putImageData(px, 0, 0)
  g.strokeStyle = 'rgba(240,226,170,.55)'; g.lineWidth = 5; g.beginPath(); g.arc(m, m, 372, 0, 6.2832); g.stroke()
  g.fillStyle = 'rgba(240,226,170,.62)'; g.textAlign = 'center'; g.font = '700 58px "StationSans", sans-serif'; g.fillText('PokerSim', m, m + 262)
  // the three keep their seats from hand to hand, though the deal moves round
  g.font = '700 40px "StationSans", sans-serif'; g.textBaseline = 'middle'
  WHO.forEach((name, i) => { const a = SEATS[i].a, r = 438; g.save(); g.translate(m + Math.sin(a) * r, m + Math.cos(a) * r); if (i !== 1) g.rotate(i ? Math.PI / 2 - 0.15 : -Math.PI / 2 + 0.15); g.fillText(name, 0, 0); g.restore() })
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t
}
const tinted = (g: THREE.BufferGeometry, c: string) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('tint', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g }
const WORTH: [number, string][] = [[100, '#15171b'], [25, '#1c7a45'], [5, '#b02a20'], [1, '#c9c6ba']]

interface Card { m: THREE.Mesh; to: THREE.Vector3; turn: number; flip: number; aim: number; wait: number; face: THREE.BufferGeometry; id: string }
interface Pile { at: THREE.Vector3; to: THREE.Vector3; n: number }

export class CardTable {
  root = new THREE.Group()
  hands: Hand[] = []
  hand = -1
  /** a visitor is playing: what happens next comes from play(), not from a record */
  live = false
  /** no sliding and turning for those who asked for less movement */
  calm = false
  private near = 0
  private names: string[] = []
  private board: string[] = []
  private show: Record<string, string[]> = {}
  now: Moment | null = null
  onMoment: ((m: Moment) => void) | null = null
  onCard: (() => void) | null = null
  onChips: (() => void) | null = null
  private list: Moment[] = []
  private i = 0
  private left = 0
  private uni = { ...sky, map: { value: null as THREE.Texture | null }, uBulb: { value: new THREE.Vector3() } }
  private cards: Card[] = []
  private faces!: THREE.ShaderMaterial
  private chips!: THREE.InstancedMesh
  private piles: Pile[] = []
  private paint(defines: Record<string, string>, map: THREE.Texture | null = null) { return new THREE.ShaderMaterial({ defines, uniforms: { ...this.uni, map: { value: map } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }) }
  constructor(y: number) {
    const g = this.root; g.position.set(TABLE.x, y, TABLE.z); g.rotation.y = TABLE.turn
    const wood = '#4a2415', dark = '#1c1d20', leather = '#5b1f17', parts: THREE.BufferGeometry[] = []
    const add = (q: THREE.BufferGeometry, c: string, x = 0, h = 0, z = 0) => parts.push(tinted(q.translate(x, h, z), c))
    add(new THREE.TorusGeometry(0.93, 0.055, 12, 72).rotateX(Math.PI / 2).scale(1, 0.8, 1), leather, 0, TOP, 0); add(new THREE.CylinderGeometry(0.95, 0.86, 0.09, 64, 1, true), wood, 0, TOP - 0.06, 0)
    add(new THREE.CylinderGeometry(0.07, 0.10, 0.62, 20), dark, 0, 0.36, 0); add(new THREE.CylinderGeometry(0.36, 0.42, 0.05, 32), dark, 0, 0.025, 0)
    for (const { a, r } of SEATS) { const x = Math.sin(a) * r, z = Math.cos(a) * r; add(new THREE.CylinderGeometry(0.21, 0.20, 0.07, 28), leather, x, 0.415, z); add(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 12), dark, x, 0.2, z); add(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 28), dark, x, 0.015, z) }
    // a lamp that leans over the table
    const post = new THREE.CatmullRomCurve3([[-1.15, 0, -1.55], [-1.15, 1.5, -1.55], [-1.02, 2.25, -1.36], [-0.5, 2.56, -0.7], [0, 2.44, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number]))))
    add(new THREE.TubeGeometry(post, 40, 0.022, 8), dark); add(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 28), dark, -1.15, 0.02, -1.55); add(new THREE.CylinderGeometry(0.06, 0.30, 0.20, 32, 1, true), dark, 0, 2.33, 0)
    g.add(new THREE.Mesh(mergeGeometries(parts), this.paint({ TINTED: '' })))
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12).translate(0, 2.27, 0), this.paint({ GLOW: '' })); g.add(bulb)
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.92, 72).rotateX(-Math.PI / 2).translate(0, TOP, 0), this.paint({ MAP: '' }, felt())); g.add(top)
    g.updateMatrixWorld(); this.uni.uBulb.value.set(0, 2.2, 0).applyMatrix4(g.matrixWorld)
    const under = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 q; void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, 0.6 * smoothstep( 1.0, 0.2, length( q ) ) ); }' }))
    under.position.y = 0.012; under.renderOrder = 2; g.add(under)
    this.faces = this.paint({ MAP: '' }, sheet())
    this.chips = new THREE.InstancedMesh(new THREE.CylinderGeometry(CHIP[0], CHIP[0], CHIP[1] * 0.9, 20), this.paint({ CHIP: '' }), 420); this.chips.count = 0; this.chips.frustumCulled = false; g.add(this.chips)
    for (let k = 0; k < 420; k++) this.chips.setColorAt(k, C.set('#fff'))
  }
  async open() { if (!this.hands.length) this.hands = await load('/demos/pokersim/hands.json').then((r) => r.json()) }
  /** which face, or the back: a thin card with the two sides on it */
  private side(id: string) {
    const col = id ? '23456789TJQKA'.indexOf(id[0]) : 0, row = id ? 'shdc'.indexOf(id[1]) : 4, uv = (c: number, r: number) => (q: THREE.BufferGeometry) => { const a = q.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) a.setXY(i, (c + a.getX(i)) / 13, 1 - (r + 1 - a.getY(i)) / 5); return q }
    const up = uv(col, row)(new THREE.PlaneGeometry(CARD[0], CARD[1]).rotateX(-Math.PI / 2)), down = uv(0, 4)(new THREE.PlaneGeometry(CARD[0], CARD[1]).rotateX(-Math.PI / 2).rotateZ(Math.PI)).translate(0, -0.0012, 0)
    return mergeGeometries([up, down])
  }
  private put(id: string, x: number, z: number, turn: number, up: boolean, wait: number) {
    const face = this.side(id), m = new THREE.Mesh(face, this.faces); m.position.set(0.32, TOP + 0.03, -0.62); m.visible = false; this.root.add(m)
    const c = { m, to: new THREE.Vector3(x, TOP + 0.004, z), turn, flip: Math.PI, aim: up ? 0 : Math.PI, wait, face, id }; this.cards.push(c); return c
  }
  private hole: Card[][] = []
  private laid = 0
  deal(n = (this.hand + 1) % this.hands.length) {
    this.hand = n; const h = this.hands[n]; this.live = false; this.board = h.board; this.show = h.show
    this.lay(h.names, h.stacks, h.show, ''); this.list = moments(h); this.i = -1; this.left = 0
  }
  /** Cards for a hand that a visitor plays in: only his own are known. */
  sit(names: string[], stacks: number[], cards: string[]) { this.live = true; this.board = []; this.show = {}; this.now = null; this.lay(names, stacks, { [names.find((n) => !WHO.includes(n)) ?? '']: cards }, 'up') }
  /** The next thing that happens in that hand. The bots' cards come with the showdown, if there is one. */
  play(m: Moment, board: string[], show: Record<string, string[]>) { if (!this.live) return; this.board = board; this.show = show; this.go(m) }
  /** The visitor has got up: on with the recorded hands. */
  rise() { if (this.live && this.hands.length) this.deal() }
  private lay(names: string[], stacks: number[], known: Record<string, string[]>, mine: '' | 'up') {
    for (const c of this.cards) { this.root.remove(c.m); c.face.dispose() } this.cards = []; this.laid = 0; this.names = names
    this.hole = names.map((name, i) => { const { a } = this.seat(i), s = Math.sin(a), c = Math.cos(a); return [0, 1].map((k) => this.put(known[name]?.[k] ?? '', s * 0.60 + c * (k - 0.5) * 0.14, c * 0.60 - s * (k - 0.5) * 0.14, a + (k - 0.5) * -0.12, !!mine && !!known[name], 0.15 + k * 0.33 + i * 0.11)) })
    // stacks first, then what is bet, then the pot
    this.piles = [...names.map((_, i) => this.pile(i, 0.60, 0.42)), ...names.map((_, i) => this.pile(i, 0.40, 0)), { at: new THREE.Vector3(0, TOP, -0.17), to: new THREE.Vector3(0, TOP, -0.17), n: 0 }]
    this.piles.forEach((p, i) => { if (i < names.length) p.n = stacks[i] })
  }
  private seat(i: number) { return SEATS[WHO.indexOf(this.names[i])] ?? YOURS }
  private pile(i: number, r: number, off: number): Pile { const { a } = this.seat(i), p = new THREE.Vector3(Math.sin(a + off) * r, TOP, Math.cos(a + off) * r); return { at: p.clone(), to: p, n: 0 } }
  playing = false
  private watched = false
  step(dt: number) {
    if (!this.playing || (!this.live && !this.list.length)) { if (this.watched) { this.watched = false; among.see = null } return }
    this.watched = true
    this.near = this.calm ? Number(this.live) : this.near + (Number(this.live) - this.near) * Math.min(1, dt * 3)
    for (const c of this.cards) {
      if ((c.wait -= dt) > 0) continue
      if (!c.m.visible) { c.m.visible = true; this.onCard?.() }
      const e = this.calm ? 1 : Math.min(1, dt * 8), far = c.m.position.distanceTo(c.to); c.m.position.lerp(c.to, e); c.m.rotation.y += (c.turn - c.m.rotation.y) * e
      if (far < 0.12) c.flip += (c.aim - c.flip) * (this.calm ? 1 : Math.min(1, dt * 7))
      c.m.rotation.order = 'YXZ'; c.m.rotation.z = c.flip; c.m.position.y = Math.max(c.m.position.y, TOP + 0.004 + Math.abs(Math.sin(c.flip)) * CARD[0] * 0.5)
    }
    for (const p of this.piles) p.at.lerp(p.to, this.calm ? 1 : Math.min(1, dt * 7))
    this.stack()
    if (this.live) return
    if ((this.left -= dt) > 0) return
    if (this.i >= this.list.length - 1) { this.deal(); return }
    this.go(this.list[++this.i])
  }
  /** All eyes on whoever's turn it is; theirs, and everybody's once the cards are out, on the table. */
  private eyes(m: Moment) {
    const { a, r } = m.end || !this.names[m.who] ? { a: 0, r: 0 } : this.seat(m.who), [x, z] = out(Math.sin(a) * r, Math.cos(a) * r)
    among.see = { x, y: this.root.position.y + (r ? 1.22 : TOP), z, near: 1.9 }
  }
  private go(m: Moment) {
    this.eyes(m)
    const { names, board, show } = this, n = names.length, old = this.now; this.now = m; this.left = m.wait
    const swept = old && m.pot > this.piles[n * 2].n
    m.stacks.forEach((s, i) => { this.piles[i].n = s })
    m.bets.forEach((b, i) => { const p = this.piles[n + i]; if (b > p.n) { p.at.copy(this.piles[i].at); this.onChips?.() } p.n = b })
    if (swept) { this.piles[n * 2].at.y = TOP; this.onChips?.() }
    this.piles[n * 2].n = m.pot
    m.out.forEach((o, i) => { if (o) this.hole[i].forEach((c, k) => { c.to.set(-0.34 + k * 0.03, TOP + 0.003 + i * 0.002, -0.40); c.turn = 0.4 + k * 0.3; c.aim = Math.PI }) })
    while (this.laid < m.board) { const k = this.laid++; this.put(board[k], (k - 2) * 0.142, 0.12, 0, true, 0.1 + (m.board === 3 ? k * 0.16 : 0)) }
    // only the cards that the record shows are turned up
    if (m.end || this.live) names.forEach((name, i) => { if (show[name]) this.hole[i].forEach((c, k) => { this.know(c, show[name][k]); c.aim = 0; c.turn = 0; const a = this.seat(i).a; c.to.set(Math.sin(a) * 0.56 + (k - 0.5) * 0.142, TOP + 0.005, Math.cos(a) * 0.56) }) })
    if (m.end) { const p = this.piles[m.who]; p.at.set(0, TOP, -0.17); this.onChips?.() }
    if (!this.live) this.onMoment?.(m)
  }
  /** a card that was dealt face down without anybody knowing which one it is */
  private know(c: Card, id: string) { if (c.id === id) return; c.face.dispose(); c.m.geometry = c.face = this.side(id); c.id = id }
  private stack() {
    let k = 0
    for (const p of this.piles) {
      let left = p.n, col = 0
      for (const [worth, tint] of WORTH) {
        const n = Math.floor(left / worth); left -= n * worth
        for (let j = 0; j < n && k < 420; j++) { const c = Math.floor(j / 10), u = (col + c) % 3, v = Math.floor((col + c) / 3); M.makeRotationY(j * 1.7 + col).setPosition(p.at.x + (u - 1) * 0.056, p.at.y + CHIP[1] * (0.5 + (j % 10)), p.at.z + (v - 0.5) * 0.056); this.chips.setMatrixAt(k, M); this.chips.setColorAt(k++, C.set(tint)) }
        if (n) col += Math.ceil(n / 10)
      }
    }
    this.chips.count = k; this.chips.instanceMatrix.needsUpdate = true; if (this.chips.instanceColor) this.chips.instanceColor.needsUpdate = true
  }
  /** the view of someone standing at the open side */
  shot(orbit: number, tilt: number) {
    // whoever plays has more to read beside the table, or below it on a phone held upright: the table moves out of its way
    const tall = innerWidth < innerHeight, k = this.near, mix = (from: number, to: number) => from + (to - from) * k, a = orbit * 0.6, s = Math.sin(a), c = Math.cos(a), y = this.root.position.y
    const r = mix(1.95, 2.2), up = mix(1.78, tall ? 2.25 : 1.95), [px, pz] = out(s * r, c * r), [tx, tz] = out(mix(-0.22, tall ? s * 0.75 : -0.36), mix(-0.10, tall ? c * 0.75 : -0.06))
    return { p: [px, y + up + tilt * 1.2, pz] as [number, number, number], t: [tx, y + mix(0.88, tall ? 0.76 : 0.88), tz] as [number, number, number], fov: 51 }
  }
}
const C = new THREE.Color(), M = new THREE.Matrix4()
