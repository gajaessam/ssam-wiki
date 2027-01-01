import { useState, type FormEvent } from 'react'
import type { EntryStyle, Section, WikiInput } from '../lib/types'
import { MAX_SECTIONS } from '../lib/types'
import { LIBRARY, PRESETS, toSection } from '../lib/presets'
import { dayEnd, dayStart, ymd } from '../lib/text'
import { errorText } from '../data/backend'
import { useAsk } from './ui'

const STYLES: Record<EntryStyle, string> = { bullet: '짧은 목록', quote: '인용문', para: '문단' }

export function freshInput(): WikiInput {
  const now = new Date()
  const y = now.getMonth() < 2 ? now.getFullYear() - 1 : now.getFullYear()
  const today = dayStart(ymd(Date.now()))
  return {
    title: '', teacherName: '', school: '중학교', grade: '', className: '', year: `${y}학년도`,
    startAt: today, endAt: dayEnd(ymd(today + 14 * 86400000)), closed: false,
    profile: [{ label: '담당 과목', value: '' }], sections: PRESETS[0].seeds.map(toSection),
  }
}

export function WikiForm({ initial, used, submitLabel, onSubmit }: {
  initial: WikiInput; used?: Set<string>; submitLabel: string; onSubmit: (w: WikiInput) => Promise<void>
}) {
  const [w, setW] = useState(initial)
  const [preset, setPreset] = useState(PRESETS[0].id)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const ask = useAsk()
  const isNew = !used
  const set = (p: Partial<WikiInput>) => { setW((o) => ({ ...o, ...p })); setSaved(false) }
  const setSec = (i: number, p: Partial<Section>) => set({ sections: w.sections.map((s, k) => (k === i ? { ...s, ...p } : s)) })
  const move = (i: number, d: number) => { const a = [...w.sections]; [a[i], a[i + d]] = [a[i + d], a[i]]; set({ sections: a }) }
  const text = (key: 'title' | 'teacherName' | 'grade' | 'className' | 'year', label: string, ph: string, required = false) => (
    <label className="block"><span className="label">{label}</span>
      <input className="field" value={w[key]} maxLength={40} placeholder={ph} required={required} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  )

  const choosePreset = async (id: string) => {
    if (JSON.stringify(w.sections.map((s) => s.title)) !== JSON.stringify(PRESETS.find((p) => p.id === preset)!.seeds.map((s) => s[0]))
      && !(await ask({ title: '문항 세트를 바꿀까요?', body: '지금까지 고친 문항은 사라져요.', action: '바꾸기' }))) return
    setPreset(id); set({ sections: PRESETS.find((p) => p.id === id)!.seeds.map(toSection) })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const sections = w.sections.map((s) => ({ ...s, title: s.title.trim(), prompt: s.prompt.trim() }))
    if (!w.teacherName.trim()) return setErr('선생님 이름이나 별명을 적어 주세요.')
    if (!sections.some((s) => !s.hidden)) return setErr('학생에게 보이는 문항이 하나 이상 필요해요.')
    if (sections.some((s) => !s.title)) return setErr('제목이 빈 문항이 있어요. 제목을 적거나 문항을 지워 주세요.')
    if (!(w.startAt < w.endAt)) return setErr('마감일은 시작일과 같거나 그 뒤여야 해요.')
    setErr(''); setBusy(true)
    try {
      const next = { ...w, teacherName: w.teacherName.trim(), title: w.title.trim() || `${w.teacherName.trim()} 선생님`, sections, profile: w.profile.filter((p) => p.label.trim() && p.value.trim()) }
      await onSubmit(next)
      setSaved(true)
    } catch (x) { setErr(errorText(x)) } finally { setBusy(false) }
  }

  const missing = Object.values(LIBRARY).filter((l) => !w.sections.some((s) => s.title === l[0]))
  return (
    <form onSubmit={submit} className="space-y-9">
      <section>
        <h2 className="mb-3 text-xl">기본 정보</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {text('teacherName', '선생님 이름 또는 별명', '예: 김하늘', true)}
          {text('title', '위키 제목', '비우면 "이름 선생님"으로 정해져요')}
          <label className="block"><span className="label">학교급</span>
            <select className="field" value={w.school} onChange={(e) => set({ school: e.target.value })}>
              {['초등학교', '중학교', '고등학교', '기타'].map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          {text('grade', '학년', '예: 2학년')}
          {text('className', '학급명', '예: 3반')}
          {text('year', '학년도', '예: 2026학년도')}
          <label className="block"><span className="label">참여 시작일</span>
            <input type="date" className="field" required value={ymd(w.startAt)} onChange={(e) => e.target.value && set({ startAt: dayStart(e.target.value) })} /></label>
          <label className="block"><span className="label">참여 마감일</span>
            <input type="date" className="field" required value={ymd(w.endAt)} onChange={(e) => e.target.value && set({ endAt: dayEnd(e.target.value) })} /></label>
        </div>
      </section>

      <section>
        <h2 className="text-xl">프로필 표</h2>
        <p className="mb-3 text-sm text-muted">문서 오른쪽 위 표에 들어가요. 빈 줄은 저장되지 않아요.</p>
        <div className="space-y-2">
          {w.profile.map((p, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2">
              <input className="field" aria-label={`프로필 ${i + 1} 항목`} placeholder="예: 별명" maxLength={20} value={p.label} onChange={(e) => set({ profile: w.profile.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} />
              <input className="field" aria-label={`프로필 ${i + 1} 내용`} placeholder="예: 걸어 다니는 주기율표" maxLength={80} value={p.value} onChange={(e) => set({ profile: w.profile.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)) })} />
              <button type="button" className="btn btn-pen" onClick={() => set({ profile: w.profile.filter((_, k) => k !== i) })}>삭제</button>
            </div>
          ))}
        </div>
        {w.profile.length < 10 && <button type="button" className="btn btn-sm mt-3" onClick={() => set({ profile: [...w.profile, { label: '', value: '' }] })}>줄 추가</button>}
      </section>

      <section>
        <h2 className="text-xl">문항</h2>
        <p className="mb-3 text-sm text-muted">학생들은 원하는 문항만 골라 써요. 5개 안팎이면 부담 없어요.</p>
        {isNew && (
          <div className="mb-4 grid gap-2 sm:grid-cols-3" role="group" aria-label="문항 세트">
            {PRESETS.map((p) => (
              <button type="button" key={p.id} aria-pressed={preset === p.id} onClick={() => choosePreset(p.id)}
                className={`rounded-ctl border px-4 py-3 text-left ${preset === p.id ? 'border-teal bg-teal-wash' : 'border-line hover:bg-wash'}`}>
                <span className="block font-bold">{p.name}</span><span className="text-sm text-muted">{p.desc}</span>
              </button>
            ))}
          </div>
        )}
        <ol className="border-t border-line">
          {w.sections.map((s, i) => {
            const has = used?.has(s.id)
            return (
              <li key={s.id} className={`border-b border-line py-4 ${s.hidden ? 'bg-wash' : ''}`}>
                <div className="flex gap-3">
                  <span className="w-6 pt-2 text-right font-bold text-teal">{i + 1}.</span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <input className="field font-semibold" aria-label={`문항 ${i + 1} 제목`} placeholder="목차 제목" maxLength={30} value={s.title} onChange={(e) => setSec(i, { title: e.target.value })} />
                    <input className="field" aria-label={`문항 ${i + 1} 질문`} placeholder="학생에게 보일 질문" maxLength={120} value={s.prompt} onChange={(e) => setSec(i, { prompt: e.target.value })} />
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                      <label>모양 <select className="ml-1 min-h-9 rounded-ctl border border-line px-1" value={s.style} onChange={(e) => setSec(i, { style: e.target.value as EntryStyle })}>
                        {Object.entries(STYLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                      <label>글자 수 <select className="ml-1 min-h-9 rounded-ctl border border-line px-1" value={s.maxLen} onChange={(e) => setSec(i, { maxLen: Number(e.target.value) })}>
                        {[50, 100, 150, 300, 500].map((n) => <option key={n} value={n}>{n}자</option>)}</select></label>
                      <label className="flex min-h-9 items-center gap-1.5"><input type="checkbox" className="size-4 accent-teal" checked={s.private} onChange={(e) => setSec(i, { private: e.target.checked })} />선생님만 보기</label>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" className="btn btn-sm" disabled={i === 0} onClick={() => move(i, -1)}>위로</button>
                      <button type="button" className="btn btn-sm" disabled={i === w.sections.length - 1} onClick={() => move(i, 1)}>아래로</button>
                      {has || s.hidden
                        ? <button type="button" className="btn btn-sm" onClick={() => setSec(i, { hidden: !s.hidden })}>{s.hidden ? '다시 보이기' : '숨기기'}</button>
                        : <button type="button" className="btn btn-sm btn-pen" onClick={() => set({ sections: w.sections.filter((_, k) => k !== i) })}>삭제</button>}
                      {has && <span className="text-sm text-muted">{s.hidden ? '숨긴 문항이에요. 글은 그대로 있어요.' : '학생 글이 있어서 삭제 대신 숨길 수 있어요.'}</span>}
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
        {w.sections.length < MAX_SECTIONS && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-sm" onClick={() => set({ sections: [...w.sections, toSection(['', '', 'bullet', 150])] })}>빈 문항 추가</button>
            {missing.map((m) => <button type="button" key={m[0]} className="btn btn-sm" onClick={() => set({ sections: [...w.sections, toSection(m)] })}>+ {m[0]}</button>)}
          </div>
        )}
      </section>

      {!isNew && (
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-teal" checked={w.closed} onChange={(e) => set({ closed: e.target.checked })} />마감일 전이라도 지금 글쓰기 닫기</label>
      )}
      {err && <p className="err-box" role="alert">{err}</p>}
      <div className="flex items-center gap-3">
        <button className="btn btn-main" disabled={busy}>{busy ? '저장하는 중' : submitLabel}</button>
        {saved && !isNew && <span role="status" className="text-teal">저장했어요.</span>}
      </div>
    </form>
  )
}
