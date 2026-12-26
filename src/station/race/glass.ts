import * as THREE from 'three'
import { compiled } from '../compiled.ts'
import { dew } from '../lens'

/** The last step of the race's own pictures, in place of the page's lens: what moves is smeared along the way it moves, bright
 * lights bleed, the eye needs a moment after the tunnel, and rain crawls outwards on the glass. Every material here leaves in the
 * picture's alpha how near it is (one over the metres, and less for a car that keeps pace), so the smear costs no second picture
 * and no depth buffer. The visitor's own car leaves a number below nothing: it is never smeared, and never smears into the road. */

export class Glass {
  look = new THREE.ShaderMaterial({
    uniforms: { t: { value: null as THREE.Texture | null }, px: { value: new THREE.Vector2(1, 1) }, uLens: { value: new THREE.Vector2(1, 1) }, uBack: { value: new THREE.Matrix4() }, uShut: { value: 0 }, uOpen: { value: 1 }, uFast: { value: 0 }, uBoost: { value: 0 }, dew: { value: new THREE.Vector2() }, time: { value: 0 }, uTaps: { value: 9 }, uGrey: { value: 0 } },
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `
      uniform sampler2D t; uniform vec2 px, uLens, dew; uniform mat4 uBack; uniform float uShut, uOpen, uFast, uBoost, time, uTaps, uGrey; varying vec2 u;
      float h1( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
      // where this spot was a moment ago
      vec2 flow( vec2 v, float near ) { vec3 d = vec3( ( v * 2.0 - 1.0 ) * uLens, -1.0 ); vec4 p = uBack * vec4( d, max( near, 1e-4 ) ); return ( v - ( p.xy / max( p.w, 1e-4 ) * 0.5 + 0.5 ) ) * uShut; }
      vec3 bleed( vec2 v, float lod, float from ) {
        vec2 s = px * exp2( lod ) * 0.8; vec3 c = vec3( 0.0 );
        for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) { vec3 q = min( textureLod( t, v + vec2( x, y ) * s, lod ).rgb, vec3( 5.0 ) ); float w = ( x == 0 ? 2.0 : 1.0 ) * ( y == 0 ? 2.0 : 1.0 ); c += w * q * smoothstep( from, from * 2.4, max( q.r, max( q.g, q.b ) ) ); }
        return c / 16.0;
      }
      vec3 drops( vec3 c ) {
        for ( int k = 0; k < 2; k ++ ) {
          float n = k == 0 ? 8.0 : 19.0; vec2 q = u - 0.5; q.x *= px.y / px.x; q *= 1.0 - 0.10 * uFast * ( 1.0 - dew.x ); vec2 g = q * n + 50.0 + dew.y, id = floor( g ); float r = h1( id + dew.y ), s = h1( id + dew.y + 31.0 ), a = h1( id + 7.7 );
          if ( r > ( k == 0 ? 0.20 : 0.34 ) * dew.x ) continue;
          float size = ( 0.07 + 0.11 * s * s ) * smoothstep( 0.0, 0.45, dew.x - r * 0.9 ); vec2 d = g - id - 0.5 - ( vec2( a, s ) - 0.5 ) * 0.5, out_ = normalize( q + 1e-4 ); d = vec2( dot( d, out_ ) * ( 1.0 - 0.72 * uFast ), dot( d, vec2( -out_.y, out_.x ) ) ); // the wind draws them out from the middle
          float l = length( d ) / max( size, 0.001 ), in_ = smoothstep( 1.0, 0.8, l ); if ( in_ <= 0.0 ) continue;
          vec2 e = out_ * d.x + vec2( -out_.y, out_.x ) * d.y; vec3 w = textureLod( t, clamp( u - e / n * vec2( px.x / px.y, 1.0 ) * ( 1.6 + 5.0 * l * l ), 0.004, 0.996 ), k == 0 ? 2.5 : 3.2 ).rgb; c = mix( c, w * ( 1.08 - 0.45 * l * l * l ), in_ * 0.8 );
        }
        return c;
      }
      void main() {
        vec4 o = texture2D( t, u ); vec3 c = o.rgb; float grain = h1( gl_FragCoord.xy + fract( time ) * 97.0 );
        if ( uShut > 0.0 ) {
          // a spot beside something nearer is smeared as far as that is
          vec2 v = o.a < -0.0005 ? vec2( 0.0 ) : flow( u, o.a ); float l = length( v / px ), most = 0.055 / px.y; if ( l > most ) { v *= most / l; l = most; }
          if ( l > 1.5 ) { float all = 1.0, n = min( uTaps, ceil( l * 0.5 ) + 2.0 ), lod = clamp( log2( l / n ) - 0.6, 0.0, 2.0 );
            for ( float i = 0.0; i < n; i ++ ) { vec4 q = textureLod( t, clamp( u + v * ( ( i + grain ) / n - 0.5 ), vec2( 0.001 ), vec2( 0.999 ) ), lod ); float w = step( -0.0005, q.a ); c += min( q.rgb, vec3( 12.0 ) ) * w; all += w; } c /= all; }
        }
        // colours part a little towards the corners, while the bottle is open
        vec2 m = u - 0.5; float r2 = dot( m, m );
        if ( uBoost > 0.01 ) { vec2 s = m * r2 * 0.035 * uBoost; c.r = mix( c.r, textureLod( t, u - s, 0.0 ).r, 0.7 ); c.b = mix( c.b, textureLod( t, u + s, 0.0 ).b, 0.7 ); }
        if ( dew.x > 0.01 ) c = drops( c );
        c += bleed( u, 2.0, 0.75 ) * 0.045 + bleed( u, 3.6, 0.6 ) * 0.055 + bleed( u, 5.2, 0.45 ) * 0.075;
        // a lamp draws a thin line across the lens
        vec3 line = vec3( 0.0 ); for ( float i = -3.0; i <= 3.0; i ++ ) { vec3 q = textureLod( t, u + vec2( ( i + ( grain - 0.5 ) * 0.7 ) * 0.032, 0.0 ), 3.0 ).rgb; line += min( max( q - 1.1, 0.0 ), 4.0 ) * exp( -abs( i ) * 0.55 ); } c += line * vec3( 0.55, 0.8, 1.0 ) * 0.03;
        // the air tears past at the edges
        if ( uBoost > 0.03 && r2 > 0.05 ) { float a = atan( m.y, m.x * 1.6 ) * 38.0, id = floor( a ), n = h1( vec2( id, floor( time * 14.0 + h1( vec2( id, 3.0 ) ) * 9.0 ) ) ), x = abs( fract( a ) - 0.5 ) * 2.0, from = 0.32 + 0.4 * h1( vec2( id, n * 77.0 ) ), q = sqrt( r2 ); c += vec3( 0.55, 0.75, 1.0 ) * 0.16 * uBoost * step( 0.86, n ) * smoothstep( 1.0, 0.2, x ) * smoothstep( from, from + 0.18, q ); }
        c *= uOpen; c *= 1.0 - r2 * ( 0.72 + 0.35 * uBoost );
        // the grade: blacks stay black, shadows lean to the blue, lamps to the amber
        float y = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ), k = smoothstep( 0.0, 0.30, y ); c *= mix( vec3( 0.86, 0.98, 1.16 ), vec3( 1.045, 1.0, 0.945 ), k ); c = mix( vec3( y ), c, 1.10 - 0.75 * uGrey );
        c = max( c, 0.0 ); float top = max( c.r, max( c.g, c.b ) ), to = 0.17 * pow( top / 0.17, 1.20 ); c *= mix( to, top, smoothstep( 0.17, 0.6, top ) ) / max( top, 1e-4 );
        gl_FragColor = vec4( c, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += ( grain - 0.5 ) * 0.018;
      }`,
  })
  private scene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.look))
  private cam = new THREE.Camera()
  private was = new THREE.Matrix4()
  private then = 0
  fresh = true
  /** seconds the shutter stays open; 0 is no smear */
  shutter = 1 / 52
  ready(r: THREE.WebGLRenderer) { void compiled(r, this.scene, this.cam) }

  /** The camera has moved for so many seconds of the race. */
  moved(c: THREE.PerspectiveCamera, dt: number) {
    const u = this.look.uniforms; if (dt < 1e-4) return // the picture stands: so does its smear
    c.updateMatrixWorld()
    // from this picture's rays to where they were in the last one
    u.uBack.value.multiplyMatrices(this.was, c.matrixWorld); u.uShut.value = this.fresh ? 0 : Math.min(1.6, this.shutter / Math.max(dt, 1 / 240)); this.was.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.fresh = false
  }
  draw(r: THREE.WebGLRenderer, film: THREE.Texture, c: THREE.PerspectiveCamera, time: number) {
    const u = this.look.uniforms, now = performance.now(), dt = Math.min(0.1, (now - this.then) / 1000), im = film.image as { width: number; height: number }, tan = Math.tan((c.fov * Math.PI) / 360); this.then = now
    dew.much = Math.max(0, dew.much - dt / 2.4); u.dew.value.set(dew.much, dew.seed); u.t.value = film; u.time.value = time % 10; u.px.value.set(1 / im.width, 1 / im.height); u.uLens.value.set(tan * c.aspect, tan); r.render(this.scene, this.cam)
  }
}
