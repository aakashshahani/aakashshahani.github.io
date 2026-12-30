import { think, type Board } from './xiangqi'

self.onmessage = (ev: MessageEvent<{ n: number; b: Board; red: boolean; o: Parameters<typeof think>[2] }>) => { const { n, b, red, o } = ev.data; self.postMessage({ n, m: think(b, red, o) }) }
