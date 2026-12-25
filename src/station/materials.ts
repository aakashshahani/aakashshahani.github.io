import * as THREE from 'three'
import { Jobs, load } from './net'

/**
 * Materials lit by the baked light. Three's standard material is kept, with two changes to its
 * lighting: the surroundings only add reflections (the bake already holds the soft light), and
 * those reflections are bent to the room's walls and dimmed where the bake is dark.
 */

export interface Room {
  /** where the reflection picture was taken, and the box it is bent to */
  probe: THREE.Vector3
  min: THREE.Vector3
  max: THREE.Vector3
}

interface Options {
  room: Room
  mirror?: { value: THREE.Texture | null }
  mirrorSize?: { value: THREE.Vector2 }
  lm?: boolean
  /** small parts get few points in the bake and come out blotchy, so they take their light from
   * which way they face and how high they are, at this strength, with only a hint of the bake */
  even?: number
}

const LIGHT_SCALE = 2.5 // station/light.py

export function patch(mat: THREE.MeshStandardMaterial, { room, mirror, mirrorSize, lm = true, even }: Options) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uProbe: { value: room.probe }, uMin: { value: room.min }, uMax: { value: room.max } })
    if (mirror) Object.assign(s.uniforms, { uMirror: mirror, uMirrorSize: mirrorSize })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 wp_ = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix * wp_;
        #endif
        vWp = ( modelMatrix * wp_ ).xyz;`,
      )
    const env = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
      'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );',
      `vec3 a_ = ( uMax - vWp ) / reflectVec, b_ = ( uMin - vWp ) / reflectVec;
       vec3 f_ = max( a_, b_ );
       float t_ = max( min( min( f_.x, f_.y ), f_.z ), 0.0 );
       vec4 envMapColor = textureCubeUV( envMap, envMapRotation * normalize( vWp + reflectVec * t_ - uProbe ), roughness );`,
    )
    let maps = THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', lm ? '' : 'iblIrradiance += getIBLIrradiance( geometryNormal );')
    if (lm)
      maps = maps.replace(
        'radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );',
        `float lit_ = dot( lightMapIrradiance, vec3( 0.3333 ) );
         radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix( clamp( lit_ * 0.95, 0.03, 1.0 ), 1.0, 0.12 );`,
      )
    if (mirror)
      maps = maps.replace(
        /radiance \+= getIBLRadiance\( geometryViewDir, geometryNormal, material\.roughness \)[^;]*;/,
        `vec2 muv_ = gl_FragCoord.xy / uMirrorSize;
         muv_ += ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xy * 0.0;
         float lod_ = material.roughness * 7.5;
         vec3 m_ = vec3( 0.0 ); float w_ = 0.0;
         for ( int i = -2; i <= 2; i ++ ) {
           float k_ = 1.0 - abs( float( i ) ) * 0.28;
           m_ += textureLod( uMirror, vec2( 1.0 - muv_.x, muv_.y ) + vec2( 0.0, float( i ) * material.roughness * 0.045 ), lod_ ).rgb * k_;
           w_ += k_;
         }
         radiance += m_ / w_;`,
      )
    if (even)
      maps = maps.replace(
        'irradiance += lightMapIrradiance;',
        `vec3 up_ = inverseTransformDirection( geometryNormal, viewMatrix );
         vec3 even_ = vec3( 1.0, 0.955, 0.90 ) * ${even.toFixed(3)} * ( 0.66 + 0.34 * up_.y + 0.07 * up_.z ) * ( 0.52 + 0.48 * smoothstep( -0.05, 0.75, vWp.y ) );
         lightMapIrradiance = mix( even_, lightMapIrradiance, 0.1 );
         irradiance += lightMapIrradiance;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\nuniform vec3 uProbe, uMin, uMax;\n${mirror ? 'uniform sampler2D uMirror; uniform vec2 uMirrorSize;' : ''}`)
      .replace('#include <envmap_physical_pars_fragment>', env)
      .replace('#include <lights_fragment_maps>', maps)
  }
  mat.customProgramCacheKey = () => `station-${mirror ? 'mirror' : ''}-${lm}-${even ?? ''}`
  return mat
}

const coming = new Jobs()
/** A picture file as a texture, unpacked away from the main thread: a large one would hold up a frame. */
export function picture(url: string, flip = true) {
  const t = new THREE.Texture()
  t.flipY = false // done while unpacking
  coming.add(() => load(url).then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then((im) => { t.image = im; t.needsUpdate = true }).catch((err) => console.warn('a surface stays plain:', err)))
  return t
}
/** The same for the baked light, whose pictures are so large that even handing one to the graphics card
 * holds up a frame: it goes over a strip at a time. */
export const strips = new Map<THREE.Texture, ImageBitmap[]>()
function pour(url: string) {
  const t = new THREE.Texture()
  t.flipY = false
  t.source.dataReady = false // room for it first, the strips after
  coming.add(async () => {
    const b = await (await load(url)).blob()
    const all = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
    const n = Math.ceil(all.height / 256)
    const cut = await Promise.all(Array.from({ length: n }, (_, i) => createImageBitmap(all, 0, i * 256, all.width, Math.min(256, all.height - i * 256), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })))
    t.image = { width: all.width, height: all.height }
    all.close()
    t.needsUpdate = true
    strips.set(t, cut)
  })
  return t
}
/** Every picture asked for so far is here. */
export const pictures = () => coming.done()
const cache = new Map<string, THREE.Texture>()
export function tex(name: string, metres: number, srgb = false) {
  const key = `${name}@${metres}`
  let t = cache.get(key)
  if (!t) {
    t = picture(`/station/tex/${name}.webp`)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.setScalar(1 / metres)
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    cache.set(key, t)
  }
  return t
}

export function lightmap(name: string) {
  const t = pour(`/station/${name}_light.webp`)
  t.channel = 1
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export type MaterialSet = Record<string, THREE.Material> & { tile: THREE.MeshStandardMaterial; accent: THREE.MeshStandardMaterial }

export function materials(light: THREE.Texture, room: Room, mirror: { value: THREE.Texture | null }, mirrorSize: { value: THREE.Vector2 }): MaterialSet {
  const m = (p: THREE.MeshStandardMaterialParameters, o: Partial<Options> = {}) =>
    patch(new THREE.MeshStandardMaterial({ lightMap: light, lightMapIntensity: LIGHT_SCALE * Math.PI, ...p }), { room, ...o })
  // partly diffuse: brushed steel spreads the room's light, and the bake holds that part
  const steel = { metalness: 0.62, roughnessMap: tex('steel_r', 0.5), normalMap: tex('steel_n', 0.5), normalScale: new THREE.Vector2(0.1, 0.1) }
  const lamp = (c: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })
  return {
    floor: m({ map: tex('floor_c', 1.2, true), roughnessMap: tex('floor_r', 1.2), roughness: 1.15, color: '#d2c8bb' }, { mirror, mirrorSize }),
    tactile: m({ map: tex('tactile_c', 0.3, true), normalMap: tex('tactile_n', 0.3), color: '#e8b021', roughness: 0.75 }),
    guide: m({ map: tex('tactile_c', 0.3, true), normalMap: tex('tactile_n', 0.3), color: '#4b4c50', roughness: 0.7 }),
    arrows: m({ color: '#1d2433', roughness: 0.5 }),
    pole: m({ color: '#b81d28', roughness: 0.25 }),
    cabinet: m({ color: '#c9d0d6', roughness: 0.32 }),
    case: m({ color: '#e0a21a', roughness: 0.35 }),
    binBlue: m({ color: '#1f5fb0', roughness: 0.35 }),
    binYellow: m({ color: '#e3b21c', roughness: 0.35 }),
    binBrown: m({ color: '#7d4a2b', roughness: 0.35 }),
    flap: m({ color: '#c8242c', roughness: 0.3 }),
    lampCove: lamp('#ffe9cc', 5),
    mapGlow: lamp('#ffffff', 1.05),
    tile: m({ map: tex('tile_c', 0.6, true), normalMap: tex('tile_n', 0.6), roughnessMap: tex('tile_r', 0.6), roughness: 1.2, color: '#ffffff', normalScale: new THREE.Vector2(0.8, 0.8) }),
    steel: m({ ...steel, color: '#c9cbcc', roughness: 0.95 }),
    frame: m({ ...steel, color: '#b7babc', roughness: 1.05 }),
    ceiling: m({ color: '#d9d8d2', roughness: 0.42, metalness: 0 }),
    void: m({ color: '#0b0b0c', roughness: 1 }),
    concrete: m({ map: tex('concrete_c', 2, true), color: '#6d6a66', roughness: 0.95 }),
    rail: m({ color: '#8d857b', roughness: 0.35, metalness: 1 }),
    dark: m({ color: '#17181a', roughness: 0.35 }),
    white: m({ color: '#e6e5df', roughness: 0.38 }),
    body: m({ ...steel, color: '#cfd2d4', roughness: 0.85 }),
    accent: m({ color: '#ffffff', roughness: 0.3, lightMapIntensity: LIGHT_SCALE * Math.PI * 0.8 }),
    inner: m({ color: '#e4e3dc', roughness: 0.4 }),
    vinyl: m({ map: tex('vinyl_c', 0.6, true), color: '#a9aeb6', roughness: 0.42 }),
    seat: m({ ...steel, metalness: 0.35, color: '#d9dbdc', roughness: 0.8 }),
    handle: m({ color: '#e9e6dc', roughness: 0.3 }),
    rubber: m({ color: '#131415', roughness: 0.7 }),
    lamp: lamp('#fff1dc', 5),
    lampTrain: lamp('#eef6ff', 4.2),
    lampTunnel: lamp('#ffc27a', 3),
    adGlow: lamp('#ffffff', 1.1),
    screenGlow: lamp('#0d1116', 1),
  } as unknown as MaterialSet
}

/** Clear glass: adds only its reflections, so it costs one cheap pass and never hides what is behind. */
export function glass(room: Room) {
  const g = new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.04, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.4 })
  return patch(g, { room, lm: false })
}

/** The driver's end moves through the station, so it is lit by its surroundings and not by a bake. */
export function cabMaterials(room: Room, base: MaterialSet) {
  const m = (p: THREE.MeshStandardMaterialParameters) => patch(new THREE.MeshStandardMaterial(p), { room, lm: false })
  return {
    body: m({ color: '#c9ccce', roughness: 0.42, metalness: 0.45, envMapIntensity: 0.7 }),
    accent: m({ color: '#ffffff', roughness: 0.35, envMapIntensity: 0.7 }),
    dark: m({ color: '#0c0d0f', roughness: 0.12, envMapIntensity: 0.8 }),
    steel: m({ color: '#c9cbcc', roughness: 0.3, metalness: 0.9 }),
    lampTrain: new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9.2, 9) }),
    screenGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.3, 0.25) }),
    base,
  } as unknown as MaterialSet
}
