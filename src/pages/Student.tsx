import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useBackend, useWiki } from '../data/context'
import { errorText } from '../data/backend'
import { bodyOf, checkText, cleanNote, normCode, notesOf, parse, phaseOf, ymd, ymdhm } from '../lib/text'
import { MAX_NOTES, MAX_POSTS_PER_SECTION, type DocData, type Post, type Section } from '../lib/types'
import { Loading, useAsk, useTitle } from '../components/ui'
import { WikiDoc } from '../components/WikiDoc'

/** 본문 안의 각주를 짧은 표시와 함께 보여 준다. */
export function PostText({ text }: { text: string }) {
  let n = 0
  const toks = parse(text)
  return (
    <>
      <p className="whitespace-pre-line">{toks.map((t, i) => t.t === 'text' ? <span key={i}>{t.v}</span> : <sup key={i} className="text-teal">[각주 {++n}]</sup>)}</p>
      {notesOf(text).map((x, i) => <p key={i} className="text-sm text-muted">[각주 {i + 1}] {x}</p>)}
    </>
  )
}

function Editor({ section, draftKey, initial, onSave, onCancel }: {
  section: Section; draftKey: string; initial: string; onSave: (t: string) => Promise<void>; onCancel: () => void
}) {
  const [text, setText] = useState(() => localStorage.getItem(draftKey) ?? initial)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const ta = useRef<HTMLTextAreaElement>(null)
  const pos = useRef(text.length)
  const restored = useRef(localStorage.getItem(draftKey) !== null)
  useEffect(() => { ta.current?.focus() }, [])
  const change = (v: string) => { setText(v); setErr(''); localStorage.setItem(draftKey, v) }
  const len = bodyOf(text).trim().length
  const addNote = () => {
    const c = cleanNote(note ?? '')
    if (!c) return
    change(`${text.slice(0, pos.current)}[* ${c}]${text.slice(pos.current)}`)
    pos.current += c.length + 4
    setNote(null)
    ta.current?.focus()
  }
  const save = async () => {
    const e = checkText(text, section.maxLen)
    if (e) return setErr(e)
    setBusy(true)
    try { await onSave(text.trim()); localStorage.removeItem(draftKey) } catch (x) { setErr(errorText(x)); setBusy(false) }
  }
  return (
    <div className="mt-3">
      <label className="sr-only" htmlFor={draftKey}>{section.title} 글</label>
      <textarea id={draftKey} ref={ta} className="field min-h-28" value={text} onChange={(e) => { pos.current = e.target.selectionStart; change(e.target.value) }}
        onSelect={(e) => { pos.current = e.currentTarget.selectionStart }} />
      <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-sm text-muted">
        <span>{localStorage.getItem(draftKey) !== null ? (restored.current ? '쓰던 글을 불러왔어요. 계속 임시 저장돼요.' : '이 기기에 임시 저장했어요.') : ' '}</span>
        <span className={len > section.maxLen ? 'font-bold text-pen' : ''}>{len}/{section.maxLen}자</span>
      </div>
      {note !== null && (
        <div className="mt-2 rounded-ctl bg-wash p-3">
          <label className="label" htmlFor="note">각주 내용</label>
          <div className="flex gap-2">
            <input id="note" className="field" autoFocus maxLength={100} placeholder="예: 실제로 일찍 끝난 적은 없다." value={note} onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addNote() } }} />
            <button className="btn" onClick={addNote} disabled={!note.trim()}>넣기</button>
          </div>
          <p className="mt-1 text-sm text-muted">글에서 커서가 있던 자리에 [* 내용] 모양으로 들어가요.</p>
        </div>
      )}
      {err && <p className="err-box mt-2" role="alert">{err}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn btn-main" onClick={save} disabled={busy}>{busy ? '저장하는 중' : '저장'}</button>
        <button className="btn" onClick={() => setNote(note === null ? '' : null)} disabled={note === null && notesOf(text).length >= MAX_NOTES}>{note === null ? '각주 달기' : '각주 닫기'}</button>
        <button className="btn" onClick={onCancel}>닫기</button>
      </div>
    </div>
  )
}

