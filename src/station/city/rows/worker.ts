import { Plan } from '../big/plan.ts'
import type { Raw } from './cut.ts'
import { handed, Yard, type Lot, type Stuffs } from './yard.ts'

/** The yard behind the rows, on a thread of its own: the page never waits for it. */
export type Ask = { part: 'high' | 'roof' | 'road' | 'shore'; list: Uint8Array | Uint16Array } | { id: string; raw: Raw } | { id: string; key: string } | { gone: string }
export type Reply = { id: string; lots: Lot[]; ms: number } | { id: string; key: string; stuffs: Stuffs; ms: number }
const here = self as unknown as { onmessage: (e: { data: Ask }) => void; postMessage(m: Reply, give?: ArrayBuffer[]): void }
let yard: Yard | null = null
const land = new Map<string, Uint8Array | Uint16Array>()
here.onmessage = ({ data: q }) => {
  const t = performance.now(); if ('part' in q) { land.set(q.part, q.list); if (land.size === 4) yard = new Yard(new Plan(land.get('high') as Uint16Array, land.get('roof') as Uint16Array, land.get('road') as Uint8Array, land.get('shore') as Uint8Array)); return } if (!yard) return
  if ('gone' in q) yard.forget(q.gone)
  else if ('raw' in q) here.postMessage({ id: q.id, lots: yard.read(q.id, q.raw), ms: performance.now() - t })
  else { const stuffs = yard.dress(q.id, q.key); here.postMessage({ id: q.id, key: q.key, stuffs, ms: performance.now() - t }, handed(stuffs)) }
}
