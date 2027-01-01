import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { demoBackend, useBackend } from '../data/context'

export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path fill="currentColor" d="M3 3h21l5 5v21H3z" />
      <path fill="none" stroke="var(--color-teal)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" d="M7 18.5l4.5-8 4.5 8 4.5-8 4.5 8M7 24h18" />
    </svg>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { be, base } = useBackend()
  return (
    <>
      <header className="no-print sticky top-0 z-20 bg-teal text-paper">
        <div className="mx-auto flex h-13 max-w-[60rem] items-center justify-between gap-3 px-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-extrabold text-paper focus-visible:outline-paper">
            <Mark /> 쌤위키
          </Link>
          <nav className="flex gap-4 text-[0.9375rem] font-semibold">
            <Link className="py-2 text-paper focus-visible:outline-paper" to={base ? '/demo' : '/join'}>{base ? '체험 홈' : '참여하기'}</Link>
            <Link className="py-2 text-paper focus-visible:outline-paper" to={base + '/teacher'}>내 위키</Link>
          </nav>
        </div>
      </header>
      {be.mode === 'demo' && (
        <div className="no-print border-b border-line bg-wash">
          <div className="mx-auto flex max-w-[60rem] flex-wrap items-center justify-between gap-x-4 px-4 py-1 text-sm">
            <span>체험 모드예요. 지어낸 선생님과 글이고, 바꾼 내용은 이 기기에만 남아요.</span>
            <button className="link" onClick={() => { demoBackend.reset(); location.reload() }}>처음 상태로</button>
          </div>
        </div>
      )}
      {be.mode === 'local' && (
        <div className="no-print border-b border-line bg-wash">
          <p className="mx-auto max-w-[60rem] px-4 py-2 text-sm">
            시험 모드예요. Firebase를 연결하기 전이라 글이 이 브라우저에만 저장되고, 다른 기기에서는 참여할 수 없어요.
          </p>
        </div>
      )}
      <main>{children}</main>
      <footer className="no-print border-t border-line">
        <p className="mx-auto max-w-[60rem] px-4 py-5 text-sm"><Link to="/privacy">개인정보 안내</Link></p>
      </footer>
    </>
  )
}

interface Ask { title: string; body: string; action: string; danger?: boolean }
const AskCtx = createContext<(a: Ask) => Promise<boolean>>(async () => false)
export const useAsk = () => useContext(AskCtx)

export function AskProvider({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<Ask | null>(null)
  const done = useRef<(v: boolean) => void>(() => {})
  const ref = useRef<HTMLDialogElement>(null)
  const open = useCallback((a: Ask) => new Promise<boolean>((r) => { done.current = r; setAsk(a) }), [])
  useEffect(() => { if (ask) ref.current?.showModal() }, [ask])
  const finish = (v: boolean) => { ref.current?.close(); setAsk(null); done.current(v) }
  return (
    <AskCtx.Provider value={open}>
      {children}
      {ask && (
        <dialog ref={ref} className="dialog" aria-labelledby="ask-title" onCancel={(e) => { e.preventDefault(); finish(false) }}>
          <h2 id="ask-title" className="text-lg">{ask.title}</h2>
          <p className="mt-2 whitespace-pre-line">{ask.body}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn" onClick={() => finish(false)}>취소</button>
            <button className={ask.danger ? 'btn btn-pen' : 'btn btn-main'} onClick={() => finish(true)}>{ask.action}</button>
          </div>
        </dialog>
      )}
    </AskCtx.Provider>
  )
}

export function Loading({ error }: { error?: string }) {
  return <div className="page">{error ? <p className="err-box" role="alert">{error}</p> : <p className="text-muted" role="status">불러오는 중</p>}</div>
}

export function useTitle(t: string) {
  useEffect(() => { document.title = t; return () => { document.title = '쌤위키' } }, [t])
}
