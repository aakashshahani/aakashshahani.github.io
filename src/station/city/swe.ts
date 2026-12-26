import * as THREE from 'three'
import { compiled } from '../compiled.ts'

/** Shallow water on the graphics card: highwater's scheme (its engine/src/swe.wgsl) written for WebGL, so that it runs
 * inside this page's own picture and in every browser. HLLC fluxes, second order in space with minmod slopes, a bed
 * treated so that still water stays still, wetting and drying, Manning friction, and two stages to a step (SSP-RK2).
 * For a storm it also has highwater's wind on the water, a sea that rises, and waves coming in from outside.
 * What it leaves out is what a harbour does not need for two minutes: pressure, the turning earth, nested grids. */

/** What comes in from outside: a long hump of water, `high` over the still sea, whose middle is at `at` and which moves
 * towards smaller z. Metres and seconds. */
export interface Hump { high: number; at: number; half: number; edge: number }

const G = 9.81
export const HUMP = `
  uniform vec4 uHump; // high, where its middle is, half its length, how soft its ends are
  uniform vec4 uSurge; // a storm's: how far the sea has risen, how high its waves are, their time, and the z from which they come in
  // three trains of waves, each a little askew, as fast as long waves are in water this deep
  float train( vec2 p, vec2 d, float k ) { return sin( k * ( dot( p, d ) + 10.6 * uSurge.z ) ); }
  float waves( vec2 p ) { return uSurge.y <= 0.0 ? 0.0 : uSurge.y * smoothstep( uSurge.w, uSurge.w + 100.0, p.y ) * ( 0.50 * train( p, vec2( 0.10, 0.995 ), 0.0980 ) + 0.30 * train( p, vec2( -0.24, 0.971 ), 0.1430 ) + 0.20 * train( p, vec2( 0.34, 0.940 ), 0.2050 ) ); }
  float hump( float z ) { float d = abs( z - uHump.y ); return uHump.x * ( 1.0 - smoothstep( uHump.z - uHump.w, uHump.z + uHump.w, d ) ); }`

