/** A plainer version of a piece of the city, for the mirror and for far away: corners that lie in the same cube of `cell` metres become one, and
 * whatever triangle is left without an area is dropped. The corners themselves stay where they are, only the list of triangles gets
 * shorter, so both versions share one buffer. Runs in node. `v`: four numbers a corner, x, y, z, and which building it is. */
export function thin(v: Uint16Array, step: number, index: Uint32Array, sx: number, sy: number, cell: number) {
  const n = v.length / step, mask = (1 << Math.ceil(Math.log2(Math.max(64, n * 2)))) - 1, keys = new Float64Array(mask + 1).fill(-1), who = new Uint32Array(mask + 1), to = new Uint32Array(n), kx = sx / cell, ky = sy / cell
  for (let i = 0; i < n; i++) {
    const o = i * step, x = Math.round(v[o] * kx), y = Math.round(v[o + 1] * ky), z = Math.round(v[o + 2] * kx), key = ((x * 2048 + z) * 512 + y) * 256 + (v[o + 3] >> 8); let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(v[o + 3] >> 8, 2654435761 | 0)) & mask
    while (keys[h] !== -1 && keys[h] !== key) h = (h + 1) & mask
    if (keys[h] === -1) { keys[h] = key; who[h] = i } to[i] = who[h]
  }
  const out = new Uint32Array(index.length); let k = 0
  for (let i = 0; i < index.length; i += 3) { const a = to[index[i]], b = to[index[i + 1]], c = to[index[i + 2]]; if (a === b || b === c || a === c) continue; out[k] = a; out[k + 1] = b; out[k + 2] = c; k += 3 }
  return out.slice(0, k)
}
