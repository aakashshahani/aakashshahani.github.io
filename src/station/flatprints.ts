import * as THREE from 'three'

/** Three framed pictures of projects on the long wall of the living room: the ones the television does not show. */
export const PRINTS = ['scholarlens', 'urbanflow', 'newsrec']
const AT = [3.34, 4.42, 5.5], Y = 1.47, WALL = 1.698, W = 0.94, H = 0.6, DEEP = 0.026
/** Where he and the camera look at all three from. */
export const PRINTS_VIEW = { p: [4.42, 1.47, 0.14] as [number, number, number], t: [4.42, 1.46, 1.7] as [number, number, number], fov: 66 }

/** `on` is how much of the coves, the lamps and the evening there is: the pictures go dark with the room. */
export function prints(on: { value: THREE.Vector4 }) {
  const root = new THREE.Group(), box = new THREE.BoxGeometry(W, H, DEEP), soft = new THREE.PlaneGeometry(W + 0.2, H + 0.24)
  const vert = 'varying vec2 u; varying vec3 n, w; void main() { u = uv; n = mat3( modelMatrix ) * normal; vec4 q = modelMatrix * vec4( position, 1.0 ); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }'
  const shade = new THREE.ShaderMaterial({ uniforms: { on }, transparent: true, depthWrite: false, vertexShader: vert,
    fragmentShader: `uniform vec4 on; varying vec2 u; void main() { vec2 a = abs( u - 0.5 ) * vec2( ${(W + 0.2).toFixed(3)}, ${(H + 0.24).toFixed(3)} ) - vec2( ${(W / 2 - 0.05).toFixed(3)}, ${(H / 2 - 0.05).toFixed(3)} ); float d = length( max( a, 0.0 ) ); gl_FragColor = vec4( 0.05, 0.035, 0.02, 0.42 * pow( 1.0 - smoothstep( 0.0, 0.17, d ), 1.6 ) ); }` })
  PRINTS.forEach((id, i) => {
    const map = { value: null as THREE.Texture | null }, there = { value: 0 }
    const m = new THREE.ShaderMaterial({ uniforms: { on, map, there }, vertexShader: vert, fragmentShader: `
      uniform sampler2D map; uniform vec4 on; uniform float there; varying vec2 u; varying vec3 n, w;
      void main() {
        vec3 lamp = vec3( 1.0, 0.86, 0.70 ) * ( 0.62 * on.x + 0.34 * on.y ) + vec3( 0.30, 0.34, 0.55 ) * 0.16 * on.z + 0.004;
        lamp *= 0.86 + 0.14 * smoothstep( 1.1, 1.8, w.y ); // the light comes from above
        vec3 wood = vec3( 0.022, 0.015, 0.011 ), c = wood * ( 0.8 + 1.4 * max( n.y, 0.0 ) );
        if ( n.z < -0.5 ) {
          vec2 a = abs( u - 0.5 ) * vec2( ${W}, ${H} ), e = vec2( ${W / 2}, ${H / 2} ) - a; float rim = min( e.x, e.y ), f = fwidth( rim ) + 1e-5;
          vec3 card = vec3( 0.74, 0.71, 0.66 ); vec2 p = ( u - 0.5 ) * vec2( ${W}, ${H} ) / vec2( 0.8, 0.45 ), q = abs( p );
          vec2 g = fwidth( p ) + 1e-5; float in_ = smoothstep( 0.5 + g.x, 0.5 - g.x, q.x ) * smoothstep( 0.5 + g.y, 0.5 - g.y, q.y );
          c = mix( card, mix( vec3( 0.2 ), texture2D( map, p + 0.5 ).rgb, there ), in_ );
          c = mix( wood * 1.6, c * ( 0.72 + 0.28 * smoothstep( 0.022, 0.05, rim ) ), smoothstep( 0.022 - f, 0.022 + f, rim ) ); // the frame, and its shade on the card
        }
        gl_FragColor = vec4( c * lamp, 1.0 );
      }` })
    const o = new THREE.Mesh(box, m), s = new THREE.Mesh(soft, shade)
    o.position.set(AT[i], Y, WALL - DEEP / 2); s.position.set(AT[i], Y - 0.035, WALL - 0.002); s.rotation.y = Math.PI; s.renderOrder = 1
    root.add(s, o)
    new THREE.TextureLoader().loadAsync(`/station/live/${id}.webp`).then((x) => { x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; map.value = x; there.value = 1 }).catch(() => {}) // the card stays empty
  })
  return root
}