const VERT = 'in vec3 position; void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }'
const HEAD = `precision highp float; precision highp sampler2D; precision highp int;
  const float G = 9.81, DRY = 1e-6;
  uniform sampler2D uState; uniform ivec2 uSize; uniform float uDx, uSea, uX0, uZ0, uDeep; uniform int uOpen; ${HUMP}
  // eta, h, u, v of a cell and its bed
  struct Cell { float eta, h, u, v, z; };
  float vel( float h, float q ) { return h > DRY ? q / h : 0.0; }
  Cell load( ivec2 p ) { vec4 s = texelFetch( uState, p, 0 ); float h = max( s.x - s.w, 0.0 ); return Cell( max( s.x, s.w ), h, vel( h, s.y ), vel( h, s.z ), s.w ); }
  // any cell, also up to two beyond an edge: a wall, or the open sea with what comes in from it
  Cell cell( ivec2 p ) {
    ivec2 q = clamp( p, ivec2( 0 ), uSize - 1 ); if ( q == p ) return load( p );
    if ( uOpen == 0 ) { ivec2 m = p; bvec2 low = lessThan( p, ivec2( 0 ) ), up = greaterThanEqual( p, uSize ); if ( low.x ) m.x = -1 - p.x; if ( low.y ) m.y = -1 - p.y; if ( up.x ) m.x = 2 * uSize.x - 1 - p.x; if ( up.y ) m.y = 2 * uSize.y - 1 - p.y;
      Cell c = load( m ); if ( low.x || up.x ) c.u = -c.u; if ( low.y || up.y ) c.v = -c.v; return c; }
    // characteristics: what goes out leaves with the edge cell's own water, what comes in belongs to the sea outside
    Cell c = load( q ); bool side = p.x != q.x; float sgn = side ? ( p.x < 0 ? -1.0 : 1.0 ) : ( p.y < 0 ? -1.0 : 1.0 );
    vec2 at = vec2( uX0, uZ0 ) + ( vec2( q ) + 0.5 ) * uDx; float up = p.y < 0 ? 0.0 : uSurge.x; // the sea has not risen behind the streets
    float a = hump( at.y ) + waves( at ), out_ = max( uSea + up + a - c.z, 0.0 ), ce = sqrt( G * out_ ), north = 2.0 * ( sqrt( G * ( uDeep + up + a ) ) - sqrt( G * ( uDeep + up ) ) );
    float ue = side || out_ <= DRY ? 0.0 : -north * sgn, ui = sgn * ( side ? c.u : c.v ), hi = c.h > DRY ? c.h : 0.0;
    float r1 = ui + 2.0 * sqrt( G * hi ), r2 = ue - 2.0 * ce, un = 0.5 * ( r1 + r2 ), cg = max( 0.25 * ( r1 - r2 ), 0.0 ), hg = cg * cg / G;
    if ( hi <= DRY ) { hg = out_; un = min( ue, 0.0 ); }
    c.h = hg; c.eta = hg + c.z; if ( side ) c.u = sgn * un; else c.v = sgn * un; return c;
  }
  float minmod( float a, float b ) { return a * b > 0.0 ? sign( a ) * min( abs( a ), abs( b ) ) : 0.0; }
  vec3 hllc( float hL, float uL, float vL, float hR, float uR, float vR ) {
    bool dL = hL <= DRY, dR = hR <= DRY; if ( dL && dR ) return vec3( 0.0 );
    if ( hL == hR && uL == uR ) { float m = hL * uL; return vec3( m, m * uL + 0.5 * G * hL * hL, m * ( uL >= 0.0 ? vL : vR ) ); }
    float cL = sqrt( G * hL ), cR = sqrt( G * hR ), a = 0.5 * ( cL + cR ) + 0.25 * ( uL - uR ), hs = a * a / G, us = 0.5 * ( uL + uR ) + cL - cR, cs = sqrt( G * hs );
    float sL = min( uL - cL, us - cs ), sR = max( uR + cR, us + cs );
    if ( dL ) { sL = uR - 2.0 * cR; sR = uR + cR; } else if ( dR ) { sL = uL - cL; sR = uL + 2.0 * cL; }
    float fLm = hL * uL, fLn = hL * uL * uL + 0.5 * G * hL * hL, fRm = hR * uR, fRn = hR * uR * uR + 0.5 * G * hR * hR, fm, fn;
    if ( sL >= 0.0 ) { fm = fLm; fn = fLn; } else if ( sR <= 0.0 ) { fm = fRm; fn = fRn; }
    else { float w = sR - sL; w = abs( w ) > 1e-14 ? w : 1.0; fm = ( sR * fLm - sL * fRm + sL * sR * ( hR - hL ) ) / w; fn = ( sR * fLn - sL * fRn + sL * sR * ( hR * uR - hL * uL ) ) / w; }
    float num = sL * hR * ( uR - sR ) - sR * hL * ( uL - sL ), den = hR * ( uR - sR ) - hL * ( uL - sL ), st = abs( den ) > 1e-14 ? num / den : 0.0;
    return vec3( fm, fn, fm * ( st >= 0.0 ? vL : vR ) );
  }
  // one face, between a and b, with the cells beyond them for the slopes; x is the way across it
  vec4 face( vec4 c0, vec4 a, vec4 b, vec4 c3 ) { // each: eta, h, across, along
    vec4 sa = vec4( minmod( a.x - c0.x, b.x - a.x ), minmod( a.y - c0.y, b.y - a.y ), minmod( a.z - c0.z, b.z - a.z ), minmod( a.w - c0.w, b.w - a.w ) );
    vec4 sb = vec4( minmod( b.x - a.x, c3.x - b.x ), minmod( b.y - a.y, c3.y - b.y ), minmod( b.z - a.z, c3.z - b.z ), minmod( b.w - a.w, c3.w - b.w ) );
    vec4 L = a + 0.5 * sa, R = b - 0.5 * sb; float zf = max( L.x - L.y, R.x - R.y ), hL = max( 0.0, L.x - zf ), hR = max( 0.0, R.x - zf ); vec3 f = hllc( hL, L.z, L.w, hR, R.z, R.w );
    return vec4( f.x, f.y - 0.5 * G * hL * hL, f.y - 0.5 * G * hR * hR, f.z );
  }
  vec4 X( Cell c ) { return vec4( c.eta, c.h, c.u, c.v ); }
  vec4 Y( Cell c ) { return vec4( c.eta, c.h, c.v, c.u ); }`
