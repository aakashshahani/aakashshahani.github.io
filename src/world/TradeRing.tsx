import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { onTrade } from './trades'
import { rig } from './rig'

/**
 * Bitcoin trading on Coinbase, live, as a ring around the planet. A "tape head" sweeps the
 * ring; each real trade becomes a spark where the head is when it arrives: teal when a
 * buyer crossed the spread, amber when a seller did, bigger for bigger trades, fading
 * over about ten seconds. Hidden while the camera is down among the journey's cities.
 */

const CAP = 600
const RADIUS = 1.3
const SWEEP = 0.22 // radians per second
const TILT = new THREE.Euler(THREE.MathUtils.degToRad(-23), 0, THREE.MathUtils.degToRad(8))

function ringVisibility() {
  const f = rig.stationFloat
  // full at the opening, gone while flying between cities (stations 1-3), back from orbit on
  if (f <= 1) return 1 - THREE.MathUtils.smoothstep(f, 0.35, 0.9)
  const orbit = rig.names.indexOf('orbit')
  return orbit < 0 ? 0 : THREE.MathUtils.smoothstep(f, orbit - 0.6, orbit)
}

export function TradeRing() {
  const { geom, mat } = useMemo(() => {
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAP * 3), 3)) // unused, required
    geom.setAttribute('angle', new THREE.BufferAttribute(new Float32Array(CAP), 1))
    geom.setAttribute('born', new THREE.BufferAttribute(new Float32Array(CAP).fill(-1e6), 1))
    geom.setAttribute('mag', new THREE.BufferAttribute(new Float32Array(CAP), 1))
    geom.setAttribute('buy', new THREE.BufferAttribute(new Float32Array(CAP), 1))
    geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(), RADIUS + 0.2)
    const mat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, vis: { value: 1 }, radius: { value: RADIUS }, scale: { value: window.innerHeight / 2 } },
      vertexShader: /* glsl */ `
        attribute float angle; attribute float born; attribute float mag; attribute float buy;
        uniform float time; uniform float radius; uniform float scale;
        varying float vA; varying float vBuy;
        void main() {
          float age = time - born;
          vA = exp(-age / 8.0);
          vBuy = buy;
          float r = radius + age * 0.006; // sparks drift outward a little as they fade
          vec4 mv = modelViewMatrix * vec4(r * cos(angle), 0.0, r * sin(angle), 1.0);
          gl_PointSize = (0.035 + 0.08 * mag) * (0.55 + 0.45 * vA) * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float vis; varying float vA; varying float vBuy;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          vec3 c = mix(vec3(1.0, 0.70, 0.36), vec3(0.37, 0.89, 0.78), vBuy);
          gl_FragColor = vec4(c, vis * vA * pow(1.0 - d * 2.0, 1.4));
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    return { geom, mat }
  }, [])

  // a faint guide circle so the ring reads even between trades
  const guide = useMemo(() => {
    const pts = Array.from({ length: 257 }, (_, i) => {
      const a = (i / 256) * Math.PI * 2
      return new THREE.Vector3(RADIUS * Math.cos(a), 0, RADIUS * Math.sin(a))
    })
    return new THREE.BufferGeometry().setFromPoints(pts)
  }, [])
  const guideMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#8fb4ff', transparent: true, opacity: 0.12, depthWrite: false }), [])

  useEffect(() => {
    let next = 0
    return onTrade((t) => {
      const now = performance.now() / 1000
      const i = next++ % CAP
      ;(geom.attributes.angle.array as Float32Array)[i] = now * SWEEP + (Math.random() - 0.5) * 0.05
      ;(geom.attributes.born.array as Float32Array)[i] = now
      ;(geom.attributes.mag.array as Float32Array)[i] = Math.min(1, Math.log10(1 + t.size * 200) / 3)
      ;(geom.attributes.buy.array as Float32Array)[i] = t.buy ? 1 : 0
      for (const k of ['angle', 'born', 'mag', 'buy']) geom.attributes[k].needsUpdate = true
    })
  }, [geom])

  useFrame(() => {
    const v = ringVisibility()
    mat.uniforms.time.value = performance.now() / 1000
    mat.uniforms.vis.value = v
    guideMat.opacity = 0.12 * v
  })

  return (
    <group rotation={TILT}>
      <points geometry={geom} material={mat} frustumCulled={false} />
      <lineLoop geometry={guide} material={guideMat} />
    </group>
  )
}
