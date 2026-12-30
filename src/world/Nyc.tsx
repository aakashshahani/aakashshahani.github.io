import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useNycData } from '../live/nyc'
import { latLng } from './geo'
import { nycClock } from './places'
import { nearStation, rig } from './rig'

/**
 * UrbanFlow on the planet: every NYC taxi zone as a spike rising out of the globe at its
 * real location, height tracking average pickups for each hour of a typical January 2024
 * weekday (UrbanFlow's gold layer, 2.87M real trips). A day passes every 16 seconds.
 * Heights are square-root scaled, as on UrbanFlow's own map: Midtown is about 100 times
 * most of Queens.
 */

const SECONDS_PER_DAY = 16
const MAX_H = 0.0075
const RAMP = [[32, 38, 46], [99, 74, 18], [190, 133, 16], [236, 178, 26], [255, 232, 150]].map(([r, g, b]) => new THREE.Color(r / 255, g / 255, b / 255))
const ramp = (t: number, out: THREE.Color) => {
  const x = Math.max(0, Math.min(0.999, t)) * (RAMP.length - 1)
  const i = Math.floor(x)
  return out.copy(RAMP[i]).lerp(RAMP[i + 1], x - i)
}

function nycVisibility() {
  return nearStation(['nyc-in', 'nyc'], 0.8)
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

  // the zone under the pointer (see the hover test in useFrame)

  const { camera, gl } = useThree()
  const hover = useRef<{ index: number; x: number; y: number } | null>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const move = (e: PointerEvent) => { pointer.current = { x: e.clientX, y: e.clientY } }
    const leave = () => { pointer.current = null }
    window.addEventListener('pointermove', move)
    document.addEventListener('pointerleave', leave)
    return () => { window.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave) }
  }, [])
  const ray = useMemo(() => ({ hit: new THREE.Vector3() }), [])

  useFrame((_, dt) => {
    const v = nycVisibility()
    // start fetching one stop before
    if (!load && rig.names.includes('nyc-in') && rig.stationFloat > rig.names.indexOf('nyc-in') - 1) setLoad(true)
    const m = mesh.current
    if (!m) return
    m.visible = v > 0.01 && !!zones
    if (!m.visible || !zones || !data) {
      if (nycClock.hover) nycClock.hover = null
      return
    }
    mat.uniforms.opacity.value = v
    lineMat.opacity = 0.6 * v
    m.count = zones.length // the spare ones would stand as white blocks at the planet's centre
    if (nycClock.playing) nycClock.hour = (nycClock.hour + (dt * 24) / SECONDS_PER_DAY) % 24
    const hour = nycClock.hour
    const h0 = Math.floor(hour), h1 = (h0 + 1) % 24, f = hour - h0
    const value = (id: string) => {
      const row = data.hours[id]?.[nycClock.day]
      return row ? row[h0] * (1 - f) + row[h1] * f : 0
    }

    // hover, only once the camera is down at the city
    hover.current = null
    const p = pointer.current
    if (p && v > 0.6) {
      // test what the visitor sees: each tower as a line on screen from its base to its top,
      // nearest one within 10 px of the pointer
      const r = gl.domElement.getBoundingClientRect()
      const sx = (q: THREE.Vector3) => ({ x: r.left + ((q.x + 1) / 2) * r.width, y: r.top + ((1 - q.y) / 2) * r.height })
      let best = -1, bd = 10 * 10
      zones.forEach((z, i) => {
        const t = Math.sqrt(value(z.id) / data.peak)
        if (t < 0.02) return
        const a = sx(ray.hit.copy(z.base).project(camera))
        const b = sx(ray.hit.copy(z.base).addScaledVector(z.base, MAX_H * t / z.base.length()).project(camera))
        const dx = b.x - a.x, dy = b.y - a.y
        const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        const ex = a.x + dx * k - p.x, ey = a.y + dy * k - p.y
        const d = ex * ex + ey * ey
        if (d < bd) { bd = d; best = i }
      })
      if (best >= 0) hover.current = { index: best, x: p.x, y: p.y }
    }
    if (hover.current) {
      const z = zones[hover.current.index]
      const info = data.names.get(z.id)
      nycClock.hover = { name: info?.zone_name ?? `Zone ${z.id}`, borough: info?.borough ?? '', pickups: value(z.id), x: hover.current.x, y: hover.current.y }
    } else if (nycClock.hover) nycClock.hover = null

    zones.forEach((z, i) => {
      const t = Math.sqrt(value(z.id) / data.peak)
      const hot = hover.current?.index === i
      // quiet zones vanish rather than carpeting the city
      const w = t < 0.02 && !hot ? 0 : hot ? 0.00055 : 0.00032
      tmp.s.set(w, Math.max(MAX_H * t * v, hot ? 0.0015 : 0), w)
      tmp.m.compose(z.base, z.quat, tmp.s)
      m.setMatrixAt(i, tmp.m)
      m.setColorAt(i, hot ? tmp.c.set('#5fe3c8') : ramp(0.15 + 0.85 * t, tmp.c))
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
