import { createRoot } from 'react-dom/client'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import '@fontsource-variable/plus-jakarta-sans/index.css'
import './style.css'
import { Home } from './ui/Common'
const Playground = lazy(() => import('./ui/Arena'))
const Join = lazy(() => import('./ui/Join'))
const Lab = lazy(() => import('./ui/Lab'))
createRoot(document.querySelector('#root')!).render(
  <HashRouter>
    <Suspense fallback={<p className="wrap mt-12">Memuat laboratorium…</p>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/play" element={<Playground />} />
        <Route path="/join" element={<Join />} />
        <Route path="/lab/*" element={<Lab />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Suspense>
  </HashRouter>,
)
