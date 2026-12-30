import assert from 'node:assert/strict'
import { test } from 'node:test'
import { after, checked, Game, legal, pseudo, start, think, value, written, type Board, type Move } from '../src/station/xiangqi.ts'

const count = (b: Board, red: boolean, d: number): number => { const l = legal(b, red); return d < 2 ? l.length : l.reduce((s, m) => s + count(after(b, m), !red, d - 1), 0) }
const at = (f: number, r: number) => r * 9 + f
const board = (...p: [number, number, number][]) => { const b = new Int8Array(90); for (const [v, f, r] of p) b[at(f, r)] = v; return b }
const to = (b: Board, red: boolean, from: number) => legal(b, red).filter((m) => m.from === from).map((m) => m.to).sort((x, y) => x - y)

test('the number of games of one to three moves is the known one', () => {
  // the published counts for the opening position of xiangqi
  assert.deepEqual([1, 2, 3].map((d) => count(start(), true, d)), [44, 1920, 79666])
})
test('the pieces keep to their rules', () => {
  const k: [number, number, number][] = [[1, 4, 9], [-1, 3, 0]]
  assert.deepEqual(to(board(...k, [3, 2, 5]), true, at(2, 5)), [at(0, 7), at(4, 7)], 'an elephant does not cross the river')
  assert.deepEqual(to(board(...k, [3, 2, 9], [7, 1, 8]), true, at(2, 9)), [at(4, 7)], 'nor does it step over a piece in its eye')
  assert.ok(!to(board(...k, [4, 4, 5], [7, 4, 4]), true, at(4, 5)).includes(at(3, 3)), 'a horse with a piece at its leg does not go that way')
  assert.deepEqual(to(board(...k, [7, 0, 5]), true, at(0, 5)), [at(0, 4)], 'a soldier on its own side only goes forward')
  assert.deepEqual(to(board(...k, [7, 1, 4]), true, at(1, 4)), [at(1, 3), at(0, 4), at(2, 4)], 'over the river also sideways')
  const c = board(...k, [6, 0, 7], [-7, 0, 5], [-5, 0, 2]); assert.ok(to(c, true, at(0, 7)).includes(at(0, 2)) && !to(c, true, at(0, 7)).includes(at(0, 5)), 'a cannon takes over exactly one piece')
})
test('the generals never face each other', () => {
  const b = board([1, 4, 9], [-1, 4, 0], [7, 4, 5]); assert.equal(checked(b, true), false)
  assert.ok(!legal(board([1, 4, 9], [-1, 4, 0], [5, 4, 5]), true).some((m) => m.from === at(4, 5) && m.to % 9 !== 4), 'what stands between them stays there')
  assert.equal(checked(board([1, 4, 9], [-1, 4, 0]), true), true)
})
test('whether a general is attacked agrees with trying every move, over a thousand positions', () => {
  let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let g = 0; g < 12; g++) { let b = start(), red = true; for (let i = 0; i < 90; i++) {
    for (const side of [true, false]) assert.equal(checked(b, side), pseudo(b, !side).some((m) => Math.abs(b[m.to]) === 1))
    const l = legal(b, red); if (!l.length) break; b = after(b, l[Math.floor(r() * l.length)]); red = !red } }
})
test('a side that cannot move has lost, and a game that repeats is a draw', () => {
  const g = new Game(); g.board = board([1, 4, 9], [-1, 3, 0], [5, 0, 1], [5, 8, 2]); g.play({ from: at(8, 2), to: at(8, 0) }); assert.equal(g.over, 'red')
  const d = new Game(), a: Move[] = [{ from: 82, to: 65 }, { from: 1, to: 20 }, { from: 65, to: 82 }, { from: 20, to: 1 }]; for (let i = 0; i < 8; i++) d.play(a[i % 4]); assert.equal(d.over, 'draw')
})
test('moves are written as players write them', () => {
  const b = start(); assert.equal(written(b, { from: at(7, 7), to: at(4, 7) }), '炮二平五'); assert.equal(written(b, { from: at(7, 0), to: at(6, 2) }), '馬8進7'); assert.equal(written(b, { from: at(4, 6), to: at(4, 5) }), '兵五進一'); assert.equal(written(b, { from: at(8, 0), to: at(8, 1) }), '車9進1')
  assert.equal(written(board([5, 0, 3], [5, 0, 6], [1, 4, 9], [-1, 3, 0]), { from: at(0, 6), to: at(0, 8) }), '後俥退二')
})
test('the player sees a mate in one, takes what hangs, and leaves the board as it was', () => {
  const b = board([1, 4, 9], [-1, 3, 0], [5, 0, 1], [5, 8, 2]), m = think(b, true)!; const g = new Game(); g.board = b; g.play(m); assert.equal(g.over, 'red')
  const s = start(), was = s.join(); think(s, true, { nodes: 4000 }); assert.equal(s.join(), was); assert.ok(Math.abs(value(s, true)) < 1e-9)
  const h = board([1, 4, 9], [-1, 3, 0], [5, 0, 5], [-4, 0, 2], [-2, 4, 1]); assert.deepEqual(think(h, true), { from: at(0, 5), to: at(0, 2) })
})
