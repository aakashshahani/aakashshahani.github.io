import * as THREE from 'three'
import type { Crowd } from './people'
import { breath } from './night'

/** A crowd too big to model: every passenger photographed in a few poses and other clothes, once, when a place
 * first needs it. The pictures then stand in the seats, each turned to whoever is looking. They face -z. */

const COLS = 8, WIDE = 1.1, TALL = 2.2
const ROWS: { man: string; woman: string; act?: [string, string] }[] = [
  { man: 'sit', woman: 'fsit' },
  { man: 'idle', woman: 'fidle' },
  { man: 'idle', woman: 'fidle', act: ['excited', 'flaugh'] },
  { man: 'sit2', woman: 'fsit', act: ['think', 'fhair'] },
  { man: 'idle', woman: 'fidle' }, // seen from behind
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
  const mats: THREE.Material[] = [], bones: THREE.Skeleton[] = []
  for (let r = 0; r < ROWS.length; r++) for (let c = 0; c < COLS; c++) {
    const who = crowd.people[c].twin(r + 1), q = ROWS[r]
    who.move.pos.set((c + 0.5) * WIDE, 0, 0)
    who.move.heading = ((c * 0.37 + r * 0.61) % 1 - 0.5) * 0.9 + (r === BACK ? Math.PI : 0)
    who.move.rest(who.woman ? q.woman : q.man)
    who.move.animate(0.5)
    if (q.act) { who.move.gesture(q.act[who.woman ? 1 : 0]); for (let i = 0; i < 4; i++) who.move.animate(0.3 + c * 0.05) }
    who.place()
    who.root.position.y = r * TALL + 0.02
    scene.add(who.root)
    mats.push(...who.mats)
    who.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) bones.push(o.skeleton) })
    if (c % 2) await breath()
  }
  const rt = new THREE.WebGLRenderTarget(COLS * 160, ROWS.length * 320, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 })
  await renderer.compileAsync(scene, eye)
  const was = renderer.getRenderTarget(), auto = renderer.autoClear, back = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha()
  renderer.setClearColor(0, 0); renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(scene, eye)
  renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.setClearColor(back, a)
  for (const m of mats) m.dispose()
  for (const b of new Set(bones)) b.dispose()
  return rt.texture
}

/** Seats: where each one is (their feet, or the floor under the chair), whether they sit, and how much
 * light falls there. Whoever is `front` is only ever seen from the front, such as a shopkeeper. */
export async function gallery(renderer: THREE.WebGLRenderer, crowd: Crowd, seats: { x: number; y: number; z: number; sit: boolean; light: number; front?: boolean }[], box: Record<string, THREE.IUniform>, air: string) {
  const map = await (sheet ??= shoot(renderer, crowd).catch((err) => { sheet = null; throw err }))
  const at = new Float32Array(seats.length * 4), who = new Float32Array(seats.length * 4)
  let s = 11
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  r(); r()
  let last = -1
  seats.forEach((q, i) => {
    let c = Math.floor(r() * COLS); if (c === last) c = (c + 3) % COLS
    last = c
    at.set([q.x, q.y, q.z, 0.95 + r() * 0.1], i * 4)
    who.set([c, (q.sit ? (r() < 0.5 ? 0 : 3) : r() < 0.6 ? 1 : 2) + (q.front ? 10 : 0), r(), q.light * (0.8 + r() * 0.35)], i * 4)
  })
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3))
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('who', new THREE.InstancedBufferAttribute(who, 4)); g.instanceCount = seats.length
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...box, map: { value: map } },
    vertexShader: `attribute vec4 at; attribute vec4 who; uniform float t, cheer; varying vec2 q; varying vec3 w; varying float k;
      void main() {
        vec2 d = normalize( cameraPosition.xz - at.xz ); float pose = mod( who.y, 10.0 ), row = who.y < 9.0 && ( pose == 1.0 || pose == 2.0 ) && d.y > 0.0 ? ${BACK}.0 : pose; w = at.xyz + vec3( d.y, 0.0, -d.x ) * position.x * ${WIDE} * at.w + vec3( 0.0, position.y * ${TALL} * at.w, 0.0 );
        if ( pose == 1.0 || pose == 2.0 ) w.y += cheer * 0.16 * step( 0.35, who.z ) * abs( sin( t * 6.5 + who.z * 40.0 ) ); // on their feet at the finish
        q = ( vec2( who.x + 0.5 + position.x * ( who.z < 0.5 ? 0.97 : -0.97 ), row + position.y * 0.985 ) ) / vec2( ${COLS}.0, ${ROWS.length}.0 ); k = who.w;
        gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
      }`,
    fragmentShader: `uniform sampler2D map; varying vec2 q; varying vec3 w; varying float k; ${air}
      void main() { vec4 a = texture2D( map, q ); if ( a.a < 0.42 ) discard; gl_FragColor = vec4( air( a.rgb / a.a * k, w ), 1.0 ); }`,
  }))
  m.frustumCulled = false
  return m
}
