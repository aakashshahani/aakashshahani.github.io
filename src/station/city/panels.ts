import * as THREE from 'three'
import { STATIONS } from '../data'
import { DAYLIGHT, NOISE, sky } from './light'
import { load } from '../net'

/** The landmarks at the six stops as neon letters, a row for each. */
let rows: THREE.CanvasTexture | null = null
function names() {
  if (rows) return rows
  const c = document.createElement('canvas'); c.width = 512; c.height = 128 * STATIONS.length
  const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'
  STATIONS.forEach((p, i) => {
    g.font = '700 112px "StationSong", serif'; const w = g.measureText(p.zh).width, k = Math.min(1, 468 / w)
    g.save(); g.beginPath(); g.rect(0, i * 128, 512, 128); g.clip(); g.translate(256, i * 128 + 60); g.scale(k, Math.min(1, k * 1.15))
    g.shadowColor = 'rgb(0 255 0)'; g.shadowBlur = 26; g.fillStyle = '#0f0'; g.fillText(p.zh, 0, 0); g.shadowBlur = 0; g.fillStyle = '#ff0'; g.fillText(p.zh, 0, 0); g.restore()
  })
  rows = new THREE.CanvasTexture(c); rows.anisotropy = 8; rows.colorSpace = THREE.NoColorSpace
  return rows
}

/** Lit panels on the roofs of the far shore, and strips of light up the corners of some towers. Where they stand is
 * read off the real roofs (station/city/panels.py). The ones nearest the ferry's pier over there carry the names of the
 * landmarks, the others only colour. They can be read from behind too: the way in from the sky passes over them. */
export async function panels(aloft?: Record<string, THREE.IUniform>) {
  const all = (await (await load('/city/panels.json')).json()) as number[][], n = all.length
  const best = all.map((q, i) => ({ i, d: Math.hypot(q[0] + 900, q[2] - 900), k: q[6] })).filter((q) => q.k === 0).sort((a, b) => a.d - b.d).slice(0, STATIONS.length)
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI), new THREE.ShaderMaterial({ uniforms: { ...sky, ...aloft, uRows: { value: names() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${aloft ? 'uniform mat4 uHome; ' : ''}attribute vec2 how; varying vec2 u, h; varying vec3 w; void main() { u = uv; h = how; vec4 p = modelMatrix * instanceMatrix * vec4( position, 1.0 ); w = ${aloft ? '( uHome * p )' : 'p'}.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `${aloft ? 'uniform vec3 uEye;' : ''} uniform sampler2D uRows; varying vec2 u, h; varying vec3 w; ${NOISE} ${DAYLIGHT}
      vec3 hue_( float k ) { return clamp( abs( fract( k + vec3( 0.0, 0.667, 0.333 ) ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 ); }
      void main() { float on = smoothstep( 0.15, 0.5, uDusk ), seed = floor( w.x / 40.0 ); vec3 a = mix( hue_( h.x ), vec3( 1.0 ), 0.12 ), c;
        if ( h.y < 0.5 ) { float s = u.x * 3.0 + u.y * 0.7 - t * 0.12 + seed, wave = ns( vec2( s, floor( t * 0.11 + seed * 0.37 ) * 5.0 + u.y * 2.0 ) ); vec2 e = min( u, 1.0 - u ); c = mix( a, mix( hue_( h.x + 0.12 ), vec3( 1.0 ), 0.5 ), smoothstep( 0.45, 0.8, wave ) ) * ( 1.3 + 0.9 * wave ) * mix( 0.45, 1.0, smoothstep( 0.02, 0.10, min( e.x, e.y * 0.6 ) ) ); }
        else c = a * ( 0.5 + 1.6 * smoothstep( 0.35, 0.0, abs( fract( u.y * 1.5 - t * 0.09 + seed * 0.31 ) - 0.5 ) ) );
        float a_ = h.y > 0.5 ? smoothstep( 160.0, 340.0, distance( w, cameraPosition ) ) : 1.0; // up close a strip is a plain slab: they are for the far side of the water
        if ( h.y > 1.5 ) { vec2 q = texture2D( uRows, vec2( gl_FrontFacing ? u.x : 1.0 - u.x, 1.0 - ( h.y - 2.0 + 1.0 - u.y ) / ${STATIONS.length}.0 ) ).rg; vec3 lit = mix( hue_( h.x ), vec3( 1.0 ), 0.30 ); c = mix( lit * 1.1, lit * 1.9, q.r ); a_ = clamp( q.r + q.g * q.g * 0.42 * on, 0.0, 1.0 ); }
        gl_FragColor = vec4( air( mix( vec3( 0.05 ), c * 1.5, on ), w ), a_ ); }`.replaceAll('cameraPosition', aloft ? 'uEye' : 'cameraPosition') }), n)
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), how = new Float32Array(n * 2)
  all.forEach(([x, y, z, w, h, k, kind], i) => { m.setMatrixAt(i, M.makeScale(kind ? w * 1.5 : w * 1.6, kind ? h : h * 1.5, 1).setPosition(x, kind ? y - h / 2 : y + h * 0.75, z)); const row = best.findIndex((q) => q.i === i); how.set([k, row < 0 ? kind : 2 + row], i * 2); if (row >= 0) m.setMatrixAt(i, M.makeRotationY(THREE.MathUtils.clamp(Math.atan2(x + 550, z - 450), -0.7, 0.7)).scale(S.set(h * 8.8, h * 2.2, 1)).setPosition(x, y + h * 1.0, z)) })
  m.geometry.setAttribute('how', new THREE.InstancedBufferAttribute(how, 2)); m.frustumCulled = false
  m.userData.signs = best.map((q, row) => ({ id: STATIONS[row].id, at: new THREE.Vector3(all[q.i][0], all[q.i][1] + all[q.i][4], all[q.i][2]) }))
  return m
}

