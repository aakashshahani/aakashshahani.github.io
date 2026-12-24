import * as THREE from 'three'
import { projects } from '../../data/content'
import { DAYLIGHT, NOISE, sky } from './light'

/** The names of the projects as neon letters, a row for each. */
let rows: THREE.CanvasTexture | null = null
function names() {
  if (rows) return rows
  const c = document.createElement('canvas'); c.width = 512; c.height = 128 * projects.length
  const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'
  projects.forEach((p, i) => {
    g.font = '700 100px "StationSans", sans-serif'; const w = g.measureText(p.name).width, k = Math.min(1, 468 / w)
    g.save(); g.beginPath(); g.rect(0, i * 128, 512, 128); g.clip(); g.translate(256, i * 128 + 60); g.scale(k, Math.min(1, k * 1.15))
    g.shadowColor = 'rgb(0 255 0)'; g.shadowBlur = 26; g.fillStyle = '#0f0'; g.fillText(p.name, 0, 0); g.shadowBlur = 0; g.fillStyle = '#ff0'; g.fillText(p.name, 0, 0); g.restore()
  })
  rows = new THREE.CanvasTexture(c); rows.anisotropy = 8; rows.colorSpace = THREE.NoColorSpace
  return rows
}

/** Lit panels on the roofs of the far shore, and strips of light up the corners of some towers. Where they stand is
 * read off the real roofs (station/city/panels.py). The ones nearest the ferry's pier over there carry the names of the
 * projects, the others only colour. */
export async function panels(aloft?: Record<string, THREE.IUniform>) {
  const all = (await (await fetch('/city/panels.json')).json()) as number[][], n = all.length
  const best = all.map((q, i) => ({ i, d: Math.hypot(q[0] + 900, q[2] - 900), k: q[6] })).filter((q) => q.k === 0).sort((a, b) => a.d - b.d).slice(0, projects.length)
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI), new THREE.ShaderMaterial({ uniforms: { ...sky, ...aloft, uRows: { value: names() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${aloft ? 'uniform mat4 uHome; ' : ''}attribute vec2 how; varying vec2 u, h; varying vec3 w; void main() { u = uv; h = how; vec4 p = modelMatrix * instanceMatrix * vec4( position, 1.0 ); w = ${aloft ? '( uHome * p )' : 'p'}.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `${aloft ? 'uniform vec3 uEye;' : ''} uniform sampler2D uRows; varying vec2 u, h; varying vec3 w; ${NOISE} ${DAYLIGHT}
      vec3 hue_( float k ) { return clamp( abs( fract( k + vec3( 0.0, 0.667, 0.333 ) ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 ); }
      void main() { float on = smoothstep( 0.15, 0.5, uDusk ), seed = floor( w.x / 40.0 ); vec3 a = mix( hue_( h.x ), vec3( 1.0 ), 0.12 ), c;
        if ( h.y < 0.5 ) { float s = u.x * 3.0 + u.y * 0.7 - t * 0.12 + seed, wave = ns( vec2( s, floor( t * 0.11 + seed * 0.37 ) * 5.0 + u.y * 2.0 ) ); vec2 e = min( u, 1.0 - u ); c = mix( a, mix( hue_( h.x + 0.12 ), vec3( 1.0 ), 0.5 ), smoothstep( 0.45, 0.8, wave ) ) * ( 1.3 + 0.9 * wave ) * mix( 0.45, 1.0, smoothstep( 0.02, 0.10, min( e.x, e.y * 0.6 ) ) ); }
        else c = a * ( 0.5 + 1.6 * smoothstep( 0.35, 0.0, abs( fract( u.y * 1.5 - t * 0.09 + seed * 0.31 ) - 0.5 ) ) );
        float a_ = 1.0;
        if ( h.y > 1.5 ) { vec2 q = texture2D( uRows, vec2( u.x, 1.0 - ( h.y - 2.0 + 1.0 - u.y ) / ${projects.length}.0 ) ).rg; vec3 lit = mix( hue_( h.x ), vec3( 1.0 ), 0.30 ); c = mix( lit * 1.1, lit * 1.9, q.r ); a_ = clamp( q.r + q.g * q.g * 0.42 * on, 0.0, 1.0 ); }
        gl_FragColor = vec4( air( mix( vec3( 0.05 ), c * 1.5, on ), w ), a_ ); }`.replaceAll('cameraPosition', aloft ? 'uEye' : 'cameraPosition') }), n)
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), how = new Float32Array(n * 2)
  all.forEach(([x, y, z, w, h, k, kind], i) => { m.setMatrixAt(i, M.makeScale(kind ? w * 1.5 : w * 1.6, kind ? h : h * 1.5, 1).setPosition(x, kind ? y - h / 2 : y + h * 0.75, z)); const row = best.findIndex((q) => q.i === i); how.set([k, row < 0 ? kind : 2 + row], i * 2); if (row >= 0) m.setMatrixAt(i, M.makeRotationY(THREE.MathUtils.clamp(Math.atan2(x + 550, z - 450), -0.7, 0.7)).scale(S.set(h * 8.8, h * 2.2, 1)).setPosition(x, y + h * 1.0, z)) })
  m.geometry.setAttribute('how', new THREE.InstancedBufferAttribute(how, 2)); m.frustumCulled = false
  return m
}
