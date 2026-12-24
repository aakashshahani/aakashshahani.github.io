import * as THREE from 'three'
import { DAYLIGHT, NOISE, sky } from './light'

/** Lit panels on the roofs of the far shore, and strips of light up the corners of some towers. Where they stand is
 * read off the real roofs (station/city/panels.py); what they show is only colour. */
export async function panels() {
  const all = (await (await fetch('/city/panels.json')).json()) as number[][], n = all.length
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI), new THREE.ShaderMaterial({ uniforms: { ...sky }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec2 how; varying vec2 u, h; varying vec3 w; void main() { u = uv; h = how; vec4 p = modelMatrix * instanceMatrix * vec4( position, 1.0 ); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec2 u, h; varying vec3 w; ${NOISE} ${DAYLIGHT}
      vec3 hue_( float k ) { return clamp( abs( fract( k + vec3( 0.0, 0.667, 0.333 ) ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 ); }
      void main() { float on = smoothstep( 0.15, 0.5, uDusk ), seed = floor( w.x / 40.0 ); vec3 a = mix( hue_( h.x ), vec3( 1.0 ), 0.12 ), c;
        if ( h.y < 0.5 ) { float s = u.x * 3.0 + u.y * 0.7 - t * 0.12 + seed, wave = ns( vec2( s, floor( t * 0.11 + seed * 0.37 ) * 5.0 + u.y * 2.0 ) ); vec2 e = min( u, 1.0 - u ); c = mix( a, mix( hue_( h.x + 0.12 ), vec3( 1.0 ), 0.5 ), smoothstep( 0.45, 0.8, wave ) ) * ( 1.3 + 0.9 * wave ) * mix( 0.45, 1.0, smoothstep( 0.02, 0.10, min( e.x, e.y * 0.6 ) ) ); }
        else c = a * ( 0.5 + 1.6 * smoothstep( 0.35, 0.0, abs( fract( u.y * 1.5 - t * 0.09 + seed * 0.31 ) - 0.5 ) ) );
        gl_FragColor = vec4( air( mix( vec3( 0.05 ), c * 1.5, on ), w ), 1.0 ); }` }), n)
  const M = new THREE.Matrix4(), how = new Float32Array(n * 2)
  all.forEach(([x, y, z, w, h, k, kind], i) => { m.setMatrixAt(i, M.makeScale(kind ? w * 1.5 : w * 1.6, kind ? h : h * 1.5, 1).setPosition(x, kind ? y - h / 2 : y + h * 0.75, z)); how.set([k, kind], i * 2) })
  m.geometry.setAttribute('how', new THREE.InstancedBufferAttribute(how, 2)); m.frustumCulled = false
  return m
}
