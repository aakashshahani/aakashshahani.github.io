import * as THREE from 'three'
import { bed, DEEP, NX, NZ, TANK } from './bed'
import { drag, gale, HURRICANE } from './gale'
import { NOISE, sky } from './light'
import { bore, HUMP, Water } from './swe'

/** The harbour let loose: a long hump of water is pulled up offshore and let go. From there on it is worked out, cell by
 * cell, over the streets as they were measured (swe.ts). Out at sea, where nothing is in its way, it is only drawn. */

/** the sea outside the tank that the hump is drawn on, instead of the flat one */
const OUT = { x: TANK.x - 1100, z: 150, w: TANK.w + 2200, d: TANK.z + TANK.d - 150 + 500 }
const v4 = (o: { x: number; z: number; w: number; d: number }) => `vec4( ${[o.x, o.z, o.w, o.d].map((n) => n.toFixed(1)).join(', ')} )`
/** For the flat sea: it leaves out what the wave draws. */
export const APART = `uniform float uWave; bool apart( vec2 p ) { vec4 a = ${v4(TANK)}, b = ${v4(OUT)}; vec2 u = ( p - a.xy ) / a.zw, v = ( p - b.xy ) / b.zw; return uWave > 0.5 && ( ( u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0 ) || ( v.x > 0.0 && v.y > 0.0 && v.x < 1.0 && v.y < 1.0 ) ); }`
const PLACE = `uniform sampler2D uView; const vec4 TANK = ${v4(TANK)}, OUTER = ${v4(OUT)}; const float CELL = ${TANK.dx.toFixed(2)}; uniform float uGale; uniform vec2 uBlow; ${HUMP}
  float lift( vec2 p ) { return hump( p.y ) + uSurge.x + waves( p ); }
  float aside( vec2 p ) { float x = max( TANK.x - p.x, p.x - TANK.x - TANK.z ); return ( 1.0 - smoothstep( 150.0, 1000.0, x ) ) * smoothstep( 150.0, 260.0, p.y ) * ( 1.0 - smoothstep( OUTER.y + OUTER.w - 220.0, OUTER.y + OUTER.w, p.y ) ); }`
/** What the wind makes of the sea in a storm: short steep waves over the long ones, and foam torn off along the crests in streaks. */
const WILD = `
  vec2 chop( vec2 p ) { vec2 g = vec2( 0.0 ), d = uBlow; float f = 0.34, a = 0.20; for ( int i = 0; i < 4; i++ ) { g += d * a * cos( dot( p, d ) * f - t * sqrt( 9.81 * f ) + 2.2 * ns( p * f * 0.35 ) ); d = mat2( 0.82, 0.57, -0.57, 0.82 ) * d; if ( i == 1 ) d = vec2( -uBlow.x, uBlow.y ); f *= 1.7; a *= 0.86; } return g; }
  float caps( vec2 p ) { vec2 q = p - uBlow * t * 5.0; float s = ns( vec2( q.x * 0.55 + q.y * 0.18, q.y * 0.075 ) ), u = ns( q * 0.045 ), top = uSurge.y > 0.0 ? waves( p ) / uSurge.y : 0.0; float fine_ = ns( vec2( q.x * 2.1 + q.y * 0.5, q.y * 0.33 ) ); return smoothstep( 0.56, 0.92, 0.42 * s + 0.24 * fine_ + 0.16 * u + 0.34 * top + 0.12 * uGale ); }`
