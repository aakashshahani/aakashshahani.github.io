import { crossing, type Ways } from './big/plan.ts'

/** Where people walk, anywhere on the map: a line of corners along both sides of every road, joined round the houses at each crossing, and the
 * ways over the road. Made from the road map for the streets round one spot, so it can go along with him. No three.js here, so it can be tested. */

type Spot = [number, number]
/** One way over a road, from kerb to kerb, and at which end of which road it is, to ask the lights there. */
export interface Over { a: number; b: number; road: number; node: number; /** the other half of a road with a strip down its middle: they go over both at once; and at which end of it */ twin?: number; there?: number }
export interface Web { nodes: Spot[]; ways: number[][]; over: Over[]
  /** a name for each corner that stays the same when the web is made again from another spot */ keys: string[] }
/** whether one can stand there */
export type Free = (x: number, z: number) => boolean

/** metres between two corners along a road, and between two looks at the ground */
const STEP = 11, LOOK = 0.7
/** how far from the kerb they walk, best first */
const BACK = [1.6, 2.2, 1.1, 2.9, 3.7]

export function clear(a: Spot, b: Spot, free: Free) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / LOOK))
  for (let i = 0; i <= n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false
  return true
}

/** Which way a road runs where people cross it, away from the junction. */
function heading(w: Ways, road: number, node: number) {
  const r = w.roads[road], out = r.a === node, at = crossing(w, road, node)?.at ?? 0, s = out ? at : r.long - at; let i = 1; while (i < r.s.length - 1 && r.s[i] < s) i++
  const x = r.p[i * 3] - r.p[i * 3 - 3], z = r.p[i * 3 + 2] - r.p[i * 3 - 1], l = (Math.hypot(x, z) || 1) * (out ? 1 : -1); return { dx: x / l, dz: z / l }
}
/** The web for every road that comes within `r` of the spot. */
export function web(w: Ways, x: number, z: number, r: number, free: Free): Web {
  const nodes: Spot[] = [], ways: number[][] = [], keys: string[] = [], over: Over[] = [], put = (p: Spot, key: string) => { nodes.push(p); ways.push([]); keys.push(key); return nodes.length - 1 }
  const join = (a: number, b: number) => { if (a !== b && !ways[a].includes(b)) { ways[a].push(b); ways[b].push(a) } }
  // first and last corner of each side of a road, seen from the end at `node`: on the left hand and on the right as one leaves the crossing
  const ends = new Map<string, number>(), junctions = new Set<number>(), halves: { road: number; node: number; id: number; right: boolean; dx: number; dz: number }[] = []
  w.roads.forEach((q, n) => {
    if (q.half < 1.2 || q.bridge) return
    let near = false; for (let i = 0; i < q.p.length && !near; i += 3) near = Math.hypot(q.p[i] - x, q.p[i + 2] - z) < r; if (!near) return
    junctions.add(q.a); junctions.add(q.b)
    // clear of the roads that come in at either end
    const rim = (node: number) => Math.min(q.long * 0.45, w.at[node].length > 2 || w.lit[node] ? crossing(w, n, node)?.at ?? 1.5 + Math.max(...w.at[node].filter((k) => k !== n).map((k) => w.roads[k].half)) : 0.5), from = rim(q.a), to = q.long - rim(q.b), many = Math.max(1, Math.round((to - from) / STEP))
    for (const side of [1, -1]) {
      let last = -1, i = 1
      for (let k = 0; k <= many; k++) {
        const s = from + ((to - from) * k) / many; while (i < q.s.length - 1 && q.s[i] < s) i++
        const o = i * 3, l = q.s[i] - q.s[i - 1] || 1, f = (s - q.s[i - 1]) / l, dx = (q.p[o] - q.p[o - 3]) / l, dz = (q.p[o + 2] - q.p[o - 1]) / l, mx = q.p[o - 3] + dx * l * f, mz = q.p[o - 1] + dz * l * f
        // side 1 lies to the left of the way from a to b
        const back = BACK.find((d) => { const u = (q.half + d) * side; return [0, 0.45, -0.45].every((e) => free(mx + dz * (u + e), mz - dx * (u + e))) }); if (back === undefined) continue
        const u = (q.half + back) * side, id = put([mx + dz * u, mz - dx * u], `${n}:${side}:${k}`)
        if (last >= 0 && clear(nodes[last], nodes[id], free)) join(last, id)
        last = id
        const first = `${n}:${side}:a`; if (k <= 1 && !ends.has(first)) ends.set(first, id)
        if (k >= many - 1) ends.set(`${n}:${side}:b`, id)
      }
    }
  })
  for (const node of junctions) {
    // the roads here in order round the compass; between one and the next stands a house corner
    const arms = w.at[node].map((k) => { const q = w.roads[k], out = q.a === node, m = q.p.length, i = out ? 0 : m - 3, j = out ? 3 : m - 6; return { road: k, out, turn: Math.atan2(q.p[j + 2] - q.p[i + 2], q.p[j] - q.p[i]) } }).sort((a, b) => a.turn - b.turn)
    const end = (a: typeof arms[number], left: boolean) => ends.get(`${a.road}:${left === a.out ? 1 : -1}:${a.out ? 'a' : 'b'}`)
    arms.forEach((a, i) => {
      const b = arms[(i + 1) % arms.length], p = end(a, false), q = end(b, true) // z goes south, so the next one round the compass lies to the right hand
      if (p !== undefined && q !== undefined && Math.hypot(nodes[p][0] - nodes[q][0], nodes[p][1] - nodes[q][1]) < 40) {
        if (clear(nodes[p], nodes[q], free)) join(p, q)
        else { // round the corner by a spot of its own
          const m: Spot = [(nodes[p][0] + nodes[q][0]) / 2, (nodes[p][1] + nodes[q][1]) / 2], c = [w.roads[a.road].p[a.out ? 0 : w.roads[a.road].p.length - 3], w.roads[a.road].p[a.out ? 2 : w.roads[a.road].p.length - 1]], l = Math.hypot(m[0] - c[0], m[1] - c[1]) || 1
          for (const by of [1.5, 3, 5, -1.5]) { const s: Spot = [m[0] + ((m[0] - c[0]) / l) * by, m[1] + ((m[1] - c[1]) / l) * by]; if (clear(nodes[p], s, free) && clear(s, nodes[q], free)) { const id = put(s, `${node}:${a.road}`); join(p, id); join(id, q); break } }
        }
      }
      const u = end(a, true), v = end(a, false)
      if ((arms.length > 2 || (w.lit[node] && i === 0)) && (!w.lit[node] || crossing(w, a.road, node)) && u !== undefined && v !== undefined && Math.hypot(nodes[u][0] - nodes[v][0], nodes[u][1] - nodes[v][1]) < 26) over.push({ a: u, b: v, road: a.road, node })
      // a road in two halves, each with its light: from the one's outer kerb to the other's, if nobody can stand between them
      if (v !== undefined && u === undefined && w.lit[node] && crossing(w, a.road, node)) halves.push({ road: a.road, node, id: v, right: true, ...heading(w, a.road, node) })
      if (u !== undefined && v === undefined && w.lit[node] && crossing(w, a.road, node)) halves.push({ road: a.road, node, id: u, right: false, ...heading(w, a.road, node) })
    })
  }
  for (const a of halves) {
    if (!a.right) continue; let best: typeof a | undefined, d = 30
    for (const c of halves) { if (c.right || c.road === a.road || c.dx * a.dx + c.dz * a.dz < 0.93) continue; const x = nodes[a.id][0] - nodes[c.id][0], z = nodes[a.id][1] - nodes[c.id][1], l = Math.hypot(x, z); if (l < d && Math.abs(x * a.dx + z * a.dz) < l * 0.35 && z * a.dx - x * a.dz > 0) { d = l; best = c } }
    if (best) over.push({ a: best.id, b: a.id, road: a.road, node: a.node, twin: best.road, there: best.node })
  }
  return sweep({ nodes, ways, keys, over })
}
/** Scraps of pavement nobody can get away from stay empty. */
function sweep({ nodes, ways, keys, over }: Web): Web {
  const seen = new Uint8Array(nodes.length), next: number[][] = nodes.map(() => []); for (const { a, b } of over) { next[a].push(b); next[b].push(a) }
  for (let i = 0; i < nodes.length; i++) { if (seen[i]) continue; const isle = [i]; seen[i] = 1; for (let k = 0; k < isle.length; k++) for (const b of [...ways[isle[k]], ...next[isle[k]]]) if (!seen[b]) { seen[b] = 1; isle.push(b) } if (isle.length < 6) for (const k of isle) { ways[k] = []; next[k] = [] } }
  return { nodes, ways, keys, over: over.filter((o) => next[o.a].length && next[o.b].length) }
}

