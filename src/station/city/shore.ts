/** Is there water near enough that its picture of the town can be seen? Farther off the sea shows the sky alone. No three.js here, so it can be tested. */
export function nearWater(coast: (x: number, z: number) => number, x: number, z: number, y = 0) {
  if (y > 24 || coast(x, z) < 0) return true // from up there one sees over the houses
  for (const r of [14, 60, 120, 180, 240]) for (let k = 0, n = Math.max(8, r / 7.5); k < n; k++) { const a = (k / n) * 6.2832; if (coast(x + Math.cos(a) * r, z + Math.sin(a) * r) < 0) return true }
  return false
}
