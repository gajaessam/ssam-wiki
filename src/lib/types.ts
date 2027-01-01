export type EntryStyle = 'bullet' | 'quote' | 'para'

export interface Section {
  id: string
  title: string
  prompt: string
  style: EntryStyle
  maxLen: number
  /** 공개본에는 절대 들어가지 않는 문항 */
  private: boolean
  hidden: boolean
}

export interface WikiInput {
  title: string
  teacherName: string
  school: string
  grade: string
  className: string
  year: string
  startAt: number
  endAt: number
  closed: boolean
  profile: { label: string; value: string }[]
  sections: Section[]
}

export interface Wiki extends WikiInput {
  /** 참여 코드이자 문서 id */
  code: string
  ownerUid: string
  createdAt: number
}

export interface Post {
  id: string
  authorId: string
  sectionId: string
  text: string
  createdAt: number
  updatedAt: number
}

/** rev는 교사가 확인한 시점의 updatedAt. 학생이 이후 고치면 다시 확인 대상이 된다. */
export interface CurationItem { s: 'picked' | 'out'; rev: number; into: string | null }
export type Curation = Record<string, CurationItem>

export interface DocEntry { id: string; text: string; count: number }
export interface DocSection {
  id: string
  title: string
  style: EntryStyle
  private: boolean
  entries: DocEntry[]
}
export interface DocData {
  title: string
  teacherName: string
  school: string
  grade: string
  className: string
  year: string
  profile: { label: string; value: string }[]
  sections: DocSection[]
  contributors: number
  updatedAt: number
}

export const MAX_POSTS_PER_SECTION = 3
export const MAX_NOTES = 3
export const MAX_MEMBERS = 60
export const MAX_SECTIONS = 20
export const KEEP_DAYS = 30