/** For the wave's own water: how steep it stands, how deep it is, how fast it goes, and its foam. */
export const RISE = `${PLACE} ${WILD}
  #ifdef INNER
  vec4 water( vec2 p, out vec2 slope ) { vec2 q = ( p - TANK.xy ) / TANK.zw, e = 1.5 * CELL / TANK.zw; vec4 v = texture2D( uView, q );
    slope = clamp( vec2( texture2D( uView, q + vec2( e.x, 0.0 ) ).r - texture2D( uView, q - vec2( e.x, 0.0 ) ).r, texture2D( uView, q + vec2( 0.0, e.y ) ).r - texture2D( uView, q - vec2( 0.0, e.y ) ).r ) / ( 3.0 * CELL ), -0.7, 0.7 ) * smoothstep( 0.05, 0.6, v.g );
    if ( uGale > 0.0 ) { float k = uGale * smoothstep( 0.4, 4.0, v.g ), c = k * caps( p ); slope += chop( p ) * k; v.a = max( v.a * ( 1.0 - 0.45 * uGale * smoothstep( 4.0, 8.0, v.g ) ), c * 0.74 ); v.b = max( v.b, 2.6 * c ); } return v; }
  #else
  vec4 water( vec2 p, out vec2 slope ) { vec2 q = ( p - TANK.xy ) / TANK.zw; if ( q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0 ) discard; float k = aside( p ); slope = vec2( 0.0, ( hump( p.y + 2.0 ) - hump( p.y - 2.0 ) ) / 4.0 * k ); vec4 v = vec4( 0.0, ${DEEP.toFixed(1)}, 0.0, 0.0 );
    if ( uGale > 0.0 ) { slope += vec2( waves( p + vec2( 2.0, 0.0 ) ) - waves( p - vec2( 2.0, 0.0 ) ), waves( p + vec2( 0.0, 2.0 ) ) - waves( p - vec2( 0.0, 2.0 ) ) ) / 4.0 * k + chop( p ) * uGale; float c = uGale * caps( p ); v.a = c * 0.74; v.b = 2.6 * c; } return v; }
  #endif`
const vert = (sea: number) => `varying vec3 w; uniform float uSink; ${PLACE}
  void main() { w = position;
  #ifdef INNER
    vec4 v = textureLod( uView, ( w.xz - TANK.xy ) / TANK.zw, 0.0 ); w.y = v.r;
    // where it meets the sea outside, the two have to be as high as each other
    if ( uSurge.x > 0.0 && w.z > 215.0 && v.g > 2.0 ) { float rim = smoothstep( 0.0, 40.0, min( TANK.y + TANK.w - w.z, min( w.x - TANK.x, TANK.x + TANK.z - w.x ) ) ); w.y = mix( ${sea.toFixed(3)} + lift( w.xz ), w.y, rim ); }
  #else
    w.y = ${sea.toFixed(3)} + lift( w.xz ) * aside( w.xz );
  #endif
    w.y = max( w.y - uSink, min( w.y, ${sea.toFixed(3)} ) ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }`
/** Spray: drops thrown up wherever the water has just turned to foam, each on its own short way up and down again. */
const DROP_V = `attribute vec3 seed; varying float a; uniform float uSink, uPx; uniform float t; ${PLACE}
  void main() { vec2 q = ( position.xz - TANK.xy ) / TANK.zw; vec4 v = textureLod( uView, q, 0.0 ); float life = fract( t * ( 0.55 + seed.x * 0.5 ) + seed.y ), force = smoothstep( 0.5, 0.95, v.a ) * smoothstep( 1.2, 3.0, v.b ) * smoothstep( 0.25, 1.2, v.g ) * min( v.b * 0.55 + 0.6, 3.6 ) * ( 1.0 + 0.7 * uGale );
    float up = force * ( 0.35 + seed.z ) * 4.0 * life * ( 1.0 - life ) * 1.5; vec3 w = vec3( position.x + ( seed.z - 0.5 ) * 3.0 * life, v.r + up + 0.1 - uSink, position.z - 2.5 * life * force * 0.4 ); w.xz += uBlow * uGale * life * ( 3.0 + 7.0 * seed.x ) * min( force, 1.5 );
    a = force > 0.05 ? min( force, 1.0 ) * ( 1.0 - life ) : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); gl_PointSize = a > 0.0 ? clamp( uPx * ( 0.10 + 0.22 * seed.x * seed.x ) * ( 0.6 + life ) / gl_Position.w, 1.0, 14.0 ) : 0.0; if ( a <= 0.0 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }`
const DROP_F = `varying float a; uniform float uDusk; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( mix( vec3( 0.75, 0.70, 0.70 ), vec3( 0.16, 0.18, 0.22 ), uDusk ), a * 0.55 * smoothstep( 1.0, 0.2, d ) ); }`

