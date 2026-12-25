import * as THREE from 'three'
import { sky } from './light.ts'
import type { Market } from '../tickforge/market'

/** The walls answer. A press on a facade puts the light on behind that window, and from there it runs along the
 * floor, up and down the house and on to the next ones, window by window, until everybody has gone back to bed. In
 * some of the lit windows somebody lives, and in the one that was pressed somebody comes to look who it was. */

export const PRESSES = 4
/** metres a second along a floor and up the floors, how far it gets, and after how many seconds the last lamp is out */
export const ALONG = 34, UP = 17, REACH = 150, LIFE = 12
/** the size of one window, as the wall shader counts them */
export const PANE = [2.7, 3.3] as const

const taps = new Float32Array(4 * PRESSES).fill(-1e6)
const state = { still: false, homes: true, slow: false }
const press = new THREE.Vector4()
/** The shops: where he is, a little late, because a door takes a moment to see somebody, and since when there is anything to see inside. */
export const inside = { from: 1e9 }
export const SHUTTERS = 3
const at = { x: 1e6, z: 1e6 }, guest = new THREE.Vector4(), shut = new Float32Array(4 * SHUTTERS)
export const LEVELS = 10
const book = new Float32Array(8 * LEVELS), deal = new THREE.Vector4()
/** x: how many presses still show, the newest first; y: does anybody live there; z: 1 where light may run, 0 for people who asked for less movement */
export const touched = {
  uTouch: { value: taps },
  uPress: { get value() {
    let on = 0; while (on < PRESSES && sky.t.value - taps[4 * on + 3] < LIFE) on++
    return press.set(on, state.homes && !state.slow ? 1 : 0, state.still ? 0 : 1, 0)
  } },
  uBook: { value: book }, uDeal: { value: deal },
  uGuest: { get value() { return guest.set(at.x, at.z, 0, Math.min(1, Math.max(0, (sky.t.value - inside.from) / 1.2))) } }, uShut: { value: shut },
}
/** Less movement: a press only puts the lights on and off again, and those at home stand still. */
export const hush = (still: boolean) => { state.still = still }
/** For phones: nobody at home. */
export const homes = (on: boolean) => { state.homes = on }
/** Told by the blocks when the graphics card has trouble keeping up. */
export const slow = (on: boolean) => { state.slow = on }
/** Every step: the doors of the shops look who is there, and shutters go up or come down. A shutter that was sent up stays up while he
 * is about, and at least long enough to look. */
const slots = Array.from({ length: SHUTTERS }, () => ({ want: 0, since: 0, up: 0 }))
export function visit(who: { x: number; z: number } | null | undefined, dt: number) {
  if (!who) at.x = at.z = 1e6
  else { const k = Math.hypot(who.x - at.x, who.z - at.z) > 12 ? 1 : 1 - Math.exp(-dt / 0.3); at.x += (who.x - at.x) * k; at.z += (who.z - at.z) * k }
  slots.forEach((s, i) => {
    if (!s.want && !s.up) return
    s.since += dt; const far = who ? Math.hypot(who.x - shut[4 * i], who.z - shut[4 * i + 2]) : 1e6
    if (s.want && (s.since > 40 || (s.since > 12 && far > 14) || far > 70)) s.want = 0
    // slat after slat over the roller, so it does not run evenly; without that for people who asked for less movement
    const pace = (s.want ? 0.44 : 0.36) * (state.still ? 1 : 0.55 + 0.9 * Math.abs(Math.sin(s.up * 46)))
    s.up = s.want ? Math.min(1, s.up + pace * dt) : Math.max(0, s.up - pace * dt); shut[4 * i + 3] = s.up
  })
}
/** A press on a shop front, at that spot of the wall: a shutter rattles up, or comes down again; a glass door opens. */
export function knock(p: { x: number; y: number; z: number }) {
  let i = slots.findIndex((s, i) => (s.want || s.up) && Math.hypot(shut[4 * i] - p.x, shut[4 * i + 2] - p.z) < 1.8)
  if (i >= 0) { slots[i].want = slots[i].want ? 0 : 1; slots[i].since = 0; return slots[i].want === 1 }
  i = slots.findIndex((s) => !s.want && !s.up); if (i < 0) i = slots.reduce((b, s, k) => (s.since > slots[b].since ? k : b), 0)
  Object.assign(slots[i], { want: 1, since: 0, up: 0.001 }); shut.set([p.x, p.y, p.z, 0.001], 4 * i); return true
}
/** All shut, and nobody there. */
export const closed = () => { for (const s of slots) s.want = s.up = 0; shut.fill(0); at.x = at.z = 1e6 }
/** Whoever wants to know that a wall was pressed, the people in the street say. */
export const told: { press: ((p: { x: number; y: number; z: number }) => void) | null } = { press: null }
/** A press on a wall. */
export function tap(p: { x: number; y: number; z: number }) {
  taps.copyWithin(4, 0); taps.set([p.x, p.y, p.z, sky.t.value]); told.press?.(p)
}
export const quiet = () => { taps.fill(-1e6) }

