import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Engine } from './engine'
import type { Ferry } from './ferry'
import { bars, clearOf } from './labels'
import './ferryname.css'

/** The one landmark named across the water can be pressed: a button laid over its sign, wherever that now is. */
export default function FerryName({ ferry, e, onPick }: { ferry: Ferry; e: Engine; onPick: (id: string) => void }) {
  const [id, setId] = useState(''), box = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    let raf = 0, taken = bars().taken, looked = 0
    const at = new THREE.Vector3(), side = new THREE.Vector3()
    const step = (now: number) => {
      raf = requestAnimationFrame(step)
      const q = ferry.ahead, el = box.current
      setId(q?.id ?? '')
      if (!q || !el) return
      at.copy(q.at).project(e.camera)
      side.setFromMatrixColumn(e.camera.matrixWorld, 0).multiplyScalar(q.wide / 2).add(q.at).project(e.camera)
      const w = Math.min(innerWidth - 16, Math.max(120, Math.abs(side.x - at.x) * innerWidth)), h = Math.max(44, w / 4)
      const x = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, ((at.x + 1) / 2) * innerWidth)), y = ((1 - at.y) / 2) * innerHeight
      if (now - looked > 300) { looked = now; taken = bars().taken }
      const on = at.z < 1 && clearOf([{ x, y: y + h / 2 + 34, w: 150, h: 34 }], taken).length > 0 // the words under it need room
      el.style.visibility = on ? 'visible' : 'hidden'
      el.style.width = `${w}px`; el.style.height = `${h}px`
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [ferry, e])
  return id ? <button ref={box} className="st-ferryname" style={{ visibility: 'hidden' }} onClick={() => onPick(id)}><span>Go to {ferry.ahead?.name}</span></button> : null
}
