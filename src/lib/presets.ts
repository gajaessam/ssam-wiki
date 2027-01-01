import type { EntryStyle, Section } from './types'

type Seed = [title: string, prompt: string, style: EntryStyle, maxLen: number, priv?: boolean]

const S = {
  line: ['한 줄 소개', '우리 선생님은 어떤 사람인가요?', 'bullet', 50],
  words: ['자주 하는 말', '올해 선생님에게 가장 많이 들은 말은?', 'quote', 100],
  thanks: ['고마웠던 일', '선생님에게 고마웠던 일이 있다면? 사소한 것도 좋아요.', 'para', 150],
  day: ['기억나는 일', '올해 우리 반에서 가장 기억에 남는 일은?', 'para', 150],
  intro: ['개요', '이 선생님을 백과사전 첫 문장처럼 소개한다면?', 'bullet', 50],
  trait: ['특징', '우리 반만 아는 선생님의 습관이나 버릇은?', 'bullet', 150],
  quote: ['어록', '선생님 말투 그대로, 가장 자주 듣는 말은?', 'quote', 50],
  lesson: ['수업 스타일', '선생님 수업에서만 볼 수 있는 장면은?', 'bullet', 150],
  tips: ['공략법', '내년에 이 선생님을 만날 후배에게 줄 꿀팁은?', 'bullet', 150],
  issue: ['사소한 논란', '웃고 넘길 수 있는 귀여운 의혹은? (예: 민트초코를 좋아한다는 의혹)', 'bullet', 150],
  mark: ['트레이드마크', '선생님 하면 떠오르는 물건이나 스타일은?', 'bullet', 150],
  feat: ['주요 업적', '올해 선생님과 함께 해낸 일 중 자랑하고 싶은 것은?', 'para', 150],
  trivia: ['여담', '그 밖에 기억하고 싶은 재미있는 에피소드는?', 'para', 150],
  last: ['마지막 한마디', '선생님에게 하고 싶은 말을 자유롭게 써 주세요.', 'para', 300, true],
} satisfies Record<string, Seed>

export const LIBRARY = S as Record<string, Seed>

export const newId = () => 's' + Math.random().toString(36).slice(2, 9)

export function toSection([title, prompt, style, maxLen, priv = false]: Seed): Section {
  return { id: newId(), title, prompt, style, maxLen, private: priv, hidden: false }
}

export const PRESETS = [
  { id: 'rolling', name: '롤링페이퍼형', desc: '올해 있었던 일과 하고 싶은 말을 모아요', seeds: [S.line, S.words, S.day, S.thanks, S.last] as Seed[] },
  { id: 'wiki', name: '백과사전형', desc: '특징과 어록을 위키답게 정리해요', seeds: [S.intro, S.trait, S.quote, S.lesson, S.tips, S.issue, S.last] as Seed[] },
  { id: 'blank', name: '직접 만들기', desc: '빈 문항에서 시작해요', seeds: [['', '', 'bullet', 150]] as Seed[] },
]
