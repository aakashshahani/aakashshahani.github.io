/** What the meter of a red taxi says in Hong Kong's urban area: 29 dollars for the first two kilometres, then 2.1 for every
 * 200 metres or minute of waiting until it stands at 102.5, and 1.4 from there on (Transport Department, taxi fares). */
export function fare(metres: number, waited: number): number {
  const steps = Math.max(0, Math.ceil((metres - 2000) / 200 + waited / 60 - 1e-9)), dear = Math.min(35, steps)
  return Math.round((29 + dear * 2.1 + (steps - dear) * 1.4) * 10) / 10
}
