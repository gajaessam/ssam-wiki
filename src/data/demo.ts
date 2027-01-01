import { LIBRARY, toSection } from '../lib/presets'
import { buildDoc, toPublic } from '../lib/doc'
import type { Curation, Post, Wiki } from '../lib/types'
import type { Store } from './local'

export const DEMO_CODE = 'DEMQ26'
const DAY = 86400000

/** 모두 지어낸 인물과 글이다. */
export function demoStore(): Store {
  const now = Date.now()
  const keys = ['intro', 'trait', 'quote', 'lesson', 'tips', 'issue', 'trivia', 'mark', 'last']
  const wiki: Wiki = {
    code: DEMO_CODE, ownerUid: 'local-teacher', createdAt: now - 6 * DAY,
    title: '김하늘 선생님', teacherName: '김하늘', school: '중학교', grade: '2학년', className: '3반', year: '2026학년도',
    startAt: now - 6 * DAY, endAt: now + 14 * DAY, closed: false,
    profile: [{ label: '담당 과목', value: '과학' }, { label: '별명', value: '하늘쌤, 걸어 다니는 주기율표' }, { label: '주요 서식지', value: '과학실, 복도 끝 정수기 앞' }],
    sections: keys.map((k) => ({ ...toSection(LIBRARY[k]), id: k })),
  }
  const posts: Record<string, Post> = {}
  const cur: Curation = {}
  let n = 0
  const add = (who: number, sec: string, text: string, s: 'picked' | 'out' | null = 'picked', into: string | null = null) => {
    const slot = Object.values(posts).filter((p) => p.authorId === `d${who}` && p.sectionId === sec).length
    const id = `d${who}_${sec}_${slot}`
    const t = now - 5 * DAY + n++ * 3 * 3600000
    posts[id] = { id, authorId: `d${who}`, sectionId: sec, text, createdAt: t, updatedAt: t }
    if (s) cur[id] = { s, rev: t, into }
    return id
  }
  add(1, 'intro', '과학을 가르치지만 가끔 인생도 가르치는 2학년 3반 담임.[* 인생 쪽이 시험에는 안 나오지만 더 재미있다.]')
  const hw = add(2, 'trait', '숙제 검사를 절대 잊지 않으신다.[* 수학여행 다음 날에도 하셨다.]')
  add(3, 'trait', '숙제 검사는 무조건 하심', 'picked', hw)
  add(4, 'trait', '다 잊어도 숙제는 기억하신다', 'picked', hw)
  add(5, 'trait', '화가 나면 오히려 존댓말을 쓰신다. 가장 무서운 순간이다.')
  add(6, 'quote', '자, 이건 시험에 안 나오는데 중요한 거야.')
  add(7, 'quote', '5분만 일찍 끝내 줄게.[* 실제로 일찍 끝난 기록은 아직 없다.]')
  add(8, 'quote', '실패한 실험은 없어. 데이터가 생긴 거지.')
  add(1, 'lesson', '개념 설명보다 실험이 먼저다. 다 해 보고 나서 "왜 그럴까?"를 물어보신다.')
  add(9, 'lesson', '판서가 예술이다. 지우기 전에 사진 찍는 애들이 있다.')
  add(3, 'tips', '질문을 하면 정말 기뻐하신다. 수업이 길어질 수 있으니 점심시간 직전은 피할 것.')
  add(10, 'tips', '늦었을 때는 변명하지 말고 바로 죄송하다고 하면 웃고 넘어가 주신다.')
  add(11, 'issue', '민트초코를 좋아한다는 의혹이 있다.[* 본인은 "맛있는 걸 어떡하냐"며 사실상 인정했다.]')
  add(6, 'trivia', '체육대회 이어달리기에서 교사 대표로 나와 바통을 떨어뜨리셨다. 그래도 우리 반이 제일 크게 응원했다.')
  add(12, 'last', '3월에 말 걸어 주셔서 감사했어요. 그때 사실 학교 오기 싫었거든요.')
  add(8, 'trait', '커피가 식을 때까지 안 드신다. 항상 깜빡하신다.', null)
  add(13, 'tips', '과학실 앞자리에 앉으면 실험 도우미로 뽑힐 확률이 높다.', null)
  add(14, 'quote', '이해 안 되면 손 들어. 나도 가끔 안 돼.', null)
  add(12, 'trivia', '비 오는 날 우산을 세 개나 빌려주시고 본인은 뛰어가셨다.', null)
  add(5, 'last', '선생님 덕분에 과학이 조금 좋아졌어요. 조금이요.', null)
  add(9, 'issue', '선생님 재미없음', 'out')

  const curation = { [DEMO_CODE]: cur }
  return {
    wikis: { [DEMO_CODE]: wiki }, posts: { [DEMO_CODE]: posts }, curation, members: {},
    published: { [DEMO_CODE]: toPublic(buildDoc(wiki, Object.values(posts), cur, false)) },
  }
}
