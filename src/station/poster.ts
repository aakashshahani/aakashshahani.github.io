import * as THREE from 'three'
import { card } from './guide'

/** An information board, as they stand at sights here: a picture, the name of the place and one thing to know about it.
 * Pressing it (StationHome.tsx) opens the card. */
export const POSTERS = {
  market: { id: 'about-market', pic: 'market', at: [-10.4, 2.36, -1.75], turn: -1.32, wide: 1.3, legs: false, stand: [-11.8, -0.9] },
  court: { id: 'about-court', pic: 'court', at: [5.4, 2.5, -10.85], turn: 0, wide: 3.2, legs: true, stand: [4.6, -7.4] },
  races: { id: 'about-races', pic: 'races', at: [4.4, 1.95, -3.6], turn: -0.25, wide: 2.1, legs: true, stand: [3.6, -2.2] },
  peak: { id: 'about-peak', pic: 'peak', at: [-2.25, 1.85, -4.1], turn: 0.25, wide: 1.7, legs: true, stand: [-1.9, -2.5] },
} as const

const W = 768, H = 672, TALL = H / W, FOV = 45
/** Where the camera stands to take a board in on arriving: straight out in front of it, far enough that the whole of it is
 * in a window `aspect` wide and clear of the bars, and above his head, so that he is under the board and not in front of it. */
export function arrival(where: keyof typeof POSTERS, aspect: number): { p: [number, number, number]; t: [number, number, number]; fov: number } {
  const { at, turn, wide } = POSTERS[where], [x, y, z] = at
  // engine.ts opens the lens further on a narrow window: what the picture will really take in, half up and down
  const half = Math.tan((FOV / 2) * (Math.PI / 180)) * (aspect < 1.5 ? Math.min(1.5 / aspect, 1.75) : 1)
  const low = where === 'races' && aspect < 1, far = Math.max(3.4, (wide * 0.62) / (half * aspect), (wide * TALL) / (half * 1.1)) * (low ? 1.12 : 1)
  // at the races the list of horses has the left of a wide window, and the lower half of a phone: the board keeps clear
  const by = where === 'races' && aspect > 1.2 ? far * half * aspect * 0.3 : 0, down = low ? far * half * 0.41 : 0
  return { p: [x + Math.sin(turn) * far, y + 0.2 + far * 0.12, z + Math.cos(turn) * far], t: [x - Math.cos(turn) * by, y - far * 0.04 - down, z + Math.sin(turn) * by], fov: FOV }
}

export function poster(where: keyof typeof POSTERS) {
  if (typeof document === 'undefined') return new THREE.Group() // the tests build these places with no page
  const { id, pic: of, at, turn, wide, legs } = POSTERS[where], p = card(id), tall = wide * TALL
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!, tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  const draw = (pic?: HTMLImageElement) => {
    g.fillStyle = '#12161b'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#c9a24a'; g.fillRect(0, 0, W, 10); g.fillRect(0, H - 10, W, 10)
    if (pic) g.drawImage(pic, 0, pic.height * 0.5 - pic.width * (165 / 720), pic.width, pic.width * (330 / 720), 24, 30, 720, 330)
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'
    g.fillStyle = '#fff'; g.font = '700 104px "StationSong", serif'; const a = g.measureText(p.zh).width; g.font = '700 84px "StationSans", sans-serif'; const b = Math.min(g.measureText(p.name).width, W - 70 - a), x = (W - a - b - 26) / 2
    g.textAlign = 'left'; g.fillText(p.name, x + a + 26, 474, b); g.font = '700 104px "StationSong", serif'; g.fillText(p.zh, x, 480); g.textAlign = 'center'
    g.fillStyle = '#ffd98a'; g.font = '700 84px "StationSans", sans-serif'; g.fillText(p.fig![0], W / 2, 572); g.font = '600 32px "StationSans", sans-serif'; g.fillText(p.fig![1], W / 2, 626, W - 48)
    tex.needsUpdate = true
  }
  draw()
  const pic = new Image(); pic.onload = () => draw(pic); pic.src = `/station/wait/${of}.webp`
  document.fonts.load('700 104px StationSong').then(() => draw(pic.complete && pic.width ? pic : undefined), () => {})
  const out = new THREE.Group(), dark = new THREE.MeshBasicMaterial({ color: '#191c20' })
  const face = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({ map: tex, color: '#d4d4d4' }))
  face.position.z = 0.031
  out.add(face, new THREE.Mesh(new THREE.BoxGeometry(wide + 0.08, tall + 0.08, 0.06), dark))
  const foot = at[1] - tall / 2
  if (legs) for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, foot, 8), dark); leg.position.set(s * wide * 0.38, -tall / 2 - foot / 2, -0.01); out.add(leg) }
  else for (const s of [-1, 1]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 6), dark); rod.position.set(s * wide * 0.4, tall / 2 + 0.33, 0); out.add(rod) } // hung from the wires overhead
  out.position.set(at[0], at[1], at[2]); out.rotation.y = turn
  out.name = `poster-${id}`
  return out
}
