/** The parts of the front page that a link can point at. */
const PARTS = ['', 'top', 'work', 'new-york', 'experience', 'journey', 'contact']

/**
 * The 3D city was the front page until December 30 2026, so links to its places (/#ferry, /#city, a letter, a trade)
 * are still about. Whatever is not a part of the front page is one of those.
 */
export const inCity = (hash: string) => !PARTS.includes(hash.replace(/^#/, ''))
