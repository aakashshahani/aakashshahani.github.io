import type * as THREE from 'three'

const soon = () => new Promise((ok) => setTimeout(ok, 10))
/** Builds the shaders of `what` and waits until they are ready, as three's own compileAsync does. That one breaks, and then
 * waits for ever, when a material is thrown away meanwhile: a far building that makes way for the near one is enough. */
export async function compiled(r: THREE.WebGLRenderer, what: THREE.Object3D, camera: THREE.Camera, scene?: THREE.Scene) {
  // three gives the set of materials it has begun on, which its types leave out
  const left = r.compile(what, camera, scene ?? null) as unknown as Set<THREE.Material>
  // a browser that cannot say when it is done gets a moment before it is asked
  if (!r.extensions.has('KHR_parallel_shader_compile')) await soon()
  for (;;) {
    for (const m of left) {
      const { currentProgram } = r.properties.get(m) as { currentProgram?: { isReady(): boolean } }
      if (!currentProgram || currentProgram.isReady()) left.delete(m)
    }
    if (!left.size) return
    await soon()
  }
}
