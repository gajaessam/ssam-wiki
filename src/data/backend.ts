import type { Curation, DocData, Post, Wiki, WikiInput } from '../lib/types'

export interface Teacher { uid: string; name: string; approved: boolean }
export type Unsub = () => void

export interface Backend {
  mode: 'demo' | 'local' | 'firebase'
  watchTeacher(cb: (t: Teacher | null) => void): Unsub
  signIn(): Promise<void>
  signOut(): Promise<void>
  redeemInvite(code: string): Promise<void>

  listWikis(uid: string): Promise<Wiki[]>
  getWiki(code: string): Promise<Wiki | null>
  createWiki(uid: string, w: WikiInput): Promise<string>
  updateWiki(code: string, w: Partial<WikiInput>): Promise<void>
  deleteWiki(code: string): Promise<void>

  watchPosts(code: string, cb: (p: Post[]) => void, err: (e: unknown) => void): Unsub
  watchCuration(code: string, cb: (c: Curation) => void, err: (e: unknown) => void): Unsub
  curate(code: string, patch: Curation): Promise<void>
  watchBlocked(code: string, cb: (uids: string[]) => void, err: (e: unknown) => void): Unsub
  setBlocked(code: string, uid: string, blocked: boolean): Promise<void>

  studentId(): Promise<string>
  /** 이 기기에서 학생 연결을 끊는다. 쓴 글은 서버에 남지만 이 기기에서는 더 볼 수 없다. */
  endStudent(): Promise<void>
  myPosts(code: string): Promise<Post[]>
  savePost(code: string, sectionId: string, slot: number, text: string): Promise<Post>
  deletePost(code: string, id: string): Promise<void>

  getPublished(code: string): Promise<DocData | null>
  setPublished(code: string, d: DocData | null): Promise<void>
}

export class UserError extends Error {}

export function errorText(e: unknown): string {
  if (e instanceof UserError) return e.message
  const code = (e as { code?: string })?.code ?? ''
  if (code.includes('permission-denied')) return '권한이 없거나 참여할 수 없는 상태예요. 참여 기간이 끝났거나 선생님이 작성을 막았을 수 있어요.'
  if (code.includes('resource-exhausted')) return '오늘 사용할 수 있는 양을 모두 썼어요. 쓰던 글은 이 기기에 남아 있으니 내일 다시 저장해 주세요.'
  if (code.includes('too-many-requests')) return '이 네트워크에서 한꺼번에 많은 사람이 접속했어요. 잠시 뒤에 다시 시도해 주세요.'
  if (code.includes('unavailable') || code.includes('network')) return '인터넷 연결을 확인하고 다시 시도해 주세요.'
  if (code.includes('popup')) return '로그인 창이 닫혔거나 차단됐어요. 다시 눌러 주세요.'
  console.error(e)
  return '문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요.'
}
