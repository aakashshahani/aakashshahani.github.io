import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import * as THREE from 'three'
import { profile, resumes } from '../data/content'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { useSeo } from '../lib/useSeo'
import { Between } from './between'
import { byId, LINES, START, STATIONS, type Station } from './data'
import { Hall, Platform } from './dress'
import { Engine, POSES } from './engine'
import { Harbour } from './harbour'
import { mapSvg } from './map'
import { Caption, Directory, Screen } from './Panels'
import { Crowd, Passers, Walker, type Ground } from './people'
import { drawBoard, drawGate, loadFonts } from './signs'
import * as sound from './sound'
import './station.css'

type Stage = 'loading' | 'harbour' | 'hall' | 'moving' | 'map' | 'train' | 'flat'
interface World { e: Engine; harbour: Harbour; man: Walker; hall: Hall; plat: Platform; between: Between; crowd: Crowd; out: Passers; in_: Passers }

/** A click while something is moving hurries it along. */
let hurry = 1
/** On the Island side of the harbour. */
const southOf = (q: Station) => q.line === 'island' || q.id === 'tickforge'
const wait = (s: number) => during(s, () => {})
const has3d = () => { try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false } }
const clock = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Hong_Kong', hour: '2-digit', minute: '2-digit' })

// where he can walk, room by room
const STAIR = -15.6
const QUAY: Ground = {
  edges: [-19.4, 15, -2.62, 6.1], camera: [-22, 18, -2.8, 6.4], back: 3.0, roof: 6, side: -0.62,
  blocks: [[-23, -15, -0.8, -0.6], [-23, -15, 3.4, 3.6], [-30, -14.9, -2.6, -0.7], [-30, -14.9, 3.5, 7]],
  height: (x) => (x < STAIR ? Math.floor((x - STAIR) / 0.3) * 0.16 : 0),
}
const LANES = [0, 1, 2, 3, 4].map((i) => [(i - 2) * 0.88 - 0.31, (i - 2) * 0.88 + 0.31, 2.52, 2.74] as [number, number, number, number])
const HALL: Ground = {
  edges: [-6.1, 6.1, -8.4, 13.9], camera: [-6.2, 6.2, -8.6, 14.6], back: 2.75, roof: 3.0,
  blocks: [
    [-4.95, -4.15, 4.95, 5.75], [4.15, 4.95, 4.95, 5.75], [-3.2, -1.15, 9.5, 10.35], [1.15, 3.2, 9.5, 10.35], [-2.42, -1.9, 10.35, 10.68], [-1.0, -0.64, 9.6, 9.9],
    [-6.5, -2.33, 2.6, 2.7], [2.33, 6.5, 2.6, 2.7], ...[0, 1, 2, 3, 4, 5].map((i) => [(i - 2.5) * 0.88 - 0.02, (i - 2.5) * 0.88 + 0.02, 1.9, 3.4] as [number, number, number, number]), ...LANES,
  ],
}
const DOOR: [number, number, number, number] = [-0.55, 0.55, -0.45, 0.25]
const PLATFORM: Ground = {
  edges: [-27, 27, -2.3, 4.3], camera: [-28, 28, 0.35, 4.9], back: 2.5, roof: 2.35,
  blocks: [[-40, -0.55, -0.45, 0.25], [0.55, 40, -0.45, 0.25], ...[-21, -15, -9, -3, 3, 9, 15, 21].map((x) => [x - 0.42, x + 0.42, 2.94, 3.76] as [number, number, number, number]), DOOR],
}
const CAR: Ground = {
  edges: [-26, 26, -2.2, -0.62], camera: [-27, 27, -2.55, -0.45], back: 1.5, roof: 1.98,
  blocks: Array.from({ length: 9 }, (_, i) => (i - 4) * 6).flatMap((x) => [[x + 1.2, x + 4.8, -0.95, -0.2], [x + 1.6, x + 4.4, -3, -2.12]] as [number, number, number, number][]),
}