const STEP = `${HEAD}
  uniform sampler2D uOld; uniform vec2 uWind; uniform float uDt, uRough; uniform int uSecond; out vec4 o;
  void main() {
    ivec2 p = ivec2( gl_FragCoord.xy ); const ivec2 I = ivec2( 1, 0 ), J = ivec2( 0, 1 );
    Cell c = cell( p ), w = cell( p - I ), e = cell( p + I ), s = cell( p - J ), n = cell( p + J ), ww = cell( p - 2 * I ), ee = cell( p + 2 * I ), ss = cell( p - 2 * J ), nn = cell( p + 2 * J );
    if ( c.h + w.h + e.h + s.h + n.h + ww.h + ee.h + ss.h + nn.h <= 0.0 ) { o = vec4( c.z, 0.0, 0.0, c.z ); return; }
    vec4 xl = face( X( ww ), X( w ), X( c ), X( e ) ), xh = face( X( w ), X( c ), X( e ), X( ee ) ), yl = face( Y( ss ), Y( s ), Y( c ), Y( n ) ), yh = face( Y( s ), Y( c ), Y( n ), Y( nn ) );
    vec3 d = -vec3( xh.x - xl.x + yh.x - yl.x, xh.y - xl.z + yh.w - yl.w, yh.y - yl.z + xh.w - xl.w ) / uDx;
    d.y -= G * c.h * minmod( c.eta - w.eta, e.eta - c.eta ) / uDx; d.z -= G * c.h * minmod( c.eta - s.eta, n.eta - c.eta ) / uDx;
    d.yz += clamp( c.h / 0.05, 0.0, 1.0 ) * uWind; // the wind's drag over the density of water
    vec4 q = texelFetch( uState, p, 0 ); vec3 r = q.xyz + uDt * d; r.x = max( r.x, c.z ); if ( r.x - c.z <= DRY ) r.yz = vec2( 0.0 );
    if ( uSecond == 1 ) {
      vec4 q0 = texelFetch( uOld, p, 0 ); r = 0.5 * ( q0.xyz + r ); r.x = max( r.x, c.z ); float h = r.x - c.z;
      if ( h > DRY ) r.yz /= 1.0 + uDt * G * uRough * uRough * length( r.yz ) / h / pow( h, 4.0 / 3.0 ); else r.yz = vec2( 0.0 );
    }
    o = vec4( r, c.z );
  }`
/** At rest, with the hump standing in it and already on its way. */
const START = `${HEAD} uniform sampler2D uBed; uniform int uGiven; out vec4 o;
  void main() { ivec2 p = ivec2( gl_FragCoord.xy ); vec4 b = texelFetch( uBed, p, 0 ); if ( uGiven == 1 ) { o = vec4( max( b.y, b.x ), b.z, b.w, b.x ); return; }
    float a = hump( uZ0 + ( float( p.y ) + 0.5 ) * uDx ), eta = b.x < uSea ? uSea + a : b.x, h = eta - b.x; o = vec4( eta, 0.0, h > DRY ? -h * 2.0 * ( sqrt( G * ( uDeep + a ) ) - sqrt( G * uDeep ) ) : 0.0, b.x ); }`
/** What is drawn from it, smooth enough to be looked up between cells: the surface (on dry ground, that of the water next
 * to it, so that the ground itself cuts the edge), the depth, how fast, and foam, which drifts and dies away. */
