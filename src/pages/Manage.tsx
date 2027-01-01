import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { useBackend, useWiki } from '../data/context'
import { errorText, type Teacher } from '../data/backend'
import type { Curation, DocData, Post, Wiki } from '../lib/types'
import { buildDoc, groupPicked, statusOf, toPublic, unpickedAuthors, type Status } from '../lib/doc'
import { normCode, ymdhm } from '../lib/text'
import { Loading, useAsk, useTitle } from '../components/ui'
import { WikiDoc } from '../components/WikiDoc'
import { WikiForm } from '../components/WikiForm'
import { PostText } from './Student'
import { TeacherGate } from './Teacher'

const TABS = [['pick', '글 고르기'], ['doc', '위키 문서'], ['share', '참여 코드'], ['set', '설정']] as const

export function Manage() { return <TeacherGate>{(t) => <Panel t={t} />}</TeacherGate> }

function Panel({ t }: { t: Teacher }) {
  const code = normCode(useParams().code ?? '')
  const { be, base } = useBackend()
  const { wiki, setWiki, error } = useWiki(code)
  const [q, setQ] = useSearchParams()
  const tab = TABS.find(([k]) => k === q.get('tab'))?.[0] ?? 'pick'
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [cur, setCur] = useState<Curation | null>(null)
  const [blocked, setBlocked] = useState<string[]>([])
  const [err, setErr] = useState('')
  const mine = wiki?.ownerUid === t.uid
  useTitle(wiki && mine ? wiki.title : '쌤위키')
  useEffect(() => {
    if (!mine) return
    const fail = (e: unknown) => setErr(errorText(e))
    const un = [be.watchPosts(code, setPosts, fail), be.watchCuration(code, setCur, fail), be.watchBlocked(code, setBlocked, fail)]
    return () => un.forEach((f) => f())
  }, [be, code, mine])

  if (error) return <Loading error={error} />
  if (wiki === undefined) return <Loading />
  if (!wiki || !mine) return <div className="page"><h1 className="text-2xl">내 위키가 아니거나 없는 위키예요</h1><Link className="btn mt-4" to={`${base}/teacher`}>내 위키 목록</Link></div>
  if (!posts || !cur) return <Loading error={err} />
  const act = async (f: () => Promise<void>) => { setErr(''); try { await f() } catch (e) { setErr(errorText(e)) } }
  const fresh = posts.filter((p) => ['new', 'edited'].includes(statusOf(p, cur))).length

  return (
    <div className="page">
      <div className="no-print">
        <p className="text-sm"><Link to={`${base}/teacher`}>내 위키</Link></p>
        <h1 className="text-2xl">{wiki.title} 관리</h1>
        <nav aria-label="관리 메뉴" className="mt-3 mb-6 flex overflow-x-auto overflow-y-hidden border-b border-line">
          {TABS.map(([k, l]) => (
            <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => setQ({ tab: k })}
              className={`min-h-11 shrink-0 border-b-3 px-3.5 font-semibold -outline-offset-3 ${tab === k ? 'border-teal text-teal' : 'border-transparent hover:bg-wash'}`}>
              {l}{k === 'pick' && fresh > 0 && ` (${fresh})`}
            </button>
          ))}
        </nav>
        {err && <p className="err-box mb-4" role="alert">{err}</p>}
      </div>
      {tab === 'pick' && <Pick wiki={wiki} posts={posts} cur={cur} blocked={blocked} act={act} focus={q.get('s')} />}
      {tab === 'doc' && <DocTab wiki={wiki} posts={posts} cur={cur} act={act} />}
      {tab === 'share' && <Share wiki={wiki} />}
      {tab === 'set' && <Settings wiki={wiki} posts={posts} act={act} onSaved={setWiki} />}
    </div>
  )
}

type Act = (f: () => Promise<void>) => Promise<void>
const ST: Record<Status, string> = { new: '새 글', edited: '학생이 고침', picked: '담음', out: '뺌' }