/** From where the towers across the water are read as a chart (x, z), how wide one price is there and how high the
 * whole book, both seen from there at a distance of a kilometre. */
const EYE = { x: -150, z: 178 }, STEP = 40, MIDDLE = -130, HIGH = 175
/** The ten best prices a side as heights: how much is on offer up to and including each price, the best first. It is
 * the sum of the engine's own ladder and nothing else; `most` is what stands for full height. */
export function depth(ladder: ArrayLike<number>) {
  const out = new Float64Array(2 * LEVELS); let most = 0
  for (let side = 0; side < 2; side++) for (let i = 0, sum = 0; i < LEVELS; i++) { sum += ladder[side * 2 * LEVELS + 2 * i + 1]; out[side * LEVELS + i] = sum; most = Math.max(most, sum) }
  return { out, most }
}
/** The order book of a market on the windows across the harbour: what buyers offer in green on the left, what sellers
 * ask in red on the right, the best prices in the middle. The market is simulated, and matched by tickforge. */
export class Ledger {
  market: Market | null = null
  private on = 0
  private want = false
  private most = 1
  private seen = 0
  /** Put it on the towers. Without a market of the trading floor to show it starts one, which is when the engine is fetched. */
  async show(market?: Market | null) {
    this.want = true
    if (market) this.market = market
    else if (!this.market) { const { Market } = await import('../tickforge/market'), m = new Market(); await m.start(1 + Math.floor(Math.random() * 1e6)); this.market ??= m }
    this.seen = this.market!.trades
  }
  /** Put it away; `at_once` when he leaves, since nobody is there to fade it. */
  hide(at_once = false) { this.want = false; if (at_once) this.on = deal.z = 0 }
  get shown() { return this.want }
  /** The best prices, and where on the screen the middle between them is: from the water up to over the towers. */
  quote(cam: THREE.Camera) {
    if (!this.market || this.on < 0.6) return null
    const at = (y: number) => { const v = new THREE.Vector3(EYE.x + MIDDLE, y, EYE.z + 1000).project(cam); return [50 + v.x * 50, 50 - v.y * 50] }, [x, foot] = at(6), [, top] = at(HIGH + 26), l = this.market.ladder
    return { bid: l[0], ask: l[2 * LEVELS], x, top, foot }
  }
  /** Your own order. */
  trade(sell: boolean) { this.market?.trade(sell) }
  /** `run`: move the market on as well, which the trading floor does itself while he is there. */
  step(dt: number, run = true) {
    const m = this.market; this.on = THREE.MathUtils.clamp(this.on + (this.want && m ? dt : -dt) / 1.6, 0, 1)
    deal.set(MIDDLE, STEP, this.on * this.on * (3 - 2 * this.on), state.still ? 0 : 1); if (!m || !this.on) return
    if (run) m.step(dt)
    const { out, most } = depth(m.ladder), ease_ = 1 - Math.exp(-dt * 7); this.most += (Math.max(most, 1) - this.most) * (1 - Math.exp(-dt * 0.8))
    for (let i = 0; i < 2 * LEVELS; i++) { const k = 4 * i; book[k] += ((out[i] / this.most) * HIGH - book[k]) * ease_; book[k + 1] *= Math.exp(-dt * 3.2); book[k + 2] *= Math.exp(-dt * 0.9) }
    // the trades since the last picture, each at its own price: a sale takes from the buyers, a purchase from the sellers
    const n = Math.min(m.trades - this.seen, m.recent.length); this.seen = m.trades
    for (let j = 0; j < n; j++) { const q = m.recent[j], side = q.sell ? 0 : 1, best = m.ladder[side * 2 * LEVELS]; const at = side * LEVELS + THREE.MathUtils.clamp(Math.round(Math.abs(best - q.price) * 100), 0, LEVELS - 1); book[4 * at + (q.maker === 0 || q.taker === 0 ? 2 : 1)] = 1 }
  }
}

