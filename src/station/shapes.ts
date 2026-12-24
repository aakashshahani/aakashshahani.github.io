import { horseSkin } from './horse'
import { buddhaBody, buddhaHead } from './sculpt'

/** Everything that is modelled as one continuous form. */
export const SHAPES = { horse: horseSkin, body: buddhaBody, head: buddhaHead }
export type Shape = keyof typeof SHAPES
