import * as THREE from 'three'
import { ease } from '../engine'
import { lamp, laid, LAID } from '../under'
import type { Lantern } from './haze'
import { sky } from './light'
import type { City } from '../city'

/** The soft dark where things stand on the ground: lamp posts, trunks, bins, boxes, and the people of the crowd. One mesh for all
 * of it, laid over the ground as it is drawn. After dark a street lamp throws the same shape across the pavement, longer the further away it is. */
const MOST = 220, NEAR = 46
/** half as wide, half as long and how high: cone, bin, foam box, crate, papers (as in crash.ts) */
const FORMS = [[0.17, 0.17, 0.5], [0.2, 0.2, 0.9], [0.29, 0.19, 0.32], [0.26, 0.17, 0.3], [0.2, 0.15, 0.27]]

const VERT = `attribute vec4 where, size, away; varying vec2 p; varying vec4 s, a; varying float r; ${LAID}
  void main() { s = size; a = away; float c = cos( where.z ), n = sin( where.z ); r = 0.15 + 0.20 * min( s.z, 1.0 );
    vec2 lo = min( -s.xy, -s.xy + a.xy ) - r * 2.4 - a.w, hi = max( s.xy, s.xy + a.xy ) + r * 2.4 + a.w; p = mix( lo, hi, position.xz + 0.5 );
    vec2 g = where.xy + vec2( c * p.x + n * p.y, c * p.y - n * p.x ); float h = laid( g ); gl_Position = over( vec3( g.x, ( abs( h - where.w ) < 0.45 ? h : where.w ) + 0.004, g.y ) ); }`
const FRAG = `varying vec2 p; varying vec4 s, a; varying float r;
  float off( vec2 q, float round_ ) { vec2 d = abs( q ) - s.xy + round_; return length( max( d, 0.0 ) ) + min( max( d.x, d.y ), 0.0 ) - round_; }
  void main() { float round_ = s.w > 0.0 ? min( s.x, s.y ) * s.w : 0.0, d = max( off( p, round_ ), 0.0 ) / r, k = 1.0 - 0.88 * exp( -d * 1.8 ) * smoothstep( 2.4, 1.2, d );
    if ( a.z > 0.01 ) { // thrown from the lamp: the footprint drawn out along the ground, softer towards its end
      float l = dot( a.xy, a.xy ), t = clamp( dot( p, a.xy ) / max( l, 0.001 ), 0.0, 1.0 ), e = off( p - a.xy * t, round_ ), w = 0.03 + a.w * t; k *= 1.0 - a.z * smoothstep( w, -w, e ); }
    gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 - k ); }`

/** Where each lamp itself hangs: a road lamp reaches out over the road, by its post's turn (see street.ts). */
export function heads(town: City) {
  const out: Lantern[] = []
  town.stand.root.children.forEach((m, kind) => { const a = (m as THREE.Mesh).geometry.getAttribute('where').array; for (let i = 0; i < a.length; i += 4) out.push({ x: a[i] - (kind ? 0 : Math.sin(a[i + 3]) * 1.95), y: a[i + 1] + (kind ? 4.1 : 9.3), z: a[i + 2] + (kind ? 0 : Math.cos(a[i + 3]) * 1.95), r: kind ? 0.13 : 0.3 }) })
  return out
}

type Spot = { x: number; y: number; z: number; turn: number; hx: number; hz: number; high: number; round: number }

