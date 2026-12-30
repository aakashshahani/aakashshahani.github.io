import { handed, read } from './land-tile'

/** Unpacks squares of ground off the page's own time: a square takes some tens of milliseconds. */
const me = self as unknown as { onmessage: (e: MessageEvent<{ id: number; b: ArrayBuffer }>) => void; postMessage: (m: unknown, t: ArrayBuffer[]) => void }
me.onmessage = async ({ data: { id, b } }) => {
  try {
    const at = performance.now(); let u = new Uint8Array(b)
    if (u[0] === 0x1f && u[1] === 0x8b) u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    const tile = read(u); me.postMessage({ id, tile, ms: performance.now() - at }, handed(tile))
  } catch (err) { me.postMessage({ id, wrong: String(err) }, []) }
}
