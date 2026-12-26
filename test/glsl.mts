// Runs a fragment shader without a graphics card: reads its text (the part of GLSL that src/station/city/swe.ts is
// written in), turns it into JavaScript and works out every pixel. Each result is rounded to 32 bits, as a card does.
// It is strict about types, as GLSL is, and stops at anything it does not know.
import type * as THREE from 'three'

type Js = { t: string; js: string; own?: boolean; of?: [string, number[]] } // `own`: a value that nothing else holds; `of`: these numbers of that vector
type V = number | number[]
const F = Math.fround
// each number of one vector with each of another, or with a single number; written out, since this is where the time goes
const all = (n: number, f: (k: number) => string) => `[${Array.from({ length: n }, (_, k) => `F(${f(k)})`).join(', ')}]`
const sized = (v: string, f: (k: number) => string) => `return ${v}.length === 2 ? ${all(2, f)} : ${v}.length === 3 ? ${all(3, f)} : ${all(4, f)}`
const each = (f: (a: string, b: string) => string) => new Function('a', 'b', `const F = Math.fround
  if (typeof a === 'number') { if (typeof b === 'number') return F(${f('a', 'b')}); ${sized('b', (k) => f('a', `b[${k}]`))} }
  if (typeof b === 'number') ${sized('a', (k) => f(`a[${k}]`, 'b'))}
  ${sized('a', (k) => f(`a[${k}]`, `b[${k}]`))}`) as (a: V, b: V) => V
const one = (name: string) => new Function('a', `const F = Math.fround; if (typeof a === 'number') return F(${name}(a)); ${sized('a', (k) => `${name}(a[${k}])`)}`) as (a: V) => V
const LIB = {
  add: each((a, b) => `${a} + ${b}`), sub: each((a, b) => `${a} - ${b}`), mul: each((a, b) => `${a} * ${b}`), div: each((a, b) => `${a} / ${b}`), neg: one('-'),
  max: each((a, b) => `Math.max(${a}, ${b})`), min: each((a, b) => `Math.min(${a}, ${b})`), pow: each((a, b) => `Math.pow(${a}, ${b})`), abs: one('Math.abs'), sqrt: one('Math.sqrt'), sign: one('Math.sign'), exp: one('Math.exp'), sin: one('Math.sin'),
  clamp: (x: V, a: V, b: V) => LIB.min(LIB.max(x, a), b),
  dot: (a: number[], b: number[]) => { let s = 0; a.forEach((x, i) => { s = F(s + F(x * b[i])) }); return s },
  length: (a: number[]) => F(Math.sqrt(LIB.dot(a, a))),
  smoothstep: (a: number, b: number, x: number) => { const t = LIB.clamp(F(F(x - a) / F(b - a)), 0, 1) as number; return F(F(t * t) * F(3 - F(2 * t))) },
  lessThan: (a: number[], b: number[]) => [a[0] < b[0], a[1] < b[1]], greaterThanEqual: (a: number[], b: number[]) => [a[0] >= b[0], a[1] >= b[1]],
  same: (a: V, b: V) => (typeof a === 'number' ? a === b : !a.some((x, i) => x !== (b as number[])[i])),
  texelFetch: (s: Grid, p: number[]) => {
    if (!(p[0] >= 0 && p[1] >= 0 && p[0] < s.w && p[1] < s.h)) throw new Error(`the shader looks up cell ${p} of a grid of ${s.w} by ${s.h}`)
    const i = (p[1] * s.w + p[0]) * 4; return [s.px[i], s.px[i + 1], s.px[i + 2], s.px[i + 3]]
  },
}
const GIVES: Record<string, string> = { dot: 'float', length: 'float', smoothstep: 'float', lessThan: 'bvec2', greaterThanEqual: 'bvec2', texelFetch: 'vec4' } // the others give what they are given
const base = (t: string) => (/^(float|vec)/.test(t) ? 'float' : /^(int|ivec)/.test(t) ? 'int' : /^(bool|bvec)/.test(t) ? 'bool' : t), wide = (t: string) => Number(/vec(\d)$/.exec(t)?.[1] ?? 1)
const vec = (b: string, n: number) => (n === 1 ? b : { float: 'vec', int: 'ivec', bool: 'bvec' }[b]! + n)
const ORDER = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/']]

