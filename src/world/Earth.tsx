import { useMemo } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { nearStation } from './rig'
import * as THREE from 'three'

/**
 * The planet. One shader blends NASA's daytime Earth and its night lights along the real
 * terminator (sunDir is where the sun is overhead right now), adds a sun glint on water
 * only, a warm band at dusk, and a thin blue limb. A second, slightly larger sphere drawn
 * from the inside gives the atmosphere its glow against space.
 */

const earthVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

const earthFrag = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform sampler2D waterMap;
  uniform vec3 sunDir;
  uniform float lightsBoost;
  uniform float dim;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorld;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(cameraPosition - vWorld);
    float d = dot(n, sunDir);
    float dayMix = smoothstep(-0.10, 0.20, d);

    vec3 day = texture2D(dayMap, vUv).rgb;
    vec3 lights = texture2D(nightMap, vUv).rgb;
    float water = texture2D(waterMap, vUv).r;

    // daylight: soft wrap so the terminator is not a hard line
    vec3 lit = day * (0.08 + 1.05 * clamp(d * 0.9 + 0.1, 0.0, 1.0));
    // sun glint on oceans
    vec3 h = normalize(sunDir + v);
    float spec = pow(max(dot(n, h), 0.0), 1400.0) * water * smoothstep(0.0, 0.15, d);
    lit += spec * vec3(1.0, 0.93, 0.8) * 0.4;

    // night: city lights in sodium amber, a whisper of the land underneath
    float lum = dot(lights, vec3(0.299, 0.587, 0.114));
    vec3 city = vec3(1.0, 0.74, 0.42) * pow(lum, 1.15) * lightsBoost;
    // faint moonlit land so coastlines still read on the night side
    vec3 night = city + day * vec3(0.035, 0.045, 0.075);

    vec3 col = mix(night, lit, dayMix);
    // dusk band
    float dusk = smoothstep(-0.18, 0.0, d) * (1.0 - smoothstep(0.0, 0.22, d));
    col += dusk * vec3(0.95, 0.42, 0.18) * 0.035;
    // limb
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.5);
    col += rim * vec3(0.35, 0.6, 1.0) * (0.12 + 0.45 * dayMix);
    gl_FragColor = vec4(col * (1.0 - dim), 1.0);
  }
`

const atmoVert = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

const atmoFrag = /* glsl */ `
  uniform vec3 sunDir;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(cameraPosition - vWorld);
    // back faces of a shell 8% larger than the planet: only the thin ring outside the
    // planet's disc survives the depth test. -dot(n, v) runs from 0 at the shell's edge to
    // about 0.38 where the ring meets the planet, so glow is brightest at the planet's limb.
    float edge = pow(clamp(-dot(n, v) / 0.38, 0.0, 1.0), 2.2);
    float sunSide = smoothstep(-0.35, 0.45, dot(n, sunDir));
    vec3 col = mix(vec3(0.08, 0.16, 0.42), vec3(0.32, 0.62, 1.0), sunSide);
    gl_FragColor = vec4(col, edge * (0.25 + 0.75 * sunSide));
  }
`

export function Earth({ sunDir, small }: { sunDir: THREE.Vector3; small: boolean }) {
  const size = small ? 2048 : 4096
  const [day, night, water] = useLoader(THREE.TextureLoader, [
    `/world/day-${size}.webp`,
    `/world/night-${size}.webp`,
    `/world/water-${size}.webp`,
  ])
  const earthMat = useMemo(() => {
    for (const t of [day, night]) t.colorSpace = THREE.SRGBColorSpace
    for (const t of [day, night, water]) t.anisotropy = 8
    return new THREE.ShaderMaterial({
      vertexShader: earthVert,
      fragmentShader: earthFrag,
      uniforms: { dayMap: { value: day }, nightMap: { value: night }, waterMap: { value: water }, sunDir: { value: sunDir }, lightsBoost: { value: 3.2 }, dim: { value: 0 } },
    })
  }, [day, night, water, sunDir])
  const atmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: atmoVert,
        fragmentShader: atmoFrag,
        uniforms: { sunDir: { value: sunDir } },
        side: THREE.BackSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [sunDir],
  )
  // the planet goes dark for the close-up over New York, where its photo would be a blur
  useFrame(() => { earthMat.uniforms.dim.value = 0.88 * nearStation(['nyc-in', 'nyc'], 0.9) })
  return (
    <group>
      {/* textures are equirectangular with Greenwich in the middle; this turn lines them up with latLng() */}
      <mesh material={earthMat} rotation={[0, -Math.PI / 2, 0]}>
        <sphereGeometry args={[1, small ? 96 : 160, small ? 64 : 112]} />
      </mesh>
      <mesh material={atmoMat} scale={1.08}>
        <sphereGeometry args={[1, 64, 48]} />
      </mesh>
    </group>
  )
}
