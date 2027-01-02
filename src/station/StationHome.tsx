import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import * as THREE from 'three'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { read, write } from '../lib/store'
import { useSeo } from '../lib/useSeo'
import { Between } from './between'
import type { Abroad, Far } from './abroad'
import { COLOURS, RUNNERS } from './runners'
import { after, bound, byId, LINES, REELS, SHOPS, START, STATIONS, WALLS, type ReelId, type Station } from './data'
import { Hall, Platform } from './dress'
import { Turns } from './steady'
import { ease, Engine, open as outdoors, POSES, type Pose } from './engine'
import { Harbour } from './harbour'
import { christmas } from './neon'
import { FIR } from './street'
import { mapSvg } from './map'
import { fare } from './city/meter'
import { About, Caption, Desk, Directory, Finish, Flood, Lesson, Menu, Pad, Passage, RaceCard, Screen, Skyline, Splats, Stall, Surge, type Fortune } from './Panels'
import { ShopCard } from './Shops'
import { card as about } from './guide'
import { today } from './old'
import { Typhoon } from './Typhoon'
import { Crowd, later, Passers, send, Walker, type Ground, type Stop } from './people'
import { BENCHES, Extras, LIFT, STAMP } from './extras'
import type { Room } from './materials'
import { drawBoard, drawGate, loadFonts } from './signs'
import { letGo, pull, reins } from './reins.ts'
import * as sound from './sound'
import { Chatter, SHOT, SOLD, TREAT, type Line, YELL } from './chatter'
import { DEEDS, FLAT_SEATS, route, type Deed } from './flatplan'
import { BUTTON as PRESS } from './lobbyplan'
import { PRINTS_VIEW } from './flatprints'
import { COUNTER, SEATS, STOPS as STANDS } from './stands'
import { bumps } from './bump'
import { stir } from './city/stir'
import { TUBE } from './city/isle-map'
import { approach, LONG } from './city/big/approach'
import type { Sign } from './poses'
import './hands.css'
import { TOUR, along, type Shot } from './tour'
import './station.css'
import Clip from './Clip'
import { Chess } from './Chess'
import Cable from './Cable'
import { Duel } from './Duel'
import { isTrade } from './exchange/duel'
import { isLetter, words } from './letter'
import SkyNote from './SkyNote'
import { Mark } from './mark'
import { under, type Thing } from './near'
import LineBar from './LineBar'
import { placeOf, PLACES, type Sight } from './places'
import { arrival, POSTERS } from './poster'
import FerryName from './FerryName'
import { bars, clearOf } from './labels'
import { LANTERNS } from './lanterns'

type Stage = 'loading' | 'harbour' | 'hall' | 'moving' | 'map' | 'train' | 'tour' | 'flat' | Far
interface World { e: Engine; harbour: Harbour; man: Walker; hall: Hall; plat: Platform; between: Between; crowd: Crowd; out: Passers; in_: Passers; extras: Extras; far: Abroad }
/** Places where he is on his own two feet. */
/** where the government's 3D map is on show, which asks to be named as the source */
const InsideCard = lazy(() => import('./InsideCard'))
const WaterCard = lazy(() => import('./WaterCard'))
const REAL: string[] = ['city', 'peak', 'ferry', 'rooms', 'landing']
const AFOOT: string[] = ['harbour', 'hall', 'night', 'ferry', 'peak', 'market', 'court', 'dawn', 'races', 'cafe', 'floor', 'city', 'rooms', 'landing']
const FAR: Record<Far, { loading: string; hash: string }> = { night: { loading: 'Walking up to the street', hash: 'street' }, ferry: { loading: 'Boarding the ferry', hash: 'ferry' }, peak: { loading: 'Going up the Peak', hash: 'peak' }, market: { loading: 'Walking to the night market', hash: 'market' }, court: { loading: 'Up to the court', hash: 'court' }, dawn: { loading: 'Taking the cable car', hash: 'buddha' }, races: { loading: 'Off to the races', hash: 'races' }, cafe: { loading: 'Finding a table', hash: 'cafe' }, floor: { loading: 'Opening the market', hash: 'trading' }, city: { loading: 'Coming in over the harbour', hash: 'city' }, rooms: { loading: 'Going up to the flat', hash: 'flat' }, landing: { loading: 'Out to the lift', hash: 'lift' } }
/** A place's address: #street, #ferry, #peak, or a shop on the street. */
/** Is there memory to spare for a city nobody has asked for yet? Browsers that do not say are taken to have it. */
const roomy = () => { const n = navigator as { deviceMemory?: number; connection?: { saveData?: boolean } }; return (n.deviceMemory ?? 16) > 8 && !n.connection?.saveData }
const faraway = (what: string): Far | null => (what === 'inside' || what === 'water' || ERRANDS.includes(what) ? 'city' : SHOPS.includes(what) ? 'night' : isTrade(what) ? 'floor' :  ((Object.keys(FAR) as Far[]).find((f) => FAR[f].hash === what) ?? null))
/** Things to do in the city with an address of their own: he gets there and does them. */
/** places where he walks about freely: until his first step it says how */
const FREE = ['city', 'night', 'market', 'court', 'peak']
const ERRANDS = ['taxi', 'fly', 'chess', 'lorry', 'cantonese', 'typhoon']
/** What the address asks for, in today's words. */
const address = () => today(location.hash.slice(1))

/** The map, all of it. The engine widens the view for narrow windows, up to 1.75 times; an upright tablet needs a little more. */
const mapView = () => ({ ...POSES.map, fov: Math.max(POSES.map.fov, 2 * Math.atan((0.62 * innerHeight) / (1.75 * innerWidth)) * (180 / Math.PI)) })

/** How sharp to draw. When frames come slowly the picture is made a little coarser, and if that did not
 * make them any quicker (the processor is what is slow, not the graphics card) it goes back. */
class Sharpness {
  private took: number[] = []
  private before = 0
  private was = 1
  private least = 0.55
  private quick = 0
  private tries = 3
  private rest = 0
  private gave = 0
  private kept = true
  next(ms: number, scale: number) {
    if (ms > 250) return scale // a pause, not a slow frame
    if (this.took.push(ms) < 45) return scale
    const mid = this.took.sort((a, b) => a - b)[22]
    this.took = []
    if (this.before) {
      const helped = mid < this.before * 0.92
      this.before = 0
      if (!helped) { this.least = this.was; return this.was }
    }
    // some browsers are slowed by how many things there are, not by the pixels: then a coarse picture gains nothing, and it gets its sharpness back
    if (this.gave) {
      const cost = mid > this.gave * 1.08
      this.gave = 0
      if (cost) { this.kept = false; return this.was }
      this.least = scale
    }
    if (mid >= 21 && scale < 1 && scale <= this.least && this.kept && (ease.level === 0 || ease.level === 3) && ++this.rest > 1) { this.rest = 0; this.gave = mid; this.was = scale; return Math.min(1, scale + 0.15) }
    if (mid < 21 && scale < 1 && this.tries && ++this.quick > 14) { this.quick = 0; this.tries--; return Math.min(1, scale + 0.15) } // it may only have been busy for a while
    if (mid < 21 || scale <= this.least) return scale
    this.before = mid
    this.was = scale
    return Math.max(this.least, scale - 0.15)
  }
}

/** A click while something is moving hurries it along. */
let hurry = 1
/** On the Island side of the harbour. */
const southOf = (q: Station) => q.line === 'island' || q.id === 'exchange'
const wait = (s: number) => during(s, () => {})
/** Up at what the drones write, and how many metres of sky there are from side to side where they do. */
const SKY = { p: [0.4, 2.2, -2.5] as [number, number, number], t: [390, 118, -520] as [number, number, number], fov: 40 }
const SKY_WIDE = () => (313 * innerWidth) / Math.max(1, innerHeight)
const engine = (c: HTMLCanvasElement) => { try { return new Engine(c) } catch { return null } }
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
  edges: [-6.1, 6.1, -11.4, 14.5], camera: [-6.2, 6.2, -8.6, 14.6], back: 2.75, roof: 3.0,
  solid: [[-4.95, -4.15, 4.95, 5.75], [4.15, 4.95, 4.95, 5.75]],
  blocks: [
    [-3.1, 3.1, -20, -8.65], [-7, -5.45, -20, -8.65], [5.45, 7, -20, -8.65],
    [-4.95, -4.15, 4.95, 5.75], [4.15, 4.95, 4.95, 5.75], [-3.2, -1.15, 9.5, 10.35], [1.15, 3.2, 9.5, 10.35], [-2.42, -1.9, 10.35, 10.68], [-1.0, -0.64, 9.6, 9.9],
    [-6.5, -2.33, 2.6, 2.7], [2.33, 6.5, 2.6, 2.7], ...[0, 1, 2, 3, 4, 5].map((i) => [(i - 2.5) * 0.88 - 0.02, (i - 2.5) * 0.88 + 0.02, 1.9, 3.4] as [number, number, number, number]), ...LANES,
  ],
}
/** His first steps in the city. On an upright screen he turns to the wall by the water, which would lie outside the picture. */
const FIRST = (): [number, number][] => (innerWidth < innerHeight ? [[-172.6, 177.6], [-170.9, 176.6]] : [[-172.6, 177.6]])
const DOOR: [number, number, number, number] = [-0.55, 0.55, -0.45, 0.25]
const PLATFORM: Ground = {
  edges: [-27, 27, -2.3, 4.3], camera: [-28, 28, 0.35, 4.9], back: 2.5, roof: 2.35,
  blocks: [[-40, -0.55, -0.45, 0.25], [0.55, 40, -0.45, 0.25], ...[-21, -15, -9, -3, 3, 9, 15, 21].map((x) => [x - 0.42, x + 0.42, 2.94, 3.76] as [number, number, number, number]), DOOR],
}
const CAR: Ground = {
  edges: [-26, 26, -2.2, -0.62], camera: [-27, 27, -2.55, -0.45], back: 1.5, roof: 1.98,
  blocks: Array.from({ length: 9 }, (_, i) => (i - 4) * 6).flatMap((x) => [[x + 1.2, x + 4.8, -0.95, -0.2], [x + 1.6, x + 4.4, -3, -2.12]] as [number, number, number, number][]),
}

