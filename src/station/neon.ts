import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { sign } from './signs'

type C = CanvasRenderingContext2D
const SONG = '"StationSong", serif'
const RED = '#ff3b30', GREEN = '#2dff9a', BLUE = '#3aa0ff', PINK = '#ff4fa3', GOLD = '#ffb52e', WHITE = '#ffe9cf'

/** A bent glass tube: a wide glow, the gas, and a pale core. */
export function tube(c: C, color: string, draw: (c: C) => void, w = 7) {
  c.lineJoin = c.lineCap = 'round'
  c.strokeStyle = color
  c.save(); c.shadowColor = color; c.shadowBlur = 26; c.globalAlpha = 0.85; c.lineWidth = w; draw(c); c.stroke(); c.restore()
  c.save(); c.globalAlpha = 0.75; c.strokeStyle = '#fff'; c.lineWidth = w * 0.3; draw(c); c.stroke(); c.restore()
}
const poly = (...p: [number, number][]) => (c: C) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))) }
const ring = (x: number, y: number, r: number, a = 0, b = Math.PI * 2) => (c: C) => { c.beginPath(); c.arc(x, y, r, a, b) }
export const frame = (x: number, y: number, w: number, h: number, r = 18) => (c: C) => { c.beginPath(); c.roundRect(x, y, w, h, r) }
const curve = (d: string) => (c: C) => {
  c.beginPath()
  for (const [, k, n] of d.matchAll(/([MQCL])([^MQCL]*)/g)) {
    const v = n.trim().split(/[ ,]+/).map(Number)
    if (k === 'M') c.moveTo(v[0], v[1]); else if (k === 'L') c.lineTo(v[0], v[1])
    else if (k === 'Q') c.quadraticCurveTo(v[0], v[1], v[2], v[3]); else c.bezierCurveTo(v[0], v[1], v[2], v[3], v[4], v[5])
  }
}
/** Big characters, each outlined in tube the way Hong Kong's sign makers did it. */
function words(c: C, s: string, x: number, y: number, size: number, color: string, down = false) {
  c.font = `700 ${size}px ${SONG}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
  for (const [i, ch] of [...s].entries()) {
    const px = down ? x : x + (i - (s.length - 1) / 2) * size * 1.08, py = down ? y + i * size * 1.08 : y
    c.save(); c.shadowColor = color; c.shadowBlur = 24; c.strokeStyle = color; c.lineWidth = size * 0.05; c.strokeText(ch, px, py); c.fillStyle = color; c.globalAlpha = 0.28; c.fillText(ch, px, py); c.restore()
    c.save(); c.globalAlpha = 0.8; c.strokeStyle = '#fff'; c.lineWidth = size * 0.014; c.strokeText(ch, px, py); c.restore()
  }
}

/** The signs: where each is on the sheet, how it is drawn, and where along the arcade it hangs. */
export const SIGNS: { at: [number, number, number, number]; x: number; y: number; draw: (c: C) => void }[] = [
  { at: [0, 0, 256, 768], x: -7.4, y: 6.9, draw: (c) => { tube(c, GREEN, frame(20, 20, 216, 728)); tube(c, GOLD, frame(38, 38, 180, 692), 4); words(c, '茶餐廳', 128, 190, 170, RED, true) } }, // tea restaurant
  { at: [256, 0, 512, 512], x: 0.4, y: 7.1, draw: (c) => { // roast meats, with the goose
    tube(c, GOLD, curve('M120,150 Q96,96 140,74 Q176,64 178,104 Q176,150 208,176 Q300,150 384,190 Q430,176 452,150 Q440,232 376,262 Q300,300 214,268 Q160,236 164,170 Q160,140 120,150'))
    tube(c, GOLD, poly([262, 282], [258, 322], [238, 330]), 5); tube(c, GOLD, poly([306, 280], [308, 322], [290, 332]), 5)
    tube(c, RED, curve('M250,210 Q310,196 356,222'), 5); tube(c, WHITE, ring(146, 98, 4), 5)
    words(c, '燒臘', 256, 420, 140, RED) } },
  { at: [768, 0, 384, 512], x: 9.8, y: 7.2, draw: (c) => { // the pawnbroker's bat holding a coin
    tube(c, GREEN, curve('M192,150 Q150,110 96,118 Q48,60 20,70 Q34,150 92,176 Q140,170 192,196 Q244,170 292,176 Q350,150 364,70 Q336,60 288,118 Q234,110 192,150'))
    tube(c, GREEN, poly([192, 196], [192, 222]), 5); tube(c, RED, ring(192, 356, 132)); words(c, '押', 192, 360, 170, RED) } },
  { at: [1152, 0, 512, 384], x: 18.4, y: 7.2, draw: (c) => { // seafood
    tube(c, BLUE, curve('M70,130 Q170,40 300,96 Q352,120 380,130 L444,76 L432,132 L446,190 L380,136 Q340,180 262,192 Q150,206 70,130'))
    tube(c, WHITE, ring(140, 118, 8), 5); for (const x of [200, 244, 288]) tube(c, BLUE, ring(x, 134, 26, -1.2, 1.2), 4)
    words(c, '海鮮', 256, 290, 140, PINK) } },
  { at: [1664, 0, 256, 768], x: 26.4, y: 6.9, draw: (c) => { tube(c, RED, frame(20, 20, 216, 728, 60)); tube(c, BLUE, frame(40, 40, 176, 688, 46), 4); words(c, '大酒家', 128, 200, 165, GOLD, true) } }, // grand restaurant
  { at: [256, 512, 512, 384], x: 34, y: 7.2, draw: (c) => { // mahjong
    for (const [i, x] of [120, 256, 392].entries()) { tube(c, GREEN, frame(x - 50, 24, 100, 140, 14), 5); if (i === 0) tube(c, RED, ring(x, 94, 28)); if (i === 1) for (const d of [-22, 0, 22]) tube(c, BLUE, poly([x + d, 54], [x + d, 134]), 5); if (i === 2) tube(c, RED, poly([x, 46], [x, 142]), 6); if (i === 2) tube(c, RED, frame(x - 28, 66, 56, 44, 4), 5) }
    words(c, '麻雀', 256, 282, 140, PINK) } },
  { at: [768, 512, 384, 512], x: 43, y: 7.1, draw: (c) => { // herbal tea, with its gourd
    tube(c, GREEN, curve('M192,40 Q150,60 160,104 Q170,130 150,150 Q96,190 130,250 Q192,300 254,250 Q288,190 234,150 Q214,130 224,104 Q234,60 192,40'))
    tube(c, GREEN, poly([192, 40], [206, 14]), 5); words(c, '涼茶', 192, 400, 140, GREEN) } },
  { at: [1152, 384, 512, 384], x: -15.8, y: 7.1, draw: (c) => { // egg tarts
    tube(c, GOLD, curve('M136,110 Q256,40 376,110 Q256,170 136,110')); tube(c, WHITE, curve('M120,112 L150,186 Q256,230 362,186 L392,112'), 5); for (const x of [196, 256, 316]) tube(c, WHITE, poly([x, 160], [x + (x - 256) * -0.12, 200]), 4)
    words(c, '蛋撻', 256, 300, 130, GOLD) } },
]

/** What the bulbs on the buildings draw. Tsim Sha Tsui East has dressed its fronts in lights every Christmas since 1983. */
const flake = (c: C, x: number, y: number, r: number, color: string) => {
  c.strokeStyle = color; c.lineWidth = 9; c.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, u = Math.cos(a), v = Math.sin(a)
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + u * r, y + v * r)
    for (const s of [-1, 1]) { const b = a + s * 0.8; c.moveTo(x + u * r * 0.6, y + v * r * 0.6); c.lineTo(x + u * r * 0.6 + Math.cos(b) * r * 0.32, y + v * r * 0.6 + Math.sin(b) * r * 0.32) }
    c.stroke()
  }
}
const line = (c: C, color: string, draw: (c: C) => void, w = 9) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; draw(c); c.stroke() }
const big = (c: C, s: string, x: number, y: number, size: number, color: string) => { c.font = `700 ${size}px ${SONG}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(s, x, y) }
const CHRISTMAS: ((c: C) => void)[] = [
  (c) => { // the tree
    for (const [y, w] of [[120, 86], [210, 130], [310, 176]]) line(c, '#28e07a', poly([256 - w, y + 110], [256, y - 30], [256 + w, y + 110], [256 - w, y + 110]))
    line(c, '#c98444', poly([232, 424], [232, 480], [280, 480], [280, 424]))
    c.fillStyle = '#ffd34d'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 18 : 44; c.lineTo(256 + Math.cos(a) * r, 60 + Math.sin(a) * r) } c.fill()
    for (const [x, y, k] of [[220, 200, 0], [290, 190, 1], [190, 290, 2], [262, 286, 0], [326, 296, 1], [150, 392, 1], [220, 384, 2], [296, 390, 0], [366, 394, 2]]) { c.fillStyle = ['#ff4b3e', '#ffd34d', '#4db2ff'][k]; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill() } },
  (c) => { big(c, '聖誕', 256, 150, 190, '#ff4b3e'); big(c, '快樂', 256, 360, 190, '#ffd34d') },
  (c) => { flake(c, 256, 256, 200, '#bfe6ff'); flake(c, 82, 90, 60, '#ffffff'); flake(c, 436, 420, 60, '#ffffff'); flake(c, 440, 84, 44, '#7fc8ff'); flake(c, 76, 430, 44, '#7fc8ff') },
  (c) => { // bells
    for (const [x, s] of [[170, -1], [342, 1]]) { c.save(); c.translate(x, 250); c.rotate(s * -0.3); line(c, '#ffc83a', curve('M-92,120 Q-62,90 -62,20 Q-60,-70 0,-76 Q60,-70 62,20 Q62,90 92,120 L-92,120')); c.fillStyle = '#ffc83a'; c.beginPath(); c.arc(0, 142, 18, 0, 7); c.fill(); c.restore() }
    line(c, '#ff4b3e', curve('M256,130 Q170,60 130,110 Q140,170 256,130 Q342,60 382,110 Q372,170 256,130')); line(c, '#ff4b3e', poly([256, 130], [226, 200]), 8); line(c, '#ff4b3e', poly([256, 130], [286, 200]), 8) },
]
const ALWAYS: ((c: C) => void)[] = [
  (c) => { // the city's flower
    for (let i = 0; i < 5; i++) { c.save(); c.translate(256, 262); c.rotate((i * Math.PI * 2) / 5); line(c, '#ff5fb0', curve('M0,-14 C-96,-70 -80,-190 14,-214 C70,-170 74,-80 0,-14')); line(c, '#ffd0e6', curve('M2,-40 Q-20,-110 10,-168'), 5); c.restore() } },
  (c) => { // a junk under sail
    line(c, '#ff4b3e', curve('M250,70 Q360,120 372,330 L256,330 Q262,200 250,70')); line(c, '#ff4b3e', curve('M228,120 Q130,190 122,330 L232,330 Q236,220 228,120'))
    for (const y of [170, 230, 290]) { line(c, '#ff8a5c', poly([258, y], [352 + (y - 170) * 0.13, y + 8]), 5); if (y > 180) line(c, '#ff8a5c', poly([232, y], [150 - (y - 230) * 0.3, y + 6]), 5) }
    line(c, '#ffc83a', curve('M90,356 Q110,424 180,428 L340,428 Q408,420 430,346 L90,356')); for (const y of [460, 490]) line(c, '#4db2ff', curve(`M60,${y} Q108,${y - 20} 156,${y} Q204,${y + 20} 252,${y} Q300,${y - 20} 348,${y} Q396,${y + 20} 452,${y}`), 7) },
  (c) => { big(c, '香', 256, 140, 220, '#4db2ff'); big(c, '港', 256, 374, 220, '#ff5fb0') },
  (c) => { // three lanterns
    for (const [x, y, s] of [[130, 200, 0.8], [270, 280, 1.15], [410, 180, 0.7]]) { c.save(); c.translate(x, y); line(c, '#ffc83a', poly([0, -y], [0, -78 * s]), 5); c.scale(s, s); line(c, '#ff4b3e', curve('M-40,-66 Q-104,0 -40,66 L40,66 Q104,0 40,-66 L-40,-66')); line(c, '#ff4b3e', curve('M0,-66 Q0,0 0,66'), 6); line(c, '#ff8a5c', curve('M-22,-66 Q-52,0 -22,66'), 5); line(c, '#ff8a5c', curve('M22,-66 Q52,0 22,66'), 5); line(c, '#ffc83a', poly([-46, -74], [46, -74]), 10); line(c, '#ffc83a', poly([-46, 74], [46, 74]), 10); for (const q of [-18, 0, 18]) line(c, '#ffc83a', poly([q, 84], [q, 128]), 5); c.restore() } },
]
/** In Hong Kong's own calendar: December, and the first days of the new year. */
export const christmas = (now = new Date()) => { const [d, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Hong_Kong', day: 'numeric', month: 'numeric' }).format(now).split('/').map(Number); return m === 12 || (m === 1 && d < 3) }

let drawn: THREE.Texture | null = null
/** all the neon signs on one sheet, black where there is no light */
export const neonSheet = () => (drawn ??= sign(2048, 1024, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 2048, 1024); for (const s of SIGNS) { c.save(); c.beginPath(); c.rect(...s.at); c.clip(); c.translate(s.at[0], s.at[1]); s.draw(c); c.restore() } }))

