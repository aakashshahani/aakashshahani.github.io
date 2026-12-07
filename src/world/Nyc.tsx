import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useNycData } from '../live/nyc'
import { latLng } from './geo'
import { nycClock } from './places'
import { rig } from './rig'

/**
 * UrbanFlow on the planet: every NYC taxi zone as a spike rising out of the globe at its
 * real location, height tracking average pickups for each hour of a typical January 2024
 * weekday (UrbanFlow's gold layer, 2.87M real trips). A day passes every 16 seconds.
 * Heights are square-root scaled, as on UrbanFlow's own map: Midtown is about 100 times
 * most of Queens.
 */

const SECONDS_PER_DAY = 16
const MAX_H = 0.014
const RAMP = [[32, 38, 46], [99, 74, 18], [190, 133, 16], [236, 178, 26], [255, 232, 150]].map(([r, g, b]) => new THREE.Color(r / 255, g / 255, b / 255))
const ramp = (t: number, out: THREE.Color) => {
  const x = Math.max(0, Math.min(0.999, t)) * (RAMP.length - 1)
  const i = Math.floor(x)
  return out.copy(RAMP[i]).lerp(RAMP[i + 1], x - i)
}

function nycVisibility() {
  const i = rig.names.indexOf('nyc')
  if (i < 0) return 0
  return 1 - THREE.MathUtils.smoothstep(Math.abs(rig.stationFloat - i), 0.25, 0.85)
}

export function NycSpikes() {
  const [load, setLoad] = useState(false)
  const data = useNycData(load)
  const mesh = useRef<THREE.InstancedMesh>(null)

  const zones = useMemo(() => {
    if (!data) return null
    return data.geo.features.map((f) => {
      // centroid: mean of the outer ring's points, good enough at this size
      const rings = f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((p) => p[0]) : []
      let lng = 0, lat = 0, n = 0
      for (const ring of rings) for (const [x, y] of ring) { lng += x; lat += y; n++ }
      const base = latLng(lat / n, lng / n, 1.0005)
      const up = base.clone().normalize()
      return { id: String(f.properties.id), base, quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up) }
    })
  }, [data])

  // the zone borders, drawn just above the surface
  const outlines = useMemo(() => {
    if (!data) return null
    const segs: number[] = []
    const a = new THREE.Vector3(), b = new THREE.Vector3()
    for (const f of data.geo.features) {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []
      for (const poly of polys)
        for (const ring of poly)
          for (let i = 1; i < ring.length; i++) {
            latLng(ring[i - 1][1], ring[i - 1][0], 1.0003, a)
            latLng(ring[i][1], ring[i][0], 1.0003, b)
            segs.push(a.x, a.y, a.z, b.x, b.y, b.z)
          }
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(segs, 3))
  }, [data])
  const lineMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#5fe3c8', transparent: true, opacity: 0, depthWrite: false }), [])

  const geom = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), [])
  // flat colour made every tower merge into one mass; a fixed light gives each face its own shade
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { opacity: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vColor;
          varying float vShade;
          void main() {
            vColor = instanceColor;
            vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            vec3 up = normalize((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
            vec3 light = normalize(up + vec3(0.35, 0.25, 0.4));
            vShade = 0.45 + 0.55 * max(dot(n, light), 0.0) + 0.25 * max(dot(n, up), 0.0);
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float opacity;
          varying vec3 vColor;
          varying float vShade;
          void main() { gl_FragColor = vec4(vColor * vShade, opacity); }`,
        transparent: true,
      }),
    [],
  )
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), s: new THREE.Vector3(), c: new THREE.Color() }), [])

  useFrame(({ clock }) => {
    const v = nycVisibility()
    // start fetching once the visitor has scrolled down to the projects
    if (!load && rig.stationFloat > rig.names.indexOf('orbit') - 0.5 && rig.names.includes('orbit')) setLoad(true)
    const m = mesh.current
    if (!m) return
    m.visible = v > 0.01 && !!zones
    if (!m.visible || !zones || !data) return
    mat.uniforms.opacity.value = v
    lineMat.opacity = 0.6 * v
    const hour = (clock.elapsedTime / SECONDS_PER_DAY) * 24 % 24
    nycClock.hour = hour
    const h0 = Math.floor(hour), h1 = (h0 + 1) % 24, f = hour - h0
    zones.forEach((z, i) => {
      const row = data.hours[z.id]?.wd
      const val = row ? row[h0] * (1 - f) + row[h1] * f : 0
      const t = Math.sqrt(val / data.peak)
      // quiet zones vanish rather than carpeting the city
      const w = t < 0.02 ? 0 : 0.00032
      tmp.s.set(w, MAX_H * t * v, w)
      tmp.m.compose(z.base, z.quat, tmp.s)
      m.setMatrixAt(i, tmp.m)
      m.setColorAt(i, ramp(0.15 + 0.85 * t, tmp.c))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })

  return (
    <group>
      {outlines && <lineSegments geometry={outlines} material={lineMat} frustumCulled={false} />}
      <instancedMesh ref={mesh} args={[geom, mat, 265]} frustumCulled={false} visible={false} />
    </group>
  )
}