/** A train standing at a platform with its doors open: one place, in two halves. */
const SIDES = Array.from({ length: 10 }, (_, i) => [(i - 5) * 6 + 0.56, (i - 4) * 6 - 0.56, -0.42, 0.2] as [number, number, number, number])
const STOP: Ground = {
  edges: [-26, 26, -2.2, 4.75], camera: [-27, 27, -2.55, 4.95], back: 2.3, roof: 2.35,
  blocks: [...CAR.blocks, ...SIDES, ...PLATFORM.blocks.slice(2, -1), ...LIFT.blocks, ...BENCHES, STAMP.block],
  solid: [...PLATFORM.blocks.slice(2, -1), ...LIFT.blocks],
  lens: (cx, cz, x, z) => {
    const door = Math.round(x / 6) * 6, through = Math.abs(cx - door) < 0.44
    if (z < -0.35) { if (cz > -0.45 && !through) cz = -0.45 } else if (cz < 0.4 && !through) cz = 0.4
    return [cx, cz, cz < 0.3 ? 1.98 : 2.35]
  },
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

const TITLE = 'Hong Kong in 3D: walk, fly or take a taxi'
const SAYS = 'The harbour front of Hong Kong at night, in your browser. Walk along the water, fly a helicopter, drive a red taxi, or sit out a typhoon.'

export default function StationHome() {
  useSeo(TITLE, SAYS)
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<World | null>(null)
  const inside = useRef<Promise<void> | null>(null)
  const byRoad = useRef<Promise<void> | null>(null) // people and the way to the places further off, long before the station is done
  const up = useRef(false)
  const byKey = useRef(false)
  useEffect(() => {
    const key = () => { byKey.current = true }, touch = () => { byKey.current = false }
    addEventListener('keydown', key, true)
    addEventListener('pointerdown', touch, true)
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', touch, true) }
  }, [])
  const reduced = usePrefersReducedMotion()
  const calm = useRef(reduced)
  const [stage, setStage] = useState<Stage>('loading')
  const [at, setAt] = useState<Station | null>(null)
  const [next, setNext] = useState<Station | null>(null)
  const [dark, setDark] = useState(true)
  const [late, setLate] = useState('')
  const [ahead, setAhead] = useState<Far | null>(null) // the place that is still being built: a picture of it is shown meanwhile, which then comes to life
  /** what the places further off show on the page */
  const [shop, setShop] = useState('')
  const [peek, setPeek] = useState('') // on the front page: the sign whose card is open
  const [hour, setHour] = useState('dusk') // out in the city
  const [driving, setDriving] = useState(false)
  const [cable, setCable] = useState(false) // on the way up to the Buddha
  const [flying, setFlying] = useState(false)
  /** in the tunnel, or on the island */
  const [side, setSide] = useState<'' | 'below' | 'over'>('')
  /** the walls in the city seen so far, and whether all of them just have been */
  const [walls, setWalls] = useState<string[]>([])
  /** between two shots of the tour: the last picture stays */
  const held = useRef(false)
  const seenNow = useRef(walls); useEffect(() => { seenNow.current = walls }, [walls])
  const job = useRef<HTMLElement>(null)
  const [done, setDone] = useState(false)
  const [loose, setLoose] = useState(false) // the wave has been let go
  const [typhoon, setTyphoon] = useState(false)
  const [tide, setTide] = useState(-1) // how far the sea is raised by hand; below nought, not at all
  const dial = useRef<HTMLElement>(null) // how fast
  const [stall, setStall] = useState('') // where he is standing in the market
  const [stick, setStick] = useState<Fortune | null>(null)
  const shaking = useRef(false)
  const [shakes, setShakes] = useState(false)
  const [tale, setTale] = useState(-1)
  const [scoped, setScoped] = useState(false) // beside the binoculars
  const [scope, setScope] = useState(false) // looking through them
  const scopeNow = useRef(false)
  const names = useRef<HTMLDivElement>(null)
  const [riding, setRiding] = useState(false) // upstairs on the tram
  const [list, setList] = useState(false)
  const [info, setInfo] = useState(false)
  const [noise, setNoise] = useState(() => read('station-sound') !== 'off')
  const [seen, setSeen] = useState<Set<string>>(new Set())
  const [says, setSays] = useState('')
  const [tag, setTag] = useState<{ name: string; x: number; y: number; hot?: boolean } | null>(null)
  const [box, setBox] = useState<React.CSSProperties>({})
  const [narrow, setNarrow] = useState(false)
  const [roam, setRoam] = useState(false) // walking about in the train
  const [walked, setWalked] = useState(false)
  const [opening, setOpening] = useState(false) // the first look at the city, before you can walk
  /** at the ice cream van's hatch, and whether the round has been bought */
  const [van, setVan] = useState(false)
  const [treated, setTreated] = useState(false)
  const deal = (sell: boolean) => { sound.tap(); world.current?.man.move.gesture(sell ? 'talk' : 'excited') }
  const treat = useRef(() => {})
  /** beside the friends, and the photo taken with them */
  const [pals, setPals] = useState(false)
  const [meal, setMeal] = useState<Walker['meal']>(null) // what he is eating
  const [chair, setChair] = useState<{ sat: boolean; go: () => void } | null>(null) // a seat near by, or the one he is on
  const [fir, setFir] = useState(false) // by the Christmas tree
  const [photo, setPhoto] = useState('')
  /** the 60 second round on the trading floor: a link to somebody's round, '' for one of your own, null for none */
  const [trade, setTrade] = useState<string | null>(() => (isTrade(location.hash) ? location.hash : null))
  useEffect(() => { if (stage === 'floor') return () => setTrade(null) }, [stage])
  const postcard = useRef(async () => {}), posing = useRef(false)
  /** a caption for a while; the next one starts its own time */
  const until_ = useRef(0)
  const tell = useCallback((text: string, ms: number) => { clearTimeout(until_.current); setSays(text); until_.current = window.setTimeout(() => setSays((v) => (v === text ? '' : v)), ms) }, [])
  const [gone, setGone] = useState(false) // the picture broke off, and cannot come back by itself
  const [been, setBeen] = useState<Set<string>>(() => { try { return new Set(JSON.parse(read('station-places') ?? '[]') as string[]) } catch { return new Set() } })
  const [tried, setTried] = useState<Set<string>>(() => { try { return new Set(JSON.parse(read('station-sights') ?? '[]') as string[]) } catch { return new Set() } })
  const triedNow = useRef(tried)
  useEffect(() => { triedNow.current = tried; write('station-sights', JSON.stringify([...tried])) }, [tried])
  useEffect(() => { write('station-places', JSON.stringify([...been])) }, [been])
  /** one more thing he has tried */
  const did = useCallback((id: string) => setTried((was) => (was.has(id) ? was : new Set(was).add(id))), [])
  /** the stop the train on the line stands at, or is on its way to */
  const [bound_, setBound] = useState('harbour')
  useEffect(() => { const id = placeOf(stage); if (!id) return; setBound(id); setBeen((was) => (was.has(id) ? was : new Set(was).add(id))) }, [stage])
  const snap = useRef(async (_tree?: boolean) => {})
  /** which button was pressed before there was anything to walk into */
  const [asked, setAsked] = useState('')
  /** the first view, as a picture, until the real one is there. A link to one stop skips the harbour */
  const [still] = useState(() => !byId(address())), [first, setFirst] = useState(() => faraway(address())) // an address that leads straight to a place: its picture is there from the start
  useLayoutEffect(() => { document.getElementById('front')?.remove() }, []) // index.html's own first picture
  const [linked] = useState(() => byId(address()))
  const [letter, setLetter] = useState<{ from: string } | null>(null) // words for the drones: open, and what a link brought
  const letterNow = useRef(letter), sent = useRef(words(location.hash))
  useEffect(() => { letterNow.current = letter }, [letter])
  const keen = useRef(faraway(address()) || ['#tour', '#map'].includes(location.hash) ? address() : '') // what was asked for meanwhile: 'in', 'map' or an address
  const [stamps, setStamps] = useState<string[]>(() => { try { return JSON.parse(read('station-stamps') ?? '[]') as string[] } catch { return [] } })
  const [fresh, setFresh] = useState('') // the stamp just pressed
  const [again, setAgain] = useState(false) // which was there already
  const stampsNow = useRef(stamps)
  useEffect(() => { stampsNow.current = stamps }, [stamps])
  const [talk, setTalk] = useState<Line | null>(null)
  const bubble = useRef<HTMLParagraphElement>(null)
  const stageNow = useRef(stage)
  const roamNow = useRef(false)
  const eta = useRef('1 min')
  const tv = useRef<HTMLDivElement>(null)
  const rest = useRef({ width: 0, height: 0 })
  useEffect(() => { calm.current = reduced }, [reduced])

  const to = useCallback((s: Stage) => {
    if (stageNow.current === 'flat') return // the list has taken over; whatever was going on is off
    stageNow.current = s
    setDriving(false)
    hurry = 1
    const w = world.current
    if (w) {
      if (!AFOOT.includes(s)) { w.e.lean.set(0, 0); w.e.look.set(0, 0) }
      w.man.on = AFOOT.includes(s)
      w.man.keys.clear()
    }
    if (scopeNow.current && s !== 'peak') { scopeNow.current = false; setScope(false); if (w) w.man.root.visible = true }
    roamNow.current = false
    setRoam(false)
    setSays('')
    setStage(s)
    if (s === 'flat') sound.sleep(true) // that page has no button for it
    // something else was asked for on the way here
    if (keen.current && s !== 'moving' && s !== 'loading' && s !== 'flat') { const k = keen.current; keen.current = ''; setTimeout(() => act.current(k), 0) }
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

  // the picture sits in the screen's frame from its first moment, before the next drawn frame
  useLayoutEffect(() => { const w = world.current; if (w && tv.current) pin(tv.current, w.e, rest.current) }, [stage, box, roam, at])

  /** What is heard of wherever we are now, and nothing of anywhere else. */
  const ambience = () => {
    const r = world.current?.e.room_ ?? ''
    sound.harbour(r === 'harbour' || r === 'ferry' || r === 'city')
    sound.street(r === 'night' || r === 'city')
    sound.hill(['peak', 'court', 'dawn'].includes(r))
    if (!['market', 'races', 'cafe', 'floor'].includes(r)) sound.field(false) // those see to it themselves, as he moves
  }
  /** The first pictures of a new place take longest: draw them behind the curtain. */
  const drawn = async () => { const e = world.current?.e; await e?.rest(); await e?.rest() }
  /** he came down to the station from the city, and goes back up to it */
  const street = useRef(false)
  /** Where the browser's Back button leads: every place is a page of its own in its history. */
  const here = useRef(''), returning = useRef('')
  const mark = useCallback((where: string, hash = '') => {
    const url = (h: string) => location.pathname + (h ? `#${h}` : ''), { st: _, h, ...rest } = (history.state ?? {}) as { st?: string; h?: string }
    if (location.hash === '#places') history.replaceState(history.state, '', url(h ?? '')) // the list lay over it
    const same = here.current === where || !!returning.current // on the way back: the entry is there already
    here.current = where; returning.current = ''
    history[same ? 'replaceState' : 'pushState']({ ...rest, st: where, h: hash }, '', url(hash))
  }, [])
  useEffect(() => {
    const hash = address(), known = !!byId(hash) || !!faraway(hash) || hash === 'map'
    here.current = known ? hash : 'harbour'
    history.replaceState({ ...(history.state as object | null), st: here.current, h: known ? hash : '' }, '', known ? `#${hash}` : undefined)
  }, [])
  /** one change of scene at a time */
  const busy = useRef(false)
  /** on the way in over the water: what puts him on the ground at once */
  const land = useRef<(() => void) | null>(null), [inbound, setInbound] = useState(false)
  /** since when the curtain is down over a change of scene (0: it is not) */
  const shut = useRef(0)
  /** Through black, or a picture of the place that is still being built; or straight, as in a film: the last picture stays until the first of the next one is drawn. */
  const cut = useCallback(async (change: () => void | Promise<void>, straight = false, more = false, picture: Far | null = null) => {
    busy.current = true
    if (straight) held.current = true
    else { setAhead(picture); setDark(true); shut.current = performance.now(); await wait(0.38) }
    const far = world.current?.far
    far?.land() // the harbour goes back where it belongs
    far?.hush()
    try { await change() } catch (err) { console.error(err); to('flat') } // a file that never came: everything is on the list
    if (world.current?.far) world.current.far.paused = false
    ambience()
    held.current = false; shut.current = 0; setFirst(null)
    if (!straight) await drawn()
    busy.current = false
    if (!straight && !more) setDark(false) // `more`: another change follows at once, and nobody need see this one
  }, [to])

  /** The station may still be going up. */
  const built = useCallback(async (far = false) => {
    if (up.current || (far && world.current?.far)) return
    const e = world.current!.e
    const ease = e.hurry()
    setLate(far ? '' : 'Opening the station')
    await (far ? Promise.race([byRoad.current, inside.current]) : inside.current) // the second also ends when something never came
    setLate('')
    ease()
  }, [])

  /** Put him in the entrance hall, just inside the doors. */
  const enter = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'harbour') return
    to('moving')
    sound.harbour(false)
    await cut(async () => {
      await built()
      const { e, man } = w
      e.show('hall')
      e.hall.add(man.root)
      e.wear(man.mats, e.hallRoom)
      man.carry('')
      street.current = false
      man.put(0, 13.2, Math.PI, HALL)
      e.pose(() => man.shot())
    })
    mark('hall')
    to('hall')
    void w.man.walk([[0.35, 10.6]], 1.4)
  }, [built, cut, mark, to])

  const toMap = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current === 'moving' || stageNow.current === 'map') return
    const from = stageNow.current
    to('moving')
    setBound('map')
    setAt(null)
    mark('map')
    const { e, man } = w
    if (from === 'hall' && !calm.current) {
      await Promise.all([man.walk([[1.75, -6.4]], 2.3), e.go(mapView, 1.7)])
    } else {
      sound.harbour(false)
      await cut(async () => {
        await built()
        w.between.show(null)
        e.show('hall')
        e.hall.add(man.root)
        e.wear(man.mats, e.hallRoom)
        man.carry('')
        man.put(1.75, -6.4, Math.PI, HALL)
        e.pose(mapView)
      })
    }
    to('map')
    place()
    // someone on a keyboard goes on from the first stop
    if (byKey.current) requestAnimationFrame(() => document.querySelector<HTMLElement>('.st-map .stop, .st-strip button')?.focus({ preventScroll: true }))
  }, [built, cut, mark, place, to])

  /** Out on the platform under the entrance hall, where a train is standing. */
  const toPlatform = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'hall') return
    to('moving')
    await cut(async () => {
      await built() // by a direct link the station may still be going up
      const { e, man, plat, between, extras } = w
      between.show(null)
      plat.set(START)
      extras.set(null)
      e.train.position.x = 0
      e.setDoors(1)
      e.carLight(1)
      e.captureAll('platform')
      e.show('platform')
      e.train.add(man.root)
      e.wear(man.mats, e.room)
      aboard.current = false
      man.put(6.8, 3.9, Math.PI + 0.62, STOP)
      e.pose(() => man.shot())
    })
    setAt(null)
    mark('platform')
    to('train')
    roamNow.current = true
    setRoam(true)
    w.man.on = true
  }, [built, cut, mark, to])

  /** Up in the lift, back to the entrance hall. */
  const below = useRef(async () => {})
  const ashore = useRef(async () => {})
  const toHall = useCallback(async () => {
    const w = world.current
    if (!w || (!roamNow.current && !['train', 'night', 'peak', 'market', 'court', 'ferry', 'dawn', 'races', 'cafe', 'floor', 'city', 'rooms', 'landing'].includes(stageNow.current))) return
    if (!roamNow.current) street.current = stageNow.current === 'city'
    sound.street(false)
    sound.hill(false)
    sound.field(false)
    to('moving')
    sound.chime()
    await wait(0.35)
    await cut(async () => {
      await built()
      const { e, man } = w
      e.setDoors(0)
      e.show('hall')
      e.hall.add(man.root)
      e.wear(man.mats, e.hallRoom)
      man.carry('') // no eating or drinking past the gates
      man.put(-4.3, -9.6, 0, HALL)
      e.pose(() => man.shot())
    })
    setAt(null)
    mark('hall')
    to('hall')
    w.hall.arrive() // the lift's doors part in front of him
    void wait(0.9).then(() => w.man.walk([[-4.2, -6.6], [-3.4, -4.6]], 1.4))
  }, [built, cut, mark, to])
  useEffect(() => { below.current = toHall }, [toHall])
  // the street goes up while he looks at the screen: anywhere else the work would show as a stutter
  useEffect(() => {
    if ((stage !== 'train' && stage !== 'map') || roam || small()) return
    let off = false
    const t = setTimeout(async () => {
      // at the map, where the picture hardly moves, the rest of the city as well: whichever is picked is then there at once
      const here = world.current?.plat?.station.far
      const all: Far[] = stage === 'map' ? ['city', 'night', 'market', 'races', 'peak', 'dawn', 'cafe', 'court', 'ferry', 'floor'] : here ? [here, 'night'] : ['night']
      for (const r of all) { if (off) return; await world.current?.far?.raise(r).catch(() => {}) }
    }, stage === 'map' ? 1200 : 3500)
    return () => { off = true; clearTimeout(t) }
  }, [stage, roam])

  /** To the street, the ferry or the Peak, which are put up the first time somebody goes. */
  /** At the races: the card follows what is happening on the track. */
  const race = useCallback(() => {
    const w = world.current
    if (!w) return
    const r = w.far.races, tell = () => setCard({ stage: r.stage, mine: r.mine, order: r.order })
    r.onStage = (s) => {
      tell()
      if (s === 'done' && r.order[0] === r.mine) { sound.chime(); w.far.spots.races!.people.all.slice(0, 2).forEach((p) => p.who.move.gesture('excited')) }
    }
    r.again()
    tell()
  }, [])
  /** what the errands do once he is in the city */
  const doing = useRef<Record<string, () => void>>({})
  const pitMarket = useCallback(() => world.current?.far.floor?.market, [])
  const travel = useCallback(async (where: Far, what = '') => {
    const w = world.current, from = stageNow.current, walking = roamNow.current, wall = what.startsWith('wall:') ? what.slice(5) : ''
    if (!w || from === 'flat' || from === 'loading' || (from === 'moving' && what !== 'tram')) return
    const door = () => {
      const x = w.far.night?.shops.find((s) => s.id === what)?.x
      return x === undefined ? null : { x: x - 2.2, z: 8.2, heading: 0.5 }
    }
    if (from !== where) setBound(placeOf(where))
    const errand = ERRANDS.includes(what), over = where === 'city' && !calm.current && from !== 'tour' && what !== 'stairs' && what !== 'walk' && !wall && !errand // in by air
    const black = what === 'taxi' || what === 'fly' // those two begin with a cut of their own
    if (from === where && errand) { mark(what, what); doing.current[what]?.(); return }
    if (from === where) { const hash = SHOPS.includes(what) ? what : FAR[where].hash; if (returning.current) mark(hash, hash); const to = door(); if (to) void w.man.walk([[to.x, 8.2], [to.x + 2.1, 8.9]], 2.4); return }
    to('moving')
    sound.harbour(false)
    sound.street(false)
    sound.hill(false)
    sound.field(false)
    let board: ReturnType<typeof arrival> | null = null
    let rise: Promise<boolean> | null = null, there = false, up = where === 'dawn' && here.current !== 'buddha' && !returning.current // by cable car; Back, Forward and an address lead straight to the top
    await cut(async () => {
      await built(true)
      const { e, man, far } = w, ease = e.hurry()
      try {
        if (!far.spots[where]) { setLate(FAR[where].loading); setAhead(where) }
        const spot = await far.raise(where)
        if (where === 'city' && (!over || keen.current)) await Promise.all([far.city.painted, far.city.peopled]) // he starts close to a wall and among people, without a flight in
        if (up) await far.cable().catch((err) => { console.error(err); up = false }) // no cable car: he is at the top
        ease()
        setLate('')
        w.between.show(null)
        e.show(where)
        e.places[where]!.add(man.root)
        man.root.visible = true
        e.wear([...man.mats, ...(man.brolly?.mats ?? [])], spot.room)
        far.alight()
        const walk = what === 'walk' ? await far.city.approach(w.crowd).catch((err) => { console.error(err); return null }) : null
        if (walk) { e.wear(walk.people?.mats ?? [], spot.room); void far.city.further(w.crowd).then((q) => far.dressed(q)).catch((err) => console.warn('the walk along the water did not load', err)); if (far.city.hour < 0.5) far.city.dusk(0.34) }
        const at = walk?.start || (where === 'night' && (door() || (from === 'market' && { x: 24, z: 8.4, heading: -Math.PI / 2 }))) || (what === 'stairs' && far.city.stairs) || (where === 'market' && from === 'court' && { x: 7.4, z: 1.3, heading: -Math.PI / 2 }) || spot.start
        if (['court', 'floor', 'races'].includes(where)) man.carry('') // what he bought goes with him along the street
        man.put(at.x, at.z, at.heading, spot.ground)
        if (where === 'ferry') far.sail(calm.current ? 0.8 : 0)
        if (wall) { if (far.city.hour < 0.5) far.city.dusk(0.62); far.beside(wall) } // straight to a wall, its show running
        e.look.set(0, 0)
        // a place with a board about it: the picture takes that in first, unless he is being walked already
        if (where in POSTERS && !calm.current && !man.keys.size && !led.current.on) board = arrival(where as keyof typeof POSTERS, e.camera.aspect)
        e.pose(board ?? (() => man.shot()))
        there = true
        if (up) { rise = far.dawn.ride(man, calm.current); setCable(true) }
      } catch (err) { // no network, perhaps: he stays where he was
        console.error(err)
        ease()
        setLate('')
        // back where he was, and away from whatever sent him here, or it would happen again at once
        const back = (from === 'moving' ? 'night' : from) as Far, spot = w.far?.spots[back]
        if (!spot) return
        w.far.alight()
        w.man.root.visible = true
        if (back === 'ferry') w.far.sail(0.3)
        else w.man.put(spot.start.x, spot.start.z, spot.start.heading, spot.ground)
        w.e.pose(() => w.man.shot())
      }
    }, false, black, w.far?.spots[where] ? null : where)
    setRiding(false)
    if (black && !there) setDark(false)
    if (!there) { const was = from === 'moving' ? 'night' : from, hash = was in FAR ? FAR[was as Far].hash : ''; returning.current = hash || was; mark(hash || was, hash); to(was); if (walking) { roamNow.current = true; setRoam(true); w.man.on = true } tell(LOST, 8000); return }
    setAt(null)
    { const hash = errand || SHOPS.includes(what) ? what : FAR[where].hash; mark(hash, hash) }
    const waiting = !!keen.current // something else was chosen while this loaded: no flight in
    to(where)
    if (board) void (async () => { // two seconds on the board, cut short by a key or a press, then over to him
      const since = pressed.current
      looking.current = true // no floating signs over it meanwhile
      for (let t = 0; t < 2 && stageNow.current === where && !w.man.keys.size && pressed.current === since; t += 0.1) await wait(0.1)
      looking.current = false
      if (stageNow.current === where) void w.e.go(() => w.man.shot(), 1.1)
    })()
    if (where === 'ferry') { sound.harbour(true); sound.horn(); void w.man.walk([[-0.75, -7.4], [-1.55, -8.8], [-1.6, -11.6]], 1.25) }
    if (where === 'night') { sound.street(true); void w.man.walk(what && door() ? [[door()!.x + 2.1, 8.9]] : from === 'market' ? [[21.6, 8.4]] : [[w.far.spots.night!.start.x + 2.2, 8.5]], 1.35) }
    if (where === 'market') { sound.bazaar(true); void w.man.walk(from === 'court' ? [[5.6, 0.9]] : [[-15.6, 0.3]], 1.35) }
    if (where === 'rooms') { w.far.flat.onOut = () => void travel('landing'); void w.man.walk([[2.9, 0.75]], 1.2) }
    if (where === 'landing') {
      const { lobby } = w.far, { man, e } = w
      lobby.reset()
      const tall = e.camera.aspect < 1 // a phone sees little of the car: he stops short of the corner the picture is taken from
      lobby.onOpen = () => { if (stageNow.current === 'landing') void man.walk([[3.1, -0.4], [3.1, tall ? -1.98 : -2.25], [3.1, tall ? -1.7 : -1.85]], 1.25) }
      lobby.onAboard = () => void (tall ? e.pose(lobby.inside) : e.go(lobby.inside, 0.9)) // swung round on a phone, the picture passed against his head
      lobby.onOut = () => void travel('city', 'walk')
      void man.walk([[1.35, 0.12]], 1.2)
      void w.far.raise('city').then(() => w.far.city.approach(w.crowd)).catch(() => {}) // it comes in while the lift does
    }
    if (where === 'cafe') { sound.bazaar(true); void w.man.walk([[-2, 0], [2.3, -0.12]], 1.3) }
    if (over && !waiting) {
      // from above the Peak, between the towers and over the water, down to where he stands
      const { e, man } = w
      const begun = performance.now(); let end = LONG
      to('moving'); e.pose(() => approach((performance.now() - begun) / 1000)); sound.harbour(true); sound.horn()
      // everything stands by now: whoever has seen it, or is in a hurry, is down at once
      let down = false; const landed = new Promise<void>((ok) => { land.current = () => { down = true; land.current = null; setInbound(false); ok(); e.pose(() => man.shot()) } }); setInbound(true)
      while (!down && (end = LONG - (performance.now() - begun) / 1000) > 0) await Promise.race([wait(Math.min(end, 0.25)), landed])
      if (!down) await Promise.race([Promise.all([w.far.city.across, w.far.city.painted]), wait(2.5), landed])
      if (!down) await e.go(() => man.shot(), 2.5)
      land.current = null; setInbound(false)
      if (stageNow.current !== 'moving') return
      e.pose(() => man.shot()); to(where)
    }
    if (where === 'city') { sound.street(true); sound.harbour(true); w.far.city.still = calm.current; setHour(w.far.city.pour ? 'rain' : w.far.city.hour === 1 ? 'night' : w.far.city.hour < 0 ? 'day' : 'dusk'); if (what === 'walk' && w.far.city.east) void w.man.walk([w.far.city.east.spot(32, 0), w.far.city.east.spot(39, 0)], 1.45); else if (!wall && !errand) void w.man.walk(what === 'stairs' ? [[w.far.city.stairs.x + 0.4, w.far.city.stairs.z + 4]] : FIRST(), 1.35) }
    if (errand && !waiting) doing.current[what]?.()
    else if (black) setDark(false)
    if (where === 'floor') void w.man.walk([[1.1, 6.05]], 1.45)
    if (where === 'races') { race(); void w.man.walk([[1.3, -1.7]], 1.5) }
    if (where === 'dawn') {
      sound.hill(true)
      if (rise) {
        const top = await rise
        setCable(false)
        if (!top || stageNow.current !== 'dawn') return // he went somewhere else on the way
        await cut(() => { const s = w.far.spots.dawn!; w.man.put(s.start.x, s.start.z, s.start.heading, s.ground); w.e.pose(() => w.man.shot()) })
        if (stageNow.current !== 'dawn') return
      }
      void w.man.walk([[0.4, 22.6]], 1.35)
    }
    if (where === 'court') { sound.hill(true); void w.man.walk([[1.1, -2.6]], 1.6) }
    if (where === 'peak') { sound.hill(true); void w.man.walk([[w.far.spots.peak!.start.x * 0.4, -2.0]], 1.35) }
  }, [built, cut, mark, race, tell, to])

  /** Outside the flat: up to the button, press it, and in when the doors have opened. */
  const looking = useRef(false) // the camera is on a board
  const [lifted, setLifted] = useState(false)
  useEffect(() => { setLifted(false) }, [stage])
  const press = useCallback(async () => {
    const w = world.current, l = w?.far.lobby; if (!w || !l || l.state !== 'idle' || stageNow.current !== 'landing') return
    setLifted(true); sound.tap(); await w.man.walk([PRESS.from], 1.4, true); if (stageNow.current !== 'landing') return
    if (Math.hypot(w.man.pos.x - PRESS.from[0], w.man.pos.z - PRESS.from[1]) > 0.6) { setLifted(false); return } // he went another way
    void w.man.gesture('point', PRESS.at); await wait(0.8); if (stageNow.current === 'landing') l.call()
  }, [])
  const risen = useRef(false), turn = useRef(0) // counts what he asked for, so that a slow answer to an older wish is dropped
  /** In the city: over to where one of the walls is seen best. By day the shows are off, so evening comes with it. */
  const beside = useCallback(async (id: string) => {
    const w = world.current, c = w?.far.city
    if (!w || !c || stageNow.current !== 'city' || busy.current) return
    sound.tap()
    turn.current++; risen.current = false
    setDriving(false); setFlying(false); setTide(-1); setClose('')
    await cut(() => { w.far.unboard(); if (c.hour < 0.5) { c.dusk(0.62); setHour('dusk') } w.e.show('city'); w.far.beside(id); w.e.pose(() => w.man.shot()) })
  }, [cut])

  const drive = useCallback(async (north = false) => {
    const w = world.current
    if (!w?.far.city || stageNow.current !== 'city' || busy.current) return
    sound.tap()
    if (w.far.city.below) return
    if (w.far.city.taxi.driven) { w.man.keys.clear(); sound.bump(0.35); await cut(() => { w.far.unboard(); w.e.pose(() => w.man.shot()) }); setDriving(false); return }
    turn.current++; risen.current = false
    setTide(-1); setClose('')
    await cut(() => {
      w.e.show('city'); w.far.unboard(); if (north) w.far.city.northward(); w.far.board(); w.e.pose(() => w.man.shot())
      const f = w.far.city.fares; if (!f || w.far.city.away) return // every fare lives on the harbour front
      f.onSay = (line, from) => order.current?.({ by: '', where: ['city'], ...line }, from); f.onDoor = () => sound.bump(0.35); f.start(w.far.city.taxi, seenNow.current)
    })
    sound.doorChime()
    setDriving(true)
  }, [cut])

  /** Through the tunnel under the harbour, with the taxi, and out of it again on the other side. */
  const tunnel = useCallback(async (skip = false) => {
    const w = world.current, c = w?.far?.city
    if (!w || !c?.taxi.driven || stageNow.current !== 'city' || busy.current) return
    if (skip) sound.tap()
    if (!c.below) { await cut(async () => { await c.dive(); w.far.board(); w.man.orbit = w.man.tilt = 0; w.e.pose(() => w.man.shot()) }); return }
    const way = skip ? c.below : c.taxi.z < TUBE.from ? -1 : 1
    await cut(async () => {
      if (way > 0 && !c.ready) setLate('Almost through')
      const ok = await c.emerge(way); setLate(''); if (!ok) tell(LOST, 8000); else if (way > 0) did('over')
      w.far.board() // every cut puts him out on the street
      if (!c.away) c.fares?.start(c.taxi, seenNow.current)
      w.man.orbit = w.man.tilt = 0; w.e.pose(() => w.man.shot())
    })
  }, [cut, did, tell])
  const through = useRef<() => void>(() => {})
  useEffect(() => { through.current = () => void tunnel() }, [tunnel])
  /** From the island back to where the city begins. */
  const goBack = useCallback(async () => {
    const w = world.current, f = w?.far; if (!w || !f?.city || stageNow.current !== 'city' || busy.current) return
    sound.tap(); await cut(() => { f.unboard(); f.city.go(false); const { x, z, heading } = f.city.start; w.man.put(x, z, heading, f.city.ground); w.man.orbit = w.man.tilt = 0; w.e.look.set(0, 0); w.e.pose(() => w.man.shot()) }); setDriving(false); setFlying(false)
  }, [cut])

  /** Up in the helicopter from the hotel's roof, and back to where he stood. */
  const fly = useCallback(async () => {
    const w = world.current
    if (!w?.far.city || stageNow.current !== 'city' || busy.current) return
    turn.current++; risen.current = false
    sound.tap(); setDriving(false); setTide(-1); setClose('')
    const up = !w.far.city.heli.driven
    await cut(() => { w.e.show('city'); if (up) { if (w.far.city.hour < 0.42) w.far.city.dusk(0.42); w.far.fly() } else w.far.unboard(); w.e.pose(() => w.man.shot()) })
    setFlying(up)
  }, [cut])

  /** Raise the sea over the streets, seen from above; anything below nought brings him back down. */
  const raise = useCallback((m: number) => {
    const f = world.current?.far; if (!f?.city) return
    const { man } = world.current!, was = risen.current
    turn.current++; risen.current = m >= 0
    if (m < 0) { if (f.city.wave?.state === 'gone') f.city.wave.ebb(); else if (f.city.wave) f.city.surge(-1); f.aloft(null) }
    else if (f.city.lively) { if (!was || !man.carried) f.aloft(() => f.city.watch(man.orbit, man.tilt), 4.4); f.city.surge(m); stir.tell('surge', -300, 480) }
    else { if (!was || !man.carried) f.aloft((t) => f.city.overlook(t, man.orbit, man.tilt)); f.city.tide = m }
    setTide(m); setLoose(false); setTyphoon(false); setFlying(false); setDriving(false)
  }, [])
  /** The Hurricane Signal, No. 10: from the wave's card, and again from its own. */
  const blow = useCallback(() => {
    const f = world.current?.far; if (!f?.city?.lively) return
    const { man } = world.current!, { storm } = f.city
    sound.tap(); const from = man.shot(); man.orbit = man.tilt = 0; storm.start({ p: [...from.p], t: [...from.t], fov: from.fov }); setTyphoon(true)
  }, [])
  /** Up close to the chess table or the lorry, and back. */
  /** how the city is drawn, laid over the city */
  const [xray, setXray] = useState(false), xrayNow = useCallback(() => world.current?.far?.city?.xray ?? null, []), shown = useRef(location.hash === '#inside')
  const openUp = useCallback(async () => {
    const w = world.current, c = w?.far?.city; if (!w || !c) return
    const { Inside } = await import('./city/inside'); if (stageNow.current !== 'city') return
    c.xray?.end(); c.xray = new Inside(c.blocks, c.pieces, w.man.pos.x, w.man.pos.z, calm.current); setXray(true)
  }, [])
  const foldUp = useCallback(() => { const w = world.current; w?.far?.city?.xray?.shut(w.man.pos.x, w.man.pos.z, calm.current); setXray(false) }, [])
  useEffect(() => {
    if (stage !== 'city') { world.current?.far?.city?.xray?.shut(0, 0, true); setXray(false); return }
    if (!shown.current) return
    shown.current = false; const h = window.setTimeout(() => void openUp(), 2600); return () => clearTimeout(h)
  }, [stage, openUp])
  const [close, setClose] = useState<'' | 'table' | 'truck' | 'lesson' | 'book'>('')
  /** the wave's equations held against exact answers; it makes way for whatever else is opened */
  const [proof, setProof] = useState(location.hash === '#water')
  useEffect(() => { if (tide >= 0 || close || xray) setProof(false) }, [tide, close, xray])
  useEffect(() => { if (stage === 'city') return () => setProof(false) }, [stage])
  const [grain, setGrain] = useState(1)
  const lean = useCallback(async (to: '' | 'table' | 'truck' | 'lesson' | 'book') => {
    const w = world.current, f = w?.far; if (!w || !f?.city) return
    const { man } = w, { table, truck } = f.city
    const mine = ++turn.current
    sound.tap(); setClose(to); setGrain(1); setFlying(false); setDriving(false)
    f.city.ledger.hide()
    if (!to) { f.aloft(null, 1.6); return }
    if (to === 'book') { // on the market of the trading floor, if he has been there
      if (f.city.hour < 0.62) { f.city.hour = 1; setHour('night') }
      f.aloft(() => f.city.skyline(man.orbit, man.tilt), 2.4); await f.city.ledger.show(f.floor?.market).catch(() => { if (mine === turn.current) { setClose(''); f.aloft(null, 1.6) } }); return
    }
    if (to === 'lesson') return // he stays where he is, in front of the wall
    if (to === 'truck') { f.aloft((t) => truck.shot(t, man.orbit, man.tilt), 2.4); return }
    table.playing = true; f.aloft(() => table.shot(man.orbit, man.tilt), 1.8)
  }, [])
  useEffect(() => { if (shop !== 'lesson') setClose((c) => (c === 'lesson' ? '' : c)) }, [shop]) // he walked away from it
  /** to the wall with the lesson on it, and the first line */
  const learn = useCallback(() => void beside('lesson').then(() => wait(0.6)).then(() => { if (stageNow.current === 'city') void lean('lesson') }), [beside, lean])
  /** the wall he has not been to yet, in the order they are listed */
  /** The drones write; he watches, and the camera looks up with him. */
  const fly_ = useCallback((text: string) => { const w = world.current; if (!w || stageNow.current !== 'harbour') return; sound.tap(); void w.harbour.drones.say(text, SKY_WIDE(), calm.current); void w.e.go(SKY, 1.4) }, [])
  const unwrite = useCallback(() => {
    const w = world.current; if (!letterNow.current || !w) return
    letterNow.current = null; setLetter(null); w.harbour.drones.hush()
    if (isLetter(location.hash)) history.replaceState(history.state, '', location.pathname)
    if (stageNow.current === 'harbour') void w.e.go(() => w.man.shot(), 1.2)
  }, [])
  useEffect(() => { if (letter && stage !== 'harbour') unwrite() }, [letter, stage, unwrite])
  const next_ = WALLS.find((id) => !walls.includes(id) && id !== shop)
  const deed: Record<string, [string, () => void]> = {
    chess: ['Watch the game', () => void lean('table')], prices: ['Go to the trading floor', () => void travel('floor')], racing: ['Go to the races', () => void travel('races')],
    tides: ['Send a wave through the city', () => { sound.tap(); raise(world.current?.far.city.lively ? 4 : 0) }], oldfilm: ['See the old lorry', () => void lean('truck')], lesson: ['Learn a few words', () => void lean('lesson')],
  }

  useEffect(() => { doing.current = { taxi: () => void drive(), fly: () => void fly(), chess: () => void lean('table'), lorry: () => void lean('truck'), cantonese: learn, typhoon: () => { setClose((c) => (c === 'lesson' ? '' : c)); if (!world.current?.far.city.lively) { raise(0); return } raise(4); blow(); did('typhoon') } } })
  useEffect(() => { if (stage === 'city' && (WALLS as string[]).includes(shop) && tide < 0 && !close) setWalls((l) => (l.includes(shop) ? l : [...l, shop])) }, [stage, shop, tide, close])
  useEffect(() => {
    if (walls.length < WALLS.length) return
    const id = setTimeout(() => { const c = world.current?.far.city; if (!c) return; c.hour = 1; c.pour = 0; setHour('night'); if (!calm.current) c.shells.start(75); setDone(true) }, 2600) // time to look at the last one
    return () => clearTimeout(id)
  }, [walls])
  /** To the railing by the water, facing the island. */
  const watch = useCallback(async () => {
    const w = world.current, c = w?.far.city; if (!w || !c || busy.current) return
    sound.tap(); setDone(false); setDriving(false); setFlying(false); setTide(-1); setClose('')
    await cut(() => { w.far.unboard(); w.e.show('city'); w.man.put(-189.4, 169.5, -0.62, c.ground); w.e.pose(() => w.man.shot()) })
    if (!calm.current) c.shells.start(75)
  }, [cut])
  useEffect(() => { if (close !== 'book') world.current?.far?.city?.ledger.hide() }, [close])
  const [telly, setTelly] = useState<ReelId | null>(null) // what the flat's television shows
  const gaze = useRef(0) // the look he is taking at something, counted
  useEffect(() => { if (stage !== 'rooms') { gaze.current++; setTelly(null) } }, [stage])
  const [poster, setPoster] = useState<string | null>(null) // the board, lantern or sign he has pressed
  useEffect(() => { setPoster(null) }, [stage])
  useEffect(() => { if (stage !== 'city') { world.current?.far?.city?.ledger.hide(true); setDone(false); setDriving(false); setFlying(false); setTide(-1); setClose('') } }, [stage])
  // the meter in the taxi
  const due = useRef<HTMLElement>(null)
  const [hurt, setHurt] = useState<'' | 'taxi' | 'heli'>('')
  useEffect(() => { if (!driving && !flying) return; const id = setInterval(() => { const k = world.current?.far?.city?.crash; setHurt(k?.battered ? 'taxi' : k?.smoking ? 'heli' : '') }, 400); return () => { clearInterval(id); setHurt('') } }, [driving, flying])
  useEffect(() => {
    if (!driving) return
    let gone = 0, stood = 0, at: [number, number] | null = null
    const id = setInterval(() => {
      const t = world.current?.far?.city?.taxi; if (!t || !due.current) return
      const by = at ? Math.hypot(t.x - at[0], t.z - at[1]) : 0; at = [t.x, t.z]
      if (by < 0.15) stood += 0.2; else if (by < 20) gone += by // a jump is no journey
      due.current.textContent = fare(gone, stood).toFixed(1)
    }, 200)
    return () => clearInterval(id)
  }, [driving])

  // ---- sit back and watch
  const touring = useRef(false)
  const [line, setLine] = useState<Shot['say'] | null>(null)
  const [credit, setCredit] = useState(false)
  const chart = useRef<HTMLDivElement>(null)
  const tour = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'harbour') return
    to('tour')
    touring.current = true
    const { e, man } = w, far = TOUR.map((s) => s.room).filter((r, i, all): r is Far => r in FAR && all.indexOf(r) === i)
    // the places further on go up while the first ones are showing: the city, which is large, beside all the others
    const gone = new Set<string>(), bring = async (l: Far[]) => { for (const r of l) { if (!touring.current) return; await w.far.raise(r).catch(() => { gone.add(r) }) } }
    void inside.current?.then(() => { void bring(['city']); void bring(far.filter((r) => r !== 'city')) })
    const ready = (r: Shot['room']) => (r in FAR ? !!w.far?.spots[r as Far] : r === 'harbour' || !!up.current)
    let was = 'harbour', here = 'harbour'
    const stop = () => { const c = w.far?.city; if (!c) return; if (c.riding) w.far.unboard(); man.keys.clear(); man.carried = null; c.calm(); c.table.playing = false }
    let list = [...TOUR]
    /** The next shot: from the first place on the list that is up, the last one kept for the end. Until there is one, the shot before it stays on. */
    const next = async () => {
      for (let held = 0; touring.current; held += 0.15) {
        list = list.filter((q) => !gone.has(q.room))
        if (!list.length) return
        const end = list[list.length - 1].room, i = list.findIndex((q) => ready(q.room) && (q.room !== end || list[0].room === end))
        if (i >= 0) { const r = list[i].room; list = [...list.filter((q) => q.room === r), ...list.filter((q) => q.room !== r)]; return list.shift() }
        if (held > 12 && ready(end)) list = list.filter((q) => q.room === end) // too slow a line for the rest
        await wait(0.15)
      }
    }
    for (let s: Shot | undefined; (s = await next());) {
      if (!touring.current) break
      let k = 0, there = true
      const view = along(s), set = async () => {
        if (s.room !== 'harbour') await built()
        const spot = s.room in FAR ? await w.far.raise(s.room as Far) : null
        if (s.room === 'platform') {
          const st = byId(s.stop!)!
          w.between.show(null); w.plat.set(st); w.extras.set(st); w.extras.watched = true
          e.train.position.x = 0; e.setDoors(1); e.carLight(1); e.captureAll('platform')
        }
        if (s.room !== was) {
          w.between?.show(null)
          e.show(s.room)
          const [root, room, ground] = spot ? [e.places[s.room as Far]!, spot.room, spot.ground] : s.room === 'harbour' ? [w.harbour.root, air.current!, QUAY] : s.room === 'hall' ? [e.hall, e.hallRoom, HALL] : [e.platform, e.room, STOP]
          root.add(man.root)
          e.wear(man.mats, room)
          man.carry('')
          if (s.him) man.put(...s.him, ground)
        } else if (s.him) man.put(...s.him, man.ground)
        man.root.visible = man.filmed = true
        if (s.room === 'races') w.far.races.late(4.4)
        if (s.room === 'ferry' && !w.far.sailing) w.far.sail(0.4)
        if (s.room === 'peak') { w.far.peak.show(); for (let i = 0; i < 45; i++) w.far.peak.step(0.08, man.pos) } // some are up already
        const c = s.room === 'city' ? w.far.city : null; let see: (() => Pose) | null = null
        if (c) {
          stop(); c.dusk(s.dusk ?? c.hour); if (s.rain) c.soak(); c.still = false
          if (s.act === 'taxi') { Object.assign(c.taxi, { x: -152, z: 21.2, a: Math.PI, vx: -5, vz: 0, steer: 0 }); w.far.board(); man.keys.add('w'); see = man.carried }
          else if (s.act === 'heli') { w.far.fly(); const [x, z, y, a, o0, o1, t0, t1] = s.fly!; Object.assign(c.heli, { x, z, y, a, vx: 40 * Math.cos(a), vz: -40 * Math.sin(a) }); man.keys.add('w'); const from = man.carried!; see = () => { man.orbit = o0 + (o1 - o0) * k; man.tilt = t0 + (t1 - t0) * k; return from() } }
          else if (s.act === 'wave' && c.lively) { c.surge(5); c.wave!.go(); for (let i = 0; i < 48; i++) c.wave!.step(0.1); c.wave!.pace = 2.3; see = () => c.watch(0, 0) }
          else if (s.act === 'wave') { c.tide = 4.2; see = () => c.overlook(5 + k * 13, 0, 0) }
          else if (s.act === 'table') { c.table.playing = true; for (let i = 0; i < 110; i++) c.table.step(0.05); see = () => c.table.shot(0.5 - k * 0.7, 0.06) }
          else if (s.act === 'truck') see = () => c.truck.shot(k * 9, 0.4, 0)
          if (s.act) man.root.visible = false
        }
        here = s.room
        e.look.set(0, 0); e.lean.set(0, 0)
        e.pose(see ?? (() => view(k)))
      }
      const put = async () => { try { await set() } catch (err) { console.error(err); there = false } } // a place that would not load is left out
      setLine(null)
      if (s.room === was && s.room !== 'platform' && s.room !== 'city') await put(); else await cut(put, was !== 'harbour')
      if (!there) continue
      was = s.room
      setCredit(REAL.includes(s.room))
      if (!touring.current) break
      const st = s.stop && byId(s.stop)
      setLine(s.say ?? (st ? [st.name, st.what] : null))
      if (s.room === 'ferry') sound.harbour(true)
      if (s.room === 'night' || s.room === 'city') sound.street(true)
      if (s.room === 'market' || s.room === 'cafe') sound.bazaar(true)
      if (s.room === 'platform') sound.doorChime()
      if (s.walk) void man.walk(s.walk, s.pace)
      const c = s.room === 'court' ? w.far.court : null
      if (c) { c.press(man.pos) }
      await during(s.secs, (q) => {
        k = q
        if (c && c.state === 'aim' && q > 0.2 && Math.abs(c.power - c.target) < c.room * 0.6) c.press(man.pos)
      }, () => !touring.current)
    }
    const whole = touring.current
    touring.current = man.filmed = false
    stop(); man.root.visible = true
    setLine(null)
    if (w.extras) w.extras.watched = false
    if (here === 'platform') { void toMap(); return }
    void e.go(() => man.shot(), 1.6)
    if (here in FAR) mark(FAR[here as Far].hash, FAR[here as Far].hash)
    if (here === 'races') race()
    to(here as Stage)
    if (whole) man.stop()
  }, [built, cut, mark, race, to, toMap])

  /** Upstairs at the front of a tram, along the street and off towards the Peak. */
  const tram = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'night') return
    if (calm.current) { void travel('peak'); return }
    to('moving')
    const { e, man, far } = w
    let on = false
    await cut(() => {
      on = far.catch()
      if (!on) return
      man.root.visible = false
      e.look.set(0, 0)
      e.pose(() => far.view(e.look))
    })
    if (on) {
      setRiding(true)
      const g = sound.graph()
      if (g) far.traffic.onBell?.()
      let spent = 0
      await during(40, () => {}, () => { spent += 1; return far.aboard() > 54 && spent > 30 })
    }
    await travel('peak', 'tram')
  }, [cut, to, travel])

  const stand = STANDS.find((s) => s.id === stall)
  /** Order something, or shake a stick out of the cup. */
  const ask = (id: string) => {
    const w = world.current
    if (!w || shaking.current) return
    sound.tap(); did(id)
    w.man.stop()
    if (id !== 'temple') {
      const seller = w.far.spots[id === 'bun' ? 'cafe' : 'market']!.people.all.at({ waffle: 0, tea: 1, wok: 2, dimsum: 3, bun: 0, fruit: -1 }[id]!)!.who, from = seller.move
      void w.man.receive((id === 'wok' ? 'noodles' : id) as 'waffle', seller)
      from.gesture(id === 'tea' ? 'ftalk' : 'talk')
      if (SOLD[id]) order.current(SOLD[id], from.pos)
      return
    }
    shaking.current = true; setShakes(true)
    sound.rattle(); w.far.market.shake()
    setTimeout(() => {
      shaking.current = false; setShakes(false)
      if (stageNow.current !== 'market') return
      setStick((was) => { const n = 1 + Math.floor(Math.random() * 99); return n === was ? (n % 99) + 1 : n })
    }, 1750)
  }
  /** On the court: take aim, then let go. The mark on the meter is moved without going through React. */
  const meter = useRef<HTMLDivElement>(null)
  const [aiming, setAiming] = useState(false)
  const [card, setCard] = useState<{ stage: 'pick' | 'race' | 'done'; mine: number; order: number[] }>({ stage: 'pick', mine: -1, order: [] })
  const [onTop, setOnTop] = useState(false) // at the feet of the Buddha
  const [onWay, setOnWay] = useState(false) // on the footbridge, on his way to the harbour front
  useEffect(() => { ashore.current = async () => {
    const w = world.current, s = w?.far?.spots.city; if (!w || !s || stageNow.current !== 'city' || busy.current) return
    await cut(() => { w.e.show('city'); w.man.put(s.start.x, s.start.z, s.start.heading, s.ground); w.e.pose(() => w.man.shot()) })
    if (stageNow.current === 'city') void w.man.walk(FIRST(), 1.35)
  } }, [cut])
  const [drink, setDrink] = useState('') // on the court: what there is to do about a can
  const shoot = useCallback(() => {
    const w = world.current
    if (!w || stageNow.current !== 'court') return
    const c = w.far.court
    if (!c.onEnd) {
      c.best = Number(read('station-court')) || 0
      c.show()
      c.onEnd = (points) => {
        if (points) stir.tell('basket', 0, -8)
        try { localStorage.setItem('station-court', String(c.best)) } catch { /* private window */ }
        const all = w.far.spots.court!.people.all, pal = all[points ? 0 : 1].who.move
        if (points) { sound.chime(); all.slice(0, 2).forEach((p) => p.who.move.gesture('excited')) }
        order.current(SHOT[!points ? 'out' : c.streak > 2 ? 'run' : points === 3 ? 'three' : 'in'], pal.pos)
      }
    }
    w.far.shoot()
  }, [])
  const order = useRef<(line: Line, from: { x: number; z: number }) => void>(() => {})

  /** An eye to the binoculars on the Peak. */
  const peer = useCallback((v: boolean) => {
    const w = world.current
    if (!w || stageNow.current !== 'peak') return
    const { e, man } = w
    scopeNow.current = v
    if (!v) setScope(false)
    man.stop()
    man.keys.clear()
    man.on = !v
    e.look.set(0, 0)
    e.lean.set(0, 0)
    if (!v) {
      setTimeout(() => { if (!scopeNow.current) man.root.visible = true }, calm.current ? 0 : 260) // not from inside his head
      if (calm.current) e.pose(() => man.shot()); else void e.go(() => man.shot(), 0.6)
      return
    }
    sound.tap()
    const p: [number, number, number] = [man.pos.x, 1.6, -3.4], [vx, vy, vz] = w.far.peak.names[1].at.toArray(), a = Math.atan2(vx - p[0], -(vz - p[2])), b = Math.atan2(vy - p[1], Math.hypot(vx - p[0], vz - p[2]))
    // the engine turns it from here as the visitor drags
const eye: Pose = { p, t: [p[0] + Math.sin(a) * Math.cos(b) * 100, p[1] + Math.sin(b) * 100, p[2] - Math.cos(a) * Math.cos(b) * 100], fov: 15 }
    const set = () => { if (!scopeNow.current || stageNow.current !== 'peak') return; man.root.visible = false; e.pose(eye); setScope(true) }
    if (calm.current) set(); else { setTimeout(() => { if (scopeNow.current) man.root.visible = false }, 380); void e.go(eye, 0.7).then(set) }
  }, [])

  /** Out through the doors, up the steps to the water. */
  const toStreet = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'hall') return
    if (street.current && (!full.current || watched.current)) { void travel('city', 'stairs'); return } // up the stairs he came down
    to('moving')
    await cut(() => {
      const { e, man, harbour } = w
      e.show('harbour')
      harbour.root.add(man.root)
      if (air.current) e.wear(man.mats, air.current)
      man.put(-16.4, 1.4, Math.PI / 2, QUAY)
      e.pose(() => man.shot())
    })
    sound.harbour(true)
    mark('harbour'); to('harbour')
    if (full.current) { // all six stamps: over to the railing to watch
      void w.man.walk([[-12.6, 1.2], [-9.6, 0.7], [-9.2, -2.2]], 1.6)
      watched.current = true
      w.harbour.fireworks()
    } else void w.man.walk([[-12.6, 1.2], [-9.5, 0.4]], 1.45)
  }, [cut, mark, to, travel])
  /** From wherever he is, back to the water where it all began. */
  const home = useCallback(async () => {
    const w = world.current
    if (!w || ['harbour', 'moving', 'loading', 'flat', 'tour'].includes(stageNow.current)) return
    to('moving'); setAt(null); setBound('harbour')
    sound.street(false); sound.hill(false); sound.field(false)
    await cut(() => {
      const { e, man, harbour, far, between } = w
      far?.alight(); between.show(null)
      e.show('harbour'); harbour.root.add(man.root); man.root.visible = true; man.carry('')
      if (air.current) e.wear(man.mats, air.current)
      man.put(-9.6, 0.5, Math.PI / 2, QUAY); e.pose(() => man.shot())
    })
    street.current = false
    sound.harbour(true); mark('harbour'); to('harbour')
    void w.man.walk([[-7.6, 0.4]], 1.4)
  }, [cut, mark, to])
  const aboard = useRef(true)
  const air = useRef<Room | null>(null)
  const full = useRef(false), watched = useRef(false)
  useEffect(() => { full.current = stamps.length >= STATIONS.length }, [stamps])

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
      await man.walk([...past, [x, 4.1]], 2.4)
      void open(lane)
      await wait(0.3)
      await man.walk([[x, 1.2]], 2.1)
    }
    stageNow.current = 'hall'
    void toMap()
  }, [open, to, toMap])

  // the world
  useEffect(() => {
    // setting up the graphics keeps the page busy for a second: the downloads go on meanwhile
    send('/station/people/man.glb', '/station/people/moves.glb')
    const fonts = loadFonts()
    const e = engine(canvas.current!)
    if (!e) { to('flat'); return }
    if (read('station-sound') !== 'off') sound.ready()
    let alive = true, raf = 0, last = 0, frames = 0, humming = 0, tock = 0
    const sharp = new Sharpness(), turns = new Turns()
    const dpr = Math.min(devicePixelRatio, 2)
    const size = () => {
      e.resize(innerWidth, innerHeight, dpr)
      if (world.current) { e.step(0); place() }
    }
    const fit = () => { size(); if (raf) e.render() }
    let bad = 0
    const loop = (t: number) => {
      if (stageNow.current === 'flat') return
      raf = requestAnimationFrame(loop)
      if (e.room_ === 'city') { if (!turns.next(t) && !e.haste) return; if (!e.haste) turns.picture(t, e.spent); e.held = turns.held } else e.held = false
      // one bad frame is let go; when none comes out right any more, the list takes over from a frozen picture
      try { frame(t) } catch (err) { if (!bad++) reportError(err); if (bad > 90) { setGone(true); to('flat') } }
    }
    const frame = (t: number) => {
      const w = world.current!
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016)
      const real = t - last
      last = t
      if (document.hidden || held.current) return
      if (shut.current && e.haste && t - shut.current > 1000 && ++frames % 6) return // nobody sees it, and the place that is being built needs the time
      // standing still in the train or at the map, leave the graphics card to the screen
      const s = stageNow.current
      const still = !e.settling && !roamNow.current && s === 'map'
      // the people in the train go on moving, at half the usual rate
      const quiet = s === 'train' && !e.settling && !roamNow.current
      if ((still || quiet) && ++frames % (still ? 3 : 2)) return
      const step = still ? dt * 3 : quiet ? dt * 2 : dt
      w.man.step(Math.min(0.1, step), hurry); ring.current?.step(Math.min(0.1, step))
      watch(w)
      e.step(step, hurry)
      chat(w, step)
      // how much of other people's talk there is to hear
      const hum = stageNow.current === 'train' ? 0.07 : { harbour: 0.13, hall: 0.3, platform: 0.2, night: 0.26, ferry: 0.05, peak: 0.05 }[e.room_ as string] ?? 0
      if (hum !== humming) { humming = hum; sound.crowd(hum) }
      if (e.room_ === 'hall' && (tock -= dt) < 0) { tock = 0.52; sound.tock() }
      if (w.far && w.far.spots[e.room_ as Far]) { w.far.step(step, hurry); abroad(w) }
      if (e.room_ === 'harbour') { w.harbour.step(step, e.camera.position); w.out?.step(step, w.man) }
      if (e.room_ === 'hall') { w.hall?.step(step); w.hall?.face(e.camera.position); w.in_?.step(step, w.man) }
      if (e.room_ === 'platform') { w.crowd?.step(step, w.man); w.between?.step(step); w.extras?.step(step, w.man) }
      if (e.room_ === 'hall' && w.in_) w.extras?.gates(step, w.in_, gate.current, (x) => { if (stageNow.current === 'hall') sound.tap(0.34 / (1 + Math.hypot(w.man.pos.x - x, w.man.pos.z - 3.6) * 0.18)) })
      // before the picture is drawn, never after: a canvas that changes its size is black until it is drawn again
      if (!still && !quiet) {
        const k = e.held ? e.scale : sharp.next(e.light ? Math.min(real, 20) : real, e.scale)
        if (k !== e.scale) { e.scale = k; size() }
      }
      e.render()
      if (tv.current) pin(tv.current, e, rest.current)
      hang.current(w)
      bad = 0
    }
    /** The same, in the places further off. */
    let odd = false, sign = ''
    const ahead = new THREE.Vector3()
    /** The map in the corner, and the wall nearest to him under it. */
    const plot = (el: HTMLElement, w: World) => {
      const c = w.far.city, cv = el.querySelector('canvas')!, p = c.taxi.driven ? { x: c.taxi.x, z: c.taxi.z } : c.heli.driven ? { x: c.heli.x, z: c.heli.z } : w.man.pos, size = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio))
      if (!size) return
      if (cv.width !== size) cv.width = cv.height = size
      w.e.camera.getWorldDirection(ahead)
      const near = c.shows.sights.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a)), d = Math.hypot(near.x - p.x, near.z - p.z)
      c.chart.draw(cv.getContext('2d')!, size, p.x, p.z, ahead.x, ahead.z, c.shows.sights, near.id, c.heli.driven ? 210 : c.taxi.driven ? 150 : 105, c.taxi.driven ? null : { x: c.taxi.x, z: c.taxi.z }, c.taxi.driven ? c.fares?.route : undefined)
      const say = c.below ? '' : c.away ? (c.taxi.driven ? '' : `Taxi, ${Math.round(Math.hypot(c.taxi.x - p.x, c.taxi.z - p.z) / 5) * 5} m`) : d < 9 && !c.riding ? '' : `${REELS[near.id as ReelId].name}, ${d < 9 ? 'here' : `${Math.round(d / 5) * 5} m`}`
      if (say !== sign) { sign = say; el.querySelector('p')!.textContent = say }
    }
    let atSide: '' | 'below' | 'over' = '', atStall = '', atShop = '', told = -1, byScope = false, atAim = false, wasTop = false, wasWay = false, atDrink = ''
    const mark = new THREE.Vector3()
    const abroad = (w: World) => {
      const { far, man } = w, s = stageNow.current
      if (s === 'city' && chart.current && (odd = !odd)) plot(chart.current, w)
      if (man.carried && dial.current) dial.current.textContent = String(Math.round(far.city.heli.driven ? far.city.heli.y : Math.abs(far.city.taxi.speed) * 3.6))
      if (job.current) { const say = far.city?.fares?.job ?? ''; if (job.current.textContent !== say) job.current.textContent = say }
      const on = s !== 'city' || !far.city ? '' : far.city.below ? 'below' : far.city.away ? 'over' : ''; if (on !== atSide) { atSide = on; setSide(on) } if (far.city?.through && !busy.current) through.current()
      if (far.shop !== atShop) { atShop = far.shop; setShop(atShop) }
      if (far.stall !== atStall) { atStall = far.stall; setStall(atStall); setStick(null) }
      const part = s === 'ferry' ? Math.floor((far.across - 0.1) / 0.24) : -1
      let now = part >= 0 && part < 3 && (far.across - 0.1) % 0.24 < 0.2 ? part : -1
      if (s === 'ferry' && calm.current) now = Math.floor(performance.now() / 8000) % 3 // the boat stands still, so they take turns
      if (now !== told) { told = now; setTale(now) }
      if (s === 'ferry' && far.across >= 1) void travel('night')
      if (s === 'night') { const x = far.night!.exit; if (Math.hypot(man.pos.x - x.x, man.pos.z - x.z) < 0.7) void below.current(); else if (man.pos.x > 25.2) void travel('market') }
      if (s === 'market' && man.pos.x < far.market.exit.x) void travel('night')
      if (s === 'cafe' && man.pos.x < far.cafe.exit.x) void travel('night')
      if (s === 'rooms' && far.flat.going(man.pos.x, man.pos.z, man.move.heading)) far.flat.leave()
      if (s === 'floor' && man.pos.z > far.floor.exit.z && Math.abs(man.pos.x) < 1.5) void travel('city')
      if (s === 'city' && !man.carried) { const way = far.city.way; if (way === 'station') void below.current(); else if (way === 'ferry') void travel('ferry') }
      const high = s === 'dawn' && far.dawn.top
      if (high !== wasTop) { wasTop = high; setOnTop(high) }
      const way_ = s === 'city' && !man.carried && !!far.city.east?.here(man.pos)
      if (way_ !== wasWay) { wasWay = way_; setOnWay(way_) }
      if (way_ && far.city.east!.over && !busy.current) void ashore.current()
      if (s === 'court') {
        const c = far.court, now = c.state === 'aim', el = meter.current
        if (now !== atAim) { atAim = now; setAiming(now) }
        if (c.offer !== atDrink) { atDrink = c.offer; setDrink(atDrink) }
        if (now && el) { el.style.setProperty('--p', String(c.power)); el.style.setProperty('--a', String(c.target - c.room)); el.style.setProperty('--w', String(c.room * 2)) }
      } else if (atAim) { atAim = false; setAiming(false) }
      const near = s === 'peak' && !!far.peak.scopes.some((q) => Math.hypot(man.pos.x - q.x, man.pos.z - q.z) < 1.5)
      if (near !== byScope) { byScope = near; setScoped(near) }
      if (scopeNow.current && names.current) {
        const k = man.keys, by = 0.005
        e.look.x = Math.max(-0.9, Math.min(0.75, e.look.x + (Number(k.has('a')) - Number(k.has('d'))) * by))
        e.look.y = Math.max(-0.3, Math.min(0.12, e.look.y + (Number(k.has('w')) - Number(k.has('s'))) * by))
        far.peak.names.forEach((q, i) => {
          const el = names.current!.children[i] as HTMLElement | undefined
          if (!el) return
          mark.copy(q.at).project(e.camera)
          const seen = mark.z < 1 && Math.hypot(mark.x * e.camera.aspect, mark.y) < 0.86
          el.style.opacity = seen ? '1' : '0'
          if (seen) el.style.transform = `translate(${(((mark.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - mark.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -140%)`
        })
      }
    }
    /** Things that happen because of where he is. */
    let greeted = false, atVan = false, byPals = false, byFir = false
    const chatter = new Chatter()
    let speaker: { x: number; z: number } | null = null, until = 0
    const say = (line: Line, from: { x: number; z: number }) => {
      speaker = from
      until = 3.8
      setTalk(line)
      const side = new THREE.Vector3(from.x, 1.6, from.z).applyMatrix4(e.camera.matrixWorldInverse).x
      void sound.talk(line.id, Math.max(-1, Math.min(1, side / 2)))
      const w = world.current, who = [w?.far?.spots[e.room_ as Far]?.people.all, w?.out?.all, w?.in_?.all, w?.extras?.people.all].flatMap((l) => l?.map((q) => q.who) ?? []).concat(w?.crowd?.people ?? []).find((q) => q.move.pos === from)
      if (who) who.move.face.words = 0.7 + (line.en.length * 0.045) // about as long as it takes to say
    }
    order.current = say
    greet.current = (p) => { const w = world.current!, r = w.e.room_, line = chatter.greet(p.who, p.woman, (r === 'platform' ? 'stop' : r) as Parameters<Chatter['greet']>[2], w.plat?.station?.id ?? '', r === 'city' && w.far.city.pour > 0); if (line) say(line, p.pos) }
    /** Three ice creams: the friends hear the word and come running. */
    treat.current = () => {
      const all = world.current?.out?.all
      if (!all) return
      chatter.done.add('pal-icecream').add('pal-late')
      sound.tap()
      let thanked = 0
      const seller = all.find((q) => q.stops[0][1] > 7)!
      seller.who.move.gesture('talk')
      say(TREAT.thanks, seller.who.move.pos)
      void world.current!.man.receive('ice', seller.who)
      all.filter((q) => q.friend).forEach((q, i) => {
        q.still = false
        q.pace = 2.5 - i * 0.25
        q.i = 0
        q.stops = i ? [[7.75, 4.95, 'stand', 1, 1.2]] : [[10.5, 5.1, 'stand', 1, -1.2]]
        // one at a time
        q.treat = () => { const line = TREAT[i ? 'pal-best' : 'pal-finally'], turn = thanked++; setTimeout(() => { if (stageNow.current === 'harbour') say(line, q.who.move.pos) }, Math.max(0, speaker ? until : 0) * 1000 + turn * 4100 + 250) }
      })
    }
    /** Whatever is on the screen now, as a print with a white border. */
    const develop = (tree = false) => {
      const big = !matchMedia('(hover: none) and (pointer: coarse)').matches && !ease.level // a big print where the graphics card can draw one
      e.sharp(big ? 3840 * 2160 : 1.9e6, () => {
      const from = e.canvas, h = from.height, wide = Math.min(from.width, h * 1.5)
      const c = document.createElement('canvas'), W = 1500, H = 1000, M = 40, K = big ? 2 : 1
      c.width = (W + M * 2) * K; c.height = (H + M * 2 + 90) * K
      const g = c.getContext('2d')!; g.scale(K, K); g.imageSmoothingQuality = 'high'
      g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, c.width / K, c.height / K)
      g.drawImage(from, (from.width - wide) / 2, (h - wide / 1.5) / 2, wide, wide / 1.5, M, M, W, H)
      g.fillStyle = '#1b1e24'; g.textBaseline = 'middle'
      g.font = '700 46px "StationSong", serif'; g.fillText(tree ? '聖誕快樂' : '香港', M + 4, H + M * 2 + 26)
      g.font = '500 34px "StationSans", sans-serif'; g.fillText(tree ? 'Merry Christmas from Hong Kong' : 'Hong Kong', M + (tree ? 204 : 112), H + M * 2 + 28)
      g.textAlign = 'right'; g.fillText(location.host, c.width / K - M - 4, H + M * 2 + 28); if (REAL.includes(stageNow.current)) { g.font = '500 17px "StationSans", sans-serif'; g.fillText('3D city data: Lands Department, HKSAR Government, CSDI Portal', c.width / K - M - 4, H + M * 2 + 62) }
      setPhoto(c.toDataURL('image/jpeg', 0.92))
      })
    }
    /** A picture with the flash on them. */
    const flash = (mats: THREE.MeshStandardMaterial[], take: () => void) => {
      const lit = [...new Set(mats)], was = lit.map((m) => m.envMapIntensity)
      for (const m of lit) m.envMapIntensity *= 1.6
      take()
      lit.forEach((m, i) => { m.envMapIntensity = was[i] })
    }
    /** He turns round to the camera, with the view behind him. */
    postcard.current = async () => {
      const w = world.current, s = stageNow.current
      if (posing.current || !w || !['ferry', 'peak', 'dawn'].includes(s)) return
      posing.current = true
      w.man.stop(); w.man.keys.clear()
      w.man.toward = w.man.view + w.man.orbit + Math.PI - 0.2
      await wait(1.7)
      posing.current = false
      if (stageNow.current !== s) return
      sound.shutter()
      flash(w.man.mats, () => develop())
    }
    /** The three of them at the railing with the city behind, or in front of the tree. */
    snap.current = async (tree = false) => {
      const w = world.current, pals = w?.out?.all.filter((q) => q.friend)
      if (!w || !pals?.length || stageNow.current !== 'harbour') return
      sound.tap()
      to('moving')
      const face = tree ? 0 : Math.PI - 0.62, dx = Math.sin(face), dz = Math.cos(face), x = tree ? FIR.x : 0, z = tree ? 2.3 : -1.45, back = tree ? 3.7 : 3.3
      const lens = new THREE.Vector3(x - dx * back, 1.55, z - dz * back)
      await cut(() => {
        speaker = null
        setTalk(null)
        w.man.put(x, z, face + Math.PI, QUAY)
        w.man.view = face // and from the front it stays
        w.man.toward = face + Math.PI
        pals.forEach((q, i) => {
          const s = (i ? -1 : 1) * (tree ? 0.74 : 0.82), m = q.who.move
          m.pos.set(x - dz * s, 0, z + dx * s)
          m.speed = 0
          m.heading = Math.atan2(lens.x - m.pos.x, lens.z - m.pos.z)
          Object.assign(q, { still: true, treat: undefined, met: true, next: 9, left: 0, i: 0, stops: [[m.pos.x, m.pos.z, 'stand', 0, m.heading]], lens })
        })
        e.pose(tree ? { p: [lens.x, 1.25, lens.z], t: [x, 2.9, FIR.z], fov: 53 } : { p: [lens.x, 1.55, lens.z], t: [x + dx * 6, 2.05, z + dz * 6], fov: 47 })
      })
      pals.forEach((q) => q.who.move.gesture('wave', true))
      await wait(1.5)
      sound.shutter()
      // nobody strolls through the picture
      const [mx, mz] = [(lens.x + x) / 2, (lens.z + z) / 2], by = w.out!.all.filter((q) => !q.friend && q.who.root.visible && Math.hypot(q.who.move.pos.x - mx, q.who.move.pos.z - mz) < back * 0.62)
      for (const q of by) q.who.root.visible = false
      flash([...w.man.mats, ...pals.flatMap((q) => q.who.mats)], () => develop(tree))
      for (const q of by) q.who.root.visible = true
      await wait(0.5)
      pals.forEach((q) => { q.lens = undefined })
      e.pose(() => w.man.shot())
      to('harbour')
    }
    let atMeal: Walker['meal'] = null, atSeat: (typeof SEATS)['cafe'][number] | 'up' | null = null
    let calmer = 0 // one of them saying it is enough for a while
    const chat = (w: World, dt: number) => {
      const { man } = w, r = w.e.room_, car = r === 'platform' && man.pos.z < -0.3
      if (speaker && (until -= dt) < 0) { speaker = null; setTalk(null) }
      if (speaker && bubble.current) {
        const v = new THREE.Vector3(speaker.x, (car ? 1.6 : 1.9) + ((r === 'city' ? w.far.city.others?.height(speaker) : null) ?? w.far?.spots[r as Far]?.people.height?.(speaker.x, speaker.z) ?? 0), speaker.z).project(e.camera), el = bubble.current
        // no words in the air from somebody out of the picture, or so near the lens that they have faded out of it
        const gone = man.on && Math.hypot(speaker.x - e.camera.position.x, speaker.z - e.camera.position.z) < 1.5
        el.style.visibility = gone || v.z > 1 || Math.abs(v.x) > 1.1 ? 'hidden' : ''
        const half = el.offsetWidth / 2 + 14
        el.style.transform = `translate(${Math.max(half, Math.min(innerWidth - half, ((v.x + 1) / 2) * innerWidth)).toFixed(1)}px, ${Math.max(el.offsetHeight + (Math.abs(v.x) > 0.3 ? 76 : 14), ((1 - v.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -100%)`
      }
      // from behind the wheel he hears only what people think of his driving
      const crowd = r === 'city' ? w.far.city.others : null, cross = crowd?.yell
      if (crowd && cross) { crowd.yell = null; if (!speaker && w.far.city.taxi.driven && performance.now() > calmer) { calmer = performance.now() + 9000; const l = YELL.filter((q) => q.woman === cross.woman); say(l[Math.floor(Math.random() * l.length)], cross) } }
      if (!man.on || (r === 'city' && w.far.city.riding) || w.far?.dawn?.cabin?.on) return
      const met = stir.word
      if (met) { stir.word = null; const l = speaker ? null : chatter.meet(met.who, met.woman, (r === 'platform' ? 'stop' : r) as Parameters<Chatter['greet']>[2], w.plat?.station?.id ?? '', r === 'city' && w.far.city.pour > 0); if (l) { say(l, met.from); return } }
      const hit = bumps.word
      if (hit) { bumps.word = null; const l = speaker ? null : chatter.bump(hit); if (l) { say(l, hit.from); return } }
      const abroad = w.far?.spots[r as Far]
      const all = abroad ? abroad.people.all : r === 'harbour' ? w.out?.all : r === 'hall' ? w.in_?.all : car ? w.crowd?.people.map((who) => ({ who })) : w.extras?.people.all
      if (!all) return
      const got = chatter.step(dt, { x: man.pos.x, z: man.pos.z, running: man.speed > 2.2 }, [...all.map(({ who }) => ({ who: who as { file: string }, pos: who.move.pos as { x: number; z: number }, woman: who.woman })), ...(crowd?.close(man.pos.x, man.pos.z) ?? [])], r !== 'platform' ? r : car ? 'car' : 'stop', w.plat?.station?.id ?? '', r === 'city' && w.far.city.pour > 0)
      if (!got) return
      say(got.line, got.by.pos)
    }
    const watch = (w: World) => {
      const { man } = w, s = stageNow.current, p = man.pos
      if (s === 'harbour' && p.x < STAIR - 1.6) void enter()
      const hatch = s === 'harbour' && !!w.out && Math.hypot(p.x - 9.1, p.z - 5.4) < 2.9
      if (hatch !== atVan) { atVan = hatch; setVan(hatch) }
      const near = s === 'harbour' && !!w.out?.all.some((q) => q.friend && q.still && Math.hypot(p.x - q.who.move.pos.x, p.z - q.who.move.pos.z) < 2.6)
      if (near !== byPals) { byPals = near; setPals(near) }
      if (man.meal !== atMeal) { atMeal = man.meal; setMeal(atMeal) }
      const seats = man.on && !man.carried ? (s === 'ferry' ? w.far.ferry.mine : s === 'rooms' ? FLAT_SEATS : SEATS[(s === 'harbour' ? 'promenade' : s) as keyof typeof SEATS]) ?? [] : []
      const seat = man.seated ? 'up' : seats.find((q) => Math.min(Math.hypot(p.x - q.in[0], p.z - q.in[1]), Math.hypot(p.x - q.x, p.z - q.z)) < 1.3) ?? null
      if (seat !== atSeat) {
        atSeat = seat
        setChair(!seat ? null : seat === 'up' ? { sat: true, go: () => void man.stand() } : { sat: false, go: () => void man.sit(s === 'cafe' ? inBooth(seat) : seat) })
      }
      const under = s === 'harbour' && Math.hypot(p.x - FIR.x, p.z - 4) < 2.9 && christmas()
      if (under !== byFir) { byFir = under; setFir(under) }
      if (s === 'hall') {
        const lane = Math.round(p.x / 0.88) + 2
        if (lane > 0 && lane < 5 && gate.current < 0 && ((p.z < 4.3 && p.z > 3.3 && Math.cos(man.heading) < -0.4) || (p.z > 1.2 && p.z < 1.95 && Math.cos(man.heading) > 0.4))) void open(lane)
        if (p.z < -5.6 && Math.abs(p.x) < 3 && Math.cos(man.heading) < -0.5) void toMap()
        if (p.z < -9.6 && Math.abs(p.x) > 3 && Math.cos(man.heading) < 0) void toPlatform()
        if (p.z > 14.1 && Math.cos(man.heading) > 0.3) void toStreet()
        const near = Math.hypot(p.x + 1.5, p.z - 10.9) < 1.25
        if (near && !greeted) { greeted = true; w.hall.pat(); sound.woof(); tell(TIA, 5200) }
        if (Math.hypot(p.x + 1.5, p.z - 10.9) > 3) greeted = false
      }
      if (s === 'train' && roamNow.current && aboard.current !== p.z < -0.15) {
        aboard.current = p.z < -0.15
        e.wear(man.mats, aboard.current ? e.carRoom : e.room)
      }
    }
    void (async () => {
      try {
        const man = new Walker()
        await Promise.all([man.ready(), fonts])
        if (!alive) return
        later()
        man.root.name = 'man'
        man.onStep = () => sound.step(outdoors(e.room_) ? 'out' : 'in')
        const harbour = new Harbour(e)
        e.harbour = harbour.root
        const w = (world.current = { e, man, harbour } as World)
        harbour.root.add(man.root)
        man.put(0, -1.55, Math.PI - 0.62, QUAY)
        e.show('harbour')
        const water: Room = { probe: new THREE.Vector3(0, 1.5, 0), min: new THREE.Vector3(), max: new THREE.Vector3() }
        air.current = water
        man.root.visible = false
        const lit = new Set<THREE.MeshStandardMaterial>(man.mats)
        harbour.root.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) lit.add(o.material) })
        size()
        await e.warm('harbour', undefined, true)
        if (!alive) return
        e.capture(water, [...lit])
        man.root.visible = true
        // the station is put up while you look at the water
        const direct = faraway(keen.current) as Far | '' // a link straight to one of the places
        let given = () => {}
        byRoad.current = new Promise<void>((ok) => { given = ok })
        if (direct === 'city') void import('./city').then((c) => { if (alive) c.sent(e) }).catch(() => {})
        inside.current = (async () => {
          await Promise.all([e.load(), e.loadHall()])
          if (!alive) return
          w.hall = new Hall(e)
          w.plat = new Platform(e)
          w.between = new Between(e)
          w.crowd = await new Crowd().load(e)
          // the way to the places further off is open as soon as there are people; the station's own rooms may take their time
          const { Abroad } = await import('./abroad')
          w.far = new Abroad(e, w.crowd, man, harbour)
          w.far.calm = calm.current
          given()
          if (direct) { const ease = e.hurry(); await w.far.raise(direct).catch(() => {}); ease(); if (direct === 'city') await w.far.city?.painted; await wait(0.4); for (let i = 0; i < 90 && alive && !e.haste; i++) await wait(0.1) } // the station once he has landed, or as soon as he asks for it. Whoever is on the way there is in a hurry too, until the curtain opens
          if (!alive) return
          // nobody walking about the city needs the rooms of the station, and putting them up holds up every step he takes: they wait until he goes, or asks for them
          const free = async () => { while (alive && !e.haste && e.room_ === 'city') await wait(0.25) }
          await free()
          if (!alive) return
          w.out = new Passers(w.crowd, [
            { who: 6, stops: [[5.6, -2.05, 'stand', 0, Math.PI - 0.1]], rest: 'flisten', does: ['flaugh', 'ftalk'] },
            { who: 7, stops: [[6.45, -1.75, 'stand', 0, Math.PI + 0.75]], rest: 'talk', does: ['excited'] },
            { who: 2, stops: [[-5.2, -2.05, 'stand', 0, Math.PI - 0.2]], rest: 'ftext', phone: true },
            { who: 3, stops: [[8.95, 7.82, 'stand', 0, Math.PI + 0.1]], rest: 'idle', does: ['look', 'talk'] }, // sells the ice cream
            { who: 8, stops: [[-3.1, 3.0, 'stand', 0, -Math.PI / 2 - 0.5]], rest: 'talk', does: ['excited'], friend: true },
            { who: 9, stops: [[-4.0, 2.55, 'stand', 0, Math.PI / 2 - 0.5]], rest: 'listen', does: ['talk', 'look'], friend: true },
            { who: 0, pace: 1.32, stops: [[16, 4.9], [9.0, 5.75, 'look', 9, 0.05], [-12.5, 4.6], [-13.6, 3.6], [-12, 2.7], [15, 3.0], [17, 4]] },
            { who: 5, pace: 1.4, stops: [[-12, 5.4], [18, 5.5], [20, 4.2], [18, 2.2], [9.5, -1.7, 'look', 9, Math.PI], [-9, 1.9], [-12.8, 3.6]] },
            { who: 1, pace: 1.35, stops: [[24, 1.2], [2.6, 1.1], [2.2, -1.9, 'text', 11, Math.PI + 0.3], [4, 0.8], [25, 2.2]] },
            { who: 4, pace: 1.3, stops: [[13, -1.9, 'look', 12, Math.PI], [11.5, 0.8], [-8, 0.3], [-9.5, -1.9, 'text', 10, Math.PI], [-7, 0.9], [11, 1.8]] },
          ])
          w.out.all.find((q) => q.stops[0][1] > 7)!.who.move.pos.y = 0.28 // on the van's floor
          // one way round: in at the doors, through a gate, down one passage, back up the other
          w.in_ = new Passers(w.crowd, [
            { who: 5, pace: 1.38, stops: ROUND },
            { who: 0, pace: 1.3, stops: [...ROUND.slice(5), ...ROUND.slice(0, 5)] },
            { who: 4, pace: 1.34, stops: [...ROUND.slice(8), ...ROUND.slice(0, 8)] },
            { who: 7, stops: [[-5.35, 8.4, 'stand', 0, -Math.PI / 2]], does: ['look'] },
            { who: 6, stops: [[2.5, -7.2, 'stand', 0, Math.PI + 0.1]], rest: 'ftext', phone: true },
            { who: 8, stops: [[-3.05, -7.0, 'stand', 0, 0.5]], rest: 'listen', does: ['talk', 'look'], friend: true },
            { who: 9, stops: [[-2.65, -6.1, 'stand', 0, Math.PI + 0.4]], rest: 'talk', does: ['excited'], friend: true },
            { who: 2, stops: [[3.9, 11.6, 'stand', 0, -0.7]], rest: 'ftalk', does: ['flaugh'] },
            { who: 3, stops: [[4.5, 12.5, 'stand', 0, Math.PI - 0.55]], rest: 'listen', does: ['talk'] },
          ])
          await free()
          w.extras = new Extras(e, w.crowd)
          e.wear(w.out.mats, water)
          for (const m of w.out.mats) m.envMapIntensity = 2.3 // shop windows and lamps on their faces
          w.out.root.visible = false // until their shaders are built
          harbour.root.add(w.out.root)
          e.hall.add(w.in_.root)
          await e.warm('harbour')
          w.out.root.visible = true
          await free()
          await e.warm('hall', man.root)
          await free()
          await e.warm('platform', man.root)
          await free()
          if (!alive) return
          const room = e.room_
          e.shy = [man.root, w.in_.root, w.extras.people.root]
          e.show('harbour')
          w.extras.outside(e.picture({ p: [-14, 1.7, 1.2], t: [60, 26, -110], fov: 52 }, 1280, 520, [man.root]))
          e.show(room)
          await e.rest()
          await e.captureSlowly('hall')
          w.plat.set(START)
          await e.rest()
          await e.captureSlowly('platform')
          for (const p of w.crowd.people) e.wear(p.mats, e.carRoom)
          e.wear(w.in_.mats, e.hallRoom)
          w.extras.wear()
          harbour.shells.onBang = () => { sound.bang(); stir.tell('fireworks', 175, -475) }
          w.between.storm.onBolt = () => sound.thunder()
          w.extras.onLift = () => void toHall()
          w.extras.onStamp = () => {
            const id = w.plat.station.id
            if (!byId(id)) return
            sound.thunk()
            setAgain(stampsNow.current.includes(id))
            setStamps((v) => { const n = v.includes(id) ? v : [...v, id]; write('station-stamps', JSON.stringify(n)); return n })
            setFresh(id)
          }
          up.current = true
          if (!small()) void wait(1.5).then(() => { if (alive) return w.far.promenade() }).then(() => {
            // most people go into the city next: it is put up, without hurry, while they look at the water
            if (alive && stageNow.current === 'harbour' && roomy()) return w.far.raise('city').then(() => {})
          }).catch(() => {})
        })().catch((err) => { console.error(err); if (alive) to('flat') })
        if (import.meta.env.DEV) Object.assign(window, { __st: { w, e, byId, POSES, ready: true } })
        raf = requestAnimationFrame(loop)
        const id = keen.current || (linked?.id ?? '') // not from the address: that says #places while the list is open
        if (byId(id)) {
          keen.current = '' // a link to a stop opens on the train there, as fast as it can
          const ease = e.hurry()
          await inside.current
          ease()
          if (alive) void ride(id, true)
          return
        }
        e.pose(calm.current || keen.current ? () => man.shot() : POSES.causeway)
        for (let i = 0; i < 3; i++) await e.rest() // the first few pictures take longest; draw them behind the curtain
        setDark(false)
        if (!small()) void import('./city').then((c) => { if (alive) c.ahead(e) }).catch(() => {}) // the first button leads there, perhaps in a few seconds
        if (!calm.current && !keen.current) {
          // the city first, as the drones lift off; then him, watching
          to('moving')
          setOpening(true)
          await wait(0.3)
          if (sent.current) { void harbour.drones.say(sent.current, SKY_WIDE()); await e.go(SKY, 2.8) }
          else { harbour.drones.start(); await e.go(POSES.city, 2.8); await e.go(() => man.shot(), 1.9) }
          setOpening(false)
        } else if (sent.current && !keen.current) { void harbour.drones.say(sent.current, SKY_WIDE(), true); e.pose(SKY) } else harbour.drones.draw(45)
        if (!alive) return
        to('harbour')
        if (sent.current && !keen.current) { setWalked(true); setLetter({ from: sent.current }) }
      } catch (err) {
        console.error(err)
        to('flat')
      }
    })()
    const lean = (ev: PointerEvent) => { if (!calm.current && ev.pointerType === 'mouse' && AFOOT.includes(stageNow.current) && !scopeNow.current) e.lean.set((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1) }
    const lost = (ev: Event) => { ev.preventDefault(); setGone(true); to('flat') }
    const away = () => sound.sleep(document.hidden || !sound.on || stageNow.current === 'flat')
    document.addEventListener('visibilitychange', away)
    const el = canvas.current!
    el.addEventListener('webglcontextlost', lost)
    addEventListener('resize', fit)
    addEventListener('pointermove', lean)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      el.removeEventListener('webglcontextlost', lost)
      removeEventListener('resize', fit)
      removeEventListener('pointermove', lean)
      document.removeEventListener('visibilitychange', away)
      world.current?.far?.land(); world.current?.far?.hush()
      sound.harbour(false)
      sound.crowd(0)
      sound.sleep(true)
      up.current = false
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
    // a finger going down does not count for every browser, but the same finger coming up does
    const kinds = ['pointerdown', 'pointerup', 'keydown']
    let begun = false
    const begin = () => {
      if (stageNow.current === 'flat') { off(); return }
      sound.setSound(true)
      if (!begun) { ambience(); if (world.current?.e.room_ === 'harbour') sound.horn() }
      begun = true
      setTimeout(() => { if (sound.awake()) off() }, 60)
    }
    const off = () => { for (const k of kinds) removeEventListener(k, begin) }
    for (const k of kinds) addEventListener(k, begin)
    return off
  }, [noise])

  const watchScreen = useCallback(async () => {
    const w = world.current
    if (!w || !roamNow.current) return
    w.man.on = false
    w.man.keys.clear()
    await cut(() => { w.e.wear(w.man.mats, w.e.carRoom); w.man.put(-1.0, -1.62, Math.PI, CAR); w.e.pose(POSES.inside) })
    w.man.orbit = w.man.tilt = 0
    roamNow.current = false
    setRoam(false)
  }, [cut])
  const wander = useCallback(() => {
    const w = world.current
    if (!w || stageNow.current !== 'train' || roamNow.current) return
    roamNow.current = true
    setRoam(true)
    w.man.ground = STOP
    w.man.view = w.man.heading
    aboard.current = true
    w.man.on = true
    w.e.look.set(0, 0)
    void w.e.go(() => w.man.shot(), 0.9)
  }, [])

  /** Step off the train to see what is on the platform. */
  const getOff = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'train') return
    wander()
    await w.man.walk([[-0.1, -1.2], [0, 0.4], [0, 1.75]], 1.4)
  }, [wander])

  useEffect(() => {
    if (!inbound) return
    const key = (ev: KeyboardEvent) => { if (!ev.ctrlKey && !ev.metaKey && !ev.altKey && !['Tab', 'Shift', 'Escape'].includes(ev.key) && !(ev.target as HTMLElement).closest?.('button,a,input')) { ev.preventDefault(); land.current?.() } }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [inbound])
  // walk with the keys, turn by dragging, or click where to go
  useEffect(() => {
    const down = (ev: KeyboardEvent) => {
      const w = world.current, k = ev.key === ' ' && w?.man.carried && !(ev.target as HTMLElement).closest?.('button,a') ? 'hand' : KEYS[ev.key.toLowerCase()]
      if (w && ev.key === ' ' && stageNow.current === 'court' && !(ev.target as HTMLElement).closest?.('button,a,input,.st-dir')) { ev.preventDefault(); if (!ev.repeat) shoot(); return }
      const sign = ({ 1: 'wave', 2: 'clap', 3: 'point' } as Record<string, Sign>)[ev.key]
      if (w?.man.on && sign && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !posing.current && !scopeNow.current && !(ev.target as HTMLElement).closest?.('input,textarea,.st-tv,.st-dir')) { void w.man.gesture(sign); return }
      if (!w || !k || ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as HTMLElement).closest?.('input,textarea,.st-tv,.st-dir')) return
      if (posing.current) { ev.preventDefault(); return } // hold still
      if (letterNow.current) unwrite()
      if (scopeNow.current) { ev.preventDefault(); w.man.keys.add(k); return }
      if (stageNow.current === 'train' && !roamNow.current && k !== 'shift') wander()
      if (!w.man.on) return
      ev.preventDefault()
      w.man.keys.add(k)
      setTag(null)
      if (k !== 'shift') setWalked(true)
    }
    const up = (ev: KeyboardEvent) => { const k = ev.key === ' ' ? 'hand' : KEYS[ev.key.toLowerCase()]; if (k) world.current?.man.keys.delete(k) }
    const clear = () => world.current?.man.keys.clear()
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', clear)
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', clear) }
  }, [wander, shoot, unwrite])
  /** What there is to do where he is: the list over the line, the signs on the things themselves, and pressing them. */
  const ownSights = (s = stageNow.current): (Sight & { r?: number })[] => {
    const w = world.current, f = w?.far; if (!w) return []
    /** over there first, then the deed, unless he was sent elsewhere on the way */
    const then = (x: number, z: number, near: number, go?: () => void) => async () => { sound.tap(); await w.man.walk([[x, z]], 1.9, true); if (go && stageNow.current === s && Math.hypot(w.man.pos.x - x, w.man.pos.z - z) < near) go() }
    if (s === 'harbour') return [
      ...(treated || !w.out ? [] : [{ id: 'ice', name: 'Buy your friends an ice cream', x: 8.6, y: 3.1, z: 7.4, r: 1.3, go: then(8.2, 4.6, 1.6, () => { setTreated(true); w.harbour.street.ringVan(); treat.current() }) }]),
      ...(christmas() ? [{ id: 'tree', name: 'Take a Christmas photo', x: FIR.x, y: 3.4, z: FIR.z, r: 1.4, go: () => void snap.current(true) }] : []),
      ...(w.out ? [{ id: 'pals', name: 'Take a photo with two friends', go: () => void snap.current(false) }] : []),
      { id: 'down', name: 'Go down into the station', go: () => void goIn() },
    ]
    if (s === 'hall') return [{ id: 'map', name: 'Look at the map', x: 1.75, y: 3, z: -8, r: 1, go: () => void toMap() }, { id: 'platform', name: 'Take a train', go: () => void toPlatform() }]
    if (s === 'train' && roamNow.current && !stampsNow.current.includes(w.plat?.station.id ?? '') && byId(w.plat?.station.id ?? '')) return [{ id: `stamp:${w.plat.station.id}`, name: 'Stamp your ticket', x: STAMP.x, y: 1.2, z: STAMP.z, r: 0.5, go: () => { sound.tap(); void w.man.walk([[w.man.pos.x, AISLE], [STAMP.x, AISLE], [STAMP.x, 4.2]], 1.9, true) } }] // along the clear way by the doors, round the benches and the bins
    if (s === 'city' && onWay && f?.city.east) {
      const { at, look, pose } = f.city.east.rest
      return [{ id: 'sea', name: 'Look out over the water', x: at[0], y: pose.t[1], z: at[1], r: 0.5, go: () => void (async () => {
        sound.tap(); await w.man.walk([at], 1.45, true); if (Math.hypot(w.man.pos.x - at[0], w.man.pos.z - at[1]) > 0.6) return
        void w.man.gesture('point', look); await w.e.go(pose, 1.4); await wait(5); if (stageNow.current === 'city' && !busy.current) void w.e.go(() => w.man.shot(), 1.2)
      })() }]
    }
    if (s === 'city' && f?.city) {
      const { taxi, truck, table, heli } = f.city, q = truck.root.position, t = table.root.position
      if (f.city.away) return [
        { id: 'taxi', name: 'Drive the taxi', x: taxi.x, y: taxi.y + 0.8, z: taxi.z, r: 1.7, go: () => void drive() },
        { id: 'heli', name: 'Fly a helicopter', x: heli.x, y: heli.y + 2, z: heli.z, go: () => { if (!heli.driven) void fly() } },
        { id: 'back', name: 'Go back across the harbour', go: () => void goBack() },
      ]
      return [
        { id: 'taxi', name: 'Drive the taxi', x: taxi.x, y: taxi.y + 0.8, z: taxi.z, r: 1.7, go: () => void drive() },
        { id: 'heli', name: 'Fly a helicopter', x: heli.x, y: heli.y + 2, z: heli.z, go: () => { if (!heli.driven) void fly() } },
        { id: 'north', name: 'Drive up Nathan Road', go: () => { did('north'); void drive(true) } },
        { id: 'over', name: 'Drive under the harbour', go: () => void (async () => { await drive(); await tunnel() })() },
        { id: 'walls', name: 'See the big screens', go: () => { did('walls'); void beside(WALLS[0]) } },
        { id: 'wave', name: 'Send a wave through the city', go: () => { sound.tap(); raise(f.city.lively ? 4 : 0) } },
        ...(f.city.lively ? [{ id: 'water', name: 'Check the water', go: () => { sound.tap(); if (xrayNow()) foldUp(); setProof((on) => !on) } }] : []),
        ...(f.city.lively ? [{ id: 'typhoon', name: 'Sit out a typhoon', go: () => { raise(4); blow(); did('typhoon') } }] : []),
        { id: 'table', name: 'Watch a game of Chinese chess', x: t.x, y: t.y + 0.8, z: t.z, r: 1.7, go: () => void lean('table') },
        { id: 'truck', name: 'See the old lorry', x: q.x, y: q.y + 1.2, z: q.z, r: 2.4, go: () => void lean('truck') },
        { id: 'floor', name: 'Go to the trading floor', go: () => void travel('floor') },
        { id: 'book', name: 'Show an order book on the skyline', go: () => void lean('book') },
        { id: 'inside', name: 'See how the city is drawn', go: () => { sound.tap(); if (xrayNow()) foldUp(); else void openUp() } },
        { id: 'quay', name: 'Walk along the water to the footbridge', go: () => void cut(async () => { sound.tap(); did('quay'); setLate('Walking along the water'); try { const q = await f.city.further(w.crowd); f.dressed(q); f.unboard(); const { man, e } = w; man.put(...q.quay!.start, f.city.ground); e.look.set(0, 0); e.pose(() => man.shot()) } catch (err) { console.error(err); tell(LOST, 8000) } setLate('') }) },
        { id: 'lesson', name: 'Learn some Cantonese', go: learn },
      ]
    }
    if (s === 'night' && f?.night) return [
      ...f.night.shops.map((q) => ({ id: q.id, name: about(q.id).name, go: () => void travel('night', q.id) })),
      { id: 'tram', name: 'Take the tram to the Peak', go: () => void tram() },
    ]
    if (s === 'market') return STANDS.map((q) => ({ id: q.id, name: q.en, x: q.x + (q.z ? 0 : 1.6), y: 1.25, z: q.z * 1.6, r: 0.9, go: then(q.x, q.z * 0.5, 1.3, q.act ? () => ask(q.id) : () => did(q.id)) }))
    if (s === 'rooms' && f?.flat) return (Object.keys(DEEDS) as Deed[]).map((k) => {
      const { name, at: [x, z], sign: [sx, sy, sz] } = DEEDS[k], { flat } = f
      const look = async (v: { p: [number, number, number]; t: [number, number, number]; fov: number }, secs: number) => {
        const n = ++gaze.current; void w.e.go(v, 1)
        for (let t = 0; t < secs && (t < 0.8 || w.man.speed < 0.05) && !w.man.keys.size; t += 0.1) { await wait(0.1); if (n !== gaze.current) return }
        if (stageNow.current === s) void w.e.go(() => w.man.shot(), 1) // done looking, or on his way already
      }
      const act = () => { did(k); if (k === 'sofa') void w.man.sit(FLAT_SEATS[0]); else if (k === 'view') void look(flat.view, 6); else if (k === 'prints') void look(PRINTS_VIEW, 7); else if (k === 'fridge') void flat.chill().then(() => { if (stageNow.current === s) w.man.carry('lemon') }); else { const shows = flat.act(k); if (k === 'tv') { void look(flat.screen, 5); void Promise.resolve(shows).then((id) => setTelly(id ?? null)) } } }
      const go = async () => { sound.tap(); if (w.man.seated) await w.man.stand(); await w.man.walk(route(w.man.pos.x, w.man.pos.z, [x, z]), 1.6, true); if (stageNow.current === s && Math.hypot(w.man.pos.x - x, w.man.pos.z - z) < 0.6) act() }
      return { id: k, name: k === 'tv' && telly ? 'Next channel' : name, x: sx, y: sy, z: sz, r: 0.35, go }
    })
    if (s === 'landing' && f?.lobby) return [{ id: 'lift', name: 'Press the lift button', x: PRESS.at[0], y: PRESS.at[1], z: PRESS.at[2], r: 0.3, go: () => void press() }]
    if (s === 'cafe') return [{ id: COUNTER.id, name: COUNTER.act, x: 4.3, y: 1.1, z: 0, r: 0.9, go: then(2.3, -0.12, 1.4, () => ask(COUNTER.id)) }, { id: 'menu', name: 'Read the menu', go: then(2.3, -0.12, 1.4, () => did('menu')) }]
    if (s === 'peak' && f?.peak) return [...f.peak.scopes.map(({ x, z }, i) => ({ id: 'scope', name: 'Look through the binoculars', x, y: 1.35, z: z - 0.7, r: 0.5, twin: i > 0, go: then(x, z + 0.35, 1.2, () => peer(true)) })), { id: 'peak-photo', name: 'Take a photo', go: () => { did('peak-photo'); void postcard.current() } }]
    if (s === 'ferry') return [{ id: 'ferry-photo', name: 'Take a photo', go: () => { did('ferry-photo'); void postcard.current() } }]
    if (s === 'dawn') return cable ? [] : [{ id: 'dawn-photo', name: 'Take a photo', go: () => { did('dawn-photo'); void postcard.current() } }]
    if (s === 'court') return [{ id: 'hoop', name: 'Shoot some hoops', go: () => { did('hoop'); shoot() } }]
    return []
  }
  /** What there is at each stall besides buying something. */
  const handy = (stall: string) => {
    const f = world.current?.far, b = (name: string, go: () => unknown) => <button key={name} className="keep" onClick={(ev) => { ev.currentTarget.blur(); sound.tap(); void go() }}>{name}</button>
    if (!f) return null
    if (stall === 'mahjong') return b('Draw a tile', () => { const t = f.market.draw(); order.current({ id: 'tile', yue: t.zh, en: t.en, woman: false, where: [] }, { x: 7.6, z: 1.9 }) })
    if (stall === 'lion') return [b('Give the lion lettuce', () => f.market.lettuce()), b('Hit the drum', () => f.market.hitDrum())]
    if (stall === 'temple') return b('Light incense', () => f.market.light())
    return null
  }
  /** Ringing the great bell at the Buddha, and the boards about four of the places. */
  const sights = (s = stageNow.current): (Sight & { r?: number })[] => {
    const list = placeSights(s), w = world.current
    if (!w) return list
    const over = async (x: number, z: number, deed: () => void, first?: [number, number]) => { sound.tap(); await w.man.walk(first ? [first, [x, z]] : [[x, z]], 1.9, true); if (stageNow.current === s && Math.hypot(w.man.pos.x - x, w.man.pos.z - z) < 1.4) deed() }
    const dawn = s === 'dawn' && !cable ? w.far?.dawn : null
    if (dawn) { const a = dawn.belfryAt; list.push({ id: 'bell', name: 'Ring the bell', x: a.x - 0.95, y: 1.7, z: a.z - 2.6, r: 0.8, go: () => over(a.x, a.z, () => { did('bell'); w.man.toward = a.heading; dawn.ring(calm.current) }, [a.x, a.z + 2.2]) }) } // round to the south of it first, so that he, and the eye behind him, come at it head on
    if (s === 'market' || s === 'court' || s === 'races' || s === 'peak') {
      const q = POSTERS[s]
      list.push({ id: 'poster', name: 'Read the board', x: q.at[0], y: q.at[1], z: q.at[2], r: 0.8, go: () => over(q.stand[0], q.stand[1], () => { did('poster'); setPoster(q.id) }) })
    }
    return list
  }
  const placeSights = (s = stageNow.current): (Sight & { r?: number })[] => {
    const own = ownSights(s), w = world.current, f = w?.far
    if (!w) return own
    const act = (id: string, name: string, go: () => unknown) => ({ id, name, go: () => { sound.tap(); did(id); void go() } })
    const to = (id: string, name: string, x: number, z: number, go: () => void) => ({ id, name, go: async () => { sound.tap(); await w.man.walk([[x, z]], 1.9, true); if (stageNow.current === s && Math.hypot(w.man.pos.x - x, w.man.pos.z - z) < 1.4) { did(id); go() } } })
    if (s === 'harbour') return [...own, act('sky', 'Write in the sky', () => { setPeek(''); setWalked(true); setLetter({ from: '' }); void w.e.go(SKY, 1.4) }), act('bench', 'Sit on a bench', () => w.man.sit(SEATS.promenade[0])), act('chime', 'Hear the clock tower', () => w.harbour.street.chime())]
    if (s === 'night') return [...own, to('crossing', 'Press the crossing button', -9.5, 6.4, () => f!.night!.push()), act('signs', 'Black out the signs', () => f!.night!.trip())]
    if (s === 'cafe') return [...own, act('booth', 'Sit in a booth', () => w.man.sit(inBooth(SEATS.cafe[2]))), to('milktea', 'Order milk tea', 2.3, -0.12, () => { const by = f!.spots.cafe!.people.all.at(0)!.who; void w.man.receive('tea', by); order.current(SOLD.tea, by.move.pos) }), to('lemontea', 'Order lemon tea', 2.3, -0.12, () => void w.man.receive('lemon', f!.spots.cafe!.people.all.at(0)!.who)), to('toast', 'Order French toast', 2.3, -0.12, () => void w.man.receive('toast', f!.spots.cafe!.people.all.at(0)!.who)), act('cat', 'Pat the lucky cat', () => f!.cafe.pat()), act('fan', 'Switch the ceiling fans', () => f!.cafe.fan())]
    if (s === 'ferry') return [...own, act('deck', 'Sit on deck', () => w.man.sit(f!.ferry.mine[0])), act('swing', 'Swing a seat back over', () => f!.ferry.swing(0)), act('bell', 'Ring the bell', () => f!.ferry.ring()), act('ferryhorn', 'Sound the horn', () => f!.ferry.hoot())]
    if (s === 'peak') return [...own, act('peakbench', 'Sit on the bench', () => w.man.sit(SEATS.peak[0])), act('fireworks', 'Watch the fireworks', () => f!.peak.show())]
    return own
  }
  /** Everybody within a few steps of him. */
  const folk = () => {
    const w = world.current; if (!w?.man.on) return []
    const r = w.e.room_, m = w.man.pos, lot = w.far?.spots[r as Far]?.people ?? (r === 'harbour' ? w.out : r === 'hall' ? w.in_ : r === 'platform' && m.z > 0 ? w.extras?.people : null)
    const all = (lot?.all ?? []).map(({ who }) => ({ who: who as { file: string }, woman: who.woman, pos: who.move.pos as { x: number; y: number; z: number }, hold: () => lot?.hold(who), wave: () => lot?.answer(who) }))
    if (r === 'city') for (const q of w.far.city.others?.close(m.x, m.z) ?? []) all.push({ who: q.who as unknown as { file: string }, woman: q.woman, pos: q.who, hold: () => w.far.city.others?.hold(q.who, m), wave: () => w.far.city.others?.answer(q.who, m) })
    return all.filter((q) => Math.hypot(q.pos.x - m.x, q.pos.z - m.z) < 9 && Math.abs(q.pos.y - m.y) < 1.5)
  }
  /** Over to somebody, a wave, and a word back. */
  const greet = useRef((_: ReturnType<typeof folk>[number]) => {})
  const hello = async (p: ReturnType<typeof folk>[number]) => {
    const w = world.current!, s = stageNow.current, m = w.man, d = Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z)
    sound.tap(); p.hold()
    if (d > 2.2) await m.walk([[p.pos.x + ((m.pos.x - p.pos.x) / d) * 1.5, p.pos.z + ((m.pos.z - p.pos.z) / d) * 1.5]], 1.9, true)
    if (stageNow.current !== s || !m.on || Math.hypot(p.pos.x - m.pos.x, p.pos.z - m.pos.z) > 3.6) return
    m.toward = Math.atan2(p.pos.x - m.pos.x, p.pos.z - m.pos.z)
    m.move.gesture('wave', true); p.wave(); greet.current(p)
  }
  /** What can be used right where it stands, by pressing it. */
  const things = (): Thing[] => {
    const w = world.current; if (!w || !w.man.on || busy.current || w.man.carried) return []
    const lit: Thing[] = stageNow.current === 'dawn' ? LANTERNS.map((q) => ({ ...q, go: () => { sound.tap(); setPoster(q.id) } })) : []
    return [...lit, ...sights().filter((q) => q.r && q.x !== undefined) as Thing[], ...folk().map((p) => ({ name: 'Say hello', x: p.pos.x, y: p.pos.y + 1.1, z: p.pos.z, r: 0.42, go: () => void hello(p) }))]
  }
  // the signs over those he has not tried, moved along with the picture
  const signs = useRef<HTMLDivElement>(null), hang = useRef((_: World) => {})
  useEffect(() => {
    const at = new THREE.Vector3()
    const listed = { t: 0, all: [] as ReturnType<typeof sights>, bars: { taken: [], offered: new Set() } as ReturnType<typeof bars> } // made again four times a second, not for every frame
    hang.current = (w) => {
      const box = signs.current; if (!box?.childElementCount) return
      const now = performance.now(); if (now - listed.t > 250) { listed.t = now; listed.all = sights(); listed.bars = bars() }
      const all = listed.all, man = w.man, free = man.on && !man.carried && !busy.current && !posing.current && !grab.current && !looking.current
      const near = !free ? [] : all.flatMap((q) => {
        if (q.x === undefined || triedNow.current.has(q.id) || listed.bars.offered.has(q.name)) return []
        const far = Math.hypot(q.x - man.pos.x, q.z! - man.pos.z); if (far < 1.9 || far > 34 || Math.abs(q.y! - man.pos.y) > 9) return []
        at.set(q.x, q.y! + 0.9, q.z!).project(w.e.camera)
        return at.z < 1 && Math.abs(at.x) < 0.86 && at.y > -0.5 && at.y < 0.82 ? [{ id: q.id, far, x: ((at.x + 1) / 2) * innerWidth, y: ((1 - at.y) / 2) * innerHeight }] : []
      }).sort((a, b) => a.far - b.far)
      const els = [...box.children] as HTMLElement[]
      const kept = clearOf(near.flatMap((q) => {
        const el = els.find((k) => k.dataset.id === q.id); if (!el) return []
        const w = el.offsetWidth, h = el.offsetHeight
        return [{ ...q, w, h, x: Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, q.x)) }]
      }), listed.bars.taken).slice(0, 4)
      for (const el of els) {
        const q = kept.find((k) => k.id === el.dataset.id); el.classList.toggle('on', !!q)
        if (q) el.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) translate(-50%, -100%)`
      }
    }
  })
  const over = (ev: React.PointerEvent) => { const c = world.current!.e.camera, all = things(); return all.length ? under(all, (ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2, innerWidth / innerHeight, { m: new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements, tall: c.projectionMatrix.elements[5] }) : null }
  const ring = useRef<Mark | null>(null)
  const played = useRef('') // the building under the pointer, which has sounded already
  const grab = useRef<{ x: number; y: number; a: number; b: number; far: number; last: number } | null>(null)
  /** Holding the button on the ground: he keeps walking to where the pointer is, and runs when that is far off. */
  const led = useRef({ on: false, x: 0, y: 0, timer: 0 }), pressed = useRef(0), tapped = useRef(0)
  const ground = (x: number, y: number) => {
    const w = world.current!, ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), w.e.camera)
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -w.man.pos.y), new THREE.Vector3()); if (!hit) return null
    const far = hit.distanceTo(w.man.pos); if (far > 30) hit.lerpVectors(w.man.pos, hit, 30 / far)
    return hit
  }
  const unlead = () => { clearTimeout(led.current.timer); if (led.current.on) world.current?.man.stop(); led.current.on = false }
  const lead = () => {
    const w = world.current, l = led.current; if (!w?.man.on || w.man.carried || posing.current || scopeNow.current || !grab.current) { unlead(); return }
    const hit = ground(l.x, l.y); if (!hit) { if (!l.on) return } else { const far = hit.distanceTo(w.man.pos); if (!l.on) { l.on = true; setTag(null); setWalked(true) } if (far > 0.5) void w.man.walk([[hit.x, hit.z]], far > 7 ? 3.1 : 1.5, true) }
    l.timer = window.setTimeout(lead, 110)
  }
  const wheel = () => !!world.current?.far?.city && (world.current.far.city.taxi.driven || world.current.far.city.heli.driven)
  useEffect(() => { const off = () => { letGo(); unlead(); grab.current = null }; addEventListener('blur', off); return () => { off(); removeEventListener('blur', off) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const drag = {
    onContextMenu: (ev: React.MouseEvent) => { if (wheel()) ev.preventDefault() },
    onPointerDown: (ev: React.PointerEvent) => {
      const w = world.current
      setInfo(false)
      if (land.current) { land.current(); return }
      if (stageNow.current === 'moving' && !riding) { hurry = 5; return }
      if (!w || (stageNow.current === 'train' || scopeNow.current ? false : !w.man.on)) return
      const pov = scopeNow.current || (stageNow.current === 'train' && !roamNow.current)
      grab.current = { x: ev.clientX, y: ev.clientY, a: w.e.look.x, b: pov ? w.e.look.y : w.man.tilt, far: 0, last: ev.clientX }
      ev.currentTarget.setPointerCapture(ev.pointerId); pressed.current = performance.now()
      if (ev.pointerType === 'mouse' && wheel()) { pull(ev.clientX, ev.clientY, innerWidth, innerHeight, ev.button === 2); return }
      if (ev.button || pov || w.man.carried) return
      Object.assign(led.current, { x: ev.clientX, y: ev.clientY }); clearTimeout(led.current.timer)
      const named = stageNow.current === 'harbour' && w.harbour.what((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2, w.e.camera)?.id
      if (!named && !over(ev)) led.current.timer = window.setTimeout(lead, 300)
    },
    onPointerMove: (ev: React.PointerEvent) => {
      const g = grab.current, w = world.current
      if (w && !g && (stageNow.current === 'harbour' || stageNow.current === 'ferry')) {
        const hit = w.harbour.what((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2, w.e.camera)
        const key = hit ? hit.id ?? hit.name : ''
        if (key !== played.current) { played.current = key; if (key && stageNow.current === 'harbour') w.harbour.skyline.play(key) }
        setTag((was) => (was?.name === hit?.name ? was : hit && { ...hit, hot: !!hit.id && stageNow.current === 'harbour' }))
      } else if (w && !g && ev.pointerType === 'mouse') {
        const q = over(ev), at = q && new THREE.Vector3(q.x, q.y + q.r * 0.9, q.z).project(w.e.camera)
        setTag((was) => (was?.name === q?.name ? was : q && at ? { name: q.name, x: at.x, y: at.y, hot: true } : null))
      }
      if (!g || !w) return
      setTag(null)
      if (reins.gas && wheel()) { pull(ev.clientX, ev.clientY, innerWidth, innerHeight, reins.gas < 0); g.far = 0; return }
      if (led.current.on) { led.current.x = ev.clientX; led.current.y = ev.clientY; return }
      const dx = (ev.clientX - g.x) / innerWidth, dy = (ev.clientY - g.y) / innerHeight
      // a finger is never quite still
      g.far = Math.max(g.far, Math.hypot(ev.clientX - g.x, ev.clientY - g.y) / (ev.pointerType === 'mouse' ? 5 : 14))
      if (g.far < 1) { g.last = ev.clientX; return }
      clearTimeout(led.current.timer)
      if (scopeNow.current) w.e.look.set(Math.max(-0.9, Math.min(0.75, g.a + dx * 0.5)), Math.max(-0.3, Math.min(0.12, g.b + dy * 0.3)))
      else if (stageNow.current === 'train' && !roamNow.current) w.e.look.set(g.a + dx * 2.6, Math.max(-0.45, Math.min(0.45, g.b + dy * 1.1)))
      else { w.man.orbit += ((ev.clientX - g.last) / innerWidth) * 3.8; w.man.settled = 0; w.man.tilt = Math.max(-0.5, Math.min(0.75, g.b + dy * 1.2)); g.last = ev.clientX }
    },
    onPointerUp: (ev: React.PointerEvent) => {
      const g = grab.current, w = world.current
      grab.current = null; const steered = reins.gas !== 0, was = led.current.on; letGo(); unlead()
      if (was || (steered && performance.now() - pressed.current > 260)) return
      if (!g || !w || g.far >= 1 || !w.man.on || posing.current) return
      const ray = new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2), w.e.camera)
      if (stageNow.current === 'hall' && ray.intersectObject(w.hall.tia).length) {
        w.hall.pat()
        sound.woof()
        tell(TIA, 5200)
        void w.man.gesture('stroke', [-1.55, 0.74, 10.1])
        return
      }
      const named = stageNow.current === 'harbour' ? w.harbour.what((ev.clientX / innerWidth) * 2 - 1, 1 - (ev.clientY / innerHeight) * 2, w.e.camera)?.id : ''
      if (named) { if (ev.pointerType !== 'mouse') w.harbour.skyline.play(named); sound.tap(); setPeek(named); return }
      const q = over(ev)
      if (q) { setTag(null); q.go(); return }
      const seen = stageNow.current === 'city' && w.far.city.xray
      if (seen) { const h = w.far.city.roof(ray.ray); if (h) { seen.high = h; sound.tap(); return } }
      if (stageNow.current === 'city' && w.far.city.press(ray.ray)) { sound.tap(); return }
      if (stageNow.current === 'night' && w.far?.night?.press(ray.ray)) return
      if (w.man.carried) return
      const hit = ground(ev.clientX, ev.clientY), twice = performance.now() - tapped.current < 420; tapped.current = performance.now()
      if (hit) {
        if (w.man.root.parent) (ring.current ??= new Mark()).show(w.man.root.parent, hit.x, w.man.ground.height?.(hit.x, hit.z) ?? w.man.pos.y, hit.z, w.man.free(hit.x, hit.z))
        void w.man.walk([[hit.x, hit.z]], twice ? 3.1 : 1.5, true); setWalked(true) }
    },
    onPointerCancel: () => { grab.current = null; letGo(); unlead() },
  }

  // the clock over the gates, and the display on the platform
  useEffect(() => {
    const t = setInterval(() => {
      const w = world.current
      if (!w?.plat || outdoors(w.e.room_)) return
      const now = w.e.room_ === 'hall' ? clock() : `${w.plat.station.id}|${bound(w.plat.station)}|${eta.current}`
      const sign = w.e.room_ === 'hall' ? w.hall.gate : w.plat.board
      if (sign.userData.now === now) return
      sign.userData.now = now
      if (w.e.room_ === 'platform') drawBoard(sign, w.plat.station, eta.current)
      else sign.userData.redraw((x: CanvasRenderingContext2D, a: number, b: number) => drawGate(x, a, b, now))
    }, 250)
    return () => clearInterval(t)
  }, [])

  // #places is the list of all of them; older addresses mean the nearest thing there is now (old.ts)
  const { hash } = useLocation()
  useEffect(() => { if (today(hash.slice(1)) === 'places') setList(true) }, [hash])
  useEffect(() => { const show = () => setList(true); addEventListener('open-list', show); return () => removeEventListener('open-list', show) }, [])

  const rides = useRef(0)
  const ride = useCallback(async (id: string, straight = false) => {
    const w = world.current
    const s = byId(id)
    if (!w || !s || stageNow.current === 'moving') return
    const { e, man } = w
    const boarded = stageNow.current === 'train'
    const from = boarded ? w.plat.station : START
    const out = roamNow.current && man.pos.z > -0.6
    const walking = roamNow.current
    const again = rides.current++ > 0, k = again ? 0.5 : 0.72 // how much of the ride is shown: the first is the long one
    to('moving')
    sound.harbour(false)
    mark(id, id)
    if (!up.current) { setDark(true); await built() } // asked for from the list before the station is up
    if (!w.extras) return
    const { plat, between, extras } = w
    const inCar = () => { man.put(-1.0, -1.62, Math.PI, CAR); e.pose(POSES.inside) }
    if (calm.current || straight) {
      await cut(async () => {
        await built()
        e.show('platform'); e.train.add(man.root); e.wear(man.mats, e.carRoom); man.carry('')
        e.train.position.x = 0; plat.set(s); w.extras.set(s); e.setDoors(1); e.captureAll('platform'); inCar()
      })
    } else {
      setNext(s)
      if (!boarded && again) {
        // he has seen the platform: on the train already, and it is leaving
        await cut(async () => {
          await built()
          extras.set(null); e.setDoors(0); e.show('platform'); e.train.add(man.root); e.wear(man.mats, e.carRoom); man.carry('')
          e.train.position.x = 0; man.put(-0.28, -0.9, 0, CAR); man.ground = CAR; e.pose(POSES.window)
        })
        sound.train(1.2, true)
      } else if (!boarded) {
        // the platform at Tsim Sha Tsui: the train comes in and he gets on
        await cut(async () => {
          await built()
          plat.set({ ...START, south: southOf(s), bound: s.name })
          extras.set(null)
          e.setDoors(0)
          e.captureAll('platform')
          e.show('platform')
          e.platform.add(man.root)
          e.wear(man.mats, e.room)
          man.carry('')
          e.train.position.x = 40
          man.put(-0.9, 1.75, Math.PI / 2 + 0.12, PLATFORM)
          e.pose(() => man.shot())
        })
        const way = plat.station.south
        eta.current = '1 min'
        sound.chime()
        void sound.announce(way ? 'to-central' : 'to-tsuenwan', 0.7)
        void man.walk([[-0.25, 1.65]], 0.9)
        eta.current = 'Arriving'
        sound.train(1.9)
        await slide(e, 40, 0, 1.9)
        sound.doorChime()
        void slideDoors(e, 0, 1, 0.8)
        await wait(0.4)
        const board = man.walk([[0, 1.0], [0, -1.25]], 1.9)
        await board
        void sound.announce('doors', 0.4)
        // the doors close behind him and the train takes him away
        e.train.add(man.root)
        e.wear(man.mats, e.carRoom)
        void e.go({ ...man.shot() }, 0.1)
        sound.doorChime()
        await slideDoors(e, 1, 0, 0.6)
        sound.train(1.6, true)
        await Promise.all([during(1.5, (k) => { e.train.position.x = -34 * k ** 2.4 }), wait(1.2).then(() => setDark(true))])
        await wait(0.2)
        e.train.position.x = 0
        man.put(-0.28, -1.0, 0, CAR)
        man.ground = CAR
        e.pose(POSES.window)
      } else {
        if (out) { // back on the train first, by the nearest doors
          const door = Math.round(man.pos.x / 6) * 6
          await man.walk([[door, Math.max(man.pos.z > 3.2 ? 2.4 : 1.1, 1.1)], [door, 0.5], [door, -1.2]], 1.9)
          e.wear(man.mats, e.carRoom)
        }
        sound.doorChime()
        void sound.announce('doors', 0.4)
        void slideDoors(e, 1, 0, 1.1)
        if (walking) await cut(() => { man.put(-0.28, -0.9, 0, CAR); e.pose(POSES.window) })
        else { man.put(-0.28, -0.9, 0, CAR); await e.go(POSES.window, 1.1) } // out of sight, behind the eye
      }
      // under the harbour, or under Nathan Road
      const what = id === 'seawall' ? 'storm' : southOf(s) || southOf(from) ? 'sea' : 'neon'
      void man.walk([[-0.28, -0.86], [-0.27, -0.8]], 0.5)
      void sound.announce(`next-${id}`, boarded ? 2.2 : again ? 0.3 : 0.9)
      if (boarded) sound.train(1.6, true)
      e.shake = 1
      if (boarded) await wait(0.7)
      // a tab left in the tunnel and found again later must not go on dimming the next station
      let under = true
      const lights = (a: number, b: number, s: number) => during(s, (k) => { if (under) e.carLight(a + (b - a) * k) })
      await flash(async () => between.show(what, id))
      const low = what === 'sea' ? 0.035 : what === 'storm' ? 0.1 : 0.12
      void wait(0.6 * k).then(() => lights(1, low, 1.1 * k))
      sound.deep(what, (what === 'storm' ? 9.4 : 7) * k)
      // the ride starts to turn into where it is going
      const tide = (a: number, b: number, s: number) => during(s, (k) => between.storm.rise(a + (b - a) * k * k * (3 - 2 * k)))
      if (id === 'seawall') void wait(1.2 * k).then(() => tide(0, 1, 6.2 * k))
      await wait((id === 'seawall' ? 8.6 : 6.2) * k)
      await lights(low, 1, 0.35)
      sound.train(1.8)
      under = false
      e.carLight(1)
      await flash(async () => { between.show(null); plat.set(s); extras.set(s); e.captureAll('platform'); e.wear(man.mats, e.carRoom) })
      e.shake = 0
      await wait(0.5)
      sound.doorChime()
      void sound.announce('gap', 0.7)
      void slideDoors(e, 0, 1, 1.2)
      await e.go(POSES.inside, again ? 0.9 : 1.3)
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
  }, [built, cut, place, to])
  /** The list has an address. */
  useEffect(() => {
    if (!list) return
    const was = today(location.hash.slice(1)) === 'places' ? '' : location.hash
    history.replaceState(history.state, '', '#places')
    return () => { if (location.hash === '#places') history.replaceState(history.state, '', location.pathname + was) }
  }, [list])
  /** The dark of a tunnel mouth, for a moment. */
  const flash = async (change: () => Promise<void>) => { setDark(true); await wait(0.3); await change(); await drawn(); setDark(false) }

  /** Walk him to the station without steering. */
  const goIn = useCallback(async () => {
    const w = world.current
    if (!w || stageNow.current !== 'harbour') return
    if (calm.current) { void enter(); return }
    sound.tap()
    await w.man.walk([[Math.min(w.man.pos.x, 0) - 1.2, 0.4], [-13.4, 1.4], [-18.6, 1.4]], 2.7)
  }, [enter])
  /** A step back from the map. */
  const leave = useCallback(() => {
    const w = world.current; if (!w || stageNow.current !== 'map') return
    mark('hall'); to('hall')
    w.man.put(w.man.pos.x, w.man.pos.z, Math.PI * 0.12, HALL)
    void w.e.go(() => w.man.shot(), 1.2)
    void w.man.walk([[1.2, -3.6]])
  }, [mark, to])
  const front = useRef(false)
  useEffect(() => { front.current = !!peek; if (peek) soon.current() }, [peek])
  const act = useRef<(what: string) => void>(() => {})
  useEffect(() => { act.current = (what) => void (what === 'in' ? goIn() : what === 'map' ? toMap() : what === 'harbour' ? home() : what === 'platform' && stageNow.current === 'hall' ? toPlatform() : what === 'hall' || what === 'platform' ? (stageNow.current === 'harbour' ? enter() : stageNow.current === 'map' ? leave() : stageNow.current === 'hall' ? undefined : toHall()) : what === 'tour' ? (calm.current || small() ? undefined : tour()) : what.startsWith('wall:') ? travel('city', what) : faraway(what) ? travel(faraway(what)!, what) : ride(what, true)) }, [goIn, toMap, ride, tour, travel, home, toPlatform, enter, toHall, leave])
  /** Asked for before the opening is over: finish it quickly, then go. */
  /** the pointer is on its way to the button: a head start of a second or so */
  useEffect(() => { if (stage !== 'loading' && stage !== 'harbour' && stage !== 'moving') setPeek('') }, [stage]) // left behind with the harbour
  const soon = useRef(() => {}) // a card is open: the city is put up, without hurry, while it is read
  const early = () => { if (stageNow.current === 'harbour') void inside.current?.then(() => world.current?.far.raise('city')).catch(() => {}) }
  useEffect(() => { soon.current = () => { if (roomy()) early() } })
  const want = (what: string) => {
    setPeek('')
    const e = world.current?.e, up = inside.current
    if (e && up) void up.then(e.hurry()) // no more building at leisure
    if (stageNow.current === 'loading') { keen.current = what; setAsked(what); return }
    if (stageNow.current === 'tour') { keen.current = what; touring.current = false; return } // the tour ends first, and then he goes
    if (stageNow.current !== 'moving') { act.current(what); return }
    keen.current = what
    hurry = 7
  }

  /** An address put in by hand while already here: the page does not load again for that. */
  const wish = useRef(want)
  useEffect(() => { wish.current = want })
  // put on once and left on: the router draws the page anew while the browser is still telling everybody, and a listener that is changed just then hears nothing
  useEffect(() => {
    const go = () => { const h = address(); if ((history.state as { st?: string } | null)?.st) return; if (isTrade(h)) setTrade(h); if (isLetter(h) && words(h)) { location.reload(); return } if (stageNow.current !== 'flat' && (byId(h) || faraway(h) || h === 'map')) { setList(false); returning.current = h; wish.current(h) } }
    // Back and Forward
    const back = (ev: PopStateEvent) => { const st = (ev.state as { st?: string } | null)?.st; if (!st || stageNow.current === 'flat') return; setList(false); setPhoto(''); here.current = returning.current = st; wish.current(st) }
    addEventListener('hashchange', go); addEventListener('popstate', back)
    return () => { removeEventListener('hashchange', go); removeEventListener('popstate', back) }
  }, [])

  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' && (ev.target as HTMLElement).closest?.('input[type=text]')) return // he is writing
      if (ev.key === 'Escape' && letterNow.current) { unwrite(); return }
      // the space bar presses the button it is on
      if (ev.key === ' ' && (ev.target as HTMLElement).closest?.('button,a,input')) return
      if (stageNow.current === 'harbour' && !list && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey && /^[0-9]$/.test(ev.key)) { world.current?.harbour.skyline.play((Number(ev.key) + 9) % 10); return }
      if (ev.key === 'Escape' && list) { setList(false); return }
      if (ev.key === 'Escape' && (photo || info)) { setPhoto(''); setInfo(false); return }
      if (ev.key === 'Escape' && front.current) { setPeek(''); return }
      if (ev.key === 'Escape' && stageNow.current === 'court' && world.current?.far.court?.cancel()) return
      if (driving && (ev.key === 'h' || ev.key === 'H') && !ev.repeat && !ev.ctrlKey && !ev.metaKey) { sound.honk(); const t = world.current?.far.city?.taxi; if (t) stir.tell('horn', t.x, t.z); return }
      if (stageNow.current === 'moving' && !list && (ev.key === ' ' || ev.key === 'Escape')) { ev.preventDefault(); hurry = 12; return }
      if ((ev.key === 'e' || ev.key === 'E' || ev.key === 'Enter') && !list && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !(ev.target as HTMLElement).closest?.('button,a,input,textarea,.stop,.st-tv,.st-dir')) {
        const q = [...document.querySelectorAll<HTMLButtonElement>('.st-shop .act, .st-shop:not(.st-peek) .go button:first-child, .st-acts button.main, .st-treat')].find((b) => b.offsetParent && !b.disabled)
        if (q) { ev.preventDefault(); q.click() }
        return
      }
      if (ev.key !== 'Escape' || list) return
      if (stageNow.current === 'tour') { touring.current = false; return }
      if (stageNow.current === 'city' && (tide >= 0 || close)) { if (tide >= 0) raise(-1); else void lean(''); return }
      if (driving) { if (side === 'below') void tunnel(true); else void drive(); return }
      if (flying) { void fly(); return }
      if (stageNow.current === 'floor' && trade !== null) { setTrade(null); return }
      if (roamNow.current && at) void watchScreen()
      else if (scopeNow.current) peer(false)
      else if (['train', 'night', 'ferry', 'peak', 'market', 'court', 'dawn', 'races', 'cafe', 'floor', 'city', 'rooms', 'landing'].includes(stageNow.current)) void toMap()
      else if (stageNow.current === 'map') leave()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [unwrite, at, list, toMap, watchScreen, peer, tide, close, raise, lean, photo, info, driving, drive, side, tunnel, flying, fly, trade, leave])

  // tried in some other way than from the list
  useEffect(() => { if (driving) did('taxi') }, [driving, did])
  useEffect(() => { if (flying) did('heli') }, [flying, did])
  useEffect(() => { if (tide >= 0) did('wave') }, [tide, did])
  useEffect(() => { if (close) did(close) }, [close, did])
  useEffect(() => { if (proof) did('water') }, [proof, did])
  useEffect(() => { if (xray) did('inside') }, [xray, did])
  useEffect(() => { if (scope) did('scope') }, [scope, did])
  useEffect(() => { if (riding) did('tram') }, [riding, did])
  useEffect(() => { if (treated) did('ice') }, [treated, did])
  useEffect(() => { if (aiming) did('hoop') }, [aiming, did])
  useEffect(() => { if (stage === 'floor') did('floor'); if (stage === 'hall') did('down'); if (stage === 'map') did('map'); if (stage === 'train') did('platform') }, [stage, did])
  useEffect(() => { if (photo) did(stage === 'harbour' ? (fir ? 'tree' : 'pals') : `${stage}-photo`) }, [photo, stage, fir, did])
  useEffect(() => { if (stage === 'night' && shop) did(shop) }, [stage, shop, did])
  useEffect(() => { if (stage === 'market' && stand && !stand.act) did(stand.id) }, [stage, stand, did])
  const unstamped = stage === 'train' && roam && sights('train').length > 0
  const todo = sights(stage).filter((q, i, all) => all.findIndex((p) => p.id === q.id) === i)
  /** the line is out of the way where something else has the whole picture */
  const lined = (['hall', 'city', 'floor', 'night', 'market', 'cafe', 'rooms', 'landing', 'court', 'ferry', 'peak', 'dawn', 'races'].includes(stage) || (stage === 'harbour' && walked) || (stage === 'moving' && !riding && been.size > 0 && bound_ !== '')) && !photo && !scope && !driving && !flying && !close && tide < 0 && !aiming && !list && !next

  /** from a platform up to the place over it */
  const up_ = (q: Station) => void (q.id === 'seawall' ? travel('city', 'typhoon') : travel(q.far!))
  const eye = useCallback(() => world.current!.e.camera, [])
  const svg = useMemo(() => ({ __html: mapSvg({ live: true, still: reduced, visited: seen }) }), [seen, reduced])
  const pick = (el: EventTarget) => { const on = (el as Element).closest?.('.stop'), id = on?.getAttribute('data-id'), out = on?.getAttribute('data-go'); if (id) void ride(id); else if (out) want(out) }
  const then = at ? after(at) : null

  if (stage === 'flat') return <main className="st-flat"><h1 className="sr-only">Hong Kong in 3D</h1>{gone && <p className="st-gone" role="status">The 3D city stopped because the browser lost the graphics card. <button onClick={() => location.reload()}>Load it again</button></p>}<Directory /></main>
  return (
    <main className="st" data-stage={stage} data-roam={roam || undefined}>
      <h1 className="sr-only">Hong Kong in 3D</h1>
      <canvas ref={canvas} {...drag} className={tag?.hot ? 'hot' : undefined} aria-label="A man in black stands by Victoria Harbour at night, the towers of Hong Kong lit up across the water." role="img" />

      <p className="sr-only" role="status">{WHERE[stage] ?? ''}</p>

      {stage === 'map' && !narrow && (
        <div
          className="st-map" style={box} dangerouslySetInnerHTML={svg}
          onClick={(ev) => pick(ev.target)}
          onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(ev.target) } }}
        />
      )}
      {stage === 'map' && narrow && <LineList seen={seen} onPick={(id) => { if (byId(id)) void ride(id); else want(id) }} />}
      {stage === 'map' && !narrow && <Cards onPick={want} />}
      {stage === 'ferry' && tale >= 0 && <Passage n={tale} />}
      {stage === 'tour' && line && <p className="st-tale" key={line[0]}><b>{line[0]}</b>{line[1]}</p>}
      {stage === 'tour' && <button className="st-skip" onClick={() => { touring.current = false }}>Stop the tour</button>}
      {stage === 'ferry' && !photo && world.current?.far.ferry && <FerryName ferry={world.current.far.ferry} e={world.current.e} onPick={(id) => { sound.tap(); setPoster(id) }} />}
      {stage === 'ferry' && !photo && <div className="st-acts"><button onClick={() => void travel('night')}>Skip the crossing</button><button className="main" onClick={() => postcard.current()}>Take a photo</button></div>}
      {stage === 'night' && shop && <ShopCard key={shop} id={shop} onDrink={() => world.current?.man.carry('tea')} />}
      {stage === 'night' && (
        <div className="st-acts">
          <button className={shop ? undefined : 'main'} onClick={() => void tram()}>Take the tram to the Peak</button>
        </div>
      )}
      {stage === 'market' && stand && <Stall key={stand.id} s={stand} stick={stand.id === 'temple' ? stick : null} />}
      {stage === 'market' && (
        <div className="st-acts">
          {stand && handy(stand.id)}
          {stand?.act && <button className="main" disabled={shakes} onClick={() => ask(stand.id)}>{shakes ? 'Shaking' : stick !== null && stand.id === 'temple' ? 'Shake it again' : stand.act}</button>}
        </div>
      )}
      {stage === 'cafe' && stall === COUNTER.id && <Menu onOrder={() => ask(COUNTER.id)} />}
      {stage === 'cafe' && <div className="st-acts">{stall === COUNTER.id && <button className="main" onClick={() => ask(COUNTER.id)}>{COUNTER.act}</button>}</div>}
      {stage === 'city' && shop && tide < 0 && !close && <About key={shop} id={shop} act={driving || flying ? undefined : deed[shop]?.[0]} onAct={deed[shop]?.[1]} />}
      {stage === 'city' && tide >= 0 && typhoon && <Typhoon now={() => { const q = world.current?.far.city.storm; return { stage: q?.stage ?? 0, reached: q?.reached ?? 0, signal: q?.signal ?? '' } }} onAgain={blow} onDone={() => raise(-1)} />}
      {stage === 'city' && tide >= 0 && !typhoon && world.current?.far.city.lively && <Surge high={tide} gone={loose} now={() => world.current?.far.city.wave?.reached ?? 0} onHigh={raise} onGo={() => { sound.tap(); world.current?.far.city.wave?.go(); setLoose(true) }} onStorm={blow} onDone={() => raise(-1)} />}
      {stage === 'city' && tide >= 0 && !world.current?.far.city.lively && <Flood tide={tide} under={world.current?.far.city.under(tide) ?? 0} onTide={raise} onDone={() => raise(-1)} />}
      {stage === 'city' && close === 'table' && world.current && <Chess table={world.current.far.city.table} camera={eye} onTap={sound.tap} onDone={() => void lean('')} />}
      {stage === 'city' && close === 'lesson' && <Lesson onDone={() => void lean('')} />}
      {stage === 'rooms' && telly && !chair && <About key={telly} id={telly} onClose={() => setTelly(null)} />}
      {poster && <About key={poster} id={poster} act={about(poster).go?.[1]} onAct={() => { const to = about(poster).go![0]; setPoster(null); want(to) }} onClose={() => setPoster(null)} />}
      {stage === 'city' && close === 'book' && <Skyline ready={() => !!world.current?.far.city.ledger.market} quote={() => { const w = world.current; return w?.far?.city?.ledger.quote(w.e.camera) ?? null }} onTrade={(sell) => { sound.tap(); world.current?.far.city.ledger.trade(sell) }} onDone={() => void lean('')} />}
      {stage === 'city' && close === 'truck' && <Splats size={grain} count={() => world.current?.far.city.truck.count ?? 0} onSize={(k) => { world.current?.far.city.truck.size(k); setGrain(k) }} onDone={() => void lean('')} />}
      {stage === 'city' && !onWay && !side && !driving && !flying && (WALLS as string[]).includes(shop) && <nav className="st-walls" aria-label="On the big walls"><b>On the walls</b>{WALLS.map((id) => <button key={id} aria-pressed={shop === id} className={walls.includes(id) ? 'seen' : undefined} onClick={() => void beside(id)}>{REELS[id].short}</button>)}</nav>}
      {(REAL.includes(stage) || inbound || (stage === 'tour' && credit)) && <p className="st-credit">3D city data: Lands Department, HKSAR Government, <a href="https://portal.csdi.gov.hk" target="_blank" rel="noreferrer">CSDI Portal</a></p>}
      {stage === 'city' && xray && !close && world.current && <Suspense fallback={null}><InsideCard engine={world.current.e} inside={xrayNow} onClose={foldUp} /></Suspense>}
      {stage === 'city' && proof && world.current?.far.city.lively && <Suspense fallback={null}><WaterCard renderer={world.current.e.renderer} onClose={() => setProof(false)} /></Suspense>}
      {stage === 'city' && done && !close && !xray && !proof && <Finish onWatch={() => void watch()} onClose={() => setDone(false)} />}
      {stage === 'city' && !onWay && !close && <div className="st-chart" ref={chart} aria-hidden><canvas /><p /></div>}
      {driving && <p className="st-dial"><b ref={dial}>0</b> km/h<em ref={job} role="status" /><span>Hold the mouse button and steer with the mouse. The right button goes back. Or use the arrow keys, with Space as the handbrake and H for the horn.</span></p>}
      {flying && <p className="st-dial"><b ref={dial}>0</b> m up<span>Hold the mouse button and it flies where you point, up or down too. Or use the arrow keys, with Space to climb and Shift to come down.</span></p>}
      {flying && <Pad air press={(k, on) => { const keys = world.current?.man.keys; if (on) keys?.add(k); else keys?.delete(k) }} />}
      {driving && <Pad press={(k, on) => { const keys = world.current?.man.keys; if (on) keys?.add(k); else keys?.delete(k) }} />}
      {driving && !side && <section className="st-fare" aria-label="Taxi meter"><b ref={due}>29.0</b><p><span lang="zh-Hant-HK">收費</span> Fare HK$</p></section>}
      {stage === 'city' && onWay && <div className="st-acts"><button className="main keep" onClick={(ev) => { ev.currentTarget.blur(); void ashore.current() }}>Skip to the harbour front</button></div>}
      {stage === 'city' && !onWay && tide < 0 && !close && <div className="st-acts">{!flying && !driving && !side && walls.length > 0 && next_ && <button className="main keep" onClick={(ev) => { ev.currentTarget.blur(); void beside(next_) }}>Next: {REELS[next_].name}</button>}{!flying && !driving && side !== 'below' && <><button className={!side && walls.length && next_ ? 'way' : 'main way'} onClick={(ev) => { ev.currentTarget.blur(); void drive() }}>Drive a taxi</button><button className="way" onClick={(ev) => { ev.currentTarget.blur(); void fly() }}>Fly</button>{side === 'over' && <button className="keep" onClick={(ev) => { ev.currentTarget.blur(); void goBack() }}>Back across the harbour</button>}</>}{hurt && <button className="keep" onClick={(ev) => { ev.currentTarget.blur(); const k = world.current?.far?.city?.crash; if (hurt === 'taxi') k?.mend(); else k?.home(); setHurt('') }}>{hurt === 'taxi' ? 'Repair the taxi' : 'Back to the pad'}</button>}{flying ? <button className="main keep" onClick={(ev) => { ev.currentTarget.blur(); void fly() }}>{side ? 'Land here' : 'Land'}</button> : null}{side === 'below' && <button className="main keep" onClick={(ev) => { ev.currentTarget.blur(); void tunnel(true) }}>Skip the tunnel</button>}{driving && side !== 'below' && <button className="main keep" onClick={(ev) => { ev.currentTarget.blur(); void drive() }}>Get out</button>}{driving && side !== 'below' && <button className="keep way" onClick={(ev) => { ev.currentTarget.blur(); void tunnel() }}>Harbour tunnel</button>}<button onClick={() => { sound.tap(); const c = world.current?.far.city; if (c) { const next = hour === 'night' ? 'rain' : hour === 'rain' ? 'day' : hour === 'day' ? 'sunset' : 'night'; c.hour = next === 'day' ? -1 : next === 'sunset' ? (flying || side ? 0.42 : 0) : 1; c.pour = next === 'rain' ? 1 : 0; setHour(next) } }}>{hour === 'night' ? 'Let it rain' : hour === 'rain' ? 'Wait for the sun' : hour === 'day' ? 'Wait for sunset' : 'Wait for night'}</button></div>}
      {stage === 'floor' && (trade === null ? <Desk market={pitMarket} onDeal={deal} onRound={() => { sound.tap(); setTrade('') }} /> : <Duel key={trade} link={trade} onDeal={deal} onDone={() => setTrade(null)} />)}
      {stage === 'floor' && <div className="st-acts"><button onClick={() => void travel('city')}>Back to the city</button></div>}
      {stage === 'landing' && <div className="st-acts">{!lifted && <button className="main keep" onClick={(ev) => { ev.currentTarget.blur(); void press() }}>Press the lift button</button>}<button onClick={() => void travel('city')}>Skip to the harbour</button></div>}
      {stage === 'races' && !poster && <RaceCard {...card} colors={COLOURS} runners={RUNNERS} left={() => world.current?.far.races?.left ?? null} onCheer={() => world.current?.far.races.cheer()} onPick={(i) => world.current?.far.races.go(i)} onLook={() => world.current?.far.races?.hold()} onAgain={() => { world.current?.far.races.again() }} />}
      {stage === 'dawn' && cable && world.current?.far.dawn.cabin && <Cable cabin={world.current.far.dawn.cabin} onSkip={() => world.current?.far.dawn.cabin?.skip()} />}
      {stage === 'dawn' && onTop && !poster && <About id="about-buddha" />}
      {stage === 'dawn' && !photo && !cable && <div className="st-acts"><button className="main" onClick={() => postcard.current()}>Take a photo</button><button onClick={() => sights().find((q) => q.id === 'bell')?.go()}>Ring the bell</button></div>}
      {stage === 'court' && aiming && <div className="st-meter" ref={meter} aria-hidden><i /><b /></div>}
      {stage === 'court' && (
        <div className="st-acts">
          <button className="main" onClick={shoot}>{aiming ? 'Let go in the green' : 'Shoot'}</button>
          {aiming && <button onClick={() => world.current?.far.court.cancel()}>Cancel</button>}
          <button onClick={() => { const w = world.current; if (w) w.far.court.pass(w.man.pos) }}>Pass</button>
          {drink && <button onClick={() => { const w = world.current; if (!w) return; const c = w.far.court, buy = drink === 'Buy a drink', at = buy ? c.machine : c.bin; void w.man.walk([[at.x, at.z]], 1.5).then(() => { if (Math.hypot(w.man.pos.x - at.x, w.man.pos.z - at.z) < 1) { if (buy) c.vend(); else c.toss() } }) }}>{drink}</button>}
        </div>
      )}
      {stage === 'moving' && riding && <button className="st-skip" onClick={() => { hurry = 40 }}>Skip the tram</button>}
      {stage === 'peak' && !photo && (
        <div className="st-acts">
          {!scope && <button className={scoped ? undefined : 'main'} onClick={() => postcard.current()}>Take a photo</button>}
          {(scoped || scope) && <button className="main" onClick={() => peer(!scope)}>{scope ? 'Step back' : 'Look through the binoculars'}</button>}
        </div>
      )}
      {stage === 'peak' && scope && <><div className="st-scope" aria-hidden /><div className="st-names" ref={names}>{world.current?.far.peak.names.map((q) => <span key={q.name}>{q.name}</span>)}</div></>}
      {at && stage === 'train' && (
        <div key={narrow ? 'full' : 'pinned'} ref={narrow ? undefined : tv} hidden={roam} className={`st-tv ${narrow ? 'full' : ''}`} style={narrow ? undefined : box}>
          <Screen key={at.id} id={at.reel!} calm={reduced} />
        </div>
      )}
      {at && stage === 'train' && !roam && <Caption key={at.id} s={at} next={then!} onNext={() => void ride(then!.id)} onMap={() => void toMap()} onOff={() => void getOff()} inside={{ act: at.act!, go: () => up_(at) }} />}
      {roam && (
        <div className="st-acts">
          {at && <button onClick={() => void watchScreen()}>Back to the screen</button>}
          {at && at.far !== 'night' && <button onClick={() => void travel('night')}>Up to the street</button>}
          {at?.act && <button onClick={() => up_(at)}>{at.act}</button>}
          <button onClick={() => void toMap()}>{at ? 'Map' : 'Choose a stop to ride to'}</button>
          {at && <button className="main" onClick={() => void ride(then!.id)}>Next stop: {then!.name}</button>}
        </div>
      )}
      {!walked && (roam || (lined && !shop && !onWay && FREE.includes(stage))) && <p className={`st-keys ${roam ? 'up' : 'how'}`}><span>Click where he should go, or hold to keep walking. The arrow keys work too. Drag to look around.</span><span>Tap where he should go, or hold to keep walking. Drag to look around.</span></p>}
      {roam && (stamps.length > 0 || fresh) && <Ticket stamps={stamps} fresh={fresh} again={again} />}
      {next && stage === 'moving' && <p className="st-next" role="status"><span lang="zh-Hant">下一站</span> Next stop: {next.name}</p>}
      {inbound && stage === 'moving' && <button className="st-skip" onClick={() => land.current?.()}>Skip the flight</button>}
      {next && stage === 'moving' && <button className="st-skip" onClick={() => { hurry = 12 }}>Skip the ride</button>}

      <div className={`st-dark ${dark ? 'on' : ''} ${still && (stage === 'loading' || opening) ? 'still' : ahead ? 'still ahead' : ''}`} aria-hidden>
        {(ahead ?? first) && <img className="ahead" src={`/station/wait/${ahead ?? first}.webp`} alt="" />}
        {ahead && REAL.includes(ahead) && <p className="st-credit">3D city data: Lands Department, HKSAR Government, CSDI Portal</p>}
        {still && !first && (stage === 'loading' || opening) && <img src="/station/first.webp" alt="" />}
        {linked && stage === 'loading' && <img className="shot" src={`/station/wait/${linked.pic}.webp`} alt="" />}
        {(stage === 'loading' || late) && <div className="st-load"><i />{(late || linked) && <span>{late || !linked ? late || 'Opening the station' : <><b>{linked.name}</b> {linked.what}</>}</span>}</div>}
      </div>

      {stage === 'harbour' && letter && <SkyNote from={letter.from} onFly={fly_} onDone={unwrite} />}
      {((stage === 'loading' && still) || opening || stage === 'harbour') && peek && !letter && <About key={peek} id={peek} act={asked && stage === 'loading' ? 'One moment' : about(peek).go?.[1]} onNear={early} onAct={() => { const id = peek; want(about(id).go![0]); if (stageNow.current === 'loading') setPeek(id) }} onClose={() => setPeek('')} />}

      {((stage === 'loading' && still) || opening || stage === 'harbour') && (
        <>
          {!letter && <div className="st-who st-front"><p><span lang="zh-Hant-HK">香港</span> Hong Kong</p><p>The harbour front in 3D. Go anywhere.</p></div>}
          {!walked && stage === 'harbour' && <p className="st-keys"><span>Or click where he should walk. Drag to look around.</span><span>Or tap where he should walk. Drag to look around.</span></p>}
        </>
      )}
      {((stage === 'loading' && still) || opening || stage === 'harbour' || stage === 'hall') && (
        <div className="st-go">
          {stage === 'hall' ? (
            <>
              <button className="map" onClick={() => void toStreet()}>Go outside</button>
              <button onClick={() => void tapIn()}>Go to the map</button>
            </>
          ) : (
            <>
              {([['city', 'Walk'], ['fly', 'Fly'], ['taxi', 'Take a taxi']] as const).map(([id, name]) => <button key={id} onPointerEnter={early} onFocus={early} onClick={() => want(id)}>{asked === id && stage === 'loading' ? 'One moment' : name}</button>)}
            </>
          )}
        </div>
      )}
      {(fir || pals) && !(van && !treated) && !photo && walked && stage === 'harbour' && <button className="st-treat" onClick={() => void snap.current(fir)}>{fir ? 'Take a Christmas photo' : 'Take a photo together'}</button>}
      {photo && (
        <div className="st-photo" role="dialog" aria-label="Your photo" onKeyDown={(ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); setPhoto('') } }}>
          <img src={photo} alt={stage === 'dawn' ? 'He smiles at the camera, the Big Buddha at sunrise behind him' : stage === 'peak' ? 'He smiles at the camera on the Peak, Hong Kong at night below him' : stage === 'ferry' ? 'He smiles at the camera on the deck of a ferry, the harbour behind him' : fir ? 'He stands before a Christmas tree on the waterfront; his two friends either side of him wave at the camera' : 'He stands at the railing, the harbour at night behind him; his two friends either side of him wave at the camera'} />
          <div><a href={photo} download="hong-kong.jpg">Save the photo</a><button autoFocus onClick={() => setPhoto('')}>Close</button></div>
        </div>
      )}
      {(meal || chair || unstamped || (onTop && stage === 'dawn')) && !photo && !driving && !flying && !close && tide < 0 && <div className="st-hands">
        {unstamped && <button onClick={() => sights()[0]?.go()}>Stamp your ticket</button>}
        {meal && <button onClick={() => meal.bite()}>{meal.sip ? 'Take a sip' : 'Take a bite'}</button>}
        {meal && <button onClick={() => void world.current?.man.drop()}>Throw it away</button>}
        {chair && <button onClick={chair.go}>{chair.sat ? 'Stand up' : 'Sit down'}</button>}
        {onTop && stage === 'dawn' && <button onClick={() => void world.current?.man.gesture('pray')}>Put your hands together</button>}
      </div>}
      {van && !treated && walked && stage === 'harbour' && <button className="st-treat" onClick={() => { setTreated(true); treat.current() }}>Buy your friends an ice cream</button>}
      {tag && stage !== 'moving' && stage !== 'tour' && <p className="st-tag" style={{ left: `${(tag.x + 1) * 50}%`, top: `${Math.max(9, (1 - tag.y) * 50)}%` }}>{tag.name}</p>}
      {talk && <p ref={bubble} key={talk.id} className="st-talk">{talk.yue && <b lang="zh-Hant">{talk.yue}</b>}{talk.en}</p>}
      {says && <p className={says === LOST ? 'st-says lost' : 'st-says'} role="status">{says}</p>}

      {!list && !photo && <div className="st-signs" ref={signs}>{todo.filter((q) => q.x !== undefined && !tried.has(q.id)).map((q) => <button key={q.id} data-id={q.id} tabIndex={-1} onClick={(ev) => { ev.currentTarget.blur(); setWalked(true); sights().find((p) => p.id === q.id)?.go() }}>{q.name}</button>)}</div>}
      {lined && <LineBar now={bound_} been={been} sights={todo} done={tried} moving={stage === 'moving'} quiet={!!shop} onGo={(id) => { sound.tap(); want(id) }} />}

      <Clip source={world.current?.e} show={!['loading', 'moving', 'map', 'train', 'tour'].includes(stage) && (stage !== 'harbour' || walked) && !list && !photo && !info} />
      {(stage !== 'loading' || still) && (
        <nav className="st-exit" aria-label="Menu" onKeyDown={(ev) => { if (ev.key === 'Escape' && info) { ev.stopPropagation(); ev.currentTarget.querySelector('button')!.focus(); setInfo(false) } }}>
          <a className="home" href="/">Portfolio</a>
          <button className="sign" aria-expanded={info} onClick={() => setInfo(!info)}><b aria-hidden><i /><i /><i /></b><span>Menu</span></button>
          {info && (
            <ul>
              <li><button onClick={(ev) => { ev.currentTarget.closest('nav')!.querySelector('button')!.focus(); setInfo(false); setList(true) }}>All places</button></li>
              {stage !== 'map' && stage !== 'loading' && <li><button onClick={() => { setInfo(false); want('map') }}>Map</button></li>}
              {stage === 'harbour' && !reduced && !narrow && <li><button onClick={() => { setInfo(false); void tour() }}>Watch the tour</button></li>}
              <li><button onClick={() => { sound.setSound(!noise); write('station-sound', noise ? 'off' : 'on'); setNoise(!noise) }}>{noise ? 'Turn sound off' : 'Turn sound on'}</button></li>
              <li><a className="by" href="/">Made by Aakash Shahani</a></li>
            </ul>
          )}
        </nav>
      )}
      {list && <Directory onClose={() => setList(false)} onGo={(id) => { setList(false); want(id) }} />}
    </main>
  )
}
/** The way people go through the hall. The last few places are behind the map wall, out of sight. */
const ROUND: Stop[] = [[3.4, 13.2], [3.5, 8.4], [1.76, 4.9], [1.76, 0.9], [3.6, -3.5], [4.3, -9.4], [4.3, -11.5], [-4.3, -11.5], [-4.3, -8.2], [-3.4, -2.5], [-1.76, 0.8], [-1.76, 4.6], [-3.9, 8.0], [-3.6, 12.6], [0, 13.7]]

/** The rest of the city, as picture postcards along the bottom of the map. Every picture is a view from in there. */
const CARDS = PLACES.filter((p) => p.id !== 'harbour' && p.id !== 'map')
function Cards({ onPick }: { onPick: (id: string) => void }) {
  return (
    <nav className="st-cards" aria-label="Places to visit">
      {CARDS.map((p) => <button key={p.id} onClick={() => onPick(p.id)}><img src={`/station/cards/${p.pic}.webp`} alt="" width={360} height={224} /><span>{p.name}</span></button>)}
    </nav>
  )
}

/** The ticket the stations stamp. All six bring fireworks to the harbour. */
function Ticket({ stamps, fresh, again }: { stamps: string[]; fresh: string; again: boolean }) {
  const all = stamps.length >= STATIONS.length
  return (
    <aside className="st-ticket" aria-label={`${stamps.length} of ${STATIONS.length} stamps`}>
      <ul>
        {STATIONS.map((s, i) => (
          <li key={s.id} className={stamps.includes(s.id) ? (fresh === s.id ? 'got new' : 'got') : ''} style={{ '--c': LINES[s.line].color, '--r': `${[-4, 3, -2, 4, -3, 2][i]}deg` } as React.CSSProperties}>
            {s.name}
          </li>
        ))}
      </ul>
      <p role="status">{all ? 'All six. Take the lift up and walk out to the harbour for the fireworks.' : again ? `You have this one already: ${stamps.length} of ${STATIONS.length}` : `${stamps.length} of ${STATIONS.length} stations stamped`}</p>
    </aside>
  )
}
/** Said by a screen reader on arriving somewhere. */
const WHERE: Partial<Record<Stage, string>> = { harbour: 'At the harbour, outside the station.', hall: 'In the entrance hall.', map: 'The map. Every stop is a landmark: pick one to ride there.', ferry: 'On the Star Ferry, crossing the harbour.', night: 'On a street of neon signs, with four shops to go up to.', peak: 'At the Peak, above the city.', market: 'In the night market.', court: 'On the basketball court. Press the space bar to aim, and again to shoot.', dawn: 'At the foot of the steps to the Big Buddha, before sunrise.', races: 'At the horse races. Pick a horse to start the race.', cafe: 'In a tea café. The set meals are on the board over the counter.', city: 'On the harbour front, by the clock tower. Six big screens light up the walls around it.', rooms: 'In a furnished two-bedroom flat, high above the harbour, in the evening.', floor: 'On the trading floor. Buy and sell with the two buttons.' }
/** Seen from the aisle: the benches in the café have high backs. */
const inBooth = (q: (typeof SEATS)['cafe'][number]) => ({ ...q, view: -Math.sign(q.z) * Math.sign(q.heading) * 2.2 })
/** The clear way along a platform. */
const AISLE = 1.6
const LOST = 'That did not load. Check your connection and try again.'
const TIA = 'This is Tia. Dogs are not normally allowed in the station.'

function LineList({ seen, onPick }: { seen: Set<string>; onPick: (id: string) => void }) {
  return (
    <div className="st-strip" data-lenis-prevent>
      <h2><span lang="zh-Hant">路綫圖</span> Pick a stop</h2>
      <ul>
        {STATIONS.map((s) => (
          <li key={s.id} style={{ '--c': LINES[s.line].color } as React.CSSProperties}>
            <button onClick={() => onPick(s.id)}><span><b><span lang="zh-Hant-HK">{s.zh}</span> {s.name}</b>{s.what}</span>{seen.has(s.id) && <i>visited</i>}</button>
          </li>
        ))}
      </ul>
      <h2 className="jobs">Or go outside</h2>
      {CARDS.map((p) => <button key={p.id} className="more" onClick={() => onPick(p.id)}><span><b>{p.name}</b>{p.what}</span></button>)}
    </div>
  )
}

/** Phones have less memory than they let on: nothing is put up there before it is asked for. */
const small = () => innerWidth < 820 || innerHeight < 520

/** Run something every frame for a while. */
function during(secs: number, f: (k: number) => void, over?: () => boolean) {
  return new Promise<void>((ok) => {
    let last = performance.now(), k = 0
    const go = () => {
      const now = performance.now()
      k = Math.min(1, k + ((now - last) / 1000 / secs) * hurry)
      last = now
      f(k)
      if (k < 1 && !over?.()) requestAnimationFrame(go)
      else ok()
    }
    go()
  })
}
/** A braking train: full speed at first, then an even slow-down to a stop. */
const slide = (e: Engine, a: number, b: number, secs: number) => during(secs, (k) => { e.train.position.x = b + (a - b) * (1 - k) ** 2.1 })
const slideDoors = (e: Engine, a: number, b: number, secs: number) => during(secs, (k) => e.setDoors(a + (b - a) * k))
const swing = (e: Engine, lane: number, a: number, b: number, secs: number) => during(secs, (k) => e.setGate(lane, a + (b - a) * k))
