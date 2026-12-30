import { Suspense, useEffect, useMemo, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Earth } from './Earth'
import { Journey } from './Journey'
import { Satellites } from './Satellites'
import { TradeRing } from './TradeRing'
import { NycSpikes } from './Nyc'
import { Spin } from './Spin'
import { Laptop } from './Laptop'
import { Pin } from './Pin'
import { cameraAt, measureStations, rig, sunDirection, turnHero, updateStationFloat } from './rig'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'

/**
 * The one canvas behind the whole home page. Fixed to the viewport; the HTML scrolls
 * over it and the camera follows the scroll (rig.ts).
 */

const SUN = sunDirection.clone().multiplyScalar(10)

function Stars({ count }: { count: number }) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    const size = new Float32Array(count)
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < count; i++) {
      const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = 60 + rnd() * 40
      const s = Math.sqrt(1 - u * u)
      pos.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3)
      size[i] = rnd() < 0.04 ? 2.6 : 0.6 + rnd() * 1.3
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('size', new THREE.BufferAttribute(size, 1))
    return g
  }, [count])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { dpr: { value: Math.min(2, window.devicePixelRatio || 1) } },
        vertexShader: /* glsl */ `attribute float size; uniform float dpr; varying float vA;
          void main(){ vA = clamp(size / 2.6, 0.35, 1.0); gl_PointSize = size * dpr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(0.85,0.9,1.0), vA * (1.0 - d * 2.0)); }`,
        transparent: true,
        depthWrite: false,
      }),
    [],
  )
  return <points geometry={geom} material={mat} />
}

function CameraRig({ calm }: { calm: boolean }) {
  const { camera, size } = useThree()
  const target = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])
  const look = useMemo(() => new THREE.Vector3(), [])
  const shift = useMemo(() => ({ x: 0, y: 0 }), [])
  useFrame((_, dt) => {
    turnHero(Math.min(dt, 1 / 20), calm)
    const s = cameraAt(target, lookTarget)
    // ease toward the scroll target so wheel steps glide
    const k = 1 - Math.exp(-dt * 6)
    camera.position.lerp(target, k)
    look.lerp(lookTarget, k)
    camera.lookAt(look)
    shift.x += (s.shiftX - shift.x) * k
    shift.y += (s.shiftY - shift.y) * k
    const cam = camera as THREE.PerspectiveCamera
    // move the planet on screen without moving the camera: an offset projection window
    cam.setViewOffset(size.width, size.height, -shift.x * size.width, shift.y * size.height, size.width, size.height)
  })
  return null
}

export default function World() {
  const calm = usePrefersReducedMotion()
  // nothing is drawn while the written part of the page hides the whole planet
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const follow = () => {
      updateStationFloat()
      const c = document.querySelector('[data-cover]')?.getBoundingClientRect()
      setHidden(!!c && c.top <= 0 && c.bottom >= window.innerHeight)
    }
    const measure = () => { measureStations(); follow() }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', measure)
    }
  }, [])
  const small = typeof window !== 'undefined' && (window.innerWidth < 760 || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true)
  return (
    <div className="fixed inset-0 -z-0" aria-hidden="true">
      <Canvas
        frameloop={hidden ? 'never' : 'always'}
        dpr={[1, small ? 1.5 : 2]}
        camera={{ fov: 34, near: 0.004, far: 300, position: [0, 0, 3] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => { gl.setClearColor('#03050a'); rig.narrow = small }}
      >
        <Stars count={small ? 1400 : 2600} />
        <Spin>
          <Suspense fallback={null}>
            <Earth sunDir={sunDirection} small={small} />
          </Suspense>
          <Journey />
          <NycSpikes />
          <Laptop />
          <Pin />
        </Spin>
        <TradeRing />
        {/* the sun, for the laptop; the planet's own shader does its lighting. And a little earthshine */}
        <directionalLight position={SUN} intensity={2.6} color="#fff4e6" />
        <hemisphereLight args={['#8fb4ff', '#0b0f18', 0.18]} />
        <Suspense fallback={null}>
          <Satellites />
        </Suspense>
        <CameraRig calm={calm} />
      </Canvas>
    </div>
  )
}
