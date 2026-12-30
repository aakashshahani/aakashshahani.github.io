import * as THREE from 'three'
import type { Frame } from './things'
import type { Person } from '../people'
import { sky, DAYLIGHT, NOISE } from './where'

/** How one body becomes many people: the words for the graphics card that move it, give it a build and a face that lives,
 * and the same body again with fewer shapes for further off. */

/** which bone moves a point, and how far the head's own parts go. `aLive`: how much of them is there, eyes to the left, lids down, mouth open */
export const BONES = `
  attribute vec4 skinIndex, skinWeight, aStep, aFace, aLive; uniform highp sampler2D uBones; uniform mat4 uBind; uniform float uNape, uNeck, uUnit; uniform vec4 uParts, uBox; uniform vec3 uEyeL, uEyeR; flat varying float clear;
  mat4 bone_( float i, int f ) { int x = int( i + 0.5 ) * 3; vec4 a = texelFetch( uBones, ivec2( x, f ), 0 ), b = texelFetch( uBones, ivec2( x + 1, f ), 0 ), c = texelFetch( uBones, ivec2( x + 2, f ), 0 ); return transpose( mat4( a, b, c, vec4( 0.0, 0.0, 0.0, 1.0 ) ) ); }
  mat4 at_( int f ) { mat4 m = bone_( skinIndex.x, f ) * skinWeight.x; if ( skinWeight.y > 0.0 ) m += bone_( skinIndex.y, f ) * skinWeight.y; if ( skinWeight.z > 0.0 ) m += bone_( skinIndex.z, f ) * skinWeight.z; if ( skinWeight.w > 0.0 ) m += bone_( skinIndex.w, f ) * skinWeight.w; return m * uBind; }
  // from one moment to the next, where the two are not the same
  mat4 skin_() { mat4 m = at_( int( aStep.x + 0.5 ) ); if ( aStep.z > 0.0 ) m = m * ( 1.0 - aStep.z ) + at_( int( aStep.y + 0.5 ) ) * aStep.z; return m; }
  // the head turns on its own, and how much of that a point follows is in \`k\`
  // nought to a hundred and one steps down come on top of the turn, four apart, for whoever looks at what they hold
  float down_() { return floor( ( aStep.w + 2.0 ) * 0.25 ); }
  mat2 turn_( float k ) { float a = ( aStep.w - 4.0 * down_() ) * k, c = cos( a ), s = sin( a ); return mat2( c, - s, s, c ); }
  float of_( float b ) { return b < 0.0 ? 0.0 : dot( vec4( 1.0 ) - step( vec4( 0.5 ), abs( skinIndex - b ) ), skinWeight ); }
  // thin or stout: more or less of them round the middle, less at the arms and legs, a belly on some, and cheeks to go with it
  vec3 build_( vec3 p, vec3 n, float head_, float under ) {
    float b = aFace.y, y = ( p.y - uBox.x ) / uBox.y, x = ( p.x - uBox.z ) / uBox.y;
    float mid = smoothstep( 0.44, 0.52, y ) * ( 1.0 - smoothstep( 0.76, 0.83, y ) ) * ( 1.0 - 0.6 * smoothstep( 0.10, 0.13, abs( x ) ) ), low = smoothstep( 0.06, 0.16, y ) * ( 1.0 - smoothstep( 0.44, 0.52, y ) );
    vec2 c_ = vec2( p.x - uBox.z, p.z ); // the hem of a jacket is folded over: what faces inwards there has to go the same way as the cloth outside it, or its corners look out
    vec3 out_ = vec3( c_.x, 0.0, c_.y ) / max( length( c_ ), 0.02 * uUnit ), way = mix( n, out_, max( 1.0 - under, smoothstep( 0.45, 0.48, y ) ) * ( 1.0 - smoothstep( 0.54, 0.62, y ) ) );
    p += way * uUnit * b * ( mid * 0.019 + low * 0.010 ); if ( n.z > 0.0 ) p.z += n.z * uUnit * max( b, 0.0 ) * 0.045 * exp( - pow( ( y - 0.60 ) / 0.075, 2.0 ) ) * ( 1.0 - smoothstep( 0.07, 0.11, abs( x ) ) );
    p -= mix( n, out_, smoothstep( 0.45, 0.48, y ) ) * uUnit * under * 0.018 * smoothstep( 0.41, 0.47, y ) * ( 1.0 - smoothstep( 0.12, 0.15, abs( x ) ) ); // the waist of the trousers stays under what is worn over it, and so does the lining of a jacket
    p.x = mix( p.x, uBox.z + ( p.x - uBox.z ) * ( 1.0 + 0.035 * b ), head_ ); return p;
  }
  vec3 face_( vec3 p ) {
    float l = of_( uParts.x ), r = of_( uParts.y ), lid = of_( uParts.z ) + of_( uParts.w );
    if ( l + r > 0.5 ) { vec3 c = l > r ? uEyeL : uEyeR; float a = aLive.y, k = cos( a ), s = sin( a ); p.xz = c.xz + mat2( k, - s, s, k ) * ( p.xz - c.xz ); }
    p.y -= lid * aLive.z * 0.0090 * uUnit; p.z += lid * aLive.z * 0.0010 * uUnit; return p;
  }`

