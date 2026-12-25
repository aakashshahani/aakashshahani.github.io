import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { ease, type Engine, type Pose } from './engine'
import { among, aside, blocks, pass, WEAR, WIDE, type Body, type View } from './aside'
import { loadMoves, Mover, Stance, turnTo } from './moves'
import { Umbrella } from './umbrella'
import { bumps, recoil, shove } from './bump'
import { away, FOOD, handing, Meal, piece, REACH, STEP, TAKEN, type Food } from './food'
import { munch } from './munch'
import { apart, claps, Legs, rising, SEAT, SIGN, sitting, strength, type Chair, type Sign } from './poses'
import { GRIP, Hand, HELD } from './hands'
import { Follow } from './follow'
import { Feet } from './feet'
import { aim, morsel, ware } from './loose'
import { bask, lit } from './city/light'
import { answers, Regard, stir, type News } from './city/stir'
import { arms, RISE, whole, type Sudden } from './city/acts'

/** The man in black, who walks through all of this, and the passengers in the train. */

export const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

const coming = new Map<string, Promise<ArrayBuffer>>()
/** Start fetching these now, before there is anything to put them in. */
export function send(...urls: string[]) {
  for (const u of urls) if (!coming.has(u)) {
    const p = fetch(u).then((r) => { if (!r.ok) throw new Error(`${r.status} ${u}`); return r.arrayBuffer() })
    p.catch(() => coming.delete(u))
    coming.set(u, p)
  }
}
export async function fetched(url: string) {
  send(url)
  const data = await coming.get(url)!
  coming.delete(url)
  return loader.parseAsync(data, '')
}

/** A soft dark patch, so feet meet the floor. */
export function shade(w: number, d: number) {
  const el = document.createElement('canvas')
  el.width = el.height = 128
  const c = el.getContext('2d')!
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 62)
  g.addColorStop(0, 'rgba(0,0,0,.78)')
  g.addColorStop(0.45, 'rgba(0,0,0,.4)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(el), transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.006
  m.renderOrder = 2
  return m
}

const SOLE = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2)
/** The shadow somebody stands in: faint under the body, dark where a sole touches, gone where a foot is lifted. */
export function footing(who: Person) {
  const u = { l: { value: new THREE.Vector3() }, r: { value: new THREE.Vector3() }, clear: who.clear }
  const m = new THREE.Mesh(SOLE, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `uniform vec3 l, r; uniform float clear; varying vec2 p;
      float sole( vec3 f ) { vec2 d = ( p - f.xz - vec2( 0.0, 0.055 ) ) / vec2( 0.105, 0.19 ); return 0.85 * exp( -dot( d, d ) * 0.9 ) * ( 1.0 - smoothstep( 0.13, 0.30, f.y ) ); }
      void main() { vec2 b = p - 0.5 * ( l.xz + r.xz ); gl_FragColor = vec4( 0.0, 0.0, 0.0, ( 1.0 - ( 1.0 - 0.66 * exp( -dot( b, b ) / 0.15 ) ) * ( 1.0 - sole( l ) ) * ( 1.0 - sole( r ) ) ) * clear * smoothstep( 0.74, 0.5, length( p ) ) ); }`,
  }))
  const at = (['L', 'R'] as const).map((s) => who.body.getObjectByName(`Bip01_${s}_Foot`)!), back = new THREE.Matrix4()
  m.onBeforeRender = () => {
    back.copy(who.root.matrixWorld).invert()
    u.l.value.setFromMatrixPosition(at[0].matrixWorld).applyMatrix4(back); u.r.value.setFromMatrixPosition(at[1].matrixWorld).applyMatrix4(back)
    m.material.uniformsNeedUpdate = true
  }
  m.position.y = 0.008
  m.renderOrder = 2
  m.frustumCulled = false
  return m
}

/** how many of each passenger are about already */
const copies = new Map<number, number>([[6, 1]]) // the pink jumper of the seventh looks like bare skin under warm lamps: never her own clothes

/** where the eyes are on the sheet with the head */
const IRIS: Record<string, THREE.Vector2> = { p: new THREE.Vector2(0.2625, 0.932), p5: new THREE.Vector2(0.1885, 0.717) }, NOWHERE = new THREE.Vector2(9, 9)

/** Prints and makers' names that came with two of the bodies: where they are on the sheet, a second one, and the cloth that
 * goes over them (last figure 1: over the pale letters only) */
const PRINT: Record<string, [THREE.Vector4, THREE.Vector4, THREE.Vector4]> = {
  p5: [new THREE.Vector4(0.522, 0.498, 0.562, 0.519), new THREE.Vector4(9, 9, 9, 9), new THREE.Vector4(0.009, 0.009, 0.009, 1)],
  p1: [new THREE.Vector4(0.436, 0.532, 0.588, 0.680), new THREE.Vector4(0.536, 0.780, 0.616, 0.834), new THREE.Vector4(0.0203, 0.0194, 0.0262, 0)],
}, PLAIN = [new THREE.Vector4(9, 9, 9, 9), new THREE.Vector4(9, 9, 9, 9), new THREE.Vector4()]

export class Person {
  size = 1
  root = new THREE.Group()
  /** holds the body at the height that puts its soles on the ground */
  body = new THREE.Group()
  move!: Mover
  mats: THREE.MeshStandardMaterial[] = []
  woman = false
  file = ''

