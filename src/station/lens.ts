import * as THREE from 'three'
import { compiled } from './compiled.ts'

/** The last step, which works like a camera: bright lights bleed a little, corners fall off, faint grain. And an eye behind it
 * that gets used to the light: out of a dark arcade it is bright for a moment and settles. Every place was lit to look right as it is, so what
 * the eye takes for normal is that place itself, and it only opens or closes for what is much darker or brighter. It all stays on the graphics
 * card, in one dot that is painted over and over. */

/** Told apart by place, and by a jump of the camera: after a cut nobody has to get used to anything. */
const JUMP = 6

/** Water on the glass: how much, 0 to 1, gone again in two seconds. Whoever knows about the rain puts it there. */
export const dew = {
  much: 0, seed: 0,
  /** up to so much, within a moment */
  on(to: number, dt: number) { if (this.much < 0.02) this.seed = (this.seed + 7.31) % 97; this.much = Math.max(this.much, Math.min(to, this.much + dt * 2.5)) },
}

export class Lens {
  look = new THREE.ShaderMaterial({
    uniforms: { splat: { value: 0 }, dew: { value: new THREE.Vector2() }, t: { value: null as THREE.Texture | null }, eye: { value: null as THREE.Texture | null }, time: { value: 0 }, px: { value: new THREE.Vector2(1, 1) } },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'uniform sampler2D eye; varying vec2 u; varying float open; void main() { u = uv; open = exp2( texelFetch( eye, ivec2( 0 ), 0 ).b ); gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `
      uniform sampler2D t; uniform vec2 px; uniform vec2 dew; uniform float time, splat; varying vec2 u; varying float open;
      vec2 h2( vec2 p ) { return fract( sin( vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 ); }
      // the picture rebuilt from soft stretched blobs, each one colour, the way splatforge draws a scene
      vec3 blobs( float size ) {
        vec2 p = u / px / size, id = floor( p ); vec3 c = vec3( 0.0 ); float sum = 0.0, best = 0.0;
        for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) {
          vec2 q = id + vec2( x, y ), r = h2( q + size ), o = q + 0.5 + ( r - 0.5 ) * 0.8, d = p - o; float a = r.x * 6.2832 + r.y * 3.0;
          d = vec2( d.x * cos( a ) + d.y * sin( a ), d.y * cos( a ) - d.x * sin( a ) ) * vec2( 1.15 + r.y * 0.6, 2.3 + r.x );
          float w = exp( -dot( d, d ) * 1.5 ); best = max( best, w ); w = w * w * ( 0.3 + r.y );
          c += w * textureLod( t, clamp( o * size * px, 0.002, 0.998 ), max( 0.0, log2( size ) - 1.2 ) ).rgb; sum += w;
        }
        return c / max( sum, 1e-5 ) * ( 0.30 + 0.85 * smoothstep( 0.05, 0.75, best ) );
      }
      vec3 soft( float lod ) {
        vec2 s = px * exp2( lod );
        vec3 c = vec3( 0.0 );
        for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) {
          float w = ( x == 0 ? 2.0 : 1.0 ) * ( y == 0 ? 2.0 : 1.0 );
          vec3 q = textureLod( t, u + vec2( x, y ) * s * 0.75, lod ).rgb;
          c += w * q * smoothstep( 0.55, 1.6, max( q.r, max( q.g, q.b ) ) );
        }
        return min( c / 16.0, vec3( 3.0 ) );
      }
      // drops on the glass: each a small round lens with the picture upside down in it. They shrink as they dry, and the large ones creep down
      vec3 wet( vec3 c ) {
        for ( int k = 0; k < 2; k ++ ) {
          float n = k == 0 ? 7.0 : 17.0; vec2 g = u * vec2( px.y / px.x, 1.0 ) * n + vec2( 0.0, float( k ) * 3.7 ), id = floor( g ), r = h2( id + dew.y ), s = h2( id + dew.y + 31.0 );
          if ( r.x > ( k == 0 ? 0.20 : 0.34 ) * dew.x ) continue;
          float size = ( 0.08 + 0.12 * s.x * s.x ) * smoothstep( 0.0, 0.45, dew.x - r.x * 0.9 ); vec2 d = g - id - 0.5 - ( vec2( r.y, s.y ) - 0.5 ) * 0.5; d.y += k == 0 ? ( 1.0 - dew.x ) * 0.16 * s.x : 0.0;
          d.y *= d.y > 0.0 ? 0.72 : 1.0; d.x *= 1.0 + 0.25 * ( s.y - 0.5 ); float l = length( d ) / max( size, 0.001 ), in_ = smoothstep( 1.0, 0.82, l ); if ( in_ <= 0.0 ) continue;
          vec3 q = textureLod( t, clamp( u - d / n * vec2( px.x / px.y, 1.0 ) * ( 1.6 + 5.0 * l * l ), 0.004, 0.996 ), k == 0 ? 2.5 : 3.2 ).rgb;
          c = mix( c, q * ( 1.08 - 0.45 * l * l * l ) + 0.03 * smoothstep( 0.35, 0.0, length( d / max( size, 0.001 ) - vec2( -0.35, 0.4 ) ) ), in_ * 0.85 );
        }
        return c;
      }
      void main() {
        vec3 c = texture2D( t, u ).rgb;
        if ( dew.x > 0.01 ) c = wet( c );
        if ( splat > 0.01 ) { // whole sizes, one melting into the next, so nothing swims
          float k = floor( splat ), f = smoothstep( 0.0, 1.0, splat - k ), one = 1.0 / ( 900.0 * px.y ); vec3 a = k < 0.5 ? c : blobs( exp2( k + 1.6 ) * one );
          c = mix( a, blobs( exp2( k + 2.6 ) * one ), f );
        }
        c += soft( 2.0 ) * 0.035 + soft( 3.5 ) * 0.04 + soft( 5.0 ) * 0.05;
        // opened wider only what is dark gains by it: a screen or a sign is never brighter than it was meant to be
        c *= open > 1.0 ? mix( open, 1.0, smoothstep( 0.16, 0.5, max( c.r, max( c.g, c.b ) ) ) ) : open;
        vec2 d = u - 0.5;
        c *= 1.0 - dot( d, d ) * 0.42;
        gl_FragColor = vec4( c, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float g = fract( sin( dot( gl_FragCoord.xy + time * 61.0, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
        gl_FragColor.rgb += ( g - 0.5 ) * 0.012;
      }`,
  })
  /** One dot: how bright it seems now and how bright it usually is here (as powers of two, 3 added), and how far the eye is open, in stops. */
  private eye = new THREE.ShaderMaterial({
    uniforms: { t: { value: null as THREE.Texture | null }, was: { value: null as THREE.Texture | null }, lod: { value: 6 }, dt: { value: 0 }, slow: { value: 0 }, fresh: { value: 1 } },
    depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `
      uniform sampler2D t, was; uniform float lod, dt, slow, fresh;
      void main() {
        float sum = 0.0, all = 0.0;
        for ( int x = 0; x < 6; x ++ ) for ( int y = 0; y < 4; y ++ ) { // the middle counts most, and a lamp no more than white paper
          vec2 p = ( vec2( x, y ) + 0.5 ) / vec2( 6.0, 4.0 ), d = p - 0.5; float w = exp( -dot( d, d ) * 4.0 );
          sum += w * min( dot( textureLod( t, p, lod ).rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.8 ); all += w;
        }
        vec4 o = texelFetch( was, ivec2( 0 ), 0 ); float l = sum / all;
        float now = l > 0.0005 && l < 1.0e3 ? log2( l ) + 3.0 : o.r; // a black picture says nothing
        if ( fresh > 0.5 ) { gl_FragColor = vec4( now, now, 0.0, 1.0 ); return; }
        float seems = mix( o.r, now, 1.0 - exp( -dt / ( now > o.r ? 0.7 : 1.3 ) ) ), usual = o.g, off = usual - seems;
        usual = mix( usual, seems, abs( off ) < 1.2 || ( slow > 0.2 && off < 0.0 ) ? slow : min( 0.2 * slow, 0.005 ) ); // an arcade does not become normal by standing in it for a while
        float want = clamp( 0.6 * off * smoothstep( 0.9, 2.2, abs( off ) ), -0.3, 1.0 );
        gl_FragColor = vec4( seems, usual, o.b + clamp( want - o.b, -0.6 * dt, 0.6 * dt ), 1.0 ); // and never quickly
      }`,
  })
  private dots = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }))
  private plane = new THREE.PlaneGeometry(2, 2)
  private last = new THREE.Scene().add(new THREE.Mesh(this.plane, this.look))
  private first = new THREE.Scene().add(new THREE.Mesh(this.plane, this.eye))
  private cam = new THREE.Camera()
  private at = new THREE.Vector3()
  private place = ''
  private then = 0
  private fresh = 0
  private long = 0
  private due = 0
  private age = 0
  private odd = false
  /** for a check: not getting used to anything */
  still = false

  ready(r: THREE.WebGLRenderer) { void compiled(r, this.last, this.cam); void compiled(r, this.first, this.cam) }

  /** `hold`: a photograph, or a place still being built. */
  draw(r: THREE.WebGLRenderer, film: THREE.Texture, time: number, place: string, cam: THREE.Camera, hold: boolean) {
    const now = performance.now(), dt = Math.min(0.1, (now - this.then) / 1000), e = this.eye.uniforms, l = this.look.uniforms; this.then = now
    const { x, y, z } = cam.position
    if (place !== this.place || Math.abs(this.at.x - x) + Math.abs(this.at.y - y) + Math.abs(this.at.z - z) > JUMP || this.still) { this.place = place; this.fresh = 0.5; this.age = 0 }
    this.at.copy(cam.position)
    this.age += dt; this.due += dt; this.odd = !this.odd
    if ((!hold && this.odd) || !l.eye.value) { // every other picture is often enough for something this slow
      const [to, was] = this.dots; this.dots.reverse()
      e.t.value = film; e.was.value = was.texture; e.lod.value = Math.max(0, Math.log2(1 / (l.px.value.x * 6)))
      e.dt.value = Math.min(0.2, this.due); e.fresh.value = this.fresh > 0 ? 1 : 0; this.fresh -= this.due
      // what is usual moves so slowly that single steps would be lost in rounding: twice a second is enough
      this.long += this.due; this.due = 0; e.slow.value = 0; if (this.long > 0.5) { e.slow.value = 1 - Math.exp(-this.long / (this.age < 6 ? 1.5 : 20)); this.long = 0 } // quicker at first: a place comes to light bit by bit
      r.setRenderTarget(to); r.render(this.first, this.cam); r.setRenderTarget(null)
      l.eye.value = to.texture
    }
    dew.much = hold ? 0 : Math.max(0, dew.much - dt / 2.4); l.dew.value.set(dew.much, dew.seed)
    l.t.value = film; l.time.value = time % 10
    r.render(this.last, this.cam)
  }
}
