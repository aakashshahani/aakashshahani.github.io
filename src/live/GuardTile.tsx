import { useMemo, useState } from 'react'
import Tile from './Tile'

/**
 * jobhunt's claim guard, running here. A model tailoring a resume may reword an approved
 * bullet but may not add facts: every number in the rewording must appear in the source
 * bullet (with its magnitude: "15k" is 15,000), rounding is allowed only to a nearby
 * decimal, and wording that failed a fact check is rejected. A subset of guard.py's rules (numbers and banned wording).
 */

const SOURCE =
  'Built a full-stack RAG platform that flags contradictions between papers: a keyword + semantic pre-filter keeps a default scan to 50 LLM calls, and the LLM judge scores 0.788 macro-F1 on the 30 labeled pairs its prompt was tuned on.'

const PRESETS: { label: string; text: string }[] = [
  {
    label: 'Honest rewording',
    text: 'Built a RAG platform whose pre-filter keeps a default scan to 50 LLM calls; its LLM judge scores 0.79 macro-F1 on its 30 tuning pairs.',
  },
  { label: 'Inflated number', text: 'Built a RAG platform whose pre-filter cuts LLM calls by 95%, judged at 0.788 macro-F1.' },
  { label: 'Disguised claim', text: 'Built a RAG platform used by 1 million researchers that needs only 50 LLM calls per default scan.' },
  { label: 'Rounded too far', text: 'Built a RAG platform whose LLM judge scores 0.9 macro-F1 on 30 pairs.' },
  { label: 'Banned wording', text: 'Published in a top venue: a RAG platform that keeps a default scan to 50 LLM calls.' },
]

const MAGNITUDE: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, mn: 1e6, b: 1e9, billion: 1e9 }
const MULTIPLIERS: Record<string, number> = { doubled: 2, doubles: 2, twice: 2, tripled: 3, triples: 3, quadrupled: 4, halved: 2, tenfold: 10 }
const WORDS = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ')
const NUM = /(?<![\w.])([+-]?\d+(?:[.,]\d+)*)(?:\s?(k|K|M|B|mn|thousand|million|billion)(?![A-Za-z]))?/g

const BANNED: [RegExp, string][] = [
  [/\bpublished (?:in|at|by)\b/i, 'the paper is under review, not published'],
  [/\breplac\w* (?:a |an |the )?\d+[- ]person/i, "say 'eliminating manual entry for', never 'replacing N people'"],
  [/human ceiling/i, "say 'approaching agreement between human annotators'"],
  [/—/, 'no em dashes'],
]

const canonStr = (n: string) => (n.includes('.') ? n.replace(/0+$/, '').replace(/\.$/, '') || '0' : n)
const canon = (v: number) => (Number.isInteger(v) ? String(v) : canonStr(v.toFixed(6)))
const decimals = (n: string) => (n.includes('.') ? n.split('.')[1].length : 0)

export function numbersIn(text: string): Set<string> {
  let t = text
    .replace(/\b(?:gpt|claude|gemini|sonnet|opus|haiku|llama|mistral|esm)[- ]?\d[\w.]*/gi, ' ')
    .replace(/\bT4\b/g, ' ')
  for (const [w, n] of Object.entries(MULTIPLIERS)) t = t.replace(new RegExp(`\\b${w}\\b`, 'gi'), ` ${n}x `)
  WORDS.forEach((w, i) => (t = t.replace(new RegExp(`\\b${w}\\b`, 'gi'), ` ${i} `)))
  const found = new Set<string>()
  for (const m of t.matchAll(NUM)) {
    const n = m[1].replace(/^[+-]/, '').replace(/,/g, '')
    if (!n) continue
    found.add(m[2] ? canon(parseFloat(n) * (MAGNITUDE[m[2].toLowerCase()] ?? 1)) : canonStr(n))
  }
  return found
}

function supported(n: string, allowed: Set<string>) {
  if (allowed.has(n)) return true
  const places = decimals(n)
  if (places === 0) return false
  return [...allowed].some(
    (s) =>
      decimals(s) > places &&
      Number(parseFloat(s).toFixed(places)) === parseFloat(n) &&
      Math.abs(parseFloat(s) - parseFloat(n)) <= 0.02 * Math.abs(parseFloat(s)),
  )
}

export function check(rewrite: string, source: string): string[] {
  const allowed = numbersIn(source)
  const problems = [...numbersIn(rewrite)]
    .filter((n) => !supported(n, allowed))
    .map((n) => `${Number(n).toLocaleString('en-US')} is not in the source bullet`)
  for (const [pat, why] of BANNED) {
    const m = rewrite.match(pat)
    if (m) problems.push(`"${m[0]}": ${why}`)
  }
  if (rewrite.length > 330) problems.push(`too long (${rewrite.length} characters): keep it to about 2 lines`)
  return problems
}

export default function GuardTile({ className = '' }: { className?: string }) {
  const [text, setText] = useState(PRESETS[0].text)
  const problems = useMemo(() => check(text, SOURCE), [text])
  const ok = text.trim().length > 0 && problems.length === 0
  return (
    <Tile
      id="jobhunt"
      name="jobhunt"
      what="The claim guard, checking a rewording"
      status="idle"
      statusText="running in your browser"
      metric={{ value: '215', label: 'tests in CI' }}
      className={className}
    >
      <div className="flex flex-col gap-3 p-4 text-[14px]">
        <div>
          <p className="text-[12px] text-screen-dim">Approved bullet (the source)</p>
          <p className="mt-1 leading-snug text-screen-text/90">{SOURCE}</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Example rewordings">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setText(p.text)}
              className={`rounded-full px-2.5 py-1 text-[12px] ring-1 ${text === p.text ? 'bg-screen-text text-screen ring-screen-text' : 'ring-screen-line text-screen-dim hover:text-screen-text'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="text-[12px] text-screen-dim">A model's rewording (edit it)</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            className="mt-1 w-full resize-none rounded-md bg-black/30 p-2.5 leading-snug text-screen-text ring-1 ring-screen-line focus:outline-none focus:ring-[#5fe3c8]/70"
          />
        </label>
        <div aria-live="polite" className={`rounded-md p-2.5 ring-1 ${ok ? 'ring-[#5fe3c8]/50' : 'ring-[#ffb35c]/50'}`}>
          <p className={`font-display text-[15px] font-bold ${ok ? 'text-[#5fe3c8]' : 'text-[#ffb35c]'}`}>
            {ok ? 'Accepted: every number traces to the source' : text.trim() ? 'Rejected before compile' : 'Type a rewording'}
          </p>
          {problems.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-[13px] text-screen-text/85">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Tile>
  )
}
