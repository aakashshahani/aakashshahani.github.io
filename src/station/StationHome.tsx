import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import * as THREE from 'three'
import { profile, resumes } from '../data/content'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { useSeo } from '../lib/useSeo'
import { byId, STATIONS, type Station } from './data'
import { Hall, Platform } from './dress'
import { Engine, POSES } from './engine'
import { mapSvg } from './map'
import { Caption, Directory, Screen } from './Panels'
import { drawBoard, drawGate, loadFonts } from './signs'
import * as sound from './sound'
import './station.css'

type Stage = 'loading' | 'hall' | 'moving' | 'map' | 'train' | 'flat'
interface World { e: Engine; hall: Hall; plat: Platform }

/** A click while something is moving hurries it along. */
let hurry = 1
const wait = (s: number) => during(s, () => {})
const has3d = () => { try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false } }
const clock = (tz: string) => new Date().toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' })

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

export default function StationHome() {
  useSeo(`${profile.name}, ${profile.role}`, profile.intro)
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<World | null>(null)
  const reduced = usePrefersReducedMotion()
  const calm = useRef(reduced)
  const [stage, setStage] = useState<Stage>('loading')
  const [at, setAt] = useState<Station | null>(null)
  const [next, setNext] = useState<Station | null>(null)
  const [dark, setDark] = useState(true)
  const [list, setList] = useState(false)
  const [info, setInfo] = useState(false)
  const [noise, setNoise] = useState(() => localStorage.getItem('station-sound') !== 'off')
  const [seen, setSeen] = useState<Set<string>>(new Set())
  const [tapped, setTapped] = useState(false)
  const [says, setSays] = useState('')
  const [box, setBox] = useState<React.CSSProperties>({})
  const [narrow, setNarrow] = useState(false)
  const stageNow = useRef(stage)
  const eta = useRef('1 min')
  const tv = useRef<HTMLDivElement>(null)
  const rest = useRef({ width: 0, height: 0 })
  useEffect(() => { calm.current = reduced }, [reduced])

  const to = useCallback((s: Stage) => {
    stageNow.current = s
    hurry = 1
    const e = world.current?.e
    if (e && s !== 'hall') { e.lean.set(0, 0); e.look.set(0, 0) }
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

  // the building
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
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016)
      const real = t - last
      last = t
      if (document.hidden) return
      // standing still in the train or at the map, leave the graphics card to the project
      const still = !e.settling && (stageNow.current === 'train' || stageNow.current === 'map')
      if (still && ++frames % (stageNow.current === 'train' ? 12 : 3)) return
      e.step(dt, hurry)
      world.current!.hall.step(dt)
      e.render()
      if (tv.current) pin(tv.current, e, rest.current)
      if (!still) {
        slow = real > 21 ? slow + 1 : Math.max(0, slow - 1)
        if (slow > 24 && e.scale > 0.55) { e.scale = Math.max(0.55, e.scale - 0.15); slow = 0; size() }
      }
    }
    void (async () => {
      try {
        await Promise.all([e.load(), e.loadHall(), loadFonts()])
        if (!alive) return
        const w = (world.current = { e, hall: new Hall(e), plat: new Platform(e) })
        size()
        e.pose(calm.current ? POSES.hall : POSES.tia)
        await wait(0.4)
        e.captureAll('hall')
        // get the platform ready too, so the first ride does not stutter
        w.plat.set(STATIONS[0])
        e.captureAll('platform')
        e.platform.visible = true
        await e.renderer.compileAsync(e.scene, e.camera)
        e.show('hall')
        if (import.meta.env.DEV) Object.assign(window, { __st: { ...w, byId, POSES, ready: true } })
        if (!alive) return
        raf = requestAnimationFrame(loop)
        const id = location.hash.slice(1)
        if (byId(id)) void ride(id)
        else {
          setDark(false)
          if (!calm.current) {
            // it opens on Tia, then walks back until the whole hall is in view
            to('moving')
            await wait(1.5)
            await e.go(POSES.hall, 2.6)
          }
          if (alive) to('hall')
        }
      } catch (err) {
        console.error(err)
        to('flat')
      }
    })()
    const lean = (ev: PointerEvent) => { if (!calm.current && ev.pointerType === 'mouse' && stageNow.current !== 'train' && stageNow.current !== 'map') e.lean.set((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1) }
    addEventListener('resize', size)
    addEventListener('pointermove', lean)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      removeEventListener('resize', size)
      removeEventListener('pointermove', lean)
      e.renderer.dispose()
      world.current = null
    }
    // the building is put up once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // sound is on unless it was turned off, but a browser only allows it after a click or a key
  useEffect(() => {
    if (!noise) return
    const begin = () => { sound.setSound(true); off() }
    const off = () => { removeEventListener('pointerdown', begin); removeEventListener('keydown', begin) }
    addEventListener('pointerdown', begin)
    addEventListener('keydown', begin)
    return off
  }, [noise])

  // in the train, drag to look around
  const grab = useRef<{ x: number; y: number; lx: number; ly: number } | null>(null)
  const drag = {
    onPointerDown: (ev: React.PointerEvent) => {
      const e = world.current?.e
      if (!e || stageNow.current !== 'train') return
      grab.current = { x: ev.clientX, y: ev.clientY, lx: e.look.x, ly: e.look.y }
      ev.currentTarget.setPointerCapture(ev.pointerId)
    },
    onPointerMove: (ev: React.PointerEvent) => {
      const g = grab.current, e = world.current?.e
      if (!g || !e) return
      e.look.set(g.lx + ((ev.clientX - g.x) / innerWidth) * 2.6, Math.max(-0.45, Math.min(0.45, g.ly + ((ev.clientY - g.y) / innerHeight) * 1.1)))
    },
    onPointerUp: () => { grab.current = null },
    onPointerCancel: () => { grab.current = null },
  }

  // clocks over the gates, and the display on the platform
  useEffect(() => {
    const t = setInterval(() => {
      const w = world.current
      if (!w) return
      const now = w.e.room_ === 'hall' ? `${clock('Asia/Hong_Kong')}|${clock('America/New_York')}` : `${w.plat.station.id}|${eta.current}`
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

  const cut = useCallback(async (change: () => void) => {
    setDark(true)
    await wait(0.38)
    change()
    await wait(0.08)
    setDark(false)
  }, [])

  const tapIn = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'hall') return
    to('moving')
    setTapped(true)
    if (calm.current) {
      await cut(() => { w.e.pose(POSES.map); to('map'); place() })
      return
    }
    await wait(0.32)
    sound.tap()
    const open = w.e.go(POSES.gate, 1.5)
    void swing(w.e, 0, 1, 0.45, 0.2)
    await open
    await w.e.go(POSES.map, 1.7)
    to('map')
    place()
  }, [cut, place, to])

  const ride = useCallback(async (id: string) => {
    const w = world.current
    const s = byId(id)
    if (!w || !s || stageNow.current === 'moving') return
    const { e, plat } = w
    const inside = stageNow.current === 'train'
    to('moving')
    setList(false)
    history.replaceState(null, '', `#${id}`)
    setNext(s)
    const arrive = () => { setAt(s); setSeen((v) => new Set(v).add(id)) }
    if (inside) {
      // already on board: the doors shut and the train runs to the next stop
      sound.doorChime()
      sound.announce({ yue: `下一站，${s.zh}。`, cmn: `下一站，${s.zh}。`, en: `Next station, ${s.en}.` })
      if (!calm.current) {
        sound.train(1.8)
        e.shake = 1
        await wait(1.8)
        e.shake = 0
      }
      plat.set(s)
      e.captureAll('platform')
      arrive()
    } else {
      await cut(() => {
        plat.set(s)
        e.setDoors(0)
        e.captureAll('platform')
        e.show('platform')
        e.train.position.x = calm.current ? 0 : 60
        e.pose(calm.current ? POSES.inside : POSES.platform)
      })
      if (!calm.current) {
        eta.current = '1 min'
        sound.chime()
        sound.announce({ yue: `往${s.zh}列車即將到達，請先讓車上乘客落車。`, cmn: `往${s.zh}列车即将到达，请先让车上乘客下车。`, en: `The train to ${s.en} is arriving. Please let passengers exit first.` })
        eta.current = 'Arriving'
        sound.train(2.5)
        await slide(e, 60, 0, 2.5)
        sound.doorChime()
        void slideDoors(e, 0, 1, 1.1)
        await e.go(POSES.door, 1.2)
        await e.go(POSES.inside, 1.1)
        e.setDoors(0)
      }
      arrive()
    }
    setNext(null)
    to('train')
    e.step(0)
    place()
    requestAnimationFrame(() => document.getElementById('st-title')?.focus({ preventScroll: true }))
  }, [cut, place, to])

  const toMap = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current === 'moving') return
    to('moving')
    setAt(null)
    history.replaceState(null, '', location.pathname)
    await cut(() => { w.e.show('hall'); w.e.pose(POSES.map); to('map'); place() })
  }, [cut, place, to])

  const toHall = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'map') return
    to('moving')
    if (calm.current) await cut(() => w.e.pose(POSES.hall))
    else await w.e.go(POSES.hall, 2)
    w.e.setGate(2, 0)
    setTapped(false)
    to('hall')
  }, [cut, to])

  const hello = (ev: React.MouseEvent) => {
    const w = world.current
    if (stageNow.current === 'moving') hurry = 6
    if (!w || stageNow.current !== 'hall') return
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2), w.e.camera)
    if (ray.intersectObject(w.hall.tia).length) {
      w.hall.pat()
      sound.woof()
      setSays('This is Tia, my dog. The Hong Kong subway does not normally allow dogs.')
      if (!calm.current) void w.e.go(POSES.tia, 1.6)
      setTimeout(() => {
        setSays('')
        if (stageNow.current === 'hall' && !calm.current) void w.e.go(POSES.hall, 1.8)
      }, 5200)
    } else if (ev.clientY > innerHeight * 0.35 && Math.abs(ev.clientX / innerWidth - 0.5) < 0.16) void tapIn()
  }

  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || list) return
      if (stageNow.current === 'train') void toMap()
      else if (stageNow.current === 'map') void toHall()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [list, toHall, toMap])

  const svg = useMemo(() => ({ __html: mapSvg({ live: true, visited: seen }) }), [seen])
  const pick = (el: EventTarget) => { const id = (el as Element).closest?.('.stop')?.getAttribute('data-id'); if (id) void ride(id) }
  const after = at ? STATIONS[(STATIONS.indexOf(at) + 1) % STATIONS.length] : null

  if (stage === 'flat') return <main className="st-flat"><h1 className="sr-only">{profile.name}, {profile.role}</h1><Directory /></main>
  return (
    <main className="st" data-stage={stage}>
      <h1 className="sr-only">{profile.name}, {profile.role}</h1>
      <canvas ref={canvas} onClick={hello} {...drag} aria-label="A Hong Kong subway station. Tia the dog is lying on a bench by the ticket gates." role="img" />

      {stage === 'map' && !narrow && (
        <div
          className="st-map" style={box} dangerouslySetInnerHTML={svg}
          onClick={(ev) => pick(ev.target)}
          onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(ev.target) } }}
        />
      )}
      {stage === 'map' && narrow && <LineList seen={seen} onPick={(id) => void ride(id)} />}
      {at && (stage === 'train' || stage === 'moving') && (
        <div ref={narrow ? undefined : tv} className={`st-tv ${narrow ? 'full' : ''} ${next ? 'off' : ''}`} style={narrow ? undefined : box}>
          <Screen key={at.id} s={at} />
          {next && <div className="st-next" role="status"><small>下一站 Next station</small><b lang="zh-Hant">{next.zh}</b><span>{next.en}</span></div>}
        </div>
      )}

      {at && stage === 'train' && <Caption key={at.id} s={at} next={after!} onNext={() => void ride(after!.id)} onMap={() => void toMap()} />}

      <div className={`st-dark ${dark ? 'on' : ''}`} aria-hidden>
        {stage === 'loading' && <div className="st-load"><i /><span>Opening the station</span></div>}
      </div>

      {stage === 'hall' && (
        <button className={`st-card ${tapped ? 'go' : ''}`} onClick={() => void tapIn()}>
          <span className="face"><b lang="zh-Hant">全日通</b><i>Day pass</i><em>9 stops</em></span>
          <span className="say">Tap in</span>
        </button>
      )}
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
      {list && <Directory onClose={() => setList(false)} onRide={(id) => void ride(id)} />}
    </main>
  )
}

function LineList({ seen, onPick }: { seen: Set<string>; onPick: (id: string) => void }) {
  return (
    <div className="st-strip" data-lenis-prevent>
      <h2><span lang="zh-Hant">路綫圖</span> Pick a stop</h2>
      <ul>
        {STATIONS.map((s) => (
          <li key={s.id} data-line={s.line}>
            <button onClick={() => onPick(s.id)}><b lang="zh-Hant">{s.zh}</b><span>{s.en}</span>{seen.has(s.id) && <i>visited</i>}</button>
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
      if (k < 1) setTimeout(go, 12)
      else ok()
    }
    go()
  })
}
/** A braking train: full speed at first, then an even slow-down to a stop. */
const slide = (e: Engine, a: number, b: number, secs: number) => during(secs, (k) => { e.train.position.x = b + (a - b) * (1 - k) ** 2.1 })
const slideDoors = (e: Engine, a: number, b: number, secs: number) => during(secs, (k) => e.setDoors(a + (b - a) * k))
const swing = async (e: Engine, a: number, b: number, secs: number, delay: number) => { await wait(delay); await during(secs, (k) => e.setGate(2, a + (b - a) * k)) }
