import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useBackend } from '../data/context'
import { errorText, type Teacher } from '../data/backend'
import { KEEP_DAYS, type Wiki } from '../lib/types'
import { phaseOf, ymd } from '../lib/text'
import { Loading, useTitle } from '../components/ui'
import { freshInput, WikiForm } from '../components/WikiForm'

export function TeacherGate({ children }: { children: (t: Teacher) => ReactNode }) {
  const { be } = useBackend()
  const [t, setT] = useState<Teacher | null | undefined>(undefined)
  const [invite, setInvite] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => be.watchTeacher(setT), [be])
  const run = async (f: () => Promise<void>) => { setBusy(true); setErr(''); try { await f() } catch (e) { setErr(errorText(e)) } finally { setBusy(false) } }
  const redeem = (e: FormEvent) => { e.preventDefault(); void run(async () => { await be.redeemInvite(invite.trim()); if (t) setT({ ...t, approved: true }) }) }

  if (t === undefined) return <Loading />
  if (t?.approved) return children(t)
  return (
    <div className="page max-w-md">
      {!t ? (
        <>
          <h1 className="text-2xl">선생님 로그인</h1>
          <p className="mt-2">{be.mode === 'local' ? '시험 모드에서는 계정 없이 시작할 수 있어요.' : '위키를 만들고 관리하려면 구글 계정으로 로그인해 주세요. 이메일 주소와 계정 이름은 로그인 확인에만 써요.'}</p>
          <button className="btn btn-main mt-4" disabled={busy} onClick={() => run(() => be.signIn())}>{be.mode === 'local' ? '시험용 교사로 시작' : '구글로 로그인'}</button>
        </>
      ) : (
        <form onSubmit={redeem}>
          <h1 className="text-2xl">초대 코드 입력</h1>
          <p className="mt-2">쌤위키는 초대받은 선생님만 위키를 만들 수 있어요. 처음 한 번만 입력하면 돼요.</p>
          <label className="label mt-4" htmlFor="inv">초대 코드</label>
          <div className="flex gap-2"><input id="inv" className="field" value={invite} onChange={(e) => setInvite(e.target.value)} /><button className="btn btn-main" disabled={busy || !invite.trim()}>확인</button></div>
          <button type="button" className="link mt-3" onClick={() => run(() => be.signOut())}>다른 계정으로 로그인</button>
        </form>
      )}
      {err && <p className="err-box mt-4" role="alert">{err}</p>}
    </div>
  )
}

const PHASE = { before: '시작 전', open: '글쓰기 중', ended: '마감', closed: '닫음' }

function List({ t }: { t: Teacher }) {
  const { be, base } = useBackend()
  const [list, setList] = useState<Wiki[] | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { be.listWikis(t.uid).then(setList, (e) => setErr(errorText(e))) }, [be, t.uid])
  if (!list) return <Loading error={err} />
  const old = list.filter((w) => Date.now() > w.endAt + KEEP_DAYS * 86400000)
  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">내 위키</h1>
        <Link className="btn btn-main" to={`${base}/teacher/new`}>새 위키 만들기</Link>
      </div>
      {old.length > 0 && <p className="err-box mt-4">마감한 지 {KEEP_DAYS}일이 지난 위키가 {old.length}개 있어요. PDF로 저장한 뒤 설정에서 삭제해 주세요.</p>}
      {!list.length ? <p className="mt-6 text-muted">아직 만든 위키가 없어요. 새 위키를 만들면 여기에 반별로 모여요.</p> : (
        <ul className="mt-5 border-t border-line">
          {list.map((w) => (
            <li key={w.code} className="border-b border-line">
              <Link to={`${base}/teacher/${w.code}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-1 py-4 hover:bg-wash">
                <span className="text-lg font-bold">{w.title}</span>
                <span className="text-ink">{[w.year, w.grade, w.className].filter(Boolean).join(' ')}</span>
                <span className="ml-auto text-sm text-muted">{PHASE[phaseOf(w)]}, {ymd(w.endAt)}까지</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {be.mode !== 'demo' && <button className="link mt-6" onClick={() => be.signOut()}>로그아웃</button>}
    </div>
  )
}
export function TeacherHome() { useTitle('내 위키'); return <TeacherGate>{(t) => <List t={t} />}</TeacherGate> }

export function NewWiki() {
  const { be, base } = useBackend()
  const nav = useNavigate()
  const [init] = useState(freshInput)
  useTitle('새 위키 만들기')
  return (
    <TeacherGate>{(t) => (
      <div className="page max-w-3xl">
        <h1 className="mb-6 text-2xl">새 위키 만들기</h1>
        <WikiForm initial={init} submitLabel="위키 만들기" onSubmit={async (w) => { const c = await be.createWiki(t.uid, w); nav(`${base}/teacher/${c}?tab=share`, { replace: true }) }} />
      </div>
    )}</TeacherGate>
  )
}
