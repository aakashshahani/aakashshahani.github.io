import * as THREE from 'three'
import { frame, neonSheet, SIGNS, tube } from '../neon'
import { sign } from '../signs'
import { gale } from './gale'
import { DAYLIGHT, NOISE, sky, still } from './where'

/** Neon that hangs out over the road on iron arms, as it did over every street here. */

/** tall ones, a trade in four characters: restaurant, hotel, Chinese medicine, tailor, mahjong parlour, goldsmith */
const OWN: [string, string, string][] = [['海鮮酒家', '#ff3b30', '#ffb52e'], ['海景酒店', '#3aa0ff', '#ff4fa3'], ['參茸藥材', '#2dff9a', '#ff3b30'], ['洋服專家', '#ffb52e', '#3aa0ff'], ['麻雀娛樂', '#ff4fa3', '#2dff9a'], ['足金首飾', '#ffd23a', '#ff3b30']]
const names = () => sign(1024, 1024, (c) => {
  c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024)
  OWN.forEach(([s, ink, edge], i) => {
    c.save(); c.translate(i * 170, 0); tube(c, edge, frame(14, 14, 142, 996, 26), 6)
    c.translate(85, 512); c.font = '700 124px "StationSong", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
    const all = (how: (ch: string, y: number) => void) => [...s].forEach((ch, k) => how(ch, (k - 1.5) * 232))
    c.shadowColor = ink; c.shadowBlur = 22; c.strokeStyle = ink; c.lineWidth = 7; all((ch, y) => c.strokeText(ch, 0, y)); c.shadowBlur = 0; c.globalAlpha = 0.3; c.fillStyle = ink; all((ch, y) => c.fillText(ch, 0, y)); c.globalAlpha = 0.8; c.strokeStyle = '#fff'; c.lineWidth = 2; all((ch, y) => c.strokeText(ch, 0, y)); c.restore()
  })
})
/** x, z: where the wall is; nx, nz: the way out from it over the road */
export interface Hook { x: number; y: number; z: number; nx: number; nz: number; top: number }

