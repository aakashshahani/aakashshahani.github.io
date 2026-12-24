/** A wall in the scan is many triangles that do not quite agree on which way it faces, and far from the middle of
 * the map a degree moves a shop window by metres. So each wall is found once, when its block arrives, and all of
 * its pieces are told the same direction. It is kept, plus ten, in the corner of the triangle that `flat` reads. */
interface Wall { turn: number; x: number; z: number; off: number }
const BIN = 0.14

export class Walls {
  private known = new Map<number, Wall[]>()
  private find(house: number, turn: number, x: number, z: number) {
    const b = Math.round(turn / BIN)
    for (let k = b - 1; k <= b + 1; k++) for (const w of this.known.get(house * 256 + ((k + 128) & 255)) ?? []) if (Math.abs(w.turn - turn) < BIN && Math.abs(x * w.x + z * w.z - w.off) < 0.9) return w
    return null
  }
  /** `p` holds x, y, z and what it is, in steps of `s` across and `sy` up, from `ox`, `oz`. Gives the directions; turns triangles so that each has a corner to itself. */
  read(p: Uint16Array, step: number, index: Uint32Array, s: number, sy: number, ox: number, oz: number): Float32Array {
    const out = new Float32Array(p.length / step), taken = new Uint8Array(out.length), pieces: { i: number; area: number; turn: number; x: number; z: number; house: number }[] = []
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * step, b = index[i + 1] * step, c = index[i + 2] * step, kind = p[c + 3] % 256; if (kind === 4 || kind === 8) continue
      const ux = (p[b] - p[a]) * s, uy = (p[b + 1] - p[a + 1]) * sy, uz = (p[b + 2] - p[a + 2]) * s, vx = (p[c] - p[a]) * s, vy = (p[c + 1] - p[a + 1]) * sy, vz = (p[c + 2] - p[a + 2]) * s
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 0.02 || Math.abs(ny) > 0.35 * l) continue
      pieces.push({ i, area: l / 2, turn: Math.atan2(nx, nz), x: ox + (p[a] + p[b] + p[c]) / 3 * s, z: oz + (p[a + 2] + p[b + 2] + p[c + 2]) / 3 * s, house: p[c + 3] })
    }
    pieces.sort((a, b) => b.area - a.area) // the big ones know best
    for (const q of pieces) {
      let w = this.find(q.house, q.turn, q.x, q.z)
      if (!w) {
        if (q.area < 1.5) continue
        const x = Math.sin(q.turn), z = Math.cos(q.turn), key = q.house * 256 + ((Math.round(q.turn / BIN) + 128) & 255), at = this.known.get(key)
        w = { turn: q.turn, x, z, off: q.x * x + q.z * z }; if (at) at.push(w); else this.known.set(key, [w])
      }
      const value = Math.fround(w.turn + 10), { i } = q
      for (let k = 2; k >= 0; k--) {
        const v = index[i + k]; if (taken[v] && out[v] !== value) continue
        if (k < 2) { const a = index[i], b = index[i + 1], c = index[i + 2]; index[i] = k ? c : b; index[i + 1] = k ? a : c; index[i + 2] = k ? b : a }
        taken[v] = 1; out[v] = value; break
      }
    }
    return out
  }
}