let hung: THREE.Texture | null = null
/** four pictures to be hung on towers in bulbs: the season's, or the city's own */
export const bulbSheet = () => (hung ??= sign(1024, 1024, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024); (christmas() ? CHRISTMAS : ALWAYS).forEach((d, i) => { c.save(); c.translate((i % 2) * 512, Math.floor(i / 2) * 512); d(c); c.restore() }) }))

/** Neon over the shops and pictures in bulbs on the towers behind them. */
export class Neon {
  root = new THREE.Group()
  private t = { value: 0 }

  constructor(towers: { x: number; z: number }[]) {
    const W = 2048, H = 1024, M = 0.0095
    const sheet = neonSheet()
    const glow: THREE.BufferGeometry[] = [], boards: THREE.BufferGeometry[] = []
    SIGNS.forEach((s, i) => {
      const [x, y, w, h] = s.at, a = w * M, b = h * M
      const p = new THREE.PlaneGeometry(a, b), uv = p.attributes.uv
      for (let k = 0; k < 4; k++) uv.setXY(k, (x + uv.getX(k) * w) / W, 1 - (y + (1 - uv.getY(k)) * h) / H)
      p.setAttribute('one', new THREE.BufferAttribute(new Float32Array(4).fill(i), 1))
      glow.push(p.rotateY(Math.PI).translate(s.x, s.y + b / 2, 28.9))
      const paint = new THREE.Color(['#0d1a14', '#1c0f08', '#0c1713', '#0a1020', '#1a090b', '#0e1512', '#0b1810', '#1a1209'][i])
      const own: THREE.BufferGeometry[] = [new THREE.BoxGeometry(a - 0.06, b - 0.06, 0.16).translate(s.x, s.y + b / 2, 29.05)]
      for (const d of [-1, 1]) own.push(new THREE.BoxGeometry(0.09, 0.09, 1.6).translate(s.x + d * a * 0.36, s.y + b * 0.8, 29.9), new THREE.BoxGeometry(0.09, s.y + b * 0.2 - 6.2, 0.09).translate(s.x + d * a * 0.36, 6.2 + (s.y + b * 0.2 - 6.2) / 2, 29.2))
      for (const o of own) o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count * 3).map((_, k) => paint.toArray()[k % 3]), 3))
      boards.push(...own)
    })
    this.root.add(new THREE.Mesh(mergeGeometries(boards)!, new THREE.MeshBasicMaterial({ vertexColors: true })))
    const neon = new THREE.Mesh(mergeGeometries(glow)!, new THREE.ShaderMaterial({
      uniforms: { map: { value: sheet }, t: this.t }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float one; varying vec2 u; flat varying float i; void main() { u = uv; i = one; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      // one of them has a tired transformer, as one always does
      fragmentShader: `uniform sampler2D map; uniform float t; varying vec2 u; flat varying float i;
        void main() { float on = 0.94 + 0.06 * sin( t * 9.0 + i * 2.1 );
          if ( i == 3.0 ) { float s = fract( t / 11.0 ); on *= 1.0 - 0.8 * step( 0.90, s ) * step( 0.45, fract( sin( floor( t * 16.0 ) ) * 437.5 ) ); }
          gl_FragColor = vec4( texture2D( map, u ).rgb * 1.75 * on, 1.0 ); }`,
    }))
    this.root.add(neon)

    const art = bulbSheet()
    const bulbs = towers.map(({ x, z }, i) => {
      const p = new THREE.PlaneGeometry(15, 15)
      p.setAttribute('one', new THREE.BufferAttribute(new Float32Array(4).fill(i % 4), 1))
      return p.rotateY(Math.PI).translate(x, 19.6, z)
    })
    this.root.add(new THREE.Mesh(mergeGeometries(bulbs)!, new THREE.ShaderMaterial({
      uniforms: { map: { value: art }, t: this.t }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float one; varying vec2 u; flat varying float i; void main() { u = uv; i = one; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform sampler2D map; uniform float t; varying vec2 u; flat varying float i;
        void main() {
          const float N = 84.0; vec2 g = u * N, c = ( floor( g ) + 0.5 ) / N, f = fract( g ) - 0.5;
          vec2 at = vec2( mod( i, 2.0 ), 1.0 - floor( i / 2.0 ) ) * 0.5;
          vec3 k = textureLod( map, at + c * 0.5, 1.5 ).rgb;
          float px = max( fwidth( g.x ), fwidth( g.y ) );
          float bulb = mix( smoothstep( 0.34 + px, 0.34 - px * 0.6, length( f ) ) * 1.7, 0.62, smoothstep( 0.35, 0.9, px ) );
          // drawn from the ground up, held, and drawn again
          float s = fract( t / 16.0 + i * 0.21 ), up = smoothstep( 0.0, 0.02, s * 5.0 - u.y ) * ( 1.0 - smoothstep( 0.96, 1.0, s ) );
          float blink = 0.8 + 0.2 * sin( t * 3.1 + fract( sin( dot( floor( g ), vec2( 12.9, 78.2 ) ) ) * 437.5 ) * 6.28 );
          gl_FragColor = vec4( k * k * bulb * up * blink * 1.35, 1.0 );
        }`,
    })))
  }
  step(dt: number) { this.t.value += dt }
}