export function hang(hooks: Hook[], look: typeof still = still) {
  const root = new THREE.Group(), lit: [number[], number[], number[], number[]][] = [[[], [], [], []], [[], [], [], []]], iron: number[] = [], paint: number[] = []
  const TIN = [[0.030, 0.035, 0.040], [0.050, 0.012, 0.014], [0.012, 0.035, 0.028], [0.014, 0.020, 0.045], [0.045, 0.030, 0.012]], POLE = [0.05, 0.05, 0.052]
  const tri = (p: THREE.Vector3[], c: number[] = POLE) => { for (const k of [0, 1, 2, 0, 2, 3]) { iron.push(...p[k].toArray()); paint.push(...c) } }
  let own = 0, other = 0
  hooks.forEach((h, i) => {
    const mine = i % 3 === 1, s = SIGNS[other % SIGNS.length], q = own % OWN.length
    let r: [number, number, number, number], tall: number
    if (mine) { r = [(q * 170) / 1024, 0, 170 / 1024, 1]; tall = 13; own++ } else { r = [s.at[0] / 2048, s.at[1] / 1024, s.at[2] / 2048, s.at[3] / 1024]; tall = s.at[3] * 0.0135 * (s.at[2] < 300 ? 1.15 : 1); other++ }
    const wide = mine ? 2.16 : tall * (s.at[2] / s.at[3]), y = h.y + 5.8 + (h.top > 24 ? (i % 2) * 7.5 : 0) + ((i * 0.618) % 1) * 2.2, a = 0.7, b = a + wide, g = lit[mine ? 1 : 0]
    const at = (o: number, up: number, side: number) => new THREE.Vector3(h.x + h.nx * o - h.nz * side, up, h.z + h.nz * o + h.nx * side)
    for (const side of [-1, 1]) {
      const l = side > 0 ? a : b, e = side > 0 ? b : a, p = [at(l, y, side * 0.20), at(e, y, side * 0.20), at(e, y + tall, side * 0.20), at(l, y + tall, side * 0.20)], v0 = 1 - r[1] - r[3], v1 = 1 - r[1]
      const uv = [[r[0], v0], [r[0] + r[2], v0], [r[0] + r[2], v1], [r[0], v1]]
      for (const k of [0, 1, 2, 0, 2, 3]) { g[0].push(...p[k].toArray()); g[1].push(...uv[k]); g[2].push(i); g[3].push(h.nz * side * -1, 0, h.nx * side) }
      tri([at(a, y, side * 0.17), at(b, y, side * 0.17), at(b, y + tall, side * 0.17), at(a, y + tall, side * 0.17)], TIN[(i * 7) % 5])
    }
    // its four edges, a little proud of the faces, and the wires that hold it back to the wall
    const e_ = 0.09, s_ = 0.22, rim = TIN[(i * 7) % 5].map((q) => q * 3 + 0.05); for (const [l, r_, lo, up] of [[a - e_, b + e_, y - e_, y], [a - e_, b + e_, y + tall, y + tall + e_], [a - e_, a, y, y + tall], [b, b + e_, y, y + tall]]) { for (const k of [-s_, s_]) tri([at(l, lo, k), at(r_, lo, k), at(r_, up, k), at(l, up, k)], rim); tri([at(l, lo, -s_), at(r_, lo, -s_), at(r_, lo, s_), at(l, lo, s_)], rim); tri([at(l, up, -s_), at(r_, up, -s_), at(r_, up, s_), at(l, up, s_)], rim); tri([at(l, lo, -s_), at(l, lo, s_), at(l, up, s_), at(l, up, -s_)], rim); tri([at(r_, lo, -s_), at(r_, lo, s_), at(r_, up, s_), at(r_, up, -s_)], rim) }
    for (const k of [-1.6, 1.6]) tri([at(b - 0.4, y + tall, 0), at(b - 0.36, y + tall, 0), at(-0.2, y + tall + 1.5, k), at(-0.2, y + tall + 1.46, k)])
    for (const up of [0.15, 0.85]) for (const [u, v] of [[0.05, 0], [0, 0.05]]) tri([at(-0.2, y + tall * up - u, -v), at(b, y + tall * up - u, -v), at(b, y + tall * up + u, v), at(-0.2, y + tall * up + u, v)])
  })
  const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute(iron, 3)); flat.setAttribute('paint', new THREE.Float32BufferAttribute(paint, 3))
  const back = new THREE.Mesh(flat, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...look }, vertexShader: 'attribute vec3 paint; varying vec3 w, c; void main() { c = paint; w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: `varying vec3 w, c; ${NOISE} ${DAYLIGHT} void main() { vec3 n = normalize( cross( dFdx( w ), dFdy( w ) ) ); if ( dot( n, cameraPosition - w ) < 0.0 ) n = -n; gl_FragColor = vec4( air( c * ( 0.6 + 0.8 * ns( vec2( w.x + w.z, w.y * 0.4 ) * 2.0 ) ) * light( w, n ), w ), 1.0 ); }` }))
  back.frustumCulled = false; root.add(back)
  lit.forEach(([p, uv, one], k) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('one', new THREE.Float32BufferAttribute(one, 1))
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: k ? names() : neonSheet() }, t: sky.t, uDusk: sky.uDusk, uOut: gale.uOut },
      vertexShader: 'attribute float one; varying vec2 u; flat varying float i; varying float far; void main() { u = uv; i = one; vec4 v = modelViewMatrix * vec4( position, 1.0 ); far = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform sampler2D map; uniform float t, uDusk, uOut; varying vec2 u; flat varying float i; varying float far;
        void main() { float on = 0.94 + 0.06 * sin( t * 9.0 + i * 2.1 ); if ( mod( i, 7.0 ) == 3.0 ) { float s = fract( t / 11.0 + i * 0.13 ); on *= 1.0 - 0.8 * step( 0.90, s ) * step( 0.45, fract( sin( floor( t * 16.0 ) ) * 437.5 ) ); }
float gone = uOut * 1.05 - 1.35 * fract( i * 0.618 ); if ( gone > 0.0 ) on *= gone < 0.14 ? 0.15 + 0.7 * step( 0.45, fract( t * 2.3 + i * 0.37 ) ) : 0.0; // in a storm three in four lose their power, one after another
          gl_FragColor = vec4( texture2D( map, u ).rgb * on * mix( 0.35, 1.7, smoothstep( 0.05, 0.6, uDusk ) ) * exp( -far / 900.0 ), 1.0 ); }` }))
    m.frustumCulled = false; m.renderOrder = 5; root.add(m)
  })
  return root
}
