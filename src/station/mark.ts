import * as THREE from 'three'

/** The ring on the ground where somebody clicked: it closes on the spot and fades. Where he cannot go it is a cross. */
export class Mark {
  private t = { value: 1 }
  private no = { value: 0 }
  private ring: THREE.Mesh
  constructor() {
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { t: this.t, no: this.no }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'varying vec2 p; void main() { p = position.xz / 0.65; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform float t, no; varying vec2 p; void main() {
        float r = length( p ), w = fwidth( r ) + 0.012, at = mix( 0.88, 0.42, 1.0 - pow( 1.0 - min( 1.0, t * 1.6 ), 3.0 ) );
        float ring = smoothstep( 0.045 + w, 0.045, abs( r - at ) ) + 0.55 * smoothstep( 0.07 + w, 0.07, r );
        vec2 q = abs( vec2( p.x + p.y, p.x - p.y ) ) * 0.7071; float cross_ = smoothstep( 0.055 + w, 0.055, min( q.x, q.y ) ) * step( max( q.x, q.y ), 0.42 );
        float o = mix( ring, cross_, no ) * ( 1.0 - smoothstep( 0.55, 1.0, t ) ) * 0.9; if ( o < 0.01 ) discard;
        gl_FragColor = vec4( mix( vec3( 1.0, 0.76, 0.35 ), vec3( 1.0, 0.42, 0.34 ), no ), o ); }`,
    }))
    this.ring.renderOrder = 7; this.ring.visible = false; this.ring.frustumCulled = false
  }
  show(in_: THREE.Object3D, x: number, y: number, z: number, free: boolean) {
    in_.add(this.ring); this.ring.position.set(x, y + 0.025, z); this.no.value = free ? 0 : 1; this.t.value = 0; this.ring.visible = true
  }
  step(dt: number) { if (!this.ring.visible) return; this.t.value += dt / 0.95; if (this.t.value >= 1) { this.ring.visible = false; this.ring.removeFromParent() } }
}
