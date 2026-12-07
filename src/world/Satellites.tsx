import { useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { projects } from '../data/content'
import { rig } from './rig'
import { labelEls, selection, useHovered, useSelected } from './select'
import { Glyph } from './glyphs'

/**
 * The projects in orbit. Each satellite is a slab showing that project's real output,
 * on an inclined ring around the planet. Grab one and pull: it follows the pointer, and
 * on release a spring brings it back to its moving place in orbit. A tap without a pull
 * opens the project. They only appear once the camera has risen to orbit.
 */

const RING = 1.78
const TILT = THREE.MathUtils.degToRad(17)
const SPIN = 0.035 // radians per second
const GLYPH_SCALE = 1.4
const K = 38 // spring stiffness
const C = 6.5 // damping (a little under critical, so it overshoots once)

const IN_ORBIT = projects

/** Does the line from the camera to p pass through the planet (radius 1 at the origin)? */
function behindEarth(cam: THREE.Vector3, p: THREE.Vector3) {
  const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z
  const len2 = dx * dx + dy * dy + dz * dz
  const t = -(cam.x * dx + cam.y * dy + cam.z * dz) / len2 // closest approach to the centre, along the segment
  if (t <= 0 || t >= 1) return false
  const cx = cam.x + dx * t, cy = cam.y + dy * t, cz = cam.z + dz * t
  return cx * cx + cy * cy + cz * cz < 1
}

function orbitVisibility() {
  const i = rig.names.indexOf('orbit')
  if (i < 0) return 0
  // in from orbit onwards, but out of the way while the camera is down at New York
  // only around the Work section: in as the camera rises to orbit, out before New York, and
  // gone for the sections after it, where they would float over buttons
  const last = rig.names.lastIndexOf('orbit')
  return THREE.MathUtils.smoothstep(rig.stationFloat, i - 0.85, i - 0.1) * (1 - THREE.MathUtils.smoothstep(rig.stationFloat, last + 0.15, last + 0.7))
}

function Satellite({ index, id }: { index: number; id: string }) {
  const { camera } = useThree()
  const group = useRef<THREE.Group>(null)
  const spinner = useRef<THREE.Group>(null)
  const selected = useSelected() === id
  const hovered = useHovered() === id

  const base = (index / IN_ORBIT.length) * Math.PI * 2

  // drag state: offset from the orbit position, its velocity, and the drag plane
  const s = useMemo(
    () => ({
      offset: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      dragging: false,
      moved: 0,
      plane: new THREE.Plane(),
      grabAt: new THREE.Vector3(),
      orbit: new THREE.Vector3(),
      hit: new THREE.Vector3(),
      tmp: new THREE.Vector3(),
    }),
    [],
  )

  useFrame(({ clock }, dt) => {
    const g = group.current
    if (!g) return
    const v = orbitVisibility()
    g.visible = v > 0.01
    if (!g.visible) {
      const el = labelEls.get(id)
      if (el) el.style.opacity = '0'
      return
    }
    const a = base + clock.elapsedTime * SPIN
    const wobble = Math.sin(clock.elapsedTime * 0.7 + index * 1.7) * 0.03
    s.orbit.set(Math.cos(a) * RING, wobble, Math.sin(a) * RING).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT)
    if (!s.dragging) {
      // damped spring back to the moving orbit position
      const step = Math.min(dt, 1 / 30)
      s.vel.addScaledVector(s.offset, -K * step).multiplyScalar(Math.exp(-C * step))
      s.offset.addScaledVector(s.vel, step)
    }
    g.position.copy(s.orbit).add(s.offset)
    // the label sits under the glyph on screen; the planet hides satellites behind it, so their labels hide too
    const el = labelEls.get(id)
    if (el) {
      s.tmp.copy(g.position).project(camera)
      const x = ((s.tmp.x + 1) / 2) * innerWidth, y = ((1 - s.tmp.y) / 2) * innerHeight
      el.style.transform = `translate(${x}px, ${y + 46 * g.scale.x}px) translate(-50%, 0)`
      el.style.opacity = String(behindEarth(camera.position, g.position) || !g.visible ? 0 : v)
    }
    // each glyph sways on its own axis rather than spinning, so flat ones never go edge-on;
    // it also turns to face the viewer, a little more while you point at it
    if (spinner.current) {
      spinner.current.quaternion.copy(camera.quaternion)
      spinner.current.rotateY(Math.sin(clock.elapsedTime * 0.45 + index * 1.3) * (hovered || selected ? 0.9 : 0.55))
      spinner.current.rotateX(Math.sin(clock.elapsedTime * 0.31 + index) * 0.18)
    }
    const grow = (selected ? 1.3 : hovered ? 1.18 : 1) * GLYPH_SCALE
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x || 1, grow * (0.6 + 0.4 * v), 1 - Math.exp(-dt * 10)))
    if (import.meta.env.DEV) {
      // test hook: where each satellite is on screen, in CSS pixels
      const p = g.position.clone().project(camera)
      const w = window as unknown as { __sats?: Record<string, { x: number; y: number; front: boolean }> }
      ;(w.__sats ??= {})[id] = { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight, front: g.position.dot(camera.position) > 0 }
    }
  })

  const down = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    s.dragging = true
    s.moved = 0
    s.vel.set(0, 0, 0)
    // drag in the plane through the satellite that faces the camera
    camera.getWorldDirection(s.tmp)
    s.plane.setFromNormalAndCoplanarPoint(s.tmp, group.current!.position)
    e.ray.intersectPlane(s.plane, s.grabAt)
    s.grabAt.sub(s.offset)
    document.body.style.cursor = 'grabbing'
  }
  const move = (e: ThreeEvent<PointerEvent>) => {
    if (!s.dragging) return
    if (!e.ray.intersectPlane(s.plane, s.hit)) return
    const next = s.hit.sub(s.grabAt)
    if (next.length() > 0.9) next.setLength(0.9) // a leash, so it cannot be thrown off screen
    s.moved += next.distanceTo(s.offset)
    s.offset.copy(next)
  }
  const up = (e: ThreeEvent<PointerEvent>) => {
    if (!s.dragging) return
    ;(e.target as Element).releasePointerCapture?.(e.pointerId)
    s.dragging = false
    document.body.style.cursor = hovered ? 'grab' : ''
    if (s.moved < 0.02) selection.open(id) // a tap, not a pull
  }

  return (
    <group ref={group}>
      <group ref={spinner}>
        <Glyph id={id} />
      </group>
      {/* an invisible ball around the glyph is what you grab */}
      <mesh
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerOver={(e) => { e.stopPropagation(); selection.hover(id) }}
        onPointerOut={() => selection.hover(null)}
      >
        <sphereGeometry args={[0.19, 16, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}

export function Satellites() {
  return (
    <group>
      {IN_ORBIT.map((p, i) => (
        <Satellite key={p.id} index={i} id={p.id} />
      ))}
    </group>
  )
}
