// PokerSim's Python engine and bots, run by Pyodide (Python compiled to WebAssembly) away from the page's own thread.
// The page starts this only when the visitor takes a seat. The same Pyodide release as on PokerSim's own site.
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/'
const get = async (name) => { const r = await fetch(new URL(name, import.meta.url)); if (!r.ok) throw new Error(name); return r }

let desk = null
const ready = (async () => {
  // everything is asked for at once; Python itself is by far the largest
  const files = Promise.all([get('engine.zip').then((r) => r.arrayBuffer()), get('desk.py').then((r) => r.text())])
  files.catch(() => {})
  const { loadPyodide } = await import(PYODIDE + 'pyodide.mjs')
  const py = await loadPyodide({ indexURL: PYODIDE }), [zip, code] = await files
  postMessage({ step: 'engine' })
  py.unpackArchive(zip, 'zip')
  py.FS.writeFile('desk.py', code)
  return py.pyimport('desk')
})()
ready.catch(() => {})

// what goes wrong is not described to the page: a Python error can quote the state of the hand
onmessage = async ({ data: { id, move } }) => {
  try {
    const py = await ready
    if (move === 'sit') { desk?.destroy(); desk = py.Desk(); postMessage({ id, value: '' }) } else postMessage({ id, value: desk.advance(move) })
  } catch { postMessage({ id, failed: true }) }
}
