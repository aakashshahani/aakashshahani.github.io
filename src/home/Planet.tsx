import { useEffect, useRef, type RefObject } from 'react'
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion'
import { FILM } from './stops'

/**
 * The globe on the front page: a sphere worked out per pixel by one small shader, coloured like a printed map from
 * NASA's picture of the Earth. It turns to the place that is on, can be turned by hand, and draws only while it moves.
 * Until it is ready, and in a browser without WebGL, the still picture under it stays (globe.webp, the first stop).
 */
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D map; uniform vec2 size, at; uniform float wide; out vec4 color;
float line(float deg, float width) { float f = abs(fract(deg / 15.0 + 0.5) - 0.5) * 15.0; return 1.0 - smoothstep(0.0, width, f); }
void main() {
  float R = size.x * 0.488; vec2 p = (gl_FragCoord.xy - size * 0.5) / R; float r = length(p), edge = clamp((1.0 - r) * R + 0.5, 0.0, 1.0);
  if (edge <= 0.0) { color = vec4(0.0); return; }
  float z = sqrt(max(0.0, 1.0 - r * r)), sa = sin(at.x), ca = cos(at.x);
  // from the screen to the globe: tipped by the latitude, then turned by the longitude in the middle
  float y = p.y * ca + z * sa, f = z * ca - p.y * sa, lat = asin(clamp(y, -1.0, 1.0)), lng = at.y + atan(p.x, f), k = 57.29578;
  float lod = log2(max(1.0, wide / (6.2831853 * R * max(z, 0.12))));
  float v = textureLod(map, vec2(lng / 6.2831853 + 0.5, 0.5 - lat / 3.1415927), lod).r;
  float land = smoothstep(0.12, 0.26, v), high = clamp((v - 0.35) / 0.65, 0.0, 1.0);
  vec3 sea = vec3(0.855, 0.918, 0.902), ground = mix(vec3(0.055, 0.365, 0.290), vec3(0.560, 0.735, 0.655), pow(high, 1.15));
  ground = mix(ground, vec3(0.965, 0.98, 0.975), smoothstep(0.86, 0.99, high));
  float px = k / R * 1.15, grid = max(line(lat * k, px / max(z, 0.2)), line(lng * k, px / max(cos(lat) * z, 0.05)) * step(abs(lat * k), 75.1));
  vec3 c = mix(mix(sea, vec3(0.62, 0.755, 0.715), grid * 0.55), mix(ground, vec3(1.0), grid * 0.10), land);
  float light = dot(vec3(p, z), normalize(vec3(-0.45, 0.6, 0.75)));
  c *= mix(vec3(0.80, 0.885, 0.855), vec3(1.035), smoothstep(-0.25, 0.85, light)); c = mix(c, vec3(0.80, 0.875, 0.85), pow(1.0 - z, 3.0) * 0.6);
  color = vec4(min(c, 1.0) * edge, edge);
}`
const VERT = `#version 300 es
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; gl_Position = vec4(p, 0.0, 1.0); }`
const RAD = Math.PI / 180
/** The middle of the picture when a stop is on: the place sits up and to the left of it, clear of the film. */
const middle = (i: number): [number, number] => [(FILM[i].lat - 13) * RAD, (FILM[i].lng + 17) * RAD]

export default function Planet({ at, pin }: { at: number; pin: RefObject<HTMLDivElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null), go = useRef<(i: number) => void>(() => {}), stop = useRef(at)
  const reduced = usePrefersReducedMotion(), still = useRef(reduced)
  useEffect(() => { still.current = reduced }, [reduced])
  useEffect(() => { stop.current = at; go.current(at) }, [at])
  useEffect(() => {
    const c = canvas.current!, gl = c.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true })
    if (!gl) return
    const part = (kind: number, text: string) => { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); return s }
    const prog = gl.createProgram()!
    gl.attachShader(prog, part(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, part(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(prog)); return }
    gl.useProgram(prog)
    const U = (n: string) => gl.getUniformLocation(prog, n), uSize = U('size'), uAt = U('at'), uWide = U('wide')
    const now = middle(stop.current), hand = [0, 0] // where it looks, and how far a hand has turned it from there
    let from = [...now], to = [...now], began = -1, raf = 0, ready = false, held = false, gone = false
    const draw = () => {
      const lat = Math.max(-1.35, Math.min(1.35, now[0] + hand[0])), lng = now[1] + hand[1]
      gl.viewport(0, 0, c.width, c.height); gl.uniform2f(uSize, c.width, c.height); gl.uniform2f(uAt, lat, lng); gl.drawArrays(gl.TRIANGLES, 0, 3)
      const s = FILM[stop.current], a = s.lat * RAD, d = s.lng * RAD - lng, el = pin.current
      if (!el) return
      const x = Math.cos(a) * Math.sin(d), y = Math.sin(a) * Math.cos(lat) - Math.cos(a) * Math.cos(d) * Math.sin(lat), z = Math.sin(a) * Math.sin(lat) + Math.cos(a) * Math.cos(d) * Math.cos(lat)
      el.style.transform = `translate(${c.clientWidth * (0.5 + x * 0.488)}px, ${c.clientHeight * (0.5 - y * 0.488)}px)`
      el.style.opacity = String(Math.max(0, Math.min(1, (z - 0.12) * 6)))
    }
    const tick = (t: number) => {
      raf = 0
      if (began < 0) began = t
      const k = still.current ? 1 : Math.min(1, (t - began) / 1500), e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2
      now[0] = from[0] + (to[0] - from[0]) * e; now[1] = from[1] + (to[1] - from[1]) * e
      if (!held) { hand[0] *= 0.93; hand[1] *= 0.93; if (Math.abs(hand[0]) + Math.abs(hand[1]) < 0.0008) hand[0] = hand[1] = 0 }
      draw()
      if (k < 1 || (!held && hand[0] + hand[1] !== 0)) wake()
    }
    const wake = () => { if (!raf && ready && !gone) raf = requestAnimationFrame(tick) }
    go.current = (i) => {
      from = [...now]; to = middle(i); began = -1
      to[1] = from[1] + ((((to[1] - from[1]) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI // the short way round
      wake()
    }
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), n = Math.round(c.clientWidth * dpr)
      if (n && c.width !== n) { c.width = c.height = n; if (ready) draw() }
    }
    const ro = new ResizeObserver(fit); ro.observe(c); fit()

    const wide = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), c.width > 700 ? 4096 : 2048) >= 4096 ? 4096 : 2048, img = new Image()
    img.onload = () => {
      if (gone) return
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img)
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.uniform1f(uWide, wide); ready = true; fit(); draw(); c.style.opacity = '1'; wake()
    }
    img.src = `/world/map-${wide}.webp`

    let px = 0, py = 0
    const down = (e: PointerEvent) => { if (e.pointerType === 'touch') return; held = true; px = e.clientX; py = e.clientY; c.setPointerCapture(e.pointerId) } // a finger scrolls the page
    const move = (e: PointerEvent) => {
      if (!held) return
      const k = 2 / c.clientWidth
      hand[1] -= (e.clientX - px) * k; hand[0] = Math.max(-1, Math.min(1, hand[0] + (e.clientY - py) * k)); px = e.clientX; py = e.clientY
      if (!raf) wake()
    }
    const up = () => { held = false; wake() }
    const lost = (e: Event) => { e.preventDefault(); gone = true; c.style.opacity = '0' } // the still picture is back
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('webglcontextlost', lost)
    return () => {
      gone = true; cancelAnimationFrame(raf); ro.disconnect(); go.current = () => {}
      c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.removeEventListener('webglcontextlost', lost)
    }
  }, [pin])
  return <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full cursor-grab opacity-0 active:cursor-grabbing" />
}
