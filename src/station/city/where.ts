import * as THREE from 'three'
import * as light from './light.ts'

/** The same light for the second place that can be walked, across the harbour. The city's shaders look up roofs, lamps and the ground in
 * pictures of one part of the map. Here that part is told to them instead of being written into them: what never moves keeps the harbour
 * front's own, and the people, the cars and whatever else goes with the visitor read `here`, which changes sides when he does. */

type V<T> = { value: T }
export interface Part {
  uArea: V<THREE.Vector4>; uTall: V<THREE.Texture | null>; uLamp: V<THREE.Texture | null>
  /** where in the pictures its corner is: they may be kept in a roll, see land.ts */
  uRoll?: V<THREE.Vector2>
}
/** a part of the map one can be in */
export interface Place extends Part {
  uGround: V<THREE.Texture | null>
  /** the light in its streets at a spot, for `bask`: red, green, blue and the ground's height, as in the picture */
  glow?: (x: number, z: number) => ArrayLike<number> | null
}
const FLAT = { value: new THREE.Vector2() }
const { FIELD } = light
export const FRONT = new THREE.Vector4(FIELD.x, FIELD.z, FIELD.w, FIELD.d)

const from = light.DAYLIGHT.match(/const vec4 AREA = vec4\([^;]*;/)?.[0]
if (!from) throw new Error('the light has no area to move')
const turned = (s: string, a: string, b: string) => { if (!s.includes(a)) throw new Error(`not in the light: ${a}`); return s.replaceAll(a, b) }
export const DAYLIGHT = turned(turned(light.DAYLIGHT.replace(from, () => '\n  uniform vec4 uArea; uniform vec2 uRoll;\n  #define AREA uArea\n'), 'textureLod( uTall, u,', 'textureLod( uTall, u + uRoll,'), 'textureLod( uLamp, u,', 'textureLod( uLamp, u + uRoll,')
export const { NOISE, PUDDLE, WETTING } = light

/** the harbour front, always */
export const still: typeof light.sky & Part = { ...light.sky, uArea: { value: FRONT }, uRoll: FLAT }
/** wherever the visitor is */
export const here: Place & { uRoll: V<THREE.Vector2> } = { uRoll: { value: new THREE.Vector2() }, uArea: { value: FRONT.clone() }, uTall: { value: null }, uLamp: { value: null }, uGround: { value: null } }
export const sky: typeof light.sky & Part = { ...light.sky, uArea: here.uArea, uTall: here.uTall, uLamp: here.uLamp, uRoll: here.uRoll }
/** something that stands in one place for good, with that place's pictures */
export const at = (p: Part) => ({ ...light.sky, uArea: p.uArea, uTall: p.uTall, uLamp: p.uLamp, uRoll: p.uRoll ?? FLAT })
/** Go to that part of the map. */
export function move(p: Place) { here.uArea.value.copy(p.uArea.value); here.uTall.value = p.uTall.value; here.uLamp.value = p.uLamp.value; here.uGround.value = p.uGround.value; here.uRoll.value.copy(p.uRoll?.value ?? NOT); here.glow = p.glow }
const NOT = new THREE.Vector2()

/** Lamps and shop windows as they fall on a whole person: light.ts has the harbour front's, and this is the same sum over the pictures of the
 * place he has gone to. */
const NEAR = [[1.5, 0.45], [3.5, 0.33], [7, 0.22]], WAYS = [[1, 0], [-1, 0], [0, 0], [0, 0], [0, 1], [0, -1]]
export function bask(p: { x: number; y: number; z: number }, out: THREE.Vector3[]) {
  const { x: x0, y: z0, z: w, w: d } = here.uArea.value; if (x0 === FIELD.x && z0 === FIELD.z) return light.bask(p as THREE.Vector3, out)
  const pic = here.uLamp.value?.image as { data?: ArrayLike<number> } | undefined, c = pic?.data, read = here.glow, dusk = THREE.MathUtils.smoothstep(light.sky.uDusk.value, 0.12, 0.6) * 3.2
  for (const o of out) o.set(0, 0, 0)
  if (!(c || read) || !light.lit.on || !dusk) return false
  const add = (x: number, z: number, much: number, to: THREE.Vector3) => {
    const i = Math.floor(x - x0), j = Math.floor(z - z0); if (i < 0 || j < 0 || i >= w || j >= d) return
    if (read) { const q = read(x, z); if (!q) return; const h = p.y + 1.2 - (q[3] / 255) * 64, k = (h < -6 ? 0 : Math.exp(-Math.max(0, h - 3) * 0.17)) * much * dusk / 65025; to.x += q[0] * q[0] * k * 0.92; to.y += q[1] * q[1] * k * 1.02; to.z += q[2] * q[2] * k * 1.3; return }
    const n = (j * w + i) * 4, h = p.y + 1.2 - (c![n + 3] / 255) * 64, k = (h < -6 ? 0 : Math.exp(-Math.max(0, h - 3) * 0.17)) * much * dusk / 65025
    to.x += c![n] * c![n] * k * 0.92; to.y += c![n + 1] * c![n + 1] * k * 1.02; to.z += c![n + 2] * c![n + 2] * k * 1.3
  }
  WAYS.forEach(([x, z], i) => { if (x || z) for (const [far, much] of NEAR) add(p.x + x * far, p.z + z * far, much, out[i]) })
  add(p.x, p.z, 0.7, out[2]); add(p.x, p.z, 0.3, out[3])
  return true
}
