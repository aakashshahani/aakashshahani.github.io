import { projects } from '../data/content'

/** The horses: one for each project, in the order of the map and then the street. */
export const RUNNERS = ['tickforge', 'pokersim', 'urbanflow', 'splatforge', 'scholarlens', 'highwater', 'tradepulse', 'fraudguard', 'newsrec', 'jobhunt'].map((id) => projects.find((p) => p.id === id)!)
/** What each jockey wears: two colours, and the pattern they make. */
export const SILKS: [string, string, number][] = [['#e8b520', '#16181c', 0], ['#c8202c', '#f2f2ee', 1], ['#f2f2ee', '#1f57c0', 2], ['#7a2fa8', '#f0d23a', 3], ['#178a50', '#f2f2ee', 1], ['#1b8fd0', '#f2f2ee', 0], ['#ee6a1c', '#14233f', 2], ['#14181f', '#e83c64', 3], ['#f29ab8', '#234a2c', 0], ['#20356e', '#f3c423', 1]]
export const COLOURS = SILKS.map((c) => c[0])
