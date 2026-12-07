import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { grabHover, startDrag } from './drag'
import { latLng, CITIES } from './geo'
import { DESK, nearStation } from './rig'
import { onTrade, type Trade } from './trades'

/**
 * The laptop everything here was built on, an ASUS ROG Zephyrus G14 (GA401QH, 4 GB GTX 1650),
 * floating over Tampa where the journey ends. Drag it to turn it. Its screen is a canvas
 * showing bitcoin trades on Coinbase as they happen, from the same feed as the ring.
 */

// millimetres of the real machine, scaled to the scene: 324 x 222 x 18 mm
const MM = 0.16 / 324
const W = 324 * MM, D = 222 * MM
const BASE_H = 11 * MM, LID_H = 6 * MM
const OPEN = THREE.MathUtils.degToRad(112)

const visibility = () => nearStation(['tpa', 'desk'], 0.7)

function canvasTexture(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return { c, ctx: c.getContext('2d')!, t }
}

/** The lid's back: the G14's grid of milled dots, in a diagonal band. */
function lidTexture() {
  const { c, ctx, t } = canvasTexture(512, 352)
  ctx.fillStyle = '#4b4e53'
  ctx.fillRect(0, 0, c.width, c.height)
  for (let y = 8; y < c.height; y += 9)
    for (let x = 8; x < c.width; x += 9) {
      // the dots fill the upper-left of the lid and thin out along a diagonal
      const k = (x / c.width) * 0.75 + (y / c.height) * 0.55
      if (k > 0.85) continue
      ctx.fillStyle = `rgba(20, 22, 26, ${0.85 - k * 0.6})`
      ctx.beginPath()
      ctx.arc(x, y, 2.1, 0, Math.PI * 2)
      ctx.fill()
    }
  return t
}

/** Keyboard deck: dark keys with white backlit legends, a trackpad, the speaker grilles. */
function deckTexture() {
  const { c, ctx, t } = canvasTexture(1024, 704)
  ctx.fillStyle = '#3d4045'
  ctx.fillRect(0, 0, c.width, c.height)
  const rows = [15, 14, 14, 13, 12, 10]
  const keyW = 56, gap = 7, top = 70
  rows.forEach((n, r) => {
    const rowW = n * keyW + (n - 1) * gap
    const x0 = (c.width - rowW) / 2
    for (let i = 0; i < n; i++) {
      const wide = r === 5 && i === 4 ? 3.6 : 1
      const x = x0 + i * (keyW + gap) + (r === 5 && i > 4 ? (wide - 1) * keyW : 0)
      const y = top + r * (keyW * (r === 0 ? 0.55 : 1) + gap) - (r > 0 ? keyW * 0.45 : 0)
      const h = r === 0 ? keyW * 0.55 : keyW
      if (r === 5 && i > 7) continue
      ctx.fillStyle = '#16181b'
      ctx.fillRect(x, y, keyW * (r === 5 && i === 4 ? wide : 1), h)
      ctx.fillStyle = 'rgba(235, 240, 255, 0.55)'
      ctx.fillRect(x + 10, y + 10, 10, 3)
    }
  })
  ctx.fillStyle = '#34373c'
  ctx.fillRect(c.width / 2 - 170, 510, 340, 170)
  ctx.fillStyle = '#2a2c30'
  for (const side of [30, c.width - 74])
    for (let y = 80; y < 420; y += 9) for (let x = side; x < side + 44; x += 9) ctx.fillRect(x, y, 4, 4)
  return t
}

