import { useEffect, useMemo, useState } from 'react'
import { geoMercator, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import type { FeatureCollection, Geometry } from 'geojson'
import Tile from './Tile'
import { useInView } from './useInView'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'

// UrbanFlow's gold layer, exported for its own site: average pickups per zone and
// hour on a typical weekday and weekend in January 2024 (2.87M real trips).
type ZoneHours = Record<string, { wd: number[]; we: number[] }>
interface Zone {
  zone_id: number
  zone_name: string
  borough: string
}
interface Data {
  geo: FeatureCollection<Geometry, { id: number }>
  hours: ZoneHours
  names: Map<string, Zone>
  peak: number
}

const label = (h: number) => (h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} am` : `${h - 12} pm`)
// one hue, light to dark, square-root scaled (Midtown is ~100x most of Queens)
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

export default function NycMapTile({ className = '' }: { className?: string }) {
  const { ref, inView, seen } = useInView<HTMLElement>()
  const reduced = usePrefersReducedMotion()
  const [data, setData] = useState<Data | null>(null)
  const [hour, setHour] = useState(18)
  const [day, setDay] = useState<'wd' | 'we'>('wd')
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (!seen || data) return
    const get = (f: string) => fetch(`/demos/urbanflow/${f}`).then((r) => r.json())
    Promise.all([get('zones.topo.json'), get('zone_hours.json'), get('zones.json')]).then(([topo, hours, zones]: [Topology, ZoneHours, Zone[]]) => {
      const key = Object.keys(topo.objects)[0]
      const geo = feature(topo, topo.objects[key] as GeometryCollection<{ id: number }>) as unknown as Data['geo']
      const peak = Math.max(...Object.values(hours).flatMap((z) => [...z.wd, ...z.we]))
      setData({ geo, hours, names: new Map(zones.map((z) => [String(z.zone_id), z])), peak })
    })
  }, [seen, data])

  // the day plays itself while on screen, unless someone is holding the slider
  useEffect(() => {
    if (!inView || reduced || held || !data) return
    const t = window.setInterval(() => setHour((h) => (h + 1) % 24), 1100)
    return () => window.clearInterval(t)
  }, [inView, reduced, held, data])

  const W = 420
  const H = 420
  const paths = useMemo(() => {
    if (!data) return []
    const projection = geoMercator().fitExtent(
      [
        [6, 6],
        [W - 6, H - 6],
      ],
      data.geo,
    )
    const path = geoPath(projection)
    return data.geo.features.map((f) => ({ id: String(f.properties.id), d: path(f) ?? '' }))
  }, [data])

  const top = useMemo(() => {
    if (!data) return null
    let best = ''
    let v = -1
    for (const [id, z] of Object.entries(data.hours)) {
      if (z[day][hour] > v) {
        v = z[day][hour]
        best = id
      }
    }
    return { zone: data.names.get(best), v }
  }, [data, day, hour])

  const city = useMemo(
    () => (data ? Object.values(data.hours).reduce((s, z) => s + z[day][hour], 0) : 0),
    [data, day, hour],
  )

  return (
    <Tile
      rootRef={ref}
      id="urbanflow"
      name="UrbanFlow"
      what="Where New York hails a cab, hour by hour"
      status={data ? 'idle' : 'connecting'}
      statusText={data ? (held || reduced ? 'drag the hour' : 'playing the day') : 'loading'}
      metric={{ value: '2.6%', label: 'of the fact table read by a one-day query' }}
      demo="https://urbanflow-nyc.vercel.app"
      className={className}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-end justify-between gap-3 px-4 pt-3">
          <p className="font-display text-[34px] font-bold leading-none tracking-tight tnum">{label(hour)}</p>
          <div className="flex overflow-hidden rounded-md border border-screen-line text-[12px]">
            {(['wd', 'we'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDay(d)}
                aria-pressed={day === d}
                className={`px-2.5 py-1 ${day === d ? 'bg-screen-text text-screen' : 'text-screen-dim hover:text-screen-text'}`}
              >
                {d === 'wd' ? 'Weekday' : 'Weekend'}
              </button>
            ))}
          </div>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="min-h-0 w-full flex-1" role="img" aria-label={`Pickups by taxi zone at ${label(hour)}`}>
          {data &&
            paths.map((p) => {
              const v = data.hours[p.id]?.[day][hour] ?? 0
              return (
                <path
                  key={p.id}
                  d={p.d}
                  fill={v > 0 ? color(Math.sqrt(v / data.peak)) : '#161b22'}
                  stroke="#07090c"
                  strokeWidth={0.4}
                  style={{ transition: reduced ? undefined : 'fill 0.6s ease' }}
                />
              )
            })}
        </svg>
        <div className="px-4 pb-2">
          <input
            type="range"
            min={0}
            max={23}
            value={hour}
            aria-label="Hour of day"
            onChange={(e) => setHour(Number(e.target.value))}
            onPointerDown={() => setHeld(true)}
            onFocus={() => setHeld(true)}
            className="w-full accent-[#ecb21a]"
          />
          <p className="tnum text-[12px] text-screen-dim">
            {Math.round(city).toLocaleString()} pickups an hour citywide; busiest:{' '}
            <span className="text-screen-text">{top?.zone?.zone_name ?? '…'}</span>
          </p>
        </div>
      </div>
    </Tile>
  )
}
