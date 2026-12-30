import { lazy, Suspense, useEffect, useRef } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { inCity } from './lib/addresses'
import Lenis from 'lenis'
const WorldHome = lazy(() => import('./views/WorldHome'))
const StationHome = lazy(() => import('./station/StationHome'))
const CaseStudy = lazy(() => import('./views/CaseStudy'))
import CommandPalette from './components/CommandPalette'
import Fallback from './components/Fallback'
import NotFound from './components/NotFound'
import { usePrefersReducedMotion } from './lib/usePrefersReducedMotion'

export default function App() {
  const location = useLocation()
  const reduced = usePrefersReducedMotion()

  // Lenis smooth scroll — app-wide so every route feels the same. Skipped for
  // reduced motion, where native (instant) scrolling is the right behavior.
  const lenisRef = useRef<Lenis | null>(null)
  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({ autoRaf: true, anchors: true })
    lenisRef.current = lenis
    return () => {
      lenis.destroy()
      lenisRef.current = null
    }
  }, [reduced])

  // Route changes: honor #hash targets (e.g. /#work from a case page),
  // otherwise start at the top.
  useEffect(() => {
    if (location.hash) {
      const t = setTimeout(() => {
        // getElementById, not querySelector: a hash like "#2024" or "#a.b" is not
        // a valid CSS selector and would throw.
        const id = decodeURIComponent(location.hash.slice(1))
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
      }, 80)
      return () => clearTimeout(t)
    }
    // Lenis keeps its own scroll position; jump through it so the reset sticks.
    if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true })
    else window.scrollTo(0, 0)
  }, [location.pathname, location.hash])

  return (
    <>
      <CommandPalette />
      <Fallback>
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={inCity(location.hash) ? <Navigate to={{ pathname: '/hk', hash: location.hash }} replace /> : <WorldHome />} />
        <Route path="/hk" element={<StationHome />} />
        <Route path="/globe" element={<Navigate to="/" replace />} />
        <Route path="/classic" element={<Navigate to="/" replace />} />
        <Route path="/work/:id" element={<CaseStudy />} />
        {/* Old multi-view routes — keep deep links alive */}
        <Route path="/poker" element={<Navigate to="/" replace />} />
        <Route path="/chess" element={<Navigate to="/" replace />} />
        <Route path="/straight" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
      </Fallback>
    </>
  )
}
