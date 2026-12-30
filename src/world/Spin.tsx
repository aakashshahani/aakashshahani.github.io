import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { grabHover, startDrag } from './drag'
import { nearStation } from './rig'

/**
 * Lets you grab the planet and spin it. Everything stuck to the surface (cities, arcs, the
 * New York towers) turns with it; the sun stays put, so the night side moves across the
 * continents as you spin. On release it coasts, then a spring brings it back to the real
 * orientation, since the page's camera stops are set against the true map.
 *
 * Mouse only, and only from the far views: on a phone a drag over the planet has to scroll
 * the page, and in the close-ups a spin would just throw the city you came to see away.
 */

const K = 5 // spring back to true north
const C = 2.2 // damping
const PER_PX = 0.006 // radians of spin per pixel dragged

const farView = () => Math.max(...['hero', 'orbit', 'contact'].map((s) => nearStation(s, 0.5))) > 0.5

export function Spin({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null)
  const { camera } = useThree()
  // the spin as a rotation vector (axis times angle) and its angular velocity
  const s = useMemo(
    () => ({ r: new THREE.Vector3(), w: new THREE.Vector3(), held: false, up: new THREE.Vector3(), right: new THREE.Vector3(), d: new THREE.Vector3(), x: 0, y: 0 }),
    [],
  )

  useFrame((_, dt) => {
    const step = Math.min(dt, 1 / 30)
    if (!s.held) {
      s.w.addScaledVector(s.r, -K * step).multiplyScalar(Math.exp(-C * step))
      s.r.addScaledVector(s.w, step)
    }
    const g = group.current
    if (!g) return
    const angle = s.r.length()
    if (angle < 1e-6) g.quaternion.identity()
    else g.quaternion.setFromAxisAngle(s.d.copy(s.r).divideScalar(angle), angle)
  })

  const down = (e: Parameters<typeof startDrag>[0]) => {
    if (e.pointerType !== 'mouse' || !farView()) return
    s.held = true
    s.x = e.clientX
    s.y = e.clientY
    s.w.set(0, 0, 0)
    startDrag(e, {
      move: (ev, dtSec) => {
        const dx = ev.clientX - s.x, dy = ev.clientY - s.y
        s.x = ev.clientX
        s.y = ev.clientY
        // drag right turns the near side right: about the camera's up axis; drag down tips it toward you
        s.up.setFromMatrixColumn(camera.matrixWorld, 1)
        s.right.setFromMatrixColumn(camera.matrixWorld, 0)
        s.d.copy(s.up).multiplyScalar(dx * PER_PX).addScaledVector(s.right, dy * PER_PX)
        s.r.add(s.d)
        if (s.r.length() > 2.8) s.r.setLength(2.8)
        // the spin you let go with, smoothed over the last few moves
        s.w.lerp(s.d.divideScalar(dtSec), 0.5)
      },
      end: () => {
        s.held = false
        if (s.w.length() > 9) s.w.setLength(9)
      },
    })
  }

  return (
    <group ref={group}>
      {children}
      {/* the grab target: a ball the size of the planet */}
      <mesh onPointerDown={down} {...grabHover(farView)}>
        <sphereGeometry args={[1, 32, 24]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}
