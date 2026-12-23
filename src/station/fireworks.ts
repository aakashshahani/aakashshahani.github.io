import * as THREE from 'three'

/** Shells over the harbour: each goes up on a thin trail, opens into a ball, a ring or a willow, and falls. */
const SHELLS = 7, STARS = 460, SPAN = 3.6
const COLOURS = ['#ff5a4a', '#ffd36b', '#7fe0ff', '#ff8fe0', '#9dff9a', '#fff0d0', '#b59bff']

export class Fireworks {
  points: THREE.Points
  lamp = new THREE.PointLight('#fff', 0, 0, 1.6)
  private u = { t: { value: 0 }, px: { value: 900 }, big: { value: 1 }, sea: { value: 0 } }
  private where: () => [number, number, number]
  private from: THREE.BufferAttribute
  private hue: THREE.BufferAttribute
  private due: number[] = []
  private left = 0

  /** Where a shell may open; how much larger than life, for a show seen from far off; and how high the water lies. */
  constructor(where: () => [number, number, number] = () => [-40 + Math.random() * 430, 120 + Math.random() * 95, -430 - Math.random() * 90], big = 1, sea = 0) {
    this.where = where
    this.u.big.value = big
    this.u.sea.value = sea
    const n = SHELLS * STARS
    const way = new Float32Array(n * 4), g = new THREE.BufferGeometry()
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, y = Math.random() * 2 - 1, r = Math.sqrt(1 - y * y)
      way.set([r * Math.cos(a), y, r * Math.sin(a), Math.random()], i * 4)
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('way', new THREE.BufferAttribute(way, 4))
    this.from = new THREE.BufferAttribute(new Float32Array(n * 4).fill(-99), 4)
    this.hue = new THREE.BufferAttribute(new Float32Array(n * 4), 4)
    g.setAttribute('from', this.from) // where it opens, and when
    g.setAttribute('hue', this.hue) // its colour, and which kind it is
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: `
        uniform float t, px, big, sea; attribute vec4 way, from, hue; varying vec3 c;
        void main() {
          float a = t - from.w, up = 1.1; vec3 p = from.xyz; float bright = 0.0;
          if ( a > -up && a < 0.0 ) { // climbing
            float k = 1.0 + a / up - way.w * 0.10; p.y = sea + ( p.y - sea ) * ( 1.0 - pow( 1.0 - max( k, 0.0 ), 2.2 ) ); p.x += ( way.x ) * 0.8; bright = 0.5 * step( way.w, 0.12 ) * step( 0.0, k );
            c = vec3( 1.0, 0.8, 0.5 );
          } else if ( a >= 0.0 && a < ${SPAN.toFixed(1)} ) {
            float willow = step( 1.5, hue.w ), ring = step( 0.5, hue.w ) * ( 1.0 - willow );
            vec3 d = way.xyz; d.y = mix( d.y, d.y * 0.10 + d.x * 0.35, ring ); if ( ring > 0.5 ) d = normalize( d );
            float size = mix( 92.0, 74.0, willow ) * ( ring > 0.5 ? 1.0 : 0.72 + 0.28 * way.w );
            p += d * size * big * ( 1.0 - exp( -a * 2.3 ) ); p.y -= mix( 7.0, 13.0, willow ) * big * a * a;
            float fade = 1.0 - smoothstep( mix( 1.2, 2.2, willow ), ${SPAN.toFixed(1)}, a + way.w * 0.6 );
            bright = fade * ( 0.65 + 0.5 * step( 0.5, fract( way.w * 17.0 + a * 9.0 ) ) * smoothstep( 0.9, 1.5, a ) + 1.6 * exp( -a * 7.0 ) );
            c = mix( hue.rgb, vec3( 1.0, 0.78, 0.42 ), willow * smoothstep( 0.3, 1.0, a ) );
          }
          c *= bright * 1.5;
          vec4 v = viewMatrix * vec4( p, 1.0 );
          gl_PointSize = bright > 0.004 ? clamp( px * projectionMatrix[1][1] * 2.7 * big / max( 1.0, -v.z ), 2.6, 18.0 ) : 0.0;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: 'varying vec3 c; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; if ( d > 1.0 ) discard; gl_FragColor = vec4( c * ( 1.6 * smoothstep( 0.5, 0.0, d ) + 0.3 * pow( 1.0 - d, 2.0 ) ), 1.0 ); }',
    })
    this.points = new THREE.Points(g, m)
    this.points.frustumCulled = false
    this.points.renderOrder = 6
    const size = new THREE.Vector2()
    this.points.onBeforeRender = (r) => { this.u.px.value = r.getRenderTarget()?.height ?? r.getDrawingBufferSize(size).y; m.uniformsNeedUpdate = true }
  }

  onBang: (() => void) | null = null
  private bangs: number[] = []
  start(secs = 60) {
    this.left = secs
    this.due = Array.from({ length: SHELLS }, (_, i) => this.u.t.value + 0.8 + i * 0.62)
  }
  step(dt: number) {
    if (this.left <= 0 && this.lamp.intensity < 1) return
    this.left -= dt
    const t = (this.u.t.value += dt)
    this.lamp.intensity *= Math.exp(-dt * 2.6)
    this.bangs = this.bangs.filter((b) => { if (t < b) return true; this.lamp.intensity = 90000; this.onBang?.(); return false })
    if (this.left < 4) return
    this.due.forEach((d, i) => {
      if (t < d) return
      const [x, y, z] = this.where(), at = t + 1.1
      const c = new THREE.Color(COLOURS[Math.floor(Math.random() * COLOURS.length)]), kind = Math.floor(Math.random() * 3)
      for (let j = i * STARS; j < (i + 1) * STARS; j++) { this.from.setXYZW(j, x, y, z, at); this.hue.setXYZW(j, c.r, c.g, c.b, kind) }
      this.from.needsUpdate = this.hue.needsUpdate = true
      this.lamp.position.set(x, y, z)
      this.lamp.color.copy(c)
      this.bangs.push(at)
      this.due[i] = at + SPAN + Math.random() * 0.8
    })
  }
}