export const TOUCH_GLSL = `
  uniform vec4 uTouch[ ${PRESSES} ]; uniform vec4 uPress;
  // is the light on in the window with its middle at c because somebody pressed the wall? k is that window's own number
  float stir( vec3 c, float k, float house ) {
    float on = 0.0;
    for ( int i = 0; i < ${PRESSES}; i++ ) {
      if ( float( i ) >= uPress.x ) break;
      float age = t - uTouch[ i ].w; vec3 v = c - uTouch[ i ].xyz; float far = length( v.xz ), up = abs( v.y ), way = far + up * 1.1, k2 = fract( k * 57.31 );
      if ( uPress.z < 0.5 ) { on = max( on, step( way, 45.0 ) * step( k, 0.7 ) * smoothstep( 0.0, 0.8, age ) * smoothstep( 4.5, 3.0, age ) ); continue; }
      if ( k > mix( 1.0, 0.45, smoothstep( 12.0, ${REACH}.0, way ) ) || way > ${REACH}.0 ) continue; // further out not everybody wakes
      // when it gets here: along the floor first, then from floor to floor; the next house is a little late
      float late = far / ${ALONG}.0 + max( up - 1.6, 0.0 ) / ${UP}.0 + smoothstep( 4.0, 14.0, way ) * ( 0.35 * k2 + 0.5 * fract( house * 0.377 ) * smoothstep( 14.0, 40.0, far ) ), a = age - late, stay = 1.1 + 1.5 * fract( k * 91.7 ) + ( way < 4.5 ? 6.2 : 0.0 );
      if ( a < 0.0 || a > stay ) continue;
      float lamp = k2 > 0.72 && a < 0.42 ? step( 0.5, fract( a * 7.0 + 0.55 ) ) * 0.75 : 1.0; // some have a tube that blinks before it burns
      on = max( on, lamp * smoothstep( stay, stay - 0.12, a ) );
    }
    return on;
  }
  // the order book on the towers across the water. Seen from the promenade each price is one strip of the skyline, near towers and far ones alike
  uniform vec4 uBook[ ${2 * LEVELS} ]; uniform vec4 uDeal;
  vec3 ledger( vec3 w, vec3 n, float house, vec3 glow ) {
    vec2 side = normalize( vec2( -n.z, n.x ) ), g = vec2( dot( w.xz, side ) / 2.7, w.y / 3.3 ); float px = distance( w, cameraPosition ) * 0.0004, many = exp2( max( 0.0, ceil( log2( px * 1.5 ) ) ) ), blur = smoothstep( 0.35, 1.1, px );
    vec2 q = fract( g ), cell = floor( g / many ), mid = ( cell + 0.5 ) * many; float pane = smoothstep( 0.06, 0.14, q.x ) * smoothstep( 0.94, 0.86, q.x ) * smoothstep( 0.20, 0.28, q.y ) * smoothstep( 0.90, 0.82, q.y );
    float far = 1000.0 / ( w.z - ${EYE.z}.0 ), x = ( uDeal.x - ( w.x + side.x * ( mid.x * 2.7 - dot( w.xz, side ) ) - ${EYE.x}.0 ) * far ) / uDeal.y, y = ( mid.y * 3.3 - 4.0 ) * far, r = h2( cell + house * 3.1 + 0.3 ); vec3 dim = glow * 0.30;
    if ( abs( x ) > ${LEVELS}.0 ) return mix( glow, dim, uDeal.z );
    // to the left of the middle the buyers, to the right the sellers; from strip to strip one row of windows stays dark
    int i = int( abs( x ) ) + ( x < 0.0 ? 0 : ${LEVELS} ); vec4 b = uBook[ i ]; float in_ = step( y, b.x ) * step( 0.07, fract( abs( x ) ) ), top = in_ * smoothstep( b.x - 12.0, b.x - 3.0, y );
    float own = h2( cell + 7.7 ); vec3 c = x < 0.0 ? vec3( 0.08, 0.92, 0.38 ) : vec3( 1.15, 0.17, 0.10 ), lit = c * in_ * ( step( r, 0.52 + 0.3 * top ) * ( 0.20 + 0.75 * own * own + 0.9 * top ) + 0.035 );
    lit += c * in_ * b.y * uDeal.w * 1.2 + vec3( 1.0, 0.93, 0.80 ) * b.z * step( y, 130.0 * b.z ) * step( r, 0.8 ) * 1.5; // your own order: a white column at its price
    return mix( glow, dim * ( 1.0 - 0.7 * in_ ) + lit * mix( pane, 0.6, blur * 0.7 ), uDeal.z );
  }
  float limb( vec2 p, vec2 a, vec2 b, float r ) { vec2 v = p - a, e = b - a; return length( v - e * clamp( dot( v, e ) / dot( e, e ), 0.0, 1.0 ) ) - r; }
  // somebody at home. q from between the feet, in metres; go: -1 or 1 on the way there, 0 facing us; ph: where in a step; arm: 0 down, 1 waving, 2 on the phone, 3 at the curtain
  vec4 lodger( vec2 q, float k, float go, float ph, float arm, float swing, float px ) {
    q.y *= 1.68 / ( 1.56 + 0.2 * fract( k * 13.7 ) ); float side_ = abs( go ), s = sin( ph ) * side_, one = fract( k * 7.3 ), two = fract( k * 31.1 ), nod = arm > 0.0 && arm < 1.5 ? arm : 0.0;
    vec3 cloth = one < 0.3 ? vec3( 0.50, 0.49, 0.46 ) : one < 0.5 ? vec3( 0.09, 0.12, 0.20 ) : one < 0.7 ? vec3( 0.26, 0.09, 0.08 ) : one < 0.85 ? vec3( 0.13, 0.19, 0.16 ) : vec3( 0.32, 0.27, 0.19 ), skin = vec3( 0.46, 0.33, 0.26 ), black = vec3( 0.03, 0.026, 0.025 ), c = vec3( 0.05, 0.055, 0.075 );
    float hip = mix( 0.085, 0.02, side_ ), d = min( limb( q, vec2( -hip, 0.84 ), vec2( -hip * 1.1 - 0.30 * s, 0.06 + 0.10 * side_ * max( cos( ph ), 0.0 ) ), 0.075 ), limb( q, vec2( hip, 0.84 ), vec2( hip * 1.1 + 0.30 * s, 0.06 + 0.10 * side_ * max( -cos( ph ), 0.0 ) ), 0.075 ) );
    // hips, waist, chest and sloping shoulders
    float wide = mix( mix( 0.155, 0.135, smoothstep( 0.86, 1.02, q.y ) ), 0.185, smoothstep( 1.02, 1.30, q.y ) ) * mix( 1.0, 0.68, side_ ) * ( two > 0.5 ? 0.92 : 1.0 ), body = max( abs( q.x ) - wide, max( 0.84 - q.y, q.y - 1.43 + 0.42 * abs( q.x ) + 1.6 * q.x * q.x ) ); if ( body < d ) { d = body; c = cloth; }
    // arms: the left hangs or swings, the right does something
    float sh = mix( 0.175, 0.0, side_ ) * ( two > 0.5 ? 0.92 : 1.0 ); vec2 el = vec2( -sh - 0.05 - 0.13 * s, 1.09 ), ha = vec2( -sh - 0.03 - 0.24 * s, 0.86 ), er = vec2( sh + 0.05 + 0.13 * s, 1.09 ), hr = vec2( sh + 0.03 + 0.24 * s, 0.86 );
    if ( arm > 2.5 ) { er = vec2( sh + 0.20, 1.38 ); hr = vec2( sh + 0.42, 1.52 ); } else if ( arm > 1.5 ) { er = vec2( sh + 0.13, 1.14 ); hr = vec2( 0.13, 1.50 ); }
    else if ( arm > 0.0 ) { er = mix( er, vec2( sh + 0.17, 1.17 ), arm ); hr = mix( hr, vec2( sh + 0.19 + 0.12 * swing, 1.46 - 0.03 * abs( swing ) ), arm ); }
    float sl = min( min( limb( q, vec2( -sh, 1.31 ), el, 0.052 ), limb( q, el, ha, 0.040 ) ), min( limb( q, vec2( sh, 1.31 ), er, 0.052 ), limb( q, er, hr, 0.040 ) ) ); if ( sl < d ) { d = sl; c = cloth * 0.85; }
    vec2 palm = hr + ( hr - er ) * 0.16; float hands = min( length( q - ha + vec2( 0.0, 0.03 ) ) - 0.040, limb( q, hr, palm, nod > 0.0 ? 0.042 : 0.036 ) ); if ( hands < d ) { d = hands; c = skin; }
    float neck = limb( q, vec2( 0.0, 1.36 ), vec2( 0.0, 1.48 ), 0.048 ); if ( neck < min( d, 0.0 ) || neck < d ) { d = neck; c = skin * 0.6; }
    // looking down at the street more of the hair shows
    vec2 h = ( q - vec2( 0.02 * go, 1.555 - 0.02 * nod ) ) / vec2( 0.80, 1.05 ); float head = length( h ) - 0.110; if ( head < max( d, 0.0 ) ) { d = head; float brow = 0.035 - 0.03 * nod - ( two > 0.5 ? 0.12 : 0.05 ) * smoothstep( 0.045, 0.085, abs( h.x + 0.05 * go ) ); c = mix( skin * ( 1.0 - 0.35 * smoothstep( 0.03, 0.0, abs( h.y + 0.012 ) ) * smoothstep( 0.075, 0.03, abs( h.x ) ) ), black, max( smoothstep( brow - 0.008, brow + 0.008, h.y ), smoothstep( -0.03, -0.05, h.x * go ) ) ); }
    if ( two > 0.5 && q.y > 1.36 && q.y < 1.6 ) { float hair = max( limb( q, vec2( -0.03 * go, 1.42 ), vec2( -0.03 * go, 1.58 ), 0.098 ), 0.060 - abs( q.x + 0.03 * go ) ); if ( hair < min( d, 0.0 ) || hair < d ) { d = hair; c = black; } }
    // the lamp is above and behind them: light on top, dark towards the edges and the feet
    return vec4( c * ( 0.42 + 0.58 * smoothstep( 0.0, 0.055, -d ) ) * mix( 0.45, 1.1, smoothstep( 0.6, 1.6, q.y ) ), smoothstep( px + 0.006, -px - 0.006, d ) );
  }
  // a lit window near enough to look into: who is behind it. lit is how much of the lamp gets out here, glow what was seen without them
  vec3 home( vec3 w, vec3 n, float house, float lit, vec3 glow ) {
    vec2 side = normalize( vec2( -n.z, n.x ) ), g_ = vec2( dot( w.xz, side ) / 2.7, w.y / 3.3 ), id = floor( g_ ), f_ = fract( g_ );
    float k = h2( id * 1.31 + house * 2.3 + 71.0 ), z = -1.0, x = 0.0, go = 0.0, ph = 0.0, arm = 0.0, swing = 0.0, time = t * uPress.z; bool bare = h2( id + 41.0 ) < 0.45; // nobody has drawn the curtain there
    vec3 warm = mix( vec3( 1.0, 0.62, 0.30 ), vec3( 0.80, 0.90, 1.0 ), step( 0.66, h2( id + house + 9.0 ) ) ) * ( 0.35 + 0.9 * h2( id + 21.0 ) ) * lit;
    if ( uPress.z > 0.5 ) for ( int i = 0; i < ${PRESSES}; i++ ) {
      if ( float( i ) >= uPress.x ) break;
      vec3 q = uTouch[ i ].xyz; float age = t - uTouch[ i ].w; if ( age < 0.5 || age > 9.0 || abs( dot( q - w, n ) ) > 1.5 ) continue;
      // the window that was pressed, and now and then the ones beside, above and below it: what was pressed may have been the wall between them
      vec2 g = vec2( dot( q.xz, side ) / 2.7, q.y / 3.3 ), off = abs( floor( g ) - id ); float k3 = fract( k * 23.0 ), own = off.x + off.y; if ( own > 1.0 || ( own > 0.5 && k3 > 0.5 ) ) continue;
      age -= own * ( 0.4 + 2.0 * k3 ); if ( age < 0.5 || age > 7.4 ) continue;
      float to = own > 0.5 ? 0.8 + 1.1 * fract( k * 41.0 ) : clamp( fract( g.x ) * 2.7, 0.7, 2.0 ), from = k > 0.5 ? -0.3 : 3.0, in_ = smoothstep( 0.5, 1.9, age ) * smoothstep( 7.4, 6.0, age ), walk = step( 0.02, in_ ) * step( in_, 0.96 );
      x = mix( from, to, in_ ); z = mix( 1.9, 0.14, in_ ); go = walk * sign( to - from ) * ( age > 4.0 ? -1.0 : 1.0 ); ph = age * 8.5; arm = smoothstep( 2.0, 2.4, age ) * smoothstep( 5.9, 5.5, age ); swing = sin( age * 10.5 ); k = fract( k * 77.7 + q.x ); break;
    }
    if ( z < 0.0 ) {
      if ( k > 0.14 ) return glow;
      float what = floor( k * 28.57 ), own = fract( k * 1531.0 ); // four ways to spend the evening
      if ( what > 2.5 ) return glow * vec3( 0.42, 0.72, 1.6 ) * ( 0.30 + 0.34 * ns( vec2( time * 1.9, k * 90.0 ) ) + 0.22 * step( 0.6, ns( vec2( time * 0.8, k * 50.0 ) ) ) ); // television, and nothing else on
      if ( !bare ) return glow;
      if ( what < 1.0 ) { x = 0.7 + 1.3 * own + 0.03 * sin( time * 0.7 + own * 9.0 ); z = 0.3; arm = own > 0.5 ? 2.0 : 0.0; }
      else if ( what < 2.0 ) { float u = fract( time / ( 16.0 + 8.0 * own ) + own ) * 4.0, back = step( 2.0, u ), v = min( fract( u * 0.5 ) * 2.0, 1.0 ); if ( mod( u, 2.0 ) >= 1.0 ) return glow; go = 1.0 - 2.0 * back; x = mix( -0.4, 3.1, back > 0.5 ? 1.0 - v : v ); z = 0.6; ph = v * 3.5 / 0.62 * 3.14159; }
      else { // drawing the curtain, and opening it again
        float u = fract( time / 46.0 + own ) * 46.0, veil = smoothstep( 0.0, 3.2, u ) * smoothstep( 26.2, 23.0, u ) * 0.86; glow = mix( glow, warm * 0.9 * ( 0.70 + 0.16 * sin( f_.x * 95.0 ) ), smoothstep( 0.0, 0.02, veil - f_.x ) );
        if ( ( u > 27.5 && u < 45.0 ) || ( u > 4.0 && u < 22.0 ) || f_.x < veil ) return glow; x = veil * 2.7 + 0.30; z = 0.22; arm = 3.0; }
    }
    vec3 E = cameraPosition - w; float far = length( E ), px = far * 0.0011; E /= far; vec2 q = f_ * vec2( 2.7, 3.3 ) - vec2( dot( E.xz, side ), E.y ) * z / max( dot( E, n ), 0.03 ); q.x -= x; if ( arm > 2.5 ) q.x = -q.x;
    if ( abs( q.x ) > 0.75 || q.y > 1.95 || q.y < 0.0 ) return glow;
    // against the lamp in the room: a dark shape with a soft edge, softer the further back they are
    vec4 f = lodger( q, k * 15.0, go, ph, arm, swing, px * 0.7 + 0.012 + 0.02 * z ); return mix( glow, warm * f.rgb * 0.16 + glow * 0.07, f.a * 0.96 * smoothstep( 0.13, 0.06, px ) );
  }`
