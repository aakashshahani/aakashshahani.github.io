import * as THREE from 'three'
import { projects } from '../data/content'

/** Wishing lanterns by the foot of the steps to the Big Buddha, as temples here hang them with a name on each: one for a
 * project, the name and nothing else. They hang from bamboo at the balustrade, above any head, well short of the statue,
 * and pressing one opens its card. `y` is the middle of the lantern; how high the steps are there is in the test. */
export const LANTERNS = (['tickforge', 'highwater', 'splatforge', 'scholarlens', 'pokersim', 'urbanflow'] as const).map((id, i) => {
  const z = [17, 14.5, 12][i >> 1], step = (21 - z) * (4.5 / 15.3) // the lower flight climbs 4.5 m in 15.3
  return { id, name: projects.find((p) => p.id === id)!.name, x: (i % 2 ? 1 : -1) * [1.9, 2.3, 2.6][i >> 1], y: step + [2.45, 3.55, 4.75][i >> 1], z, step, r: 0.5 }
})

function paper(name: string) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 200
  const g = c.getContext('2d')!, tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8
  const draw = () => {
    const warm = g.createLinearGradient(0, 0, 0, 200); warm.addColorStop(0, '#e9a95c'); warm.addColorStop(0.5, '#ffe3ae'); warm.addColorStop(1, '#e9a95c')
    g.fillStyle = warm; g.fillRect(0, 0, 1024, 200)
    g.fillStyle = 'rgb(150 70 30 / .35)'; for (let x = 0; x < 1024; x += 64) g.fillRect(x, 0, 3, 200) // the ribs
    g.fillStyle = '#9d1f1a'; g.fillRect(0, 0, 1024, 14); g.fillRect(0, 186, 1024, 14)
    g.fillStyle = '#5a130c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 96px "StationSans", sans-serif'; g.fillText(name, 512, 104, 245) // no wider, or its ends go round the curve
    tex.needsUpdate = true
  }
  draw(); document.fonts.load('700 96px StationSans').then(draw, () => {})
  return tex
}

export function lanterns() {
  const out = new THREE.Group()
  if (typeof document === 'undefined') return out // the tests build this place with no page
  const cane = new THREE.MeshBasicMaterial({ color: '#4a3420' }), red = new THREE.MeshBasicMaterial({ color: '#7d1c17' })
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); out.add(o); return o }
  const body = new THREE.CylinderGeometry(0.4, 0.4, 0.5, 32, 1, true, -Math.PI, Math.PI * 2), cap = new THREE.CylinderGeometry(0.3, 0.43, 0.09, 32)
  const under = cap.clone().rotateX(Math.PI), rod = new THREE.CylinderGeometry(0.025, 0.035, 1, 8), tassel = new THREE.CylinderGeometry(0.02, 0.07, 0.24, 8)
  for (const { name, x, y, z, step } of LANTERNS) {
    add(body, new THREE.MeshBasicMaterial({ map: paper(name), color: '#d8d8d8' }), x, y, z).rotation.y = -Math.sign(x) * 0.19 // towards whoever comes up the middle
    add(cap, red, x, y + 0.29, z); add(under, red, x, y - 0.29, z); add(tassel, red, x, y - 0.45, z)
    const side = Math.sign(x) * 4.2, top = y + 0.62 // each pair hangs higher than the one before, or they hide each other
    add(rod, cane, side, (step + top) / 2, z).scale.y = top - step // the pole at the balustrade
    add(rod, cane, (side + x) / 2, top, z).rotation.z = Math.PI / 2; out.children.at(-1)!.scale.y = Math.abs(side - x) + 0.06
    add(rod, cane, x, top - 0.14, z).scale.set(0.3, 0.28, 0.3)
  }
  return out
}
