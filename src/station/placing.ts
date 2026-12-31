import * as THREE from 'three'

/** Thousands of things stand in rooms nobody is in, most of them the bones of people. Before a picture only what
 * can be seen is put in its place; the rest is marked, and gets its place when it is shown again. */
let seenOnly = false
const all = THREE.Object3D.prototype.updateMatrixWorld
THREE.Object3D.prototype.updateMatrixWorld = function (this: THREE.Object3D, force?: boolean) {
  if (!seenOnly) { all.call(this, force); return }
  if (this.matrixAutoUpdate) this.updateMatrix()
  if (this.matrixWorldNeedsUpdate || force) {
    if (this.matrixWorldAutoUpdate) { if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix) }
    this.matrixWorldNeedsUpdate = false
    force = true
  }
  for (const c of this.children) if (c.visible) c.updateMatrixWorld(force); else c.matrixWorldNeedsUpdate = true
}
/** Put everything that is shown in its place. */
export function place(scene: THREE.Object3D) {
  seenOnly = true
  try { scene.updateMatrixWorld() } finally { seenOnly = false }
}

/** What stands in front is painted first, so that what is hidden behind it costs next to nothing. */
export const NEAR = 1, BEYOND = 1e5, LAST = 1e6
export const orderAt = (metres: number) => NEAR + Math.min(BEYOND - 2, Math.max(0, metres))
/** The layer of what only the eye's own picture needs, not the mirror's. */
export const SOLID = 8

/** What the camera has in view, itself or upside down in the water and the puddles. */
export class Sight {
  private f = new THREE.Frustum()
  private m = new THREE.Matrix4()
  private ball = new THREE.Sphere()
  private flat = 0
  private was = new THREE.Matrix4()
  /** whether everything lies where it lay when `look` was last called */
  still = false
  /** `level` is how high the mirror lies. */
  look(cam: THREE.Camera, level: number) {
    cam.updateMatrixWorld()
    this.f.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.still = this.flat === level && this.was.equals(this.m); this.was.copy(this.m); this.flat = level
    return this
  }
  sees(x: number, y: number, z: number, r: number) {
    this.ball.center.set(x, y, z); this.ball.radius = r
    if (this.f.intersectsSphere(this.ball)) return true
    this.ball.center.y = 2 * this.flat - y
    return this.f.intersectsSphere(this.ball)
  }
  box(b: THREE.Box3) { return this.f.intersectsBox(b) }
}
/** Which of the two pictures is being painted: the one in the mirror is small and blurred, and needs no fine things. */
export const now = { mirror: false }
