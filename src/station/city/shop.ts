import { bit } from './parts.ts'

/** What `shopfront` below works out for bay `k` of a house, for whoever puts something real in front of it: the shop's own number, its trade, is it
 * shut, and is the door at the right */
const DEAR = [3, 7, 9, 11, 8, 3, 2, 10], mod = (a: number, b: number) => ((a % b) + b) % b
export function shop(k: number, dice: number, x: number, z: number) {
  const two = Math.floor(k / 2), pair = bit(two + 1300, dice + 200) < 0.36, id = pair ? two * 2 : k, dear = x < -196 || (x > 15 && x < 112 && z > -110 && z < -22) || bit(dice, 9) < 0.3
  const trade = dear ? DEAR[mod(id * 3 + Math.floor(bit(dice, 43) * 8), 8)] : mod(id * 5 + Math.floor(bit(dice, 13) * 16), 16)
  return { id, pair, dear, trade, shut: bit(id + 640, dice + 900) < 0.17, right: trade !== 13 && bit(k + 77, dice + 500) >= 0.5 }
}