/** The shader as a function of the pixel, once it has its uniforms. */
function compile(text: string) {
  const words = text.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ' ').match(/\d+\.\d*(?:e[-+]?\d+)?|\.\d+|\d+e[-+]?\d+|\w+|[-+*/=!<>]=|&&|\|\||\+\+|\S/g)!
  let i = 0
  const scopes: Record<string, string>[] = [{ gl_FragCoord: 'vec4' }], calls: Record<string, string> = {}, structs: Record<string, [string, string][]> = {}, uniforms = new Set<string>(); let result = '', gives = ''
  const fail = (what: string): never => { throw new Error(`${what}, at: ${words.slice(Math.max(0, i - 8), i + 4).join(' ')}`) }
  const is = (w: string) => words[i] === w && !!++i, need = (w: string) => { if (!is(w)) fail(`${w} was expected`) }
  const isType = (w: string) => /^(void|float|int|bool|[ib]?vec[234]|sampler2D)$/.test(w) || w in structs
  const find = (n: string) => scopes.findLast((s) => n in s)?.[n]
  const copy = (e: Js) => (e.own || wide(e.t) === 1 && !(e.t in structs) ? e.js : e.t in structs ? `{ ...${e.js} }` : `${e.js}.slice()`)
  const match = (t: string, e: Js) => { if (e.t !== t) fail(`${e.t} where ${t} belongs`); return e }

  const args = () => { const a: Js[] = []; if (!is(')')) { do a.push(expression()); while (is(',')); need(')') } return a }
  function build(t: string, a: Js[]): Js {
    if (t in structs) { if (a.length !== structs[t].length) fail(`${t} has other fields`); return { t, own: true, js: `{ ${structs[t].map(([n, ft], k) => `${n}: ${match(ft, a[k]).js}`).join(', ')} }` } }
    const to = base(t), n = wide(t), as = (js: string, from: string) => (from === to ? js : to === 'int' ? `Math.trunc(${js})` : to === 'float' ? `$F(${js})` : fail(`${from} to ${to}`))
    if (n === 1) return { t, js: as(a[0].js, base(a[0].t)) }
    if (a.length === 1 && wide(a[0].t) === 1) return { t, own: true, js: `Array(${n}).fill(${as(a[0].js, base(a[0].t))})` }
    if (a.reduce((s, e) => s + wide(e.t), 0) !== n) fail(`${t} needs ${n} numbers`)
    return { t, own: true, js: `[${a.map((e) => (wide(e.t) === 1 ? as(e.js, base(e.t)) : base(e.t) === to ? `...${e.js}` : `...${e.js}.map((q) => ${as('q', base(e.t))})`)).join(', ')}]` }
  }
  function primary(): Js {
    const w = words[i++]; let e: Js
    if (w === '(') { const q = expression(); need(')'); e = { ...q, js: `(${q.js})` } }
    else if (/^[\d.]/.test(w)) e = { t: /[.e]/.test(w) ? 'float' : 'int', js: /[.e]/.test(w) ? String(F(Number(w))) : w }
    else if (w === 'true' || w === 'false') e = { t: 'bool', js: w }
    else if (is('(')) {
      const a = args()
      if (isType(w)) e = build(w, a)
      else if (w in calls) e = { t: calls[w], own: true, js: `${w}(${a.map(copy).join(', ')})` }
      else if (/^(max|min|pow|abs|sqrt|sign|exp|sin)$/.test(w) && a.every((q) => wide(q.t) === 1)) e = { t: a[0].t, js: `$F(Math.${w}(${a.map((q) => q.js).join(', ')}))` }
      else if (w in LIB) e = { t: GIVES[w] ?? a[0].t, own: true, js: `$L.${w}(${a.map((q) => q.js).join(', ')})` }
      else e = fail(`${w} is not known`)
    } else { const t = find(w); if (!t) fail(`${w} is not known`); e = { t: t!, js: uniforms.has(w) ? `$U.${w}` : w } }
    while (is('.')) {
      const f = words[i++]
      if (e.t in structs) { const t = structs[e.t].find((q) => q[0] === f)?.[1]; if (!t) fail(`${e.t} has no ${f}`); e = { t: t!, js: `${e.js}.${f}` } }
      else { const at = [...f].map((c) => 'xyzw'.indexOf(c) % 4); if (at.some((k) => k < 0 || k >= wide(e.t))) fail(`${e.t} has no ${f}`); e = at.length === 1 ? { t: base(e.t), js: `${e.js}[${at[0]}]` } : { t: vec(base(e.t), at.length), own: true, js: /^[\w$.]+$/.test(e.js) ? `[${at.map((k) => `${e.js}[${k}]`)}]` : `$L.pick(${e.js}, [${at}])`, of: [e.js, at] } }
    }
    return e
  }
  function unary(): Js { if (is('-')) { const e = unary(); return { t: e.t, own: true, js: wide(e.t) === 1 ? `(-${e.js})` : `$L.neg(${e.js})` } } if (is('!')) return { t: 'bool', js: `!${match('bool', unary()).js}` }; return primary() }
  function math(op: string, a: Js, b: Js): Js {
    if (base(a.t) !== base(b.t)) fail(`${a.t} ${op} ${b.t}`)
    const n = Math.max(wide(a.t), wide(b.t)); if (n > 1 && wide(a.t) > 1 && wide(b.t) > 1 && a.t !== b.t) fail(`${a.t} ${op} ${b.t}`)
    if (n > 1) return { t: vec(base(a.t), n), own: true, js: `$L.${{ '+': 'add', '-': 'sub', '*': 'mul', '/': 'div' }[op]}(${a.js}, ${b.js})` }
    return { t: a.t, js: base(a.t) === 'float' ? `$F(${a.js} ${op} ${b.js})` : op === '/' ? `Math.trunc(${a.js} / ${b.js})` : `(${a.js} ${op} ${b.js})` }
  }
  function binary(level = 0): Js {
    if (level === ORDER.length) return unary()
    let a = binary(level + 1)
    while (ORDER[level].includes(words[i])) {
      const op = words[i++], b = binary(level + 1)
      if (level >= 4) a = math(op, a, b)
      else { match(a.t, b); a = { t: 'bool', js: level === 2 && wide(a.t) > 1 ? `${op === '==' ? '' : '!'}$L.same(${a.js}, ${b.js})` : `(${a.js} ${level === 2 ? `${op}=` : op} ${b.js})` } }
    }
    return a
  }
  function expression(): Js { const c = binary(); if (!is('?')) return c; const a = expression(); need(':'); const b = match(a.t, expression()); return { t: a.t, js: `(${match('bool', c).js} ? ${a.js} : ${b.js})` } }

  /** `float a = 1.0, b;` after its type */
  function names(t: string) {
    const out: string[] = []
    do { const n = words[i++]; const v = is('=') ? copy(match(t, expression())) : wide(t) > 1 ? `Array(${wide(t)}).fill(0)` : '0'; scopes.at(-1)![n] = t; out.push(`${n} = ${v}`) } while (is(','))
    need(';'); return `let ${out.join(', ')};`
  }
  function statement(): string {
    if (is('{')) { scopes.push({}); let s = ''; while (!is('}')) s += statement(); scopes.pop(); return `{ ${s} }\n` }
    if (is('if')) { need('('); const c = match('bool', expression()); need(')'); const a = statement(); return `if (${c.js}) ${a}${is('else') ? ` else ${statement()}` : ''}` }
    if (is('return')) { if (is(';')) return 'return;'; const e = match(gives, expression()); need(';'); return `return ${copy(e)};` }
    is('const')
    if (isType(words[i])) return names(words[i++])
    const to = primary(), op = words[i++]; if (!/^[-+*/]?=$/.test(op)) fail(`${op} was not expected`)
    let e = expression(); need(';'); if (op !== '=') e = math(op[0], to, e); match(to.t, e)
    return to.of ? `$L.put(${to.of[0]}, [${to.of[1]}], ${e.js});\n` : `${to.js} = ${copy(e)};\n`
  }

  let js = ''
  while (i < words.length) {
    if (is('precision')) { i += 2; need(';') }
    else if (is('uniform')) { const t = words[i++]; do { uniforms.add(words[i]); scopes[0][words[i++]] = t } while (is(',')); need(';') }
    else if (is('struct')) { const n = words[i++], f: [string, string][] = []; need('{'); while (!is('}')) { const t = words[i++]; do f.push([words[i++], t]); while (is(',')); need(';') } need(';'); structs[n] = f }
    else if (is('out')) { const t = words[i++]; result = words[i++]; scopes[0][result] = t; need(';'); js += `let ${result};\n` }
    else if (is('const')) js += names(words[i++])
    else {
      const t = words[i++], n = words[i++]; need('('); const p: Record<string, string> = {}
      if (!is(')')) { do { const pt = words[i++]; p[words[i++]] = pt } while (is(',')); need(')') }
      calls[n] = gives = t; scopes.push(p); js += `function ${n}(${Object.keys(p).join(', ')}) ${statement()}`; scopes.pop()
    }
  }
  const lib = { ...LIB, pick: (a: number[], at: number[]) => at.map((k) => a[k]), put: (a: number[], at: number[], v: number[]) => at.forEach((k, j) => { a[k] = v[j] }) }
  const make = new Function('$L', '$U', `const $F = Math.fround; let gl_FragCoord; ${js} return (x, y) => { gl_FragCoord = [x + 0.5, y + 0.5, 0, 1]; main(); return ${result} }`)
  return (u: Record<string, unknown>) => make(lib, u) as (x: number, y: number) => number[]
}

