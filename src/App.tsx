import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import CommandPalette from './components/CommandPalette'
import Fallback from './components/Fallback'
import NotFound from './components/NotFound'
import { placeFor } from './lib/addresses'
const Home = lazy(() => import('./views/Home'))
const Work = lazy(() => import('./views/Work'))
const About = lazy(() => import('./views/About'))
const Contact = lazy(() => import('./views/Contact'))
const CaseStudy = lazy(() => import('./views/CaseStudy'))
const StationHome = lazy(() => import('./station/StationHome'))
const Stage = lazy(() => import('./stage/Stage'))

/** Addresses from earlier versions of the site. */
const OLD = ['/globe', '/classic', '/poker', '/chess', '/straight']

export default function App() {
  const { pathname, hash } = useLocation(), how = useNavigationType()
  // a new page starts at its top; Back and Forward are left where the browser puts them
  useEffect(() => { if (how !== 'POP') window.scrollTo(0, 0) }, [pathname, how])
  const place = placeFor(hash)
  // the bars come after the words; the city needs the graphics card for itself
  const [ready, setReady] = useState(false)
  useEffect(() => { const t = window.setTimeout(() => setReady(true), 60); return () => window.clearTimeout(t) }, [])
  // a project's page is there before somebody asks for it
  useEffect(() => { const t = window.setTimeout(() => { if (location.pathname !== '/hk') import('./views/CaseStudy').catch(() => {}) }, 3000); return () => window.clearTimeout(t) }, [])
  return (
    <>
      <CommandPalette />
      {ready && pathname !== '/hk' && <Suspense fallback={null}><Stage /></Suspense>}
      <Fallback>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={place === '/' ? <Home /> : <Navigate to={place} replace />} />
            <Route path="/work" element={<Work />} />
            <Route path="/work/:id" element={<CaseStudy />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/hk" element={<StationHome />} />
            {OLD.map((path) => <Route key={path} path={path} element={<Navigate to="/" replace />} />)}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Fallback>
    </>
  )
}