export class Contact {
  mesh: THREE.Mesh
  private town: City
  private a = [0, 1, 2].map(() => { const b = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); b.setUsage(THREE.DynamicDrawUsage); return b })
  private spots: Spot[] = []
  private about: Spot[] = []
  /** the lamps around: where, and how far up */
  private lamps: Lantern[] = []
  private all: Lantern[]
  private from = new THREE.Vector3(1e6, 0, 0)
  private P = new THREE.Vector3(); private L = new THREE.Vector4()
  constructor(town: City) {
    this.town = town; this.all = heads(town)
    const g = new THREE.InstancedBufferGeometry(), sheet = new THREE.PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2)
    g.index = sheet.index; g.setAttribute('position', sheet.attributes.position); ['where', 'size', 'away'].forEach((n, i) => g.setAttribute(n, this.a[i])); g.instanceCount = 0
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uGround: laid.uGround }, vertexShader: VERT, fragmentShader: FRAG }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1
    for (const [x, y, z, low] of town.posts) this.spots.push({ x, y, z, turn: 0, hx: low ? 0.13 : 0.16, hz: low ? 0.13 : 0.16, high: 0.8, round: 1 })
    for (const p of town.plants['all']) { const r = p.palm ? 0.15 : Math.min(0.3, 0.05 + p.r * 0.05); this.spots.push({ x: p.x, y: p.y, z: p.z, turn: 0, hx: r, hz: r, high: 1.2, round: 1 }) }
    lamp.over = (p, at) => this.over(p, at)
  }
  /** The nearest lamp to a spot, if it is much nearer than the next: between two there is hardly a shadow. */
  private over(p: THREE.Vector3, at: THREE.Vector4) {
    const night = THREE.MathUtils.smoothstep(sky.uDusk.value, 0.12, 0.6); if (night < 0.02) return 0
    let best = 0, next = 0
    for (const l of this.lamps) { const h = l.y - p.y; if (h < 2.4 || h > 12) continue; const k = (h > 6 ? 5 : 1) * h / Math.pow((l.x - p.x) ** 2 + (l.z - p.z) ** 2 + h * h, 1.5); if (k > best) { next = best; best = k; at.set(l.x, l.y, l.z, l.r) } else if (k > next) next = k }
    // what comes from everywhere else at once fills it in, and in the rain that is more
    return (0.82 * night * Math.max(0, best - next) / (best + next + 0.007 + 0.014 * sky.uRain.value))
  }
  /** Every picture; what never moves is looked through again only after a few steps. */
  step(cam: THREE.Vector3) {
    if (this.from.distanceToSquared(cam) > 16) {
      this.from.copy(cam); const near = (q: { x: number; z: number }, d: number) => (q.x - cam.x) ** 2 + (q.z - cam.z) ** 2 < d * d
      this.about = this.spots.filter((q) => near(q, NEAR))
      this.lamps = this.all.filter((q) => near(q, 40))
    }
    let n = 0; const { P, L } = this, [w, s, a] = this.a
    const put = (x: number, z: number, turn: number, hx: number, hz: number, high: number, round: number, y: number, much: number) => {
      if (n >= MOST) return
      w.setXYZW(n, x, z, turn, y); s.setXYZW(n, hx, hz, high, round)
      const k = much && (x - cam.x) ** 2 + (z - cam.z) ** 2 < (ease.level ? 9 * 9 : 22 * 22) ? this.over(P.set(x, y, z), L) * much : 0, by = k > 0.01 ? high / Math.max(0.6, L.y - y - high) : 0, dx = (x - L.x) * by, dz = (z - L.z) * by, c = Math.cos(turn), q = Math.sin(turn)
      a.setXYZW(n++, c * dx - q * dz, q * dx + c * dz, k, by ? 0.02 + L.w * by : 0)
    }
    const level = (x: number, z: number) => this.town.level(x, z)
    for (const q of this.about) put(q.x, q.z, q.turn, q.hx, q.hz, q.high, q.round, q.y, 0)
    for (const q of this.town.crash?.loose ?? []) if ((q.x - cam.x) ** 2 + (q.z - cam.z) ** 2 < NEAR * NEAR) {
      const [hx, hz, high] = FORMS[q.form], y = level(q.x, q.z); if (q.y - y > high * 0.5 + 0.12) continue // on top of another, or in the air
      put(q.x, q.z, Math.atan2(2 * (q.b * q.d + q.a * q.c), 1 - 2 * (q.b * q.b + q.a * q.a)), hx, hz, high, q.form < 2 ? 1 : 0.1, y, 1)
    }
    for (const q of this.town.others?.['all'] ?? []) if (q.clear > 0.9 && (q.x - cam.x) ** 2 + (q.z - cam.z) ** 2 < (ease.level ? 9 * 9 : 22 * 22)) put(q.x, q.z, q.heading, 0.2, 0.13, 1.6 * q.tall, 1, q.y, 0.9)
    for (const b of this.a) b.needsUpdate = true
    ;(this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n
  }
}
