import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Wiki } from '../lib/types'
import { errorText, type Backend } from './backend'
import { LocalBackend } from './local'
import { demoStore } from './demo'

export const demoBackend = new LocalBackend('demo', 'ssamwiki-demo', demoStore)
export const hasFirebase = Boolean(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID)

const Ctx = createContext<{ be: Backend; base: string }>({ be: demoBackend, base: '/demo' })
export const useBackend = () => useContext(Ctx)

export function DemoProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={{ be: demoBackend, base: '/demo' }}>{children}</Ctx.Provider>
}

let real: Backend | null = hasFirebase ? null : new LocalBackend('local', 'ssamwiki-local')
export function RealProvider({ children }: { children: ReactNode }) {
  const [be, setBe] = useState(real)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!be) import('./firebase').then((m) => setBe((real = m.firebaseBackend)), (e) => setErr(errorText(e)))
  }, [be])
  if (!be) return <p className="page text-muted" role="status">{err || '불러오는 중'}</p>
  return <Ctx.Provider value={{ be, base: '' }}>{children}</Ctx.Provider>
}

export function useWiki(code: string) {
  const { be } = useBackend()
  const [wiki, setWiki] = useState<Wiki | null | undefined>(undefined)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    setWiki(undefined); setError('')
    be.getWiki(code).then((w) => live && setWiki(w), (e) => live && setError(errorText(e)))
    return () => { live = false }
  }, [be, code])
  return { wiki, setWiki, error }
}
