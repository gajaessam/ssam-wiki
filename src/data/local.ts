import type { Curation, DocData, Post, Wiki, WikiInput } from '../lib/types'
import { MAX_MEMBERS } from '../lib/types'
import { newCode, phaseOf } from '../lib/text'
import { UserError, type Backend, type Teacher } from './backend'

export interface Store {
  wikis: Record<string, Wiki>
  posts: Record<string, Record<string, Post>>
  curation: Record<string, Curation>
  members: Record<string, Record<string, { blocked: boolean }>>
  published: Record<string, DocData>
}
const empty = (): Store => ({ wikis: {}, posts: {}, curation: {}, members: {}, published: {} })

/** 이 브라우저에만 저장하는 저장소. 체험과 시험 모드가 서로 다른 key를 쓴다. */
export class LocalBackend implements Backend {
  private subs = new Set<() => void>()
  constructor(public mode: 'demo' | 'local', private key: string, private seed: () => Store = empty) {
    window.addEventListener('storage', (e) => { if (e.key?.startsWith(key)) this.emit() })
  }

  private read(): Store {
    const raw = localStorage.getItem(this.key)
    if (raw) { try { return JSON.parse(raw) } catch { /* 손상된 데이터는 새로 시작 */ } }
    const s = this.seed()
    localStorage.setItem(this.key, JSON.stringify(s))
    return s
  }
  private write(fn: (s: Store) => void) {
    const s = this.read()
    fn(s)
    localStorage.setItem(this.key, JSON.stringify(s))
    this.emit()
  }
  private emit() { this.subs.forEach((f) => f()) }
  private watch(f: () => void) { this.subs.add(f); f(); return () => { this.subs.delete(f) } }
  reset() { localStorage.setItem(this.key, JSON.stringify(this.seed())); this.emit() }

  watchTeacher(cb: (t: Teacher | null) => void) {
    return this.watch(() => cb(this.mode === 'demo' || localStorage.getItem(this.key + ':teacher')
      ? { uid: 'local-teacher', name: this.mode === 'demo' ? '체험 교사' : '시험용 교사', approved: true } : null))
  }
  async signIn() { localStorage.setItem(this.key + ':teacher', '1'); this.emit() }
  async signOut() { localStorage.removeItem(this.key + ':teacher'); this.emit() }
  async redeemInvite() {}

  async listWikis() { return Object.values(this.read().wikis).sort((a, b) => b.createdAt - a.createdAt) }
  async getWiki(code: string) { return this.read().wikis[code] ?? null }
  async createWiki(uid: string, w: WikiInput) {
    const code = newCode()
    this.write((s) => { s.wikis[code] = { ...w, code, ownerUid: uid, createdAt: Date.now() } })
    return code
  }
  async updateWiki(code: string, w: Partial<WikiInput>) { this.write((s) => { Object.assign(s.wikis[code], w) }) }
  async deleteWiki(code: string) {
    this.write((s) => { for (const k of ['wikis', 'posts', 'curation', 'members', 'published'] as const) delete s[k][code] })
  }

  watchPosts(code: string, cb: (p: Post[]) => void) { return this.watch(() => cb(Object.values(this.read().posts[code] ?? {}))) }
  watchCuration(code: string, cb: (c: Curation) => void) { return this.watch(() => cb(this.read().curation[code] ?? {})) }
  async curate(code: string, patch: Curation) { this.write((s) => { s.curation[code] = { ...s.curation[code], ...patch } }) }
  watchBlocked(code: string, cb: (u: string[]) => void) {
    return this.watch(() => cb(Object.entries(this.read().members[code] ?? {}).filter(([, m]) => m.blocked).map(([u]) => u)))
  }
  async setBlocked(code: string, uid: string, blocked: boolean) { this.write((s) => { (s.members[code] ??= {})[uid] = { blocked } }) }

  async studentId() {
    const k = this.key + ':student'
    let id = localStorage.getItem(k)
    if (!id) localStorage.setItem(k, (id = 'u' + crypto.randomUUID().replace(/-/g, '')))
    return id
  }
  async endStudent() { localStorage.removeItem(this.key + ':student') }
  async myPosts(code: string) {
    const me = await this.studentId()
    return Object.values(this.read().posts[code] ?? {}).filter((p) => p.authorId === me)
  }
  async savePost(code: string, sectionId: string, slot: number, text: string) {
    const me = await this.studentId()
    const s = this.read()
    const w = s.wikis[code]
    if (!w || phaseOf(w) !== 'open') throw new UserError('지금은 글을 쓸 수 있는 기간이 아니에요.')
    const members = s.members[code] ?? {}
    if (members[me]?.blocked) throw new UserError('선생님이 이 기기의 글쓰기를 막았어요.')
    if (!members[me] && Object.keys(members).length >= MAX_MEMBERS) throw new UserError(`이 위키에는 ${MAX_MEMBERS}명까지 참여할 수 있어요.`)
    const id = `${me}_${sectionId}_${slot}`
    const prev = s.posts[code]?.[id]
    const now = Date.now()
    const post: Post = { id, authorId: me, sectionId, text, createdAt: prev?.createdAt ?? now, updatedAt: now }
    this.write((d) => { (d.posts[code] ??= {})[id] = post; (d.members[code] ??= {})[me] ??= { blocked: false } })
    return post
  }
  async deletePost(code: string, id: string) { this.write((s) => { delete s.posts[code]?.[id] }) }

  async getPublished(code: string) { return this.read().published[code] ?? null }
  async setPublished(code: string, d: DocData | null) { this.write((s) => { if (d) s.published[code] = d; else delete s.published[code] }) }
}
