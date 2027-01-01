import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DEMO_CODE, demoStore } from '../data/demo'
import { demoBackend } from '../data/context'
import { normCode } from '../lib/text'
import { WikiDoc } from '../components/WikiDoc'

export function JoinForm({ autoFocus }: { autoFocus?: boolean }) {
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (code.length !== 6) return setErr('참여 코드는 6자리예요.')
    nav(`/w/${code}`)
  }
  return (
    <form onSubmit={submit}>
      <label className="label" htmlFor="code">참여 코드 6자리</label>
      <div className="flex gap-2">
        <input id="code" className="field max-w-44 font-bold uppercase" autoFocus={autoFocus} autoComplete="off" autoCapitalize="characters" placeholder="예: AB3K7M"
          value={code} aria-invalid={!!err} aria-describedby={err ? 'code-err' : undefined} onChange={(e) => { setCode(normCode(e.target.value)); setErr('') }} />
        <button className="btn">입장</button>
      </div>
      {err && <p id="code-err" className="mt-1 text-sm text-pen" role="alert">{err}</p>}
    </form>
  )
}

export function Home() {
  const doc = useMemo(() => {
    const d = demoStore().published[DEMO_CODE]
    return { ...d, sections: d.sections.slice(0, 3) }
  }, [])
  return (
    <div className="page grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12">
      <div>
        <h1 className="text-[1.75rem] sm:text-[2rem]">선생님은 학생을 기록하고, 학생은 선생님을 기록합니다.</h1>
        <p className="mt-3 text-lg text-muted">학생이 쓴 글을 골라 담아 우리 반 위키로 간직하세요.</p>
        <ol className="mt-7 border-t border-line">
          <li className="border-b border-line py-5">
            <h2 className="text-lg">나만의 위키 만들기</h2>
            <p className="mb-3 text-muted">문항을 고르고 QR코드를 나눠 주면 준비가 끝나요.</p>
            <Link to="/teacher/new" className="btn btn-main">위키 만들기</Link>
          </li>
          <li className="border-b border-line py-5">
            <h2 className="mb-2 text-lg">위키 참여하기</h2>
            <JoinForm />
          </li>
          <li className="border-b border-line py-5">
            <h2 className="text-lg">쌤위키 체험하기</h2>
            <p className="mb-3 text-muted">지어낸 선생님 위키로 먼저 써 볼 수 있어요.</p>
            <Link to="/demo" className="btn">체험하기</Link>
          </li>
        </ol>
      </div>
      <figure className="min-w-0">
        <div className="border border-line p-4 sm:p-6"><WikiDoc doc={doc} /></div>
        <figcaption className="mt-2 text-sm text-muted">체험용 위키의 앞부분이에요. 인물과 글은 모두 지어낸 것이에요. <Link to={`/demo/wiki/${DEMO_CODE}`}>전체 보기</Link></figcaption>
      </figure>
    </div>
  )
}

export function Join() {
  return <div className="page max-w-md"><h1 className="mb-4 text-2xl">위키 참여하기</h1><JoinForm autoFocus /><p className="mt-4 text-muted">코드는 선생님에게 받을 수 있어요. 회원가입은 필요 없어요.</p></div>
}

export function DemoHub() {
  const items = [
    [`/demo/w/${DEMO_CODE}`, '학생으로 써 보기', '문항을 골라 글과 각주를 남겨요.'],
    [`/demo/teacher/${DEMO_CODE}`, '교사로 골라 담기', '들어온 글을 담고, 비슷한 글을 묶고, PDF로 저장해요.'],
    [`/demo/wiki/${DEMO_CODE}`, '완성된 위키 보기', '공개된 문서가 학생에게 어떻게 보이는지 확인해요.'],
  ]
  return (
    <div className="page">
      <h1 className="text-2xl">쌤위키 체험하기</h1>
      <p className="mt-1 text-muted">가상의 담임 김하늘 선생님 위키예요. 학생으로 쓴 글은 교사 화면에 바로 나타나요.</p>
      <ul className="mt-6 border-t border-line">
        {items.map(([to, t, d]) => (
          <li key={to} className="border-b border-line"><Link to={to} className="block py-4 hover:bg-wash"><span className="block text-lg font-bold">{t}</span><span className="text-ink">{d}</span></Link></li>
        ))}
      </ul>
      <button className="btn btn-sm mt-6" onClick={() => demoBackend.reset()}>체험 내용 처음으로 되돌리기</button>
    </div>
  )
}