const VIEW = `${HEAD} uniform sampler2D uFoam; uniform float uGone; out vec4 o;
  void main() {
    ivec2 p = ivec2( gl_FragCoord.xy ); Cell c = load( p ); float eta = c.eta, sum = 0.0, top = 0.0;
    if ( c.h < 0.03 ) { for ( int j = -2; j <= 2; j++ ) for ( int i = -2; i <= 2; i++ ) { ivec2 q = clamp( p + ivec2( i, j ), ivec2( 0 ), uSize - 1 ); Cell k = load( q ); if ( k.h >= 0.03 ) { float w = 1.0 / float( i * i + j * j ); top += k.eta * w; sum += w; } } eta = sum > 0.0 ? min( top / sum, c.z + 0.4 ) : c.z - 3.0; }
    vec2 v = vec2( c.u, c.v ); float speed = length( v );
    Cell w = load( clamp( p - ivec2( 1, 0 ), ivec2( 0 ), uSize - 1 ) ), e = load( clamp( p + ivec2( 1, 0 ), ivec2( 0 ), uSize - 1 ) ), s = load( clamp( p - ivec2( 0, 1 ), ivec2( 0 ), uSize - 1 ) ), n = load( clamp( p + ivec2( 0, 1 ), ivec2( 0 ), uSize - 1 ) );
    float squeeze = c.h > 0.03 ? max( 0.0, -( ( e.h > 0.03 ? e.u : 0.0 ) - ( w.h > 0.03 ? w.u : 0.0 ) + ( n.h > 0.03 ? n.v : 0.0 ) - ( s.h > 0.03 ? s.v : 0.0 ) ) / ( 2.0 * uDx ) ) : 0.0;
    float ex = c.h > 0.03 && e.h > 0.03 && w.h > 0.03 ? e.eta - w.eta : 0.0, ey = c.h > 0.03 && n.h > 0.03 && s.h > 0.03 ? n.eta - s.eta : 0.0, steep = length( vec2( ex, ey ) ) / ( 2.0 * uDx );
    float made = uGone > 0.0 && c.h > 0.03 ? clamp( squeeze * 2.2 - 0.10, 0.0, 1.0 ) + smoothstep( 0.10, 0.34, steep ) * smoothstep( 0.4, 1.5, speed ) + 0.5 * smoothstep( 0.9, 1.8, speed / sqrt( G * c.h ) ) : 0.0, was = texture( uFoam, ( gl_FragCoord.xy - v * uGone / uDx ) / vec2( uSize ) ).a * exp( -uGone / 4.0 );
    o = vec4( eta, c.h, speed, min( max( was, made ), 1.0 ) );
  }`

export interface Setting { nx: number; nz: number; dx: number; x0?: number; z0?: number; sea?: number; deep?: number; rough?: number; open?: boolean; bed: Float32Array; given?: boolean }

