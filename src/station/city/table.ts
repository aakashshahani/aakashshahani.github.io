import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { DAYLIGHT, NOISE, sky } from './light'
import { among } from '../aside'
import { match } from '../match'
import { disc, grid } from '../reels'

/** A table for Chinese chess on the waterfront, in front of the wall that shows its game. Two people play; a visitor may
 * take the seat of the one who has Red. The rules are in xiangqi.ts, the game itself in match.ts. */

/** near the promenade, its open side towards the visitor, with the wall behind it */
export const TABLE = { x: -125.9, z: 162.7, turn: -0.807 }
/** where the players sit: the angle round the table, 0 towards the visitor. Red has the near side */
export const SEATS = [0, Math.PI].map((a) => ({ a, r: 0.95 }))
/** half the table, a field of the board, and a disc: all a little larger than life, to be read standing up */
const TOP = 0.76, HALF = [0.62, 0.52], FIELD = 0.092, DISC = [0.041, 0.022]
/** from the table's own frame to the city's */
export const out = (x: number, z: number): [number, number] => { const c = Math.cos(TABLE.turn), s = Math.sin(TABLE.turn); return [TABLE.x + x * c + z * s, TABLE.z - x * s + z * c] }
/** where a crossing of the board lies in the table's frame */
const place = (q: number): [number, number] => [((q % 9) - 4) * FIELD, (Math.floor(q / 9) - 4.5) * FIELD]

const VERT = `#ifdef CELLS
  attribute vec2 cell;
  #endif
  attribute vec3 tint; varying vec3 w, n, c; varying vec2 q;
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
  q = uv;
  #ifdef CELLS
    q = vec2( ( cell.x + uv.x ) / 14.0, uv.y );
  #endif
  w = ( modelMatrix * p ).xyz; n = mat3( modelMatrix ) * m; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
const FRAG = `varying vec3 w, n, c; varying vec2 q; uniform sampler2D map; uniform vec3 uBulb; ${NOISE} ${DAYLIGHT}
  void main() { vec3 N = normalize( n ), E = normalize( cameraPosition - w ), a = c; if ( dot( N, E ) < 0.0 ) N = -N; float gloss = 0.05;
  #ifdef MAP
    vec4 m = texture2D( map, q ); if ( m.a < 0.5 ) discard; a = m.rgb * m.rgb;
  #endif
  #ifdef WOOD
    a *= 0.90 + 0.10 * sin( ( q.x + q.y ) * 40.0 );
  #endif
  // the lamp over the table
  vec3 l = uBulb - w; float d = length( l ); l /= d; vec3 lamp = vec3( 1.0, 0.84, 0.62 ) * smoothstep( 0.1, 0.5, uDusk ) * 1.45 / ( 1.0 + d * d * 0.9 ), H = normalize( l + E );
  vec3 o = a * ( light( w, N ) + lamp * max( dot( N, l ), 0.0 ) ) + lamp * pow( max( dot( N, H ), 0.0 ), 60.0 ) * gloss;
  #ifdef GLOW
    o = mix( vec3( 0.6 ) * light( w, N ), vec3( 5.2, 3.7, 2.1 ), smoothstep( 0.1, 0.5, uDusk ) );
  #endif
  gl_FragColor = vec4( air( o, w ), 1.0 ); }`

const FACES = [1, 2, 3, 4, 5, 6, 7, -1, -2, -3, -4, -5, -6, -7]
/** the faces of all the discs, side by side */
function sheet() {
  const c = document.createElement('canvas'), S = 128; c.width = S * 14; c.height = S; const g = c.getContext('2d')!
  FACES.forEach((v, i) => { g.save(); g.beginPath(); g.rect(i * S, 0, S, S); g.clip(); g.fillStyle = '#e9c98d'; g.fillRect(i * S, 0, S, S); disc(g, v, i * S + S / 2, S / 2, S * 0.5); g.restore() })
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t
}
function board() {
  const c = document.createElement('canvas'), k = 1100; c.width = k; c.height = Math.round((k * HALF[1]) / HALF[0]); const g = c.getContext('2d')!, w = c.width, h = c.height, s = (FIELD / (2 * HALF[0])) * w
  g.fillStyle = '#7a4a26'; g.fillRect(0, 0, w, h)
  const bw = s * 9.1, bh = s * 10.1; g.fillStyle = '#e2b87a'; g.fillRect((w - bw) / 2, (h - bh) / 2, bw, bh)
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,45,15,${0.03 + Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 190, 1 + Math.random() * 1.5) } // the grain
  grid(g, w / 2 - 4 * s, h / 2 - 4.5 * s, s, '#3c1b0c', 3)
  g.fillStyle = '#4a2210'; g.font = `700 ${s * 0.62}px "StationSong", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText('楚 河', w / 2 - 2 * s, h / 2); g.save(); g.translate(w / 2 + 2 * s, h / 2); g.rotate(Math.PI); g.fillText('漢 界', 0, 0); g.restore() // each half is read from its own side
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t
}
const tinted = (g: THREE.BufferGeometry, c: string) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('tint', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g }

