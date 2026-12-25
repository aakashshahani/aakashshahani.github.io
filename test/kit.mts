// What the tests share: the source read as TypeScript reads it, the list of files, and the insides of fonts and models
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { brotliDecompressSync } from 'node:zlib'
import ts from 'typescript'

const ROOT = fileURLToPath(new URL('../', import.meta.url)).replaceAll('\\', '/')
export const bytes = (p: string) => readFileSync(ROOT + p)
export const read = (p: string) => bytes(p).toString('utf8').replaceAll('\r\n', '\n')
const under = (dir: string) => readdirSync(ROOT + dir, { withFileTypes: true, recursive: true }).filter((d) => d.isFile())
  .map((d) => `${d.parentPath.replaceAll('\\', '/')}/${d.name}`.slice(ROOT.length).replaceAll('//', '/'))
/** Everything in public/, as the site addresses it, spelled as it is on the disk, and how large it is. */
export const files = new Map(under('public').map((p) => [p.slice('public'.length), statSync(ROOT + p).size]))
export const sources = under('src').filter((p) => /\.tsx?$/.test(p) && !p.endsWith('.d.ts'))

const parsed = new Map<string, ts.SourceFile>()
export const parse = (p: string) => {
  if (!parsed.has(p)) parsed.set(p, ts.createSourceFile(p, read(p), ts.ScriptTarget.Latest, true, p.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS))
  return parsed.get(p)!
}
/** Every piece of text in a source file, without the comments; what is worked out inside a template is written as *. */
export function texts(p: string) {
  const all: { text: string; line: number }[] = [], file = parse(p)
  const visit = (n: ts.Node) => {
    let text = ''
    if (ts.isStringLiteralLike(n) || ts.isJsxText(n)) text = n.text
    else if (ts.isTemplateExpression(n)) text = n.head.text + n.templateSpans.map((s) => `*${s.literal.text}`).join('')
    if (text.trim()) all.push({ text, line: file.getLineAndCharacterOfPosition(n.getStart()).line + 1 })
    ts.forEachChild(n, visit)
  }
  visit(file)
  return all
}
/** A list written out in a source file, also one that the file keeps to itself. */
export function constant(p: string, name: string): any {
  let found: ts.Expression | undefined
  const visit = (n: ts.Node) => { if (ts.isVariableDeclaration(n) && n.name.getText() === name && n.initializer) found ??= n.initializer; ts.forEachChild(n, visit) }
  visit(parse(p))
  assert.ok(found, `${p} has no ${name} any more: tell this test where it went`)
  const code = ts.transpile(`it = (${found.getText()})`, { target: ts.ScriptTarget.ES2022 }).replace(/^"use strict";\s*/, '')
  // what it borrows from the rest of its file (a colour, say) is left empty
  const rest = new Proxy({} as Record<string, unknown>, { has: (_, k) => !(k in globalThis), get: (o, k) => (typeof k === 'string' ? o[k] : undefined) })
  new Function('rest', `with (rest) { ${code} }`)(rest)
  return rest.it
}

