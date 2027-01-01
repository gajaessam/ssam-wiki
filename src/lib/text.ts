/** 각주는 본문 안에 [* 내용] 형태로 저장한다. */
const NOTE = /\[\*\s*([^\]]*)\]/g

export type Token = { t: 'text'; v: string } | { t: 'note'; v: string }

export function parse(text: string): Token[] {
  const out: Token[] = []
  let last = 0
  for (const m of text.matchAll(NOTE)) {
    if (m.index > last) out.push({ t: 'text', v: text.slice(last, m.index) })
    if (m[1].trim()) out.push({ t: 'note', v: m[1].trim() })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) })
  return out
}

export const bodyOf = (text: string) => text.replace(NOTE, '')
export const notesOf = (text: string) => parse(text).filter((x) => x.t === 'note').map((x) => x.v)
export const cleanNote = (s: string) => s.replace(/[[\]\s]+/g, ' ').trim().slice(0, 100)

/** 보조 수단인 기본 필터. 최종 확인은 교사가 한다. '다시 발표', '시발점' 같은 말은 통과시킨다. */
const BAD = [
  /(?<!다)[시씨]발(?![점역표견전음])/, /ㅅ\s?ㅂ|ㅆ\s?ㅂ|ㅂ\s?ㅅ|ㅈ\s?ㄹ/, /병신/, /지랄/, /존나|졸라\s?(싫|짜증)/, /좆/,
  /개\s?새끼|이\s?새끼|새끼야/, /씹(새|년|할)/, /미친\s?(놈|년)/, /fuck|shit/i,
]
const CONTACT = [/01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/, /[\w.+-]+@[\w-]+\.[\w.]+/]

export function checkText(text: string, maxLen: number): string | null {
  const body = bodyOf(text).trim()
  if (!body) return '내용을 입력해 주세요.'
  if (body.length > maxLen) return `${maxLen}자까지 쓸 수 있어요. 지금 ${body.length}자예요.`
  const notes = notesOf(text)
  if (notes.length > 3) return '각주는 글 하나에 3개까지 달 수 있어요.'
  if (notes.some((n) => n.length > 100)) return '각주는 하나에 100자까지 쓸 수 있어요.'
  if (CONTACT.some((r) => r.test(text))) return '전화번호나 이메일은 쓸 수 없어요.'
  if (BAD.some((r) => r.test(text))) return '선생님께 전하기 어려운 표현이 들어 있어요. 다른 말로 바꿔 주세요.'
  return null
}

const p2 = (n: number) => String(n).padStart(2, '0')
export const ymd = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` }
export const ymdhm = (ms: number) => { const d = new Date(ms); return `${ymd(ms)} ${p2(d.getHours())}:${p2(d.getMinutes())}` }
export const dayStart = (s: string) => new Date(s + 'T00:00:00').getTime()
export const dayEnd = (s: string) => new Date(s + 'T23:59:59').getTime()

const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => ALPHA[n % ALPHA.length]).join('')
export const normCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)

export type Phase = 'before' | 'open' | 'ended' | 'closed'
export function phaseOf(w: { startAt: number; endAt: number; closed: boolean }, now = Date.now()): Phase {
  return w.closed ? 'closed' : now < w.startAt ? 'before' : now > w.endAt ? 'ended' : 'open'
}