/** Where a flat rectangle in the world lands on the page. */
function onPage(e: Engine, [x0, y0, x1, y1, z]: number[]) {
  const c = e.canvas.getBoundingClientRect()
  const p = (x: number, y: number) => {
    const v = new THREE.Vector3(x, y, z).project(e.camera)
    return [((v.x + 1) / 2) * c.width, ((1 - v.y) / 2) * c.height]
  }
  const [l, t] = p(x0, y1), [r, b] = p(x1, y0)
  return { left: l, top: t, width: r - l, height: b - t }
}
/** Keep the page's screen on the train's screen: bend it to where the four corners land this frame. */
function pin(el: HTMLElement, e: Engine, { width: w, height: h }: { width: number; height: number }) {
  const [x0, y0, x1, y1, z] = SCREEN_AT
  const r = e.canvas.getBoundingClientRect()
  let behind = false
  const [a, b, c, d] = [[x0, y1], [x1, y1], [x1, y0], [x0, y0]].map(([x, y]) => {
    const v = new THREE.Vector3(x, y, z)
    behind ||= v.clone().applyMatrix4(e.camera.matrixWorldInverse).z > -0.05
    v.project(e.camera)
    return [((v.x + 1) / 2) * r.width, ((1 - v.y) / 2) * r.height]
  })
  el.style.visibility = behind ? 'hidden' : ''
  if (behind || !w) return
  const sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1]
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1]
  const den = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den
  const m = [
    (b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w,
    (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h,
    0, 0, 1, 0,
    a[0], a[1], 0, 1,
  ]
  const t = `matrix3d(${m.map((n) => n.toFixed(7)).join(',')})`
  if (el.style.transform !== t) el.style.transform = t
}
const MAP_AT = [-2.118, 0.62, 2.118, 3.0, -8.93]
const SCREEN_AT = [-1.24, 0.72, 1.24, 2.12, -2.93]
const KEYS: Record<string, string> = { w: 'w', a: 'a', s: 's', d: 'd', arrowup: 'w', arrowleft: 'a', arrowdown: 's', arrowright: 'd', shift: 'shift' }

export default function StationHome() {
  useSeo(`${profile.name}, ${profile.role}`, profile.intro)
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<World | null>(null)
  const inside = useRef<Promise<void> | null>(null)
  const reduced = usePrefersReducedMotion()
  const calm = useRef(reduced)
  const [stage, setStage] = useState<Stage>('loading')
  const [at, setAt] = useState<Station | null>(null)
  const [next, setNext] = useState<Station | null>(null)
  const [dark, setDark] = useState(true)
  const [late, setLate] = useState(false)
  const [list, setList] = useState(false)
  const [info, setInfo] = useState(false)
  const [noise, setNoise] = useState(() => localStorage.getItem('station-sound') !== 'off')
  const [seen, setSeen] = useState<Set<string>>(new Set())
  const [says, setSays] = useState('')
  const [tag, setTag] = useState<{ name: string; x: number; y: number } | null>(null)
  const [box, setBox] = useState<React.CSSProperties>({})
  const [narrow, setNarrow] = useState(false)
  const [roam, setRoam] = useState(false) // walking about in the train
  const [walked, setWalked] = useState(false)
  const [roamed, setRoamed] = useState(false)
  const stageNow = useRef(stage)
  const roamNow = useRef(false)
  const eta = useRef('1 min')
  const tv = useRef<HTMLDivElement>(null)
  const rest = useRef({ width: 0, height: 0 })
  useEffect(() => { calm.current = reduced }, [reduced])

  const to = useCallback((s: Stage) => {
    stageNow.current = s
    hurry = 1
    const w = world.current
    if (w) {
      if (s !== 'hall' && s !== 'harbour') { w.e.lean.set(0, 0); w.e.look.set(0, 0) }
      w.man.on = s === 'harbour' || s === 'hall'
      w.man.keys.clear()
    }
    roamNow.current = false
    setRoam(false)
    setStage(s)
  }, [])
  const place = useCallback(() => {
    const w = world.current
    if (!w) return
    w.e.camera.updateMatrixWorld()
    setNarrow(innerWidth < 820 || innerHeight < 520)
    const at = onPage(w.e, stageNow.current === 'map' ? MAP_AT : SCREEN_AT)
    rest.current = at
    setBox(stageNow.current === 'map' ? at : { width: at.width, height: at.height })
  }, [])

  // the project sits in the screen's frame from its first moment, before the next drawn frame
  useLayoutEffect(() => { const w = world.current; if (w && tv.current) pin(tv.current, w.e, rest.current) }, [stage, box, roam, at])

  const cut = useCallback(async (change: () => void | Promise<void>) => {
    setDark(true)
    await wait(0.38)
    await change()
    await wait(0.08)
    setDark(false)
  }, [])

  /** Put him in the entrance hall, just inside the doors. */
  const enter = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'harbour') return
    to('moving')
    sound.harbour(false)
    await cut(async () => {
      setLate(true)
      await inside.current
      setLate(false)
      const { e, man } = w
      e.show('hall')
      e.hall.add(man.root)
      e.wear(man.mats, e.hallRoom)
      man.put(0, 13.2, Math.PI, HALL)
      e.pose(() => man.shot())
    })
    to('hall')
    void w.man.walk([[0.35, 10.6]], 1.4)
  }, [cut, to])

  const toMap = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current === 'moving' || stageNow.current === 'map') return
    const from = stageNow.current
    to('moving')
    setAt(null)
    history.replaceState(null, '', location.pathname)
    const { e, man } = w
    if (from === 'hall' && !calm.current) {
      await Promise.all([man.walk([[1.75, -6.4]]), e.go(POSES.map, 1.7)])
    } else {
      await cut(async () => {
        await inside.current
        w.between.show(null)
        e.show('hall')
        e.hall.add(man.root)
        e.wear(man.mats, e.hallRoom)
        man.put(1.75, -6.4, Math.PI, HALL)
        e.pose(POSES.map)
      })
    }
    to('map')
    place()
  }, [cut, place, to])

  /** Touch the card to the nearest gate and go through. */
  const gate = useRef(-1)
  const open = useCallback(async (lane: number) => {
    const w = world.current
    if (!w || gate.current >= 0) return
    gate.current = lane
    sound.tap()
    HALL.blocks = HALL.blocks.filter((b) => b !== LANES[lane])
    await swing(w.e, lane, 0, 1, 0.4)
    await wait(3.2)
    const shut = () => { gate.current = -1; HALL.blocks.push(LANES[lane]); void swing(w.e, lane, 1, 0, 0.4) }
    const clear = setInterval(() => { if (w.man.pos.z < 1.6 || w.man.pos.z > 3.8 || w.e.room_ !== 'hall') { clearInterval(clear); shut() } }, 300)
  }, [])
  const tapIn = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'hall') return
    if (calm.current) { void toMap(); return }
    const { man } = w
    to('moving')
    if (man.pos.z > 3.4) {
      const lane = Math.max(1, Math.min(4, Math.round(man.pos.x / 0.88) + 2)), x = (lane - 2) * 0.88
      const past = Math.abs(man.pos.x) > 1.1 && man.pos.z > 9.2 ? [[Math.sign(man.pos.x) * 0.4, 9.0]] as [number, number][] : []
      await man.walk([...past, [x, 4.1]], 1.7)
      void open(lane)
      await wait(0.3)
      await man.walk([[x, 1.2]], 1.6)
    }
    stageNow.current = 'hall'
    void toMap()
  }, [open, to, toMap])

  // the world
  useEffect(() => {
    if (!has3d()) { to('flat'); return }
    let alive = true, raf = 0, last = 0, slow = 0, frames = 0
    const e = new Engine(canvas.current!)
    const dpr = Math.min(devicePixelRatio, 2)
    const size = () => {
      e.resize(innerWidth, innerHeight, dpr)
      if (world.current) { e.step(0); place() }
    }
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      const w = world.current!
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016)
      const real = t - last
      last = t
      if (document.hidden) return
      // standing still in the train or at the map, leave the graphics card to the project
      const s = stageNow.current
      const still = !e.settling && !roamNow.current && (s === 'train' || s === 'map')
      if (still && ++frames % (s === 'train' ? 12 : 3)) return
      const step = still ? dt * (s === 'train' ? 12 : 3) : dt
      w.man.step(Math.min(0.1, step), hurry)
      watch(w)
      e.step(step, hurry)
      if (e.room_ === 'harbour') { w.harbour.step(step, e.camera.position); w.out?.step(step, w.man) }
      if (e.room_ === 'hall') { w.hall?.step(step); w.hall?.face(e.camera.position); w.in_?.step(step, w.man) }
      if (e.room_ === 'platform') { w.crowd?.step(step); w.between?.step(step) }
      e.render()
      if (tv.current) pin(tv.current, e, rest.current)
      if (!still) {
        slow = real > 21 ? slow + 1 : Math.max(0, slow - 1)
        if (slow > 24 && e.scale > 0.55) { e.scale = Math.max(0.55, e.scale - 0.15); slow = 0; size() }
      }
    }
    /** Things that happen because of where he is. */
    let greeted = false
    const watch = (w: World) => {
      const { man } = w, s = stageNow.current, p = man.pos
      if (s === 'harbour' && p.x < STAIR - 1.6) void enter()
      if (s === 'hall') {
        const lane = Math.round(p.x / 0.88) + 2
        if (lane > 0 && lane < 5 && gate.current < 0 && ((p.z < 4.3 && p.z > 3.3 && Math.cos(man.heading) < -0.4) || (p.z > 1.2 && p.z < 1.95 && Math.cos(man.heading) > 0.4))) void open(lane)
        if (p.z < -5.6 && Math.abs(p.x) < 3 && Math.cos(man.heading) < -0.5) void toMap()
        const near = Math.hypot(p.x + 1.5, p.z - 10.9) < 1.25
        if (near && !greeted) { greeted = true; w.hall.pat(); sound.woof(); setSays(TIA); setTimeout(() => setSays(''), 5200) }
        if (Math.hypot(p.x + 1.5, p.z - 10.9) > 3) greeted = false
      }
    }
    void (async () => {
      try {
        const man = new Walker()
        await Promise.all([man.ready(), loadFonts()])
        if (!alive) return
        man.root.name = 'man'
        man.onStep = () => sound.step(e.room_ === 'harbour' ? 'out' : 'in')
        const harbour = new Harbour(e)
        e.harbour = harbour.root
        const w = (world.current = { e, man, harbour } as World)
        harbour.root.add(man.root)
        man.put(0, -1.55, Math.PI - 0.62, QUAY)
        e.show('harbour')
        const air = { probe: new THREE.Vector3(0, 1.5, 0), min: new THREE.Vector3(), max: new THREE.Vector3() }
        man.root.visible = false
        const lit = new Set<THREE.MeshStandardMaterial>(man.mats)
        harbour.root.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) lit.add(o.material) })
        size()
        e.capture(air, [...lit])
        man.root.visible = true
        // the station is put up while you look at the water
        inside.current = (async () => {
          await Promise.all([e.load(), e.loadHall()])
          if (!alive) return
          w.hall = new Hall(e)
          w.plat = new Platform(e)
          w.between = new Between(e)
          w.crowd = await new Crowd().load(e)
          w.out = new Passers(w.crowd, man, [[6, [5.6, -2.0], [5.4, -9], 0], [7, [6.35, -2.05], [6.8, -9], 0], [2, [-5.2, -2.1], [-4.6, -9], 0], [0, [22, 5.2], [-24, 4.7], 1.15], [5, [-22, 5.7], [20, 3.9], 1.3], [1, [16, 0.6], [30, 0.9], 1.0]])
          w.in_ = new Passers(w.crowd, man, [[5, [3.55, 13.6], [3.6, 4.4], 1.2], [0, [-5.6, 7.1], [5.6, 7.5], 1.1], [7, [-5.35, 8.4], [-9, 8.4], 0], [6, [2.5, -7.3], [2.2, -12], 0]])
          e.wear(w.out.mats, air)
          harbour.root.add(w.out.root)
          e.hall.add(w.in_.root)
          await e.warm('harbour')
          await e.warm('hall')
          await e.warm('platform')
          if (!alive) return
          const room = e.room_
          e.shy = [man.root, w.in_.root]
          e.captureAll('hall')
          w.plat.set(START)
          e.captureAll('platform')
          e.show(room)
          for (const p of w.crowd.people) e.wear(p.mats, e.carRoom)
          e.wear(w.in_.mats, e.hallRoom)
        })()
        if (import.meta.env.DEV) Object.assign(window, { __st: { w, e, byId, POSES, ready: true } })
        raf = requestAnimationFrame(loop)
        const id = location.hash.slice(1)
        if (byId(id)) { await inside.current; void ride(id); return }
        e.pose(calm.current ? () => man.shot() : POSES.causeway)
        setDark(false)
        if (!calm.current) {
          // the city first, as the drones lift off; then him, watching
          to('moving')
          await wait(0.6)
          harbour.drones.start()
          await e.go(POSES.city, 5.2)
          await wait(0.9)
          await e.go(() => man.shot(), 3)
        } else harbour.drones.draw(45)
        if (alive) to('harbour')
      } catch (err) {
        console.error(err)
        to('flat')
      }
    })()
    const lean = (ev: PointerEvent) => { if (!calm.current && ev.pointerType === 'mouse' && (stageNow.current === 'hall' || stageNow.current === 'harbour')) e.lean.set((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1) }
    const lost = (ev: Event) => { ev.preventDefault(); to('flat') }
    const el = canvas.current!
    el.addEventListener('webglcontextlost', lost)
    addEventListener('resize', size)
    addEventListener('pointermove', lean)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      el.removeEventListener('webglcontextlost', lost)
      removeEventListener('resize', size)
      removeEventListener('pointermove', lean)
      sound.harbour(false)
      e.renderer.dispose()
      // give the graphics memory back at once, unless React is only remounting onto the same canvas
      setTimeout(() => { if (!el.isConnected) e.renderer.forceContextLoss() }, 0)
      world.current = null
    }
    // the world is put up once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // sound is on unless it was turned off, but a browser only allows it after a click or a key
  useEffect(() => {
    if (!noise) return
    const begin = () => { sound.setSound(true); if (world.current?.e.room_ === 'harbour') { sound.harbour(true); sound.horn() } off() }
    const off = () => { removeEventListener('pointerdown', begin); removeEventListener('keydown', begin) }
    addEventListener('pointerdown', begin)
    addEventListener('keydown', begin)
    return off
  }, [noise])

  const watchScreen = useCallback(async () => {
    const w = world.current
    if (!w || !roamNow.current) return
    w.man.on = false
    w.man.keys.clear()
    await cut(() => { w.man.put(-1.0, -1.62, Math.PI, CAR); w.e.pose(POSES.inside) })
    w.man.orbit = w.man.tilt = 0
    roamNow.current = false
    setRoam(false)
  }, [cut])
  const wander = useCallback(() => {
    const w = world.current
    if (!w || stageNow.current !== 'train' || roamNow.current) return
    roamNow.current = true
    setRoam(true)
    setRoamed(true)
    w.man.ground = CAR
    w.man.view = w.man.heading
    w.man.on = true
    w.e.look.set(0, 0)
    void w.e.go(() => w.man.shot(), 0.9)
  }, [])

  // walk with the keys, turn by dragging, or click where to go
  useEffect(() => {
    const down = (ev: KeyboardEvent) => {
      const w = world.current, k = KEYS[ev.key.toLowerCase()]
      if (!w || !k || ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as HTMLElement).closest?.('input,textarea,.st-tv,.st-dir')) return
      if (stageNow.current === 'train' && !roamNow.current && k !== 'shift') wander()
      if (!w.man.on) return
      ev.preventDefault()
      w.man.keys.add(k)
      if (k !== 'shift') setWalked(true)
    }
    const up = (ev: KeyboardEvent) => { const k = KEYS[ev.key.toLowerCase()]; if (k) world.current?.man.keys.delete(k) }
    const clear = () => world.current?.man.keys.clear()
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', clear)
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', clear) }
  }, [wander])
  const grab = useRef<{ x: number; y: number; a: number; b: number; far: number } | null>(null)
  const drag = {
    onPointerDown: (ev: React.PointerEvent) => {
      const w = world.current
      if (stageNow.current === 'moving') { hurry = 5; return }
      if (!w || (stageNow.current === 'train' ? false : !w.man.on)) return
      const pov = stageNow.current === 'train' && !roamNow.current
      grab.current = { x: ev.clientX, y: ev.clientY, a: pov ? w.e.look.x : w.man.orbit, b: pov ? w.e.look.y : w.man.tilt, far: 0 }
      ev.currentTarget.setPointerCapture(ev.pointerId)
    },
    onPointerMove: (ev: React.PointerEvent) => {
      const g = grab.current, w = world.current
      if (w && !g && stageNow.current === 'harbour') {
        const hit = w.harbour.what((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2, w.e.camera)
        setTag((was) => (was?.name === hit?.name ? was : hit))
      }
      if (!g || !w) return
      setTag(null)
      const dx = (ev.clientX - g.x) / innerWidth, dy = (ev.clientY - g.y) / innerHeight
      g.far = Math.max(g.far, Math.abs(dx) + Math.abs(dy))
      if (g.far < 0.006) return
      if (stageNow.current === 'train' && !roamNow.current) w.e.look.set(g.a + dx * 2.6, Math.max(-0.45, Math.min(0.45, g.b + dy * 1.1)))
      else { w.man.orbit = g.a + dx * 3.6; w.man.tilt = Math.max(-0.5, Math.min(0.75, g.b + dy * 1.2)) }
    },
    onPointerUp: (ev: React.PointerEvent) => {
      const g = grab.current, w = world.current
      grab.current = null
      if (!g || !w || g.far > 0.006 || !w.man.on) return
      const ray = new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2), w.e.camera)
      if (stageNow.current === 'hall' && ray.intersectObject(w.hall.tia).length) {
        w.hall.pat()
        sound.woof()
        setSays(TIA)
        setTimeout(() => setSays(''), 5200)
        void w.man.walk([[-0.35, 11.3], [-1.15, 11.35], [-1.35, 11.1]])
        return
      }
      const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
      if (hit && hit.distanceTo(w.man.pos) < 30) { void w.man.walk([[hit.x, hit.z]], 1.5, true); setWalked(true) }
    },
    onPointerCancel: () => { grab.current = null },
  }

  // the clock over the gates, and the display on the platform
  useEffect(() => {
    const t = setInterval(() => {
      const w = world.current
      if (!w?.plat || w.e.room_ === 'harbour') return
      const now = w.e.room_ === 'hall' ? clock() : `${w.plat.station.id}|${w.plat.station.toward.en}|${eta.current}`
      const sign = w.e.room_ === 'hall' ? w.hall.gate : w.plat.board
      if (sign.userData.now === now) return
      sign.userData.now = now
      if (w.e.room_ === 'platform') drawBoard(sign, w.plat.station, eta.current)
      else sign.userData.redraw((x: CanvasRenderingContext2D, a: number, b: number) => drawGate(x, a, b, now))
    }, 250)
    return () => clearInterval(t)
  }, [])

  // links from other pages (/#work, /#contact) open the list, where those things are
  const { hash } = useLocation()
  useEffect(() => { if (['#work', '#experience', '#journey', '#contact'].includes(hash)) setList(true) }, [hash])

  const ride = useCallback(async (id: string) => {
    const w = world.current
    const s = byId(id)
    if (!w || !s || stageNow.current === 'moving') return
    const { e, man, plat, between } = w
    const aboard = stageNow.current === 'train'
    const from = aboard ? plat.station : START
    to('moving')
    setList(false)
    history.replaceState(null, '', `#${id}`)
    const inCar = () => { man.put(-1.0, -1.62, Math.PI, CAR); e.pose(POSES.inside) }
    if (calm.current) {
      await cut(async () => {
        await inside.current
        e.show('platform'); e.train.add(man.root); e.wear(man.mats, e.carRoom)
        e.train.position.x = 0; e.setDoors(0); plat.set(s); e.captureAll('platform'); inCar()
      })
    } else {
      setNext(s)
      if (!aboard) {
        // the platform at Tsim Sha Tsui: the train comes in and he gets on
        await cut(async () => {
          await inside.current
          plat.set({ ...START, toward: southOf(s) ? START.toward : s.toward })
          e.setDoors(0)
          e.captureAll('platform')
          e.show('platform')
          e.platform.add(man.root)
          e.wear(man.mats, e.room)
          e.train.position.x = 62
          man.put(-0.9, 1.75, Math.PI / 2 + 0.12, PLATFORM)
          e.pose(() => man.shot())
        })
        const way = plat.station.toward
        eta.current = '1 min'
        sound.chime()
        sound.announce({ yue: `往${way.zh}列車即將到達，請先讓車上乘客落車。`, cmn: `往${way.zh}列车即将到达，请先让车上乘客下车。`, en: `The train to ${way.en} is arriving. Please let passengers exit first.` })
        void man.walk([[-0.25, 1.65]], 0.9)
        eta.current = 'Arriving'
        sound.train(3)
        await slide(e, 62, 0, 3)
        sound.doorChime()
        void slideDoors(e, 0, 1, 1.1)
        await wait(0.55)
        const board = man.walk([[0, 1.0], [0, -1.25]], 1.5)
        await board
        // the doors close behind him and the train takes him away
        e.train.add(man.root)
        e.wear(man.mats, e.carRoom)
        void e.go({ ...man.shot() }, 0.1)
        sound.doorChime()
        await slideDoors(e, 1, 0, 0.8)
        sound.train(1.6, true)
        await Promise.all([during(2.1, (k) => { e.train.position.x = -34 * k ** 2.4 }), wait(1.75).then(() => setDark(true))])
        await wait(0.2)
        e.train.position.x = 0
        man.put(-0.28, -1.0, 0, CAR)
        man.ground = CAR
        e.pose(POSES.window)
      } else {
        man.ground = CAR
        sound.doorChime()
        man.put(-0.28, -0.9, 0, CAR) // out of sight, behind the eye
        await e.go(POSES.window, 1.1)
      }
      // under the harbour, or under Nathan Road
      const what = southOf(s) || southOf(from) ? 'sea' : 'neon'
      void man.walk([[-0.28, -0.86], [-0.27, -0.8]], 0.5)
      sound.announce({ yue: `下一站，${s.zh}。`, cmn: `下一站，${s.zh}。`, en: `Next station, ${s.en}.` })
      if (aboard) sound.train(1.6, true)
      e.shake = 1
      if (aboard) await wait(0.7)
      const lights = (a: number, b: number, s: number) => during(s, (k) => e.carLight(a + (b - a) * k))
      await flash(async () => between.show(what, id))
      const low = what === 'sea' ? 0.035 : 0.12
      void wait(0.9).then(() => lights(1, low, 1.1))
      sound.deep(what, 7)
      // the ride starts to turn into where it is going
      const tide = (a: number, b: number, s: number) => during(s, (k) => between.omens.fill(a + (b - a) * k * k * (3 - 2 * k)))
      const blur = (a: number, b: number, s: number) => during(s, (k) => e.splat(a + (b - a) * k))
      if (id === 'highwater') void wait(0.8).then(() => tide(0, 0.78, 3.6))
      if (id === 'splatforge') void wait(0.9).then(() => blur(0, 4.6, 1.5)).then(() => wait(0.7)).then(() => blur(4.6, 1, 4.6)).then(() => blur(1, 0, 1.6))
      await wait(6.4)
      if (id === 'highwater') await tide(0.78, 0, 1.1)
      await lights(low, 1, 0.35)
      sound.train(1.8)
      await flash(async () => { between.show(null); plat.set(s); e.captureAll('platform'); e.wear(man.mats, e.carRoom) })
      e.shake = 0
      await wait(0.5)
      sound.doorChime()
      await e.go(POSES.inside, 1.3)
      man.put(-1.0, -1.62, Math.PI, CAR)
    }
    setAt(s)
    setSeen((v) => new Set(v).add(id))
    setNext(null)
    to('train')
    e.step(0)
    place()
    requestAnimationFrame(() => document.getElementById('st-title')?.focus({ preventScroll: true }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cut, place, to])
  /** The dark of a tunnel mouth, for a moment. */
  const flash = async (change: () => Promise<void>) => { setDark(true); await wait(0.3); await change(); setDark(false) }

  /** Walk him to the station without steering. */
  const goIn = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'harbour') return
    if (calm.current) { void enter(); return }
    sound.tap()
    await w.man.walk([[Math.min(w.man.pos.x, 0) - 1.2, 0.4], [-13.4, 1.4], [-18.6, 1.4]], 1.9)
  }, [enter])

  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || list) return
      if (roamNow.current) void watchScreen()
      else if (stageNow.current === 'train') void toMap()
      else if (stageNow.current === 'map') {
        const w = world.current!
        to('hall')
        w.man.put(w.man.pos.x, w.man.pos.z, Math.PI * 0.12, HALL)
        void w.e.go(() => w.man.shot(), 1.2)
        void w.man.walk([[1.2, -3.6]])
      }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [list, to, toMap, watchScreen])

  const svg = useMemo(() => ({ __html: mapSvg({ live: true, visited: seen }) }), [seen])
  const pick = (el: EventTarget) => { const id = (el as Element).closest?.('.stop')?.getAttribute('data-id'); if (id) void ride(id) }
  const after = at ? STATIONS[(STATIONS.indexOf(at) + 1) % STATIONS.length] : null

  if (stage === 'flat') return <main className="st-flat"><h1 className="sr-only">{profile.name}, {profile.role}</h1><Directory /></main>
  return (
    <main className="st" data-stage={stage} data-roam={roam || undefined}>
      <h1 className="sr-only">{profile.name}, {profile.role}</h1>
      <canvas ref={canvas} {...drag} aria-label="A man in black walks from Victoria Harbour at night into a Hong Kong subway station." role="img" />

      {stage === 'map' && !narrow && (
        <div
          className="st-map" style={box} dangerouslySetInnerHTML={svg}
          onClick={(ev) => pick(ev.target)}
          onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(ev.target) } }}
        />
      )}
      {stage === 'map' && narrow && <LineList seen={seen} onPick={(id) => void ride(id)} />}
      {at && stage === 'train' && (
        <div ref={narrow ? undefined : tv} hidden={roam} className={`st-tv ${narrow ? 'full' : ''}`} style={narrow ? undefined : box}>
          <Screen key={at.id} s={at} />
        </div>
      )}
      {at && stage === 'train' && !roam && <Caption key={at.id} s={at} next={after!} onNext={() => void ride(after!.id)} onMap={() => void toMap()} />}
      {at && stage === 'train' && !roam && !narrow && !roamed && <p className="st-keys look">Drag to look round. W A S D to walk through the train.</p>}
      {roam && <button className="st-go" onClick={() => void watchScreen()}>Back to the screen</button>}
      {next && stage === 'moving' && <p className="st-next" role="status"><span lang="zh-Hant">下一站 {next.zh}</span> Next station: {next.en}</p>}

      <div className={`st-dark ${dark ? 'on' : ''}`} aria-hidden>
        {(stage === 'loading' || late) && <div className="st-load"><i /><span>{late ? 'Opening the station' : 'Hong Kong'}</span></div>}
      </div>

      {stage === 'harbour' && (
        <>
          <div className="st-who"><p>{profile.name}</p><p>{profile.role}</p></div>
          <button className="st-go" onClick={() => void goIn()}>Walk into the station</button>
          {!walked && <p className="st-keys">Or walk him yourself: W A S D or the arrow keys. Drag to look around.</p>}
        </>
      )}
      {stage === 'hall' && <button className="st-go" onClick={() => void tapIn()}>Tap in</button>}
      {tag && stage === 'harbour' && <p className="st-tag" style={{ left: `${(tag.x + 1) * 50}%`, top: `${Math.max(9, (1 - tag.y) * 50)}%` }}>{tag.name}</p>}
      {says && <p className="st-says" role="status">{says}</p>}

      {stage !== 'loading' && (
        <nav className="st-exit" aria-label="Resume and contact" onKeyDown={(ev) => { if (ev.key === 'Escape' && info) { ev.stopPropagation(); setInfo(false) } }}>
          <button className="sign" aria-expanded={info} onClick={() => setInfo(!info)}><b lang="zh-Hant">出</b><span>Resume and contact</span></button>
          {info && (
            <ul>
              <li><a href={resumes[0].file} target="_blank" rel="noreferrer">Resume</a></li>
              <li><a href={`mailto:${profile.email}`}>Email</a></li>
              <li><a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
              <li><a href={profile.github} target="_blank" rel="noreferrer">GitHub</a></li>
              <li><button onClick={() => { setInfo(false); setList(true) }}>Projects as a list</button></li>
              <li><button aria-pressed={noise} onClick={() => { sound.setSound(!noise); localStorage.setItem('station-sound', noise ? 'off' : 'on'); setNoise(!noise) }}>{noise ? 'Turn sound off' : 'Turn sound on'}</button></li>
            </ul>
          )}
        </nav>
      )}
      {list && <Directory onClose={() => setList(false)} onRide={(id) => { if (stageNow.current === 'moving') return; void ride(id) }} />}
    </main>
  )
}
const TIA = 'This is Tia, my dog. The Hong Kong subway does not normally allow dogs.'

