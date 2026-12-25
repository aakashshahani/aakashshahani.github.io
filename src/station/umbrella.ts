import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Person } from './people'

/** An umbrella: eight ribs with the cloth pulled tight between them, a steel shaft and a hooked handle. Metres, the
 * middle of the grip at 0, up along y. The stick is long enough for the ribs to stay clear of his hair, seen from behind and above as well. */
const R = 0.54, TOP = 1.07, DEEP = 0.22, RIBS = 8
/** A lighter one, cloth and stick in one piece, for people in a crowd. `uv.y` is -1 on the stick. */
export function plainUmbrella() {
  const p: number[] = [], uv: number[] = [], idx: number[] = [], N = 24, M = 4
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const t = j / M, a = (i / N) * Math.PI * 2, slack = 1 - rib(a), r = R * t * (1 - 0.085 * slack * t * t)
    p.push(Math.cos(a) * r, TOP - drop(t) - 0.018 * slack * t, Math.sin(a) * r); uv.push((i / N) * RIBS, t)
    if (j < M && i < N) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1) }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(idx); g.computeVertexNormals()
  const s = new THREE.CylinderGeometry(0.008, 0.008, TOP + 0.13, 5, 1, true).translate(0, (TOP - 0.03) / 2, 0), v = s.attributes.uv; for (let i = 0; i < v.count; i++) v.setY(i, -1)
  return mergeGeometries([g, s])!
}
const drop = (t: number) => DEEP * (1 - Math.cos(t * 1.38)) / (1 - Math.cos(1.38))
/** 1 on a rib, 0 half way between two */
const rib = (a: number) => Math.abs(Math.cos((a * RIBS) / 2))

let cloth: THREE.BufferGeometry | null = null, frame: THREE.BufferGeometry | null = null
function shapes() {
  if (cloth && frame) return { cloth, frame }
  const p: number[] = [], uv: number[] = [], idx: number[] = [], N = 80, M = 9
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const t = j / M, a = (i / N) * Math.PI * 2, slack = 1 - rib(a), r = R * t * (1 - 0.085 * slack * t * t)
    p.push(Math.cos(a) * r, TOP - drop(t) - 0.018 * slack * t, Math.sin(a) * r)
    uv.push((i / N) * RIBS, t)
    if (j < M && i < N) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1) }
  }
  cloth = new THREE.BufferGeometry()
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(idx)
  cloth.computeVertexNormals()
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, n = 6) => new THREE.CylinderGeometry(r, r, a.distanceTo(b), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), parts = [rod(v(0, 0, 0), v(0, TOP + 0.05, 0), 0.0055, 8), rod(v(0, -0.07, 0), v(0, 0.07, 0), 0.012, 10), new THREE.TorusGeometry(0.032, 0.0115, 8, 14, Math.PI).rotateX(Math.PI).translate(0.032, -0.07, 0)]
  for (let i = 0; i < RIBS; i++) {
    const a = (i / RIBS) * Math.PI * 2, at = (t: number) => v(Math.cos(a) * R * t, TOP - drop(t) - 0.006, Math.sin(a) * R * t)
    for (let k = 0; k < 4; k++) parts.push(rod(at(k / 4), at((k + 1) / 4), 0.0024, 4))
    parts.push(rod(v(0, TOP - 0.27, 0), at(0.48), 0.002, 4))
  }
  frame = mergeGeometries(parts)
  return { cloth, frame }
}

export class Umbrella {
  root = new THREE.Group()
  mats: THREE.MeshStandardMaterial[]
  private static up = new THREE.Vector3(0, 1, 0)
  private hand = new THREE.Vector3()
  private tip = new THREE.Vector3()

  /** `colour` of the cloth, or nothing for clear plastic. `clear` is shared with whoever holds it, so both melt out of the camera's way together. */
  constructor(clear: { value: number }, colour?: string) {
    const { cloth, frame } = shapes()
    const skin = new THREE.MeshStandardMaterial(colour
      ? { color: colour, roughness: 0.55, side: THREE.DoubleSide, emissive: colour, emissiveIntensity: 0.05 }
      : { color: '#dfe9f2', roughness: 0.06, side: THREE.DoubleSide, transparent: true, depthWrite: false })
    const steel = new THREE.MeshStandardMaterial({ color: '#3a3d42', roughness: 0.35, metalness: 0.7 })
    this.mats = [skin, steel]
    for (const m of this.mats) {
      const see = !colour && m === skin
      m.onBeforeCompile = (s) => {
        s.uniforms.clear = clear
        s.fragmentShader = 'uniform float clear;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          if ( clear < 0.99 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= clear ) discard;`)
        if (see) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
          // plastic: nearly nothing face on, bright at a slant, seams along the ribs, and beads of rain
          float slant = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) );
          vec2 q = vec2( vUv.x * 9.0, vUv.y * 17.0 ), id = floor( q ), f = fract( q ) - 0.5;
          float r1 = fract( sin( dot( id, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), r2 = fract( r1 * 91.7 );
          float bead = step( 0.42, r1 ) * smoothstep( 0.05 + 0.2 * r2, 0.02, length( ( f - vec2( r1 - 0.7, r2 - 0.5 ) * 0.5 ) * vec2( 0.42 * vUv.y + 0.1, 0.55 ) ) );
          float seam = smoothstep( 0.035, 0.0, abs( fract( vUv.x + 0.5 ) - 0.5 ) * vUv.y ) + smoothstep( 0.965, 0.99, vUv.y );
          diffuseColor.a = clamp( 0.05 + 0.42 * pow( slant, 2.2 ) + 0.34 * bead + 0.22 * seam, 0.0, 0.8 );
          outgoingLight += outgoingLight * bead * 1.4;
          #include <opaque_fragment>`)
      }
      m.defines = see ? { USE_UV: '' } : {}
      m.customProgramCacheKey = () => (see ? 'umbrella-clear' : 'umbrella')
    }
    const a = new THREE.Mesh(cloth, skin), b = new THREE.Mesh(frame, steel)
    a.renderOrder = 4
    a.frustumCulled = b.frustumCulled = false
    this.root.add(a, b)
  }

  /** In their left hand, in front of the shoulder, so that the stick goes up beside the face and not across it. Call it once they have moved. */
  hold(who: Person) {
    const { side, ahead } = who.way(), m = who.move, k = who.size, sway = Math.sin(m.stride * Math.PI * 4) * Math.min(1, m.speed) * 0.012
    this.hand.copy(m.pos).addScaledVector(side, 0.21 * k).addScaledVector(ahead, 0.21 * k)
    this.hand.y += (1.2 + sway) * k - who.sunk
    const hand = who.reach(0, this.hand)
    if (hand) hand.getWorldPosition(this.hand).addScaledVector(ahead, 0.055)
    this.tip.copy(m.pos).addScaledVector(side, 0.13).addScaledVector(ahead, 0.07 + 0.03 * m.speed).setY(this.hand.y + 1.04).sub(this.hand).normalize()
    // where it is, as the body it hangs from sees it
    who.root.updateMatrixWorld()
    who.root.worldToLocal(this.hand)
    this.tip.applyAxisAngle(Umbrella.up, -m.heading)
    this.root.position.copy(this.hand)
    this.root.quaternion.setFromUnitVectors(Umbrella.up, this.tip)
  }
}
