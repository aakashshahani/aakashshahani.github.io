// A seat at the card table: hands against PokerSim's real engine and bots, from the files that the site sends.
// 40 hands each time; HANDS=500 for more. Needs Python 3.11 or later and nothing else.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { choices, follow, STACK, YOU, type Batch, type Move, type Round } from '../src/station/city/seat.ts'
import { read } from './kit.mts'

const HANDS = Number(process.env.HANDS ?? 40), DESK = fileURLToPath(new URL('../public/station/poker/', import.meta.url))
/** The same desk.py as in the browser, one line in and one line out, with what the page must not know beside it. */
const HOST = `
import json, sys
sys.path[:0] = [sys.argv[1] + "/engine.zip", sys.argv[1]]
import desk
from pokersim import engine
made, done, init, apply = [], [], engine.PokerHand.__init__, engine.PokerHand.apply
def spy(self, *a, **k):
    init(self, *a, **k); made.append({n: [engine._card(c) for c in self.state.hole_cards[i]] for i, n in enumerate(self.names)})
def note(self, action):
    done.append([self.names[self.state.actor_index], action.type.value, action.amount]); apply(self, action)
engine.PokerHand.__init__, engine.PokerHand.apply = spy, note
table = None
for line in sys.stdin:
    line = line.strip()
    if line.startswith("sit"):
        table, out = desk.Desk(int(line[3:])), ""
    else:
        done.clear(); out = table.advance(line)
    print(json.dumps({"out": out, "secret": made[-1] if made else {}, "done": done}), flush=True)
`
const python = ['python', 'python3'].find((p) => spawnSync(p, ['-c', 'import sys; sys.exit(sys.version_info < (3, 11))']).status === 0)
let state = 7
const dice = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648 }
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)

test(`${HANDS} hands against the real engine: every move is legal, the chips add up, no bot's cards leak`, { skip: !python && !process.env.CI && 'no Python 3.11 here' }, async () => {
  assert.ok(python, 'Python 3.11 or later is needed')
  const p = spawn(python, ['-I', '-B', '-c', HOST, DESK], { stdio: ['pipe', 'pipe', 'inherit'] }), lines = createInterface({ input: p.stdout })[Symbol.asyncIterator]()
  const say = async (line: string) => { p.stdin.write(line + '\n'); const { value, done } = await lines.next(); assert.ok(!done, 'the engine stopped'); return JSON.parse(value) as { out: string; secret: Record<string, string[]>; done: [string, string, number | null][] } }
  let hands = 0, games = 0, moves = 0, showdowns = 0, unseen = 0, r: Round | null = null, move: Move | null = null, seat = ''
  const kinds = new Set<string>()
  try {
    while (hands < HANDS) {
      if (!r) await say(`sit${1000 * ++games}`)
      const { out, secret, done } = await say(move ? JSON.stringify(move) : '')
      // the engine did what the button said, not something near it
      if (move) { assert.deepEqual(done[0], [YOU, move.action, move.amount ?? null], out); moves++ }
      move = null
      const { events, waiting } = JSON.parse(out) as Batch
      assert.doesNotMatch(out, /reasoning|strength|advice|recommended|seed|talk|%/i)
      for (const e of events) {
        const bots = Object.entries(secret).filter(([n]) => n !== YOU), text = JSON.stringify(e)
        const open = e.type === 'showdown' ? Object.keys(e.shown) : []
        for (const [n, cards] of bots) for (const c of cards) if (!open.includes(n)) assert.ok(!text.includes(`"${c}"`), `${n}'s ${c} is in ${text}`)
        for (const c of text.match(/"[2-9TJQKA][shdc]"/g) ?? []) assert.ok(e.type === 'hand_start' ? secret[YOU].includes(c.slice(1, 3)) : e.type === 'street' || e.type === 'showdown', text)
        if (e.type === 'hand_start') { assert.deepEqual(e.cards, secret[YOU]); seat = e.names.join() }
        const steps = follow(r, e)
        for (const s of steps) {
          assert.equal(s.pot + sum(s.stacks) + sum(s.bets), STACK * 4, s.say)
          assert.ok([...s.stacks, ...s.bets].every((n) => n >= 0 && Number.isInteger(n)), s.say)
          assert.equal(s.names.join(), seat)
          r = s
        }
        if (e.type === 'action' && events.at(-1) === e && e.pot) { // while the hand goes on, the page counts what the engine counts
          assert.equal(r!.pot + sum(r!.bets), e.pot); assert.deepEqual(r!.stacks, e.stacks)
          if (sum(e.bets)) assert.deepEqual(r!.bets, e.bets)
        }
        if (e.type === 'showdown') {
          const left = r!.names.filter((_, i) => !r!.out[i])
          if (left.length > 1) { showdowns++; assert.equal(r!.board.length, 5); assert.ok(open.length); for (const n of open) { assert.ok(left.includes(n)); assert.deepEqual(e.shown[n], secret[n]) } } else { unseen++; assert.deepEqual(e.shown, {}, 'nobody has to show') }
        }
        if (e.type === 'result') { hands++; assert.deepEqual(r!.stacks, e.stacks); assert.match(r!.say, /^(You (win|take)|The \w+ (wins|takes)) \d+/); assert.equal(sum(e.payoffs), 0) }
      }
      const mine = r ? r.names.indexOf(YOU) : 0
      if (waiting === 'human') {
        const all = choices(r!), t = r!.turn!
        assert.ok(all.length > 0 && new Set(all.map((c) => c.name)).size === all.length, JSON.stringify(all))
        move = all[Math.floor(dice() * all.length)].move
        if (move.action === 'raise') { assert.ok(move.amount! >= t.min_raise! && move.amount! <= t.max_raise!); if (dice() < 0.5) move = { action: 'raise', amount: t.min_raise! + Math.floor(dice() * (t.max_raise! - t.min_raise! + 1)) } }
        if (move.action === 'fold') assert.ok(t.to_call > 0)
        kinds.add(move.action)
      } else if (r?.end && (!r.stacks[mine] || r.stacks[mine] === STACK * 4 || waiting === 'done')) r = null // out of chips, or he has them all: a new game
    }
  } finally { p.stdin.end(); p.kill() }
  assert.equal(kinds.size, 3); assert.ok(showdowns && unseen && moves > hands / 2)
  console.log(`${hands} hands in ${games} games, ${moves} moves by the visitor, ${showdowns} showdowns, ${unseen} won without one`)
})

test('the engine that is sent is the one that is described', () => {
  const worker = read('public/station/poker/worker.js'), desk = read('public/station/poker/desk.py')
  assert.match(worker, /https:\/\/cdn\.jsdelivr\.net\/pyodide\/v[\d.]+\/full\//)
  assert.match(desk, new RegExp(`^STACK = ${STACK}\\b`, 'm'))
  assert.match(desk, /BOTS = "tag,maniac,fish"/)
})
