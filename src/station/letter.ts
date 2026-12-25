/** A few words that the drones write over the harbour, carried in the address of the page and kept nowhere else. */
export const LONGEST = 32
/** What can be flown of what was typed: one line, no control or invisible characters, no pictures, not too long. */
export function tidy(text: string) {
  const plain = text.normalize('NFC').replace(/[\p{C}\p{Extended_Pictographic}\p{Co}\u200b-\u200f\u2028-\u202f]/gu, ' ').replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim()
  return [...plain].slice(0, LONGEST).join('').trim()
}
export const written = (text: string) => `say=${encodeURIComponent(tidy(text))}`
export const isLetter = (hash: string) => /^#?say=/i.test(hash)
/** The words in an address, or nothing. */
export function words(hash: string) {
  if (!isLetter(hash)) return ''
  try { return tidy(decodeURIComponent(hash.replace(/^#?say=/i, '').slice(0, 600))) } catch { return '' }
}
/** In lines of about the same length, `most` of them at the most; a wide sky takes longer lines than a narrow one. */
export function lines(text: string, long: number, most = 3) {
  const all = [...text], n = Math.min(most, Math.max(1, Math.ceil(all.length / long))), parts = text.split(' ')
  if (n === 1) return [text]
  if (parts.length === 1) { const k = Math.ceil(all.length / n); return Array.from({ length: Math.ceil(all.length / k) }, (_, i) => all.slice(i * k, (i + 1) * k).join('')) }
  let best = [text], least = Infinity
  const cut = (from: number, left: number, so: string[]) => {
    if (left === 1) { const v = [...so, parts.slice(from).join(' ')], w = Math.max(...v.map((q) => [...q].length)); if (w < least) { least = w; best = v } return }
    for (let i = from + 1; i <= parts.length - left + 1; i++) cut(i, left - 1, [...so, parts.slice(from, i).join(' ')])
  }
  for (let k = Math.min(n, parts.length); k > 1; k--) { cut(0, k, []) }
  return best
}
