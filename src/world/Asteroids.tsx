import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { grabHover, startDrag } from './drag'
import { nearStation, sunDirection } from './rig'

/**
 * A few rocks drifting around the planet, lit by the sun from where it really is right now,
 * so each one has a day side and a night side like the Earth. Grab one, pull it and let go:
 * it flies off with the speed you gave it, then a spring brings it back to its path.
 */

const ROCKS = [
  { r: 2.35, incl: 0.5, node: 0.4, speed: 0.05, phase: 0.3, size: 0.05, seed: 1 },
  { r: 2.7, incl: -0.35, node: 2.1, speed: 0.035, phase: 2.2, size: 0.075, seed: 2 },
  { r: 2.5, incl: 0.9, node: 4.0, speed: -0.042, phase: 4.1, size: 0.04, seed: 3 },
  { r: 3.0, incl: 0.2, node: 1.2, speed: 0.028, phase: 5.3, size: 0.09, seed: 4 },
  { r: 2.2, incl: -0.75, node: 5.2, speed: -0.055, phase: 1.4, size: 0.035, seed: 5 },
  { r: 2.85, incl: 0.65, node: 3.1, speed: 0.032, phase: 3.3, size: 0.06, seed: 6 },
]

const K = 9 // spring back to the path
const C = 1.6 // light damping, so a fling travels before it turns around
const LEASH = 1.6

/** A lumpy rock: an icosphere pushed in and out by a few fixed waves. Flat faces, like cut stone. */
function rockGeometry(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 2)
  const p = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    const n =
      0.18 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 - seed * 0.7) +
      0.1 * Math.sin(v.z * 5.3 + seed * 1.9) +
      0.06 * Math.cos((v.x + v.y) * 7.1 + seed * 3.1)
    // squash each rock a little differently so they are not all balls
    v.multiplyScalar(1 + n).multiply(new THREE.Vector3(1 + 0.25 * Math.sin(seed), 1 - 0.2 * Math.cos(seed * 2), 1))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

const visibility = () => Math.max(nearStation(['hero', 'orbit'], 0.6), nearStation(['exp', 'contact'], 0.6))

function Rock({ rock, mat }: { rock: (typeof ROCKS)[number]; mat: THREE.Material }) {
  const geom = useMemo(() => rockGeometry(rock.seed), [rock.seed])
  const group = useRef<THREE.Group>(null)
  const { camera, gl } = useThree()
  const s = useMemo(
    () => ({
      offset: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      held: false,
      plane: new THREE.Plane(),
      grabAt: new THREE.Vector3(),
      path: new THREE.Vector3(),
      hit: new THREE.Vector3(),
      prev: new THREE.Vector3(),
      tmp: new THREE.Vector3(),
      ray: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      spin: new THREE.Vector3(0.3 + rock.seed * 0.07, 0.2, 0.1),
    }),
    [rock.seed],
  )
  const tilt = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(rock.incl, rock.node, 0)), [rock])

  useFrame(({ clock }, dt) => {
    const g = group.current
    if (!g) return
    const v = visibility()
    g.visible = v > 0.01
    if (!g.visible) return
    const a = rock.phase + clock.elapsedTime * rock.speed
    s.path.set(Math.cos(a) * rock.r, 0, Math.sin(a) * rock.r).applyQuaternion(tilt)
    const step = Math.min(dt, 1 / 30)
    if (!s.held) {
      s.vel.addScaledVector(s.offset, -K * step).multiplyScalar(Math.exp(-C * step))
      s.offset.addScaledVector(s.vel, step)
    }
    g.position.copy(s.path).add(s.offset)
    // tumble, faster for a moment after a throw
    const boost = 1 + Math.min(6, s.vel.length() * 2)
    g.rotation.x += s.spin.x * step * boost
    g.rotation.y += s.spin.y * step * boost
    // one passing right by the camera would fill the screen, so it shrinks away as it comes close
    g.scale.setScalar(rock.size * v * THREE.MathUtils.smoothstep(g.position.distanceTo(camera.position), 0.9, 1.7))
  })

  const pointerRay = (x: number, y: number) => {
    const r = gl.domElement.getBoundingClientRect()
    s.ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1)
    s.ray.setFromCamera(s.ndc, camera)
    return s.ray.ray
  }

  const down = (e: Parameters<typeof startDrag>[0]) => {
    if (!group.current?.visible) return
    s.held = true
    s.vel.set(0, 0, 0)
    camera.getWorldDirection(s.tmp)
    s.plane.setFromNormalAndCoplanarPoint(s.tmp, group.current.position)
    e.ray.intersectPlane(s.plane, s.grabAt)
    s.grabAt.sub(s.offset)
    s.prev.copy(s.offset)
    startDrag(e, {
      move: (ev, dtSec) => {
        if (!pointerRay(ev.clientX, ev.clientY).intersectPlane(s.plane, s.hit)) return
        const next = s.hit.sub(s.grabAt)
        if (next.length() > LEASH) next.setLength(LEASH)
        s.offset.copy(next)
        // the throw: how fast it was moving over the last few moves
        s.vel.lerp(s.tmp.copy(s.offset).sub(s.prev).divideScalar(dtSec), 0.5)
        s.prev.copy(s.offset)
      },
      end: () => {
        s.held = false
        if (s.vel.length() > 6) s.vel.setLength(6)
      },
    })
  }

  // the rock is small, so the thing you grab is a ball a couple of times its size
  const hit = Math.max(2.2, 0.09 / rock.size)
  return (
    <group ref={group}>
      <mesh geometry={geom} material={mat} />
      <mesh scale={hit} onPointerDown={down} {...grabHover(() => visibility() > 0.5)}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}

export function Asteroids() {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9a9088', roughness: 0.95, metalness: 0, flatShading: true }), [])
  const sun = useMemo(() => sunDirection.clone().multiplyScalar(10), [])
  return (
    <group>
      {/* the sun, for the rocks and the laptop; the planet's own shader does its lighting */}
      <directionalLight position={sun} intensity={2.6} color="#fff4e6" />
      {/* a little earthshine so the night side of a rock is dark, not missing */}
      <hemisphereLight args={['#8fb4ff', '#0b0f18', 0.18]} />
      {ROCKS.map((r) => (
        <Rock key={r.seed} rock={r} mat={mat} />
      ))}
    </group>
  )
}
