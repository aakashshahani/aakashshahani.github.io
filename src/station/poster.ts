import * as THREE from 'three'
import { projects } from '../data/content'

/** A printed board for one of the projects, in a place that otherwise says nothing about him: its picture, its name and
 * its one line, all as content.ts has them. Each place hangs its own; pressing it (StationHome.tsx) opens the card. */
export const POSTERS = {
  market: { id: 'fraudguard', at: [-12.6, 2.36, -0.8], turn: -Math.PI / 2, wide: 1.05, legs: false, stand: [-13.8, -0.8] },
  court: { id: 'newsrec', at: [5.4, 2.5, -10.85], turn: 0, wide: 3.0, legs: true, stand: [4.6, -7.4] },
  races: { id: 'pokersim', at: [4.4, 1.9, -3.6], turn: -0.25, wide: 1.9, legs: true, stand: [3.6, -2.2] },
  peak: { id: 'highwater', at: [-2.25, 1.75, -4.1], turn: 0.25, wide: 1.35, legs: true, stand: [-1.9, -2.5] },
} as const

const W = 768, H = 672
export function poster(where: keyof typeof POSTERS) {
  if (typeof document === 'undefined') return new THREE.Group() // the tests build these places with no page
  const { id, at, turn, wide, legs } = POSTERS[where], p = projects.find((q) => q.id === id)!, tall = (wide * H) / W
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!, tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  const draw = (pic?: HTMLImageElement) => {
    g.fillStyle = '#12161b'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#c9a24a'; g.fillRect(0, 0, W, 8); g.fillRect(0, H - 8, W, 8)
    if (pic) g.drawImage(pic, 24, 30, 720, 405)
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    g.fillStyle = '#fff'; g.font = '700 76px "StationSans", sans-serif'; g.fillText(p.name, 24, 515, W - 48)
    g.fillStyle = '#cfd6dc'; g.font = '500 36px "StationSans", sans-serif'
    let line = '', y = 570
    for (const word of p.tagline.split(' ')) {
      if (line && g.measureText(`${line} ${word}`).width > W - 48) { g.fillText(line, 24, y); line = word; y += 46 } else line = line ? `${line} ${word}` : word
    }
    g.fillText(line, 24, y)
    tex.needsUpdate = true
  }
  draw()
  const pic = new Image(); pic.onload = () => draw(pic); pic.src = `/station/live/${id}.webp`
  const out = new THREE.Group(), dark = new THREE.MeshBasicMaterial({ color: '#191c20' })
  const face = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({ map: tex, color: '#c4c4c4' }))
  face.position.z = 0.031
  out.add(face, new THREE.Mesh(new THREE.BoxGeometry(wide + 0.08, tall + 0.08, 0.06), dark))
  const foot = at[1] - tall / 2
  if (legs) for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, foot, 8), dark); leg.position.set(s * wide * 0.38, -tall / 2 - foot / 2, -0.01); out.add(leg) }
  else for (const s of [-1, 1]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), dark); rod.position.set(s * wide * 0.4, tall / 2 + 0.28, 0); out.add(rod) } // hung from the wires overhead
  out.position.set(at[0], at[1], at[2]); out.rotation.y = turn
  out.name = `poster-${id}`
  return out
}
