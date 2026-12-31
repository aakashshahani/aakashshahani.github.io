import * as THREE from 'three'
import { compiled } from './compiled.ts'
import type { Crowd } from './people'
import { breath } from './night'

/** A crowd too big to model: every passenger photographed in a few poses and other clothes, once, when a place
 * first needs it. The pictures then stand in the seats, each turned to whoever is looking. They face -z. */

const COLS = 8, W = COLS * 160, H = 7 * 320, WIDE = 1.1, TALL = 2.2
const ROWS: { man: string; woman: string; act?: [string, string]; turn?: number }[] = [
  { man: 'sit', woman: 'fsit' },
  { man: 'idle', woman: 'fidle' },
  { man: 'idle', woman: 'fidle', act: ['excited', 'flaugh'] },
  { man: 'sit2', woman: 'fsit', act: ['think', 'fhair'] },
  { man: 'idle', woman: 'fidle', turn: Math.PI }, // seen from behind
  { man: 'sit', woman: 'fsit', turn: Math.PI / 2 }, // on a bus, from the side
  { man: 'sit', woman: 'fsit', turn: Math.PI },
]
const BACK = 4
let sheet: Promise<THREE.Texture> | null = null

async function shoot(renderer: THREE.WebGLRenderer, crowd: Crowd) {
  const scene = new THREE.Scene(), eye = new THREE.OrthographicCamera(0, COLS * WIDE, ROWS.length * TALL, 0, 0.1, 20)
  eye.position.z = 10
  // floodlights over the course in front of them, and the lamps under the roof
  const sun = new THREE.DirectionalLight('#fff6e6', 2.6), other = new THREE.DirectionalLight('#dfe8ff', 1.5)
  sun.position.set(3, 4, 5); other.position.set(-5, 3, 4)
  scene.add(sun, other, new THREE.HemisphereLight('#ffe9cc', '#4a4e58', 1.5))
  const mats: THREE.Material[] = [], bones: THREE.Skeleton[] = [], ready: Promise<unknown>[] = [], rows: THREE.Object3D[][] = ROWS.map(() => [])
  // drawn with smooth edges, then copied to a picture a quarter of the size in memory: square roots, so that dark clothes keep their folds
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 })
  const out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 })
  const copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { map: { value: rt.texture } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: 'uniform sampler2D map; varying vec2 u; void main() { vec4 a = texture2D( map, u ); gl_FragColor = vec4( sqrt( clamp( a.rgb * 0.5, 0.0, 1.0 ) ), a.a ); }' }))
  copy.frustumCulled = false
  const draw = (what: THREE.Object3D, to: THREE.WebGLRenderTarget, clean: boolean) => {
    const was = renderer.getRenderTarget(), auto = renderer.autoClear, back = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha()
    renderer.setClearColor(0, 0); renderer.autoClear = clean; renderer.setRenderTarget(to); renderer.render(what, eye)
    renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.setClearColor(back, a)
  }
  draw(copy, out, true); await breath() // its shader first: later it would wait behind the big ones, and the whole page with it
  for (let r = 0; r < ROWS.length; r++) for (let c = 0; c < COLS; c++) {
    const who = crowd.people[c].twin(r + 1), q = ROWS[r]
    who.move.pos.set((c + 0.5) * WIDE, 0, 0)
    who.move.heading = ((c * 0.37 + r * 0.61) % 1 - 0.5) * (r > BACK ? 0.3 : 0.9) + (q.turn ?? 0)
    who.move.rest(who.woman ? q.woman : q.man)
    who.move.animate(0.5)
    if (q.act) { who.move.gesture(q.act[who.woman ? 1 : 0]); for (let i = 0; i < 4; i++) who.move.animate(0.3 + c * 0.05) }
    who.place()
    who.root.position.y = r * TALL + 0.02
    scene.add(who.root)
    mats.push(...who.mats)
    who.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) bones.push(o.skeleton) })
    // one at a time, or the picture on screen would stop; and with the target in place, because the shaders depend on it
    const now = renderer.getRenderTarget(); renderer.setRenderTarget(rt); ready.push(compiled(renderer, who.root, eye, scene)); renderer.setRenderTarget(now)
    rows[r].push(who.root)
    await breath()
  }
  await Promise.all(ready); await breath()
  for (let r = 0; r < ROWS.length; r++) { rows.forEach((l, i) => l.forEach((o) => { o.visible = i === r })); draw(scene, rt, r === 0); await breath() }
  draw(copy, out, true)
  rt.dispose(); copy.geometry.dispose(); copy.material.dispose()
  for (const m of mats) m.dispose()
  for (const b of new Set(bones)) b.dispose()
  return out.texture
}
const pictures = (renderer: THREE.WebGLRenderer, crowd: Crowd) => sheet ??= shoot(renderer, crowd).catch((err) => { sheet = null; throw err })
const READ = 'uniform sampler2D map; vec3 seen( vec4 a ) { return a.rgb * a.rgb * 2.0 / a.a; }'

