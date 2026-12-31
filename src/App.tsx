import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import CommandPalette from './components/CommandPalette'
import Fallback from './components/Fallback'
import NotFound from './components/NotFound'
import { placeFor } from './lib/addresses'
const getHome = () => import('./views/Home'), getWork = () => import('./views/Work'), getAbout = () => import('./views/About'), getContact = () => import('./views/Contact'), getStudy = () => import('./views/CaseStudy')
const VIEWS = [getStudy, getWork, getHome, getAbout, getContact]
const Home = lazy(getHome), Work = lazy(getWork), About = lazy(getAbout), Contact = lazy(getContact), CaseStudy = lazy(getStudy)
const StationHome = lazy(() => import('./station/StationHome'))
const Stage = lazy(() => import('./stage/Stage'))

/** Addresses from earlier versions of the site. */
const OLD = ['/globe', '/classic', '/poker', '/chess', '/straight']

export default function App() {
  const { pathname, hash } = useLocation(), how = useNavigationType()
  // a new page starts at its top; Back and Forward are left where the browser puts them
  useLayoutEffect(() => { if (how !== 'POP') window.scrollTo(0, 0) }, [pathname, how])
  const place = placeFor(hash)
  // the bars come after the words; the city needs the graphics card for itself
  const [ready, setReady] = useState(false)
  useEffect(() => { const t = window.setTimeout(() => setReady(true), 60); return () => window.clearTimeout(t) }, [])
  // the other pages are there before somebody asks for them
  useEffect(() => { const t = window.setTimeout(() => { if (location.pathname !== '/hk') for (const get of VIEWS) get().catch(() => {}) }, 1800); return () => window.clearTimeout(t) }, [])
  return (
    <>
      <CommandPalette />
      {pathname !== '/hk' && <div aria-hidden className="glow" />}
      {ready && pathname !== '/hk' && <Suspense fallback={null}><Stage /></Suspense>}
      <Fallback>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={place === '/' ? <Home /> : <Navigate to={place} replace />} />
            <Route path="/work" element={<Work />} />
            <Route path="/work/:id" element={<CaseStudy key={pathname} />} />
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
