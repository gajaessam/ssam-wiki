import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import './index.css'
import { DemoProvider, RealProvider } from './data/context'
import { AskProvider, Shell } from './components/ui'
import { DemoHub, Home, Join } from './pages/Home'
import { Privacy } from './pages/Privacy'
import { Done, Published, Write } from './pages/Student'
import { NewWiki, TeacherHome } from './pages/Teacher'
import { Manage } from './pages/Manage'

function Top() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])
  return null
}
const shared = <>
  <Route path="w/:code" element={<Write />} />
  <Route path="done/:code" element={<Done />} />
  <Route path="wiki/:code" element={<Published />} />
  <Route path="teacher" element={<TeacherHome />} />
  <Route path="teacher/new" element={<NewWiki />} />
  <Route path="teacher/:code" element={<Manage />} />
</>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Top />
      <AskProvider>
        <Routes>
          <Route path="/demo" element={<DemoProvider><Shell><Outlet /></Shell></DemoProvider>}>
            <Route index element={<DemoHub />} />{shared}
          </Route>
          <Route path="/" element={<RealProvider><Shell><Outlet /></Shell></RealProvider>}>
            <Route index element={<Home />} /><Route path="join" element={<Join />} /><Route path="privacy" element={<Privacy />} />{shared}
            <Route path="*" element={<div className="page"><h1 className="text-2xl">없는 화면이에요</h1><Link className="btn mt-4" to="/">처음으로</Link></div>} />
          </Route>
        </Routes>
      </AskProvider>
    </HashRouter>
  </StrictMode>,
)