export function Write() {
  const code = normCode(useParams().code ?? '')
  const [q] = useSearchParams()
  const { be, base } = useBackend()
  const { wiki, error } = useWiki(code)
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [me, setMe] = useState('')
  const [pub, setPub] = useState(false)
  const [err, setErr] = useState('')
  const [edit, setEdit] = useState<{ sec: string; slot: number } | null>(null)
  const ask = useAsk()
  const nav = useNavigate()
  useTitle(wiki ? `${wiki.title} 글쓰기` : '쌤위키')

  const found = !!wiki
  useEffect(() => {
    if (!found) return
    let live = true
    Promise.all([be.studentId(), be.myPosts(code), be.getPublished(code)]).then(([id, p, d]) => {
      if (!live) return
      setMe(id); setPosts(p); setPub(!!d)
    }, (e) => live && setErr(errorText(e)))
    return () => { live = false }
  }, [be, code, found])
  const want = q.get('s')
  useEffect(() => { if (want && posts) document.getElementById(`q-${want}`)?.scrollIntoView() }, [want, !posts])

  if (error || err) return <Loading error={error || err} />
  if (wiki === undefined || (wiki && !posts)) return <Loading />
  if (!wiki || !posts) return <div className="page"><h1 className="text-2xl">위키를 찾을 수 없어요</h1><p className="mt-2">참여 코드 {code}를 다시 확인해 주세요.</p><Link className="btn mt-4" to="/join">코드 다시 입력</Link></div>

  const secs = wiki.sections.filter((s) => !s.hidden)
  const phase = phaseOf(wiki)
  const open = phase === 'open'
  const done = new Set(posts.filter((p) => secs.some((s) => s.id === p.sectionId)).map((p) => p.sectionId)).size
  // 글이 한 문항에 몰리지 않도록 기기마다 다른 문항 두 개를 추천한다.
  const seed = [...me].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  const rec = new Set([secs[seed % secs.length]?.id, secs[(seed + 1 + (seed >> 8) % Math.max(1, secs.length - 1)) % secs.length]?.id])
  const slotOf = (p: Post) => Number(p.id.slice(-1))

  const save = async (sec: string, slot: number, text: string) => {
    const p = await be.savePost(code, sec, slot, text)
    setPosts((o) => [...o!.filter((x) => x.id !== p.id), p])
    setEdit(null)
  }
  const del = async (p: Post) => {
    if (!(await ask({ title: '이 글을 지울까요?', body: '지운 글은 되돌릴 수 없어요.', action: '지우기', danger: true }))) return
    try { await be.deletePost(code, p.id); setPosts((o) => o!.filter((x) => x.id !== p.id)) } catch (e) { setErr(errorText(e)) }
  }

  const finish = async () => {
    const drafts = Object.keys(localStorage).filter((k) => k.startsWith(`ssamwiki-draft:${be.mode}:`))
    const unsaved = drafts.length ? '저장하지 않은 임시 글은 지워져요.\n' : ''
    if (!(await ask({ title: '다 썼나요?', body: `${unsaved}저장한 글은 선생님에게 그대로 전해져요. 이 기기에서는 내 글이 더 보이지 않고, 고치거나 지울 수도 없어요.`, action: '다 썼어요' }))) return
    try {
      await be.endStudent()
      drafts.forEach((k) => localStorage.removeItem(k))
      nav(`${base}/done/${code}`, { replace: true })
    } catch (e) { setErr(errorText(e)) }
  }

  return (
    <div className="page max-w-3xl">
      <h1 className="text-[1.75rem]">{wiki.title}</h1>
      <p className="text-muted">{[wiki.year, wiki.grade, wiki.className].filter(Boolean).join(' ')}</p>
      {pub && <p className="note-box mt-4">완성된 위키가 공개됐어요. <Link className="font-bold" to={`${base}/wiki/${code}`}>위키 보러 가기</Link></p>}
      {!open && <p className="note-box mt-4" role="status">{phase === 'before' ? `${ymd(wiki.startAt)}부터 쓸 수 있어요.` : '글쓰기가 끝났어요. 참여해 줘서 고마워요.'}</p>}
      {open && (
        <div className="mt-4 rounded-ctl bg-wash px-4 py-3">
          <p><strong>문항을 2개 이상 골라 써 주세요.</strong> {ymd(wiki.endAt)}까지 고칠 수 있어요. {done > 0 && <span className="text-teal">지금까지 {done}개 문항에 썼어요.</span>}</p>
          <ul className="mt-1 list-disc pl-5 text-[0.9375rem]">
            <li>친구들에게는 익명이에요. 선생님은 모든 글을 확인하고, 이름 없이 같은 사람이 쓴 글끼리 묶어서 봐요.</li>
            <li>이름, 번호, 연락처는 쓰지 말아 주세요.</li>
            <li>글은 지금 쓰는 이 기기의 같은 브라우저에서만 고치거나 지울 수 있어요.</li>
            <li>여럿이 함께 쓰는 기기라면, 끝난 뒤 꼭 맨 아래 “다 썼어요”를 눌러 주세요.</li>
          </ul>
          <p className="mt-1 text-[0.9375rem]"><Link to="/privacy">무엇이 저장되나요?</Link></p>
        </div>
      )}
      <ol className="mt-6 border-t border-line">
        {secs.map((s, i) => {
          const mine = posts.filter((p) => p.sectionId === s.id).sort((a, b) => a.createdAt - b.createdAt)
          const free = Array.from({ length: MAX_POSTS_PER_SECTION }, (_, k) => k).find((k) => !mine.some((p) => slotOf(p) === k))
          const key = (slot: number) => `ssamwiki-draft:${be.mode}:${code}:${s.id}:${slot}`
          const isEd = (slot: number) => edit?.sec === s.id && edit.slot === slot
          const hasDraft = free !== undefined && !!localStorage.getItem(key(free))
          return (
            <li key={s.id} id={`q-${s.id}`} className="scroll-mt-16 border-b border-line py-5">
              <h2 className="text-lg"><span className="text-teal">{i + 1}.</span> {s.title}
                {s.private && <span className="tag ml-2 font-normal">선생님만 봐요</span>}
                {open && !mine.length && rec.has(s.id) && <span className="ml-2 rounded-ctl bg-teal-wash px-1.5 text-sm font-normal text-teal-deep">추천 문항</span>}
              </h2>
              <p>{s.prompt}</p>
              {mine.map((p) => isEd(slotOf(p)) && open
                ? <Editor key={p.id} section={s} draftKey={key(slotOf(p))} initial={p.text} onSave={(t) => save(s.id, slotOf(p), t)} onCancel={() => setEdit(null)} />
                : (
                  <div key={p.id} className="mt-3 rounded-ctl bg-wash px-4 py-3">
                    <PostText text={p.text} />
                    <div className="flex items-center gap-3 text-sm text-muted">{ymdhm(p.updatedAt)}
                      {open && <><button className="link" onClick={() => setEdit({ sec: s.id, slot: slotOf(p) })}>수정</button><button className="link text-pen" onClick={() => del(p)}>삭제</button></>}
                    </div>
                  </div>
                ))}
              {open && free !== undefined && (isEd(free)
                ? <Editor key={`new${free}`} section={s} draftKey={key(free)} initial="" onSave={(t) => save(s.id, free, t)} onCancel={() => setEdit(null)} />
                : <button className="btn mt-3" onClick={() => setEdit({ sec: s.id, slot: free })}>{hasDraft ? '쓰던 글 이어 쓰기' : mine.length ? '하나 더 쓰기' : '글쓰기'}</button>)}
            </li>
          )
        })}
      </ol>
      {(posts.length > 0 || open) && (
        <div className="mt-6">
          <button className="btn btn-main" onClick={finish}>다 썼어요</button>
          <p className="mt-2 text-sm text-muted">누르면 이 기기에서 내 글이 보이지 않게 돼요. 내 기기이고 나중에 고칠 생각이면 누르지 않아도 괜찮아요.</p>
        </div>
      )}
    </div>
  )
}

