// A minute of trading sent as a link: the same orders end in the same profit, and a bad link does no harm
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ORDERS, Round, SEEDS, STEPS, VERSION, engine, isTrade, parse, write, type Challenge, type Order } from '../src/station/tickforge/duel.ts'

/** Luck that is the same in every run. */
const dice = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const SITE = 'https://aakashshahani.github.io/#'
const read = (link: string): Challenge => { const c = parse(link.slice(link.indexOf('#'))); if (typeof c !== 'object') assert.fail(`${link} is ${c}`); return c }

test('1,000 random rounds, each played again from its link in another engine, come out the same at every step', async () => {
  const here = await engine(), there = await engine(), r = dice(7), ends = new Set<number>()
  let longest = 0, traded = 0
  for (let i = 0; i < 1000; i++) {
    const seed = 1 + Math.floor(r() * (SEEDS - 1)), wild = i % 10 === 9, often = wild ? 0.5 : r() * 0.08, a = new Round(here, seed)
    while (!a.over) { while (r() < often) a.trade(r() < 0.5); a.step() }
    const link = SITE + write({ seed, orders: a.orders }), c = read(link), b = new Round(there, c.seed).follow(c.orders)
    assert.equal(c.seed, seed)
    assert.deepEqual(c.orders, a.orders); assert.deepEqual(b.orders, a.orders)
    assert.deepEqual(b.profit, a.profit, link); assert.deepEqual(b.price, a.price, link); assert.equal(b.position, a.position)
    if (!wild) longest = Math.max(longest, link.length)
    traded += a.orders.length; ends.add(a.profit[STEPS])
  }
  assert.ok(traded > 10000 && ends.size > 300, `${traded} orders, ${ends.size} different results: too few to prove anything`)
  assert.ok(longest < 200, `a link of ${longest} characters`)
})

test('one fixed round ends where it always has', async () => {
  // if this fails, old links no longer mean what they did: raise VERSION in duel.ts, then write down the new numbers
  const orders: Order[] = [[20, 0], [20, 0], [75, 0], [140, 1], [141, 1], [260, 1], [260, 1], [390, 1], [455, 0], [599, 0]].map(([at, s]) => ({ at, sell: s === 1 }))
  const a = new Round(await engine(), 20261224).follow(orders)
  assert.equal(VERSION, 1)
  assert.equal(write({ seed: 20261224, orders }), 'trade=1.1N0rw.e0h6hR3jB1jXhQjybAV')
  assert.deepEqual([a.price[0], a.price[STEPS], a.profit[300], a.profit[STEPS], a.position], [100,99.88,-7800,-7500,0])
})

test('played in parts, as the page does it, a round is the same', async () => {
  const m = await engine(), orders: Order[] = [0, 0, 100, 100, 101, 299, 300, 599].map((at, i) => ({ at, sell: i % 3 === 2 })), whole = new Round(m, 99).follow(orders)
  const parts = new Round(m, 99)
  for (const to of [0, 100, 100, 200, 300, 450, 600, 600]) parts.follow(orders, to)
  assert.deepEqual(parts.profit, whole.profit); assert.deepEqual(parts.orders, orders)
})

test('no more than 1,000 shares either way, and nothing after the end', async () => {
  const q = new Round(await engine(), 5)
  for (let i = 0; i < 30; i++) q.trade(false)
  assert.ok(q.position <= 1000 && q.position > 0 && !q.may(false) && q.may(true))
  while (!q.over) q.step()
  const n = q.orders.length, end = q.profit[STEPS]
  assert.equal(q.trade(true), false); q.step()
  assert.equal(q.orders.length, n); assert.equal(q.profit[STEPS], end); assert.equal(q.n, STEPS)
})

test('the longest link there can be is under 300 characters', () => {
  // an order takes two signs only after 21 steps of waiting, so at most 28 of them do
  const orders: Order[] = Array.from({ length: ORDERS }, (_, i) => ({ at: Math.min(28, i) * 21, sell: true })), s = SITE + write({ seed: SEEDS - 1, orders })
  assert.deepEqual(read(s).orders, orders)
  assert.ok(s.length < 300, `${s.length}`)
})

test('a broken, cut or hostile link is turned down, and quickly', () => {
  const good = write({ seed: 4242, orders: [{ at: 3, sell: false }, { at: 90, sell: true }, { at: 400, sell: true }] })
  assert.equal(typeof parse('#' + good), 'object')
  for (let i = 0; i < good.length; i++) assert.equal(typeof parse('#' + good.slice(0, i)), 'string', `cut after ${i}`)
  let through = 0
  const signs = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
  for (let i = 6; i < good.length; i++) for (const c of signs) if (c !== good[i] && typeof parse('#' + good.slice(0, i) + c + good.slice(i + 1)) === 'object') through++
  assert.equal(through, 0, 'one wrong sign goes unnoticed')
  for (const s of ['', '#', '#trade', '#trade=', '#trade=1', '#trade=1..', '#trade=1.1.', '#trade=1.0.000', '#trade=1.zzzzzz.000', '#trade=-1.1.000', '#trade=1.1.<img src=x onerror=alert(1)>', '#trade=1.1.${alert(1)}', '#trade=1.__proto__.constructor', '#trade=1.1.%00%00%00', '#trade=1.1.\u0000\u0000\u0000', '#trade=1.1.' + '0'.repeat(1e6), '#trade=' + '1'.repeat(1e6), '#trade=1.NaN.Infinity', '#trade=1e9.1.000', '#trading', '#tradepulse'])
    assert.equal(parse(s), 'broken', s.slice(0, 60))
  assert.equal(parse('#' + good.replace('=1.', '=2.')), 'old')
  const r = dice(3)
  for (let i = 0; i < 20000; i++) { const c = parse('#trade=1.' + Array.from({ length: Math.floor(r() * 40) }, () => (signs + '..%=<&')[Math.floor(r() * 68)]).join('')); if (typeof c === 'object') assert.ok(c.seed > 0 && c.seed < SEEDS && c.orders.length <= ORDERS && c.orders.every((o, k) => o.at < STEPS && o.at >= (c.orders[k - 1]?.at ?? 0))) }
})

test('even with a right checksum, orders past the end or too many of them are turned down', () => {
  assert.equal(parse('#' + write({ seed: 1, orders: [{ at: 599, sell: true }] }) ) instanceof Object, true)
  assert.equal(parse('#' + write({ seed: 1, orders: [{ at: STEPS, sell: true }] })), 'broken')
  assert.equal(parse('#' + write({ seed: 1, orders: Array.from({ length: ORDERS + 1 }, () => ({ at: 1, sell: true })) })), 'broken')
  assert.equal(parse('#' + write({ seed: 0, orders: [] })), 'broken')
  assert.equal(parse('#' + write({ seed: SEEDS, orders: [] })), 'broken')
})

test('what chat programs do to a link is forgiven, and other places keep their addresses', () => {
  const c = { seed: 77, orders: [{ at: 5, sell: true }] }, s = write(c)
  for (const q of [`#${s}`, s, `#${s}.`, `#${s})`, `#${s}, `, '#' + s.replace('=', '%3D')]) assert.deepEqual(parse(q), c, q)
  assert.ok(isTrade('#' + s) && isTrade('#trade') && !isTrade('#trading') && !isTrade('#tradepulse') && !isTrade(''))
})
