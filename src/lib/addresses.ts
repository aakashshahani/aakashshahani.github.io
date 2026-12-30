/** Parts of the time when everything was on one long page, and the page each has now. */
const PARTS: Record<string, string> = { '': '/', top: '/', work: '/work', 'new-york': '/work/urbanflow', experience: '/about', journey: '/about', contact: '/contact' }

/**
 * Where a link to the front page belongs. The 3D city was the front page until December 30 2026, so links to its
 * places (/#ferry, /#city, a letter, a trade) are still about: whatever is not one of the parts above is one of those.
 */
export const placeFor = (hash: string) => PARTS[hash.replace(/^#/, '')] ?? `/hk${hash}`