/** The sea wall in a storm: where a wave comes up against it, the water goes up in sheets and is blown away over the railing. */
const WALL_V = `attribute vec3 seed; varying float a, soft; varying vec2 own; uniform float uSink, uPx, uSea; uniform float t; ${PLACE}
  void main() { vec2 q = ( position.xz - TANK.xy ) / TANK.zw; vec4 v = textureLod( uView, q, 0.0 );
    vec2 cell = floor( position.xz / 13.0 ), h = fract( sin( vec2( dot( cell, vec2( 12.99, 78.23 ) ), dot( cell, vec2( 39.35, 11.14 ) ) ) ) * 437.58 ); // a stretch of wall goes up together
    float wide = 2.7 + 1.5 * h.x, k = t / wide + h.y + 0.10 * seed.y, life = fract( k ), T = life * wide, turn = fract( sin( floor( k ) * 7.31 + h.x * 91.0 ) * 43.7 );
    float force = uGale * smoothstep( 1.1, 2.2, v.r - uSea + 0.2 * v.b ) * smoothstep( 1.0, 3.0, v.g ) * smoothstep( 0.12, 0.4, turn ), up = force * ( 0.6 + 0.4 * turn ) * ( 5.0 + 13.0 * pow( seed.z, 1.2 ) );
    vec3 w = vec3( position.x, v.r - uSink + up * T - 4.9 * T * T, position.z ); w.xz += uBlow * T * T * ( 1.2 + 2.0 * seed.x ) + ( fract( seed.xy * 17.0 ) - 0.5 ) * 2.6 * ( 0.5 + T ); soft = step( 0.30, fract( seed.x * 31.0 ) ); own = seed.xy * 40.0;
    a = force * smoothstep( 0.0, 0.03, life ) * ( 1.0 - smoothstep( 0.45, 0.95, life ) ) * step( v.r - uSink - 0.5, w.y ) * mix( 0.7, 0.13 + 0.09 * fract( seed.y * 57.0 ), soft ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); gl_PointSize = clamp( uPx * mix( 0.22, ( 1.2 + 6.5 * life ) * ( 0.55 + 0.9 * fract( seed.z * 23.0 ) ), soft ) / gl_Position.w, 1.0, mix( 14.0, 200.0, soft ) ); a *= mix( 1.0, 0.25 + 0.75 * smoothstep( 8.0, 45.0, gl_Position.w ), soft ); if ( a < 0.01 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }`
const WALL_F = `varying float a, soft; varying vec2 own; uniform float uDusk, uFlash; ${NOISE}
  void main() { vec2 p = gl_PointCoord - 0.5; float d = length( p ) * 2.0, k;
    if ( soft > 0.5 ) k = smoothstep( 0.30, 0.90, 0.60 * ns( p * 5.0 + own ) + 0.40 * ns( p * 13.0 + own * 1.7 ) + 0.55 * ( 0.75 - d ) ) * smoothstep( 1.0, 0.35, d ); // torn, not round
    else k = smoothstep( 1.0, 0.2, length( p * vec2( 5.0, 2.0 ) ) );
    if ( k < 0.02 ) discard; gl_FragColor = vec4( mix( vec3( 0.75, 0.70, 0.70 ), vec3( 0.42, 0.41, 0.46 ), uDusk ) * ( 0.75 + 0.5 * fract( own.x ) ) * ( 1.0 + 1.6 * uFlash ), a * k ); }`
/** For whatever floats: put FLOAT into its shader, and `M = afloat( M )` after its place is known. A car swims in half a metre of water, and rocks. */
export const afloat = { uView: { value: null as THREE.Texture | null }, uSink: { value: 0 } }
export const FLOAT = `uniform sampler2D uView; uniform float uSink, t;
  mat4 afloat( mat4 M ) { vec2 q = ( M[3].xz - ${v4(TANK)}.xy ) / ${v4(TANK)}.zw; if ( q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 ) return M; vec4 v = textureLod( uView, q, 0.0 ); float up = v.g > 0.05 ? max( 0.0, v.r - uSink - M[3].y - 0.5 ) : 0.0, s = min( up, 1.0 ); if ( up <= 0.0 ) return M;
    float a = 0.09 * s * sin( t * 1.7 + M[3].x ), b = 0.07 * s * sin( t * 1.3 + M[3].z ); M[3].y += up; M[0].y += a * length( M[0].xz ); M[2].y += b * length( M[2].xz ); return M; }`

