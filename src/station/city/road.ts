import * as THREE from 'three'

/** What is painted on the roads and how worn they are (station/city/paint.py): the west half above, the east half below. */
export const ROAD = { x: -340, z: -101, w: 720, d: 161 }

export const roads = { uRoad: { value: null as THREE.Texture | null }, uRoads: { value: 0 } }

/** Goes into the shader of the ground. Until the picture is here, `known` is 0 and the photograph has to do. */
export const ROAD_GLSL = `
  uniform sampler2D uRoad; uniform float uRoads;
  // r: how far inside the paint, in metres; g: how yellow; b: how worn, 1 is plain; a: is it known here
  vec4 painted( vec2 p, float dist ) {
    vec2 q = p - vec2( ${ROAD.x}.0, ${ROAD.z}.0 ), dx = dFdx( p ) / vec2( ${ROAD.w / 2}.0, ${ROAD.d * 2}.0 ), dy = dFdy( p ) / vec2( ${ROAD.w / 2}.0, ${ROAD.d * 2}.0 );
    if ( uRoads < 0.5 || q.x < 0.0 || q.y < 0.3 || q.x > ${ROAD.w}.0 || q.y > ${ROAD.d}.0 - 0.3 ) return vec4( -1.0, 0.0, 1.0, 0.0 );
    float east = step( ${ROAD.w / 2}.0, q.x ); vec3 v = textureGrad( uRoad, vec2( q.x - east * ${ROAD.w / 2}.0, q.y + east * ${ROAD.d}.0 ) / vec2( ${ROAD.w / 2}.0, ${ROAD.d * 2}.0 ), dx, dy ).rgb;
    return vec4( ( v.r - 0.5 ) * 0.5, v.g, v.b * 2.0, smoothstep( 0.3, 4.0, min( q.y, ${ROAD.d}.0 - q.y ) ) );
  }`
