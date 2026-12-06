import { useEffect, useMemo, useState } from 'react'
import { geoMercator, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import type { FeatureCollection, Geometry } from 'geojson'

// UrbanFlow's gold layer, exported for its own site: average pickups per zone and
// hour on a typical weekday and weekend in January 2024 (2.87M real trips).
type ZoneHours = Record<string, { wd: number[]; we: number[] }>
interface Zone {
  zone_id: number
  zone_name: string
  borough: string
}
export interface NycData {
  geo: FeatureCollection<Geometry, { id: number }>
  hours: ZoneHours
  names: Map<string, Zone>
  peak: number
}
export type Day = 'wd' | 'we'

export const hourLabel = (h: number) =>
  h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} am` : `${h - 12} pm`

// one hue, dark to bright, square-root scaled (Midtown is ~100x most of Queens)
const RAMP = [
  [32, 38, 46],
  [99, 74, 18],
  [190, 133, 16],
  [236, 178, 26],
  [255, 232, 150],
]
function color(t: number) {
  const x = Math.max(0, Math.min(0.999, t)) * (RAMP.length - 1)
  const i = Math.floor(x)
  const f = x - i
  return `rgb(${RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * f)).join(',')})`
}

/** Fetches the map and the hourly counts once `load` turns true. */
export function useNycData(load: boolean) {
  const [data, setData] = useState<NycData | null>(null)
  useEffect(() => {
    if (!load || data) return
    const get = (f: string) => fetch(`/demos/urbanflow/${f}`).then((r) => r.json())
    Promise.all([get('zones.topo.json'), get('zone_hours.json'), get('zones.json')]).then(
      ([topo, hours, zones]: [Topology, ZoneHours, Zone[]]) => {
        const key = Object.keys(topo.objects)[0]
        const geo = feature(topo, topo.objects[key] as GeometryCollection<{ id: number }>) as unknown as NycData['geo']
        const peak = Math.max(...Object.values(hours).flatMap((z) => [...z.wd, ...z.we]))
        setData({ geo, hours, names: new Map(zones.map((z) => [String(z.zone_id), z])), peak })
      },
    )
  }, [load, data])
  return data
}

/** Busiest zone and the citywide total for one hour. */
export function useHourStats(data: NycData | null, day: Day, hour: number) {
  return useMemo(() => {
    if (!data) return { busiest: null as Zone | null, city: 0 }
    let best = ''
    let v = -1
    let city = 0
    for (const [id, z] of Object.entries(data.hours)) {
      city += z[day][hour]
      if (z[day][hour] > v) {
        v = z[day][hour]
        best = id
      }
    }
    return { busiest: data.names.get(best) ?? null, city }
  }, [data, day, hour])
}

/** The choropleth: 263 taxi zones coloured by pickups at one hour. */
export function NycMap({
  data,
  day,
  hour,
  reduced,
  className = '',
  size = 420,
  stroke = '#07090c',
}: {
  data: NycData | null
  day: Day
  hour: number
  reduced: boolean
  className?: string
  size?: number
  stroke?: string
}) {
  const paths = useMemo(() => {
    if (!data) return []
    const path = geoPath(
      geoMercator().fitExtent(
        [
          [6, 6],
          [size - 6, size - 6],
        ],
        data.geo,
      ),
    )
    return data.geo.features.map((f) => ({ id: String(f.properties.id), d: path(f) ?? '' }))
  }, [data, size])

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      role="img"
      aria-label={`New York taxi pickups by zone at ${hourLabel(hour)}`}
    >
      {data &&
        paths.map((p) => {
          const v = data.hours[p.id]?.[day][hour] ?? 0
          return (
            <path
              key={p.id}
              d={p.d}
              fill={v > 0 ? color(Math.sqrt(v / data.peak)) : '#161b22'}
              stroke={stroke}
              strokeWidth={0.4}
              style={{ transition: reduced ? undefined : 'fill 0.6s ease' }}
            />
          )
        })}
    </svg>
  )
}
