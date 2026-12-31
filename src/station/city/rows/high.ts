import { KIND, type Front } from './who.ts'
/** how high a front of that sort is */
export const highOf = (f: Front) => (f.kind === KIND.hall ? Math.min(5.4, f.up - 0.4) : 4.25)
