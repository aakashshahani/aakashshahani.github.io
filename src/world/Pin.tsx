import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FILM, film, pin } from './film'
import { latLng } from './geo'

/** Finds the film's place on the screen. It sits inside Spin, so it stays on its city while the planet is being turned. */
export function Pin() {
  const { camera, size } = useThree()
  const spot = useRef<THREE.Group>(null)
  const v = useMemo(() => ({ at: new THREE.Vector3(), out: new THREE.Vector3() }), [])
  useFrame(() => {
    const g = spot.current
    if (!g) return
    const s = FILM[film.get()]
    latLng(s.lat, s.lng, 1, g.position)
    g.getWorldPosition(v.at)
    // how squarely it faces the camera: 1 straight on, 0 at the edge of the planet
    const facing = v.out.copy(camera.position).sub(v.at).normalize().dot(v.at)
    v.at.project(camera)
    pin.x = ((v.at.x + 1) / 2) * size.width
    pin.y = ((1 - v.at.y) / 2) * size.height
    pin.seen = THREE.MathUtils.smoothstep(facing, 0.1, 0.35)
  })
  return <group ref={spot} />
}
