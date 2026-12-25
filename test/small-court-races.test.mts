// The small things on the court and at the races: the dribble, the pass, changing his mind, the score, the can,
// the countdown and what he does about the result. The real classes, stepped without a picture.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import * as THREE from 'three'

// the sources leave the ".ts" off their imports, as Vite allows; Node wants it
registerHooks({ resolve: (name, from, next) => { try { return next(name, from) } catch (e) { if (name.startsWith('.')) return next(`${name}.ts`, from); throw e } } })
const { Court, bounce, dribbled, points } = await import('../src/station/court.ts')
const { Races, secondsLeft, outcome, swell } = await import('../src/station/races.ts')

const DT = 1 / 60
/** A court with him on it, and where abroad.ts would have him hold the ball. */
function game() {
  const c = new Court(null as never), him = new THREE.Vector3(1, 0, 0), pal = new THREE.Vector3(2.5, 0, -7.2), hands = new THREE.Vector3(), hand = new THREE.Vector3()
  const heard: string[] = []; c.onHit = (what) => heard.push(what)
  const step = (secs: number, walk = 0) => { for (let t = 0; t < secs; t += DT) { him.x += walk * DT; hands.set(him.x - 0.3, 1, him.z + 0.13); c.step(DT, him, hands, [], pal); c.palm(hands, hand) } }
  step(1)
  return { c, him, pal, hands, hand, heard, step }
}

test('a bounce leaves his hand, meets the floor half way through and comes back', () => {
  assert.equal(bounce(0), 1); assert.equal(bounce(0.5), 0); assert.ok(bounce(0.999) > 0.99)
  assert.ok(bounce(0.25) > 0.5, 'slow off the hand, fast into the floor')
})
test('the dribble goes round while he moves and finishes its bounce when he stops', () => {
  let p = 0, floors = 0
  for (let t = 0; t < 3; t += DT) { const was = p; p = dribbled(p, DT, 1.4); assert.ok(p > 0 && p < 1); if (was < 0.5 && p >= 0.5) floors++ }
  assert.equal(floors, 5)
  for (let t = 0; t < 0.6; t += DT) p = dribbled(p, DT, 0)
  assert.equal(p, 0)
})
test('walking, the ball reaches the floor and is heard; standing, it is in his hands and quiet', () => {
  const { c, hand, heard, step } = game()
  assert.ok(!c.dribbling && heard.length === 0 && Math.abs(c.ball.position.y - 1) < 0.01)
  let low = 9, high = 0
  for (let i = 0; i < 120; i++) { step(DT, 1.4); low = Math.min(low, c.ball.position.y); high = Math.max(high, c.ball.position.y); assert.ok(hand.y > 0.6, 'his hand does not follow it to the floor') }
  assert.ok(low < 0.2 && high > 0.75, `${low} to ${high}`)
  assert.ok(heard.filter((w) => w === 'floor').length >= 3)
  step(1)
  const n = heard.length; step(1)
  assert.ok(!c.dribbling && heard.length === n && Math.abs(c.ball.position.y - 1) < 0.01)
})
test('three from outside the arc or the corner, two inside', () => {
  assert.equal(points(0, 0), 3); assert.equal(points(0, -2), 2); assert.equal(points(7, -8), 3); assert.equal(points(5, -8), 2)
})
test('a pass goes to the friend, off the floor once, and comes back', () => {
  const { c, him, pal, hands, heard, step } = game()
  c.pass(him); assert.ok(c.passing && c.state === 'back')
  let near = 9
  for (let i = 0; i < 75; i++) { step(DT); near = Math.min(near, Math.hypot(c.ball.position.x - pal.x, c.ball.position.z - pal.z)) }
  assert.ok(near < 0.7 && heard.includes('floor'), `came within ${near}`)
  step(2)
  assert.ok(c.state === 'held' && !c.passing && c.ball.position.distanceTo(hands) < 0.05)
})
test('cancel lowers the ball only while he is aiming', () => {
  const { c, him, step } = game()
  assert.equal(c.cancel(), false)
  c.press(him); assert.equal(c.state, 'aim'); step(0.3); assert.equal(c.cancel(), true); assert.equal(c.state, 'held')
})
test('a shot let go in the green adds what it was worth, and reset forgets it', () => {
  const { c, him, step } = game()
  him.set(0, 0, -3); step(0.5); c.press(him)
  for (let i = 0; i < 600 && Math.abs(c.power - c.target) > 0.012; i++) step(DT)
  c.press(him); step(3)
  assert.equal(c.total, 2)
  c.reset(); assert.equal(c.total, 0); assert.equal(c.state, 'held'); assert.equal(c.offer, 'Buy a drink')
})
test('the machine drops a can, he takes it when he is there, and throws it away', () => {
  const { c, him, hand, step, heard } = game()
  const said: string[] = []; c.onOffer = (w) => said.push(w)
  c.toss(); assert.equal(c.offer, 'Buy a drink', 'nothing to throw yet')
  c.vend(); assert.equal(c.offer, ''); c.vend(); step(1.5); assert.equal(c.canHand(hand), false, 'it waits in the tray while he is away')
  him.set(c.machine.x, 0, c.machine.z); step(0.5)
  assert.ok(c.canHand(hand)); assert.equal(c.offer, 'Throw the can away')
  assert.ok(Math.hypot(hand.x - him.x, hand.z - him.z) < 0.5)
  step(12); c.toss(); step(1)
  assert.equal(c.offer, 'Buy a drink'); assert.ok(heard.includes('rim'))
  assert.deepEqual(said, ['', '', 'Throw the can away', '', 'Buy a drink'])
})
test('the countdown is in whole seconds, stops at nought, and there is none for less movement', () => {
  assert.equal(secondsLeft(15.2), 16); assert.equal(secondsLeft(0.01), 1); assert.equal(secondsLeft(-0.3), 0)
  const r = new Races(null as never, [])
  assert.equal(r.left, 16); r.calm = true; assert.equal(r.left, null); r.calm = false; r.go(3); assert.equal(r.left, null)
  r.stage = 'done'; r.again(); assert.equal(r.left, 16)
})
test('how it went for him, and a pose that comes and goes without a jump', () => {
  assert.equal(outcome([4, 1], 4), 'won'); assert.equal(outcome([4, 1], 1), 'lost'); assert.equal(outcome([4, 1], -1), '')
  let was = 0
  for (let t = 0; t < 3; t += DT) { const k = swell(t, 2); assert.ok(Math.abs(k - was) <= 0.09); was = k }
  assert.equal(was, 0); assert.equal(swell(1, 2), 1)
})
