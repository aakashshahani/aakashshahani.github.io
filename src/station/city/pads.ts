import * as THREE from 'three'
import { DAYLIGHT, NOISE, sky } from './light'

/** The two landing pads on the hotel's roof. In the scan they are a blurred photograph with somebody's helicopter
 * melted into one of them, and this is where a flight begins, so they are painted afresh, with lights round the edge. */
export const PADS = [{ x: 55, z: -84.3, y: 120.12 }, { x: 28.6, z: -82, y: 120.92 }]
const R = 10.7, LAMPS = 24

/** nothing of the scan sticks out of a pad; `y` in metres, returns what it should be */
export function levelled(x: number, y: number, z: number) {
  for (const p of PADS) if (y > p.y - 0.4 && y < p.y + 9 && Math.hypot(x - p.x, z - p.z) < R - 0.3) return p.y - 0.12
  return y
}

export function pads() {
  const g = new THREE.Group()
  PADS.forEach((p, i) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(R, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...sky }, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
      vertexShader: 'varying vec3 w; varying vec2 p; void main() { p = position.xz; w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }',
      fragmentShader: `varying vec3 w; varying vec2 p; ${NOISE} ${DAYLIGHT}
        float bar( vec2 q, vec2 half_, float px ) { vec2 d = abs( q ) - half_; return smoothstep( px, -px, max( d.x, d.y ) ); }
        void main() {
          float r = length( p ), dist = distance( w, cameraPosition ), px = max( dist * 0.0011, 0.006 ), near = smoothstep( 45.0, 12.0, dist ); vec3 N = vec3( 0.0, 1.0, 0.0 ), E = normalize( cameraPosition - w );
          float g1 = ns( p * 1.7 + ${i}.0 * 9.0 ), g2 = ns( p * 46.0 ), g3 = ns( p * 7.0 ), worn = smoothstep( 0.62, 0.86, g1 * 0.6 + g3 * 0.4 );
          vec3 a = vec3( 0.020, 0.115, 0.075 ) * ( 0.8 + 0.4 * g1 );
          a = mix( a, vec3( 0.80, 0.52, 0.05 ), smoothstep( px, -px, abs( r - 5.0 ) - 0.30 ) );                                      // where to put it down
          a = mix( a, vec3( 0.78 ), max( smoothstep( px, -px, abs( r - 9.7 ) - 0.16 ), max( bar( vec2( abs( p.x ) - 1.15, p.y ), vec2( 0.27, 1.9 ), px ), bar( p, vec2( 1.15, 0.25 ), px ) ) ) );
          vec2 q = p * ${i ? '-1.0' : '1.0'}; float walk = bar( q + vec2( 7.5, 0.0 ), vec2( 2.05, 0.75 ), px ); a = mix( a, mix( vec3( 0.78, 0.50, 0.05 ), vec3( 0.03 ), smoothstep( -px, px, abs( fract( q.x * 1.25 ) - 0.5 ) - 0.25 ) ), walk ); // the way off, to the lift between the two
          a = mix( a, a * 0.55 + 0.03, worn * 0.7 ); a *= mix( 1.0, 0.72 + 0.56 * g2, near ); a *= 1.0 - 0.35 * near * smoothstep( 0.012 + px * 0.5, 0.0, abs( fract( p.x / 3.6 + 0.5 ) - 0.5 ) * 3.6 ) ;
          a *= 1.0 - 0.45 * exp( -dot( p, p ) / 1.6 ) * g3;                                                                                         // soot
          float night = smoothstep( 0.1, 0.6, uDusk ); vec3 flood = vec3( 0.0 ), wet = vec3( 0.0 );
          for ( int k = 0; k < 4; k++ ) { float b = float( k ) * 1.5708 + 0.7854; vec2 at = vec2( cos( b ), sin( b ) ) * 11.0, d = at - p; float l = dot( d, d ); vec3 hue = vec3( 1.0, 0.86, 0.66 ); flood += hue * 5.5 / ( 9.0 + l ); vec3 h = normalize( normalize( vec3( d.x, 1.4, d.y ) ) + E ); wet += hue * pow( max( h.y + 0.01 * ( g2 - 0.5 ), 0.0 ), 260.0 ) * 1.4; }
          vec3 c = a * ( light( w, N ) + flood * night ) * ( 1.0 - 0.4 * uRain );
          float ang = atan( p.y, p.x ) / 6.2831853 * ${LAMPS}.0, off = abs( fract( ang + 0.5 ) - 0.5 ) * 6.2831853 * r / ${LAMPS}.0; c += vec3( 0.05, 1.0, 0.35 ) * night * 0.30 * exp( -length( vec2( off, r - 10.35 ) ) * 2.6 ); // the green of the edge lights
          float pud = smoothstep( 0.42, 0.6, g1 ) * uRain, f = 0.03 + 0.97 * pow( 1.0 - max( E.y, 0.0 ), 5.0 ); vec3 rr = reflect( -E, N ); c += heaven( rr ) * f * ( 0.12 + 0.75 * max( pud, uRain * 0.45 ) ) + wet * night * ( 0.03 + 0.5 * uRain );
          gl_FragColor = vec4( air( c, w ), 1.0 );
        }` }))
    m.position.set(p.x, p.y, p.z); g.add(m)
  })
  // the edge lights themselves, low glass domes
  const dome = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.3, 1), new THREE.ShaderMaterial({ uniforms: { uDusk: sky.uDusk }, vertexShader: 'varying vec3 n; void main() { n = normal; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uDusk; varying vec3 n; void main() { gl_FragColor = vec4( mix( vec3( 0.02, 0.16, 0.07 ), vec3( 0.25, 3.2, 1.1 ), smoothstep( 0.1, 0.5, uDusk ) ) * ( 0.6 + 0.4 * n.y ), 1.0 ); }' }), PADS.length * LAMPS), M = new THREE.Matrix4()
  PADS.forEach((p, i) => { for (let k = 0; k < LAMPS; k++) { const a = (k / LAMPS) * Math.PI * 2; dome.setMatrixAt(i * LAMPS + k, M.makeTranslation(p.x + Math.cos(a) * 10.35, p.y, p.z + Math.sin(a) * 10.35)) } })
  dome.frustumCulled = false; g.add(dome)
  return g
}