/** a disc: what it is, where on the board (-1 once taken), and its way there */
interface Man { v: number; q: number; at: THREE.Vector3; to: THREE.Vector3; k: number; from: THREE.Vector3 }

export class ChessTable {
  root = new THREE.Group()
  /** no sliding for those who asked for less movement */
  calm = false
  /** somebody is near enough for it to matter */
  playing = false
  onPlace: ((hard: boolean) => void) | null = null
  /** a visitor has sat down in Red's seat, or got up */
  onSeat: ((taken: boolean) => void) | null = null
  /** a disc picked up by the visitor, and where the arrow keys are */
  held = -1
  mark = -1
  private near = 0
  private known = -1
  private men: Man[] = []
  private uni = { ...sky, map: { value: null as THREE.Texture | null }, uBulb: { value: new THREE.Vector3() } }
  private bodies!: THREE.InstancedMesh
  private tops!: THREE.InstancedMesh
  private marks!: THREE.InstancedMesh
  private paint(defines: Record<string, string>, map: THREE.Texture | null = null) { return new THREE.ShaderMaterial({ defines, uniforms: { ...this.uni, map: { value: map } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }) }
  constructor(y: number) {
    const g = this.root; g.position.set(TABLE.x, y, TABLE.z); g.rotation.y = TABLE.turn
    const wood = '#5a2e18', dark = '#1c1d20', seat = '#7d3a1c', parts: THREE.BufferGeometry[] = []
    const add = (q: THREE.BufferGeometry, c: string, x = 0, h = 0, z = 0) => parts.push(tinted(q.translate(x, h, z), c))
    add(new THREE.BoxGeometry(HALF[0] * 2 + 0.05, 0.05, HALF[1] * 2 + 0.05), wood, 0, TOP - 0.027, 0); add(new THREE.BoxGeometry(HALF[0] * 2 - 0.08, 0.07, HALF[1] * 2 - 0.08), wood, 0, TOP - 0.085, 0)
    for (const s of [-1, 1]) for (const e of [-1, 1]) add(new THREE.BoxGeometry(0.055, TOP - 0.08, 0.055), wood, s * (HALF[0] - 0.09), (TOP - 0.08) / 2, e * (HALF[1] - 0.09))
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.03, 0.04, HALF[1] * 2 - 0.2), wood, s * (HALF[0] - 0.09), 0.16, 0)
    for (const { a, r } of SEATS) { const x = Math.sin(a) * r, z = Math.cos(a) * r; add(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 28), seat, x, 0.43, z); for (let i = 0; i < 4; i++) { const u = i * Math.PI / 2 + 0.78; add(new THREE.CylinderGeometry(0.014, 0.017, 0.43, 8).rotateZ(Math.cos(u) * 0.13).rotateX(-Math.sin(u) * 0.13), dark, x + Math.cos(u) * 0.12, 0.212, z + Math.sin(u) * 0.12) } }
    // a pot of tea and two glasses, out of the way of the game
    add(new THREE.CylinderGeometry(0.05, 0.062, 0.09, 24), '#e8e4d8', -0.51, TOP + 0.045, -0.32); add(new THREE.SphereGeometry(0.02, 12, 8), '#a5281e', -0.51, TOP + 0.104, -0.32); add(new THREE.CylinderGeometry(0.008, 0.013, 0.09, 8).rotateZ(-0.9), '#e8e4d8', -0.44, TOP + 0.06, -0.32)
    for (const [x, z] of [[-0.52, -0.14], [0.52, 0.36]]) { add(new THREE.CylinderGeometry(0.024, 0.02, 0.055, 18), '#7a3d12', x, TOP + 0.028, z) }
    // a lamp that leans over the table
    const post = new THREE.CatmullRomCurve3([[-1.15, 0, -1.55], [-1.15, 1.5, -1.55], [-1.02, 2.25, -1.36], [-0.5, 2.56, -0.7], [0, 2.44, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number]))))
    add(new THREE.TubeGeometry(post, 40, 0.022, 8), dark); add(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 28), dark, -1.15, 0.02, -1.55); add(new THREE.CylinderGeometry(0.06, 0.30, 0.20, 32, 1, true), dark, 0, 2.33, 0)
    g.add(new THREE.Mesh(mergeGeometries(parts), this.paint({ TINTED: '' })))
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12).translate(0, 2.27, 0), this.paint({ GLOW: '' })); g.add(bulb)
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(HALF[0] * 2, HALF[1] * 2).rotateX(-Math.PI / 2).translate(0, TOP, 0), this.paint({ MAP: '' }, board())))
    g.updateMatrixWorld(); this.uni.uBulb.value.set(0, 2.2, 0).applyMatrix4(g.matrixWorld)
    const under = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying vec2 q; void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, 0.6 * smoothstep( 1.0, 0.2, length( q ) ) ); }' }))
    under.position.y = 0.012; under.renderOrder = 2; g.add(under)
    const [r, tall] = DISC, face = new THREE.CircleGeometry(r * 0.985, 28).rotateX(-Math.PI / 2).translate(0, tall + 0.0006, 0)
    face.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(64), 2))
    this.bodies = new THREE.InstancedMesh(new THREE.CylinderGeometry(r * 0.96, r, tall, 28).translate(0, tall / 2, 0), this.paint({}), 32); this.tops = new THREE.InstancedMesh(face, this.paint({ MAP: '', CELLS: '' }, sheet()), 32)
    for (let i = 0; i < 32; i++) this.bodies.setColorAt(i, C.set('#c08a4a'))
    this.marks = new THREE.InstancedMesh(new THREE.RingGeometry(r * 1.02, r * 1.26, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }), 24); this.marks.setColorAt(0, C.set('#fff')); this.marks.count = 0; this.marks.renderOrder = 3
    for (const m of [this.bodies, this.tops, this.marks]) { m.frustumCulled = false; g.add(m) }
  }
  /** a visitor takes Red's seat, or gives it back */
  sit(on: boolean) { this.held = -1; this.mark = -1; match.sit(on); this.onSeat?.(on) }
  /** The crossing under a ray, or -1. */
  over(ray: THREE.Ray): number {
    this.root.updateMatrixWorld(); const p = R.copy(ray).applyMatrix4(M.copy(this.root.matrixWorld).invert()), k = (TOP + DISC[1] - p.origin.y) / p.direction.y; if (!(k > 0)) return -1
    const f = Math.round((p.origin.x + p.direction.x * k) / FIELD + 4), r = Math.round((p.origin.z + p.direction.z * k) / FIELD + 4.5)
    return f < 0 || f > 8 || r < 0 || r > 9 ? -1 : r * 9 + f
  }
  /** The visitor touches a crossing: picks one of his up, or puts it down there. True when that was a move. */
  touch(q: number): boolean {
    const g = match.game; if (!match.yours || !g.red || g.over || q < 0) return false
    this.mark = q
    if (this.held >= 0) { if (g.can(this.held).includes(q)) { const from = this.held; this.held = -1; match.play({ from, to: q }); return true } }
    this.held = g.board[q] > 0 && q !== this.held ? q : -1
    return false
  }
  /** Bring the discs to what the game says: those that stay stay, the one that moved goes, the taken ones lie down beside the board. */
  private follow(quick: boolean) {
    const b = match.game.board, free = new Map<number, number[]>(), rest: Man[] = []
    if (!this.men.length) for (let q = 0; q < 90; q++) if (b[q]) this.men.push({ v: b[q], q, at: new THREE.Vector3(), to: new THREE.Vector3(), from: new THREE.Vector3(), k: 1 })
    for (let q = 0; q < 90; q++) if (b[q]) free.set(b[q], [...(free.get(b[q]) ?? []), q])
    for (const m of this.men) { const l = free.get(m.v), i = l ? l.indexOf(m.q) : -1; if (i >= 0) l!.splice(i, 1); else rest.push(m) }
    const lost = [0, 0]
    for (const m of rest) m.q = free.get(m.v)?.shift() ?? -1
    for (const m of this.men) {
      if (m.q >= 0) { const [x, z] = place(m.q); m.to.set(x, TOP, z) }
      else { const red = m.v > 0, n = lost[red ? 0 : 1]++, row = n >> 1; m.to.set((red ? -1 : 1) * (0.475 + (n % 2) * 0.088), TOP + (row > 5 ? DISC[1] : 0), red ? (row % 6) * 0.088 - 0.03 : 0.26 - (row % 6) * 0.088) } // on the side of whoever took them
      if (quick || this.calm) { m.at.copy(m.to); m.k = 1 } else if (m.at.distanceTo(m.to) > 0.005) { m.from.copy(m.at); m.k = m.q < 0 ? -0.35 : 0 }
    }
  }
  step(dt: number) {
    if (!this.playing) { if (among.see && this.near >= 0) among.see = null; this.near = 0; return }
    match.tick()
    this.near = this.calm ? Number(match.yours) : this.near + (Number(match.yours) - this.near) * Math.min(1, dt * 3)
    if (this.known !== match.n) { this.follow(this.known < 0 || match.game.moves.length === 0); this.known = match.n; const last = match.game.moves.at(-1); if (last) this.eye(last.m.to) }
    if (!among.see) this.eye(40)
    const cell = this.tops.geometry.getAttribute('cell') as THREE.InstancedBufferAttribute
    this.men.forEach((m, i) => {
      let up = 0
      if (m.k < 1) { const was = m.k; m.k = Math.min(1, m.k + dt * 2.3); const k = Math.max(0, m.k), e = k * k * (3 - 2 * k); m.at.lerpVectors(m.from, m.to, e); up = Math.sin(k * Math.PI) * 0.06; if (m.k === 1 && was < 1 && m.q >= 0) this.onPlace?.(match.game.check) }
      if (m.q >= 0 && m.q === this.held) up += 0.022
      M.makeTranslation(m.at.x, m.at.y + up, m.at.z); this.bodies.setMatrixAt(i, M); this.tops.setMatrixAt(i, M); cell.setX(i, FACES.indexOf(m.v))
    })
    cell.needsUpdate = this.bodies.instanceMatrix.needsUpdate = this.tops.instanceMatrix.needsUpdate = true
    // rings: where it came from and went, what is picked up and where that may go
    let n = 0; const ring = (q: number, c: string, k = 1) => { if (n >= 24) return; const [x, z] = place(q); this.marks.setMatrixAt(n, M.makeScale(k, 1, k).setPosition(x, TOP + 0.002, z)); this.marks.setColorAt(n++, C.set(c)) }
    const g = match.game, last = g.moves.at(-1)
    if (last) { ring(last.m.from, '#1f6fb5', 0.5); ring(last.m.to, '#1f6fb5') }
    if (match.yours && g.red && !g.over) { if (this.held >= 0) { ring(this.held, '#ffb52e', 1.08); for (const q of g.can(this.held)) ring(q, g.board[q] ? '#e0241c' : '#18a05a', g.board[q] ? 1.08 : 0.55) } if (this.mark >= 0) ring(this.mark, '#ffffff', 1.22) }
    this.marks.count = n; this.marks.instanceMatrix.needsUpdate = true; if (this.marks.instanceColor) this.marks.instanceColor.needsUpdate = true
  }
  /** Everybody around looks at the disc that was moved. */
  private eye(q: number) { const [a, b] = place(q), [x, z] = out(a, b); among.see = { x, y: this.root.position.y + TOP, z, near: 1.9 } }
  /** For somebody standing by, over a player's shoulder; for a visitor in the seat, straight down onto the game. */
  shot(orbit: number, tilt: number) {
    const tall = innerWidth < innerHeight, k = this.near, mix = (from: number, to: number) => from + (to - from) * k, y = this.root.position.y, a = mix(0.95, 0) + orbit * mix(0.6, 0.25), s = Math.sin(a), c = Math.cos(a)
    // whoever plays has a panel beside the board, or below it on a phone held upright: the board moves out of its way
    const r = mix(1.35, tall ? 0.62 : 0.72), up = mix(1.85, tall ? 2.35 : 1.95), [px, pz] = out(s * r + mix(0, tall ? 0 : -0.16), c * r), [tx, tz] = out(mix(-0.18, tall ? 0 : -0.24), mix(-0.05, tall ? 0.2 : 0.06))
    return { p: [px, y + up + tilt * mix(1.2, 0.5), pz] as [number, number, number], t: [tx, y + mix(0.8, TOP), tz] as [number, number, number], fov: mix(51, tall ? 50 : 47) }
  }
}
const C = new THREE.Color(), M = new THREE.Matrix4(), R = new THREE.Ray()
