import * as THREE from 'three'

/** The light over the city: an afternoon, a low sun over the harbour, and night. Everything in the city is lit by these few
 * lines, so that a wall, a taxi and the water agree on where the sun is. `uDusk` goes from 0, just before sunset, to
 * 1, night. Before that, the height of the sun itself says how far into the afternoon it is (`noon_`). `uTall` is a picture of how high everything stands, one metre to a dot: shadows and the shade in the
 * streets are read from it. */

/** The part of the city in the height picture: its corner and size in metres. */
export const FIELD = { x: -560, z: -760, w: 1536, d: 1152, high: 320 }
export const sky = {
  t: { value: 0 }, uDusk: { value: 0 }, uRain: { value: 0 }, uFlash: { value: 0 }, uSun: { value: new THREE.Vector3(-0.86, 0.155, 0.42).normalize() },
  uTall: { value: null as THREE.Texture | null }, uLamp: { value: null as THREE.Texture | null },
}

const LOW = sky.uSun.value.clone(), UP = new THREE.Vector3(-0.50, 0.80, 0.42).normalize()
/** Puts the sun where it stands: 0 just before sunset, 1 in the afternoon, when it reaches the bottom of the streets. */
export function sunAt(noon: number) { sky.uSun.value.copy(LOW).lerp(UP, noon).normalize() }

/** The same lamps and windows, worked out once for a whole person: what comes to them from the east, west, above, below, south and north.
 * `lit.on` is told by the engine, true while the city is on show. */
export const lit = { on: false }
const NEAR = [[1.5, 0.45], [3.5, 0.33], [7, 0.22]], WAYS = [[1, 0], [-1, 0], [0, 0], [0, 0], [0, 1], [0, -1]]
export function bask(p: THREE.Vector3, out: THREE.Vector3[]) {
  const pic = sky.uLamp.value?.image as { data?: ArrayLike<number> } | undefined, d = pic?.data, k = Math.min(1, Math.max(0, (sky.uDusk.value - 0.12) / 0.48)), dusk = k * k * (3 - 2 * k) * 3.2
  for (const o of out) o.set(0, 0, 0)
  if (!d || !lit.on || !dusk) return false
  const add = (x: number, z: number, much: number, to: THREE.Vector3) => {
    const i = Math.floor(x - FIELD.x), j = Math.floor(z - FIELD.z); if (i < 0 || j < 0 || i >= FIELD.w || j >= FIELD.d) return
    const n = (j * FIELD.w + i) * 4, h = p.y + 1.2 - (d[n + 3] / 255) * 64, w = (h < -6 ? 0 : Math.exp(-Math.max(0, h - 3) * 0.17)) * much * dusk / 65025
    to.x += d[n] * d[n] * w * 0.92; to.y += d[n + 1] * d[n + 1] * w * 1.02; to.z += d[n + 2] * d[n + 2] * w * 1.3
  }
  WAYS.forEach(([x, z], i) => { if (x || z) for (const [far, much] of NEAR) add(p.x + x * far, p.z + z * far, much, out[i]) })
  add(p.x, p.z, 0.7, out[2]); add(p.x, p.z, 0.3, out[3]) // lamps hang above, and the pavement gives some of it back
  return true
}

export const NOISE = `
  float h2( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  // for the finest grain: whole numbers all the way, or far from the origin a weave shows
  float bit( ivec2 i ) { uvec2 q = uvec2( i + 4096 ) * uvec2( 1597334677U, 3812015801U ); uint n = ( q.x ^ q.y ) * 1597334677U; return float( n >> 8 ) / 16777215.0; }
  float grit( vec2 p ) { ivec2 i = ivec2( floor( p ) ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( bit( i ), bit( i + ivec2( 1, 0 ) ), f.x ), mix( bit( i + ivec2( 0, 1 ) ), bit( i + ivec2( 1, 1 ) ), f.x ), f.y ); }`

/** Where water stands after rain: the dips of the pavement, 0 to 1. `k` is how wet everything is. */
export const PUDDLE = `
  float dips( vec2 p ) { return ns( p * 1.3 ) * 0.55 + ns( p * 0.37 + 3.0 ) * 0.5; }
  float pool( float d, float k ) { return smoothstep( 0.42 - 0.13 * k, 0.75 - 0.13 * k, d ); }`

