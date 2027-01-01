import { Fragment, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { DocData, DocEntry, DocSection } from '../lib/types'
import { parse, ymdhm } from '../lib/text'

const SHOWN = 5
interface Note { n: number; text: string; sec: string }

export function WikiDoc({ doc, editHref, actions }: { doc: DocData; editHref?: (id: string) => string | null; actions?: ReactNode }) {
  const root = useRef<HTMLElement>(null)
  const [tocOpen, setTocOpen] = useState(true)
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const [more, setMore] = useState<Record<string, boolean>>({})
  const [pop, setPop] = useState<Note | null>(null)
  const dlg = useRef<HTMLDialogElement>(null)

  const { rendered, notes } = useMemo(() => {
    const notes: Note[] = []
    const rendered = new Map<string, ({ v: string } | Note)[]>()
    for (const s of doc.sections) for (const e of s.entries) {
      rendered.set(e.id, parse(e.text.trim()).map((t) => {
        if (t.t === 'text') return { v: t.v }
        const note = { n: notes.length + 1, text: t.v, sec: s.id }
        notes.push(note)
        return note
      }))
    }
    return { rendered, notes }
  }, [doc])

  const go = (id: string) => {
    const el = root.current?.querySelector<HTMLElement>(`[id="${id}"]`)
    el?.scrollIntoView()
    el?.focus({ preventScroll: true })
  }
  const backTo = (n: Note) => {
    setClosed((c) => ({ ...c, [n.sec]: false })); setMore((m) => ({ ...m, [n.sec]: true }))
    setTimeout(() => go(`ref-${n.n}`), 30)
  }
  const openNote = (n: Note) => { setPop(n); setTimeout(() => dlg.current?.showModal()) }

  const body = (e: DocEntry) => (
    <>
      {rendered.get(e.id)!.map((t, i) => 'n' in t
        ? <button key={i} id={`ref-${t.n}`} className="noteref" title={t.text} aria-label={`각주 ${t.n}`} onClick={() => openNote(t)}>[{t.n}]</button>
        : <Fragment key={i}>{t.v}</Fragment>)}
      {e.count > 1 && <span className="ml-1.5 text-sm text-muted">(학생 {e.count}명 증언)</span>}
    </>
  )

  const section = (s: DocSection, i: number) => {
    const isClosed = closed[s.id]
    const cls = (k: number) => (k >= SHOWN && !more[s.id] ? 'more-item hidden' : '')
    const href = editHref?.(s.id)
    return (
      <section key={s.id} className="mt-7">
        <h2 id={`sec-${s.id}`} tabIndex={-1} className="flex items-baseline gap-2 border-b border-line pb-1 text-[1.375rem]">
          <button className="min-w-0 text-left" aria-expanded={!isClosed} onClick={() => setClosed((c) => ({ ...c, [s.id]: !isClosed }))}>
            <span className="text-teal">{i + 1}.</span> {s.title}
          </button>
          {s.private && <span className="tag">비공개</span>}
          {href && <Link className="no-print ml-auto shrink-0 text-sm font-normal" to={href}>[편집]</Link>}
        </h2>
        <div className={`sec-body pt-2.5 ${isClosed ? 'hidden' : ''}`}>
          {!s.entries.length && <p className="text-muted">아직 밝혀지지 않음</p>}
          {s.style === 'para'
            ? s.entries.map((e, k) => <p key={e.id} className={`entry mb-3 whitespace-pre-line ${cls(k)}`}>{body(e)}</p>)
            : s.entries.length > 0 && (
              <ul className={s.style === 'quote' ? 'space-y-2' : 'list-disc space-y-1.5 pl-5 marker:text-muted'}>
                {s.entries.map((e, k) => (
                  <li key={e.id} className={`whitespace-pre-line ${s.style === 'quote' ? 'text-[1.0625rem] font-semibold' : ''} ${cls(k)}`}>
                    {s.style === 'quote' ? <>“{body(e)}”</> : body(e)}
                  </li>
                ))}
              </ul>
            )}
          {s.entries.length > SHOWN && (
            <button className="no-print link" onClick={() => setMore((m) => ({ ...m, [s.id]: !m[s.id] }))}>
              {more[s.id] ? '접기' : `${s.entries.length - SHOWN}개 더 보기`}
            </button>
          )}
        </div>
      </section>
    )
  }

  const rows = [
    ['학교급', [doc.school, doc.grade].filter(Boolean).join(' ')], ['학급', doc.className], ['학년도', doc.year],
    ...doc.profile.map((p) => [p.label, p.value]), ['기록한 학생', doc.contributors ? `${doc.contributors}명` : ''],
  ].filter(([a, b]) => a && b)

  return (
    <article className="doc" ref={root}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b-2 border-teal pb-2">
        <div className="min-w-0">
          <h1 className="text-[1.875rem]">{doc.title}</h1>
          <p className="text-sm text-muted">최근 수정 시각: {ymdhm(doc.updatedAt)}</p>
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>

      <table className="infobox">
        <caption>{doc.teacherName}</caption>
        <tbody>{rows.map(([a, b], i) => <tr key={i}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody>
      </table>

      <nav aria-label="목차" className="inline-block min-w-52 max-w-full border border-line px-4 py-3">
        <div className="flex items-center gap-3 font-bold">목차
          <button className="no-print text-sm font-normal text-teal hover:underline" aria-expanded={tocOpen} onClick={() => setTocOpen(!tocOpen)}>[{tocOpen ? '접기' : '펼치기'}]</button>
        </div>
        {tocOpen && (
          <ol className="mt-1">
            {doc.sections.map((s, i) => (
              <li key={s.id}><button className="py-0.5 text-left hover:underline" onClick={() => { setClosed((c) => ({ ...c, [s.id]: false })); go(`sec-${s.id}`) }}><span className="text-teal">{i + 1}.</span> {s.title}</button></li>
            ))}
          </ol>
        )}
      </nav>

      {doc.sections.map(section)}

      {notes.length > 0 && (
        <section className="clear-both mt-9 border-t border-line pt-3 text-[0.9375rem]" aria-label="각주">
          <ol>
            {notes.map((n) => (
              <li key={n.n}><button className="mr-1.5 text-teal hover:underline" aria-label={`각주 ${n.n}의 본문으로`} onClick={() => backTo(n)}>[{n.n}]</button>{n.text}</li>
            ))}
          </ol>
        </section>
      )}

      {pop && (
        <dialog ref={dlg} className="dialog no-print" aria-label={`각주 ${pop.n}`} onClose={() => setPop(null)} onClick={(e) => { if (e.target === dlg.current) dlg.current?.close() }}>
          <p><span className="font-bold text-teal">[{pop.n}]</span> {pop.text}</p>
          <div className="mt-4 text-right"><button className="btn btn-sm" onClick={() => dlg.current?.close()}>닫기</button></div>
        </dialog>
      )}
    </article>
  )
}
