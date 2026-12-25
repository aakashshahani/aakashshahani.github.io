import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { Engine, Pose } from './engine'
import { aside, blocks, WEAR, WIDE, type View } from './aside'
import { loadMoves, Mover, Stance, turnTo } from './moves'
import { Umbrella } from './umbrella'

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
  /** Where the clothes begin and end, so that a jacket can have one colour and the trousers another. */
  measure(of = this.body) {
    of.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material as THREE.Material).name.endsWith('body')) return
      let size = Person.sizes.get(this.file)
      if (!size) {
        const p = o.geometry.getAttribute('position'), v = new THREE.Vector3(), box = new THREE.Box3()
        for (let i = 0; i < p.count; i += 7) box.expandByPoint(v.fromBufferAttribute(p, i))
        Person.sizes.set(this.file, size = [box.min.y, box.max.y - box.min.y, (box.min.x + box.max.x) / 2, 0])
      }
      o.material.userData.box.value.set(...size)
    })
    return this
  }
  /** Skin, hair and cloth each take the light their own way, and folds that see little of the room (baked into
   * the body's colour, see station/people.py) keep out its reflections too.
   * 1 is there, 0 is not: whoever is in the camera's way after all is out of it within a tenth of a second. */
  clear = { value: 1 }
  /** in the camera's way, and so left out for now */
  gone = false
  private melt() {
    for (const m of this.mats) {
      m.userData = { ...m.userData, box: { value: new THREE.Vector4(0, 1, 0, 0) } }
      m.onBeforeCompile = (s) => {
        s.uniforms.vest = this.vest; s.uniforms.frame = m.userData.box
        s.vertexShader = 'uniform vec4 frame; varying vec3 made;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n made = vec3( position.x - frame.z, position.y - frame.x, position.z ) / frame.y;')
        s.uniforms.clear = this.clear
        s.uniforms.dye = this.dye
        s.uniforms.head = { value: m.name.endsWith('body') ? 0 : 1 }
        s.uniforms.strip = { value: m.name.endsWith('opacity') ? 1 : 0 } // locks of hair, thin as paper: modelled inside out here and there: lit by the side you see
        s.uniforms.gel = { value: this.file === 'man' ? 1 : 0 } // his hair is combed back wet
        s.uniforms.cloth = { value: m.metalnessMap ? 0 : 1 } // his leather has its own finish painted on
        s.fragmentShader = 'uniform float clear, head, cloth, strip, gel, vest; uniform vec4 dye; varying vec3 made;\n' + s.fragmentShader.replace('#include <color_fragment>', 'vec3 bare = diffuseColor.rgb;') // the shadow goes on below, by hand
          .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          float seen = clamp( vColor.r, 0.05, 1.0 ); // between points it can run past either end
          if ( head < 0.5 && dye.w != 0.0 ) {
            float most = max( bare.r, 0.001 ), least = min( bare.g, bare.b ), hue = ( bare.g - bare.b ) / max( bare.r - bare.b, 0.001 );
            float deep = 0.55 - 0.13 * smoothstep( 0.2, 0.4, bare.r ); // brown cloth is as brown as skin, but not as strongly
            float arm = step( bare.g, bare.r ) * smoothstep( deep, deep + 0.08, ( most - least ) / most ) * smoothstep( 0.14, 0.21, hue ) * ( 1.0 - smoothstep( 0.5, 0.62, hue ) ) * smoothstep( 0.02, 0.05, bare.r ); // bare skin stays as it is
            // another garment altogether: only its folds are left of the old one, and the trousers go lighter or darker
            float l = sqrt( dot( bare, vec3( 0.3, 0.59, 0.11 ) ) ); vec3 legs = mix( vec3( l * l ), bare, 0.6 ) * ( 0.55 + 1.7 * fract( dye.w ) );
            vec3 other = mix( legs, 0.15 * bare + 0.85 * l * dye.rgb, smoothstep( 0.545, 0.56, made.y ) );
            bare = mix( other, bare, arm );
          }
          if ( vest > 0.5 && head < 0.5 ) { // red, open at the neck, with a pale number on a patch at the back
            float neck = made.z > 0.0 ? 0.07 * smoothstep( 0.74, 0.97, made.y ) : 0.0, on = smoothstep( 0.128, 0.122, abs( made.x ) ) * smoothstep( 0.595, 0.600, made.y ) * smoothstep( neck - 0.004, neck + 0.002, abs( made.x ) );
            bare = mix( bare, vec3( 0.50, 0.016, 0.014 ) * ( 0.8 + 0.6 * min( dot( bare, vec3( 0.33 ) ), 0.5 ) ), on );
          }
          float tone = dot( bare, vec3( 0.3, 0.59, 0.11 ) );
          float skin = head * smoothstep( 0.1, 0.3, ( bare.r - bare.b ) / max( bare.r, 0.01 ) ) * smoothstep( 0.05, 0.16, tone );
          float hair = head * ( 1.0 - smoothstep( 0.03, 0.1, tone ) );
          if ( dye.w >= 11.0 ) bare *= mix( vec3( 1.0 ), vec3( 2.1, 1.4, 1.05 ), hair ); // hair dyed brown
          diffuseColor.rgb = bare * mix( vec3( seen ), pow( vec3( seen ), vec3( 0.55, 0.9, 1.0 ) ), skin ); // light goes a little way through skin and comes back red
          roughnessFactor = mix( mix( roughnessFactor, 0.94, max( hair, cloth * ( 1.0 - head ) ) ), 0.52, skin );
          roughnessFactor = mix( roughnessFactor, 0.56, hair * gel );`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          normal = normalize( mix( normal, nonPerturbedNormal, 0.72 * hair * gel ) ); // combed flat: every ridge on its own would glint`)
          .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          if ( strip > 0.5 && dot( normal, vViewPosition ) < 0.0 ) normal = - normal;`)
          .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          float edge = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
          reflectedLight.indirectSpecular *= seen * seen * mix( 1.0, mix( 0.25, 0.42, gel ), hair );
          if ( hair * gel > 0.01 ) { // a lamp close by draws every strand: black hair takes little of its colour, and strands finer than a dot run together
            float thin = 1.0 - smoothstep( 0.05, 0.35, length( fwidth( normal ) ) );
            vec3 grey = vec3( 0.3, 0.59, 0.11 );
            reflectedLight.directSpecular = mix( reflectedLight.directSpecular, mix( vec3( dot( reflectedLight.directSpecular, grey ) ), reflectedLight.directSpecular, 0.35 ) * mix( 0.22, 0.5, thin ), hair );
            reflectedLight.directDiffuse *= mix( 1.0, 0.45, hair );
          }
          if ( cloth < 0.5 && head < 0.5 && tone < 0.12 ) { // black leather and denim: warm lamps shine on them without turning them brown
            const vec3 Y = vec3( 0.3, 0.59, 0.11 );
            reflectedLight.indirectSpecular = 0.74 * mix( vec3( dot( reflectedLight.indirectSpecular, Y ) ), reflectedLight.indirectSpecular, 0.38 );
            reflectedLight.directSpecular = mix( vec3( dot( reflectedLight.directSpecular, Y ) ), reflectedLight.directSpecular, 0.5 );
            reflectedLight.indirectDiffuse = 0.8 * mix( vec3( dot( reflectedLight.indirectDiffuse, Y ) ), reflectedLight.indirectDiffuse, 0.3 );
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
    this.stand()
    return this
  }
  /** how far below the hips each body's soles are: going over every point takes a while, once is enough */
  private static soles = new Map<string, number>()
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
  stand() {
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
  brolly: Umbrella | null = null
  /** Put up an umbrella: of a colour, or clear. */
  shelter(colour?: string) {
    this.brolly = new Umbrella(this.clear, colour)
    this.root.add(this.brolly.root)
    return this.brolly.mats
  }
  private cornet: THREE.Object3D | null = null
  /** A soft ice cream in the right hand, kept upright. */
  cone() {
    const hand = this.body.getObjectByName('Bip01_R_Hand')
    if (!hand || this.cornet) return this
    const g = new THREE.Group()
    const mat = (c: string, r: number, glow = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, emissive: c, emissiveIntensity: glow })
    g.add(new THREE.Mesh(new THREE.ConeGeometry(2.7, 11, 14).rotateX(Math.PI).translate(0, 1, 0), mat('#c98a43', 0.8, 0.05)))
    for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(2.3 - i * 0.6, 1.35 - i * 0.18, 8, 16).rotateX(Math.PI / 2 + 0.12).translate(0, 7.2 + i * 1.7, 0), mat('#fff3de', 0.45, 0.16)))
    g.traverse((o) => { o.frustumCulled = false })
    g.position.set(9, 3.5, 0)
    hand.add(g)
    this.cornet = g
    return this
  }
  /** Something from a stall in the right hand: an egg waffle in its paper, or an iced milk tea. Nothing puts it away. */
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
  carry(what: 'waffle' | 'tea' | 'dimsum' | 'bun' | 'fruit' | '') {
    const hand = this.body.getObjectByName('Bip01_R_Hand')
    if (!hand) return
    this.cornet?.removeFromParent()
    this.cornet?.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
    this.cornet = null
    if (!what) return
    const g = new THREE.Group(), mat = (c: string, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, emissive: c, emissiveIntensity: 0.12 })
    if (what === 'tea') {
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.0, 13, 18), mat('#b06a34', 0.25)), new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.3, 1.6, 18).translate(0, 7, 0), mat('#efece4', 0.4)), new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 12, 8).rotateZ(0.12).translate(0.6, 11, 0), mat('#d8302a', 0.4)))
    } else if (what === 'bun') { // in a paper bag folded down, the butter showing
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(6.4, 5.2, 7, 18, 1, true).translate(0, -2, 0), Object.assign(mat('#efe6d2', 0.9), { side: THREE.DoubleSide })), new THREE.Mesh(new THREE.SphereGeometry(6, 18, 10, 0, 7, 1.5, 1.7).scale(1, 0.7, 1).translate(0, 1.5, 0), mat('#d8923e', 0.6)), new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.3, 8).translate(0, 2.4, 0), mat('#ffe27a', 0.4)), new THREE.Mesh(new THREE.SphereGeometry(6.2, 20, 10, 0, 6.3, 0, 1.6).scale(1, 0.72, 1).translate(0, 3, 0), mat('#e8a63c', 0.55)))
      for (const q of [-3, -1, 1, 3]) for (const w of [0, 1]) g.add(new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(38.4 - q * q), 0.2, 5, 18, Math.PI).rotateY(w ? Math.PI / 2 : 0).scale(1, 0.72, 1).translate(w ? q : 0, 3.05, w ? 0 : q), mat('#a85c18', 0.8)))
    } else if (what === 'fruit') { // cut mango heaped in a paper cup, with a stick to eat it
      const dice = new THREE.BoxGeometry(2.9, 2.9, 2.9), ripe = [mat('#eaa000', 0.35), mat('#f2b010', 0.35)]
      for (let i = 0; i < 22; i++) { const j = i < 12 ? 0 : i < 19 ? 1 : 2, a = i * 2.4, r = [5.2, 3.6, 1.2][j] * (i % 3 ? 1 : 0.55), b = new THREE.Mesh(dice, ripe[i % 2]); b.position.set(Math.cos(a) * r, 4.6 + j * 2.1, Math.sin(a) * r); b.rotation.set(i * 1.3, i * 2.1, i * 0.7); g.add(b) }
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(6.8, 5, 12, 20, 1, true).translate(0, -1.4, 0), Object.assign(mat('#f3efe4', 0.8), { side: THREE.DoubleSide })), new THREE.Mesh(new THREE.CylinderGeometry(6.2, 5.8, 2.4, 20, 1, true).translate(0, -1.4, 0), mat('#1d7a3a', 0.7)), new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 12, 6).rotateZ(-0.35).translate(3, 11, 0), mat('#e2c48e', 0.9)))
    } else if (what === 'dimsum') {
      const cane = Object.assign(mat('#c8964e', 0.8), { side: THREE.DoubleSide })
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 6, 24, 1, true), cane), new THREE.Mesh(new THREE.CylinderGeometry(8.8, 8.8, 0.8, 24).translate(0, -1, 0), mat('#e8d6ac', 0.9)))
      for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4, b = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8).scale(1, 0.75, 1), mat(i % 2 ? '#f0b92a' : '#ffe0d2', 0.45)); b.position.set(Math.cos(a) * 4.5, 1, Math.sin(a) * 4.5); g.add(b) }
    } else {
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(6.4, 2.6, 15, 16, 1, true).translate(0, -2, 0), Object.assign(mat('#efe6d2', 0.9), { side: THREE.DoubleSide })))
      const one = new THREE.SphereGeometry(1.7, 9, 7), gold = mat('#e29a34', 0.55)
      for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { const a = ((i + (j % 2) / 2) / 8) * 6.283, b = new THREE.Mesh(one, gold); b.position.set(Math.cos(a) * (3.4 + j * 0.45), 1 + j * 2.7, Math.sin(a) * (3.4 + j * 0.45)); g.add(b) }
    }
    g.traverse((o) => { o.frustumCulled = false })
    g.position.set(9, 3.5, 0)
    hand.add(g)
    this.cornet = g
  }
  place() {
    if (this.cornet) this.cornet.parent!.getWorldQuaternion(this.cornet.quaternion).invert()
    const m = this.move
    this.root.position.copy(m.pos)
    this.root.rotation.set(0, m.heading, 0)
  }
}
const PHONE = { p: [9, 3, 0] as [number, number, number], r: [Math.PI / 2, 0, 0] as [number, number, number] }

/** Where he may stand in a room: inside the edges, and outside the furniture. */
export interface Ground {
  edges: [number, number, number, number] // x0, x1, z0, z1
  blocks: [number, number, number, number][]
  camera: [number, number, number, number] // the camera stays inside this
  back: number // how far behind him the camera follows
  height?: (x: number, z: number) => number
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
  private swing = 0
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
    this.move.onStep = () => this.onStep?.()
    return this
  }

  put(x: number, z: number, heading: number, ground: Ground) {
    this.stop()
    this.ground = ground
    this.toward = null
    this.move.pos.set(x, ground.height?.(x, z) ?? 0, z)
    this.move.heading = this.view = heading
    this.swing = this.orbit = this.tilt = this.move.speed = this.move.spin = 0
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
    if (this.carried) { this.settled += dt; if (this.settled > 1.6) { this.orbit -= this.orbit * Math.min(1, dt * 2.5); this.tilt -= this.tilt * Math.min(1, dt * 2.5) } return }
    const k = this.keys, m = this.move
    const f = Number(k.has('w')) - Number(k.has('s')), r = Number(k.has('d')) - Number(k.has('a'))
    let want = 0, aim = m.heading
    const steered = this.on && (f || r)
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
    else if (this.toward !== null && Math.abs(turnTo(m.heading, this.toward)) > 0.12) { aim = this.toward; want = 0.42 } // on short steps
    this.led = !!steered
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
      m.steer(h, aim, want)
      this.go(m.speed * h)
    }
    const level = this.ground.height?.(this.pos.x, this.pos.z) ?? 0
    this.pos.y += (level - this.pos.y) * Math.min(1, dt * 14)
    m.animate(Math.min(0.1, dt * hurry))
    // he looks where the visitor looks, and at the visitor who comes round to his front; standing about, a
    // glance to one side now and then
    const off = turnTo(this.heading, this.view + this.orbit), met = this.on && !this.filmed && Math.abs(off) > 1.35
    m.face.smile = met || this.toward !== null ? 0.8 : 0
    if ((this.glance -= dt) < 0 || m.speed > 0.05 || this.filmed) this.side = 0
    if (m.speed > 0.05 || this.filmed) this.bored = 6 + Math.random() * 6
    else if ((this.bored -= dt) < 0) {
      this.side = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.24)
      this.glance = 1.8 + Math.random() * 1.6
      this.bored = 8 + Math.random() * 8
    }
    if (met) m.gaze = this.aside.copy(this.cam)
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
  }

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
    if (by <= 0) return
    const p = this.pos, a = this.move.heading, x0 = p.x, z0 = p.z
    let nx = p.x + Math.sin(a) * by, nz = p.z + Math.cos(a) * by
    const guided = this.path.length > 0 && !this.careful
    if (!guided) for (const o of this.others) {
      const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz)
      if (d < 0.5 && d > 0.001) { nx = o.x + (dx / d) * 0.5; nz = o.z + (dz / d) * 0.5 }
    }
    // a scripted walk can leave him a touch inside something: then any step that leads out of it is fine
    const deep = this.depth(p.x, p.z), ok = (x: number, z: number) => this.free(x, z) || (deep > 0 && this.depth(x, z) < deep)
    if (guided || ok(nx, nz)) { p.x = nx; p.z = nz }
    else if (ok(nx, p.z)) p.x = nx
    else if (ok(p.x, nz)) p.z = nz
    else if (!this.skirt(a, by, ok)) { this.move.speed *= 0.8; if (this.path.length) this.stop() }
    // sent somewhere he cannot get to, he stands at the rail rather than walking on the spot
    if (this.careful && this.path.length && Math.hypot(p.x - x0, p.z - z0) < by * 0.2) this.stop()
  }

  /** The camera is on a loose string: it trails him and swings round behind him, unless it is being turned by hand. */
  private camera(dt: number, hurry: number) {
    this.settled += dt
    if (this.watch) this.seen.copy(this.watch.at)
    const look = this.watch && this.speed < 0.1 && this.settled > 0.8 ? 1 : 0
    this.seeing = THREE.MathUtils.clamp(this.seeing + (look ? dt / 1.7 : -dt / 0.8), 0, 1)
    let t = turnTo(this.view + this.orbit, this.heading)
    if (Math.abs(t) > 2 && t * this.swing < 0) t += Math.sign(this.swing) * Math.PI * 2 // half way round: keep going the same way
    // walked towards the camera, he comes to it and it waits
    const wait = this.toward !== null ? 0 : this.led && Math.abs(turnTo(this.view + this.orbit, this.course)) > 2.1 ? 0 : 1
    const follow = THREE.MathUtils.smoothstep(this.settled, 0.7, 1.9) * THREE.MathUtils.smoothstep(this.speed, 0.1, 1.1)
    const ask = THREE.MathUtils.clamp(t * 2.8, -3.2, 3.2) * Math.max(follow, this.led ? THREE.MathUtils.smoothstep(Math.abs(t), 0.7, 1.1) : 0) * wait
    this.swing += (ask - this.swing) * (1 - Math.exp(-dt * 6 * hurry))
    const by = this.swing * dt * hurry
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

interface Passer { who: Person; stops: Stop[]; i: number; left: number; pace: number; still: boolean; does: string[]; next: number; friend: boolean; met: boolean; treat?: () => void; lens?: THREE.Vector3; side: number; mate?: Person; see?: THREE.Vector3; up: number; seen: number }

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
      who.root.add(footing(who))
      this.root.add(who.root)
      this.mats.push(...who.mats)
      if (q.rain) this.mats.push(...who.shelter(q.rain))
      if (q.has) who.carry(q.has)
      const [x, z, , , face] = q.stops[0]
      const still = q.stops.length === 1
      const p: Passer = { who, stops: q.stops, i: 1 % q.stops.length, left: 0, pace: q.pace ?? 1.3, still, does: q.does ?? [], next: 2 + n * 2.3, friend: !!q.friend, met: false, side: 0, see: q.see && new THREE.Vector3(...q.see), up: 0, seen: 0 }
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
    // whoever stands or sits facing somebody near looks at them
    for (const p of this.all) if (p.still && !p.see) {
      const m = p.who.move; let near = 2.3
      for (const q of this.all) {
        const x = q.who.move.pos.x - m.pos.x, z = q.who.move.pos.z - m.pos.z, d = Math.hypot(x, z)
        if (q !== p && q.still && d < near && Math.abs(turnTo(m.heading, Math.atan2(x, z))) < 1.25) { near = d; p.mate = q.who }
      }
    }
  }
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
    if (p.mate?.root.visible && p.up > 0) return p.mate.move.headAt(at)
    if (p.see) return p.up > 0 ? p.see : null
    if (m.speed < 0.3) return null
    const lens = turnTo(m.heading, Math.atan2(v.cx - m.pos.x, v.cz - m.pos.z)), turn = Math.abs(lens) < 0.3 ? (lens > 0 ? -0.42 : 0.42) : 0
    return at.set(m.pos.x + Math.sin(m.heading + turn) * 5, m.pos.y + 1.15, m.pos.z + Math.cos(m.heading + turn) * 5)
  }

  step(dt: number, man: Walker) {
    const all = this.all
    for (const p of all) {
      const m = p.who.move, away = Math.hypot(man.pos.x - m.pos.x, man.pos.z - m.pos.z)
      let want = 0, aim = m.heading
      if (!p.still) {
        const [x, z, act, secs, face] = p.stops[p.i]
        if (p.left > 0) {
          p.left -= dt
          if (face !== undefined) aim = face
          if (p.left <= 0) { m.rest(p.who.woman ? 'fidle' : 'idle'); p.i = (p.i + 1) % p.stops.length }
        } else {
          const dx = x - m.pos.x, dz = z - m.pos.z, d = Math.hypot(dx, dz)
          const halt = !!act && act !== 'on'
          if (d < (halt ? 0.12 : 0.6)) {
            if (halt) {
              p.left = secs ?? 6
              if (p.treat) { // got there: a cornet each, and thanks
                p.still = true; p.stops = [[x, z, 'stand', 0, face]]; p.i = 0; p.left = 0; p.met = true
                p.who.cone(); m.rest('idle', 'text'); p.treat(); p.treat = undefined
                continue
              }
              if (act === 'text') m.rest(p.who.woman ? 'ftext' : 'text')
              if (act === 'call' && !p.who.woman) m.rest('call')
              if (act === 'look') m.gesture(p.who.woman ? 'fidle' : 'look')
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
            // and well out of the picture, as far as there is room for it
            if (away < 14 && !man.carried) {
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
        m.gesture(p.does[Math.floor(Math.random() * p.does.length)])
        p.next = 8 + Math.random() * 10
      }
      if (p.lens) aim = Math.atan2(p.lens.x - m.pos.x, p.lens.z - m.pos.z) // posing for a photo
      else if (p.friend && p.still) { // they know him: a wave as he comes up, and they turn to him while he is there
        if (away < 3.4) {
          aim = Math.atan2(man.pos.x - m.pos.x, man.pos.z - m.pos.z)
          if (!p.met) { p.met = true; m.gesture('wave'); p.next = 7 }
        } else {
          if (p.still) aim = p.stops[0][4] ?? aim
          if (away > 9) p.met = false
        }
      }
      m.steer(dt, aim, want, 0.8)
      m.pos.x += Math.sin(m.heading) * m.speed * dt
      m.pos.z += Math.cos(m.heading) * m.speed * dt
      if (this.height) { const y = this.height(m.pos.x, m.pos.z); m.pos.y = Math.abs(y - m.pos.y) > 1.5 ? y : m.pos.y + (y - m.pos.y) * Math.min(1, dt * 12) }
      if (p.friend) m.face.smile = p.lens || away < 4.5 ? 1 : 0.3
      m.gaze = p.lens ?? (p.friend && away < 3.4 ? man.head : this.eyes(p, dt, man, away))
      m.animate(dt || 0.01)
      p.who.place()
      p.who.brolly?.hold(p.who)
      p.who.yield(dt, man, !man.carried)
    }
    man.others = all.map((p) => p.who.move.pos)
  }
}