export interface Rig { bones: THREE.DataTexture; bind: THREE.Matrix4; nape: number; /** how high the neck is, in metres */ neck: number; unit: number; parts: THREE.Vector4; box: THREE.Vector4; eyes: [THREE.Vector3, THREE.Vector3]; jaw: number; base: THREE.Vector2 }
export const uniforms = (r: Rig): Record<string, THREE.IUniform> => ({ uBones: { value: r.bones }, uBind: { value: r.bind }, uNape: { value: r.nape }, uNeck: { value: r.neck }, uUnit: { value: r.unit }, uParts: { value: r.parts }, uBox: { value: r.box }, uEyeL: { value: r.eyes[0] }, uEyeR: { value: r.eyes[1] }, uJaw: { value: r.jaw } })

const named = (n: string) => 'Bip01_' + n.replace(/^([LR])(UpperArm|Hand|Finger|Forearm|Clavicle|Foot)/, '$1_$2')
const meshes = (p: Person) => { const l: THREE.SkinnedMesh[] = []; p.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) l.push(o) }); return l }
const kindOf = (m: THREE.Mesh) => (m.material as THREE.Material).name.split('_').pop()

/** Where things are on this body as it was modelled, in its own measure. */
export function measured(p: Person, bones: THREE.DataTexture, nape: number, cloth: [number, number], held: Frame['seat']) {
  const all = meshes(p), body = all.find((m) => kindOf(m) === 'body')!, head = all.find((m) => kindOf(m) === 'head')!, sk = head.skeleton, back = head.bindMatrix.clone().invert()
  const index = (n: string) => sk.bones.findIndex((b) => b.name === named(n)), at = (n: string) => { const i = index(n), v = new THREE.Vector3(); return i < 0 ? v : v.applyMatrix4(sk.boneInverses[i].clone().invert()).applyMatrix4(back) }
  const box = (body.material as THREE.Material).userData.box.value as THREE.Vector4
  // some are modelled in metres and some in centimetres
  const tall = box.y, unit = tall > 20 ? 100 : 1
  const rig: Rig = { bones, bind: head.bindMatrix.clone(), nape, neck: at('Head').y / unit, unit, parts: new THREE.Vector4(index('LEye'), index('REye'), index('LEyeBlinkTop'), index('REyeBlinkTop')), box: box.clone(), eyes: [at('LEye'), at('REye')], jaw: index('MJaw'), base: new THREE.Vector2(...cloth) }
  // from metres in front of them into the hand as it was modelled
  const own = back.clone().multiply(sk.boneInverses[index('RHand')].clone().invert()), seat = { phone: own.clone().multiply(held.phone), cup: own.clone().multiply(held.cup) }
  return { rig, body, head, all, frame: { at, index, unit, head, body, seat } as Frame }
}

