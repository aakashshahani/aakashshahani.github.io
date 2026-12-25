// Words in a link for the drones: whatever is in the address, what is flown is short, plain and harmless
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LONGEST, isLetter, lines, tidy, words, written } from '../src/station/letter.ts'

test('what is written comes back from its link', () => {
  for (const t of ['Happy birthday Sam', 'See you at 7:30?', '生日快樂', 'Olá, João & Zoë', '100% #1 / a=b']) assert.equal(words('#' + written(t)), t)
})
test('broken, empty and foreign addresses give nothing', () => {
  for (const h of ['', '#', '#say=', '#say=%E0%A4%A', '#say=%00%0A', '#work', '#trade=abc', '#sayhello']) assert.equal(words(h), '')
  assert.ok(isLetter('#say=x') && !isLetter('#saying') && !isLetter('#city'))
})
test('it is one short line without control characters, pictures or text that runs backwards', () => {
  assert.equal(tidy('  a\n\tb\u202Ec\u200b  d '), 'a b c d')
  assert.equal(tidy('hi 🎉 there'), 'hi there')
  assert.equal([...tidy('x'.repeat(500))].length, LONGEST)
  assert.ok(words('#say=' + '%41'.repeat(5000)).length <= LONGEST)
})
test('lines keep every word in its order and are about the same length', () => {
  for (const [t, long] of [['Happy birthday Sam', 14], ['Will you come to Hong Kong now', 12], ['生日快樂生日快樂生日快樂', 6], ['Hi', 14], ['a b c d e f g h i j k l m n o p', 8]] as const) {
    const v = lines(t, long)
    assert.equal(v.join('').replace(/ /g, ''), t.replace(/ /g, '')); assert.ok(v.length <= 3 && v.every(Boolean), t)
    if (v.length > 1) assert.ok(Math.max(...v.map((q) => q.length)) < t.length, t)
  }
})
