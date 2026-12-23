import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** What comes down on the street from above: rain, and an airliner on its way in to the old airport, which
 * until 1998 lay in the middle of the city. They turned over the rooftops, wheels down, minutes apart. */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Colour, and how much of it is its own light, for a whole piece. */
const tint = (g: THREE.BufferGeometry, hex: string) => {
  const n = g.getAttribute('position').count, c = new THREE.Color(hex), a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k)
  return g.index ? g.toNonIndexed() : g
}
/** A wing or a fin: a root section and a tip section, each from leading to trailing edge, with a rounded nose. */
const blade = (root: [THREE.Vector3, number, number], tip: [THREE.Vector3, number, number], up: THREE.Vector3) => {
  const cut = [[0, 0], [0.04, 0.32], [0.22, 0.5], [0.6, 0.32], [1, 0.02], [0.6, -0.26], [0.22, -0.4], [0.04, -0.26]]
  const ring = ([at, chord, thick]: [THREE.Vector3, number, number]) => cut.map(([u, v]) => at.clone().add(V(-u * chord, 0, 0)).addScaledVector(up, v * thick))
  const a = ring(root), b = ring(tip), out: number[] = []
  for (let i = 0; i < cut.length; i++) { const j = (i + 1) % cut.length; for (const p of [a[i], b[i], b[j], a[i], b[j], a[j]]) out.push(p.x, p.y, p.z) }
  for (let i = 1; i < cut.length - 1; i++) for (const p of [b[0], b[i + 1], b[i]]) out.push(p.x, p.y, p.z)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
  g.computeVertexNormals()
  return g
}

const START = 760, END = -620, SPEED = 66
export class Airliner {
  root = new THREE.Group()
  private craft = new THREE.Group()
  private u = { t: { value: 0 }, px: { value: 900 } }
  private x = END
  private due = 11
  /** how loud, 0 to 1, and how near overhead, for the ear and the ground */
  near = 0
  coming = false

