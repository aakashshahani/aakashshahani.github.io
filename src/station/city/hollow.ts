/** The same shader with these functions emptied: what they add is left out, and it is ready in a third of the time.
 * A name that is not there is a mistake, and says so at once. */
export function hollow(glsl: string, names: string[]) {
  for (const n of names) {
    const m = new RegExp(`(vec[234]|float|void) ${n}\\([^)]*\\)\\s*\\{`).exec(glsl); if (!m) throw new Error(`not in the shader: ${n}`)
    const from = m.index + m[0].length; let open = 1, to = from
    for (; open; to++) { if (to >= glsl.length) throw new Error(`no end: ${n}`); if (glsl[to] === '{') open++; if (glsl[to] === '}') open-- }
    // what goes in comes out again where a function passes light on; what it hands back on the side is nothing
    const side = [...m[0].matchAll(/\bout (float|vec[234]) (\w+)/g)].map(([, t, v]) => `${v} = ${t}( 0.0 ); `).join('')
    glsl = `${glsl.slice(0, from)} ${side}${m[1] === 'void' ? '' : /\bvec3 glow\b/.test(m[0]) ? 'return glow;' : `return ${m[1]}( 0.0 );`} ${glsl.slice(to - 1)}`
  }
  return glsl
}
