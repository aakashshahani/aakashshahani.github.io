import test from 'node:test'
import assert from 'node:assert/strict'
import { felt, Turns } from '../src/station/steady.ts'

test('steady pictures feel as long as they are', () => { assert.equal(felt(Array(45).fill(16.7)), 16.7); assert.equal(felt([]), 0) })
test('two in five late is slow, although the middle one is in time', () => { assert.equal(felt(Array.from({ length: 45 }, (_, i) => (i % 5 < 2 ? 33.4 : 16.7))), 33.4) })
test('one long picture in a while is not a slow card', () => { assert.equal(felt([...Array(43).fill(16.7), 90, 140]), 16.7) })

const drawn = (own: number, n = 600) => { const q = new Turns(), out: number[] = []; for (let i = 1; i <= n; i++) if (q.next(i * own)) out.push(i * own); return out.slice(-60).map((t, i, a) => (i ? t - a[i - 1] : 0)).slice(1) }
test('a screen of 120 gets an even sixty', () => { for (const g of drawn(1000 / 120)) assert.ok(Math.abs(g - 1000 / 60) < 0.01) })
test('a screen of 144 gets an even 72', () => { for (const g of drawn(1000 / 144)) assert.ok(Math.abs(g - 1000 / 72) < 0.01) })
test('screens of 50, 56, 60 and 75 are drawn at every turn', () => { for (const hz of [50, 56, 60, 75]) for (const g of drawn(1000 / hz)) assert.ok(Math.abs(g - 1000 / hz) < 0.01, `${hz}`) })
test('a slow computer on a screen of 60 is not halved again', () => { const q = new Turns(); let t = 0, n = 0; for (let i = 0; i < 400; i++) { t += i % 3 ? 33.3 : 16.7; if (q.next(t)) n++ } assert.equal(n, 400) })

/** a computer that takes `ms` for a picture, on a screen with turns `own` apart */
const run = (own: number, ms: number, secs: number, spent = true) => { const q = new Turns(), out: number[] = []; let free = 0; for (let i = 1; i * own < secs * 1000; i++) { const t = i * own; if (t < free) continue; if (q.next(t)) { q.picture(t, spent); out.push(t); free = t + ms * (out.length % 3 ? 0.9 : 1.3) } } return { q, gaps: out.map((t, i) => (i ? t - out[i - 1] : 0)).slice(1) } }
test('who cannot keep up with sixty gets an even thirty, not a shaky forty', () => { const { q, gaps } = run(1000 / 60, 17, 24); assert.ok(q.held); for (const g of gaps.slice(-100)) assert.ok(Math.abs(g - 1000 / 30) < 0.01, `${g}`) })
test('nobody is held back while something can still be left out', () => { assert.equal(run(1000 / 60, 17, 20, false).q.held, false) })
test('nor who keeps up', () => { assert.equal(run(1000 / 60, 9, 20).q.held, false); assert.equal(run(1000 / 120, 9, 20).q.held, false) })
test('it may try again now and then, but not for ever', () => { const { q } = run(1000 / 60, 17, 260); assert.ok(q.held) })
test('a few bad seconds hold nobody back', () => { const q = new Turns(); let t = 0; for (let i = 0; i < 1200; i++) { t += i < 240 ? (i % 2 ? 50 : 16.7) : 16.7; if (q.next(t)) q.picture(t, true) } assert.equal(q.held, false) })
