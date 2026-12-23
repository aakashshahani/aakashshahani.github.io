import * as THREE from 'three'

/**
 * Heng Fa Chuen in a typhoon. In September 2018 Mangkhut's storm surge came over this estate's sea wall
 * and put its lights out, which is the kind of flood highwater models. The train stays dry: the sea
 * climbs the outside of the glass.
 */
export class Storm {
  root = new THREE.Group()
  private u = { t: { value: 0 }, rise: { value: 0 }, bolt: { value: 0 }, dark: { value: 0 } }
  private next = 1.4
  onBolt: (() => void) | null = null

  constructor(noise: string) {
    const vertexShader = 'varying vec3 w; void main() { w = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 ); }'
    const view = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader,
      fragmentShader: `uniform float t, rise, bolt, dark; varying vec3 w; ${noise}
        float in_( float v, float a, float b, float s ) { return smoothstep( a - s, a + s, v ) * smoothstep( b + s, b - s, v ); }
        // long swells running in, with shorter waves riding on them, their crests sharpened by the wind
        float swell( vec2 p, int n_ ) {
          float h_ = 0.0, a = 0.52, f = 0.34, s = 1.15, sum = 0.0; vec2 q = p; float d = 0.6;
          for ( int i = 0; i < n_; i ++ ) { vec2 dir = vec2( sin( d ), -cos( d ) ); float x = dot( q, dir ) * f + t * s, e = exp( sin( x ) - 1.0 ), g = e * cos( x ); q -= dir * g * 0.42; h_ += a * e; sum += a; a *= 0.62; f *= 1.72; s *= 1.2; d += 1.9 + float( i ) * 0.7; }
          return h_ * 1.15 - 0.42;
        }
        float sea( vec2 p, int n_ ) { return -1.25 + rise * 2.25 + swell( p, n_ ) * mix( 1.0, 0.42, smoothstep( 4.0, 0.0, p.y ) * rise ); }
        vec3 sky( vec3 rd ) {
          float y = max( rd.y, 0.0 ); vec2 p = rd.xz / ( 0.16 + y ) * 0.55 + vec2( t * 0.32, 0.0 );
          float c = n( p ) * 0.6 + n( p * 2.3 + 4.0 ) * 0.4;
          vec3 v = mix( vec3( 0.050, 0.036, 0.028 ), vec3( 0.007, 0.011, 0.018 ), smoothstep( 0.0, 0.45, y ) ) * ( 0.45 + c );
          return v + vec3( 0.42, 0.52, 0.80 ) * bolt * ( 0.05 + 0.9 * c * c );
        }
        // the estate: rows of tall blocks, every flat with its window, a promenade lamp at the foot of each
        vec4 blocks( vec3 o, vec3 rd ) {
          vec4 c = vec4( 0.0 );
          for ( int k = 1; k >= 0; k -- ) {
            float z = 210.0 + float( k ) * 130.0, s = ( z - o.z ) / rd.z; if ( rd.z < 0.02 ) break; vec3 q = o + rd * s;
            float W = 31.0, X = q.x + float( k ) * 17.0, id = floor( X / W ), x = X - id * W, r = h( vec2( id, float( k ) + 3.0 ) ), top = 24.0 + float( k ) * 13.0 + 13.0 * r;
            float wing = in_( x, 3.0, 11.0, 0.12 ) + in_( x, 15.5, 23.5, 0.12 ), core = in_( x, 11.0, 15.5, 0.12 ), body = max( wing, core ) * ( step( q.y, top - 1.6 * core ) + step( q.y, top + 3.2 ) * in_( x, 11.6, 15.0, 0.1 ) ); body = min( body, 1.0 );
            vec2 g = vec2( x / 1.9, q.y / 1.75 ), cell = floor( g ), f = fract( g ); float r2 = h( cell + id * 7.0 + float( k ) * 31.0 );
            float out_ = step( h( cell * 1.7 + id * 3.0 ), dark * 1.25 - 0.12 + 0.3 * ( 0.5 - q.y / top ) * dark );
            float on = step( 0.55, r2 ) * step( q.y, top - 1.2 ) * ( 1.0 - out_ ) * in_( f.x, 0.26, 0.74, 0.12 ) * in_( f.y, 0.34, 0.76, 0.12 );
            vec3 tone = mix( vec3( 1.0, 0.64, 0.30 ), vec3( 0.75, 0.92, 1.0 ), step( 0.82, r2 ) ), wall = mix( vec3( 0.017, 0.015, 0.014 ), vec3( 0.012, 0.014, 0.016 ), r ) * ( 0.7 + 0.6 * wing );
            wall += vec3( 0.55, 0.66, 0.95 ) * bolt * 0.16 * ( 0.4 + 0.6 * wing );
            vec3 b = wall + tone * on * ( 0.10 + 0.55 * fract( r2 * 9.0 ) );
            float haze = float( k ) * 0.30 + 0.16; b = mix( b, sky( rd ), haze );
            c = mix( c, vec4( b, 1.0 ), body );
          }
          // the trees along the promenade, thrashing
          float s = ( 58.0 - o.z ) / max( rd.z, 0.02 ); vec3 q = o + rd * s; float sway = 0.8 * sin( t * 2.1 + q.x * 0.1 );
          float tree = 1.6 + 3.4 * n( vec2( ( q.x + sway ) * 0.16, 2.0 ) ) + 1.1 * n( vec2( ( q.x + sway * 1.6 ) * 0.9, 7.0 ) ) + 0.5 * n( vec2( q.x * 3.0 + t * 4.0, q.y ) );
          c = mix( c, vec4( vec3( 0.004, 0.006, 0.005 ) + vec3( 0.05, 0.07, 0.08 ) * bolt, 1.0 ), smoothstep( 0.12, -0.12, q.y - tree ) );
          return c;
        }
        // round bubbles of one size, rising
        float bubbles( vec2 p, float k, float up ) { vec2 g = vec2( p.x + 0.02 * sin( p.y * 9.0 + t * 3.0 ), p.y - t * up ) * k, id = floor( g ); float r = h( id + k ); vec2 c = fract( g ) - 0.5 - 0.26 * vec2( h( id + 3.0 ) - 0.5, h( id + 8.0 ) - 0.5 ); float s = 0.05 + 0.16 * r * r, d = length( c ); return step( 0.55, h( id + 1.7 ) ) * ( smoothstep( s, s * 0.8, d ) * 0.25 + smoothstep( s * 0.35, 0.0, abs( d - s * 0.85 ) ) * 0.6 ); }
        void main() {
          vec3 o = cameraPosition, rd = normalize( w - o ); o.x += t * 1.9;
          vec3 c = sky( rd ); vec4 b = blocks( o, rd ); c = mix( c, b.rgb, b.a );
          // the sea wall, with a rail and lamps, and the sea going over it
          float z = 23.0, s = ( z - o.z ) / max( rd.z, 0.02 ); vec3 q = o + rd * s;
          float lx = mod( q.x, 13.0 ) - 6.5, lamp = ( 1.0 - smoothstep( 0.35, 0.9, dark ) );
          if ( q.y < 0.9 ) c = vec3( 0.015, 0.014, 0.013 ) * ( 0.7 + 0.5 * n( q.xy * vec2( 0.5, 3.0 ) ) ) + vec3( 1.0, 0.6, 0.25 ) * 0.10 * lamp * exp( -lx * lx * 0.25 );
          c = mix( c, vec3( 0.03 ), in_( abs( lx ), -1.0, 0.055, 0.02 ) * step( q.y, 4.6 ) * step( 0.9, q.y ) );
          c += vec3( 1.0, 0.62, 0.28 ) * lamp * ( 1.5 * smoothstep( 0.22, 0.08, length( vec2( lx, q.y - 4.7 ) ) ) + 0.16 * exp( -length( vec2( lx, q.y - 4.7 ) ) * 1.1 ) );
          // walls of spray thrown up where a swell meets the concrete
          for ( int i = 0; i < 3; i ++ ) {
            float fi = float( i ), per = 2.9 + fi * 0.8, k = t / per + fi * 0.37, go = fract( k ), seed = h( vec2( floor( k ), fi ) );
            float cx = o.x + ( seed - 0.5 ) * 26.0 + 1.9 * per * ( 0.5 - go ) * 0.0, up = ( 7.5 + 4.5 * seed ) * ( 0.35 + 0.65 * rise ) * go * 2.6 * ( 1.0 - go * 0.92 );
            vec2 p = vec2( q.x - cx, q.y - 0.4 ); float wide = 2.2 + 5.5 * go;
            float body = smoothstep( 1.0, 0.1, abs( p.x ) / wide ) * smoothstep( up * ( 0.5 + 0.8 * n( vec2( p.x * 0.9 + seed * 40.0, t * 0.8 ) ) ), -0.4, p.y );
            float grain = n( vec2( p.x * 1.6, p.y * 1.1 - t * 3.0 + seed * 9.0 ) ) * 0.45 + n( vec2( p.x * 5.0, p.y * 3.4 - t * 6.0 ) ) * 0.3 + n( vec2( p.x * 15.0, p.y * 11.0 - t * 14.0 ) ) * 0.25;
            float a = body * smoothstep( 0.25, 0.75, grain + body * 0.35 ) * ( 1.0 - go * go );
            c = mix( c, vec3( 0.085, 0.095, 0.10 ) + vec3( 0.20, 0.115, 0.045 ) * lamp + vec3( 0.42, 0.5, 0.68 ) * bolt, a * 0.85 );
          }
          // the water itself, found by walking along the line of sight
          float d = max( 0.0, ( 0.05 - o.z ) / max( rd.z, 0.02 ) ), was = d; bool hit = false; vec3 p = o + rd * d;
          float edge = p.y - sea( p.xz, 6 );
          if ( edge < 0.0 ) { // below the waterline, right against the window
            float deep = -edge; vec2 m = w.xy * vec2( 1.0, 1.0 );
            c = mix( vec3( 0.0072, 0.0092, 0.0076 ), vec3( 0.0012, 0.0017, 0.0016 ), 1.0 - exp( -deep * 2.6 ) ) + vec3( 0.20, 0.30, 0.33 ) * bolt * 0.22 * exp( -deep * 1.4 );
            float silt = n( vec2( p.x * 1.3 + t * 0.5, p.y * 2.0 + t * 0.7 ) ) * 0.6 + n( vec2( p.x * 4.0 + t * 1.4, p.y * 5.0 - t * 0.8 ) ) * 0.4; c *= 0.5 + 1.1 * silt;
            float churn = exp( -deep * 6.0 ) * ( 0.35 + 0.9 * silt );
            c += vec3( 0.040, 0.050, 0.048 ) * ( bubbles( p.xy, 34.0, 0.32 ) + bubbles( p.xy + 3.0, 62.0, 0.22 ) + 0.7 * bubbles( p.xy + 7.0, 110.0, 0.14 ) ) * churn * ( 1.0 + 5.0 * bolt );
            c += vec3( 0.055, 0.066, 0.064 ) * exp( -deep * 95.0 ) * ( 1.0 + 4.0 * bolt ); // the skin of the water on the glass
          } else {
            for ( int i = 0; i < 60; i ++ ) { p = o + rd * d; float e = p.y - sea( p.xz, 4 ); if ( e < 0.004 * d + 0.006 ) { hit = true; break; } if ( p.z > z ) break; was = d; d += max( 0.03 + d * 0.012, e * 0.8 ); }
            if ( ! hit && p.z < z ) hit = rd.y < 0.02;
            if ( hit && p.z < z ) {
              float e = 0.03 + d * 0.006; vec2 k = p.xz; float h0 = sea( k, 7 ), hx = sea( k + vec2( e, 0.0 ), 7 ), hz = sea( k + vec2( 0.0, e ), 7 );
              vec3 m = normalize( vec3( h0 - hx, e, h0 - hz ) ); float fr = pow( 1.0 - clamp( dot( m, -rd ), 0.0, 1.0 ), 4.0 ); vec3 rf = reflect( rd, m ); rf.y = abs( rf.y );
              vec4 rb = blocks( p, normalize( vec3( rf.x, rf.y, abs( rf.z ) + 0.05 ) ) );
              c = vec3( 0.0030, 0.0043, 0.0042 ) + vec3( 0.0065, 0.0105, 0.0095 ) * smoothstep( -0.2, 0.5, h0 + 1.25 - rise * 2.25 );
              c = mix( c, mix( sky( rf ), rb.rgb, rb.a * 0.8 ), 0.06 + 0.8 * fr );
              float foam = smoothstep( 0.10, 0.50, h0 + 1.25 - rise * 2.25 + 0.30 * n( k * 1.3 ) ) * smoothstep( 0.52, 0.85, n( k * vec2( 2.0, 5.0 ) + t * 0.6 ) * 0.42 + n( k * vec2( 9.0, 19.0 ) - t ) * 0.33 + n( k * 47.0 ) * 0.28 ) * exp( -d * 0.05 );
              c += vec3( 0.115, 0.13, 0.13 ) * foam * ( 0.7 + 3.2 * bolt ) + vec3( 1.0, 0.6, 0.25 ) * lamp * 0.35 * pow( max( rf.y, 0.0 ), 0.5 ) * fr * exp( -( mod( p.x, 13.0 ) - 6.5 ) * ( mod( p.x, 13.0 ) - 6.5 ) * 0.4 );
              c = mix( c, vec3( 0.026, 0.022, 0.019 ) + vec3( 0.10, 0.12, 0.16 ) * bolt, smoothstep( 5.0, 26.0, d ) * 0.6 );
            }
          }
          // rain, driven sideways, thicker further off
          for ( int i = 0; i < 3; i ++ ) { float fi = float( i ); vec2 r = vec2( rd.x / rd.z, rd.y / rd.z ) * ( 13.0 + fi * 13.0 ); r.x += r.y * 0.62; r.x *= 4.0; float id = floor( r.x ), v = fract( r.y * 0.22 + t * ( 4.6 - fi * 0.7 ) + h( vec2( id, fi ) ) );
            c += vec3( 0.42, 0.46, 0.52 ) * step( 0.72, h( vec2( id, fi + 9.0 ) ) ) * smoothstep( 0.72, 0.98, v ) * in_( fract( r.x ), 0.44, 0.56, 0.05 ) * ( 0.055 + 0.5 * bolt ); }
          gl_FragColor = vec4( max( c, 0.0 ), 1.0 );
        }`,
    }))
    view.position.set(0, 3, 9)
    view.rotation.y = Math.PI
    this.root.add(view)

    // drops running back along the glass
    const drops = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.7), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u, vertexShader,
      fragmentShader: `uniform float t, bolt; varying vec3 w; ${noise}
        void main() {
          float a = 0.0, l = 0.0;
          for ( int i = 0; i < 2; i ++ ) { float k = 9.0 + float( i ) * 8.0; vec2 p = w.xy * k; p.x -= p.y * 0.25; float row = floor( p.y ), v = h( vec2( row, float( i ) ) ); p.x += t * ( 2.5 + 7.0 * v ) + v * 60.0;
            vec2 id = vec2( floor( p.x / 3.0 ), row ), f = vec2( mod( p.x, 3.0 ), fract( p.y ) ); float r = h( id + 5.0 ); if ( r > 0.5 ) continue;
            vec2 c = f - vec2( 0.8, 0.5 + ( r - 0.25 ) * 0.5 ); float size = 0.10 + 0.25 * r, d = length( c ); float drop = smoothstep( size, size * 0.6, d ), tail = smoothstep( size * 0.5, 0.0, abs( c.y ) ) * step( 0.0, c.x ) * smoothstep( 2.0, 0.0, c.x ) * 0.35;
            a = max( a, max( drop, tail ) ); l += drop * smoothstep( size * 0.55, 0.0, length( c - vec2( -size * 0.25, size * 0.3 ) ) ) + tail * 0.12; }
          gl_FragColor = vec4( vec3( 0.17, 0.18, 0.19 ) * l + vec3( 0.5, 0.6, 0.8 ) * bolt * a * 0.6, a * 0.35 + l * 0.4 );
        }`,
    }))
    drops.position.set(0, 1.35, -0.16)
    drops.rotation.y = Math.PI
    drops.renderOrder = 6
    this.root.add(drops)
  }

  /** 0 is the sea where it belongs, 1 is as far up the glass as it gets. */
  rise(v: number) { this.u.rise.value = v; this.u.dark.value = THREE.MathUtils.smoothstep(v, 0.45, 0.98) }

  start() { this.u.t.value = 20 + Math.random() * 40; this.next = 1.2; this.u.bolt.value = 0; this.rise(0) }
  step(dt: number, lamp: THREE.PointLight) {
    this.u.t.value += dt
    const b = this.u.bolt
    b.value *= Math.exp(-dt * (b.value > 0.5 ? 16 : 5))
    if ((this.next -= dt) < 0) { b.value = 1; this.next = Math.random() < 0.4 ? 0.13 : 1.3 + Math.random() * 1.9; this.onBolt?.() }
    lamp.color.set('#9db8e8')
    lamp.intensity = 1.2 + 46 * b.value
  }
}
