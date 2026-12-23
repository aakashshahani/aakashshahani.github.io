// Shrink the models for the web: node station/pack.mjs <folder with @gltf-transform installed> file.glb...
// Positions stay as they are, because the page places copies of each part by its own coordinates.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { statSync } from 'node:fs'

const [, , tools, ...files] = process.argv
const need = createRequire(`${tools}/package.json`)
const load = (name) => import(pathToFileURL(need.resolve(name)))
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS, EXTMeshoptCompression } = await load('@gltf-transform/extensions')
const { quantize, reorder, resample, prune, dedup } = await load('@gltf-transform/functions')
const { MeshoptDecoder, MeshoptEncoder } = await load('meshoptimizer')
await MeshoptDecoder.ready
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
for (const f of files) {
  const was = statSync(f).size
  const doc = await io.read(f)
  await doc.transform(
    dedup(), prune({ keepAttributes: true, keepLeaves: true }), resample({ tolerance: f.includes('moves') ? 1.2e-3 : 1e-4 }),
    reorder({ encoder: MeshoptEncoder }),
    quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD_\d|JOINTS_\d|WEIGHTS_\d)$/, quantizeTexcoord: 16, quantizeNormal: 12 }),
  )
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  await io.write(f, doc)
  console.log(f, was >> 10, '->', statSync(f).size >> 10, 'KB')
}
