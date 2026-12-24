/// <reference lib="webworker" />
import { SHAPES, type Shape } from './shapes'

/** Works out one shape on a thread of its own, and hands it over. */
self.onmessage = (ev: MessageEvent<Shape>) => {
  const s = SHAPES[ev.data]()
  self.postMessage(s, { transfer: [s.pos.buffer, s.nor.buffer, s.idx.buffer, ...(s.part ? [s.part.buffer] : [])] })
}
