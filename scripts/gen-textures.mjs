// Earth textures for the world scene, from NASA imagery (public domain): the day and water
// maps as shipped in three-globe's examples (fetched once into scripts/source/), the night
// lights from our own 4096 px copy. Writes public/world/*.webp at 4096 (desktop) and 2048 (phones).
//   node scripts/gen-textures.mjs
import sharp from 'sharp'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'

const SRC = 'scripts/source'
const REMOTE = 'https://unpkg.com/three-globe@2.45.0/example/img'
mkdirSync(SRC, { recursive: true })
mkdirSync('public/world', { recursive: true })
for (const f of ['earth-blue-marble.jpg', 'earth-water.png']) {
  if (existsSync(`${SRC}/${f}`)) continue
  const res = await fetch(`${REMOTE}/${f}`)
  if (!res.ok) throw new Error(`${f}: HTTP ${res.status}`)
  writeFileSync(`${SRC}/${f}`, Buffer.from(await res.arrayBuffer()))
}
const jobs = [
  ['earth-blue-marble.jpg', 'day', { quality: 82 }],
  ['earth-night.jpg', 'night', { quality: 80 }],
  ['earth-water.png', 'water', { quality: 70 }],
]
for (const [file, name, opts] of jobs) {
  for (const w of [4096, 2048]) {
    const out = `public/world/${name}-${w}.webp`
    const info = await sharp(`${SRC}/${file}`).resize(w, w / 2, { fit: 'fill' }).webp(opts).toFile(out)
    console.log(out, Math.round(info.size / 1024), 'KB')
  }
}