const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
/** The colour under each point of a mesh, straight, as one looks it up on its sheet. */
function sampled(m: THREE.Mesh, size = 256) {
  const map = (m.material as THREE.MeshStandardMaterial).map!, c = document.createElement('canvas'); c.width = c.height = size
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(map.image as CanvasImageSource, 0, 0, size, size); const d = x.getImageData(0, 0, size, size).data, uv = m.geometry.getAttribute('uv'), out = new Float32Array(uv.count * 3)
  const w = (v: number) => Math.min(size - 1, Math.max(0, Math.floor((((v % 1) + 1) % 1) * size)))
  for (let i = 0; i < uv.count; i++) { const k = (w(uv.getY(i)) * size + w(uv.getX(i))) * 4; for (let j = 0; j < 3; j++) out[i * 3 + j] = LIN[d[k + j]] }
  return out
}
const grey = (c: ArrayLike<number>, i: number) => c[i * 3] * 0.3 + c[i * 3 + 1] * 0.59 + c[i * 3 + 2] * 0.11
/** Bare skin on the sheet of the body, by its colour, as the shader has it. */
export function flesh(r: number, g: number, b: number) { const s = (a: number, e: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (e - a))); return t * t * (3 - 2 * t) }, most = Math.max(r, 0.001), hue = (g - b) / Math.max(r - b, 0.001), deep = 0.55 - 0.13 * s(0.2, 0.4, r); return g > r ? 0 : s(deep, deep + 0.08, (most - Math.min(g, b)) / most) * s(0.14, 0.21, hue) * (1 - s(0.5, 0.62, hue)) * s(0.02, 0.05, r) }

/** What each point is made of, for the smallest version. */
export const painted = (k: ReturnType<typeof measured>) => new Map(k.all.map((m) => [m, sampled(m)]))

/** The same body with fewer shapes. `far`: all of it in one piece, its colours on its points, and no pictures to look up. */
export async function fewer(k: ReturnType<typeof measured>, paint: Map<THREE.SkinnedMesh, Float32Array>) {
  // @ts-expect-error it comes without types
  const { MeshoptSimplifier: M } = await import('three/examples/jsm/libs/meshopt_simplifier.module.js'); await M.ready
  const less = (m: THREE.SkinnedMesh, part: number, err: number) => {
    const p = m.geometry.getAttribute('position'), at = new Float32Array(p.count * 3), all = Uint32Array.from(m.geometry.index!.array); for (let i = 0; i < p.count; i++) at.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
    return (M.simplify(all, at, 3, Math.floor((all.length * part) / 3) * 3, err, ['Permissive', 'Prune']) as [Uint32Array, number])[0]
  }
  const mid = new Map(k.all.map((m) => [m, less(m, kindOf(m) === 'opacity' ? 1 : 0.34, 0.012)]))
  const pos: number[] = [], nor: number[] = [], col: number[] = [], si: number[] = [], sw: number[] = [], pnt: number[] = [], idx: number[] = []
  for (const m of k.all) {
    const was = new Map<number, number>(), g = m.geometry, a = (n: string) => g.getAttribute(n), [p, n, c, i_, w] = [a('position'), a('normal'), a('color'), a('skinIndex'), a('skinWeight')], own = paint.get(m)!, kind = kindOf(m)
    for (const i of less(m, kind === 'opacity' ? 0.3 : kind === 'head' ? 0.09 : 0.11, 0.05)) {
      let j = was.get(i)
      if (j === undefined) {
        j = pos.length / 3; was.set(i, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.getX(i), c.getY(i), c.getZ(i))
        for (let q = 0; q < 4; q++) { si.push(i_.getComponent(i, q)); sw.push(w.getComponent(i, q)) }
        const [r, gg, b] = [own[i * 3], own[i * 3 + 1], own[i * 3 + 2]], y = (p.getY(i) - k.rig.box.x) / k.rig.box.y, much = grey(own, i) / (c.getY(i) > 0.5 ? k.rig.base.x : k.rig.base.y)
        const keep = kind === 'body' ? Math.max(flesh(r, gg, b), y < 0.055 ? 1 : 0, much > 3 && grey(own, i) > 0.15 ? 1 : 0) : 1
        pnt.push(r, gg, b, keep)
      }
      idx.push(j)
    }
  }
  const far = new THREE.BufferGeometry(), f = (l: number[], n: number) => new THREE.Float32BufferAttribute(l, n)
  far.setAttribute('position', f(pos, 3)); far.setAttribute('normal', f(nor, 3)); far.setAttribute('color', f(col, 3)); far.setAttribute('skinIndex', f(si, 4)); far.setAttribute('skinWeight', f(sw, 4)); far.setAttribute('paint', f(pnt, 4)); far.setIndex(idx)
  return { mid, far }
}