  constructor() {
    const WHITE = '#c9ccd0', GREY = '#777c84', DARK = '#1a1c20', BLUE = '#1d3f78'
    const parts: THREE.BufferGeometry[] = []
    const add = (g: THREE.BufferGeometry, hex: string) => { parts.push(tint(g, hex)) }
    // the body, nose at +x
    const line = [[35, 0.02], [34.4, 0.9], [33, 1.75], [30.5, 2.6], [27, 3.1], [22, 3.25], [-14, 3.25], [-22, 2.75], [-29, 1.6], [-34, 0.55], [-35.5, 0.05]]
    const body = new THREE.LatheGeometry(line.map(([x, r]) => new THREE.Vector2(r, x)).reverse(), 28).rotateZ(-Math.PI / 2)
    const p = body.getAttribute('position')
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x < -14) p.setY(i, p.getY(i) + ((-14 - x) / 21) ** 1.6 * 2.1); if (x > 27) p.setY(i, p.getY(i) - ((x - 27) / 8) ** 2 * 0.8) }
    body.computeVertexNormals()
    add(body, WHITE)
    add(new THREE.SphereGeometry(1, 22, 14).scale(12, 2.5, 2.5).translate(19.5, 2.55, 0), WHITE) // the upper deck
    add(new THREE.SphereGeometry(1, 18, 10).scale(12, 1.4, 3.1).translate(-1, -2.75, 0), GREY)
    for (const s of [-1, 1]) {
      add(blade([V(10, -1.7, s * 2.2), 15.5, 1.9], [V(-14.5, 2.1, s * 32), 4, 0.35], V(0, 1, 0)), GREY)
      add(blade([V(-3.6, -2.5, s * 3), 5.2, 0.4], [V(-11.8, -0.6, s * 20), 3.2, 0.3], V(0.35, 1, 0)), GREY) // flaps, right down
      add(blade([V(-25, 1.9, s * 1), 8.5, 0.8], [V(-33.5, 3.1, s * 11), 2.8, 0.2], V(0, 1, 0)), GREY)
      for (const [x, y, z] of [[3.4, -3.5, 11.7], [-6.2, -2.3, 20.8]]) {
        add(new THREE.CylinderGeometry(1.42, 1.0, 5.2, 18, 1, true).rotateZ(-Math.PI / 2).translate(x, y, s * z), WHITE)
        add(new THREE.CylinderGeometry(1.3, 0.8, 0.1, 18).rotateZ(-Math.PI / 2).translate(x + 1.9, y, s * z), DARK)
        add(new THREE.ConeGeometry(0.85, 2.4, 14).rotateZ(Math.PI / 2).translate(x - 3.4, y, s * z), DARK)
        add(new THREE.BoxGeometry(4.4, 1.9, 0.3).translate(x - 1.6, y + 1.6, s * z), GREY)
      }
      for (const [x, z] of [[-2.2, 5.4], [-5.4, 1.9]]) {
        add(new THREE.CylinderGeometry(0.17, 0.17, 3.4, 8).translate(x, -4.3, s * z), GREY)
        for (const dx of [-0.75, 0.75]) for (const dz of [-0.55, 0.55]) add(new THREE.CylinderGeometry(0.62, 0.62, 0.42, 14).rotateX(Math.PI / 2).translate(x + dx, -6, s * z + dz), DARK)
      }
      add(new THREE.CylinderGeometry(0.55, 0.55, 0.34, 14).rotateX(Math.PI / 2).translate(25.5, -5.9, s * 0.42), DARK)
    }
    add(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 8).translate(25.5, -4.4, 0), GREY)
    add(blade([V(-20.5, 3.0, 0), 13, 1.0], [V(-33, 14.4, 0), 4.6, 0.35], V(0, 0, 1)), BLUE)
    const air = `vec3 air( vec3 c, float d ) { return mix( vec3( 0.030, 0.022, 0.034 ), c, exp( -pow( d * 0.0026, 1.6 ) ) ); }`
    const skin = new THREE.Mesh(mergeGeometries(parts)!, new THREE.ShaderMaterial({
      vertexColors: true, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 c, q, n, w; void main() { c = color; q = position; n = normalize( mat3( modelMatrix ) * normal ); vec4 a = modelMatrix * vec4( position, 1.0 ); w = a.xyz; gl_Position = projectionMatrix * viewMatrix * a; }',
      fragmentShader: `varying vec3 c, q, n, w; ${air}
        void main() {
          vec3 m = normalize( n ); if ( ! gl_FrontFacing ) m = -m; float down = 0.5 - 0.5 * m.y;
          // a city full of signs lights it from underneath
          vec3 neon = mix( vec3( 0.62, 0.22, 0.30 ), vec3( 0.20, 0.42, 0.52 ), smoothstep( -9.0, 9.0, q.z + q.x * 0.25 ) ) + vec3( 0.34, 0.24, 0.13 );
          vec3 o = c * ( neon * pow( down, 1.5 ) * 0.62 + vec3( 0.020, 0.024, 0.040 ) );
          o += c * vec3( 1.0, 0.93, 0.8 ) * 0.5 * smoothstep( 9.0, 1.0, distance( q, vec3( 9.0, -1.8, sign( q.z ) * 4.0 ) ) ); // its own lamps on the wing roots
          // cabin lights
          float side = step( 0.55, abs( normalize( vec3( 0.0, q.y - 0.4, q.z ) ).z ) ), row = step( abs( q.y - 0.75 ), 0.24 ) * step( abs( q.x - 1.0 ), 27.0 ) + step( abs( q.y - 3.35 ), 0.22 ) * step( abs( q.x - 19.0 ), 7.0 );
          o += side * row * step( abs( fract( q.x * 0.9 ) - 0.5 ), 0.22 ) * step( 1.6, abs( q.z ) ) * step( abs( q.z ), 3.4 ) * vec3( 1.0, 0.80, 0.52 ) * 0.9;
          gl_FragColor = vec4( air( o, distance( w, cameraPosition ) ), 1.0 );
        }`,
    }))
    skin.frustumCulled = false
    // its lamps: place, colour, size in metres, how they flash
    const lamps: [number, number, number, string, number, number][] = [
      [9.5, -1.6, 4.2, '#fff4de', 9, 0], [9.5, -1.6, -4.2, '#fff4de', 9, 0], [25.8, -4.2, 0, '#fff4de', 5, 0],
      [-14.6, 2.2, 32.2, '#33ff6a', 2.6, 0], [-14.6, 2.2, -32.2, '#ff3020', 2.6, 0], [-35.8, 2.6, 0, '#ffffff', 2.4, 0],
      [-3, -4.5, 0, '#ff2a18', 5, 1], [4, 5.4, 0, '#ff2a18', 4, 1], [-16.4, 2.3, 32.4, '#ffffff', 5.5, 2], [-16.4, 2.3, -32.4, '#ffffff', 5.5, 2],
    ]
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(([x, y, z]) => [x, y, z]), 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(lamps.flatMap((l) => new THREE.Color(l[3]).toArray()), 3))
    g.setAttribute('how', new THREE.Float32BufferAttribute(lamps.flatMap((l) => [l[4], l[5]]), 2))
    const m = new THREE.ShaderMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: `uniform float t, px; attribute vec2 how; varying vec3 c;
        void main() {
          vec4 a = modelMatrix * vec4( position, 1.0 ), v = viewMatrix * a; float d = length( v.xyz );
          float ahead = max( 0.0, dot( normalize( mat3( modelMatrix ) * vec3( 1.0, -0.06, 0.0 ) ), normalize( cameraPosition - a.xyz ) ) ), beam = step( 4.9, how.x ) * step( how.y, 0.5 );
          float on = how.y < 0.5 ? mix( 1.0, 0.10 + 3.4 * pow( ahead, 7.0 ), beam ) : how.y < 1.5 ? pow( max( 0.0, sin( t * 3.4 ) ), 10.0 ) * 1.6 : step( 0.93, fract( t * 0.85 ) ) * 2.6;
          c = color * on * exp( -d * 0.0011 );
          gl_PointSize = clamp( px * projectionMatrix[1][1] * how.x * 0.5 * ( 1.0 + beam * 1.6 * pow( ahead, 7.0 ) ) / max( 1.0, -v.z ), 3.0, 260.0 );
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: 'varying vec3 c; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; if ( d > 1.0 ) discard; gl_FragColor = vec4( c * ( 2.2 * smoothstep( 0.16, 0.0, d ) + 0.42 * pow( 1.0 - d, 3.0 ) ), 1.0 ); }',
    })
    const points = new THREE.Points(g, m), size = new THREE.Vector2()
    points.frustumCulled = false
    points.onBeforeRender = (r) => { this.u.px.value = r.getRenderTarget()?.height ?? r.getDrawingBufferSize(size).y; m.uniformsNeedUpdate = true }
    this.craft.add(skin, points)
    this.craft.rotation.order = 'YXZ'
    this.root.add(this.craft)
    this.fly()
  }

  /** Where it is on its way: round to the right on one wing, as they did over the rooftops, then level and down along the street. */
  private fly() {
    const x = this.x, far = Math.max(0, x - 60) / 700
    this.craft.position.set(x, 66 + x * 0.052 + far * far * 26, -17 - 215 * far * far)
    this.craft.rotation.set(0.5 * THREE.MathUtils.smoothstep(far, 0.04, 0.6) + Math.sin(this.u.t.value * 0.7) * 0.02, Math.PI + Math.atan(0.66 * far), 0.045)
  }
  /** Have one come now, from the side somebody is looking towards. */
  call(facing: number) { this.root.rotation.y = facing < 0 ? Math.PI : 0; this.x = START; this.coming = true }

  step(dt: number, cam: THREE.Vector3, facing: number) {
    this.u.t.value += dt
    if (!this.coming) { this.near = 0; this.root.visible = false; if ((this.due -= dt) < 0) this.call(facing); return }
    this.root.visible = true
    this.x -= SPEED * (1 - 0.32 * Math.exp(-(((this.x - 90) / 130) ** 2))) * dt // as it looks from below: the last stretch takes its time
    this.fly()
    const s = Math.cos(this.root.rotation.y), d = Math.hypot(this.x * s - cam.x, this.craft.position.y, this.craft.position.z)
    this.near = 1 / (1 + (d / 150) ** 2)
    if (this.x < END) { this.coming = false; this.due = 70 + Math.random() * 50 }
  }
  /** How far along the street from somebody, with a sign: still to come, or gone by. */
  ahead(x: number) { return this.x - x * Math.cos(this.root.rotation.y) }
}

/** Rain in the light of the signs: streaks round whoever is looking, and rings where they land. */
export function rain(box: Record<string, THREE.IUniform>, light: string, kerb: number, up: number) {
  const make = (n: number, vertex: string, fragment: string) => {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4)
    for (let i = 0; i < a.length; i++) a[i] = Math.random()
    g.index = q.index
    g.setAttribute('position', q.attributes.position)
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4))
    g.instanceCount = n
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: box as Record<string, THREE.IUniform>, vertexShader: `attribute vec4 seed; varying vec3 c; varying vec2 q; ${light}\n${vertex}`, fragmentShader: `varying vec3 c; varying vec2 q; ${fragment}` }))
    m.frustumCulled = false
    m.renderOrder = 7
    return m
  }
  // it falls on the road; under the shops' canopies it is dry
  const DRY = 'step( -8.6, p.z ) * step( p.z, 8.0 )'
  return [
    make(2400, `void main() {
      vec3 size = vec3( 30.0, 10.0, 17.0 ), lean = normalize( vec3( 0.10, -1.0, 0.05 ) );
      vec3 p = vec3( seed.x * size.x, fract( seed.y - t * ( 0.80 + 0.25 * seed.w ) ) * size.y, seed.z * size.z - 8.6 );
      p.x = mod( p.x - cameraPosition.x, size.x ) - size.x * 0.5 + cameraPosition.x; p.xz += lean.xz * ( size.y - p.y );
      float d = distance( p, cameraPosition ); vec3 side = normalize( cross( lean, cameraPosition - p ) );
      c = ( lit( p ) * 0.030 + vec3( 0.010, 0.011, 0.014 ) ) * ${DRY} * smoothstep( 0.9, 2.6, d ) * smoothstep( 16.0, 9.0, d ); q = position.xy + 0.5;
      p += side * position.x * ( 0.006 + d * 0.0011 ) + lean * position.y * ( 0.34 + 0.2 * seed.w );
      gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
    }`, 'void main() { gl_FragColor = vec4( c * smoothstep( 0.0, 0.5, q.x ) * smoothstep( 1.0, 0.5, q.x ) * 1.6 * q.y, 1.0 ); }'),
    make(700, `float h( float x ) { return fract( sin( x * 78.233 ) * 43758.5453 ); }
    void main() {
      float beat = t * ( 2.2 + seed.w ) + seed.y * 9.0, n = floor( beat ), a = fract( beat );
      vec3 p = vec3( h( n + seed.x * 91.0 ) * 24.0, 0.0, h( n * 1.7 + seed.z * 57.0 ) * 16.6 - 8.6 );
      p.x = mod( p.x - cameraPosition.x, 24.0 ) - 12.0 + cameraPosition.x; p.y = ( abs( p.z ) > ${kerb.toFixed(2)} ? ${up.toFixed(3)} : 0.0 ) + 0.012;
      c = ( lit( p + vec3( 0.0, 0.6, 0.0 ) ) * 0.075 + vec3( 0.012 ) ) * ( 1.0 - a ) * ( 1.0 - a ) * smoothstep( 12.0, 6.0, distance( p, cameraPosition ) ); q = position.xy * 2.0;
      p.xz += position.xy * ( 0.03 + 0.19 * sqrt( a ) );
      gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
    }`, 'void main() { float r = length( q ); gl_FragColor = vec4( c * ( smoothstep( 0.55, 0.82, r ) * smoothstep( 1.0, 0.86, r ) + 0.6 * smoothstep( 0.22, 0.0, r ) ), 1.0 ); }'),
  ]
}