/** People on seats that move: one for each instance, facing its +x, with the seat at its origin. */
export async function riders(renderer: THREE.WebGLRenderer, crowd: Crowd, n: number, vests = false) {
  const map = await pictures(renderer, crowd), g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), who = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) who.set([(i * 5 + (i >> 3) * 3) % COLS, (i * 0.618) % 1], i * 2)
  g.setAttribute('who', new THREE.InstancedBufferAttribute(who, 2))
  return new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    uniforms: { map: { value: map } },
    vertexShader: `attribute vec2 who; varying vec2 q; varying float k; varying vec2 h;
      void main() {
        vec3 o = instanceMatrix[ 3 ].xyz, x = instanceMatrix[ 0 ].xyz; float size = length( x ); vec2 f = normalize( x.xz + 1e-6 ), d = normalize( cameraPosition.xz - o.xz );
        float to = dot( f, d ), side = f.x * d.y - f.y * d.x, flip = 1.0, row = to > 0.75 ? ( who.y < 0.5 ? 0.0 : 3.0 ) : to < -0.75 ? 6.0 : 5.0; if ( row == 5.0 && side < 0.0 ) flip = -1.0;
        vec3 w = o + size * ( vec3( d.y, 0.0, -d.x ) * position.x * ${WIDE} + vec3( 0.0, position.y * ${TALL} - 0.47, 0.0 ) ); h = position.xy * vec2( ${WIDE}, ${TALL} );
        q = vec2( who.x + 0.5 + position.x * 0.97 * flip, row + position.y * 0.985 ) / vec2( ${COLS}.0, ${ROWS.length}.0 ); k = 0.26 + 0.12 * who.y;
        gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
      }`,
    fragmentShader: `${READ} varying vec2 q; varying float k; varying vec2 h; void main() { vec4 a = texture2D( map, q ); if ( a.a < 0.42 ) discard; vec3 c = seen( a );
      ${vests ? 'c = mix( c, vec3( 0.62, 0.022, 0.018 ) * ( 0.45 + 1.1 * min( dot( c, vec3( 0.33 ) ), 0.8 ) ), smoothstep( 0.175, 0.165, abs( h.x ) ) * smoothstep( 0.52, 0.54, h.y ) * smoothstep( 1.09, 1.07, h.y + 0.5 * abs( h.x ) ) );' : ''}
      gl_FragColor = vec4( c * k * ${vests ? '1.5' : '1.0'} * vec3( 1.0, 0.92, 0.80 ), 1.0 ); }`,
  }), n)
}

/** Seats: where each one is (their feet, or the floor under the chair), whether they sit, and how much
 * light falls there. With `away` they face +z instead. Whoever is `front` is only ever seen from the front, such as a shopkeeper. */
