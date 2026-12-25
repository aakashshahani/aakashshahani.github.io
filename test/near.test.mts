import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { under, type Thing } from '../src/station/near.ts'

const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500)
cam.position.set(0, 1.6, 5); cam.lookAt(0, 1.6, 0); cam.updateMatrixWorld()
const lens = { m: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, tall: cam.projectionMatrix.elements[5] }
const at = (name: string, x: number, z: number, r = 1): Thing => ({ name, x, y: 1.6, z, r, go() {} })

test('the thing under the pointer is found, the nearer one first', () => {
  const all = [at('far', 0, -10), at('near', 0, 0), at('right', 4, 0, 0.5)]
  assert.equal(under(all, 0, 0, 16 / 9, lens)?.name, 'near')
  const v = new THREE.Vector3(4, 1.6, 0).project(cam)
  assert.equal(under(all, v.x, v.y, 16 / 9, lens)?.name, 'right')
})
test('nothing behind the camera, beside it or too far off', () => {
  assert.equal(under([at('behind', 0, 12)], 0, 0, 16 / 9, lens), null)
  assert.equal(under([at('beside', 6, 0)], 0, 0, 16 / 9, lens), null)
  assert.equal(under([at('away', 0, -60, 9)], 0, 0, 16 / 9, lens), null)
})
