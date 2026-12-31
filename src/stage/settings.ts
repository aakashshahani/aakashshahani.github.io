import { useSyncExternalStore } from 'react'

/** What a visitor may set: dark or light, and whether anything moves. Both are kept in the browser. */
export type Theme = 'dark' | 'light'
const less = window.matchMedia('(prefers-reduced-motion: reduce)'), all = new Set<() => void>()
const kept = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* it then holds for this visit */ } }
let theme: Theme = kept('theme') === 'light' ? 'light' : 'dark', motion = kept('motion')

export const settings = {
  theme: () => theme,
  /** the visitor's own word first, then the system's */
  still: () => (motion ? motion === 'still' : less.matches),
  setTheme(t: Theme) { theme = t; keep('theme', t); tell() },
  setStill(s: boolean) { motion = s ? 'still' : 'full'; keep('motion', motion); tell() },
  listen(f: () => void) { all.add(f); return () => { all.delete(f) } },
}
function tell() { document.documentElement.dataset.theme = theme; document.documentElement.dataset.motion = settings.still() ? 'still' : 'full'; all.forEach((f) => f()) }
less.addEventListener('change', tell)
export const useTheme = () => useSyncExternalStore(settings.listen, settings.theme)
export const useStill = () => useSyncExternalStore(settings.listen, settings.still)