function Pick({ wiki, posts, cur, blocked, act, focus }: { wiki: Wiki; posts: Post[]; cur: Curation; blocked: string[]; act: Act; focus: string | null }) {
  const { be } = useBackend()
  const ask = useAsk()
  const [filter, setFilter] = useState<'all' | 'new' | 'picked' | 'out' | 'none'>('all')
  const [sel, setSel] = useState<string[]>([])
  useEffect(() => { if (focus) document.getElementById(`p-${focus}`)?.scrollIntoView() }, [focus])

  const nums = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of [...posts].sort((a, b) => a.createdAt - b.createdAt)) if (!m.has(p.authorId)) m.set(p.authorId, m.size + 1)
    return m
  }, [posts])
  const lonely = unpickedAuthors(wiki, posts, cur)
  const show = (p: Post) => {
    const s = statusOf(p, cur)
    return filter === 'all' || (filter === 'none' ? lonely.includes(p.authorId) : filter === 'new' ? s === 'new' || s === 'edited' : s === filter)
  }
  const mark = (ps: Post[], s: 'picked' | 'out') => act(() => be.curate(wiki.code, Object.fromEntries(ps.map((p) => [p.id, { s, rev: p.updatedAt, into: null }]))))
  const merge = (secPosts: Post[]) => act(async () => {
    const ids = sel.filter((id) => secPosts.some((p) => p.id === id))
    const patch: Curation = {}
    const groups = groupPicked(secPosts, cur)
    const all = new Set(ids)
    groups.forEach((g) => { if (all.has(g.lead.id)) g.merged.forEach((m) => all.add(m.id)) })
    all.forEach((id) => { patch[id] = { s: 'picked', rev: secPosts.find((p) => p.id === id)!.updatedAt, into: id === ids[0] ? null : ids[0] } })
    await be.curate(wiki.code, patch)
    setSel([])
  })
  const del = async (p: Post) => {
    if (await ask({ title: '이 글을 완전히 삭제할까요?', body: '되돌릴 수 없어요. 위키에서만 빼려면 "빼기"를 쓰세요.', action: '삭제', danger: true })) await act(() => be.deletePost(wiki.code, p.id))
  }
  const block = async (uid: string) => {
    const on = blocked.includes(uid)
    if (on || await ask({ title: `학생 ${nums.get(uid)}의 글쓰기를 막을까요?`, body: '이 기기에서는 더 쓰거나 고칠 수 없어요. 이미 쓴 글은 그대로 남아요.', action: '막기', danger: true })) await act(() => be.setBlocked(wiki.code, uid, !on))
  }

  if (!posts.length) return <p className="text-muted">아직 들어온 글이 없어요. "참여 코드"에서 QR코드를 학생들에게 보여 주세요.</p>

  const row = (p: Post, extra?: { merged?: Post[]; under?: boolean }) => {
    const s = statusOf(p, cur)
    return (
      <div key={p.id} className={`flex gap-3 py-3 ${s === 'out' ? 'bg-wash' : ''} ${extra?.under ? 'ml-8' : 'border-t border-line'}`}>
        {!extra?.under && <input type="checkbox" className="mt-1.5 size-5 shrink-0 accent-teal" aria-label={`묶을 글로 선택: ${p.text.slice(0, 20)}`} checked={sel.includes(p.id)} onChange={(e) => setSel((o) => (e.target.checked ? [...o, p.id] : o.filter((x) => x !== p.id)))} />}
        <div className="min-w-0 flex-1">
          <PostText text={p.text} />
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className={s === 'edited' ? 'font-bold text-pen' : s === 'picked' ? 'font-bold text-teal' : ''}>{ST[s]}</span>
            <span>학생 {nums.get(p.authorId)}{blocked.includes(p.authorId) && ', 글쓰기 막음'}</span>
            <span>{ymdhm(p.updatedAt)}</span>
            {extra?.under ? <button className="link" onClick={() => mark([p], 'picked')}>묶음에서 풀기</button> : <>
              <button className="link text-pen" onClick={() => del(p)}>삭제</button>
              <button className="link" onClick={() => block(p.authorId)}>{blocked.includes(p.authorId) ? '글쓰기 다시 허용' : '글쓰기 막기'}</button>
            </>}
          </div>
        </div>
        {!extra?.under && (
          <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row sm:items-start">
            <button className={`btn btn-sm ${s === 'picked' ? 'btn-main' : ''}`} aria-pressed={s === 'picked'} onClick={() => s !== 'picked' && mark([p], 'picked')}>담기</button>
            <button className="btn btn-sm btn-pen" aria-pressed={s === 'out'} disabled={s === 'out'} onClick={() => mark([p], 'out')}>빼기</button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <p className="mb-3">마음에 드는 글을 담으면 위키 문서에 들어가요. 학생은 자기 글이 빠졌는지 알 수 없어요.</p>
      {lonely.length > 0 && (
        <p className="note-box mb-4">공개 문항에 쓴 글이 아직 하나도 안 담긴 학생이 {lonely.length}명 있어요.{' '}
          <button className="font-bold text-teal hover:underline" onClick={() => setFilter(filter === 'none' ? 'all' : 'none')}>{filter === 'none' ? '모두 보기' : '그 글만 보기'}</button></p>
      )}
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="글 거르기">
        {([['all', '전체'], ['new', '확인할 글'], ['picked', '담은 글'], ['out', '뺀 글']] as const).map(([k, l]) => (
          <button key={k} className={`btn btn-sm ${filter === k ? 'border-teal bg-teal-wash' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      {wiki.sections.map((s) => {
        const all = posts.filter((p) => p.sectionId === s.id)
        const groups = new Map(groupPicked(all, cur).map((g) => [g.lead.id, g.merged]))
        const under = new Set([...groups.values()].flat().map((p) => p.id))
        const list = all.filter((p) => !under.has(p.id) && (show(p) || (groups.get(p.id) ?? []).some(show))).sort((a, b) => a.createdAt - b.createdAt)
        const waiting = list.filter((p) => ['new', 'edited'].includes(statusOf(p, cur)))
        const chosen = sel.filter((id) => list.some((p) => p.id === id))
        if (!list.length && (filter !== 'all' || s.hidden)) return null
        return (
          <section key={s.id} id={`p-${s.id}`} className="scroll-mt-16 pt-6">
            <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 pb-2">
              <h2 className="text-lg">{s.title} <span className="font-normal text-muted">{all.length}</span></h2>
              {s.private && <span className="tag">선생님만 보기</span>}{s.hidden && <span className="tag">숨긴 문항</span>}
              <span className="ml-auto flex flex-wrap items-center gap-2">
                {chosen.length === 1 && <span className="text-sm text-muted">비슷한 글을 하나 더 고르세요</span>}
                {chosen.length > 1 && <button className="btn btn-sm btn-main" onClick={() => merge(all)}>비슷한 글 {chosen.length}개 묶기</button>}
                {waiting.length > 1 && <button className="btn btn-sm" onClick={() => mark(waiting, 'picked')}>확인할 글 모두 담기</button>}
              </span>
            </div>
            {chosen.length > 1 && <p className="pb-2 text-sm text-muted">먼저 고른 글이 대표로 보이고, 나머지는 "학생 N명 증언"으로 합쳐져요.</p>}
            {!list.length && <p className="border-t border-line py-3 text-muted">아직 들어온 글이 없어요.</p>}
            {list.map((p) => <div key={p.id}>{row(p)}{groups.get(p.id)?.map((m) => row(m, { under: true }))}</div>)}
          </section>
        )
      })}
    </div>
  )
}

function DocTab({ wiki, posts, cur, act }: { wiki: Wiki; posts: Post[]; cur: Curation; act: Act }) {
  const { be, base } = useBackend()
  const ask = useAsk()
  const [priv, setPriv] = useState(false)
  const [pub, setPub] = useState<DocData | null | undefined>(undefined)
  const [printed, setPrinted] = useState(false)
  const [loadErr, setLoadErr] = useState('')
  useEffect(() => { be.getPublished(wiki.code).then(setPub, (e) => setLoadErr(errorText(e))) }, [be, wiki.code])
  useEffect(() => { const f = () => setPrinted(true); window.addEventListener('afterprint', f); return () => window.removeEventListener('afterprint', f) }, [])
  const doc = useMemo(() => buildDoc(wiki, posts, cur, priv), [wiki, posts, cur, priv])
  const next = useMemo(() => toPublic(buildDoc(wiki, posts, cur, false)), [wiki, posts, cur])
  // Firestore는 필드 순서를 보존하지 않으므로 정렬해서 비교한다.
  const same = pub && stable(pub) === stable(next)
  const publish = async () => {
    if (!pub && !(await ask({ title: '학생들에게 공개할까요?', body: '담은 글만 보여요. "선생님만 보기" 문항은 들어가지 않아요. 링크나 참여 코드를 아는 사람은 누구나 볼 수 있어요.', action: '공개' }))) return
    await act(async () => { await be.setPublished(wiki.code, next); setPub(next) })
  }
  const stop = async () => {
    if (await ask({ title: '공개를 멈출까요?', body: '학생들이 더는 이 위키를 볼 수 없어요. 담은 글은 그대로 남아요.', action: '공개 멈추기' })) await act(async () => { await be.setPublished(wiki.code, null); setPub(null) })
  }
  const hasPriv = wiki.sections.some((s) => s.private && !s.hidden)
  return (
    <>
      <div className="no-print mb-6 space-y-3 rounded-ctl bg-wash p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button className="btn btn-main" onClick={() => window.print()}>PDF로 저장</button>
          {hasPriv && <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-teal" checked={priv} onChange={(e) => setPriv(e.target.checked)} />비공개 문항도 PDF에 넣기</label>}
        </div>
        <p className="text-sm text-muted">인쇄 창에서 대상을 “PDF로 저장”으로 고르세요.</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
          {loadErr ? <span className="text-pen">{loadErr}</span> : pub === undefined ? <span className="text-muted">공개 상태 확인 중</span> : pub ? <>
            <span><strong>학생에게 공개 중</strong>{same ? '' : ', 바뀐 내용이 아직 반영되지 않았어요'}</span>
            {!same && <button className="btn btn-sm" onClick={publish}>공개본 업데이트</button>}
            <Link className="btn btn-sm" to={`${base}/wiki/${wiki.code}`}>공개본 보기</Link>
            <button className="btn btn-sm btn-pen" onClick={stop}>공개 멈추기</button>
          </> : <><span>지금은 선생님만 볼 수 있어요.</span><button className="btn btn-sm" onClick={publish}>학생에게 공개</button></>}
        </div>
      </div>
      {printed && be.mode !== 'demo' && <p className="note-box no-print mb-6">PDF가 잘 저장됐는지 확인했다면, 학생 글을 오래 두지 않도록 설정에서 위키를 삭제할 수 있어요. <Link to="?tab=set">설정으로</Link></p>}
      <WikiDoc doc={doc} editHref={(id) => `?tab=pick&s=${id}`} />
    </>
  )
}
const stable = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x))

function Share({ wiki }: { wiki: Wiki }) {
  const { be, base } = useBackend()
  const [src, setSrc] = useState('')
  const [msg, setMsg] = useState('')
  const big = useRef<HTMLDialogElement>(null)
  const url = `${location.origin}${location.pathname}#${base}/w/${wiki.code}`
  useEffect(() => { QRCode.toDataURL(url, { width: 800, margin: 2 }).then(setSrc, () => setMsg('QR코드를 만들지 못했어요.')) }, [url])
  const copy = () => navigator.clipboard.writeText(url).then(() => setMsg('링크를 복사했어요.'), () => setMsg('복사하지 못했어요. 주소를 직접 골라 복사해 주세요.'))
  return (
    <div className="grid items-start gap-6 sm:grid-cols-[14rem_minmax(0,1fr)]">
      {src && <img src={src} width={224} height={224} alt={`${wiki.title} 참여 QR코드`} className="border border-line" />}
      <div>
        <p className="text-muted">참여 코드</p>
        <p className="text-4xl font-extrabold text-teal">{wiki.code}</p>
        <p className="mt-3 break-all text-sm">{url}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-main" onClick={() => big.current?.showModal()}>화면에 크게 띄우기</button>
          <button className="btn" onClick={copy}>링크 복사</button>
          {src && <a className="btn" href={src} download={`쌤위키-${wiki.code}.png`}>QR 이미지 저장</a>}
        </div>
        <p className="mt-2 text-sm text-teal" role="status">{msg}</p>
        {be.mode !== 'firebase' && <p className="err-box mt-3">{be.mode === 'demo' ? '체험 위키의 QR코드예요. 다른 기기에서 열면 그 기기만의 체험 데이터가 보여요.' : '시험 모드라서 다른 기기에서 이 QR코드를 찍으면 위키를 찾을 수 없어요. Firebase를 연결하면 실제로 쓸 수 있어요.'}</p>}
        <p className="mt-3 text-sm"><Link to={`${base}/w/${wiki.code}`}>학생 화면 열어 보기</Link></p>
      </div>
      <dialog ref={big} className="dialog text-center" aria-label="참여 QR코드 크게 보기">
        <p className="text-xl font-bold">{wiki.title}</p>
        {src && <img src={src} alt="" className="mx-auto w-full max-w-[min(22rem,55vh)]" />}
        <p className="text-5xl font-extrabold text-teal">{wiki.code}</p>
        <button className="btn mt-4" onClick={() => big.current?.close()}>닫기</button>
      </dialog>
    </div>
  )
}

function Settings({ wiki, posts, act, onSaved }: { wiki: Wiki; posts: Post[]; act: Act; onSaved: (w: Wiki) => void }) {
  const { be, base } = useBackend()
  const nav = useNavigate()
  const ask = useAsk()
  const used = useMemo(() => new Set(posts.map((p) => p.sectionId)), [posts])
  const remove = async () => {
    if (await ask({ title: `"${wiki.title}" 위키를 삭제할까요?`, body: `학생 글 ${posts.length}개와 공개본이 모두 지워지고, 되돌릴 수 없어요.\nPDF를 먼저 저장했는지 확인해 주세요.`, action: '모두 삭제', danger: true }))
      await act(async () => { await be.deleteWiki(wiki.code); nav(`${base}/teacher`, { replace: true }) })
  }
  const { code: _c, ownerUid: _o, createdAt: _t, ...input } = wiki
  return (
    <div className="max-w-3xl">
      <WikiForm initial={input} used={used} submitLabel="저장" onSubmit={async (w) => { await be.updateWiki(wiki.code, w); onSaved({ ...wiki, ...w }) }} />
      <section className="mt-12 border-t border-line pt-6">
        <h2 className="text-xl">위키 삭제</h2>
        <p className="mb-3 mt-1">학생 글은 PDF로 저장한 뒤 서버에서 지우는 게 좋아요. 자동으로 지워지지 않아요.</p>
        <button className="btn btn-pen" onClick={remove}>위키와 학생 글 모두 삭제</button>
      </section>
    </div>
  )
}
