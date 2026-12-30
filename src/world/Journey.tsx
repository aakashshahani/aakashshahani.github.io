import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { arcPoints, CITIES, latLng } from './geo'
import { nearStation, rig, stationIndex } from './rig'

/**
 * Hong Kong -> Hyderabad -> Tampa. Each arc draws itself as the page scrolls toward the
 * next city, and a small light flies the leg at the same pace, so scrolling is flying.
 * Cities are a dot and a slow pulse ring that face outward from the globe.
 */

const AMBER = new THREE.Color('#ffb35c')
const TEAL = new THREE.Color('#5fe3c8')

function Leg({ from, to, leg }: { from: (typeof CITIES)[number]; to: (typeof CITIES)[number]; leg: number }) {
  const { geom, curve } = useMemo(() => {
    const pts = arcPoints(from, to, 0.22, 128)
    const curve = new THREE.CatmullRomCurve3(pts)
    const geom = new THREE.TubeGeometry(curve, 256, 0.0035, 8, false)
    return { geom, curve }
  }, [from, to])
  const mat = useRef<THREE.ShaderMaterial>(null)
  const dart = useRef<THREE.Mesh>(null)
  const shader = useMemo(
    () => ({
      uniforms: { drawn: { value: 0 }, color: { value: TEAL }, fade: { value: 1 } },
      vertexShader: /* glsl */ `varying float vS; void main(){ vS = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float drawn; uniform vec3 color; uniform float fade; varying float vS;
        void main(){
          if (vS > drawn) discard;
          float head = smoothstep(drawn - 0.25, drawn, vS);
          gl_FragColor = vec4(color * (0.55 + 0.9 * head), 0.85 * fade);
        }`,
      transparent: true,
      depthWrite: false,
    }),
    [],
  )
  const tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    // leg 0 flies from the Hong Kong stop to the Hyderabad stop, leg 1 from there to Tampa;
    // before the journey starts the arcs are not drawn at all
    const hk = stationIndex('hk')
    const t = hk < 0 ? 0 : THREE.MathUtils.clamp(rig.stationFloat - (hk + leg), 0, 1)
    const drawn = hk >= 0 && rig.stationFloat >= hk + leg + 1 ? 1 : t
    if (mat.current) {
      mat.current.uniforms.drawn.value = drawn
      // the arcs step aside for the close-up over New York
      mat.current.uniforms.fade.value = 1 - nearStation(['nyc-in', 'nyc'], 0.9)
    }
    if (dart.current) {
      dart.current.visible = t > 0.001 && t < 0.999
      curve.getPointAt(Math.min(0.999, t), tmp)
      dart.current.position.copy(tmp)
    }
  })
  return (
    <group>
      <mesh geometry={geom}>
        <shaderMaterial ref={mat} args={[shader]} />
      </mesh>
      <mesh ref={dart}>
        <sphereGeometry args={[0.012, 16, 12]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  )
}

function City({ city }: { city: (typeof CITIES)[number] }) {
  const pos = useMemo(() => latLng(city.lat, city.lng, 1.002), [city])
  const quat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), pos.clone().normalize()), [pos])
  const ring = useRef<THREE.Mesh>(null)
  const dot = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ring.current) return
    const k = (clock.elapsedTime * 0.45 + city.lng / 360) % 1
    ring.current.scale.setScalar(1 + k * 3.5)
    ;(ring.current.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k)
    if (dot.current) dot.current.visible = nearStation(['hk', 'hyd', 'tpa', 'desk'], 0.8) > 0.05 // the opening marks its own places
  })
  return (
    <group ref={dot} position={pos} quaternion={quat}>
      <mesh>
        <circleGeometry args={[0.009, 24]} />
        <meshBasicMaterial color={AMBER} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[0.011, 0.014, 40]} />
        <meshBasicMaterial color={AMBER} transparent depthWrite={false} />
      </mesh>
    </group>
  )
}

export function Journey() {
  return (
    <group>
      <Leg from={CITIES[0]} to={CITIES[1]} leg={0} />
      <Leg from={CITIES[1]} to={CITIES[2]} leg={1} />
      {CITIES.map((c) => (
        <City key={c.id} city={c} />
      ))}
    </group>
  )
}