function LineList({ seen, onPick }: { seen: Set<string>; onPick: (id: string) => void }) {
  return (
    <div className="st-strip" data-lenis-prevent>
      <h2><span lang="zh-Hant">路綫圖</span> Pick a stop</h2>
      <ul>
        {STATIONS.map((s) => (
          <li key={s.id} style={{ '--c': LINES[s.line].color } as React.CSSProperties}>
            <button onClick={() => onPick(s.id)}><b lang="zh-Hant">{s.zh}</b><span>{s.project}<small>{s.en}</small></span>{seen.has(s.id) && <i>visited</i>}</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Run something every frame for a while. */
function during(secs: number, f: (k: number) => void) {
  return new Promise<void>((ok) => {
    let last = performance.now(), k = 0
    const go = () => {
      const now = performance.now()
      k = Math.min(1, k + ((now - last) / 1000 / secs) * hurry)
      last = now
      f(k)
      if (k < 1) requestAnimationFrame(go)
      else ok()
    }
    go()
  })
}
/** A braking train: full speed at first, then an even slow-down to a stop. */
const slide = (e: Engine, a: number, b: number, secs: number) => during(secs, (k) => { e.train.position.x = b + (a - b) * (1 - k) ** 2.1 })
const slideDoors = (e: Engine, a: number, b: number, secs: number) => during(secs, (k) => e.setDoors(a + (b - a) * k))
const swing = (e: Engine, lane: number, a: number, b: number, secs: number) => during(secs, (k) => e.setGate(lane, a + (b - a) * k))
