import * as THREE from 'three'
import type { City } from '../city'
import { dew } from '../lens'
import { Contact, heads } from './contact'
import { gale } from './gale'
import { shine, soak } from './ground'
import { Haze, type Lantern } from './haze'
import { DAYLIGHT, NOISE, PUDDLE, sky } from './light'

/** Rain over the city. The drops live in a box that goes along with the camera; each one knows from the height
 * picture whether something stands over it, so under a roof or a tree it is dry. Where they land in a puddle there is a ring, and on
 * wet stone a speck that is gone at once. With it goes what else there is of wet and shade near the ground: see haze.ts and contact.ts. */
export class Rain {
  root = new THREE.Group()
  private fall = new THREE.Group()
  private haze: Haze | null = null
  private contact: Contact | null = null
  private lamps: Lantern[] = []
  private flash = 0
  private next = 9
  onFlash = () => {}
  constructor(drops: number) {
    this.root.add(this.fall)
    this.fall.add(
      this.make(drops, `
        vec3 size = vec3( 34.0, 17.0, 34.0 ), lean = normalize( mix( vec3( 0.13, -1.0, 0.06 ), vec3( uBlow.x * 1.7, -1.0, uBlow.y * 1.7 ), uGale ) ); float T = t + uMore;
        vec3 p = vec3( seed.x, fract( seed.y - T * ( 0.72 + 0.22 * seed.w ) ), seed.z ) * size; p.xz += lean.xz * -p.y / mix( 1.0, -lean.y, uGale );
        p = mod( p - cameraPosition, size ) - size * 0.5 + cameraPosition;
        float d = distance( p, cameraPosition ), dry = step( tall( p.xz, 0.0 ) - 0.4, p.y ) * step( tall( cameraPosition.xz, 0.0 ) - 9.0, p.y );
        vec3 side = normalize( cross( lean, cameraPosition - p ) ), glow = lamps( p, vec3( 0.0, 1.0, 0.0 ) );
        c = ( min( glow, vec3( 1.6 ) ) * 0.085 + heaven( vec3( 0.0, 0.4, 0.0 ) ) * 0.16 + 0.012 ) * dry * smoothstep( 1.0, 3.0, d ) * smoothstep( 17.0, 10.0, d ) * step( seed.w, uRain * 1.05 ); q = position.xy + 0.5;
        if ( uGale > 0.0 ) c *= 1.0 + uGale * ( 1.9 * smoothstep( 0.35, 0.75, ns( p.xz * 0.09 - uBlow * t * 1.9 ) ) - 0.25 ); // it comes in sheets
        p += side * position.x * ( 0.007 + d * 0.0013 ) + lean * position.y * ( 0.42 + 0.3 * seed.w ) * ( 1.0 + 1.1 * uGale );
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );`, 'gl_FragColor = vec4( c * smoothstep( 0.0, 0.5, q.x ) * smoothstep( 1.0, 0.5, q.x ) * 1.7 * q.y, 1.0 );'),
      this.make(Math.round(drops / 3), `
        float beat = t * ( 2.1 + seed.w ) + seed.y * 9.0, n = floor( beat ), a = fract( beat ); vec2 size = vec2( 26.0 );
        vec3 p = vec3( fract( sin( n * 12.99 + seed.x * 91.0 ) * 43758.5 ) * size.x, 0.0, fract( sin( n * 7.23 + seed.z * 57.0 ) * 24634.6 ) * size.y );
        p.xz = mod( p.xz - cameraPosition.xz, size ) - size * 0.5 + cameraPosition.xz; vec2 u = ( p.xz - AREA.xy ) / AREA.zw; p.y = textureLod( uLamp, u, 0.0 ).a * 64.0;
        float d = distance( p, cameraPosition ), dry = step( tall( p.xz, 0.0 ) - 0.7, p.y ); ring = smoothstep( 0.05, 0.4, pool( dips( p.xz ), uSoak.x ) ); p.y = max( p.y, tall( p.xz, 0.0 ) ) + 0.025; a = min( 1.0, a * mix( 3.6, 1.0, ring ) );
        c = ( min( lamps( p, vec3( 0.0, 1.0, 0.0 ) ), vec3( 1.4 ) ) * 0.16 + 0.018 ) * dry * ( 1.0 - a ) * ( 1.0 - a ) * smoothstep( 13.0, 7.0, d ) * step( seed.w, uRain * 1.05 ); q = position.xy * 2.0;
        p.xz += position.xy * mix( 0.035 + 0.02 * a, 0.03 + 0.19 * sqrt( a ), ring );
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );`, 'float r = length( q ); gl_FragColor = vec4( c * mix( 0.9 * smoothstep( 1.0, 0.1, r ), smoothstep( 0.55, 0.82, r ) * smoothstep( 1.0, 0.86, r ) + 0.6 * smoothstep( 0.22, 0.0, r ), ring ), 1.0 );'),
    )
    this.fall.visible = false
  }
  private make(n: number, vertex: string, fragment: string) {
    const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4)
    for (let i = 0; i < a.length; i++) a[i] = Math.random()
    g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...sky, uSoak: shine.uSoak, uGale: gale.uGale, uMore: gale.uMore, uBlow: gale.uBlow },
      vertexShader: `attribute vec4 seed; uniform float uGale, uMore; uniform vec2 uBlow, uSoak; varying vec3 c; varying vec2 q; varying float ring; ${NOISE} ${PUDDLE} ${DAYLIGHT.replaceAll('gl_FragCoord.xy', 'vec2( 0.0 )')} void main() { ${vertex} }`, fragmentShader: `varying vec3 c; varying vec2 q; varying float ring; void main() { ${fragment} }` }))
    m.frustumCulled = false; m.renderOrder = 7
    return m
  }
  /** is it raining on this spot? Set by the city, which knows what stands over it */
  on: (p: THREE.Vector3) => boolean = () => true
  /** in a storm, how brightly the clouds are lit just now; otherwise they light up by themselves now and then */
  storm: number | null = null
  /** `to` is how hard it should be raining, 0 to 1; it takes a few seconds to get there */
  step(dt: number, to: number, still: boolean, town?: City) {
    if (town) this.near(dt, still, town)
    const r = sky.uRain; r.value += THREE.MathUtils.clamp(to - r.value, -dt / 3.5, dt / 3.5); soak(dt, r.value, to); this.fall.visible = r.value > 0.01
    // now and then the clouds light up, once and softly
    if (this.storm !== null) { this.flash = 0; sky.uFlash.value = this.storm * r.value; return }
    if (r.value > 0.9 && !still && (this.next -= dt) < 0) { this.next = 16 + Math.random() * 18; this.flash = 1; this.onFlash() }
    this.flash = Math.max(0, this.flash - dt * 1.6); sky.uFlash.value = this.flash * this.flash * r.value
  }
  private looked = 0
  private splashed = 0
  /** Asked for before the city is on show, so that its shaders are built along with all others. */
  shade(town: City) {
    if (this.contact) return
    this.contact = new Contact(town); this.haze = new Haze(); this.lamps = heads(town); this.root.add(this.contact.mesh, this.haze.root)
  }
  /** Once the city stands: the shade under things, the light in the air, and what gets on the lens. */
  private near(dt: number, still: boolean, town: City) {
    if (!town.plants || !town.cars || !town.posts.length) return
    this.shade(town)
    const cam = town['e'].camera, p = cam.position, m = cam.matrixWorld.elements; this.contact!.step(p); this.haze!.step(p, this.lamps, town.cars.near.map((c) => ({ ...c, y: town.level(c.x, c.z) })), sky.uDusk.value > 0.12, sky.uRain.value > 0.02)
    // looking up into it, for the first moments, or a bus that goes by through the wet; never in front of a wall with a screen
    const wet = sky.uRain.value > 0.5 && !still && this.on(p) && !town.sight, up = -m[9]
    this.looked = up > 0.12 ? this.looked + dt : Math.max(0, this.looked - dt * 0.5)
    if (wet && up > 0.12 && this.looked < 2.5) dew.on(Math.min(0.6, up * 1.8), dt)
    if ((this.splashed -= dt) < 0 && wet && town.cars.near.some((c) => c.kind !== 'taxi' && c.v > 4 && Math.hypot(c.x - p.x, c.z - p.z) < 5.5)) { this.splashed = 6; dew.on(0.85, 1) }
    if (still) dew.much = 0
  }
}
