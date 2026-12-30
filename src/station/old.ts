/** Addresses this city had while it was a portfolio, and the nearest thing that is there now. Links to them are out in
 * the world. This is the only file that still knows those names (test/pure.test.mts). */
const OLD: Record<string, string> = {
  tickforge: 'trading', trade: 'trading', pokersim: 'chess', urbanflow: 'taxi', splatforge: 'lorry', scholarlens: 'cantonese', highwater: 'typhoon',
  tradepulse: 'changer', fraudguard: 'locksmith', newsrec: 'newsstand', jobhunt: 'herbal',
  work: 'places', projects: 'places', contact: 'harbour', experience: 'harbour', journey: 'harbour', resume: 'harbour', skills: 'cafe',
}
/** An address as it is meant now. */
export const today = (hash: string) => (Object.hasOwn(OLD, hash) ? OLD[hash] : hash)