export class Wave {
  root = new THREE.Group()
  /** 'held' while it stands offshore, 'gone' once it has been let go, 'ebb' while it drains away at the end */
  state: 'off' | 'held' | 'gone' | 'ebb' = 'off'
  high = 3
  /** what part of the waterfront it has reached so far */
  reached = 0
  private tank: Water
  private spot: Uint8Array
  private wet: Uint8Array
  private spots = 0
  private view = afloat.uView
  private r: THREE.WebGLRenderer
  private asked = 0
  private busy = false
  private run = 0
  /** it is shown somewhat faster than it would be */
  pace = 1.6
  private sink = afloat.uSink
  private px = { value: 700 }
  static can = Water.can

  constructor(r: THREE.WebGLRenderer, sea: number, frag: string, uniforms: Record<string, THREE.IUniform>, scan: { y: Uint16Array; tall: Uint16Array; walk: Uint16Array }, fine: boolean) {
    this.r = r; this.px.value = r.domElement.height * 0.8
    const { z, spot } = bed(scan.y, scan.tall, scan.walk, sea); this.spot = spot; this.wet = new Uint8Array(spot.length); for (const s of spot) this.spots += s
    this.tank = new Water(r, { nx: NX, nz: NZ, dx: TANK.dx, z0: TANK.z, sea, deep: DEEP, rough: 0.03, open: true, x0: TANK.x, bed: z }, 23)
    const u = { ...uniforms, ...sky, uView: this.view, uSink: this.sink, uHump: { value: this.tank.hump }, uSurge: { value: this.tank.surge }, uGale: gale.uGale, uBlow: gale.uBlow }, k = fine ? 1 : 2
    const make = (o: typeof OUT, sx: number, sz: number, defines: Record<string, string>) => {
      const g = new THREE.PlaneGeometry(o.w, o.d, sx, sz).rotateX(-Math.PI / 2).translate(o.x + o.w / 2, 0, o.z + o.d / 2)
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines: { WAVE: '', ...defines }, uniforms: u, vertexShader: vert(sea), fragmentShader: frag })); m.frustumCulled = false; this.root.add(m); return m
    }
    make(TANK, Math.round(NX / k), Math.round(NZ / k), { INNER: '' }); make(OUT, 36, 210, {})
    const n = fine ? 60000 : 14000, at = new Float32Array(n * 3), seed = new Float32Array(n * 3), g = new THREE.BufferGeometry(); let r1 = 7; const rnd = () => (r1 = (r1 * 16807) % 2147483647) / 2147483647
    // most of it where the water meets the quay and the streets behind it
    for (let i = 0; i < n; i++) { at.set([TANK.x + rnd() * TANK.w, 0, TANK.z + (0.1 + 0.62 * rnd()) * TANK.d], i * 3); seed.set([rnd(), rnd(), rnd()], i * 3) }
    g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 3))
    const drops = this.drops = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...sky, uView: this.view, uSink: this.sink, uPx: this.px, uHump: { value: this.tank.hump }, uSurge: { value: this.tank.surge }, uGale: gale.uGale, uBlow: gale.uBlow }, vertexShader: DROP_V, fragmentShader: DROP_F, transparent: true, depthWrite: false })); drops.frustumCulled = false; drops.renderOrder = 8; this.root.add(drops)
    // along the foot of the wall, as far as the camera goes past it: cells of the harbour with something that stands out of the water right next to them
    const foot: number[] = []
    for (let j = 2; j < NZ - 2; j++) for (let i = 2; i < NX - 2; i++) { const c = j * NX + i, x = TANK.x + i * TANK.dx; if (x > -232 && x < 76 && TANK.z + j * TANK.dx > 130 && z[c] < sea && [c - 1, c + 1, c - NX, c + NX].some((d) => z[d] > sea + 2)) foot.push(c) }
    const m = foot.length ? (fine ? 9000 : 2400) : 0, on = new Float32Array(m * 3), own = new Float32Array(m * 3), h = new THREE.BufferGeometry()
    for (let i = 0; i < m; i++) { const c = foot[Math.floor(rnd() * foot.length)]; on.set([TANK.x + ((c % NX) + rnd()) * TANK.dx, 0, TANK.z + (Math.floor(c / NX) + rnd()) * TANK.dx], i * 3); own.set([rnd(), rnd(), rnd()], i * 3) }
    h.setAttribute('position', new THREE.BufferAttribute(on, 3)); h.setAttribute('seed', new THREE.BufferAttribute(own, 3))
    this.wall = new THREE.Points(h, new THREE.ShaderMaterial({ uniforms: { ...sky, uView: this.view, uSink: this.sink, uPx: this.px, uSea: { value: sea }, uHump: { value: this.tank.hump }, uSurge: { value: this.tank.surge }, uGale: gale.uGale, uBlow: gale.uBlow }, vertexShader: WALL_V, fragmentShader: WALL_F, transparent: true, depthWrite: false })); this.wall.frustumCulled = false; this.wall.renderOrder = 8; this.wall.visible = false; this.root.add(this.wall)
    this.root.visible = false
  }
  drops: THREE.Points
  private wall: THREE.Points
  /** Pull the water up, or change how high it stands. */
  hold(high: number) {
    this.spare = false; this.end(); this.wall.visible = false; this.pace = 1.6; this.sink.value = 0; this.high = high; this.state = 'held'; this.run++; this.reached = 0; this.wet.fill(0)
    this.tank.surge.set(0, 0, 0, 0); this.tank.wind.set(0, 0); this.tank.set({ high, at: 418, half: 105, edge: 15 }); this.tank.start(); this.view.value = this.tank.seen; this.root.visible = true
  }
  go() { if (this.state === 'held') this.state = 'gone' }
  /** A storm instead of the one wave: still water to begin with, and `over` is called as soon as it ends, however it ends. */
  blow(over: () => void) { this.hold(0); this.high = 4; this.pace = 1.8; this.over = over; this.wall.visible = true }
  /** how far the sea has risen, how high the waves on it are, and how hard it blows, 0 to 1 */
  force(up: number, crest: number, k: number) {
    const { surge, wind } = this.tank, w = drag(HURRICANE * k); surge.x = up; surge.y = crest; surge.w = 100; wind.set(gale.uBlow.value.x * w, gale.uBlow.value.y * w)
  }
  private over: (() => void) | null = null
  private end() { const f = this.over; this.over = null; f?.() }
  /** `slow` is how a storm's water runs off, and the storm goes on without it */
  ebb(slow = false) { if (!slow) this.end(); this.slow = slow; this.state = 'ebb'; this.run++ }
  private slow = false
  /** the city stops the wave once more when it has run off: that one is not an interruption */
  private spare = false
  stop() { if (this.spare) { this.spare = false; return } this.end(); this.halt() }
  private halt() { this.tank.surge.set(0, 0, 0, 0); this.tank.wind.set(0, 0); this.state = 'off'; this.run++; this.root.visible = this.wall.visible = false; this.view.value = null }
  get time() { return this.tank.time }
  step(dt: number): Wave['state'] {
    if (this.state === 'ebb' && (this.sink.value += dt * (this.slow ? 0.4 + this.sink.value * 0.8 : 1.5 + this.sink.value * 2)) > 14) { if (this.slow) { this.halt(); this.spare = true } else this.stop() }
    if (this.state !== 'gone') return this.state
    const on = this.over ? 0 : bore(DEEP, this.high), { surge } = this.tank
    this.tank.step(Math.min(dt, 0.1) * this.pace, (s) => { this.tank.hump.y -= on * s; surge.z += s }, 8); this.view.value = this.tank.seen
    if (!this.busy && performance.now() - this.asked > 600) void this.count()
    return this.state
  }
  /** The numbers on the card, read back from the graphics card without waiting for it. */
  private async count() {
    this.busy = true; this.asked = performance.now(); const run = this.run, px = new Uint16Array(NX * NZ * 4)
    try {
      await this.r.readRenderTargetPixelsAsync(this.tank.shown, 0, 0, NX, NZ, px); if (run !== this.run) return
      let n = 0
      for (let i = 0; i < this.spot.length; i++) { if (!this.spot[i]) continue; if (!this.wet[i] && px[i * 4 + 1] > 0x2e66) this.wet[i] = 1 /* 0.1 m as a half float */; n += this.wet[i] }
      this.reached = n / this.spots
    } catch { /* the numbers stay as they were */ } finally { this.busy = false }
  }
  /** every cell as it is, for checks */
  read() { return this.tank.read() }
}
