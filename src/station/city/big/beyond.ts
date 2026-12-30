import * as THREE from 'three'
import { BEYOND } from '../../placing'
import { DAYLIGHT, NOISE, sky } from '../light'
import { brink, KNOWN, type Plan } from './plan'

/** What lies beyond the map: the hills of the island and of the mainland from their real summits, and the town at their foot,
 * which is made up. Seen only from kilometres away, through the haze. */

const TOPS = [[-2665, 2073, 552], [-3726, 2549, 494], [-3150, 2300, 470], [-1583, 2859, 479], [-900, 3050, 370], [25, 3480, 439], [700, 3700, 330], [1417, 3978, 430], [2550, 3048, 433], [3571, 3590, 436], [4911, 2837, 532], [4200, 3200, 420], [6300, 3300, 312], [3055, 1987, 200], [-4700, 2900, 250], [1612, -6398, 495], [67, -6099, 457], [2900, -6600, 480], [4187, -6908, 577], [5630, -5136, 602], [-1400, -6500, 365], [-3000, -7200, 340]]
const seed = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s) }
const noise = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (seed(i, j) * (1 - u) + seed(i + 1, j) * u) * (1 - v) + (seed(i, j + 1) * (1 - u) + seed(i + 1, j + 1) * u) * v }
const smooth = THREE.MathUtils.smoothstep

/** How high the made up land lies, in metres over the map's nought; below the sea where there is none. It goes on from the real one where the map ends. */
function lie(plan: Plan, x: number, z: number) {
  let h = 0; for (const [tx, tz, th] of TOPS) h = Math.max(h, th * Math.exp(-((Math.hypot(x - tx, z - tz) / (700 + th * 1.1)) ** 1.5)))
  const spur = Math.abs(noise(x / 420, z / 420) - 0.5) * 2, fine = Math.abs(noise(x / 150 + 7, z / 150) - 0.5) * 2, south = z > 0
  if (south) h *= smooth(z, 900, 2050) // down to the water, not cut off in mid-air
  const flat = south ? (z > 1720 ? 7 + 22 * fine : -20) : 6 + 10 * fine * smooth(-z, 3800, 5200) - 26 * (x < -2000 && z > -5200 ? smooth(-x, 2000, 2200) : 0) - 26 * smooth(z, -2300, -1500)
  const made = Math.max(h * (1.04 - 0.3 * spur - 0.13 * fine) - 12, flat), [u, v, d] = brink(x, z), far = smooth(d, 20, 700), y = plan.level(u, v)
  return made * far + (y > 0 ? y - 1.5 : -8) * (1 - far)
}
const REAL = KNOWN.map(([a, b, c, d]) => `( w.x > ${a}.0 && w.z > ${b}.0 && w.x < ${c}.0 && w.z < ${d}.0 )`).join(' || ')

function hills(plan: Plan) {
  const g = new THREE.Group()
  for (const [z0, z1] of [[400, 5400], [-8200, -1400]]) {
    const p = new THREE.PlaneGeometry(14000, z1 - z0, 220, 80).rotateX(-Math.PI / 2).translate(0, 0, (z0 + z1) / 2), a = p.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < a.count; i++) a.setY(i, lie(plan, a.getX(i), a.getZ(i)))
    p.computeVertexNormals()
    const m = new THREE.Mesh(p, new THREE.ShaderMaterial({ uniforms: { ...sky }, vertexShader: 'varying vec3 w, n; void main() { w = position; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }', fragmentShader: `varying vec3 w, n; ${NOISE} ${DAYLIGHT}
      void main() { if ( ${REAL} ) discard; // the real ones stand there
        float a = ns( w.xz / 38.0 ), b = ns( w.xz / 11.0 ); vec3 N = normalize( normalize( n ) + vec3( a - 0.5, 0.0, b - 0.5 ) * 0.7 ), c = mix( vec3( 0.045, 0.075, 0.03 ), vec3( 0.085, 0.11, 0.05 ), a * b * 2.0 ); vec3 l = sunlight() * max( dot( N, uSun ), 0.0 ) + heaven( normalize( N + vec3( 0.0, 0.5, 0.0 ) ) ) * 0.8 + 0.01;
        // a road here and there with lamps along it
        vec2 q = w.xz / 26.0, i = floor( q ); float s = step( 0.985, h2( i ) ) * smoothstep( 0.3, 0.05, length( fract( q ) - 0.5 ) ) * smoothstep( 0.3, 0.8, uDusk ) * smoothstep( 330.0, 60.0, w.y ); float town = smoothstep( 26.0, 12.0, w.y ); c = mix( c, vec3( 0.13, 0.12, 0.115 ) * ( 0.5 + a ), town ); s += town * 0.10 * b * b * smoothstep( 0.2, 0.8, uDusk ); gl_FragColor = vec4( air( c * l + s * vec3( 1.0, 0.62, 0.3 ) * 0.9, w ), 1.0 ); }` }))
    m.renderOrder = BEYOND; g.add(m)
  }
  return g
}

