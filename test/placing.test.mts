import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { BEYOND, LAST, orderAt, place, Sight } from '../src/station/placing.ts'

const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).toArray().map((v) => +v.toFixed(6))

test('what is hidden is left where it was, and is in its place as soon as it shows again', () => {
  const scene = new THREE.Scene(), room = new THREE.Group(), man = new THREE.Group(), hand = new THREE.Bone()
  scene.add(room); room.add(man); man.add(hand); hand.position.set(1, 0, 0)
  place(scene); assert.deepEqual(at(hand), [1, 0, 0])
  room.visible = false; man.position.set(0, 0, 5); place(scene); assert.deepEqual(at(hand), [1, 0, 0])
  room.visible = true; place(scene); assert.deepEqual(at(hand), [1, 0, 5])
})

test('something that never moves by itself still follows a parent that moved while it was hidden', () => {
  const scene = new THREE.Scene(), a = new THREE.Group(), b = new THREE.Group(), c = new THREE.Group()
  scene.add(a); a.add(b); b.add(c); for (const o of [b, c]) { o.position.set(1, 0, 0); o.updateMatrix(); o.matrixAutoUpdate = false }
  place(scene); assert.deepEqual(at(c), [2, 0, 0])
  b.visible = false; a.position.x = 10; place(scene); b.visible = true; place(scene); assert.deepEqual(at(c), [12, 0, 0])
})

test('asked for by anyone else, everything is put in its place as before', () => {
  const scene = new THREE.Scene(), a = new THREE.Group(); a.visible = false; a.position.x = 3; scene.add(a)
  scene.updateMatrixWorld(); assert.deepEqual(at(a), [3, 0, 0])
})

test('things are in sight by themselves or upside down in the mirror below them', () => {
  const cam = new THREE.PerspectiveCamera(50, 1.6, 0.1, 1000); cam.position.set(0, 2, 0); cam.lookAt(0, 0, -10) // looking down at wet ground
  const s = new Sight().look(cam, 0)
  assert.ok(s.sees(0, 0, -10, 0.5)); assert.ok(!s.sees(0, 0, 10, 0.5)); assert.ok(!s.sees(-60, 0, -5, 0.5))
  assert.ok(s.sees(0, 7, -12, 0.2), 'too high to be seen itself, but it lies in the puddle'); assert.ok(!s.sees(0, 90, -12, 0.2))
})

test('near things are painted before far ones, the sea and hills after all of them, and the sky last', () => {
  const o = [-3, 0, 12, 400, 9e9].map(orderAt)
  assert.deepEqual(o, [...o].sort((a, b) => a - b)); assert.equal(o[0], o[1]); assert.ok(o[4] < BEYOND && BEYOND < LAST)
})