interface Grid { w: number; h: number; px: Float32Array }
/** As much of three's renderer as Water needs, drawing on the processor. It leaves out the shaders `skip` finds. */
export function renderer(skip: (shader: string) => boolean) {
  const held = new WeakMap<object, Grid>(), made = new Map<string, ReturnType<typeof compile>>(); let to: THREE.WebGLRenderTarget | null = null
  const grid = (rt: THREE.WebGLRenderTarget) => { const g = held.get(rt.texture) ?? { w: rt.width, h: rt.height, px: new Float32Array(rt.width * rt.height * 4) }; held.set(rt.texture, g); return g }
  const plain = (v: any): unknown => (typeof v !== 'object' ? (Number.isInteger(v) ? v : F(v)) : v.isDataTexture ? { w: v.image.width, h: v.image.height, px: v.image.data } : v.isTexture ? held.get(v) ?? { w: v.image.width, h: v.image.height, px: new Float32Array(v.image.width * v.image.height * 4) } : v.toArray().map(F))
  return {
    autoClear: true, getRenderTarget: () => to, setRenderTarget: (t: THREE.WebGLRenderTarget | null) => { to = t }, clearColor() {}, compile: () => new Set(), extensions: { has: () => true },
    render(mesh: THREE.Mesh) {
      const { fragmentShader: text, uniforms } = mesh.material as THREE.RawShaderMaterial; if (skip(text)) return
      if (!made.has(text)) made.set(text, compile(text))
      const used = Object.fromEntries(Object.entries(uniforms).filter(([, u]) => u.value !== null).map(([n, u]) => [n, plain(u.value)])), at = made.get(text)!(used), { w, h, px } = grid(to!), out = new Float32Array(px.length)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.set(at(x, y), (y * w + x) * 4)
      px.set(out)
    },
    readRenderTargetPixels: (t: THREE.WebGLRenderTarget, _x: number, _y: number, _w: number, _h: number, out: Float32Array) => { out.set(grid(t).px) },
  } as unknown as THREE.WebGLRenderer
}