/** What rain does to stone. Goes after NOISE and DAYLIGHT, and wants `shine`'s uSoak and uTread. */
export const WETTING = `${PUDDLE} uniform vec2 uSoak; uniform vec4 uTread[ 6 ];
  // how wet this spot is: at first drop by drop, and drying from the high places down to the dips
  float soaked( vec2 p, float dip, float near ) { return uSoak.x < 0.001 ? 0.0 : smoothstep( 0.0, 0.5, uSoak.x * 1.5 - mix( 1.0 - clamp( dip * 1.25 - 0.1, 0.0, 1.0 ), mix( 0.5, ns( p * 13.0 ) * 0.6 + ns( p * 47.0 ) * 0.4, near ), uSoak.y ) ); }
  // how far the picture in a puddle is pushed aside: by rings where drops fall in, and by wider ones where somebody has just stepped
  vec2 ripples( vec2 p, float dist, float pud, float soak, out float wake ) {
    vec2 v = vec2( 0.0 ); wake = 0.0; if ( pud < 0.03 || dist > 22.0 ) return v;
    if ( uRain > 0.01 ) for ( int i = 0; i < 2; i++ ) { vec2 z = p * ( i == 0 ? 2.3 : 3.7 ) + float( i ) * 5.3, id = floor( z ); float beat = t * 1.5 + h2( id ) * 7.0, n = floor( beat ), a = fract( beat ); vec2 o = fract( z ) - 0.5 - 0.5 * ( vec2( h2( id + n * 0.37 ), h2( id + n * 0.71 + 2.0 ) ) - 0.5 ); float r = length( o ); v += o / max( r, 0.01 ) * sin( ( r - a * 0.42 ) * 46.0 ) * smoothstep( 0.09, 0.0, abs( r - a * 0.42 ) ) * ( 1.0 - a ); }
    v *= 0.016 * uRain * smoothstep( 22.0, 7.0, dist );
    if ( soak > 0.05 && dist < 14.0 ) for ( int i = 0; i < 6; i++ ) { vec4 f = uTread[ i ]; if ( f.z > 1.3 ) continue; vec2 o = p - f.xy; float r = length( o ), e = r - 0.09 - f.z * 0.52, k = sin( e * 44.0 ) * smoothstep( 0.17, 0.0, abs( e ) ) * exp( -f.z * 2.3 ) * f.w; v += o / max( r, 0.01 ) * k * 0.03; wake += k; }
    wake *= pud; return v * pud;
  }`