const MOVED = (k: string, more = '') => ({
  normal: `#include <beginnormal_vertex>\n mat4 sk_ = skin_(); clear = aLive.x; vec3 as_ = objectNormal; objectNormal = mat3( sk_ ) * objectNormal; float follow_ = ${k}; mat2 look_ = turn_( follow_ ); float nod_ = down_() * 0.01 * follow_; mat2 bow_ = mat2( cos( nod_ ), sin( nod_ ), - sin( nod_ ), cos( nod_ ) ); objectNormal.yz = bow_ * objectNormal.yz; objectNormal.xz = look_ * objectNormal.xz;`,
  place: `${more} transformed.yz = bow_ * ( transformed.yz - vec2( uNeck, uNape ) ) + vec2( uNeck, uNape ); transformed.xz = look_ * ( transformed.xz - vec2( 0.0, uNape ) ) + vec2( 0.0, uNape );\n#include <project_vertex>`,
})
/** The full body's own shaders, told where each of its many is. */
export function many(s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }, rig: Rig) {
  for (const n of ['dye', 'clear', 'legs', 'face']) delete s.uniforms[n]
  Object.assign(s.uniforms, uniforms(rig)); const m = MOVED('color.b', 'if ( uHead > 0.5 ) { transformed = face_( transformed ); transformed.y -= of_( uJaw ) * aLive.w * 0.0040 * uUnit; } transformed = ( sk_ * vec4( build_( transformed, as_, color.b, 1.0 - color.g ), 1.0 ) ).xyz;')
  s.uniforms.uHead = s.uniforms.head
  s.vertexShader = `uniform float uHead, uJaw; attribute vec4 aDye, aLegs; flat varying vec4 dye, legs, face; ${BONES}\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `${m.normal} dye = aDye; legs = aLegs; face = aFace;`).replace('#include <project_vertex>', m.place)
  s.fragmentShader = s.fragmentShader.replace('uniform float clear, head', 'flat varying float clear; uniform float head').replace('uniform vec4 dye; uniform vec4 legs, face;', 'flat varying vec4 dye, legs, face;')
}
const FADE = '#include <clipping_planes_fragment>\n if ( clear < 0.99 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= clear ) discard;'
/** Somebody across the street. */
export function distant(rig: Rig) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, vertexColors: true })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms(rig), { base: { value: rig.base } }); const v = MOVED('color.b', 'transformed = ( sk_ * vec4( build_( transformed, as_, color.b, 1.0 - color.g ), 1.0 ) ).xyz;')
    s.vertexShader = `attribute vec4 aDye, aLegs, paint; varying vec4 paint_; flat varying vec4 dye, legs, face; ${BONES}\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `${v.normal} dye = aDye; legs = aLegs; face = aFace; paint_ = paint;`).replace('#include <project_vertex>', v.place)
    s.fragmentShader = 'varying vec4 paint_; flat varying vec4 dye, legs, face; flat varying float clear; uniform vec2 base;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', FADE).replace('#include <color_fragment>', `float up_ = step( 0.5, vColor.g ), g_ = dot( paint_.rgb, vec3( 0.3, 0.59, 0.11 ) ), seen = clamp( vColor.r, 0.05, 1.0 );
      vec3 one = ( up_ > 0.5 ? dye.rgb : legs.rgb ) * pow( clamp( g_ / ( up_ > 0.5 ? base.x : base.y ), 0.12, 1.7 ), 0.72 ), own = paint_.rgb; float tone = dot( own, vec3( 0.3, 0.59, 0.11 ) );
      if ( vColor.b > 0.5 && dye.w > 0.0 ) own *= mix( vec3( 1.0 ), 1.0 + vec3( 1.1, 0.4, 0.05 ) * dye.w, 1.0 - smoothstep( 0.03, 0.1, tone ) ); own *= 1.0 + vec3( -0.10, -0.17, -0.22 ) * face.z * step( 0.1, tone );
      diffuseColor.rgb = mix( one, own, paint_.a ) * seen;`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectSpecular *= seen * 0.5;')
  }
  m.customProgramCacheKey = () => 'distant'; return m
}
/** What they carry and wear besides. `aThing`: which parts are theirs, and the colour of the bag. */
export function belongings(rig: Rig) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms(rig)); const v = MOVED('bit < 1.5 ? 1.0 : 0.0', 'transformed = anchor.w > 0.5 ? ( sk_ * vec4( anchor.xyz, 1.0 ) ).xyz + transformed / uUnit : ( sk_ * vec4( bit == 64.0 || bit == 128.0 ? transformed : build_( transformed, as_, follow_, 0.0 ), 1.0 ) ).xyz; if ( mod( floor( aThing.x / bit ), 2.0 ) < 0.5 ) transformed = vec3( 0.0, -9.0, 0.0 );')
    s.vertexShader = `attribute vec4 paint, anchor, aThing; attribute float bit; varying vec4 paint_; flat varying vec3 tint_; flat varying float seed_; ${BONES}\n` + s.vertexShader.replace('#include <beginnormal_vertex>', v.normal.replace('objectNormal = mat3( sk_ ) * objectNormal;', 'if ( anchor.w < 0.5 ) objectNormal = mat3( sk_ ) * objectNormal;') + ' paint_ = paint; tint_ = aThing.yzw; seed_ = aFace.x;').replace('#include <project_vertex>', v.place)
    s.fragmentShader = 'varying vec4 paint_; flat varying vec3 tint_; flat varying float seed_; flat varying float clear;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', FADE).replace('#include <color_fragment>', `
      float k_ = floor( paint_.a + 0.5 ), d_ = fract( seed_ * 7.3 ); vec3 c_ = paint_.rgb;
      if ( k_ == 1.0 ) c_ *= tint_;
      else if ( k_ == 3.0 ) c_ = d_ < 0.3 ? vec3( 0.42, 0.27, 0.15 ) : d_ < 0.55 ? vec3( 0.72, 0.70, 0.66 ) : d_ < 0.7 ? vec3( 0.03 ) : d_ < 0.85 ? vec3( 0.36, 0.03, 0.03 ) : vec3( 0.42, 0.50, 0.42 );
      else if ( k_ == 5.0 ) c_ = d_ < 0.6 ? vec3( 0.012, 0.013, 0.016 ) : d_ < 0.8 ? vec3( 0.015, 0.025, 0.065 ) : vec3( 0.13, 0.015, 0.02 ); diffuseColor.rgb = c_;`)
      .replace('#include <emissivemap_fragment>', 'if ( k_ == 4.0 ) { diffuseColor.rgb = vec3( 0.0 ); totalEmissiveRadiance = c_ * 0.55; }')
  }
  m.customProgramCacheKey = () => 'belongings'; return m
}

