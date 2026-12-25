import * as THREE from 'three'

/** A hand that holds something: which way the fingers and the palm point, and how far the fingers are bent round it. It is worked out
 * from the body as it was modelled, not from whatever the recording has the fingers doing. */

const V = Array.from({ length: 6 }, () => new THREE.Vector3()), Q = Array.from({ length: 4 }, () => new THREE.Quaternion()), M = new THREE.Matrix4(), N = new THREE.Matrix4()

/** the turn in a matrix, whatever scale it has besides */
const turn = (m: THREE.Matrix4) => { const q = new THREE.Quaternion(); m.decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q }

export interface Grip { /** how far each of the three joints of a finger is bent */ curl: [number, number, number]; /** the thumb: over to the side of the palm, and round */ thumb: [number, number]; /** the forefinger, if it does something else */ first?: [number, number, number] }
export const GRIP: Record<'phone' | 'cup' | 'tray' | 'point' | 'flat', Grip> = {
  point: { curl: [1.2, 1.45, 0.9], thumb: [0.7, 0.6], first: [0.04, 0.06, 0.04] },
  flat: { curl: [0.04, 0.06, 0.05], thumb: [0.05, 0.05] },
  phone: { curl: [0.62, 0.75, 0.45], thumb: [0.3, 0.2] },
  cup: { curl: [0.55, 0.62, 0.42], thumb: [0.75, 0.45] },
  tray: { curl: [0.12, 0.2, 0.15], thumb: [0.15, 0.1] },
}

/** a telephone held up in both hands: where the wrists are from the middle of the feet, and which way the fingers point */
export const HELD = { out: 0.066, ahead: 0.375, up: 1.475, in: 0.3, on: 0.6, over: 0.75 }

export class Hand {
  private hand: THREE.Object3D
  private arm: THREE.Object3D[] = []
  private joints: { o: THREE.Object3D; q: THREE.Quaternion; axis: THREE.Vector3; side: THREE.Vector3; joint: number; thumb: boolean; first: boolean }[] = []
  private was: THREE.Quaternion[] = []
  private on = false
  /** the hand as it was modelled: along the fingers, out of the palm */
  private frame = new THREE.Matrix4()
  private bind = new THREE.Quaternion()

  /** `i`: 0 left, 1 right. Nothing if this body has no such hand. */
  static of(body: THREE.Object3D, i: number) {
    let sk: THREE.Skeleton | undefined
    body.traverse((o) => { if (o instanceof THREE.SkinnedMesh) sk ??= o.skeleton })
    const s = i ? 'R' : 'L', hand = body.getObjectByName(`Bip01_${s}_Hand`)
    return sk && hand && body.getObjectByName(`Bip01_${s}_Finger2`) ? new Hand(body, sk, hand, s) : null
  }
  private constructor(body: THREE.Object3D, sk: THREE.Skeleton, hand: THREE.Object3D, s: string) {
    this.hand = hand
    const bone = (n: string) => body.getObjectByName(`Bip01_${s}_${n}`), made = (o: THREE.Object3D, m: THREE.Matrix4) => { const k = sk.bones.indexOf(o as THREE.Bone); return k < 0 ? null : m.copy(sk.boneInverses[k]).invert() }
    this.arm = [bone('UpperArm'), bone('Forearm'), hand].filter((o) => !!o)
    const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(made(o, M)!), root = at(hand)
    const along = at(bone('Finger2')!).sub(root).normalize(), over = at(bone('Finger1')!).sub(at(bone('Finger4')!)).normalize()
    const palm = new THREE.Vector3().crossVectors(along, over).normalize(), tip = bone('Finger02') ?? bone('Finger01') ?? bone('Finger0')
    if (tip && at(tip).sub(root).dot(palm) < 0) palm.negate() // the thumb is on the side of the palm
    this.frame.makeBasis(along, palm, V[0].crossVectors(along, palm)); this.bind.copy(turn(made(hand, M)!))
    const bend = new THREE.Vector3().crossVectors(along, palm)
    for (const f of ['0', '1', '2', '3', '4']) for (const [joint, n] of ['', '1', '2'].entries()) {
      const o = bone(`Finger${f}${n}`); if (!o || !made(o, M) || !made(o.parent!, N)) continue
      const own = turn(M), up = turn(N).invert(), inv = own.clone().invert()
      this.joints.push({ o, q: up.multiply(own), axis: bend.clone().applyQuaternion(inv), side: along.clone().applyQuaternion(inv), joint, thumb: f === '0', first: f === '1' })
    }
  }
  /** Where something is that lies `along` the fingers and `out` of the palm, as the hand itself sees it. */
  spot(along: number, out: number, v: THREE.Vector3) { return v.set(along, out, 0).applyMatrix4(this.frame).applyQuaternion(Q[0].copy(this.bind).invert()) }
  /** Everything as the recording left it, for the recording to go on from. */
  off() { if (!this.on) return; this.on = false; let n = 0; for (const o of this.arm) o.quaternion.copy(this.was[n++]); for (const j of this.joints) j.o.quaternion.copy(this.was[n++]) }
  /** Before anything is done to the arm. */
  keep() { if (this.on) return; this.on = true; let n = 0; const put = (o: THREE.Object3D) => { (this.was[n] ??= new THREE.Quaternion()).copy(o.quaternion); n++ }; for (const o of this.arm) put(o); for (const j of this.joints) put(j.o) }
  /** Fingers along `to`, the palm towards `palm`, closed. `k`: how much of it. The arm is where it should be already. */
  close(to: THREE.Vector3, palm: THREE.Vector3, g: Grip, k = 1) {
    const [a, b, c] = V, [q, up, bent, own] = Q
    a.copy(to).normalize(); b.copy(palm).addScaledVector(a, -palm.dot(a)).normalize(); c.crossVectors(a, b)
    q.setFromRotationMatrix(M.makeBasis(a, b, c).multiply(N.copy(this.frame).transpose())).multiply(this.bind)
    this.hand.parent!.getWorldQuaternion(up); this.hand.quaternion.slerp(up.invert().multiply(q), k)
    for (const j of this.joints) {
      own.copy(j.q)
      if (j.thumb) { if (j.joint === 0) own.multiply(bent.setFromAxisAngle(j.axis, g.thumb[0])); else own.multiply(bent.setFromAxisAngle(j.axis, g.thumb[1])) }
      else own.multiply(bent.setFromAxisAngle(j.axis, ((j.first && g.first) || g.curl)[j.joint]))
      j.o.quaternion.slerp(own, k)
    }
    this.hand.updateMatrixWorld(true)
  }
}
