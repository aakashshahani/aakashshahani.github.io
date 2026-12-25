import * as THREE from 'three'
import { gale } from './gale'
import { DAYLIGHT, NOISE, sky } from './light'

/** Rain over the city. The drops live in a box that goes along with the camera; each one knows from the height
 * picture whether something stands over it, so under a roof or a tree it is dry. Where they land there are rings. */
export class Rain {
  root = new THREE.Group()
  private flash = 0
  private next = 9
  onFlash = () => {}
  constructor(drops: number) {
    this.root.add(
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
        float d = distance( p, cameraPosition ), dry = step( tall( p.xz, 0.0 ) - 0.7, p.y ); p.y = max( p.y, tall( p.xz, 0.0 ) ) + 0.025;
        c = ( min( lamps( p, vec3( 0.0, 1.0, 0.0 ) ), vec3( 1.4 ) ) * 0.16 + 0.018 ) * dry * ( 1.0 - a ) * ( 1.0 - a ) * smoothstep( 13.0, 7.0, d ) * step( seed.w, uRain * 1.05 ); q = position.xy * 2.0;
        p.xz += position.xy * ( 0.03 + 0.19 * sqrt( a ) );
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );`, 'float r = length( q ); gl_FragColor = vec4( c * ( smoothstep( 0.55, 0.82, r ) * smoothstep( 1.0, 0.86, r ) + 0.6 * smoothstep( 0.22, 0.0, r ) ), 1.0 );'),
    )
    this.root.visible = false
  }
  private make(n: number, vertex: string, fragment: string) {
    const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4)
    for (let i = 0; i < a.length; i++) a[i] = Math.random()
    g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...sky, uGale: gale.uGale, uMore: gale.uMore, uBlow: gale.uBlow },
      vertexShader: `attribute vec4 seed; uniform float uGale, uMore; uniform vec2 uBlow; varying vec3 c; varying vec2 q; ${NOISE} ${DAYLIGHT.replaceAll('gl_FragCoord.xy', 'vec2( 0.0 )')} void main() { ${vertex} }`, fragmentShader: `varying vec3 c; varying vec2 q; void main() { ${fragment} }` }))
    m.frustumCulled = false; m.renderOrder = 7
    return m
  }
  /** is it raining on this spot? Set by the city, which knows what stands over it */
  on: (p: THREE.Vector3) => boolean = () => true
  /** in a storm, how brightly the clouds are lit just now; otherwise they light up by themselves now and then */
  storm: number | null = null
  /** `to` is how hard it should be raining, 0 to 1; it takes a few seconds to get there */
  step(dt: number, to: number, still: boolean) {
    const r = sky.uRain; r.value += THREE.MathUtils.clamp(to - r.value, -dt / 3.5, dt / 3.5); this.root.visible = r.value > 0.01
    // now and then the clouds light up, once and softly
    if (this.storm !== null) { this.flash = 0; sky.uFlash.value = this.storm * r.value; return }
    if (r.value > 0.9 && !still && (this.next -= dt) < 0) { this.next = 16 + Math.random() * 18; this.flash = 1; this.onFlash() }
    this.flash = Math.max(0, this.flash - dt * 1.6); sky.uFlash.value = this.flash * this.flash * r.value
  }
}
