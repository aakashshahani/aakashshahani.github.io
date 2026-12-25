import * as THREE from 'three'
import { sky } from './light.ts'
import { SHUTTERS, touched } from './touch.ts'

/** The light that falls on the pavement when a shutter goes up. Round the foot of the shop, and the half of it that lies indoors
 * is behind the wall anyway. Nothing is drawn while every shutter is down. */
export class Spill {
  root = new THREE.Group()
  constructor() {
    const g = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2)
    for (let i = 0; i < SHUTTERS; i++) {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uUp: { value: 0 }, uDusk: sky.uDusk },
        vertexShader: 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
        fragmentShader: 'uniform float uUp, uDusk; varying vec2 q; void main() { float r = length( q ), k = max( 1.0 - r, 0.0 ); gl_FragColor = vec4( vec3( 0.30, 0.23, 0.15 ) * k * k * ( 3.0 - 2.0 * k ) * uUp * ( 0.12 + 0.88 * smoothstep( 0.1, 0.6, uDusk ) ), 1.0 ); }' }))
      m.visible = false; m.renderOrder = 3; m.name = 'spill'; this.root.add(m)
    }
  }
  step(level: (x: number, z: number) => number) {
    const v = touched.uShut.value
    this.root.children.forEach((c, i) => {
      const m = c as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, up = v[4 * i + 3]; m.visible = up > 0.02; if (!m.visible) return
      m.material.uniforms.uUp.value = up; m.position.set(v[4 * i], level(v[4 * i], v[4 * i + 2]) + 0.05, v[4 * i + 2]); m.scale.set(1.6 + 2.2 * up, 1, 1.6 + 2.2 * up)
    })
  }
}