export class Water {
  time = 0
  readonly dt: number
  view: THREE.WebGLRenderTarget
  private last: THREE.WebGLRenderTarget
  private a: THREE.WebGLRenderTarget
  private b: THREE.WebGLRenderTarget
  private c: THREE.WebGLRenderTarget
  private r: THREE.WebGLRenderer
  private mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)))
  private cam = new THREE.Camera()
  private bed: THREE.DataTexture
  private u: Record<string, THREE.IUniform>
  private mats: Record<'step' | 'start' | 'view', THREE.RawShaderMaterial>
  private owed = 0
  readonly hump = new THREE.Vector4(0, 0, 1, 1)
  /** see `uSurge` */
  readonly surge = new THREE.Vector4()
  /** what the wind adds to the flow each second, x and z */
  readonly wind = new THREE.Vector2()
  static can(r: THREE.WebGLRenderer) { return r.extensions.has('EXT_color_buffer_float') }

  /** `bed` holds one height for each cell, or with `given` four numbers: bed, surface, hu, hv. `fast` is the most a wave is expected to do, in m/s. */
  constructor(r: THREE.WebGLRenderer, s: Setting, fast: number) {
    this.r = r; this.dt = (0.42 * s.dx) / fast
    const n = s.nx * s.nz, px = s.given ? s.bed : new Float32Array(n * 4); if (!s.given) for (let i = 0; i < n; i++) px[i * 4] = s.bed[i]
    this.bed = new THREE.DataTexture(px, s.nx, s.nz, THREE.RGBAFormat, THREE.FloatType); this.bed.needsUpdate = true
    const rt = (type: THREE.TextureDataType, f: THREE.MagnificationTextureFilter) => new THREE.WebGLRenderTarget(s.nx, s.nz, { type, minFilter: f, magFilter: f, depthBuffer: false })
    this.a = rt(THREE.FloatType, THREE.NearestFilter); this.b = rt(THREE.FloatType, THREE.NearestFilter); this.c = rt(THREE.FloatType, THREE.NearestFilter)
    this.view = rt(THREE.HalfFloatType, THREE.LinearFilter); this.last = rt(THREE.HalfFloatType, THREE.LinearFilter)
    this.u = { uState: { value: null }, uOld: { value: null }, uBed: { value: this.bed }, uFoam: { value: null }, uSize: { value: new THREE.Vector2(s.nx, s.nz) }, uDx: { value: s.dx }, uSea: { value: s.sea ?? 0 }, uX0: { value: s.x0 ?? 0 }, uZ0: { value: s.z0 ?? 0 }, uDeep: { value: s.deep ?? 1 }, uOpen: { value: s.open ? 1 : 0 }, uGiven: { value: s.given ? 1 : 0 }, uDt: { value: this.dt }, uRough: { value: s.rough ?? 0 }, uSecond: { value: 0 }, uGone: { value: 0 }, uHump: { value: this.hump }, uSurge: { value: this.surge }, uWind: { value: this.wind } }
    const mat = (f: string) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, vertexShader: VERT, fragmentShader: f, depthTest: false, depthWrite: false, blending: THREE.NoBlending })
    this.mats = { step: mat(STEP), start: mat(START), view: mat(VIEW) }; this.mesh.frustumCulled = false
    this.ready = this.warm()
  }
  private gone = false
  /** the shader is built: from here on a step holds nothing up */
  readonly ready: Promise<void>
  /** The step is a long shader: built at its first use it holds the picture up for most of a second, so it is built beforehand, and tried once on the spare grid. */
  private async warm() {
    let built: Promise<unknown> | undefined
    this.aside(() => { this.mesh.material = this.mats.step; this.r.setRenderTarget(this.b); built = compiled(this.r, this.mesh, this.cam) })
    await built; if (this.gone || this.time) return
    this.aside(() => { const u = this.u; u.uSecond.value = 0; u.uState.value = u.uOld.value = this.a.texture; this.draw(this.mats.step, this.b) })
  }
  private draw(m: THREE.RawShaderMaterial, to: THREE.WebGLRenderTarget) { this.mesh.material = m; this.r.setRenderTarget(to); this.r.render(this.mesh, this.cam) }
  /** other pictures may be half done when this is called */
  private aside(f: () => void) { const { r } = this, was = r.getRenderTarget(), clear = r.autoClear; r.autoClear = false; f(); r.setRenderTarget(was); r.autoClear = clear }
  set(h: Hump) { this.hump.set(h.high, h.at, h.half, h.edge) }
  /** back to the beginning, with the hump as it is now */
  start() { this.time = this.owed = 0; this.aside(() => { this.draw(this.mats.start, this.a); this.r.setRenderTarget(this.last); this.r.clearColor(); this.look_(0) }) }
  private look_(gone: number) { const u = this.u; u.uState.value = this.a.texture; u.uFoam.value = this.last.texture; u.uGone.value = gone; this.draw(this.mats.view, this.view);[this.view, this.last] = [this.last, this.view] }
  /** the picture to draw from: it is a different one after every step */
  get seen() { return this.last.texture }
  get shown() { return this.last }
  /** On by so many seconds. `carry` moves the hump along with every step; no more than `most` steps, so a slow computer shows it slower. */
  step(secs: number, carry?: (dt: number) => void, most = 12) {
    this.owed += secs; let n = Math.floor(this.owed / this.dt); this.owed -= n * this.dt; n = Math.min(n, most); if (!n) return 0
    this.aside(() => {
      const u = this.u
      for (let i = 0; i < n; i++) {
        u.uSecond.value = 0; u.uState.value = this.a.texture; this.draw(this.mats.step, this.b)
        carry?.(this.dt); u.uSecond.value = 1; u.uState.value = this.b.texture; u.uOld.value = this.a.texture; this.draw(this.mats.step, this.c);[this.a, this.c] = [this.c, this.a]; this.time += this.dt
      }
      this.look_(n * this.dt)
    })
    return n
  }
  /** every cell's surface, hu, hv and bed, for checks */
  read() { const { width: w, height: h } = this.a, o = new Float32Array(w * h * 4); this.r.readRenderTargetPixels(this.a, 0, 0, w, h, o); return o }
  /** the same without holding the picture up: the water as it is now, a little later */
  readSoon() { const { width: w, height: h } = this.a; return this.r.readRenderTargetPixelsAsync(this.a, 0, 0, w, h, new Float32Array(w * h * 4)) }
  dispose() { this.gone = true; for (const t of [this.a, this.b, this.c, this.view, this.last]) t.dispose(); this.bed.dispose(); for (const m of Object.values(this.mats)) m.dispose(); this.mesh.geometry.dispose() }
}

/** How fast a step of water `high` over still water `deep` moves on. */
export const bore = (deep: number, high: number) => Math.sqrt((G * (deep + high) * (2 * deep + high)) / (2 * deep))
