/** "Save a clip": up to fifteen seconds of what is on the canvas, as a video file. Nothing here runs until the
 * button is pressed: keeping the last fifteen seconds all the time would cost every visitor an encoder. */

/** seconds, at most */
export const MOST = 15
const RATE = 30, SITE = 'aakashshahani.github.io', FONT = '"StationSans", "Segoe UI", sans-serif'
/** the real city is a licensed data set: whoever sees a picture of it must be able to read whose it is */
export const CREDIT = '3D city data: Lands Department, HKSAR Government, CSDI Portal'
export const credited = (room: string) => ['city', 'peak', 'ferry', 'rooms', 'landing', 'drive'].includes(room)

/** The kinds of file to ask for, the best first. MP4 is what phones and the sites people post to take; it is only
 * asked for with H.264 by name, because a browser without H.264 may say yes to a plain "video/mp4" and put something else in it. */
export function kinds(sound: boolean) {
  const mp4 = ['avc1.640028', 'avc1.4D0028', 'avc1.42E028', 'avc1.42E01E'].map((v) => `video/mp4;codecs=${v}${sound ? ',mp4a.40.2' : ''}`)
  return [...mp4, `video/webm;codecs=vp8${sound ? ',opus' : ''}`, 'video/webm', 'video/mp4']
}
/** Those that did not work here after all. */
const broken = new Set<string>()
export const kind = (sound: boolean, ok: (k: string) => boolean) => kinds(sound).find((k) => !broken.has(k) && ok(k)) ?? ''
export const ending = (type: string) => (type.startsWith('video/mp4') ? 'mp4' : 'webm')

/** Whether this browser can record at all. */
export const able = () => {
  try { return 'MediaRecorder' in window && 'captureStream' in HTMLCanvasElement.prototype && !!kind(false, (k) => MediaRecorder.isTypeSupported(k)) } catch { return false }
}

/** The size of the video: the shape of the window in 1280 by 720, or in 720 by 1280 where it is taller than wide.
 * Even numbers, which H.264 asks for. */
export function size(w: number, h: number): [number, number] {
  const [W, H] = w >= h ? [1280, 720] : [720, 1280], k = Math.min(W / w, H / h)
  const even = (v: number, most: number) => Math.max(2, Math.min(most, Math.round((v * k) / 2) * 2))
  return [even(w, W), even(h, H)]
}
/** Where a picture goes so that all of it shows: the window may be turned or resized while the video keeps its size. */
export function within(w: number, h: number, W: number, H: number) {
  const k = Math.min(W / w, H / h)
  // the same shape but for the rounding: fill it, with no thin black edge
  if (Math.abs(w * k - W) < W * 0.02 && Math.abs(h * k - H) < H * 0.02) return [0, 0, W, H]
  return [(W - w * k) / 2, (H - h * k) / 2, w * k, h * k]
}
/** The size of the letters, so that the longest line fits; `wide` is its width at 100 px. */
export const letters = (W: number, wide: number, pad: number) => Math.min(19, Math.floor(((W - pad * 2) / wide) * 1000) / 10)
/** Thirty pictures a second, however many the screen shows. Says yes when the next is due. */
export function pacer(rate = RATE) {
  let due = -Infinity
  const gap = 1000 / rate
  return (now: number) => { if (now < due - 2) return false; due = Math.max(due + gap, now); return true }
}
/** What it says under the clip. */
export const facts = (secs: number, bytes: number, sound: boolean) => {
  const s = Math.max(1, Math.round(secs))
  return `${s} second${s === 1 ? '' : 's'}, ${(bytes / 1e6).toFixed(1)} MB, ${sound ? 'with sound' : 'no sound'}`
}

/** What a clip is taken from: the engine, or anything else with a canvas that says when it has drawn. */
export interface Source { canvas: HTMLCanvasElement; after: (() => void) | null; room_: string }
export interface Taken { file: File; url: string; secs: number; sound: boolean }
export interface Recording { left(): number; stop(): void; cancel(): void }