/** The town north and east of the map: plain blocks, thick on the flat ground and none on the hills. */
function town(plan: Plan) {
  const at: number[] = [], S = 62
  for (let z = -5400; z < -1500; z += S) for (let x = -1950; x < 5600; x += S) {
    const r = seed(x, z), u = x + (seed(z, x) - 0.5) * 34, v = z + (seed(x + 9, z) - 0.5) * 34, [, , d] = brink(u, v), y = lie(plan, u, v), thick = noise(x / 330 + 3, z / 330)
    if (d < 26 || y < 2.5 || y > 46 || r > 0.35 + 0.75 * thick) continue
    const tall = 14 + 26 * seed(x, z + 5) + (seed(x + 3, z + 3) < 0.45 * thick ? 46 + 50 * thick : 0), w = tall > 60 ? 20 + 10 * r : 26 + 26 * r
    at.push(u, y - 4, v, w, tall + 4, tall > 60 ? w : 20 + 22 * seed(x + 1, z), Math.round(noise(x / 500, z / 500) * 2) * 0.35 + 0.1)
  }
  const n = at.length / 7, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({ uniforms: { ...sky }, vertexShader: 'varying vec3 w, n; varying float k; void main() { vec4 q = instanceMatrix * vec4( position, 1.0 ); w = q.xyz; n = normalize( mat3( instanceMatrix ) * ( normal / vec3( dot( instanceMatrix[0], instanceMatrix[0] ), dot( instanceMatrix[1], instanceMatrix[1] ), dot( instanceMatrix[2], instanceMatrix[2] ) ) ) ); k = fract( sin( dot( instanceMatrix[3].xz, vec2( 12.9, 78.2 ) ) ) * 43758.5 ); gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `varying vec3 w, n; varying float k; ${NOISE} ${DAYLIGHT}
    void main() { vec3 c = mix( mix( vec3( 0.40, 0.34, 0.27 ), vec3( 0.36, 0.25, 0.20 ), step( 0.6, k ) ), mix( vec3( 0.27, 0.31, 0.30 ), vec3( 0.42, 0.40, 0.37 ), step( 0.5, fract( k * 13.0 ) ) ), step( 0.45, fract( k * 5.0 ) ) ) * ( 0.6 + 0.55 * fract( k * 7.0 ) ); float side = step( abs( n.y ), 0.5 );
      vec2 q = vec2( dot( w.xz, vec2( -n.z, n.x ) ) / 3.4, w.y / 3.0 ), i = floor( q ), f = abs( fract( q ) - 0.5 ), px = fwidth( q ); float pane = side * smoothstep( 0.34, 0.26, f.x ) * smoothstep( 0.34, 0.26, f.y ), near = smoothstep( 1.2, 0.4, max( px.x, px.y ) ), lit = step( 0.62, h2( i + floor( k * 97.0 ) ) ), much = max( 1.0, exp2( ceil( log2( max( px.x, px.y ) * 1.5 ) ) ) ), some = h2( floor( q / much ) + floor( k * 97.0 ) );
      c *= 1.0 - 0.6 * mix( 0.3 * side, pane, near ); vec3 l = sunlight() * max( dot( n, uSun ), 0.0 ) + heaven( normalize( n + vec3( 0.0, 0.5, 0.0 ) ) ) * 0.75;
      gl_FragColor = vec4( air( c * l + mix( vec3( 1.0, 0.66, 0.36 ), vec3( 0.84, 0.93, 1.0 ), step( 0.62, fract( some * 7.0 + k ) ) ) * mix( side * ( 0.03 + 0.55 * some * some * some * some ) * ( 0.4 + 1.2 * fract( k * 31.0 ) ), pane * lit, near ) * 0.55 * smoothstep( 0.15, 0.6, uDusk ), w ), 1.0 ); }` }), n)
  const o = new THREE.Matrix4(), r = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const [x, y, z, w, h, d, a] = at.slice(i * 7, i * 7 + 7); o.makeTranslation(x, y, z).multiply(r.makeRotationY(a)).multiply(r.makeScale(w, h, d)); m.setMatrixAt(i, o) }
  m.frustumCulled = false; m.renderOrder = BEYOND - 1; return m
}

export function beyond(plan: Plan) { const g = new THREE.Group(); g.add(hills(plan), town(plan)); return g }
