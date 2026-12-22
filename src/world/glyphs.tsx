import { useEffect, useMemo, useState, type ReactElement } from 'react'
import * as THREE from 'three'

/**
 * One small glowing object per project, drawn in the planet's light (teal, amber, white)
 * and built from that project's own data where the data is on this site:
 *   proteinbind  the real AlphaFold backbone, coloured by the model's binding predictions
 *   newsrec      600 of the real article embeddings, squashed to 3D
 *   urbanflow    the 64 busiest taxi zones as towers, by their real trip counts
 *   fraudguard   the real precision-recall curve on the validation set
 *   highwater    the surge at one tide gauge in Hurricane Helene, measured and modelled
 *   splatforge   a frame of the real fly-through, as soft splats
 * The others (order book, candles, cards, citation graph) are drawings of what the project
 * shows, not data. Every glyph fits in a ball of radius about 0.17.
 */

const TEAL = new THREE.Color('#5fe3c8')
const AMBER = new THREE.Color('#ffb35c')
const WHITE = new THREE.Color('#eef3ff')

// soft round points, additive, sized in world units
const pointsMat = (size: number) =>
  new THREE.ShaderMaterial({
    uniforms: { size: { value: size }, scale: { value: window.innerHeight / 2 } },
    vertexShader: /* glsl */ `
      attribute vec3 color; varying vec3 vC; uniform float size; uniform float scale;
      void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vC, pow(1.0 - d * 2.0, 1.6)); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

const lineMat = (color: THREE.Color, opacity = 0.9) =>
  new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })

function Points({ positions, colors, size }: { positions: Float32Array; colors: Float32Array; size: number }) {
  const { geom, mat } = useMemo(() => {
    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return { geom, mat: pointsMat(size) }
  }, [positions, colors, size])
  return <points geometry={geom} material={mat} />
}

function Lines({ segments, color, opacity }: { segments: number[]; color: THREE.Color; opacity?: number }) {
  const geom = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(segments, 3)), [segments])
  const mat = useMemo(() => lineMat(color, opacity), [color, opacity])
  return <lineSegments geometry={geom} material={mat} />
}

// solid by default: additive bars that overlap (the skyline) wash out to white
function Bar({ x, y, z, w, h, d, color, opacity = 0.85, glow = false }: { x: number; y: number; z: number; w: number; h: number; d: number; color: THREE.Color; opacity?: number; glow?: boolean }) {
  return (
    <mesh position={[x, y, z]}>
      <boxGeometry args={[w, h, d]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} blending={glow ? THREE.AdditiveBlending : THREE.NormalBlending} depthWrite={!glow} />
    </mesh>
  )
}

// seeded random, so the drawn glyphs look the same on every visit
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
}

/* ---- drawings ----------------------------------------------------------- */

function OrderBook() {
  // a depth ladder: bids in teal to the left, asks in amber to the right, best prices in the middle
  const bars = useMemo(() => {
    const r = rng(11)
    const out: ReactElement[] = []
    let cumB = 0, cumA = 0
    for (let i = 0; i < 12; i++) {
      cumB += 0.4 + r() * 0.9
      cumA += 0.4 + r() * 0.9
      const y = (i - 5.5) * 0.024
      out.push(<Bar key={'b' + i} x={-0.01 - cumB * 0.012} y={-y} z={0} w={cumB * 0.024} h={0.018} d={0.03} color={TEAL} opacity={0.75} />)
      out.push(<Bar key={'a' + i} x={0.01 + cumA * 0.012} y={y} z={0} w={cumA * 0.024} h={0.018} d={0.03} color={AMBER} opacity={0.75} />)
    }
    return out
  }, [])
  return <group>{bars}</group>
}

function Candles() {
  const bars = useMemo(() => {
    const r = rng(5)
    const out: ReactElement[] = []
    let p = 0
    for (let i = 0; i < 13; i++) {
      const o = p, c = p + (r() - 0.45) * 0.06
      const hi = Math.max(o, c) + r() * 0.025, lo = Math.min(o, c) - r() * 0.025
      const col = c >= o ? TEAL : AMBER
      const x = (i - 6) * 0.024
      out.push(<Bar key={'w' + i} x={x} y={(hi + lo) / 2} z={0} w={0.003} h={hi - lo} d={0.003} color={col} opacity={0.6} />)
      out.push(<Bar key={'c' + i} x={x} y={(o + c) / 2} z={0} w={0.014} h={Math.max(0.004, Math.abs(c - o))} d={0.014} color={col} />)
      p = c
    }
    return <group position={[0, -p / 2, 0]}>{out}</group>
  }, [])
  return bars
}

function Cards() {
  // three cards fanned out, drawn as outlines, plus a short chip stack
  const segs = useMemo(() => {
    const out: number[] = []
    const w = 0.07, h = 0.1
    for (let k = -1; k <= 1; k++) {
      const a = k * 0.32, cx = k * 0.045, cy = -Math.abs(k) * 0.01
      const corners = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a), k * 0.004])
      for (let i = 0; i < 4; i++) out.push(...corners[i], ...corners[(i + 1) % 4])
    }
    return out
  }, [])
  return (
    <group>
      <Lines segments={segs} color={WHITE} />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0.11, -0.07 + i * 0.012, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 0.008, 24]} />
          <meshBasicMaterial color={i % 2 ? AMBER : TEAL} transparent opacity={0.8} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

function Graph() {
  // papers as nodes, citations as lines, one pair in amber: a contradiction found between two papers
  const { pos, col, segs, hot } = useMemo(() => {
    const r = rng(23)
    const n = 22
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < n; i++) pts.push(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.06 + r() * 0.1))
    const segs: number[] = []
    for (let i = 0; i < n; i++) {
      const near = pts.map((p, j) => [p.distanceTo(pts[i]), j] as const).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 2)
      for (const [, j] of near) segs.push(...pts[i].toArray(), ...pts[j].toArray())
    }
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3)
    pts.forEach((p, i) => { pos.set(p.toArray(), i * 3); col.set((i < 2 ? AMBER : WHITE).toArray(), i * 3) })
    return { pos, col, segs, hot: [...pts[0].toArray(), ...pts[1].toArray()] }
  }, [])
  return (
    <group>
      <Lines segments={segs} color={TEAL} opacity={0.45} />
      <Lines segments={hot} color={AMBER} />
      <Points positions={pos} colors={col} size={0.03} />
    </group>
  )
}

/* ---- from real data ------------------------------------------------------- */

function useFetched<T>(load: () => Promise<T>) {
  const [v, setV] = useState<T | null>(null)
  useEffect(() => {
    let live = true
    load().then((x) => live && setV(x)).catch(() => {})
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return v
}

/** Top three principal directions of the rows of m (n x d), by power iteration with deflation. */
function pca3(m: Float32Array, n: number, d: number) {
  const mean = new Float32Array(d)
  for (let i = 0; i < n; i++) for (let k = 0; k < d; k++) mean[k] += m[i * d + k] / n
  const dirs: Float32Array[] = []
  for (let c = 0; c < 3; c++) {
    let v = new Float32Array(d).map((_, k) => Math.sin(k * 1.3 + c))
    for (let it = 0; it < 40; it++) {
      const w = new Float32Array(d)
      for (let i = 0; i < n; i++) {
        let dot = 0
        for (let k = 0; k < d; k++) dot += (m[i * d + k] - mean[k]) * v[k]
        for (let k = 0; k < d; k++) w[k] += dot * (m[i * d + k] - mean[k])
      }
      for (const u of dirs) { let p = 0; for (let k = 0; k < d; k++) p += w[k] * u[k]; for (let k = 0; k < d; k++) w[k] -= p * u[k] }
      const len = Math.hypot(...w) || 1
      v = w.map((x) => x / len)
    }
    dirs.push(v)
  }
  return { mean, dirs }
}

function Embeddings() {
  const data = useFetched(async () => {
    const n = 600, d = 64
    // only the first 600 vectors: a byte range, not the whole 1.3 MB file
    const res = await fetch('/demos/newsrec/vectors.bin', { headers: { Range: `bytes=0-${n * d * 4 - 1}` } })
    const buf = new Float32Array((await res.arrayBuffer()).slice(0, n * d * 4))
    const { mean, dirs } = pca3(buf, n, d)
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3)
    let max = 0
    for (let i = 0; i < n; i++)
      for (let c = 0; c < 3; c++) {
        let s = 0
        for (let k = 0; k < d; k++) s += (buf[i * d + k] - mean[k]) * dirs[c][k]
        pos[i * 3 + c] = s
        max = Math.max(max, Math.abs(s))
      }
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) pos[i * 3 + c] *= 0.15 / max
      col.set(WHITE.clone().lerp(TEAL, Math.min(1, Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) / 0.1)).toArray(), i * 3)
    }
    return { pos, col }
  })
  return data ? <Points positions={data.pos} colors={data.col} size={0.012} /> : <Placeholder />
}

function Protein() {
  const data = useFetched(async () => {
    const { proteins } = await (await fetch('/demos/protein/proteins.json')).json()
    const p = proteins[0]
    const pdb: string = await (await fetch(p.structure)).text()
    const ca: THREE.Vector3[] = []
    for (const line of pdb.split('\n'))
      if (line.startsWith('ATOM') && line.slice(12, 16).trim() === 'CA')
        ca.push(new THREE.Vector3(+line.slice(30, 38), +line.slice(38, 46), +line.slice(46, 54)))
    const centre = ca.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(ca.length)
    const radius = Math.max(...ca.map((v) => v.distanceTo(centre)))
    const pts = ca.map((v) => v.sub(centre).multiplyScalar(0.16 / radius))
    const curve = new THREE.CatmullRomCurve3(pts)
    const geom = new THREE.TubeGeometry(curve, pts.length * 3, 0.0042, 6, false)
    // colour each ring of the tube by the binding probability of the residue it belongs to
    const probs: number[] = p.probs
    const colors = new Float32Array(geom.attributes.position.count * 3)
    const rings = pts.length * 3 + 1
    for (let r = 0; r < rings; r++) {
      const prob = probs[Math.min(probs.length - 1, Math.floor((r / rings) * probs.length))] ?? 0
      const c = WHITE.clone().lerp(AMBER, Math.min(1, prob / 0.5))
      for (let s = 0; s <= 6; s++) colors.set(c.toArray(), (r * 7 + s) * 3)
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return geom
  })
  return data ? (
    <mesh geometry={data}>
      <meshBasicMaterial vertexColors toneMapped={false} transparent opacity={0.9} />
    </mesh>
  ) : (
    <Placeholder />
  )
}

function Skyline() {
  const data = useFetched(async () => {
    const zones: { trips: number }[] = await (await fetch('/demos/urbanflow/zones.json')).json()
    return zones.map((z) => z.trips).sort((a, b) => b - a).slice(0, 64)
  })
  const bars = useMemo(() => {
    if (!data) return null
    const max = data[0]
    // busiest zones in the middle, spiralling out
    const cells: [number, number][] = []
    for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) cells.push([x - 3.5, z - 3.5])
    cells.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
    return data.map((t, i) => {
      const h = 0.01 + 0.2 * (t / max)
      const [x, z] = cells[i]
      return <Bar key={i} x={x * 0.022} y={h / 2 - 0.08} z={z * 0.022} w={0.016} h={h} d={0.016} color={TEAL.clone().lerp(AMBER, t / max)} opacity={0.8} />
    })
  }, [data])
  return bars ? <group>{bars}</group> : <Placeholder />
}

function PrCurve() {
  const data = useFetched(async () => {
    const t = (await (await fetch('/demos/fraudguard/results.json')).json()).validation.table
    const out: [number, number][] = []
    for (let i = 0; i < t.thresholds.length; i += 4) {
      const tp = t.tp[i], fp = t.fp[i]
      if (tp + fp > 0) out.push([tp / t.positives, tp / (tp + fp)])
    }
    return out
  })
  const geom = useMemo(() => {
    if (!data) return null
    const pts = data.map(([rec, prec], i) => new THREE.Vector3((rec - 0.5) * 0.28, (prec - 0.5) * 0.28, Math.sin(i * 0.05) * 0.02))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.004, 6, false)
  }, [data])
  const axes = useMemo(() => [-0.14, -0.14, 0, 0.14, -0.14, 0, -0.14, -0.14, 0, -0.14, 0.14, 0], [])
  return geom ? (
    <group>
      <Lines segments={axes} color={WHITE} opacity={0.35} />
      <mesh geometry={geom}>
        <meshBasicMaterial color={AMBER} toneMapped={false} />
      </mesh>
    </group>
  ) : (
    <Placeholder />
  )
}

// surge at St. Petersburg through Helene: measured (white) in front of modelled (teal)
function Surge() {
  const data = useFetched(async () => {
    const d = await (await fetch('/demos/highwater/helene-st-petersburg.json')).json()
    return { model: d.model as [number, number][], measured: d.measured as [number, number][] }
  })
  const geoms = useMemo(() => {
    if (!data) return null
    const hours = data.model[data.model.length - 1][0]
    const tube = (rows: [number, number][], z: number) =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(rows.map(([t, m]) => new THREE.Vector3((t / hours - 0.5) * 0.3, (m / 2 - 0.5) * 0.24, z))),
        200, 0.004, 6, false,
      )
    return { model: tube(data.model, -0.02), measured: tube(data.measured, 0.02) }
  }, [data])
  const axis = useMemo(() => [-0.15, -0.12, 0, 0.15, -0.12, 0], [])
  return geoms ? (
    <group>
      <Lines segments={axis} color={WHITE} opacity={0.35} />
      <mesh geometry={geoms.model}>
        <meshBasicMaterial color={TEAL} toneMapped={false} />
      </mesh>
      <mesh geometry={geoms.measured}>
        <meshBasicMaterial color={WHITE} toneMapped={false} />
      </mesh>
    </group>
  ) : (
    <Placeholder />
  )
}

function Splats() {
  const data = useFetched(
    () =>
      new Promise<{ pos: Float32Array; col: Float32Array }>((resolve, reject) => {
        const img = new Image()
        img.onload = () => {
          const W = 120, H = 68
          const c = document.createElement('canvas')
          c.width = W
          c.height = H
          const g2 = c.getContext('2d')!
          g2.drawImage(img, 0, 0, W, H)
          const px = g2.getImageData(0, 0, W, H).data
          // 900 splats at random pixels of the real frame; dark ones dropped, depth from brightness
          const r = rng(31)
          const N = 900
          const pos = new Float32Array(N * 3), col = new Float32Array(N * 3)
          let k = 0
          for (let tries = 0; k < N && tries < N * 8; tries++) {
            const x = Math.floor(r() * W), y = Math.floor(r() * H), i = (y * W + x) * 4
            const R = px[i] / 255, G = px[i + 1] / 255, B = px[i + 2] / 255
            const lum = 0.3 * R + 0.59 * G + 0.11 * B
            if (lum < 0.14) continue
            pos.set([(x / W - 0.5) * 0.32, (0.5 - y / H) * 0.32 * (H / W), (lum - 0.5) * 0.14 + (r() - 0.5) * 0.04], k * 3)
            col.set([R * 1.15, G * 1.15, B * 1.15], k * 3)
            k++
          }
          resolve({ pos: pos.slice(0, k * 3), col: col.slice(0, k * 3) })
        }
        img.onerror = reject
        img.src = '/demos/posters/splatforge-fly.jpg'
      }),
  )
  return data ? <Points positions={data.pos} colors={data.col} size={0.05} /> : <Placeholder />
}

function Funnel() {
  // jobhunt: thousands of postings in at the top, a handful out at the bottom
  const segs = useMemo(() => {
    const out: number[] = []
    const ring = (y: number, r: number, n = 24) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2
        out.push(r * Math.cos(a), y, r * Math.sin(a), r * Math.cos(b), y, r * Math.sin(b))
      }
    }
    ring(0.08, 0.1)
    ring(-0.02, 0.025)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      out.push(0.1 * Math.cos(a), 0.08, 0.1 * Math.sin(a), 0.025 * Math.cos(a), -0.02, 0.025 * Math.sin(a))
    }
    return out
  }, [])
  return (
    <group>
      <Lines segments={segs} color={WHITE} />
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, -0.05 - i * 0.028, 0]}>
          <sphereGeometry args={[0.009, 12, 8]} />
          <meshBasicMaterial color={i === 0 ? TEAL : AMBER} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

function Placeholder() {
  return (
    <mesh>
      <icosahedronGeometry args={[0.05, 1]} />
      <meshBasicMaterial color={TEAL} wireframe transparent opacity={0.4} />
    </mesh>
  )
}

export function Glyph({ id }: { id: string }) {
  switch (id) {
    case 'tickforge':
      return <OrderBook />
    case 'tradepulse':
      return <Candles />
    case 'pokersim':
      return <Cards />
    case 'scholarlens':
      return <Graph />
    case 'newsrec':
      return <Embeddings />
    case 'proteinbind':
      return <Protein />
    case 'urbanflow':
      return <Skyline />
    case 'fraudguard':
      return <PrCurve />
    case 'splatforge':
      return <Splats />
    case 'jobhunt':
      return <Funnel />
    case 'highwater':
      return <Surge />
    default:
      return <Placeholder />
  }
}