/** A web with a place in it that has corners of its own (the harbour front, drawn by hand): inside its box x0, x1, z0, z1 only those count, and the two are joined along the edge. */
export function graft(n: Web, own: { nodes: Spot[]; ways: number[][] }, [x0, x1, z0, z1]: readonly [number, number, number, number], free: Free): Web {
  const m = own.nodes.length, inside = n.nodes.map(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1), id = new Int32Array(n.nodes.length).fill(-1)
  const nodes: Spot[] = [...own.nodes], ways = own.ways.map((w) => [...w]), keys = own.nodes.map((_, i) => `own:${i}`)
  n.nodes.forEach((p, i) => { if (inside[i]) return; id[i] = nodes.length; nodes.push(p); ways.push([]); keys.push(n.keys[i]) })
  n.ways.forEach((w, i) => { if (id[i] >= 0) for (const b of w) if (id[b] >= 0) ways[id[i]].push(id[b]) })
  for (let i = 0; i < n.nodes.length; i++) {
    const k = id[i], [x, z] = n.nodes[i]; if (k < 0 || x < x0 - 14 || x > x1 + 14 || z < z0 - 14 || z > z1 + 14) continue
    let best = -1, d = 15; for (let q = 0; q < m; q++) { if (!own.ways[q].length) continue; const l = Math.hypot(own.nodes[q][0] - x, own.nodes[q][1] - z); if (l < d && clear([x, z], own.nodes[q], free)) { d = l; best = q } }
    if (best >= 0) { ways[k].push(best); ways[best].push(k) }
  }
  return sweep({ nodes, ways, keys, over: n.over.filter((o) => id[o.a] >= 0 && id[o.b] >= 0).map((o) => ({ ...o, a: id[o.a], b: id[o.b] })) })
}