/** The screen: price, the last trades, and a line of the last few minutes. */
function useScreen() {
  const screen = useMemo(() => canvasTexture(640, 400), [])
  const state = useMemo(() => ({ trades: [] as Trade[], prices: [] as number[], dirty: true, lastDraw: 0 }), [])
  useEffect(
    () =>
      onTrade((t) => {
        state.trades.unshift(t)
        if (state.trades.length > 8) state.trades.length = 8
        state.prices.push(t.price)
        if (state.prices.length > 400) state.prices.splice(0, state.prices.length - 400)
        state.dirty = true
      }),
    [state],
  )
  const draw = () => {
    const { ctx, c, t } = screen
    ctx.fillStyle = '#05070b'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.font = '600 20px ui-sans-serif, system-ui, sans-serif'
    ctx.fillStyle = 'rgba(255,255,255,0.6)'
    ctx.fillText('BTC-USD on Coinbase', 28, 42)
    ctx.fillStyle = '#5fe3c8'
    ctx.beginPath()
    ctx.arc(c.width - 70, 35, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillText('live', c.width - 56, 42)
    const last = state.trades[0]
    ctx.font = '800 58px ui-sans-serif, system-ui, sans-serif'
    ctx.fillStyle = '#ffffff'
    ctx.fillText(last ? `$${last.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'Connecting', 28, 108)
    // price line
    const p = state.prices
    if (p.length > 1) {
      const lo = Math.min(...p), hi = Math.max(...p)
      const x0 = 28, x1 = c.width - 28, y0 = 132, y1 = 200
      ctx.strokeStyle = '#ffb35c'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      p.forEach((v, i) => {
        const x = x0 + ((x1 - x0) * i) / (p.length - 1)
        const y = y1 - ((y1 - y0) * (v - lo)) / (hi - lo || 1)
        if (i) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      })
      ctx.stroke()
    }
    // trade list
    ctx.font = '500 19px ui-monospace, SFMono-Regular, Menlo, monospace'
    state.trades.slice(0, 6).forEach((tr, i) => {
      const y = 240 + i * 26
      ctx.fillStyle = tr.buy ? '#5fe3c8' : '#ffb35c'
      ctx.fillText(tr.buy ? 'buy ' : 'sell', 28, y)
      ctx.fillStyle = 'rgba(255,255,255,0.8)'
      ctx.fillText(tr.size.toFixed(5).padStart(10), 110, y)
      ctx.fillText(tr.price.toFixed(2).padStart(10), 330, y)
    })
    t.needsUpdate = true
  }
  return { texture: screen.t, state, draw }
}

export function Laptop() {
  const { camera } = useThree()
  const group = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const lidMap = useMemo(lidTexture, [])
  const deckMap = useMemo(deckTexture, [])
  const screen = useScreen()
  const anchor = useMemo(() => latLng(DESK.lat, DESK.lng, DESK.r), [])
  const ground = useMemo(() => latLng(CITIES[2].lat, CITIES[2].lng, 1.003), [])
  const tetherGeom = useMemo(() => new THREE.BufferGeometry().setFromPoints([ground, anchor]), [ground, anchor])
  const tetherMat = useMemo(() => new THREE.LineDashedMaterial({ color: '#5fe3c8', dashSize: 0.006, gapSize: 0.006, transparent: true, opacity: 0.5 }), [])
  // a dashed thread from Tampa up to the laptop
  const tether = useMemo(() => new THREE.Line(tetherGeom, tetherMat).computeLineDistances(), [tetherGeom, tetherMat])
  const mats = useMemo(
    () => ({
      shell: new THREE.MeshStandardMaterial({ color: '#55595f', roughness: 0.45, metalness: 0.35 }),
      lid: new THREE.MeshStandardMaterial({ map: lidMap, roughness: 0.5, metalness: 0.35 }),
      deck: new THREE.MeshStandardMaterial({ map: deckMap, roughness: 0.7, metalness: 0.1, emissive: '#ffffff', emissiveMap: deckMap, emissiveIntensity: 0.06 }),
      bezel: new THREE.MeshStandardMaterial({ color: '#0a0b0d', roughness: 0.3 }),
      screen: new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false }),
    }),
    [lidMap, deckMap, screen.texture],
  )
  // the turn you give it: yaw spins freely and coasts to a stop, pitch springs back
  const s = useMemo(() => ({ yaw: 0, pitch: 0, wy: 0, wp: 0, held: false, x: 0, y: 0, q: new THREE.Quaternion(), e: new THREE.Euler() }), [])
  const key = useRef<THREE.PointLight>(null)

  useFrame(({ clock }, dt) => {
    const g = group.current, b = body.current
    if (!g || !b) return
    const v = visibility()
    g.visible = v > 0.01
    tetherMat.opacity = 0.5 * v
    tether.visible = v > 0.01
    if (!g.visible) return
    const step = Math.min(dt, 1 / 30)
    if (!s.held) {
      s.wy *= Math.exp(-1.4 * step)
      s.wp += (-14 * s.pitch - 4 * s.wp) * step
      s.yaw += s.wy * step
      s.pitch += s.wp * step
    }
    // face the viewer at a three-quarter angle, keyboard tipped toward them, then your turn on top
    const t = clock.elapsedTime
    g.position.copy(anchor).addScaledVector(anchor, Math.sin(t * 0.8) * 0.004)
    g.quaternion.copy(camera.quaternion)
    s.e.set(0.42 + s.pitch + Math.sin(t * 0.6) * 0.03, -0.5 + s.yaw + Math.sin(t * 0.4) * 0.06, 0, 'XYZ')
    b.quaternion.setFromEuler(s.e)
    b.scale.setScalar(0.6 + 0.4 * v)
    // a soft light from the viewer's side, so the machine reads on Tampa's night side too
    if (key.current) key.current.position.copy(camera.position).lerp(anchor, 0.55)
    if (clock.elapsedTime - screen.state.lastDraw > 0.15 && screen.state.dirty) {
      screen.state.lastDraw = clock.elapsedTime
      screen.state.dirty = false
      screen.draw()
    }
  })

  const down = (e: Parameters<typeof startDrag>[0]) => {
    if (visibility() < 0.5) return
    s.held = true
    s.x = e.clientX
    s.y = e.clientY
    s.wy = s.wp = 0
    startDrag(e, {
      move: (ev, dtSec) => {
        const dx = (ev.clientX - s.x) * 0.012, dy = (ev.clientY - s.y) * 0.008
        s.x = ev.clientX
        s.y = ev.clientY
        s.yaw += dx
        s.pitch = THREE.MathUtils.clamp(s.pitch + dy, -0.9, 0.9)
        s.wy = THREE.MathUtils.lerp(s.wy, dx / dtSec, 0.5)
        s.wp = THREE.MathUtils.lerp(s.wp, dy / dtSec, 0.5)
      },
      end: () => {
        s.held = false
        s.wy = THREE.MathUtils.clamp(s.wy, -14, 14)
      },
    })
  }

  return (
    <>
      <primitive object={tether} />
      <pointLight ref={key} intensity={0.25} distance={1.2} decay={2} color="#dfe8ff" />
      <group ref={group} visible={false}>
        <group ref={body}>
          {/* base, centred so it turns about its middle */}
          <mesh material={mats.shell} position={[0, -BASE_H / 2, 0]}>
            <boxGeometry args={[W, BASE_H, D]} />
          </mesh>
          <mesh material={mats.deck} position={[0, 0.00002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[W * 0.97, D * 0.96]} />
          </mesh>
          {/* lid, hinged on the back edge */}
          <group position={[0, 0, -D / 2]} rotation={[-(OPEN - Math.PI / 2), 0, 0]}>
            <mesh material={mats.lid} position={[0, D / 2, -LID_H / 2]}>
              <boxGeometry args={[W, D, LID_H]} />
            </mesh>
            <mesh material={mats.bezel} position={[0, D / 2, 0.00002]}>
              <planeGeometry args={[W, D]} />
            </mesh>
            <mesh material={mats.screen} position={[0, D / 2 + D * 0.02, 0.00005]}>
              <planeGeometry args={[W * 0.92, W * 0.92 * (10 / 16)]} />
            </mesh>
          </group>
          {/* what you grab: a box around the whole machine */}
          <mesh position={[0, D * 0.35, -D * 0.1]} onPointerDown={down} {...grabHover(() => visibility() > 0.5)}>
            <boxGeometry args={[W * 1.15, D * 1.2, D * 1.3]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        </group>
      </group>
    </>
  )
}