/** Shadows on the pavement: one flat sheet each, with a person drawn on it, laid away from the sun as long as the sun is low;
 * after dark short and soft, away from the nearest light. `aWho`: how far through the step, how far the legs go, how much of them is there, facing where. */
export function shadows(most: number) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 7).translate(0, 0.5, 0), who = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4), at = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4)
  g.setAttribute('aWho', who); g.setAttribute('aAt', at)
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: { ...sky }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: `attribute vec4 aWho, aAt; varying vec3 q; varying float much; flat varying vec3 way; ${NOISE} ${DAYLIGHT.replaceAll('gl_FragCoord.xy', 'p.xz')}
      void main() {
        vec3 o = aAt.xyz; float day = 1.0 - smoothstep( 0.25, 0.44, uDusk ), tall = 1.78 * aAt.w; vec2 d = - normalize( uSun.xz ); float far = tall * length( uSun.xz ) / uSun.y;
        if ( day <= 0.0 ) { // after dark: away from where the light is
          vec3 u = vec3( 0.0, 1.0, 0.0 ), e = vec3( 0.3, 0.59, 0.11 ); vec2 a = vec2( dot( lamps( o + vec3( 2.6, 1.0, 0.0 ), u ) - lamps( o + vec3( -2.6, 1.0, 0.0 ), u ), e ), dot( lamps( o + vec3( 0.0, 1.0, 2.6 ), u ) - lamps( o + vec3( 0.0, 1.0, -2.6 ), u ), e ) );
          float l = length( a ), all = dot( lamps( o + u, u ), e ) * 2.0 + 0.02; d = l > 1e-4 ? - a / l : vec2( 1.0, 0.0 ); far = 1.9; much = 0.42 * smoothstep( 0.05, 0.5, l / all );
        } else much = 0.60 * day * ( 1.0 - uRain );
        float wide = 1.15; vec2 side = vec2( - d.y, d.x ); vec3 w = o + vec3( d.x, 0.0, d.y ) * ( position.y * far * 1.06 - 0.12 ) + vec3( side.x, 0.0, side.y ) * position.x * wide; w.y += 0.012;
        if ( day > 0.0 ) much *= sunny( w, vec3( 0.0, 1.0, 0.0 ) );
        much *= aWho.z; q = vec3( position.x * wide, ( position.y * far * 1.06 - 0.12 ) / far * 1.78, day > 0.0 ? 1.0 : 2.2 ); way = vec3( aWho.xy, sin( aWho.w - atan( d.x, d.y ) ) ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
      }`,
    fragmentShader: `varying vec3 q; varying float much; flat varying vec3 way;
      float limb( vec2 p, vec2 a, vec2 b, float r ) { vec2 u = p - a, v = b - a; return length( u - v * clamp( dot( u, v ) / dot( v, v ), 0.0, 1.0 ) ) - r; }
      void main() {
        if ( much < 0.01 ) discard; vec2 p = q.xy; float go = sin( way.x * 6.2832 ) * way.y * way.z, front = sqrt( 1.0 - way.z * way.z ), hip = 0.045 + 0.05 * front, wide = mix( 0.115, 0.185, front );
        float d = min( limb( p, vec2( hip, 0.88 ), vec2( hip * 0.8 + go * 0.30, 0.02 ), 0.062 ), limb( p, vec2( - hip, 0.88 ), vec2( - hip * 0.8 - go * 0.30, 0.02 ), 0.062 ) );
        d = min( d, limb( p, vec2( 0.0, 0.95 ), vec2( 0.0, 1.33 ), wide * 0.86 ) ); d = min( d, limb( p, vec2( 0.0, 1.5 ), vec2( 0.0, 1.62 ), 0.088 ) );
        d = min( d, min( limb( p, vec2( wide, 1.38 ), vec2( wide * 1.18 - go * 0.22, 0.85 ), 0.042 ), limb( p, vec2( - wide, 1.38 ), vec2( - wide * 1.18 + go * 0.22, 0.85 ), 0.042 ) ) );
        float soft = ( 0.018 + 0.060 * clamp( p.y, 0.0, 1.8 ) ) * q.z; gl_FragColor = vec4( 0.0, 0.0, 0.0, much * smoothstep( soft, - soft, d ) * ( 1.0 - 0.45 * clamp( p.y / 1.8, 0.0, 1.0 ) ) * smoothstep( -0.10, 0.02, p.y ) );
      }` }), most)
  m.frustumCulled = false; m.renderOrder = 2; m.count = 0; const I = new THREE.Matrix4(); for (let i = 0; i < most; i++) m.setMatrixAt(i, I)
  return { mesh: m, most, put(i: number, x: number, y: number, z: number, tall: number, step: number, go: number, there: number, face: number) { at.setXYZW(i, x, y, z, tall); who.setXYZW(i, step, go, there, face) }, end(n: number) { m.count = n; m.visible = n > 0; at.needsUpdate = who.needsUpdate = true } }
}