/** The light show of eight in the evening: searchlights on the far shore's roofs, all following one plan. For a while
 * they fan out, then lean together, then chase one another along the shore. Only once it is dark. */
export async function beams(aloft?: Record<string, THREE.IUniform>) {
  const all = (await (await load('/city/panels.json')).json()) as number[][], roofs: number[][] = []
  for (const q of all.filter((a) => a[6] === 0).sort((a, b) => b[1] - a[1])) if (roofs.length < 26 && roofs.every((r) => Math.hypot(r[0] - q[0], r[2] - q[2]) > 70)) roofs.push(q)
  roofs.sort((a, b) => a[0] - b[0])
  const n = roofs.length * 2, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 1, 1, 12).translate(0, 0.5, 0), new THREE.ShaderMaterial({ uniforms: { t: sky.t, uDusk: aloft?.uDusk ?? sky.uDusk }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 how; uniform float t; varying vec2 u; varying vec3 tint; varying float far;
      vec3 hue_( float k ) { return clamp( abs( fract( k + vec3( 0.0, 0.667, 0.333 ) ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 ); }
      void main() {
        float along = how.x, twin = how.y, T = t / 14.0, act = mod( floor( T ), 3.0 ), next = mod( act + 1.0, 3.0 ), mixed = smoothstep( 0.75, 1.0, fract( T ) );
        vec3 lean = vec3( ( along - 0.5 ) * 1.5 + 0.10 * sin( t * 0.5 ), ( 0.5 - along ) * 1.3 + 0.08 * sin( t * 0.7 + along * 3.0 ), 0.55 * sin( t * 0.55 - along * 9.0 ) ); // three figures
        float a = ( act < 0.5 ? lean.x : act < 1.5 ? lean.y : lean.z ) * ( 1.0 - mixed ) + ( next < 0.5 ? lean.x : next < 1.5 ? lean.y : lean.z ) * mixed + ( twin - 0.5 ) * ( 0.20 + 0.16 * sin( t * 0.31 ) );
        vec4 base = modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); float k = length( modelMatrix[0].xyz );
        vec3 d = normalize( mat3( modelMatrix ) * vec3( sin( a ), cos( a ), 0.22 + 0.12 * sin( t * 0.23 + along * 5.0 ) ) ), p = base.xyz + d * position.y * 900.0 * k;
        p += normalize( cross( d, p - cameraPosition ) ) * position.x * k * ( 1.6 + 17.0 * position.y );
        u = vec2( position.x, position.y ); far = distance( p, cameraPosition ) / k; tint = mix( hue_( 0.50 + 0.13 * sin( floor( T ) * 1.7 + along * 2.2 ) ), vec3( 1.0 ), 0.35 ) * ( 0.55 + 0.45 * smoothstep( -0.2, 0.6, sin( t * 1.1 - along * 12.0 ) ) );
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
    fragmentShader: `uniform float uDusk; varying vec2 u; varying vec3 tint; varying float far;
      void main() { float across = clamp( 1.0 - abs( u.x ), 0.0, 1.0 ), up = clamp( 1.0 - u.y, 0.0, 1.0 ); gl_FragColor = vec4( tint * 0.34 * pow( across, 1.6 ) * up * up / ( 0.35 + 2.4 * ( 1.0 - up ) ) * exp( -far / 7000.0 ) * smoothstep( 0.7, 1.0, uDusk ), 1.0 ); }` }), n)
  const M = new THREE.Matrix4(), how = new Float32Array(n * 2), x0 = roofs[0][0], x1 = roofs[roofs.length - 1][0]
  for (let i = 0; i < n; i++) { const [x, y, z] = roofs[i >> 1]; m.setMatrixAt(i, M.makeTranslation(x, y, z)); how.set([(x - x0) / (x1 - x0), i % 2], i * 2) }
  m.geometry.setAttribute('how', new THREE.InstancedBufferAttribute(how, 2)); m.frustumCulled = false; m.renderOrder = 4
  return m
}