/** Starts at once. `done` is told once: the clip, or null if there is none. `dark`: the page has drawn its curtain. */
export function record(e: Source, { sound, dark, done }: { sound: AudioNode | null; dark: () => boolean; done: (clip: Taken | null) => void }): Recording {
  const type = kind(!!sound, (k) => MediaRecorder.isTypeSupported(k))
  const c = document.createElement('canvas')
  ;[c.width, c.height] = size(e.canvas.width, e.canvas.height)
  const g = c.getContext('2d', { alpha: false })!, W = c.width, H = c.height, pad = 14
  g.textBaseline = 'middle'
  g.font = `600 100px ${FONT}`
  const px = letters(W, g.measureText(CREDIT).width, pad + 8)
  g.font = `600 ${px}px ${FONT}`
  const label = (text: string, right: boolean, up: number) => {
    const w = g.measureText(text).width + 16, h = Math.round(px * 1.6), x = right ? W - pad - w : pad, y = H - pad - h - up
    g.fillStyle = 'rgba(8,10,15,.8)'; g.fillRect(x, y, w, h)
    g.fillStyle = '#fff'; g.fillText(text, x + 8, y + h / 2 + 1)
  }
  const both = g.measureText(CREDIT).width + g.measureText(SITE).width + pad * 3 + 32 <= W
  const next = pacer()
  let shade = 0, was = performance.now()
  const draw = () => {
    const now = performance.now(), from = e.canvas
    if (!from.width || !next(now)) return
    const [x, y, w, h] = within(from.width, from.height, W, H)
    if (w < W || h < H) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H) }
    g.imageSmoothingQuality = from.width > w * 1.6 ? 'medium' : 'low'
    g.drawImage(from, x, y, w, h)
    // the page goes dark between two places, over the canvas; so does the clip
    const step = Math.min(0.15, (now - was) / 360) // building a place holds the pictures up; the fade is still a fade
    was = now
    shade = Math.max(0, Math.min(1, shade + (dark() ? step : -step)))
    if (shade) { g.fillStyle = `rgba(5,5,6,${shade})`; g.fillRect(0, 0, W, H) }
    const real = credited(e.room_)
    if (real) label(CREDIT, false, 0)
    label(SITE, true, real && !both ? Math.round(px * 1.6) + 6 : 0)
  }

  const stream = c.captureStream()
  let ear: MediaStreamAudioDestinationNode | null = null
  const release = () => {
    if (e.after === draw) e.after = null
    clearTimeout(end)
    document.removeEventListener('visibilitychange', away)
    if (ear) try { sound!.disconnect(ear) } catch { /* it is gone already */ }
    for (const t of stream.getTracks()) t.stop()
    c.width = c.height = 0
  }
  let end = 0, over = false, from = 0, secs = 0
  const finish = (clip: Taken | null) => { if (over) return; over = true; release(); done(clip) }
  const stop = () => {
    if (over || rec.state === 'inactive') return
    clearTimeout(end)
    secs = (performance.now() - from) / 1000
    rec.stop()
  }
  // nothing is drawn or heard in a tab that is not on the screen: the clip ends there
  const away = () => { if (document.hidden) stop() }

  let rec: MediaRecorder
  const parts: Blob[] = []
  try {
    if (sound) {
      ear = (sound.context as AudioContext).createMediaStreamDestination()
      sound.connect(ear)
      stream.addTrack(ear.stream.getAudioTracks()[0])
    }
    rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 7e6, audioBitsPerSecond: 128e3 })
    rec.ondataavailable = (ev) => { if (ev.data.size) parts.push(ev.data) }
    rec.onerror = () => { broken.add(type); finish(null) }
    rec.onstop = () => {
      const plain = (rec.mimeType || type).split(';')[0], file = new File(parts, `hong-kong.${ending(plain)}`, { type: plain })
      parts.length = 0
      if (over) return
      if (file.size < 1000) { broken.add(type); finish(null) } else finish({ file, url: URL.createObjectURL(file), secs: Math.min(MOST, secs), sound: !!sound })
    }
    rec.start()
  } catch (why) { broken.add(type); release(); throw why }
  from = performance.now()
  e.after = draw
  document.addEventListener('visibilitychange', away)
  end = window.setTimeout(stop, MOST * 1000)
  return {
    left: () => Math.max(0, MOST - (performance.now() - from) / 1000),
    // less than a second is no clip
    stop: () => { const more = 1000 - (performance.now() - from); clearTimeout(end); if (more > 0) end = window.setTimeout(stop, more); else stop() },
    cancel: () => { if (over) return; over = true; try { if (rec.state !== 'inactive') rec.stop() } catch { /* it has ended */ } parts.length = 0; release() },
  }
}
