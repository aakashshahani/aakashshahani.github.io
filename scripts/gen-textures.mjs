// Earth textures for the world scene, from NASA imagery (public domain) shipped in three-globe's examples.
// Writes public/world/*.webp at 4096 (desktop) and 2048 (phones).
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const src = "node_modules/three-globe/example/img";
mkdirSync("public/world", { recursive: true });
const jobs = [
  ["earth-blue-marble.jpg", "day", { quality: 82 }],
  ["../../../../public/globe/earth-night.jpg", "night", { quality: 80 }],
  ["earth-water.png", "water", { quality: 70 }],
  ["earth-topology.png", "relief", { quality: 75 }],
];
for (const [file, name, opts] of jobs) {
  for (const w of [4096, 2048]) {
    const out = `public/world/${name}-${w}.webp`;
    const info = await sharp(`${src}/${file}`).resize(w, w / 2, { fit: "fill" }).webp(opts).toFile(out);
    console.log(out, Math.round(info.size / 1024), "KB");
  }
}
