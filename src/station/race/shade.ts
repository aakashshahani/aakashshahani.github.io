import * as THREE from 'three'

/** What the night, the rain and the lamps do to everything on the circuit. One set of numbers, shared by every material here. */
export const night = {
  t: { value: 0 },
  uMirror: { value: null as THREE.Texture | null },
  /** how high the mirror lies: the road where the car is */
  uLevel: { value: 0 },
  /** the visitor's lamps: where from, which way, how bright */
  uMe: { value: new THREE.Vector3() }, uWay: { value: new THREE.Vector3(1, 0, 0) }, uBeam: { value: 1 },
  /** the air rushing past, for the rain: how it falls as seen from the camera, metres a second */
  uFall: { value: new THREE.Vector3(0, -9, 0) },
  /** the way the camera looks, held level: the mirror does not lean when the camera does */
  uFlat: { value: new THREE.Matrix4() },
  /** 1 under a roof */
  uDry: { value: 0 },
}
export const LAMP = 34, HEAD = 8.6
export const NOISE = `
  float h1( float p ) { p = fract( p * 0.1031 ); p *= p + 33.33; return fract( p * ( p + p ) ); }
  float h2( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  float ns( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + vec2( 1.0 ) ), f.x ), f.y ); }`
/** haze(direction): low cloud lit by the city. air(colour, place): how much of it lies in between */
export const AIR = `uniform float t, uLevel, uBeam, uDry; uniform vec3 uMe, uWay; float rel = 1.0; ${NOISE}
  vec3 haze( vec3 d ) {
    float y = max( d.y, 0.0 ), side = 0.5 + 0.5 * dot( normalize( d.xz + 1e-4 ), vec2( -0.75, 0.66 ) );
    vec3 low = mix( vec3( 0.040, 0.046, 0.074 ), vec3( 0.115, 0.064, 0.080 ), side );
    return mix( low, vec3( 0.013, 0.015, 0.027 ), smoothstep( 0.0, 0.55, y ) );
  }
  vec3 air( vec3 c, vec3 w ) { vec3 d = w - cameraPosition; float l = length( d ); return mix( haze( d / l ) * 0.92, clamp( c, 0.0, 40.0 ), exp( -l * 0.00125 - l * l * 1.1e-7 ) ); }
  // whoever is right in front of the camera thins out, so that nobody hides the road
  void melt( vec3 w ) { float d = distance( w, cameraPosition ); if ( d < 4.2 && h2( floor( gl_FragCoord.xy ) ) > smoothstep( 1.6, 4.2, d ) ) discard; }
  // the visitor's headlamps
  float beam( vec3 w ) {
    vec3 d = w - uMe; float f = dot( d.xz, uWay.xz ), s = dot( d.xz, vec2( -uWay.z, uWay.x ) ), wide = 1.1 + f * 0.24;
    return uBeam * smoothstep( 0.2, 7.0, f ) * exp( -s * s / ( wide * wide ) ) * ( 1.35 * exp( -f / 15.0 ) + 0.5 * exp( -f / 46.0 ) ) * smoothstep( 3.5, 0.6, d.y );
  }`
/** wet(place, eye, normal, how far what it mirrors is, how blurred): what the mirror shows there. The mirror is taken at one height only; a road that
 * climbs still gets the right piece of it, because the thing mirrored is looked up and not the spot on the road. */
export const WET = `uniform sampler2D uMirror; uniform mat4 projectionMatrix, uFlat;
  vec3 wet( vec3 w, vec3 r, float far, float lod ) {
    vec3 q = w + r * far; q.y = 2.0 * uLevel - q.y; vec4 p = projectionMatrix * uFlat * vec4( q, 1.0 ); vec2 v = p.xy / max( p.w, 0.01 ) * 0.5 + 0.5; v.x = 1.0 - v.x;
    float inside = smoothstep( -0.02, 0.05, v.y ) * smoothstep( 1.04, 0.94, v.y ) * smoothstep( -0.06, 0.02, v.x ) * smoothstep( 1.06, 0.98, v.x ); v = clamp( v, 0.004, 0.996 );
    float d = 0.012 * exp2( lod - 2.0 );
    vec3 c = textureLod( uMirror, v, lod ).rgb * 0.34; float e = d * 1.5; // rough water draws every light out downwards
    for ( float k = -2.0; k <= 2.0; k ++ ) if ( k != 0.0 ) c += textureLod( uMirror, clamp( v + vec2( 0.0, k * e ), 0.004, 0.996 ), lod * 0.85 + 0.4 ).rgb * ( abs( k ) < 1.5 ? 0.21 : 0.12 );
    return mix( haze( vec3( r.x, abs( r.y ), r.z ) ), min( c, vec3( 6.0 ) ), inside );
  }`
/** lamps(along the road in metres, across it, half its width, height over it): the street lamps' light on something flat */
export const LAMPS = `
  vec3 lamps( float s, float d, float wide, float h ) {
    float j = floor( s / ${LAMP}.0 + 0.5 ), sum = 0.0;
    for ( float k = -1.0; k <= 1.0; k ++ ) { float n = j + k, side = mod( n, 2.0 ) < 0.5 ? 1.0 : -1.0, a = s - n * ${LAMP}.0, b = d - side * ( wide - 2.4 ), y = ${HEAD.toFixed(1)} - h, r = a * a + b * b + y * y; sum += y * y * y / ( r * r ) ; }
    return vec3( 1.0, 0.60, 0.27 ) * sum * 5.2;
  }`
export const VIEW = 'gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );'
/** Light laid over the picture, and something half see-through: neither touches the alpha, which says how near the solid thing behind is (see glass.ts). */
export const ADD: Partial<THREE.ShaderMaterialParameters> = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }
export const OVER: Partial<THREE.ShaderMaterialParameters> = { ...ADD, blendDst: THREE.OneMinusSrcAlphaFactor }
/** Whatever is solid writes how near it is, one over the metres: gl_FragCoord.w is just that. `rel` makes it less for what keeps pace with the camera. */
export const paint = (o: { vertex: string; fragment: string; uniforms?: Record<string, THREE.IUniform>; more?: Partial<THREE.ShaderMaterialParameters> }) =>
  new THREE.ShaderMaterial({ uniforms: { ...night, ...o.uniforms }, vertexShader: o.vertex, fragmentShader: `${AIR} ${o.fragment.replace('void main()', 'void solid()')}\n void main() { solid(); ${o.more?.transparent ? 'gl_FragColor = clamp( gl_FragColor, 0.0, 24.0 ); if ( ! ( gl_FragColor.r + gl_FragColor.g + gl_FragColor.b + gl_FragColor.a < 200.0 ) ) gl_FragColor = vec4( 0.0 ); }' : ` if ( ! ( gl_FragColor.r + gl_FragColor.g + gl_FragColor.b < 200.0 ) ) gl_FragColor.rgb = vec3( 0.0 ); gl_FragColor.a = gl_FragCoord.w * rel; }`}`, ...o.more })