export async function gallery(renderer: THREE.WebGLRenderer, crowd: Crowd, seats: { x: number; y: number; z: number; sit: boolean; light: number; front?: boolean; who?: number }[], box: Record<string, THREE.IUniform>, air: string, away = false, real = { value: 0 }) {
  const map = await pictures(renderer, crowd)
  const at = new Float32Array(seats.length * 4), who = new Float32Array(seats.length * 4)
  let s = 11
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  r(); r()
  const last: number[] = []
  seats.forEach((q, i) => {
    let c = q.who ?? Math.floor(r() * COLS)
    while (q.who === undefined && last.includes(c)) c = (c + 3) % COLS
    if (last.push(c) > 4) last.shift()
    at.set([q.x, q.y, q.z, 0.95 + r() * 0.1], i * 4)
    who.set([c, (q.sit ? (r() < 0.5 ? 0 : 3) : r() < 0.6 ? 1 : 2) + (q.front ? 10 : 0), r(), q.light * (0.8 + r() * 0.35)], i * 4)
  })
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3))
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('who', new THREE.InstancedBufferAttribute(who, 4)); g.instanceCount = seats.length
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...box, map: { value: map }, real },
    vertexShader: `attribute vec4 at; attribute vec4 who; uniform float t, cheer; varying vec2 q; varying vec3 w; varying float k, off;
      void main() {
        vec3 o = ( modelMatrix * vec4( at.xyz, 1.0 ) ).xyz; vec2 e = cameraPosition.xz - o.xz, d = normalize( e ); float pose = mod( who.y, 10.0 ), row = pose;
        if ( who.y < 9.0 && d.y ${away ? '<' : '>'} 0.0 ) row = pose == 1.0 || pose == 2.0 ? ${BACK}.0 : 6.0; // seen from behind
        w = o + step( 0.7, length( e ) ) * vec3( d.y, 0.0, -d.x ) * position.x * ${WIDE} * at.w + vec3( 0.0, position.y * ${TALL} * at.w, 0.0 ); // the step: nobody flat against the camera
        if ( pose == 1.0 || pose == 2.0 ) w.y += cheer * 0.16 * step( 0.35, who.z ) * abs( sin( t * 6.5 + who.z * 40.0 ) ); // on their feet at the finish
        q = ( vec2( who.x + 0.5 + position.x * ( who.z < 0.5 ? 0.97 : -0.97 ), row + position.y * 0.985 ) ) / vec2( ${COLS}.0, ${ROWS.length}.0 ); k = who.w; off = distance( cameraPosition, o + vec3( 0.0, 1.4, 0.0 ) );
        gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
      }`,
    fragmentShader: `${READ} uniform float real; varying vec2 q; varying vec3 w; varying float k, off; ${air}
      void main() { vec4 a = texture2D( map, q ); if ( a.a < 0.42 ) discard;
        if ( off < real && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= ( off - real ) * 0.25 + 1.0 ) discard; // from here on somebody real stands there
        gl_FragColor = vec4( air( seen( a ) * k, w ), 1.0 ); }`,
  }))
  m.frustumCulled = false
  // where their feet meet the ground
  const f = new THREE.InstancedBufferGeometry()
  f.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); f.setAttribute('at', g.getAttribute('at')); f.setAttribute('who', g.getAttribute('who')); f.instanceCount = seats.length
  const shade = new THREE.Mesh(f, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 at, who; varying vec2 q; void main() { float pose = mod( who.y, 10.0 ), on = pose == 1.0 || pose == 2.0 ? 1.0 : 0.0; q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( at.xyz + vec3( position.x * 0.42, 0.012, position.z * 0.32 ) * on, 1.0 ); }',
    fragmentShader: 'varying vec2 q; void main() { float r = length( q ); gl_FragColor = vec4( 0.0, 0.0, 0.0, 0.62 * pow( max( 0.0, 1.0 - r ), 1.4 ) ); }' }))
  shade.frustumCulled = false; shade.renderOrder = 1
  m.add(shade)
  return m
}