/** A .woff2: the characters it has, and how wide a line of text is at a weight, in px at a size. */
export function font(path: string) {
  const b = bytes(path), n = b.readUInt16BE(12), known: Record<number, string> = { 0: 'cmap', 1: 'head', 2: 'hhea', 3: 'hmtx', 4: 'maxp', 10: 'glyf', 11: 'loca', 39: 'avar', 47: 'fvar' }
  assert.equal(b.toString('latin1', 0, 4), 'wOF2')
  let i = 48, at = 0
  const num = () => { let v = 0, c; do { c = b[i++]; v = v * 128 + (c & 127) } while (c & 128); return v }
  const where: Record<string, [number, number]> = {}
  for (let k = 0; k < n; k++) {
    const f = b[i++], id = f & 63
    let tag = known[id] ?? `#${id}`
    if (id === 63) { tag = b.toString('latin1', i, i + 4); i += 4 }
    let len = num()
    if ((id === 10 || id === 11) ? f >> 6 !== 3 : f >> 6 !== 0) len = num()
    where[tag] = [at, len]; at += len
  }
  const all = brotliDecompressSync(b.subarray(i, i + b.readUInt32BE(20)))
  assert.equal(all.length, at, `${path} does not unpack to its own size`)
  const table = (t: string) => all.subarray(where[t][0], where[t][0] + where[t][1])
  const cmap = table('cmap'), glyphs = new Map<number, number>()
  for (let k = 0; k < cmap.readUInt16BE(2); k++) {
    const s = cmap.subarray(cmap.readUInt32BE(8 + k * 8)), format = s.readUInt16BE(0)
    if (format === 4) {
      const m = s.readUInt16BE(6)
      for (let q = 0; q < m; q += 2) {
        const end = s.readUInt16BE(14 + q), from = s.readUInt16BE(16 + m + q), add = s.readUInt16BE(16 + 2 * m + q), o = 16 + 3 * m + q, off = s.readUInt16BE(o)
        for (let c = from; c <= end && c !== 0xffff; c++) { let g = off ? s.readUInt16BE(o + off + (c - from) * 2) : c; if (g || !off) g = (g + add) & 0xffff; if (g) glyphs.set(c, g) }
      }
    } else if (format === 12) for (let q = 0; q < s.readUInt32BE(12); q++) { const o = 16 + q * 12, from = s.readUInt32BE(o); for (let c = from; c <= s.readUInt32BE(o + 4); c++) glyphs.set(c, s.readUInt32BE(o + 8) + c - from) }
  }
  const width = (text: string, px: number, weight: number) => {
    // the weight on the font's own scale, -1 to 1
    const f = table('fvar'), ax = f.readUInt16BE(4), [lo, mid, hi] = [4, 8, 12].map((o) => f.readInt32BE(ax + o) / 65536)
    let w = weight < mid ? (weight - mid) / (mid - lo) : weight > mid ? (weight - mid) / (hi - mid) : 0
    if (where.avar) { const a = table('avar'), m = a.readUInt16BE(8), pt = (q: number) => [a.readInt16BE(10 + q * 4) / 16384, a.readInt16BE(12 + q * 4) / 16384]; for (let q = 1; q < m; q++) { const [x0, y0] = pt(q - 1), [x1, y1] = pt(q); if (w >= x0 && w <= x1) { w = y0 + ((y1 - y0) * (w - x0)) / (x1 - x0); break } } }
    const h = table('hmtx'), many = table('hhea').readUInt16BE(34), v = table('HVAR'), store = v.subarray(v.readUInt32BE(4)), regions = store.subarray(store.readUInt32BE(2)), map = v.readUInt32BE(8)
    const push = (r: number) => { const [a, p, z] = [0, 2, 4].map((o) => regions.readInt16BE(4 + r * 6 + o) / 16384); return p === 0 || w === p ? 1 : w <= a || w >= z ? 0 : w < p ? (w - a) / (p - a) : (z - w) / (z - p) }
    let sum = 0
    for (const c of text) {
      const g = glyphs.get(c.codePointAt(0)!)
      assert.ok(g, `${path} has no ${c}`)
      sum += h.readUInt16BE(Math.min(g, many - 1) * 4)
      let outer = 0, inner = g
      if (map) { const m = v.subarray(map), e = m[1], size = ((e >> 4) & 3) + 1, bits = (e & 15) + 1, wide = m[0] === 1, count = wide ? m.readUInt32BE(2) : m.readUInt16BE(2), x = m.readUIntBE((wide ? 6 : 4) + Math.min(g, count - 1) * size, size); outer = x >> bits; inner = x & ((1 << bits) - 1) }
      const d = store.subarray(store.readUInt32BE(8 + outer * 4)), words = d.readUInt16BE(2), rs = d.readUInt16BE(4), row = words + rs, o = 6 + rs * 2 + inner * row
      assert.ok(words < 0x8000, 'long words are not read here')
      for (let r = 0; r < rs; r++) sum += push(d.readUInt16BE(6 + r * 2)) * (r < words ? d.readInt16BE(o + r * 2) : d.readInt8(o + words * 2 + r - words))
    }
    return (sum * px) / table('head').readUInt16BE(18)
  }
  return { has: (c: string) => glyphs.has(c.codePointAt(0)!), size: glyphs.size, width }
}

/** The parts of a .glb: its description, and any list of numbers in it by name. */
export async function glb(path: string) {
  const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
  await MeshoptDecoder.ready
  const b = bytes(path), n = b.readUInt32LE(12), json = JSON.parse(b.toString('utf8', 20, 20 + n)), bin = b.subarray(28 + n)
  const numbers = (k: number) => {
    const a = json.accessors[k], v = json.bufferViews[a.bufferView], z = v.extensions?.EXT_meshopt_compression, wide = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[a.type]
    const Kind = ({ 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array } as const)[a.componentType as 5126]
    let raw: Uint8Array
    if (z) { raw = new Uint8Array(z.count * z.byteStride); MeshoptDecoder.decodeGltfBuffer(raw, z.count, z.byteStride, bin.subarray(z.byteOffset ?? 0, (z.byteOffset ?? 0) + z.byteLength), z.mode, z.filter) }
    else raw = new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength))
    const step = z?.byteStride ?? v.byteStride ?? wide * Kind.BYTES_PER_ELEMENT, most = a.normalized ? 2 ** (8 * Kind.BYTES_PER_ELEMENT) - 1 : 1
    return Array.from({ length: a.count }, (_, i) => Array.from(new Kind(raw.slice((a.byteOffset ?? 0) + i * step, (a.byteOffset ?? 0) + i * step + wide * Kind.BYTES_PER_ELEMENT).buffer), (x) => x / most))
  }
  return { json, numbers }
}
