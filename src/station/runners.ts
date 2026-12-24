/** The horses. The projects have the rest of the city; these run for fun. */
export const RUNNERS: { id: string; name: string }[] = [
  { id: 'ice', name: 'Less Ice Please' },
  { id: 'tarts', name: 'Two Egg Tarts' },
  { id: 'late', name: 'Late Again' },
  { id: 'typhoon', name: 'Typhoon Day' },
  { id: 'gap', name: 'Mind The Gap' },
  { id: 'milktea', name: 'Milk Tea Express' },
  { id: 'aircon', name: 'Cold Air Con' },
  { id: 'auntie', name: 'Auntie Knows' },
  { id: 'yumcha', name: 'Yum Cha Sunday' },
  { id: 'octopus', name: 'Lost Octopus' },
]
/** What each jockey wears: two colours, and the pattern they make. */
export const SILKS: [string, string, number][] = [['#e8b520', '#16181c', 0], ['#c8202c', '#f2f2ee', 1], ['#f2f2ee', '#1f57c0', 2], ['#7a2fa8', '#f0d23a', 3], ['#178a50', '#f2f2ee', 1], ['#1b8fd0', '#f2f2ee', 0], ['#ee6a1c', '#14233f', 2], ['#14181f', '#e83c64', 3], ['#f29ab8', '#234a2c', 0], ['#20356e', '#f3c423', 1]]
export const COLOURS = SILKS.map((c) => c[0])