export const DAYLIGHT = `
  uniform float t, uDusk, uRain, uFlash; uniform vec3 uSun; uniform sampler2D uTall, uLamp;
  const vec4 AREA = vec4( ${FIELD.x}.0, ${FIELD.z}.0, ${FIELD.w}.0, ${FIELD.d}.0 );
  // 0 with the sun low over the harbour, 1 in the afternoon
  float noon_() { return smoothstep( 0.2, 0.72, uSun.y ); }
  vec3 sunlight() { return mix( mix( vec3( 3.5, 2.25, 1.28 ), vec3( 2.40, 2.20, 1.86 ), noon_() ), vec3( 0.0 ), smoothstep( 0.0, 0.45, uDusk ) ); }
  // by night blue-black, and low down the glow of the city on the damp air
  vec3 night_( float up ) { return mix( vec3( 0.0095, 0.0145, 0.028 ), vec3( 0.0036, 0.0060, 0.0170 ), smoothstep( 0.05, 0.75, up ) ) + vec3( 0.041, 0.034, 0.020 ) * exp( -up * 11.0 ); }
  // the sky, by direction: warm round the sun, blue away from it
  vec3 heaven( vec3 d ) {
    float up = max( d.y, 0.0 ), s = max( dot( normalize( vec3( d.x, 0.0, d.z ) + 1e-5 ), normalize( vec3( uSun.x, 0.0, uSun.z ) ) ), -1.0 ) * 0.5 + 0.5, near = s * s * s;
    // most of the time it is one hour, and the others need not be worked out. One way out only: this is built into every shader many times over, and each further one costs start-up time
    vec3 now = uDusk > 0.5 ? night_( up ) : vec3( 0.0 );
    if ( uDusk > 0.005 && uDusk < 0.995 ) { vec3 dusk = mix( mix( mix( vec3( 0.150, 0.165, 0.235 ), vec3( 0.62, 0.27, 0.16 ), near ), vec3( 0.060, 0.105, 0.235 ), smoothstep( 0.0, 0.25, up ) ), vec3( 0.014, 0.036, 0.115 ), smoothstep( 0.15, 0.8, up ) ); now = mix( dusk, now, smoothstep( 0.5, 1.0, uDusk ) ); }
    if ( uDusk < 0.5 ) {
      vec3 low = mix( vec3( 0.47, 0.42, 0.42 ), vec3( 1.35, 0.64, 0.26 ), near ), mid = mix( vec3( 0.26, 0.35, 0.52 ), vec3( 0.74, 0.52, 0.42 ), near ), top = vec3( 0.095, 0.205, 0.42 );
      float high = noon_(); if ( high > 0.0 ) { low = mix( low, mix( vec3( 0.52, 0.62, 0.74 ), vec3( 0.70, 0.74, 0.78 ), near ), high ); mid = mix( mid, vec3( 0.27, 0.43, 0.70 ), high ); top = mix( top, vec3( 0.075, 0.185, 0.46 ), high ); }
      vec3 day = mix( mix( low, mid, smoothstep( 0.0, 0.16, up ) ), top, smoothstep( 0.08, 0.75, up ) );
      now = mix( day, now, smoothstep( 0.0, 0.5, uDusk ) );
    }
    // in the rain the clouds hang low and the city lights them from below
    if ( uRain > 0.001 ) { vec3 grey = mix( mix( vec3( 0.108, 0.090, 0.078 ), vec3( 0.045, 0.047, 0.056 ), smoothstep( 0.0, 0.35, up ) ), vec3( 0.022, 0.026, 0.038 ), smoothstep( 0.2, 0.9, up ) );
    now = mix( now, grey + uFlash * vec3( 0.30, 0.34, 0.50 ) * ( 0.4 + 0.6 * up ), uRain * 0.92 ); }
    return now;
  }
  float tall( vec2 p, float lod ) { vec2 u = ( p - AREA.xy ) / AREA.zw; return u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0 ? 0.0 : textureLod( uTall, u, lod ).r * ${FIELD.high}.0; }
  float noise_( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
  // is the sun behind something? Steps towards it over the height picture, longer and longer
  float sunny( vec3 p, vec3 n ) {
    if ( uDusk > 0.44 ) return 0.0;
    vec3 o = p + n * 1.3; float s = 1.0, d = 1.5 + 0.35 * noise_( gl_FragCoord.xy ) * ( 1.0 - noon_() ), was = 0.0, least = 1.0; vec3 edge = vec3( 0.0 );
    for ( int i = 0; i < 24; i++ ) { vec3 q = o + uSun * d; float h = tall( q.xz, 0.0 ), k = 7.0 / ( d + 5.0 ); s = min( s, 0.5 + ( q.y - h ) * k ); if ( s < 0.0 ) break; float low = 0.5 + ( o.y + uSun.y * was - h ) * k; if ( low < least ) { least = low; edge = vec3( was, d, h ); } was = d; d *= 1.22; }
    // with the sun high a step can come down in the middle of a roof, and shadows would end in scallops: back to the edge it came in by
    if ( s > 0.0 && least < 1.0 && uSun.y > 0.2 ) for ( int i = 0; i < 6; i++ ) { float m = ( edge.x + edge.y ) * 0.5; vec3 q = o + uSun * m; float h = tall( q.xz, 0.0 ); if ( h > edge.z - 2.0 ) { s = min( s, 0.5 + ( q.y - h ) * 7.0 / ( m + 5.0 ) ); edge.y = m; } else edge.x = m; }
    return smoothstep( 0.0, 1.0, clamp( s, 0.0, 1.0 ) );
  }
  // how much of the sky a spot sees: less at the bottom of a street and in corners
  float open( vec3 p, vec3 n ) {
    vec2 o = p.xz + n.xz * 1.5; float a = max( tall( o + n.xz * 1.0, 2.0 ) - p.y, 0.0 ), b = max( tall( o + n.xz * 6.0, 4.0 ) - p.y, 0.0 ), c = max( tall( o + n.xz * 22.0, 5.5 ) - p.y, 0.0 );
    return ( 1.0 / ( 1.0 + a * 0.16 ) ) * ( 1.0 / ( 1.0 + b * 0.055 ) ) * ( 1.0 / ( 1.0 + c * 0.022 ) );
  }
  // lamps and shop windows near the ground, from a picture of the light in the streets
  vec3 lamps( vec3 p, vec3 n ) {
    vec2 u = ( p.xz + n.xz * 1.6 - AREA.xy ) / AREA.zw; if ( u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0 ) return vec3( 0.0 ); vec4 l = textureLod( uLamp, u, 0.0 );
    float h = p.y - l.a * 64.0; return l.rgb * l.rgb * vec3( 0.92, 1.02, 1.30 ) * exp( -max( h - 3.0, 0.0 ) * 0.17 ) * smoothstep( -8.0, -1.0, h ) * smoothstep( 0.12, 0.6, uDusk ) * 3.2 * ( 1.0 - 0.78 * max( -n.y, 0.0 ) );
  }
  // all light but that of the lamps, for whoever has asked for theirs already
  vec3 shade( vec3 p, vec3 n ) {
    float o = open( p, n ); float to = dot( n, uSun ); vec3 s = to > 0.0 ? sunlight() * to * sunny( p, n ) : vec3( 0.0 );
    vec3 h = heaven( normalize( n + vec3( 0.0, 0.55, 0.0 ) ) ); h = mix( vec3( dot( h, vec3( 0.3, 0.55, 0.15 ) ) ), h, 0.55 ); // light bounced about the streets has lost much of the sky's colour
    vec3 a = h * ( 0.62 + 0.38 * n.y ) * o * 1.15 + sunlight() * mix( 0.045, 0.25, noon_() ) * ( 1.0 - 0.6 * n.y ) * mix( o, 1.0, mix( 0.35, 0.55, noon_() ) ); // the sunny side of a street lights the other
    return s + a + vec3( 0.030, 0.024, 0.026 ) * smoothstep( 0.2, 0.8, uDusk ) * ( 0.75 + 0.25 * n.y ) + 0.003; // and the glow of the whole city
  }
  vec3 light( vec3 p, vec3 n ) { return shade( p, n ) + lamps( p, n ); }
  // (a value that is not a number would be spread into squares by the glow, so none leaves here)
  // distance: the air takes on the colour of the sky low down. It lies thickest over the ground, so that hills and high roofs stand out of it,
  // and it takes the red out of what is near and the blue last, which sets one row of houses off from the next
  vec3 air( vec3 c, vec3 p ) { vec3 v = p - cameraPosition; float d = length( v ); v /= d; vec3 far = heaven( normalize( vec3( v.x, 0.03, v.z ) ) ); float a = max( cameraPosition.y, 0.0 ) / 420.0, b = max( p.y, 0.0 ) / 420.0, thick = abs( a - b ) < 0.02 ? exp( -a ) : ( exp( -b ) - exp( -a ) ) / ( a - b );
    float edge = d / 6800.0; edge *= edge; float much = pow( d * thick / mix( 3600.0, 1050.0, uRain ), 1.25 ) + ( edge > 0.1 ? edge * edge * edge * exp( -b * 8.0 ) : 0.0 ); much = min( much, 8.0 ); // red goes at 0.82 of the pace and blue at 1.26, near enough, for the price of one
    vec3 o = mix( far * mix( 0.92, 0.80, smoothstep( 0.4, 1.0, uDusk ) ), c, exp( -much ) * vec3( 1.0 + much * ( 0.18 + 0.018 * much ), 1.0, 1.0 / ( 1.0 + much * ( 0.26 + 0.034 * much ) ) ) ); return o.r + o.g + o.b < 1.0e4 ? o : vec3( 0.0 ); }`