  async load(file: string, light = 1, woman = false) {
    this.file = file
    const [gltf] = await Promise.all([fetched(`/station/people/${file}.glb`), loadMoves()])
    this.woman = woman
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.frustumCulled = false
      const m = o.material as THREE.MeshStandardMaterial
      if (m.name.endsWith('opacity')) { m.transparent = false; m.alphaTest = 0.45; m.side = THREE.DoubleSide }
      m.envMapIntensity = light
      if (m.map) m.map.anisotropy = 4
      this.mats.push(m)
    })
    return this.dress(gltf.scene.children[0])
  }
  /** Clothes of another colour, one of WEAR; ending in nought, their own. */
  dye = { value: new THREE.Vector4(1, 1, 1, 0) }
  /** which of the clothes in WEAR, less than nothing is their own */
  worn = -1
  /** Another of the same person, for another room, lit by that room. Every further one is a little taller
   * or shorter and has other clothes on, so that nobody meets the same passer-by twice. */
  twin(n = 0) {
    const who = new Person()
    // the next colour along for every one of them, and no two bodies with the same one at the same turn
    if (n) { who.worn = (n * 5 + (this.file.charCodeAt(1) || 0) * 7) % WEAR.length; who.dye.value.set(...WEAR[who.worn]) }
    who.size = [1, 0.975, 1.03, 0.99][n % 4]
    who.woman = this.woman
    who.file = this.file
    const body = clone(this.body.children[0])
    const own = new Map<THREE.Material, THREE.MeshStandardMaterial>()
    body.traverse((o) => {
      if (o.userData.phone) { o.removeFromParent(); return }
      if (!(o instanceof THREE.Mesh)) return
      o.frustumCulled = false
      if (!own.has(o.material)) { const m = o.material.clone() as THREE.MeshStandardMaterial; own.set(o.material, m); who.mats.push(m) }
      o.material = own.get(o.material)
    })
    who.dress(body)
    return n ? who.measure() : who
  }
  /** A broker's red vest over the shirt. */
  private vest = { value: 0 }
  waistcoat() {
    this.vest.value = 1
    const d = this.dye.value; if (d.w) d.set(0.6 + d.x * 0.25, 0.6 + d.y * 0.25, 0.6 + d.z * 0.25, d.w) // a pale shirt under it
    this.measure(this.body)
  }
  private static sizes = new Map<string, [number, number, number, number]>()
  /** Which garment each point belongs to and how far it goes along with the head, once for every body, in the two channels
   * of its shading that nothing else reads. The texture is cut up like cloth: whatever piece reaches down to the legs is
   * trousers or a skirt right up to its waist, and the rest is worn above. */
  private static cut(o: THREE.Mesh, low: number, tall: number) {
    const g = o.geometry, c = g.getAttribute('color'), p = g.getAttribute('position'), x = g.index
    if (!c || c.itemSize < 3 || !x || g.userData.cut) return
    g.userData.cut = true
    const to = Uint32Array.from({ length: p.count }, (_, i) => i), top = (i: number) => { while (to[i] !== i) i = to[i] = to[to[i]]; return i }
    for (let i = 0; i < x.count; i += 3) { const a = top(x.getX(i)); to[top(x.getX(i + 1))] = a; to[top(x.getX(i + 2))] = a }
    const foot = new Float32Array(p.count).fill(Infinity)
    for (let i = 0; i < p.count; i++) { const k = top(i); foot[k] = Math.min(foot[k], (p.getY(i) - low) / tall) }
    const bones = o instanceof THREE.SkinnedMesh ? o.skeleton.bones : [], much = bones.map((b) => { for (let q: THREE.Object3D | null = b; q; q = q.parent) { if (q.name === 'Bip01_Head') return 1; if (/Clavicle/.test(q.name)) return 0; if (q.name === 'Bip01_Neck') return 0.4 } return 0 })
    const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight')
    for (let i = 0; i < p.count; i++) {
      c.setY(i, foot[top(i)] < 0.45 ? 0 : 1)
      let k = 0; if (si && sw) for (let j = 0; j < 4; j++) k += (much[si.getComponent(i, j)] ?? 0) * sw.getComponent(i, j)
      c.setZ(i, Math.min(1, k))
    }
    c.needsUpdate = true
  }
  /** Where the clothes begin and end, so that a jacket can have one colour and the trousers another. */
  measure(of = this.body) {
    of.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material as THREE.Material).name) return
      if (!(o.material as THREE.Material).name.endsWith('body')) { Person.cut(o, 0, 1); return }
      let size = Person.sizes.get(this.file)
      if (!size) {
        const p = o.geometry.getAttribute('position'), v = new THREE.Vector3(), box = new THREE.Box3()
        for (let i = 0; i < p.count; i += 7) box.expandByPoint(v.fromBufferAttribute(p, i))
        Person.sizes.set(this.file, size = [box.min.y, box.max.y - box.min.y, (box.min.x + box.max.x) / 2, 0])
      }
      o.material.userData.box.value.set(...size)
      Person.cut(o, size[0], size[1])
    })
    return this
  }
  /** Skin, hair and cloth each take the light their own way, and folds that see little of the room (baked into
   * the body's colour, see station/people.py) keep out its reflections too.
   * 1 is there, 0 is not: whoever is in the camera's way after all is out of it within a tenth of a second. */
  clear = { value: 1 }
  /** the light round them, side by side, and how much of it reaches them */
  private glow = { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }
  private basks = { value: 0 }
  private static glow = Array.from({ length: 6 }, () => new THREE.Vector3())
  private bathe() {
    const g = Person.glow, b = this.basks, now = lit.on && this.root.visible && bask(this.move.pos, g)
    if (!now) { b.value = 0; return }
    // on a lamp's own spot of light and off it again within a few steps, and only what one side has more than the darkest: the rest is there already
    let least = Infinity; for (const v of g) least = Math.min(least, v.x + v.y + v.z)
    this.glow.value.forEach((v, i) => { const w = g[i], all = w.x + w.y + w.z, more = all - 0.85 * least; v.lerp(w.multiplyScalar(all > 0 ? more / all / (1 + 0.2 * more) : 0), b.value ? 0.12 : 1) }); b.value = 0.5
  }
  /** in the camera's way, and so left out for now */
  gone = false
  private melt() {
    for (const m of this.mats) {
      if (this.file === 'p0' && m.name.endsWith('body')) m.side = THREE.FrontSide // the lining of her skirt and jacket came through the cloth at every step
      m.userData = { ...m.userData, box: { value: new THREE.Vector4(0, 1, 0, 0) } }
      m.onBeforeCompile = (s) => {
        s.uniforms.vest = this.vest; s.uniforms.frame = m.userData.box
        s.vertexShader = 'uniform vec4 frame; varying vec3 made;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n made = vec3( position.x - frame.z, position.y - frame.x, position.z ) / frame.y;')
        s.uniforms.clear = this.clear; s.uniforms.glow = this.glow; s.uniforms.basks = this.basks
        s.uniforms.dye = this.dye
        s.uniforms.head = { value: m.name.endsWith('body') ? 0 : 1 }
        s.uniforms.strip = { value: m.name.endsWith('opacity') ? 1 : 0 } // locks of hair, thin as paper: modelled inside out here and there: lit by the side you see
        s.uniforms.iris = { value: m.name.endsWith('head') && this.file !== 'man' ? IRIS[this.file] ?? IRIS.p : NOWHERE }
        const [one, two, over] = m.name.endsWith('body') ? PRINT[this.file] ?? PLAIN : PLAIN
        s.uniforms.print = { value: one }; s.uniforms.hem = { value: two }; s.uniforms.over = { value: over }
        s.uniforms.gel = { value: this.file === 'man' ? 1 : 0 } // his hair is combed back wet
        s.uniforms.cloth = { value: m.metalnessMap ? 0 : 1 } // his leather has its own finish painted on
        s.fragmentShader = 'uniform vec3 glow[ 6 ]; uniform float basks; uniform float clear, head, cloth, strip, gel, vest; uniform vec2 iris; uniform vec4 print, hem, over; uniform vec4 dye; varying vec3 made;\n' + s.fragmentShader.replace('#include <color_fragment>', 'vec3 bare = diffuseColor.rgb;') // the shadow goes on below, by hand
          .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          float seen = clamp( vColor.r, 0.05, 1.0 ); // between points it can run past either end
          vec2 in_ = smoothstep( print.xy, print.xy + 0.004, vMapUv ) * smoothstep( print.zw, print.zw - 0.004, vMapUv ), low = smoothstep( hem.xy, hem.xy + 0.004, vMapUv ) * smoothstep( hem.zw, hem.zw - 0.004, vMapUv );
          bare = mix( bare, over.rgb * ( 1.0 - 0.4 * low.x * low.y ), max( in_.x * in_.y, low.x * low.y ) * mix( 1.0, smoothstep( 0.012, 0.03, bare.r ), over.w ) );
          float flesh = 0.0; // bare arms, hands and legs, which are drawn on the same sheet as the clothes
          if ( head < 0.5 && cloth > 0.5 ) {
            float most = max( bare.r, 0.001 ), least = min( bare.g, bare.b ), hue = ( bare.g - bare.b ) / max( bare.r - bare.b, 0.001 );
            float deep = 0.55 - 0.13 * smoothstep( 0.2, 0.4, bare.r ); // brown cloth is as brown as skin, but not as strongly
            flesh = step( bare.g, bare.r ) * smoothstep( deep, deep + 0.08, ( most - least ) / most ) * smoothstep( 0.14, 0.21, hue ) * ( 1.0 - smoothstep( 0.5, 0.62, hue ) ) * smoothstep( 0.02, 0.05, bare.r );
            // another garment altogether: only its folds are left of the old one, and the trousers go lighter or darker
            if ( dye.w != 0.0 ) {
            float l = sqrt( dot( bare, vec3( 0.3, 0.59, 0.11 ) ) ); vec3 legs = mix( vec3( l * l ), bare, 0.6 ) * ( 0.55 + 1.7 * fract( dye.w ) );
            vec3 other = mix( legs, 0.15 * bare + 0.85 * l * dye.rgb, step( 0.5, vColor.g ) );
            bare = mix( other, bare, flesh ); // bare skin stays as it is
            }
          }
          if ( vest > 0.5 && head < 0.5 ) { // red, open at the neck, with a pale number on a patch at the back
            float neck = made.z > 0.0 ? 0.07 * smoothstep( 0.74, 0.97, made.y ) : 0.0, on = smoothstep( 0.128, 0.122, abs( made.x ) ) * smoothstep( 0.595, 0.600, made.y ) * smoothstep( neck - 0.004, neck + 0.002, abs( made.x ) );
            bare = mix( bare, vec3( 0.50, 0.016, 0.014 ) * ( 0.8 + 0.6 * min( dot( bare, vec3( 0.33 ) ), 0.5 ) ), on );
          }
          float tone = dot( bare, vec3( 0.3, 0.59, 0.11 ) );
          float eye = smoothstep( 0.072, 0.056, distance( vMapUv, iris ) ); // wet, and in the shade of the lid
          bare *= mix( 1.0, 0.70 * mix( 0.5, 1.0, smoothstep( - 0.034, 0.004, vMapUv.y - iris.y ) ), eye );
          float skin = head * ( 1.0 - eye ) * smoothstep( 0.1, 0.3, ( bare.r - bare.b ) / max( bare.r, 0.01 ) ) * smoothstep( 0.05, 0.16, tone );
          float hair = head * ( 1.0 - smoothstep( 0.03, 0.1, tone ) );
          skin = max( skin, 0.8 * flesh ); hair *= 1.0 - eye;
          if ( dye.w >= 12.0 ) bare = mix( bare, ( dye.w >= 13.0 ? vec3( 0.42, 0.41, 0.39 ) : vec3( 0.30, 0.28, 0.27 ) ) * ( 0.25 + 9.0 * tone ), hair ); // gone grey, or going
          else if ( dye.w >= 11.0 ) bare *= mix( vec3( 1.0 ), vec3( 2.1, 1.4, 1.05 ), hair ); // hair dyed brown
          diffuseColor.rgb = bare * mix( vec3( seen ), pow( vec3( seen ), vec3( 0.55, 0.9, 1.0 ) ), skin ); // light goes a little way through skin and comes back red
          roughnessFactor = mix( mix( roughnessFactor, 0.94, max( hair, cloth * ( 1.0 - head ) ) ), 0.52, skin );
          roughnessFactor = mix( mix( roughnessFactor, 0.56, hair * gel ), 0.13, eye );`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          normal = normalize( mix( normal, nonPerturbedNormal, 0.72 * hair * gel ) ); // combed flat: every ridge on its own would glint`)
          .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          if ( strip > 0.5 && dot( normal, vViewPosition ) < 0.0 ) normal = - normal;`)
          .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          float edge = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
          reflectedLight.indirectSpecular *= mix( seen * seen, 0.8, eye ) * mix( 1.0, mix( 0.25, 0.42, gel ), hair );
          reflectedLight.directSpecular *= 1.0 - 0.75 * hair * ( 1.0 - gel ); // curls thinner than a dot would glitter
          if ( hair * gel > 0.01 ) { // a lamp close by draws every strand: black hair takes little of its colour, and strands finer than a dot run together
            float thin = 1.0 - smoothstep( 0.05, 0.35, length( fwidth( normal ) ) );
            vec3 grey = vec3( 0.3, 0.59, 0.11 );
            reflectedLight.directSpecular = mix( reflectedLight.directSpecular, mix( vec3( dot( reflectedLight.directSpecular, grey ) ), reflectedLight.directSpecular, 0.35 ) * mix( 0.22, 0.5, thin ), hair );
            reflectedLight.directSpecular /= 1.0 + hair * dot( reflectedLight.directSpecular, grey ) / 0.05; // however near the lamp is, a sheen and no sparks
            reflectedLight.directDiffuse *= mix( 1.0, 0.45, hair );
          }
          if ( cloth < 0.5 && head < 0.5 && tone < 0.12 ) { // black leather and denim: warm lamps shine on them without turning them brown
            const vec3 Y = vec3( 0.3, 0.59, 0.11 );
            reflectedLight.indirectSpecular = 0.74 * mix( vec3( dot( reflectedLight.indirectSpecular, Y ) ), reflectedLight.indirectSpecular, 0.38 );
            reflectedLight.directSpecular = mix( vec3( dot( reflectedLight.directSpecular, Y ) ), reflectedLight.directSpecular, 0.5 );
            reflectedLight.indirectDiffuse = 0.8 * mix( vec3( dot( reflectedLight.indirectDiffuse, Y ) ), reflectedLight.indirectDiffuse, 0.3 );
          }
          if ( basks > 0.0 ) { // the lamps and windows round them, each side by its own
            vec3 gn = inverseTransformDirection( normal, viewMatrix ), gr = inverseTransformDirection( reflect( - normalize( vViewPosition ), normal ), viewMatrix ), q2 = gn * gn, r2 = gr * gr * gr * gr; r2 /= r2.x + r2.y + r2.z;
            vec3 round_ = q2.x * glow[ gn.x > 0.0 ? 0 : 1 ] + q2.y * glow[ gn.y > 0.0 ? 2 : 3 ] + q2.z * glow[ gn.z > 0.0 ? 4 : 5 ];
            vec3 shine_ = r2.x * glow[ gr.x > 0.0 ? 0 : 1 ] + r2.y * glow[ gr.y > 0.0 ? 2 : 3 ] + r2.z * glow[ gr.z > 0.0 ? 4 : 5 ];
            reflectedLight.indirectDiffuse += basks * round_ * diffuseColor.rgb * mix( 1.0, 0.6, hair );
            reflectedLight.indirectSpecular += basks * shine_ * seen * ( 0.004 + 0.13 * edge ) * mix( cloth > 0.5 || head > 0.5 ? 0.4 : 1.0, 0.4, hair );
          }
          if ( dye.w >= 12.0 ) { // a blue sky makes black hair blue, but not grey hair
            const vec3 G = vec3( 0.3, 0.59, 0.11 );
            reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, dot( reflectedLight.indirectDiffuse, G ) * vec3( 1.04, 0.99, 0.97 ), 0.85 * hair );
            reflectedLight.indirectSpecular = mix( reflectedLight.indirectSpecular, dot( reflectedLight.indirectSpecular, G ) * vec3( 1.02, 1.0, 0.96 ), 0.85 * hair );
          }
          reflectedLight.indirectDiffuse *= 1.0 + edge * ( 0.5 * cloth * ( 1.0 - head ) + 0.25 * skin );`)
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          if ( clear < 0.99 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= clear ) discard;`)
      }
      m.customProgramCacheKey = () => 'melt'
    }
  }
  /** gone inside, because of the water */
  indoors = false
  /** Is this person between the camera and him, or against the lens? */
  yield(dt: number, him?: Walker, filmed = him?.on) {
    const p = this.move.pos
    this.gone = !!him && !!filmed && blocks(p.x, p.z, him.view_, this.gone)
    const c = this.clear
    if (this.gone || c.value < 1) c.value = THREE.MathUtils.clamp(c.value + (this.gone ? -dt : dt) * 10, 0, 1)
    this.root.visible = !this.indoors && c.value > 0.03
  }
  private dress(rig: THREE.Object3D) {
    this.melt()
    this.body.add(rig)
    this.root.scale.setScalar(this.size)
    this.root.add(this.body)
    this.move = new Mover(rig, this.woman)
    this.move.size = this.size
    this.grounded()
    return this
  }
  /** how far below the hips each body's soles are: going over every point takes a while, once is enough */
  protected static soles = new Map<string, number>()
  /** Copies come with a skeleton for every piece of clothing, all the same: one is enough, and it is bent once.
   * And whoever is out of the picture need not be drawn: everyone fits in a ball. */
  private oneRig() {
    const rigs: THREE.Skeleton[] = [], at = new THREE.Vector3()
    this.root.updateMatrixWorld(true)
    this.body.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return
      const own = o.skeleton, same = rigs.find((r) => r === own || (r.bones.length === own.bones.length && r.bones.every((b, i) => b === own.bones[i]) && r.boneInverses.every((m, i) => m.elements.every((v, k) => Math.abs(v - own.boneInverses[i].elements[k]) < 1e-5))))
      if (!same) rigs.push(own); else if (same !== own) { o.skeleton = same; own.dispose() }
      const size = o.matrixWorld.getMaxScaleOnAxis() || 1
      o.boundingSphere = new THREE.Sphere(o.worldToLocal(this.root.localToWorld(at.set(0, 0.9, 0))).clone(), 1.9 / size); o.frustumCulled = true
    })
  }
  /** Find the soles and stand them on the ground. */
  private grounded() {
    this.oneRig()
    this.move.animate(0.001)
    const known = Person.soles.get(this.file)
    if (known !== undefined) { this.body.position.y = known; return this }
    this.root.updateMatrixWorld(true)
    let sole = Infinity
    this.body.traverse((o) => { if (o instanceof THREE.SkinnedMesh) { o.skeleton.update(); o.computeBoundingBox(); sole = Math.min(sole, o.boundingBox!.clone().applyMatrix4(o.matrixWorld).min.y) } })
    sole -= this.root.position.y
    if (Math.abs(sole) < 0.8) this.body.position.y -= sole
    Person.soles.set(this.file, this.body.position.y)
    return this
  }
  /** A phone in the right hand, its screen lit. */
  phone() {
    const hand = this.body.getObjectByName('Bip01_R_Hand')
    if (!hand) return this
    const p = new THREE.Mesh(new THREE.BoxGeometry(14.5, 7.2, 0.8), new THREE.MeshBasicMaterial({ color: '#0b0c0e' }))
    const s = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 6.5), new THREE.MeshBasicMaterial({ color: new THREE.Color('#bcd2ff').multiplyScalar(1.1) }))
    s.position.z = 0.45
    p.add(s)
    p.userData.phone = true
    p.position.set(...PHONE.p)
    p.rotation.set(...PHONE.r)
    hand.add(p)
    return this
  }
  /** From now on the feet stay where they are put. */
  stands() { const f = this.move.feet = new Feet(this.root); this.move.grips.push(f); return f }
  private tread: Feet | null = null
  /** The same for whoever passes by, as long as they are near. */
  treads(dt: number, near: boolean, high: Ground['height'] | null) {
    if (near) this.tread ??= this.stands()
    this.move.feet = near ? this.tread : null; this.tread?.step(dt, this.move, high, near)
  }
  brolly: Umbrella | null = null
  /** Put up an umbrella: of a colour, or clear. */
  shelter(colour?: string) {
    this.brolly = new Umbrella(this.clear, colour)
    this.root.add(this.brolly.root)
    return this.brolly.mats
  }
  protected cornet: THREE.Object3D | null = null
  private sticks: THREE.Object3D[] = []
  private struck = [9, 9]
  private hit = 0
  /** Both hands over a drum: they come down in turn, one for each stroke. */
  strike() { this.hit ^= 1; this.struck[this.hit] = 0 }
  drumming(skin: THREE.Vector3, dt: number) {
    const { side, ahead } = this.way(), a = new THREE.Vector3(), b = new THREE.Vector3()
    ;[0, 1].forEach((i) => {
      const t = (this.struck[i] += dt), high = 0.05 + 0.24 * THREE.MathUtils.smoothstep(t, 0.03, 0.2), k = i ? -1 : 1
      const to = skin.clone().addScaledVector(side, k * 0.17).addScaledVector(ahead, -0.30); to.y += 0.06 + high
      const hand = this.reach(i, to)
      if (!hand) return
      let stick = this.sticks[i]
      if (!stick) { stick = this.sticks[i] = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.36, 8).rotateX(Math.PI / 2).translate(0, 0, 0.14), new THREE.MeshStandardMaterial({ color: '#d8a868', roughness: 0.6, emissive: '#d8a868', emissiveIntensity: 0.15 })); stick.frustumCulled = false; this.root.add(stick) }
      hand.getWorldPosition(a).addScaledVector(ahead, 0.06)
      stick.position.copy(this.root.worldToLocal(a.clone()))
      stick.lookAt(b.copy(a).addScaledVector(ahead, 0.3).addScaledVector(side, -k * 0.1).setY(a.y - 0.02 - 0.5 * (0.29 - high)))
    })
  }
  /** His left, and straight ahead of him. */
  way() { const h = this.move.heading; return { side: new THREE.Vector3(Math.cos(h), 0, -Math.sin(h)), ahead: new THREE.Vector3(Math.sin(h), 0, Math.cos(h)) } }
  /** Put a hand somewhere (0 left, 1 right), the elbow out and down. `much`: how far from what the arm was doing already. */
  reach(i: number, to: THREE.Vector3, much = 1) {
    const bone = (n: string) => this.body.getObjectByName(`Bip01_${i ? 'R' : 'L'}_${n}`), arm = bone('UpperArm'), fore = bone('Forearm'), hand = bone('Hand')
    if (!arm || !fore || !hand) return null
    this.root.updateMatrixWorld(true)
    const out = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), w = new THREE.Quaternion(), up = new THREE.Quaternion()
    const { side } = this.way(), k = i ? -1 : 1
    const aim = (o: THREE.Object3D, tip: THREE.Object3D, to: THREE.Vector3) => {
      o.getWorldPosition(a); tip.getWorldPosition(b)
      q.setFromUnitVectors(b.sub(a).normalize(), c.copy(to).sub(a).normalize())
      o.getWorldQuaternion(w); o.parent!.getWorldQuaternion(up)
      o.quaternion.copy(up.invert().multiply(q.multiply(w)))
      o.updateMatrixWorld(true)
    }
    if (much < 1) to = hand.getWorldPosition(new THREE.Vector3()).lerp(to, much)
    const from = arm.getWorldPosition(new THREE.Vector3()), l1 = from.distanceTo(fore.getWorldPosition(b)), l2 = b.distanceTo(hand.getWorldPosition(c))
    const d = Math.min(l1 + l2 - 0.005, from.distanceTo(to)), dir = to.clone().sub(from).normalize(), along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along))
    out.set(0, -1, 0).addScaledVector(side, k * 0.5); out.addScaledVector(dir, -out.dot(dir)).normalize()
    aim(arm, fore, from.clone().addScaledVector(dir, along).addScaledVector(out, off))
    aim(fore, hand, to)
    return hand
  }
  /** how much lower than standing their chest is: on a seat, or crouching */
  sunk = 0
  private hands: (Hand | null)[] = []
  /** One of their hands, for holding things with. */
  protected hand(i: number) {
    if (this.hands[i] === undefined) { const h = this.hands[i] = Hand.of(this.body, i); if (h) this.move.grips.push(h) }
    return this.hands[i]
  }
  protected static to = Array.from({ length: 6 }, () => new THREE.Vector3())
  private lips: THREE.Object3D[] | null = null
  private mouth(v: THREE.Vector3) {
    this.lips ??= ['L', 'R'].map((s) => this.body.getObjectByName(`Bip01_${s}MouthCorner`)).filter((o) => !!o)
    if (this.lips.length < 2) return this.move.headAt(v)
    const [a, b] = this.lips; return v.setFromMatrixPosition(a.matrixWorld).add(Person.at.setFromMatrixPosition(b.matrixWorld)).multiplyScalar(0.5)
  }
  /** Something to eat is held up in front of them in the right hand, not let hang by the knee. `at`, if given, is where the thing itself
   * should be instead, and `k` how far on its way there it is; `low`: from under the counter. */
  hold(kind: Food, at: THREE.Vector3 | null = null, k = 0, low = false) {
    const { side, ahead } = this.way(), size = this.size, food = FOOD[kind], m = this.move, [to, fingers, palm, goal] = Person.to, hand = this.hand(1)
    hand?.keep()
    const swing = Math.sin(m.stride * Math.PI * 4) * 0.012 * Math.min(1, m.speed)
    to.copy(m.pos).addScaledVector(side, (low ? -0.2 : food.flat ? -0.10 : -0.17) * size).addScaledVector(ahead, 0.22 * size); to.y += (low ? 0.80 : 1.06 + swing) * size - this.sunk
    // the palm to the side of a cup, or under a basket; at the mouth the wrist comes round
    if (food.flat) { fingers.copy(ahead).addScaledVector(side, 0.45); palm.set(0, 1, 0) }
    else { fingers.copy(ahead).multiplyScalar(0.9 - 0.45 * k).addScaledVector(side, 0.45 + 0.35 * k); fingers.y += 0.12; palm.copy(side).multiplyScalar(0.9).addScaledVector(ahead, -0.45 - 0.2 * k) }
    fingers.normalize(); palm.addScaledVector(fingers, -palm.dot(fingers)).normalize()
    if (at && k > 0) to.lerp(goal.copy(at).addScaledVector(fingers, -0.08 * size).addScaledVector(palm, -(food.wide + 2.2) * 0.01 * size), k)
    this.reach(1, to); hand?.close(fingers, palm, food.flat ? GRIP.tray : GRIP.cup); this.level()
  }
  /** From one hand into the other: where it was before it was theirs, as seen from where it is now, and how much of that is left. */
  private slip = { by: new THREE.Vector3(), at: new THREE.Vector3(), k: 0 }
  /** It was at `was` a moment ago, and comes from there. */
  from(was: THREE.Vector3) { const c = this.cornet; if (!c) return; this.slip.at.copy(c.position); this.slip.by.copy(was).sub(c.getWorldPosition(Person.to[5])); this.slip.k = 1 }
  /** Where the thing they hold is. */
  ware(v: THREE.Vector3) { this.cornet?.getWorldPosition(v); return !!this.cornet }
  protected slide(dt: number) {
    const s = this.slip, c = this.cornet; if (s.k <= 0 || !c) return
    s.k = Math.max(0, s.k - dt / 0.22); const p = c.parent!, k = s.k * s.k * (3 - 2 * s.k), o = Person.to[5].copy(s.at)
    p.updateWorldMatrix(true, false); c.position.copy(p.worldToLocal(p.localToWorld(o).addScaledVector(s.by, k)))
  }
  /** What is in their hand stands up straight, however the hand is turned. */
  private level() { if (this.cornet) this.cornet.parent!.getWorldQuaternion(this.cornet.quaternion).invert().multiply(Person.yaw.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, this.move.heading)) }
  private static yaw = new THREE.Quaternion()
  private crumb: THREE.Mesh | null = null
  /** They have it in their hand: it is held up, and brought to the mouth when it is time for a bite; or a piece of it, with the other hand.
   * Says when some of it has just been eaten. */
  eat(meal: Meal, dt: number, calm: boolean, spare = true) {
    const { kind, bites: b } = meal, food = FOOD[kind], size = this.size, [, , , , top, lips] = Person.to, one = spare ? food.pieces : undefined
    const f = meal.much, took = meal.step(dt, calm, spare), rim = food.top[1] + (food.top[0] - food.top[1]) * f
    if (took) { this.move.face.chew = food.noise === 'sip' ? 0 : 2.6; this.portion(meal.much) }
    if (b.k > 0.001) this.mouth(lips)
    if (!one) {
      this.hold(kind, b.k > 0.001 ? top.copy(lips).addScaledVector(this.way().ahead, (food.off[1] + (food.off[0] - food.off[1]) * f) * 0.01 * size).setY(lips.y - (rim + 0.5) * 0.01 * size) : null, b.k)
      if (this.crumb) this.crumb.visible = false
      return took
    }
    this.hold(kind)
    const p = piece(b.t), much = Math.max(p.dip, p.up)
    if (this.crumb) this.crumb.visible = p.holds
    if (much < 0.001 || !this.cornet) return took
    const hand = this.hand(0); hand?.keep()
    this.cornet.getWorldPosition(top); top.y += rim * 0.01 * size
    // from one to the other the fingers go straight, and the arm comes and goes with them
    const at = Person.at.copy(top).lerp(lips, p.up / Math.max(0.001, p.dip + p.up)), { side, ahead } = this.way(), fingers = Person.to[1].copy(side).multiplyScalar(-0.75).addScaledVector(ahead, 0.35), palm = Person.to[2].copy(ahead).multiplyScalar(-0.6)
    fingers.y += 0.35 * p.up - 0.35 * p.dip; palm.y -= 0.8; fingers.normalize()
    if (p.holds) {
      if (this.crumb && this.crumb.userData.of !== kind) { this.crumb.removeFromParent(); this.crumb = null }
      if (!this.crumb) { this.crumb = kind === 'noodles' ? morsel() : new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshStandardMaterial({ color: one, roughness: 0.4, emissive: one, emissiveIntensity: 0.12 })); this.crumb.userData.of = kind; this.root.add(this.crumb) }
      this.crumb.visible = true; this.crumb.position.copy(this.root.worldToLocal(Person.to[3].copy(at)))
    }
    this.reach(0, at.addScaledVector(fingers, -0.15 * size), much); hand?.close(fingers, palm, GRIP.phone, much)
    // the chopsticks stay in the fingers all the way, wherever the arm has got to
    if (this.crumb && kind === 'noodles' && hand && p.holds) { aim(this.crumb, fingers, this.root); this.crumb.position.copy(this.root.worldToLocal(this.body.getObjectByName('Bip01_L_Hand')!.localToWorld(hand.spot(16, 3, Person.to[3])))) }
    return took
  }
  /** Behind a counter: holding something out over it, or, `down`, having put it at the front for him to take. */
  serving: { kind: Food; at: THREE.Vector3; k: number; gone: boolean; down: boolean } | null = null
  serve() {
    const s = this.serving; if (!s) return
    if (s.down) { const c = this.cornet; if (c) { c.parent!.updateWorldMatrix(true, false); c.parent!.worldToLocal(c.position.copy(s.at)); this.level() } return }
    if (!s.gone) this.hold(s.kind, s.at, s.k, true)
    else if (s.k > 0.01) { this.hand(1)?.keep(); this.reach(1, Person.to[0].copy(s.at).addScaledVector(this.way().ahead, -0.12), s.k) }
  }
  private handset: THREE.Object3D | null = null
  /** the same telephone for everybody */
  private static phone: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.Material, THREE.Material] | null = null
  /** A telephone held up before the face with both hands, for a picture; `k`: how far up it is. */
  snap(k: number) {
    if (this.handset) this.handset.visible = k > 0.55
    if (k < 0.01) return
    if (!this.handset) {
      const g = this.handset = new THREE.Group(), [body, glass, black, lit] = Person.phone ??= [new THREE.BoxGeometry(0.074, 0.152, 0.009), new THREE.PlaneGeometry(0.068, 0.144).rotateY(Math.PI).translate(0, 0, -0.0052), new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: 0.4 }), new THREE.MeshBasicMaterial({ color: '#8fa0c8' })]
      g.add(new THREE.Mesh(body, black), new THREE.Mesh(glass, lit))
      g.position.set(0, 1.565, 0.43); g.visible = false; this.root.add(g)
    }
    // its edges in the hollow of each hand, the fingers behind it and the thumbs on the glass
    const { side, ahead } = this.way(), [, fingers, palm] = Person.to
    for (const i of [0, 1]) {
      const s = i ? -1 : 1, hand = this.hand(i), to = Person.at.copy(this.move.pos).addScaledVector(side, s * HELD.out * this.size).addScaledVector(ahead, HELD.ahead * this.size); to.y += HELD.up * this.size
      hand?.keep(); this.reach(i, to, k)
      fingers.copy(side).multiplyScalar(-s * HELD.in).addScaledVector(ahead, HELD.on); fingers.y += HELD.over
      hand?.close(fingers, palm.copy(side).multiplyScalar(-s), GRIP.phone, k)
    }
  }
  /** The arms for something done all of a sudden: `k` how far up they are, `s` where in its swing the hand is. */
  show(name: Sudden | 'shy', k: number, s: number) {
    const { side, ahead } = this.way(), [, fingers, palm] = Person.to, size = this.size, on = (v: THREE.Vector3, to: THREE.Vector3) => { const { x, y, z } = v; return to.set(0, y, 0).addScaledVector(side, x).addScaledVector(ahead, z) }
    for (const a of arms(name, s)) { const to = on(a.at, Person.at).multiplyScalar(size).add(this.move.pos), hand = this.hand(a.i); hand?.keep(); this.reach(a.i, to, k); on(a.to, fingers).normalize(); hand?.close(fingers, on(a.palm, palm), GRIP[a.grip], k) }
  }
  private static at = new THREE.Vector3()
  /** how the thing they hold looks when only part of it is left */
  private left: ((much: number) => void) | null = null
  portion(much: number) { this.left?.(much) }
  carry(what: Food | '') {
    const hand = this.body.getObjectByName('Bip01_R_Hand')
    if (!hand) return
    this.cornet?.removeFromParent()
    this.cornet?.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
    this.cornet = this.left = null; if (this.crumb) this.crumb.visible = false
    if (!what) return
    const g = new THREE.Group(), mat = (c: string, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, emissive: c, emissiveIntensity: 0.12 })
    if (what === 'tea') {
      const cup = Object.assign(mat('#f4f0ea', 0.15), { transparent: true, opacity: 0.32, depthWrite: false }), milk = new THREE.Mesh(new THREE.BufferGeometry(), mat('#b06a34', 0.25))
      this.left = (f) => { milk.geometry.dispose(); const h = Math.max(0.1, 12.4 * f); milk.visible = f > 0; milk.geometry = new THREE.CylinderGeometry(2.85 + 1.15 * f, 2.85, h, 18).translate(0, h / 2 - 6.3, 0) }; this.left(1)
      g.add(milk, new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.0, 13, 18), cup), new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.3, 1.6, 18).translate(0, 7, 0), mat('#efece4', 0.4)), new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 12, 8).rotateZ(0.12).translate(0.6, 11, 0), mat('#d8302a', 0.4)))
    } else if (what === 'lemon' || what === 'toast' || what === 'noodles') {
      this.left = ware(what, g, mat, bitten, some)
    } else if (what === 'bun') { // in a paper bag folded down, the butter showing
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(6.4, 5.2, 7, 18, 1, true).translate(0, -2, 0), Object.assign(mat('#efe6d2', 0.9), { side: THREE.DoubleSide })), new THREE.Mesh(new THREE.SphereGeometry(6, 18, 10, 0, 7, 1.5, 1.7).scale(1, 0.7, 1).translate(0, 1.5, 0), mat('#d8923e', 0.6)), new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.3, 8).translate(0, 2.4, 0), mat('#ffe27a', 0.4)), new THREE.Mesh(new THREE.SphereGeometry(6.2, 20, 10, 0, 6.3, 0, 1.6).scale(1, 0.72, 1).translate(0, 3, 0), mat('#e8a63c', 0.55)))
      for (const q of [-3, -1, 1, 3]) for (const w of [0, 1]) g.add(new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(38.4 - q * q), 0.2, 5, 18, Math.PI).rotateY(w ? Math.PI / 2 : 0).scale(1, 0.72, 1).translate(w ? q : 0, 3.05, w ? 0 : q), mat('#a85c18', 0.8)))
      this.left = bitten(g.children.slice(1) as THREE.Mesh[], [0, 0.35, -0.94], 6.5, -5.5, '#fff0c4')
    } else if (what === 'ice') {
      g.add(new THREE.Mesh(new THREE.ConeGeometry(2.7, 11, 18, 6).rotateX(Math.PI).translate(0, 1, 0), mat('#c98a43', 0.8)))
      for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(2.3 - i * 0.6, 1.35 - i * 0.18, 8, 16).rotateX(Math.PI / 2 + 0.12).translate(0, 7.2 + i * 1.7, 0), mat('#fff3de', 0.45)))
      this.left = bitten(g.children as THREE.Mesh[], [0, 0.95, -0.31], 14, -4, '#fff3de')
    } else if (what === 'fruit') { // cut mango heaped in a paper cup, with a stick to eat it
      const dice = new THREE.BoxGeometry(2.9, 2.9, 2.9), ripe = [mat('#eaa000', 0.35), mat('#f2b010', 0.35)]
      for (let i = 0; i < 22; i++) { const j = i < 12 ? 0 : i < 19 ? 1 : 2, a = i * 2.4, r = [5.2, 3.6, 1.2][j] * (i % 3 ? 1 : 0.55), b = new THREE.Mesh(dice, ripe[i % 2]); b.position.set(Math.cos(a) * r, 4.6 + j * 2.1, Math.sin(a) * r); b.rotation.set(i * 1.3, i * 2.1, i * 0.7); g.add(b) }
      this.left = some(g.children.slice())
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(6.8, 5, 12, 20, 1, true).translate(0, -1.4, 0), Object.assign(mat('#f3efe4', 0.8), { side: THREE.DoubleSide })), new THREE.Mesh(new THREE.CylinderGeometry(6.2, 5.8, 2.4, 20, 1, true).translate(0, -1.4, 0), mat('#1d7a3a', 0.7)), new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 12, 6).rotateZ(-0.35).translate(3, 11, 0), mat('#e2c48e', 0.9)))
    } else if (what === 'dimsum') {
      const card = Object.assign(mat('#e6d3ae', 0.9), { side: THREE.DoubleSide }), four: THREE.Object3D[] = [] // to take away, in a paper bowl
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(9, 7, 5, 24, 1, true), card), new THREE.Mesh(new THREE.CylinderGeometry(8, 7.4, 0.8, 24).translate(0, -1.4, 0), mat('#efe2c6', 0.9)))
      for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4, b = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8).scale(1, 0.75, 1), mat(i % 2 ? '#f0b92a' : '#ffe0d2', 0.45)); b.position.set(Math.cos(a) * 4.2, 1, Math.sin(a) * 4.2); g.add(b); four.push(b) }
      this.left = some(four)
    } else {
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(6.4, 2.6, 15, 16, 1, true).translate(0, -2, 0), Object.assign(mat('#efe6d2', 0.9), { side: THREE.DoubleSide })))
      const one = new THREE.SphereGeometry(1.7, 9, 7), gold = mat('#e29a34', 0.55)
      for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { const a = ((i + (j % 2) / 2) / 8) * 6.283, b = new THREE.Mesh(one, gold); b.position.set(Math.cos(a) * (3.4 + j * 0.45), 1 + j * 2.7, Math.sin(a) * (3.4 + j * 0.45)); g.add(b) }
      this.left = some(g.children.slice(1))
    }
    g.traverse((o) => { o.frustumCulled = false })
    const grip = this.hand(1); if (grip) grip.spot(8, FOOD[what].wide + 2.2, g.position); else g.position.set(9, 3.5, 0)
    hand.add(g)
    this.cornet = g
  }
  place() {
    this.level()
    const m = this.move
    this.root.position.copy(m.pos)
    this.root.rotation.set(0, m.heading, 0)
    this.bathe()
  }
}
/** Only the first so many of these are left. */
const some = (all: THREE.Object3D[]) => (much: number) => all.forEach((o, i) => { o.visible = i < Math.ceil(all.length * much - 0.001) })
/** Bitten off from the side `n` points to: what lay beyond the bite is drawn back to it, and shows its inside. `whole` and `last`: how far out that is. */
function bitten(all: THREE.Mesh[], n: [number, number, number], whole: number, last: number, inside: string) {
  const parts = all.map((o) => {
    const p = o.geometry.getAttribute('position'), m = o.material as THREE.MeshStandardMaterial, c = new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3), i = new THREE.Color(inside)
    o.geometry.setAttribute('color', c); m.vertexColors = true
    return { o, p, c, was: Float32Array.from(p.array), to: [i.r / m.color.r, i.g / m.color.g, i.b / m.color.b] }
  })
  return (much: number) => {
    const at = much >= 1 ? 99 : last + (whole - last) * much
    for (const { o, p, c, was, to } of parts) {
      o.visible = much > 0
      for (let i = 0; i < p.count; i++) {
        const x = was[i * 3], y = was[i * 3 + 1], z = was[i * 3 + 2], over = Math.max(0, x * n[0] + y * n[1] + z * n[2] - at - 0.7 * Math.abs(Math.sin(x * 0.9)))
        p.setXYZ(i, x - n[0] * over, y - n[1] * over, z - n[2] * over); c.setXYZ(i, over ? to[0] : 1, over ? to[1] : 1, over ? to[2] : 1)
      }
      p.needsUpdate = c.needsUpdate = true; o.geometry.computeVertexNormals()
    }
  }
}
const PHONE = { p: [9, 3, 0] as [number, number, number], r: [Math.PI / 2, 0, 0] as [number, number, number] }

/** Where he may stand in a room: inside the edges, and outside the furniture. */
export interface Ground {
  /** where rubbish goes: x and z of the bins he can get near */
  bins?: [number, number][]
  edges: [number, number, number, number] // x0, x1, z0, z1
  blocks: [number, number, number, number][]
  camera: [number, number, number, number] // the camera stays inside this
  back: number // how far behind him the camera follows
  height?: (x: number, z: number) => number
  /** where `height` is a ramp and there are steps to be seen: the steps, for the feet */
  tread?: (x: number, z: number) => number
  roof: number
  over?: number // how much higher than usual the camera hangs, to see past a railing
  /** keeps the camera out of walls that change with where he is: takes and gives x, z and the highest it may go */
  lens?: (cx: number, cz: number, x: number, z: number) => [number, number, number]
  under?: (cx: number, cz: number, x: number, z: number) => number // the lowest the camera may be: over the steps behind him
  /** pillars and the like, which would hide him from the camera */
  solid?: [number, number, number, number][]
  /** how far a spot is inside something that is not a box, such as a round pit */
  out?: (x: number, z: number) => number
  /** how far to his right the camera stands; less than nothing is his left */
  side?: number
}

const inBox = (x: number, z: number, [x0, x1, z0, z1]: number[], m: number) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m

/** How fast he goes: an easy walk, and a run with Shift held. */
const WALK = 1.52, RUN = 3.1

export class Walker extends Person {
  ground!: Ground
  get pos() { return this.move.pos }
  get heading() { return this.move.heading }
  get speed() { return this.move.speed }
  /** the camera's turn around him, set by dragging */
  orbit = 0
  tilt = 0
  view = Math.PI
  /** seconds since the visitor last turned the camera */
  settled = 9
  keys = new Set<string>()
  /** other people, who are walked round rather than through */
  others: { x: number; z: number }[] = []
  private path: THREE.Vector2[] = []
  private done: (() => void) | null = null
  private pace = WALK
  /** going where someone clicked: mind the furniture */
  private careful = false
  on = false
  onStep: (() => void) | null = null
  private eye = new THREE.Vector3()
  private bank = 0
  private pitch = 0
  private was = 0
  private bored = 6
  private glance = 0
  /** being filmed: no looking about, whoever is watching may be standing to one side */
  filmed = false
  private side = 0
  private aside = new THREE.Vector3()
  private wide = 0
  private held = ''
  private course = 0
  private trail = new Follow()
  /** seconds since he walked into somebody, and on which side */
  private shoved = 9
  private shovedSide = 1
  /** being handed something over a counter */
  private deal: { kind: Food; from: Person; t: number; at: THREE.Vector3; over: boolean } | null = null
  /** what he has in his hand, and what is becoming of the empty bag */
  private food: Meal | null = null
  private thrown: { t: number; bin: [number, number] | null; from: THREE.Vector3; flew: boolean } | null = null
  private asked = 0
  private emptied: (() => void)[] = []
  private shown: { kind: Food; name: string; left: number; of: number; sip: boolean; bite: () => boolean } | null = null
  /** For a button: what he is eating and how many bites are left, or null when there is nothing to eat. The same object until one of
   * those changes. `bite` takes one now (or as soon as he slows down), and says false if one is on its way already. */
  get meal() {
    const f = this.food; if (!f || f.left <= 0) return this.shown = null
    if (this.shown?.left !== f.left || this.shown.kind !== f.kind) this.shown = { kind: f.kind, name: FOOD[f.kind].name, left: f.left, of: f.of, sip: FOOD[f.kind].noise === 'sip', bite: () => this.food === f && f.ask() }
    return this.shown
  }
  private free_() { return this.food ? new Promise<void>((done) => { this.emptied.push(done) }) : Promise.resolve() }
  /** The rest of it in one bite, and the bag away. Done when his hands are free. */
  finish() { this.food?.ask(true); return this.free_() }
  /** Away with it, eaten or not: into a bin near by, or folded into his pocket. Done when his hands are free. */
  drop() { this.settle(); if (this.food && !FOOD[this.food.kind].rest) return this.finish(); if (this.food) { this.food.left = 0; this.food.gone = Math.max(this.food.gone, 9) } return this.free_() }
  private empty() { this.thrown = null; this.food = null; for (const f of this.emptied.splice(0)) f() }
  /** turned this way for a picture, until he is sent somewhere */
  toward: number | null = null
  private led = false
  private eyes = new THREE.Vector3()
  /** where people look when they look at him */
  get head() { return this.eyes.set(this.pos.x, this.pos.y + 1.69, this.pos.z) }

  async ready() {
    this.size = 1.018 // six foot one
    await this.load('man', 1.75)
    this.root.add(footing(this))
    this.move.quick = 9
    this.move.stance = new Stance(this.move.rig)
    this.stands()
    this.move.onStep = () => this.onStep?.()
    return this
  }

  // ---- on a seat
  private chair: { q: Chair; t: number; state: 'down' | 'sat' | 'up'; from: THREE.Vector3; turn: number; feet: THREE.Vector3[]; view: number | null; next: number } | null = null
  private legs: Legs | null = null
  private risen: (() => void)[] = []
  /** counts what he was sent to do, so that the last one wins */
  private going = 0
  /** the height at which his soles are on the ground */
  private get flat() { return Person.soles.get(this.file) ?? 0 }
  private soles = [new THREE.Vector3(), new THREE.Vector3()]
  /** On a seat, or on the way down to it. */
  get seated() { return !!this.chair && this.chair.state !== 'up' }
  /** He goes there, turns round and sits down. Any key to walk, or anything that sends him somewhere, gets him up again.
   * True when he sits; false when something came in between or he cannot get there. */
  async sit(q: Chair) {
    if (this.carried || this.filmed) return false
    if (this.chair) { if (this.chair.q === q && this.seated) return true; await this.stand() }
    const n = ++this.going, d = q.in ? Math.hypot(q.in[0] - q.x, q.in[1] - q.z) || 1 : 1, far = q.in ? Math.min(d, 0.7) / d : 0
    const x = q.in ? q.x + (q.in[0] - q.x) * far : q.x + Math.sin(q.heading) * SEAT.before, z = q.in ? q.z + (q.in[1] - q.z) * far : q.z + Math.cos(q.heading) * SEAT.before
    const off = () => Math.hypot(this.pos.x - x, this.pos.z - z), lost = () => n !== this.going || !!this.carried || this.led
    if (off() > 0.9) { const [a, b] = q.in ?? [x + Math.sin(q.heading) * 0.35, z + Math.cos(q.heading) * 0.35]; await this.walk([[a, b]], WALK, true); if (lost() || off() > 1.6) return false }
    if (off() > 0.08) { await this.walk([[x, z]], 1); if (lost() || off() > 0.3) return false }
    if (!(await this.face(() => q.heading, 0.14, lost))) return false
    this.move.speed = 0; this.endSign(); this.legs ??= this.legs_()
    this.chair = { q, t: 0, state: 'down', from: this.pos.clone(), turn: this.heading, feet: [0, 1].map((i) => this.legs!.ankle(i, new THREE.Vector3())), view: this.angle(q), next: 9 }
    return true
  }
  /** Up from the seat. Done when he stands; at once if he does already. */
  stand() {
    this.going++; if (!this.chair) return Promise.resolve()
    this.rise(); return new Promise<void>((ok) => { this.risen.push(ok) })
  }
  private rise() {
    const c = this.chair!; if (c.state === 'up') return
    c.t = c.state === 'sat' ? 0 : SEAT.up * (1 - Math.min(1, c.t / SEAT.down)); c.state = 'up' // called back half way down: from there
  }
  /** Turn on the spot until he faces that way, to within `most`. */
  private async face(way: () => number, most: number, lost: () => boolean) {
    for (let i = 0; i < 400 && Math.abs(turnTo(this.heading, way())) > most; i++) { this.toward = way(); await new Promise((ok) => setTimeout(ok, 16)); if (lost() || this.busy) return false }
    this.toward = null
    return !lost()
  }
  private legs_() { const l = new Legs(this.body); this.move.grips.unshift(l); return l }
  /** Nothing of it is left: he is somewhere else now. */
  private upright() {
    this.going++; this.endSign()
    if (this.chair || this.sign) { this.move.sit(0); this.legs?.off(); this.chair = this.sign = null; this.sunk = 0; this.body.position.set(0, this.flat, 0); this.move.bow = 0 }
    for (const f of this.risen.splice(0)) f()
  }
  /** From where he is best seen on that seat: beside him or behind him, wherever the camera has room. */
  private angle(q: Chair) {
    if (q.view !== undefined) return q.heading + q.view
    const g = this.ground, [x0, x1, z0, z1] = g.camera, s = Math.sign(turnTo(q.heading, this.view + this.orbit)) || 1
    let best = 0, most = -1
    for (const o of [0.75 * s, -0.75 * s, 1.35 * s, -1.35 * s, 0, 2.2 * s, -2.2 * s]) {
      const a = q.heading + o; let cx = THREE.MathUtils.clamp(q.x - Math.sin(a) * g.back, x0, x1), cz = THREE.MathUtils.clamp(q.z - Math.cos(a) * g.back, z0, z1)
      if (g.lens) [cx, cz] = g.lens(cx, cz, q.x, q.z)
      let d = Math.hypot(cx - q.x, cz - q.z)
      if (g.solid) for (let i = 1; i <= 8; i++) if (g.solid.some((b) => inBox(q.x + ((cx - q.x) * i) / 8, q.z + ((cz - q.z) * i) / 8, b, 0.16))) { d *= (i - 1) / 8; break }
      if (d > g.back * 0.8) return a
      if (d > most) { most = d; best = a }
    }
    return best
  }
  /** One frame on the seat. */
  private onSeat(dt: number, hurry: number, wants: boolean) {
    const c = this.chair!, { q } = c, m = this.move, p = this.pos, high = (q.height ?? SEAT.height) - SEAT.height
    c.t += dt * hurry
    if (wants) this.rise()
    if (c.state === 'down' && c.t >= SEAT.down) c.state = 'sat'
    const h = c.state === 'up' ? rising(c.t) : sitting(c.state === 'sat' ? 9 : c.t), over = c.state === 'up' && h.over, level = this.ground.height?.(q.x, q.z) ?? 0
    m.speed = m.spin = 0; if (c.state !== 'sat') m.sit(over ? 0 : Math.max(0.0001, h.low)); m.bow = h.bow
    m.heading = c.turn + turnTo(c.turn, q.heading) * h.back
    p.set(THREE.MathUtils.lerp(c.from.x, q.x, h.back), p.y + (level - p.y) * Math.min(1, dt * 14), THREE.MathUtils.lerp(c.from.z, q.z, h.back))
    this.sunk = h.low * (0.33 - high)
    // now and then he shifts about; and he looks where the visitor looks
    if (c.state === 'sat' && !this.food && !this.sign && (c.next -= dt) < 0) { c.next = 14 + Math.random() * 14; m.gesture(['think', 'scratch', 'fidget'][Math.floor(Math.random() * 3)]) }
    m.animate(Math.min(0.1, dt * hurry))
    const a = m.heading + THREE.MathUtils.clamp(turnTo(m.heading, this.view + this.orbit), -1.05, 1.05); m.face.smile = 0
    m.gaze = this.aside.set(p.x + Math.sin(a) * 8, p.y + 1.7 - this.sunk, p.z + Math.cos(a) * 8)
    // the camera comes round to where he is best seen, unless the visitor turns it, and down with him
    if (c.view !== null) { if (this.settled < 0.2 && c.t > 0.3) c.view = null; else if (c.state !== 'up') this.view += turnTo(this.view + this.orbit, c.view) * (1 - Math.exp(-dt * 1.8)) }
    this.trail.reset(); p.y -= this.sunk; this.camera(dt, hurry); p.y += this.sunk
    this.place(); this.body.rotation.set(0, 0, 0); this.body.position.set(0, this.flat + (h.low * high) / this.size, 0)
    // the feet: one after the other to in front of the seat, and flat on the ground
    const { side, ahead } = this.way(), sx = Math.cos(q.heading), sz = -Math.sin(q.heading), ax = Math.sin(q.heading), az = Math.cos(q.heading)
    for (const i of [0, 1]) {
      const [l, f] = SEAT.feet[i], k = h.feet[i], w = c.feet[i], x = q.x + sx * l + ax * f, z = q.z + sz * l + az * f
      this.soles[i].set(THREE.MathUtils.lerp(w.x, x, k), level + SEAT.ankle + Math.sin(Math.PI * k) * Math.min(0.09, Math.hypot(w.x - x, w.z - z) * 0.4), THREE.MathUtils.lerp(w.z, z, k))
    }
    m.feet?.step(Math.min(0.1, dt * hurry), m, null, false) // his own hold on the ground lets go as the seat's takes over
    this.root.updateMatrixWorld(true)
    this.legs!.step(this.soles, ahead, side, [0, 0], THREE.MathUtils.clamp(c.state === 'up' ? (SEAT.up - c.t) / 0.15 : c.t / 0.15, 0, 1))
    if (over) { this.chair = null; this.sunk = 0; this.body.position.set(0, this.flat, 0); m.bow = 0; for (const f of this.risen.splice(0)) f() }
  }

  // ---- with his hands
  private sign: { kind: Sign; t: number; k: number; at: THREE.Vector3; hand: number; feet: THREE.Vector3[] | null; off: boolean; done: (all: boolean) => void } | null = null
  /** his hands have just met */
  onClap: (() => void) | null = null
  /** What he is doing with his hands or knees just now. */
  get signing() { return this.sign && !this.sign.off ? this.sign.kind : null }
  /** A wave, a clap, a finger pointed `at` something, the hands together, down on his haunches, or stroking what is `at` a spot. He turns to it,
   * or walks up to it, first. Walking ends it. False when it was not done to the end, or his hands are full. */
  async gesture(kind: Sign, at?: [number, number, number]) {
    if (this.carried || this.deal || this.filmed) return false
    const g = SIGN[kind], full = [!!this.brolly?.root.visible, !!this.food], free = full.filter((x) => !x).length
    if (free < g.hands) return false
    if (g.low && this.chair) await this.stand()
    const n = ++this.going, lost = () => n !== this.going || !!this.carried || this.led
    if (kind === 'stroke' && at) {
      const dx = this.pos.x - at[0], dz = this.pos.z - at[2], d = Math.hypot(dx, dz) || 1, near = 0.62
      if (Math.abs(d - near) > 0.1) { const spot: [number, number] = [at[0] + (dx / d) * near, at[2] + (dz / d) * near]; await this.walk([spot], 1.2, d > 2); if (lost() || Math.hypot(this.pos.x - spot[0], this.pos.z - spot[1]) > 0.4) return false }
    }
    if (at && !this.chair && !(await this.face(() => Math.atan2(at[0] - this.pos.x, at[2] - this.pos.z), kind === 'point' ? 0.9 : 0.16, lost))) return false
    this.endSign(); if (kind === 'wave') stir.tell('hello', this.pos.x, this.pos.z, this.heading)
    if (kind === 'wave' && free === 2 && !this.chair && !this.sign && this.speed < 0.2) { this.move.gesture('wave', true); return true }
    const a = this.view + this.orbit, v = at ? new THREE.Vector3(...at) : new THREE.Vector3(this.pos.x + Math.sin(a) * 20, this.pos.y + 2.2, this.pos.z + Math.cos(a) * 20)
    while (this.sign) { await new Promise((ok) => setTimeout(ok, 16)); if (lost()) return false } // the last one is still on its way out
    if (g.low) this.legs ??= this.legs_()
    return new Promise<boolean>((done) => { this.sign = { kind, t: 0, k: 0, at: v, hand: full[1] ? 0 : 1, feet: null, off: false, done } })
  }
  private endSign() { const s = this.sign; if (s && !s.off) { s.off = true; s.done(false) } }
  /** down on his haunches: he gets up before he walks */
  private get squat() { return !!this.sign && !!SIGN[this.sign.kind].low && this.sign.k > 0.12 }
  /** One frame of it, laid over whatever the rest of him does. */
  private signs(dt: number) {
    const s = this.sign; if (!s) return
    const g = SIGN[s.kind], m = this.move, size = this.size, was = s.t; s.t += dt
    if (s.off) s.k = Math.max(0, s.k - dt * (g.low ? 1.6 : 3)); else { s.k = strength(s.kind, s.t); if (s.t >= g.long) { s.off = true; s.done(true) } }
    if (s.off && s.k <= 0) { this.sign = null; if (!this.chair) { m.bow = 0; if (g.low) { this.sunk = 0; this.body.position.set(0, this.flat, 0); m.feet?.from(this.soles, m, this.ground.tread ?? this.ground.height) } } return }
    const k = s.k, { side, ahead } = this.way(), [to, fingers, palm] = Person.to, p = this.pos
    if (g.low) {
      if (!s.feet) { this.root.updateMatrixWorld(true); s.feet = [0, 1].map((i) => this.legs!.ankle(i, new THREE.Vector3())) }
      const back = THREE.MathUtils.smoothstep(k, 0, 0.45), down = 0.47 * size * k, [l, r] = this.soles
      this.sunk = down + 0.06 * k; m.bow = (s.kind === 'stroke' ? 0.42 : 0.24) * k
      this.body.position.set(0, this.flat - down / size, -0.1 * k); this.root.updateMatrixWorld(true)
      l.copy(s.feet[0]).addScaledVector(ahead, 0.08 * back); r.copy(s.feet[1]).addScaledVector(ahead, -0.2 * back); r.y += 0.07 * k + Math.sin(Math.PI * back) * 0.04
      this.legs!.step(this.soles, ahead, side, [0, 0.75 * k], 1)
    }
    const low = this.sunk, arm = (i: number, grip: keyof typeof GRIP, much = k) => { const h = this.hand(i); h?.keep(); this.reach(i, to, much); palm.addScaledVector(fingers.normalize(), -palm.dot(fingers)).normalize(); h?.close(fingers, palm, GRIP[grip], much) }
    const o = s.hand ? -1 : 1
    if (s.kind === 'wave') {
      const w = Math.sin(s.t * 9)
      to.copy(p).addScaledVector(side, o * (0.36 + 0.06 * w) * size).addScaledVector(ahead, 0.2 * size); to.y += 1.62 * size - low
      fingers.set(0, 1, 0).addScaledVector(side, o * 0.35 * w); palm.copy(ahead); arm(s.hand, 'flat'); m.face.smile = 0.8
    } else if (s.kind === 'point') {
      to.copy(p).addScaledVector(side, o * 0.19 * size); to.y += 1.42 * size - low; fingers.copy(s.at).sub(to).normalize()
      to.addScaledVector(fingers, 0.52 * size); palm.set(0, -1, 0).addScaledVector(side, -o * 0.4); arm(s.hand, 'point'); m.gaze = this.aside.copy(s.at)
    } else if (s.kind === 'clap' || s.kind === 'pray') {
      const pray = s.kind === 'pray', gap = pray ? 0.036 : 0.036 + 0.1 * apart(s.t - g.in)
      if (pray) m.bow = 0.3 * k * THREE.MathUtils.smoothstep(s.t, 1.1, 1.9) * (1 - THREE.MathUtils.smoothstep(s.t, 2.7, 3.4))
      for (const i of [0, 1]) {
        const w = i ? -1 : 1
        to.copy(p).addScaledVector(side, w * gap * size).addScaledVector(ahead, (pray ? 0.23 + m.bow * 0.3 : 0.33) * size); to.y += (pray ? 1.2 - m.bow * 0.12 : 1.16) * size - low
        if (pray) fingers.set(0, 1, 0).addScaledVector(ahead, 0.25 + m.bow); else fingers.copy(ahead).multiplyScalar(0.75).addScaledVector(side, -w * 0.12).setY(i ? 0.55 : 0.8)
        palm.copy(side).multiplyScalar(-w); arm(i, 'flat')
      }
      if (!pray && s.t > g.in && s.t < g.long - g.in && claps(was - g.in, s.t - g.in)) this.onClap?.()
    } else if (s.kind === 'stroke') {
      const w = (s.t - g.in) * 2.6
      to.copy(s.at).addScaledVector(side, 0.07 * Math.sin(w)).addScaledVector(ahead, -0.11); to.y += 0.035 + 0.02 * Math.cos(w * 2)
      fingers.copy(ahead).addScaledVector(side, -o * 0.35).setY(-0.1); palm.set(0, -1, 0).addScaledVector(ahead, 0.25); arm(s.hand, 'tray', THREE.MathUtils.smoothstep(k, 0.35, 1))
      m.gaze = this.aside.copy(s.at); m.face.smile = 0.8
    } else m.gaze = this.aside.copy(p).addScaledVector(ahead, 1).setY(p.y + 0.3)
  }

  carry(what: Food | '') { this.asked++; this.settle(); this.empty(); super.carry(what); if (what) this.food = new Meal(what) }
  /** Whoever was serving him is done with it, however far they had got. */
  private settle() {
    const m = this.deal; if (!m) return
    this.slide(1); this.deal = null; this.move.bow = m.from.move.bow = 0; this.toward = null
    if (m.from.serving) { m.from.serving = null; m.from.carry('') }
  }
  /** Buy this from somebody behind a counter: he steps up to it, they hold it out, and he takes it. Walking off before he has it, or
   * being put somewhere else, calls it off. Says whether it got as far as holding it out. */
  async receive(kind: Food, from: Person) {
    this.settle(); if (this.chair) await this.stand()
    this.going++; const n = ++this.asked, s = from.move.pos, [x0, x1, z0, z1] = this.ground.edges
    let x = THREE.MathUtils.clamp(s.x, x0 + 0.04, x1 - 0.04), z = THREE.MathUtils.clamp(s.z, z0 + 0.04, z1 - 0.04)
    const l = Math.hypot(s.x - x, s.z - z) || 1, by = Math.min(STEP[kind], Math.max(0, l - 1.3)); x += ((s.x - x) / l) * by; z += ((s.z - z) / l) * by
    if (Math.hypot(x - this.pos.x, z - this.pos.z) > 0.12) await this.walk([[x, z]], 1.35)
    if (this.food && n === this.asked) await this.finish() // one thing at a time
    if (n !== this.asked || this.carried || this.led || Math.hypot(s.x - this.pos.x, s.z - this.pos.z) > l + 0.6) return false
    const dx = s.x - this.pos.x, dz = s.z - this.pos.z, d = Math.hypot(dx, dz), over = d <= REACH
    this.toward = Math.atan2(dx, dz)
    // half way between them; or, too far to reach across, from the front of the stall
    const k = over ? 0.5 : 0.66 / d, at = new THREE.Vector3(this.pos.x + dx * k, this.pos.y + (over ? 1.3 : 0.92), this.pos.z + dz * k)
    this.deal = { kind, from, t: -0.05, at, over }
    from.carry(kind); from.serving = { kind, at, k: 0, gone: false, down: !over }
    return true
  }
  /** What he has, or is being given, after everything else he does. */
  private fed(dt: number) {
    const m = this.deal
    if (m) {
      if (m.t < TAKEN && (this.led || this.path.length)) { this.settle(); return }
      if (m.t > 0 || Math.abs(turnTo(this.heading, Math.atan2(m.at.x - this.pos.x, m.at.z - this.pos.z))) < 0.3) m.t += dt
      const h = handing(Math.max(0, m.t)), s = m.from.serving, mine = h.his && !this.food, was = Person.to[4]
      if (mine) { m.from.ware(was); super.carry(m.kind); this.food = new Meal(m.kind); m.from.carry(''); if (s) s.gone = true }
      if (s) { s.k = h.give; m.from.move.bow = h.give * (m.over ? 0.5 : 0.1) }
      this.move.bow = h.take * (m.over ? 0.46 : 0.3)
      if (h.over) { this.settle(); return }
      if (h.take > 0.001 || this.food) this.hold(m.kind, m.at, h.take, !this.food)
      if (mine) this.from(was)
      this.slide(dt)
    } else if (this.food) {
      const f = this.food, calm = this.speed < 1.75 && this.shoved > 1.2 && !this.filmed
      if (f.gone > 0) { this.clearing(f, dt); return }
      if (this.eat(f, dt, calm, !this.brolly?.root.visible)) munch(FOOD[f.kind].noise === 'sip' && !f.left ? 'last' : FOOD[f.kind].noise)
    }
  }
  /** Nothing is left but the paper: into a bin if one is near, or else, folded small, into his pocket. */
  private clearing(f: Meal, dt: number) {
    if (!FOOD[f.kind].rest) { super.carry(''); this.empty(); return }
    if (!this.thrown) {
      const p = this.pos, bins = this.ground.bins ?? [], by = this.chair ? undefined : bins.find(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1.9), turn = by ? Math.atan2(by[0] - p.x, by[1] - p.z) : 0
      const near = by && Math.abs(turnTo(this.heading, turn)) < 0.6 ? by : null
      f.gone += dt; this.hold(f.kind)
      if (by && !near && this.speed < 0.1) this.toward = turn // he turns to it first
      if (!near && f.gone < (by ? 11 : bins.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 12) ? 7 : 0.4)) return // a bin is not far: he may well pass it
      this.thrown = { t: 0, bin: near, from: new THREE.Vector3(), flew: false }; munch('paper')
    }
    const q = this.thrown, h = away(q.t += dt, !!q.bin), { side, ahead } = this.way(), to = Person.to[4].copy(this.pos), c = this.cornet
    if (q.bin) { const x = q.bin[0] - to.x, z = q.bin[1] - to.z, l = Math.hypot(x, z) || 1; to.x += (x / l) * 0.5; to.z += (z / l) * 0.5; to.y += 1.12 }
    else to.addScaledVector(side, -0.2 * this.size).addScaledVector(ahead, 0.07).setY(this.pos.y + 0.93 * this.size)
    if ((h.fly || h.gone) && h.k > 0.01) this.reach(1, to, h.k)
    if (c && !h.gone) {
      if (!h.fly) this.hold(f.kind, to, h.k)
      c.scale.setScalar(1 - h.crush)
      if (h.fly) {
        if (!q.flew) { q.flew = true; c.getWorldPosition(q.from) }
        const [x, z] = q.bin!, k = h.fly, y = this.pos.y + 1; c.parent!.updateWorldMatrix(true, false)
        c.position.copy(c.parent!.worldToLocal(Person.to[5].set(x, 0, z).lerp(q.from, 1 - k).setY(y * k + q.from.y * (1 - k) + 0.9 * k * (1 - k))))
      }
    } else if (c) { super.carry(''); if (q.bin) munch('bin') }
    if (h.over) { super.carry(''); this.empty() }
  }
  put(x: number, z: number, heading: number, ground: Ground) {
    this.stop()
    this.settle(); if (this.food && this.food.left <= 0) { super.carry(''); this.empty() }
    this.upright(); this.shoved = 9; this.move.twist = 0
    this.ground = ground
    this.toward = null
    this.move.pos.set(x, ground.height?.(x, z) ?? 0, z)
    this.move.heading = this.view = heading
    this.trail.reset(); this.orbit = this.tilt = this.move.speed = this.move.spin = 0
    this.eye.copy(this.pos)
    this.film(1)
    this.place()
  }
  free(x: number, z: number) {
    const [x0, x1, z0, z1] = this.ground.edges
    return x > x0 && x < x1 && z > z0 && z < z1 && !this.ground.blocks.some((b) => inBox(x, z, b, 0.24)) && !((this.ground.out?.(x, z) ?? 0) > 0)
  }

  /** How far inside the furniture, or outside the room, a spot is. */
  private depth(x: number, z: number) {
    const [x0, x1, z0, z1] = this.ground.edges
    let d = Math.max(0, x0 - x, x - x1, z0 - z, z - z1, this.ground.out?.(x, z) ?? 0)
    for (const b of this.ground.blocks) if (inBox(x, z, b, 0.24)) d = Math.max(d, Math.min(x - b[0], b[1] - x, z - b[2], b[3] - z) + 0.24)
    return d
  }

  /** Walk through these spots, one after another. Resolves on arrival; any key takes over. */
  walk(spots: [number, number][], pace = WALK, careful = false) {
    if (this.carried) return Promise.resolve()
    this.done?.()
    this.careful = careful
    this.path = spots.map(([x, z]) => new THREE.Vector2(x, z))
    this.pace = pace
    return new Promise<void>((ok) => { this.done = ok })
  }
  stop() {
    this.path = []
    const d = this.done
    this.done = null
    d?.()
  }
  get busy() { return this.path.length > 0 }
  get moving() { return this.speed > 0.05 }

  step(dt: number, hurry = 1) {
    bumps.step(dt); stir.step(dt)
    if (this.carried) { if (this.chair || this.sign) this.upright(); this.settled += dt; if (this.settled > 1.6) { this.orbit -= this.orbit * Math.min(1, dt * 2.5); this.tilt -= this.tilt * Math.min(1, dt * 2.5) } return }
    const k = this.keys, m = this.move
    const f = Number(k.has('w')) - Number(k.has('s')), r = Number(k.has('d')) - Number(k.has('a'))
    let want = 0, aim = m.heading, brisk = 1
    const steered = this.on && (f || r)
    if (this.chair) { this.led = !!steered; bumps.him = null; this.onSeat(dt, hurry, !!steered || this.path.length > 0); this.signs(dt); this.fed(dt); return }
    if (steered || this.path.length) this.endSign()
    if (!steered) this.held = ''
    else {
      if (this.path.length) this.stop()
      // the keys choose a way to go as seen when they are pressed. He keeps to it while the camera comes
      // round behind him; forward and a side together walk a curve
      if (this.held !== `${f}${r}`) { this.held = `${f}${r}`; this.course = this.view + this.orbit + Math.atan2(-r, f) }
      else this.course += this.orbit - (f > 0 ? r * 1.15 * dt : 0)
      aim = this.course
      want = k.has('shift') ? RUN : WALK
    }
    if (steered || this.path.length) this.toward = null
    else if (this.toward !== null && Math.abs(turnTo(m.heading, this.toward)) > 0.12) { aim = this.toward; brisk = 0.62 } // on the spot, no faster than feet can follow
    this.led = !!steered
    if (bumps.him) { stir.tell('bump', this.pos.x, this.pos.z); this.shoved = 0; this.shovedSide = bumps.him.side; bumps.him = null; m.speed *= 0.2 }
    this.shoved += dt; m.twist = this.shovedSide * 0.62 * shove(this.shoved) + m.bow * 1.1 // reaching: the shoulder goes with the arm
    const back = recoil(this.shoved)
    // looked at afresh every small step: with the ride hurried along on a slow machine one frame covers
    // metres, and he would stride past the spot and circle it for good
    const follow = () => {
      const to = this.path[0], last = this.path.length === 1
      const dx = to.x - this.pos.x, dz = to.y - this.pos.z, d = Math.hypot(dx, dz)
      // corners are cut a little, the last spot is reached
      if (d < (last ? 0.06 : 0.35)) {
        this.path.shift()
        want = this.path.length ? this.pace : 0
        if (!this.path.length) this.stop()
      } else {
        aim = Math.atan2(dx, dz)
        want = last ? Math.min(this.pace, Math.max(0.3, Math.sqrt(2 * 1.5 * d))) : this.pace
      }
    }
    for (let left = dt * hurry; left > 0; left -= 0.033) {
      const h = Math.min(left, 0.033)
      if (!steered && this.path.length) follow()
      if (back) { aim = m.heading; want = back } // half a step back
      if (this.squat) { aim = m.heading; want = 0 }
      m.steer(h, aim, want, brisk)
      this.go(m.speed * h)
    }
    const level = this.ground.height?.(this.pos.x, this.pos.z) ?? 0
    this.pos.y += (level - this.pos.y) * Math.min(1, dt * 14)
    m.animate(Math.min(0.1, dt * hurry))
    // he looks where the visitor looks, and at the visitor who comes round to his front; standing about, a
    // glance to one side now and then
    const off = turnTo(this.heading, this.view + this.orbit), met = this.on && !this.filmed && Math.abs(off) > 1.35
    // whoever he stands before notices him, and he nods back
    const seen = this.on && !this.filmed && !this.sign ? this.regard.step(dt, this, among.people, among.street) : null
    if (seen && stir.meet(seen, this.pos, answers((seen as { bold?: number }).bold ?? 0.5, false) === 'nod' ? 'nod' : 'wave', 2.6, 'met')) { this.theirs.set(seen.x, this.pos.y + 1.55, seen.z); this.eyed = 2.3; m.bob = -0.95 }
    if (m.speed > 0.15) this.eyed = 0; else this.eyed -= dt
    m.face.smile = met || this.toward !== null || this.eyed > 0 ? 0.8 : 0
    if ((this.glance -= dt) < 0 || m.speed > 0.05 || this.filmed) this.side = 0
    if (m.speed > 0.05 || this.filmed) this.bored = 6 + Math.random() * 6
    else if ((this.bored -= dt) < 0) {
      this.side = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.24)
      this.glance = 1.8 + Math.random() * 1.6
      this.bored = 8 + Math.random() * 8
    }
    if (met) m.gaze = this.aside.copy(this.cam)
    else if (this.eyed > 0) m.gaze = this.theirs
    else if ((this.on && !this.filmed) || this.side) {
      const a = this.heading + THREE.MathUtils.clamp(off, -1.05, 1.05) + this.side
      m.gaze = this.aside.set(this.pos.x + Math.sin(a) * 8, this.pos.y + 1.7, this.pos.z + Math.cos(a) * 8)
    } else m.gaze = null
    // his weight goes into a bend, and forward as he sets off
    const push = (m.speed - this.was) / Math.max(dt, 0.001)
    this.was = m.speed
    this.bank += (THREE.MathUtils.clamp(-m.spin * m.speed * 0.022, -0.13, 0.13) - this.bank) * Math.min(1, dt * 7)
    this.pitch += (THREE.MathUtils.clamp(push * 0.016, -0.05, 0.07) - this.pitch) * Math.min(1, dt * 6)
    this.camera(dt, hurry)
    this.place()
    this.body.rotation.set(this.pitch, 0, this.bank)
    m.feet?.step(Math.min(0.1, dt * hurry), m, this.ground.tread ?? this.ground.height, !this.sign || !SIGN[this.sign.kind].low)
    this.signs(dt); this.fed(dt)
  }

  private regard = new Regard()
  /** whose eyes he has met, and for how much longer he looks there */
  private theirs = new THREE.Vector3()
  private eyed = 0
  private bend = 1
  /** Straight into a pillar: round it, by whichever side is less of a turn. */
  private skirt(a: number, by: number, ok: (x: number, z: number) => boolean) {
    const p = this.pos
    for (let t = 0.3; t < 1.5; t += 0.2) for (const s of [this.bend, -this.bend]) {
      const x = Math.sin(a + t * s), z = Math.cos(a + t * s)
      if (!ok(p.x + x * by, p.z + z * by) || !ok(p.x + x * 0.4, p.z + z * 0.4)) continue
      p.x += x * by; p.z += z * by; this.bend = s
      return true
    }
    return false
  }
  /** Move, sliding along whatever is in the way. */
  private go(by: number) {
    const p = this.pos, a = this.move.heading, x0 = p.x, z0 = p.z
    if (by < 0) { const x = p.x + Math.sin(a) * by, z = p.z + Math.cos(a) * by; if (this.free(x, z)) { p.x = x; p.z = z } }
    if (by <= 0) return
    let nx = p.x + Math.sin(a) * by, nz = p.z + Math.cos(a) * by
    const guided = this.path.length > 0 && !this.careful
    // from a counter he has to turn round first: the step into it that he takes meanwhile is no reason to give up
    const turning = this.path.length > 0 && Math.cos(Math.atan2(this.path[0].x - x0, this.path[0].y - z0) - a) < 0.8
    if (!guided) for (const o of this.others) {
      const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz)
      if (d < 0.53 && this.on) { const at = bumps.touch(o, p, Math.sin(a) * this.speed, Math.cos(a) * this.speed); if (at) bumps.who = { body: o, from: p } }
      if (d < 0.5 && d > 0.001) { nx = o.x + (dx / d) * 0.5; nz = o.z + (dz / d) * 0.5 }
    }
    // a scripted walk can leave him a touch inside something: then any step that leads out of it is fine
    const deep = this.depth(p.x, p.z), ok = (x: number, z: number) => this.free(x, z) || (deep > 0 && this.depth(x, z) < deep)
    if (guided || ok(nx, nz)) { p.x = nx; p.z = nz }
    else if (ok(nx, p.z)) p.x = nx
    else if (ok(p.x, nz)) p.z = nz
    else if (!this.skirt(a, by, ok)) { this.move.speed *= 0.8; if (this.path.length && !turning) this.stop() }
    // sent somewhere he cannot get to, he stands at the rail rather than walking on the spot
    if (this.careful && this.path.length && !turning && Math.hypot(p.x - x0, p.z - z0) < by * 0.2) this.stop()
  }

  /** The camera is on a loose string: it trails him and swings round behind him, unless it is being turned by hand. */
  private camera(dt: number, hurry: number) {
    this.settled += dt
    if (this.watch) this.seen.copy(this.watch.at)
    const look = this.watch && this.speed < 0.1 && this.settled > 0.8 ? 1 : 0
    this.seeing = THREE.MathUtils.clamp(this.seeing + (look ? dt / 1.7 : -dt / 0.8), 0, 1)
    const by = this.trail.step(dt * hurry, { view: this.view + this.orbit, heading: this.heading, speed: this.speed, settled: this.settled, led: this.led, posed: this.toward !== null, staged: !this.on || this.filmed })
    // the dragged part is folded into the view, so nothing jumps
    this.view += this.orbit + by
    this.orbit = 0
    if (this.settled > 1.5 && this.speed > 0.3) this.tilt *= Math.exp(-dt * 0.7)
    this.eye.lerp(this.pos, 1 - Math.exp(-dt * 9 * hurry))
    if (this.eye.distanceTo(this.pos) > 1.2) this.eye.copy(this.pos)
    this.wide += (THREE.MathUtils.smoothstep(this.speed, 1.8, 3.2) - this.wide) * Math.min(1, dt * 3)
    this.film(1 - Math.exp(-dt * 13 * hurry))
  }

  /** where the camera is, which other people walk round as well */
  cam = new THREE.Vector3()
  get lens() { return this.cam }
  private close = false
  /** the same on the ground, for people who are to keep out of the picture */
  readonly view_: View = { cx: 0, cz: 0, hx: 0, hz: 0, vx: 0, vz: 0 }
  private mark = new THREE.Vector3()
  /** sitting in something that has its own camera: he goes where it goes */
  carried: (() => Pose) | null = null
  /** something big to look at while he stands: the camera steps back and takes it in */
  watch: { at: THREE.Vector3; w: number } | null = null
  private seeing = 0
  private seen = new THREE.Vector3()
  private back = new THREE.Vector3()
  /** Over his shoulder. */
  shot(): Pose {
    if (this.carried) return this.carried()
    const k = this.seeing * this.seeing * (3 - 2 * this.seeing)
    if (k < 0.001) return { p: this.cam.toArray(), t: this.mark.toArray(), fov: 50 + 7 * this.wide }
    // a little to one side of him and low, so that he stands at the edge of the picture
    const a = Math.atan2(this.seen.x - this.pos.x, this.seen.z - this.pos.z), g = this.ground
    let cx = this.pos.x - Math.sin(a) * 4.4 + Math.cos(a) * 0.55, cz = this.pos.z - Math.cos(a) * 4.4 - Math.sin(a) * 0.55
    if (g.lens) [cx, cz] = g.lens(cx, cz, this.pos.x, this.pos.z)
    // little room behind him: further to the side, or he would stand in front of it
    const tight = Math.max(0, 1 - Math.hypot(cx - this.pos.x, cz - this.pos.z) / 4)
    cx += Math.cos(a) * tight * 2.4; cz -= Math.sin(a) * tight * 2.4
    const b = this.back.set(cx, this.pos.y + 1.3, cz)
    const p = this.cam.clone().lerp(b, k), t = this.mark.clone(), far = this.seen.distanceTo(p)
    // the point looked at goes out as the camera turns, so nothing swings
    // in a squarer window the card at the lower left reaches further in, so the wall moves over a little
    const wide = innerWidth / innerHeight, by = wide > 1.2 ? far * 0.075 * THREE.MathUtils.smoothstep(1.78 - wide, 0, 0.18) : 0
    t.sub(this.cam).setLength(far).add(this.cam).lerp(new THREE.Vector3(this.seen.x + Math.cos(a) * by, this.seen.y - far * 0.10, this.seen.z - Math.sin(a) * by), k)
    return { p: p.toArray(), t: t.toArray(), fov: THREE.MathUtils.lerp(50 + 7 * this.wide, 58, k) }
  }
  private film(k: number) {
    const a = this.view + this.orbit, g = this.ground
    const [x0, x1, z0, z1] = g.camera
    const b = g.back
    const side = g.side ?? 0.36
    const rx = -Math.cos(a), rz = Math.sin(a)
    const p = this.eye
    let cx = THREE.MathUtils.clamp(p.x - Math.sin(a) * b + rx * side, x0, x1)
    let cz = THREE.MathUtils.clamp(p.z - Math.cos(a) * b + rz * side, z0, z1)
    let roof = g.roof
    if (g.lens) [cx, cz, roof] = g.lens(cx, cz, p.x, p.z)
    if (g.solid) for (let i = 1; i <= 12; i++) { // come in front of whatever stands between
      const x = p.x + ((cx - p.x) * i) / 12, z = p.z + ((cz - p.z) * i) / 12
      if (!g.solid.some((s) => inBox(x, z, s, 0.16))) continue
      cx = p.x + ((cx - p.x) * (i - 1)) / 12; cz = p.z + ((cz - p.z) * (i - 1)) / 12
      break
    }
    // with no room to swing round him, it goes over his head instead
    const tight = 1 - THREE.MathUtils.smoothstep(Math.hypot(this.cam.x - p.x, this.cam.z - p.z), 0.5, b * 0.72)
    const y = Math.min(roof, Math.max(g.under?.(cx, cz, p.x, p.z) ?? 0.35, p.y + 1.62 + (g.over ?? 0) + this.tilt * b * 0.8 + tight * 0.34))
    this.cam.x += (cx - this.cam.x) * k; this.cam.y += (y - this.cam.y) * k; this.cam.z += (cz - this.cam.z) * k
    // pressed right up against him, look past him
    const by = Math.hypot(this.cam.x - p.x, this.cam.z - p.z); this.close = by < (this.close ? 0.74 : 0.62)
    this.clear.value = THREE.MathUtils.clamp(this.clear.value + (this.close ? -k : k) * 0.6, 0, 1)
    const q = this.view_; q.cx = this.cam.x; q.cz = this.cam.z; q.hx = p.x; q.hz = p.z; q.vx = Math.sin(this.heading) * this.speed; q.vz = Math.cos(this.heading) * this.speed
    this.mark.set(p.x + rx * side + Math.sin(a) * 1.6, p.y + 1.42 + tight * 0.22 - this.tilt * 0.5, p.z + rz * side + Math.cos(a) * 1.6)
  }
}

/** What someone does when they get to a spot, and for how long. */
type Do = 'text' | 'look' | 'stand' | 'call' | 'on'
/** x, z, what to do there, for how many seconds, facing which way */
export type Stop = [number, number, Do?, number?, number?]

/** Who they are: two sit with a phone, one dozes, one will not keep still. */
const CAST: { file: string; woman: boolean; at: [number, number, number]; rest: string; arms?: string; does: string[] }[] = [
  { file: 'p0', woman: true, at: [1.95, -2.62, 0], rest: 'fsit', arms: 'ftext', does: [] },
  { file: 'p1', woman: false, at: [-1.72, -2.62, 0], rest: 'sit', does: ['yawn', 'scratch', 'sit2'] },
  { file: 'p2', woman: true, at: [2.42, -0.62, Math.PI], rest: 'fsit', does: ['fhair', 'flook', 'fthink'] },
  { file: 'p3', woman: false, at: [-2.36, -0.62, Math.PI], rest: 'sit', arms: 'text', does: [] },
  { file: 'p4', woman: true, at: [7.7, -2.62, 0], rest: 'fsit', does: ['flook', 'fhair'] },
  { file: 'p5', woman: false, at: [-4.0, -2.62, 0], rest: 'fidget', does: ['think', 'scratch'] },
  { file: 'p6', woman: true, at: [4.55, -1.32, -1.2], rest: 'ftext', does: [] },
  { file: 'p7', woman: false, at: [-5.6, -1.5, 1.3], rest: 'idle', does: ['look'] },
  // two friends, who turn up wherever he goes
  { file: 'f0', woman: false, at: [-2.86, -2.62, 0], rest: 'sit', arms: 'text', does: [] },
  { file: 'f1', woman: false, at: [-2.3, -2.62, 0], rest: 'sit2', does: ['yawn', 'think', 'scratch'] },
]

/** Everything the station needs once the harbour is showing. */
export const later = () => send('/station/platform.glb', '/station/hall.glb', ...CAST.map((c) => `/station/people/${c.file}.glb`))

/** People on their way somewhere. */
export class Crowd {
  people: Person[] = []
  private next = CAST.map((_, i) => 3 + i * 1.7)
  /** how hard the train is pulling, which everyone aboard leans against */
  pull = 0
  private lean = 0
  async load(e: Engine) {
    await Promise.all(CAST.map(async (c, i) => {
      const p = await new Person().load(c.file, 1.6, c.woman)
      p.move.pos.set(c.at[0], 0, c.at[1])
      p.move.heading = c.at[2]
      p.place()
      p.move.rest(c.rest, c.arms)
      if (c.rest.includes('sit') || c.rest === 'fidget') p.body.position.y = 0
      if (c.arms || c.rest === 'ftext') p.phone()
      p.root.add(footing(p))
      p.move.animate(0.5)
      e.train.add(p.root)
      this.people[i] = p
    }))
    return this
  }
  step(dt: number, him?: Walker) {
    this.lean += (this.pull - this.lean) * Math.min(1, dt * 3)
    this.people.forEach((p, i) => {
      const c = CAST[i]
      if (c.does.length && (this.next[i] -= dt) < 0) {
        p.move.gesture(c.does[Math.floor(Math.random() * c.does.length)])
        this.next[i] = 9 + Math.random() * 14
      }
      // people look up when he walks by, and then back at what they were doing
      const near = him && him.moving && Math.hypot(him.pos.x - c.at[0], him.pos.z - c.at[1]) < 2.1
      p.move.gaze = near ? him.head : null
      p.move.animate(dt)
      p.yield(dt, him)
      const s = Math.sin(c.at[2]), k = this.lean * 0.05
      p.body.rotation.set(k * s, 0, -k * Math.cos(c.at[2]))
    })
  }
}

interface Passer { who: Person; stops: Stop[]; i: number; left: number; pace: number; still: boolean; does: string[]; next: number; friend: boolean; met: boolean; treat?: () => void; lens?: THREE.Vector3; side: number; mate?: Person; see?: THREE.Vector3; up: number; seen: number; body: Body & { bold: number }; /** the last thing they did, and until when */ now: string; until: number; /** both hands free; taking a picture; how far the hands are up */ free: boolean; snaps: boolean; snap: number; /** on a chair */ sits: boolean; /** walked into: seconds since, on which side, and whether from the front */ hit: number; hitSide: number; hitWay: number; meal: Meal | null
  /** something they do all of a sudden, for how long, and since when; which way they stood before they turned to look */ act: Sudden | 'shy' | ''; len: number; t: number; home?: number; shot: boolean }

/** The passengers' twins, up and about in the other rooms: each has a round of places to be, walks between
 * them the way he does, and stops to look at something or answer a message. */
export class Passers {
  root = new THREE.Group()
  mats: THREE.MeshStandardMaterial[] = []
  all: Passer[] = []
  /** how high the ground is, where it is not flat */
  height: ((x: number, z: number) => number) | null = null

  constructor(crowd: Crowd, plans: { who: number; pace?: number; stops: Stop[]; rest?: string; does?: string[]; phone?: boolean; friend?: boolean; rain?: string; has?: 'waffle' | 'tea' | 'dimsum'; see?: [number, number, number] }[]) {
    plans.forEach((q, n) => {
      const nth = copies.get(q.who) ?? 0
      copies.set(q.who, nth + 1)
      const who = crowd.people[q.who].twin(q.friend || q.who > 7 ? 0 : nth) // friends keep their own clothes
      const under = footing(who); who.root.add(under); this.feet.push(under)
      this.root.add(who.root)
      this.mats.push(...who.mats)
      if (q.rain) this.mats.push(...who.shelter(q.rain))
      if (q.has) who.carry(q.has)
      const [x, z, , , face] = q.stops[0]
      const still = q.stops.length === 1
      const p: Passer = { who, stops: q.stops, i: 1 % q.stops.length, left: 0, pace: q.pace ?? 1.3, still, does: q.does ?? [], next: 2 + n * 2.3, friend: !!q.friend, met: false, side: 0, see: q.see && new THREE.Vector3(...q.see), up: 0, seen: 0, body: { x, z, u: 0, v: 0, bold: (n * 0.618 + 0.45) % 1 }, now: '', until: 0, free: !q.rain && !q.has && !q.phone, snaps: false, snap: 0, sits: /sit|fidget/.test(q.rest ?? ''), hit: 9, hitSide: 1, hitWay: -1, meal: q.has ? new Meal(q.has, true) : null, act: '', len: 0, t: 0, shot: false }
      who.move.face.low = 0.11
      if (!still) { // part of the way round already
        const [a, b] = q.stops[1]
        const k = (n * 0.37) % 0.8
        who.move.pos.set(x + (a - x) * k, 0, z + (b - z) * k)
        who.move.heading = Math.atan2(a - x, b - z)
        who.move.speed = p.pace
      } else { who.move.pos.set(x, 0, z); who.move.heading = face ?? 0 }
      if (q.rest) who.move.rest(q.rest)
      if (q.phone) who.phone()
      who.place()
      this.all.push(p)
    })
    // nobody stops where somebody is standing already: a step short of it, on the side they come from
    for (const p of this.all) if (!p.still) p.stops = p.stops.map((s, i) => {
      const [x, z, ...rest] = s, from = p.stops[(i + p.stops.length - 1) % p.stops.length]
      for (const q of this.all) if (q.still && Math.hypot(q.stops[0][0] - x, q.stops[0][1] - z) < 0.85) { const [a, b] = q.stops[0], l = Math.hypot(from[0] - a, from[1] - b) || 1; return [a + ((from[0] - a) / l) * 0.95, b + ((from[1] - b) / l) * 0.95, ...rest] as Stop }
      return s
    })
    this.bodies = this.all.map((p) => p.body)
    // whoever stands or sits facing somebody near looks at them
    for (const p of this.all) if (p.still && !p.see) {
      const m = p.who.move; let near = 2.3
      for (const q of this.all) {
        const x = q.who.move.pos.x - m.pos.x, z = q.who.move.pos.z - m.pos.z, d = Math.hypot(x, z)
        if (q !== p && q.still && d < near && Math.abs(turnTo(m.heading, Math.atan2(x, z))) < 1.25) { near = d; p.mate = q.who }
      }
    }
  }
  private bodies: Body[]
  private feet: THREE.Object3D[] = []
  private t = 0
  private static drift = { left: 0, keep: 1 }
  private static at = new THREE.Vector3()
  private static way = { x: 0, z: 0, side: 0 }
  /** What somebody has their eyes on: whoever they are with, their table, the way ahead. He gets a glance as he comes by, no
   * more, because the camera is always behind him and a longer look would be a stare into it. */
  private eyes(p: Passer, dt: number, man: Walker, away: number) {
    const m = p.who.move, at = Passers.at, v = man.view_
    if (away > 5) p.seen = 0
    else if (away < 2.6 && !p.seen) p.seen = 1.3
    if (p.seen > 0) { p.seen -= dt; if (p.seen <= 0) p.seen = -1; return man.head }
    if ((p.up -= dt) < -1.6) p.up = 3 + Math.random() * 4 // and away from it for a moment
    const on = among.see
    if (on && p.still && p.up > -0.8) { const d = Math.hypot(on.x - m.pos.x, on.z - m.pos.z); if (d < on.near && d > 0.3) return at.set(on.x, on.y, on.z); if (d <= 0.3) return at.set(m.pos.x + Math.sin(m.heading) * 0.7, on.y - 0.45, m.pos.z + Math.cos(m.heading) * 0.7) }
    if (p.mate?.root.visible && p.up > 0) return p.mate.move.headAt(at)
    if (p.see) return p.up > 0 ? p.see : null
    if (m.speed < 0.3) return null
    const lens = turnTo(m.heading, Math.atan2(v.cx - m.pos.x, v.cz - m.pos.z)), turn = Math.abs(lens) < 0.3 ? (lens > 0 ? -0.42 : 0.42) : 0
    return at.set(m.pos.x + Math.sin(m.heading + turn) * 5, m.pos.y + 1.15, m.pos.z + Math.cos(m.heading + turn) * 5)
  }

  /** He has pressed this one: they wait for him, and once he has waved they answer. */
  hold(who: Person) { const p = this.all.find((q) => q.who === who); if (p && !p.friend) stir.meet(p.body, p.body, 'stop', 6) }
  answer(who: Person) { const p = this.all.find((q) => q.who === who); if (p) stir.meet(p.body, p.body, answers(p.body.bold), 2.8) }
  /** Something has reached them. Says which way it is, for those who turn round for it. */
  private hears(p: Passer, n: News, man: Walker) {
    const m = p.who.move, own = n.kind === 'met' || n.kind === 'asked'; if (own) { n.x = man.pos.x; n.z = man.pos.z }
    if (!n.step) {
      if (p.who.serving || p.treat || p.lens || p.hit < 2) { stir.drop(p.body); return null }
      n.step = 1; p.next = Math.max(p.next, n.end - n.now + 2); p.home ??= m.heading
      if (n.kind === 'met' && !p.friend && Math.random() < 0.5) stir.word = { who: p.who, from: m.pos, woman: p.who.woman }
      if (n.role === 'flinch') this.does(p, 'flinch', 0.25)
    }
    if (n.role === 'look') return null
    const dir = Math.atan2(n.x - m.pos.x, n.z - m.pos.z)
    if (n.step === 1 && n.now > n.at + 0.35 && m.speed < 0.15 && (p.still || Math.abs(turnTo(m.heading, dir)) < 0.5)) {
      n.step = 2; const role = n.role, free = p.free && !p.meal && !p.sits
      if (own || role === 'wave' || role === 'hail' || role === 'nod') { m.bob = 0; m.face.joy = 2.4 }
      if (role === 'photo') { if (free) p.snaps = p.shot = true } else if (role === 'gasp' || role === 'point') this.does(p, role, 1.4)
      else if (free && role === 'hail') this.does(p, 'hail', 3); else if (free && role === 'wave') { if (p.body.bold < 0.3) this.does(p, 'shy', 2); else m.gesture('wave', true) }
    }
    return dir
  }
  private does(p: Passer, act: Sudden | 'shy', times: number) { if (!p.free || p.meal || p.sits) return; p.act = act; p.t = 0; p.len = whole(act === 'shy' ? 'wave' : act, times) }

  /** First at whoever turned round, then where they are looking: up, if it is in the sky. */
  private at_(m: Mover, n: News, man: Walker) {
    if (n.kind === 'met' || n.kind === 'asked') return man.head
    const by = n.from && n.now < n.at + 0.45 ? n.from : n, high = by === n && (n.kind === 'fireworks' || n.kind === 'thunder' || n.kind === 'basket') ? 0.3 * Math.hypot(n.x - m.pos.x, n.z - m.pos.z) : 0
    return Passers.at.set(by.x, m.pos.y + 1.45 + high, by.z)
  }

  step(dt: number, man: Walker) {
    const all = this.all, street = among.street; this.t += dt
    if (stir.asking) for (const p of all) stir.hear({ body: p.body, x: p.body.x, z: p.body.z, bold: p.body.bold, open: p.who.serving || p.treat || p.lens || p.who.indoors || p.hit < 3 ? 0 : p.sits || p.friend || p.meal ? 1 : 2 })
    among.street = [] // whoever walks the streets writes themselves down again, if there are any here
    for (const [n, p] of all.entries()) {
      const m = p.who.move, away = Math.hypot(man.pos.x - m.pos.x, man.pos.z - m.pos.z)
      this.feet[n].visible = away < 36 // from further off nobody sees it
      let want = 0, aim = m.heading
      if (!p.still) {
        const [x, z, act, secs, face] = p.stops[p.i]
        if (p.left > 0) {
          p.left -= dt
          if (face !== undefined) aim = face
          if (p.left < 0.9) p.snaps = false
          if (p.left <= 0) { m.rest(p.who.woman ? 'fidle' : 'idle'); p.i = (p.i + 1) % p.stops.length }
        } else {
          const dx = x - m.pos.x, dz = z - m.pos.z, d = Math.hypot(dx, dz)
          const halt = !!act && act !== 'on'
          if (d < (halt ? 0.12 : 0.6)) {
            if (halt) {
              p.left = secs ?? 6
              if (p.treat) { // got there: a cornet each, and thanks
                p.still = true; p.stops = [[x, z, 'stand', 0, face]]; p.i = 0; p.left = 0; p.met = true
                p.who.carry('ice'); p.meal = new Meal('ice'); m.rest('idle', 'text'); p.treat(); p.treat = undefined
                continue
              }
              if (act === 'text') m.rest(p.who.woman ? 'ftext' : 'text')
              if (act === 'call' && !p.who.woman) m.rest('call')
              if (act === 'look') { if (p.free && Math.random() < 0.5) p.snaps = true; else m.gesture(p.who.woman ? 'fidle' : 'look') } // a look, or a picture of it
            } else p.i = (p.i + 1) % p.stops.length
          } else {
            aim = Math.atan2(dx, dz)
            want = halt ? Math.min(p.pace, Math.max(0.35, Math.sqrt(2.6 * d))) : p.pace
            // step aside for him and for each other, always to the same hand so nobody dances
            for (const q of all) {
              const o = q.who.move.pos
              if (o === m.pos) continue
              const ox = o.x - m.pos.x, oz = o.z - m.pos.z, od = Math.hypot(ox, oz)
              if (od > 1.9 || od < 0.01) continue
              const to = turnTo(aim, Math.atan2(ox, oz))
              if (Math.abs(to) < 0.8) { aim -= (0.95 - Math.abs(to)) * (1.9 - od) * 0.75; if (od < 0.75) want *= 0.25 }
            }
            if (street.length) { // and for everybody else in the street
              const s = Passers.drift, fx = Math.sin(aim), fz = Math.cos(aim); s.left = 0; s.keep = 1
              for (const o of street) if (Math.abs(o.x - m.pos.x) < 4 && Math.abs(o.z - m.pos.z) < 4) pass(m.pos.x, m.pos.z, fx, fz, want, o, s)
              want *= s.keep; aim += Math.atan2(s.left, Math.max(0.5, want))
            }
            // and well out of the picture, as far as there is room for it
            if (away < 14 && !man.carried && !p.treat) { // asked over to him, they come
              const w = Passers.way, u = Math.sin(aim) * want, v = Math.cos(aim) * want; w.side = p.side
              for (const wide of [WIDE, 1.1]) {
                if (!aside(m.pos.x, m.pos.z, u, v, man.view_, w, wide)) break
                const l = Math.hypot(w.x, w.z) || 1, fx = m.pos.x + (w.x / l) * 0.5, fz = m.pos.z + (w.z / l) * 0.5
                if (!man.free(fx, fz) && man.free(m.pos.x, m.pos.z)) continue
                aim = Math.atan2(w.x, w.z); want = l; break
              }
              p.side = w.side
            }
          }
        }
      } else if (p.does.length && (p.next -= dt) < 0) {
        const what = p.does[Math.floor(Math.random() * p.does.length)]
        if (all.some((q) => q !== p && q.now === what && q.until > this.t && Math.hypot(q.body.x - p.body.x, q.body.z - p.body.z) < 4)) p.next = 2 + Math.random() * 3 // not the same as whoever is beside them
        else { m.gesture(what); p.now = what; p.until = this.t + 10; p.next = 8 + Math.random() * 10 }
      }
      if (bumps.who?.body === p.body) { // walked into: a shoulder gives, half a step, and a look at him
        const f = bumps.who.from, x = f.x - m.pos.x, z = f.z - m.pos.z, s = Math.sin(m.heading), c = Math.cos(m.heading); bumps.who = null
        p.hit = 0; p.hitSide = x * c - z * s >= 0 ? 1 : -1; p.hitWay = x * s + z * c >= 0 ? -1 : 1; p.seen = 2.4; p.next = Math.max(p.next, 4)
        bumps.word = { from: m.pos, woman: p.who.woman, file: p.who.file }
      }
      p.hit += dt; m.twist = p.hitSide * (p.sits ? 0.2 : 0.5) * shove(p.hit, 1.15) + m.bow * 1.1
      const pushed = p.sits ? 0 : -recoil(p.hit) * p.hitWay * 0.8
      if (p.who.serving) aim = Math.atan2(man.pos.x - m.pos.x, man.pos.z - m.pos.z)
      else if (p.lens) aim = Math.atan2(p.lens.x - m.pos.x, p.lens.z - m.pos.z) // posing for a photo
      else if (p.friend && p.still) { // they know him: a wave as he comes up, and they turn to him while he is there
        if (away < 3.4) {
          aim = Math.atan2(man.pos.x - m.pos.x, man.pos.z - m.pos.z)
          if (!p.met) { p.met = true; m.gesture('wave'); p.next = 7 }
        } else {
          if (p.still) aim = p.stops[0][4] ?? aim
          if (away > 9) p.met = false
        }
      }
      const news = stir.live ? stir.of(p.body) : undefined, heed = news && news.now >= news.at ? news : undefined
      if (heed) { const dir = this.hears(p, heed, man); if (dir !== null && !p.sits) { aim = p.still ? p.home! + THREE.MathUtils.clamp(turnTo(p.home!, dir), -1.1, 1.1) : dir; want = 0 } else if (!p.still) want *= 0.75 }
      else { if (p.shot) p.snaps = p.shot = false; if (p.home !== undefined) { if (p.still && !p.sits && Math.abs(turnTo(m.heading, p.home)) > 0.03) aim = p.home; else p.home = undefined } } // and back to how they stood
      if (pushed) { aim = m.heading; want = pushed; if (p.hit < 0.05) m.speed *= 0.2 }
      else if (p.still && !p.sits && p.hit > 2.2 && p.hit < 60 && away > 0.8) { // and back to where they stood
        const hx = p.stops[0][0] - m.pos.x, hz = p.stops[0][1] - m.pos.z, d = Math.hypot(hx, hz)
        if (d < 0.03) p.hit = 99; else { want = THREE.MathUtils.clamp((hx * Math.sin(m.heading) + hz * Math.cos(m.heading)) * 2, -0.4, 0.4); const by = Math.min(1, (0.12 * dt) / d); m.pos.x += hx * by; m.pos.z += hz * by }
      }
      m.steer(dt, aim, want, 0.8)
      const nx = m.pos.x + Math.sin(m.heading) * m.speed * dt, nz = m.pos.z + Math.cos(m.heading) * m.speed * dt
      if (!pushed || man.free(nx, nz) || !man.free(m.pos.x, m.pos.z)) { m.pos.x = nx; m.pos.z = nz }
      const b = p.body; b.x = m.pos.x; b.z = m.pos.z; b.u = Math.sin(m.heading) * m.speed; b.v = Math.cos(m.heading) * m.speed
      if (this.height) { const y = this.height(m.pos.x, m.pos.z); m.pos.y = Math.abs(y - m.pos.y) > 1.5 ? y : m.pos.y + (y - m.pos.y) * Math.min(1, dt * 12) }
      if (p.friend) m.face.smile = p.lens || away < 4.5 ? 1 : 0.3
      m.gaze = p.lens ?? (p.who.serving || p.hit < 2.4 ? man.head : p.friend && away < 3.4 ? man.head : heed && stir.live ? this.at_(m, heed, man) : this.eyes(p, dt, man, away))
      m.animate(dt || 0.01)
      p.who.place()
      if (!p.sits) p.who.treads(dt, away < 12 && ease.level < 2 && p.who.root.visible, this.height)
      p.who.brolly?.hold(p.who)
      if (p.who.serving) p.who.serve()
      else if (p.meal) { p.who.eat(p.meal, dt, away < 25 && m.speed < 1.75, !p.who.brolly); if (p.meal.gone > 0) { p.meal = null; p.who.carry('') } }
      if (p.act) { // the hands go up for it and down again
        const a = p.act === 'shy' ? 'wave' : p.act, up = RISE[a]; p.t += dt; const k = THREE.MathUtils.clamp(Math.min(p.t, p.len - p.t) / up, 0, 1)
        if (p.t >= p.len || m.speed > 0.6) p.act = ''; else p.who.show(p.act, k * k * (3 - 2 * k), 0.5 - 0.5 * Math.cos(((p.t - up) / (a === 'hail' ? 0.36 : 0.3)) * Math.PI))
      }
      if (p.snaps || p.snap > 0) { p.snap = THREE.MathUtils.clamp(p.snap + (p.snaps && m.speed < 0.1 ? dt : -dt) / 0.7, 0, 1); p.who.snap(p.snap * p.snap * (3 - 2 * p.snap)) }
      p.who.yield(dt, man, !man.carried)
    }
    man.others = among.people = this.bodies
  }
}
