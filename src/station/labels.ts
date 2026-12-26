/** The floating signs over things to do must never lie over the bars and buttons, or over each other, and need not say
 * what a button on the screen says already. */
export interface Box { left: number; top: number; right: number; bottom: number }
const meet = (a: Box, b: Box, by = 4) => a.left < b.right + by && b.left < a.right + by && a.top < b.bottom + by && b.top < a.bottom + by

/** Which signs can be shown, nearest first. A sign stands with the middle of its foot at x, y, and is w by h pixels. */
export function clearOf<T extends { x: number; y: number; w: number; h: number }>(all: T[], taken: readonly Box[]): T[] {
  const full = [...taken], kept: T[] = []
  for (const q of all) {
    const box = { left: q.x - q.w / 2, right: q.x + q.w / 2, top: q.y - q.h, bottom: q.y }
    if (full.some((k) => meet(box, k))) continue
    full.push(box); kept.push(q)
  }
  return kept
}

const SOLID = '.st-line .hint, .st-line .here, .st-line ol, .st-line > .all, .st-hands button, .st-acts button, .st-shop, .st-exit, .st-clip, .st-credit, .st-who, .st-keys, .st-says, .st-tag, .st-go, .st-treat, .st-tale'
const OFFERS = '.st-line .hint button, .st-line .here li button, .st-acts button, .st-hands button'
/** What is on the screen now: the boxes a sign must keep off, and the words that are on a button already. */
export function bars() {
  const seen = [...document.querySelectorAll<HTMLElement>(SOLID)].filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
  return { taken: seen.map((el) => el.getBoundingClientRect() as Box), offered: new Set([...document.querySelectorAll<HTMLElement>(OFFERS)].filter((el) => el.getClientRects().length).map((el) => el.firstChild?.textContent ?? '')) }
}