export function Done() {
  const code = normCode(useParams().code ?? '')
  const { base } = useBackend()
  useTitle('쌤위키')
  return (
    <div className="page max-w-3xl">
      <h1 className="text-[1.75rem]">글을 남겨 줘서 고마워요</h1>
      <p className="mt-2">저장한 글은 선생님에게 전해졌어요. 이제 이 기기에서는 내 글이 보이지 않으니, 다음 사람에게 건네도 괜찮아요.</p>
      <Link className="btn mt-5" to={`${base}/w/${code}`}>다음 사람 글쓰기</Link>
    </div>
  )
}

export function Published() {
  const code = normCode(useParams().code ?? '')
  const { be, base } = useBackend()
  const [doc, setDoc] = useState<DocData | null | undefined>(undefined)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [err, setErr] = useState('')
  useTitle(doc?.title ?? '쌤위키')
  useEffect(() => {
    let live = true
    be.getPublished(code).then((d) => {
      if (!live) return
      setDoc(d)
      if (d) be.getWiki(code).then((w) => { if (live && w && phaseOf(w) === 'open') setOpen(new Set(w.sections.filter((s) => !s.hidden).map((s) => s.id))) }, () => {})
    }, (e) => live && setErr(errorText(e)))
    return () => { live = false }
  }, [be, code])
  if (err || doc === undefined) return <Loading error={err} />
  if (!doc) return <div className="page"><h1 className="text-2xl">아직 공개되지 않은 위키예요</h1><p className="mt-2">선생님이 글을 고르고 공개하면 여기에서 볼 수 있어요.</p><Link className="btn mt-4" to={`${base}/w/${code}`}>글쓰기 화면으로</Link></div>
  return (
    <div className="page">
      <WikiDoc doc={doc} editHref={(id) => (open.has(id) ? `${base}/w/${code}?s=${id}` : null)} actions={<>
        {open.size > 0 && <Link className="btn btn-sm" to={`${base}/w/${code}`}>글쓰기</Link>}
        <button className="btn btn-sm" onClick={() => window.print()}>PDF 저장</button>
      </>} />
    </div>
  )
}
