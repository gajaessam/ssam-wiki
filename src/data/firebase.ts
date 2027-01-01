import { initializeApp } from 'firebase/app'
import { browserPopupRedirectResolver, getAuth, GoogleAuthProvider, onAuthStateChanged, signInAnonymously, signInWithPopup, signOut } from 'firebase/auth'
import {
  collection, deleteDoc, doc, getDoc, getDocs, getFirestore, increment, limit, onSnapshot, query, serverTimestamp,
  setDoc, Timestamp, updateDoc, where, writeBatch, type DocumentData, type DocumentReference,
} from 'firebase/firestore'
import type { Curation, DocData, Post, Wiki, WikiInput } from '../lib/types'
import { MAX_MEMBERS } from '../lib/types'
import { newCode } from '../lib/text'
import { UserError, type Backend, type Teacher } from './backend'

const env = import.meta.env
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID,
}

// 같은 브라우저에서 교사 로그인이 학생의 익명 로그인을 덮어쓰지 않도록 앱을 둘로 나눈다.
const tApp = initializeApp(config, 'teacher')
const sApp = initializeApp(config, 'student')
const tAuth = getAuth(tApp), sAuth = getAuth(sApp)
const tdb = getFirestore(tApp), sdb = getFirestore(sApp)

const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : 0)
const toPost = (id: string, d: DocumentData): Post => ({
  id, authorId: d.authorId, sectionId: d.sectionId, text: d.text, createdAt: ms(d.createdAt), updatedAt: ms(d.updatedAt),
})
const withIds = <T extends Partial<WikiInput>>(w: T) => (w.sections ? { ...w, sectionIds: w.sections.filter((s) => !s.hidden).map((s) => s.id) } : w)

async function student() {
  await sAuth.authStateReady()
  return (sAuth.currentUser ?? (await signInAnonymously(sAuth)).user).uid
}
const teacherWiki = (code: string) => doc(tdb, 'wikis', code)

export const firebaseBackend: Backend = {
  mode: 'firebase',
  watchTeacher(cb) {
    let live = true
    const un = onAuthStateChanged(tAuth, async (u) => {
      if (!u) return cb(null)
      let approved = false
      try { approved = (await getDoc(doc(tdb, 'teachers', u.uid))).exists() } catch (e) { console.error(e) }
      const t: Teacher = { uid: u.uid, name: u.displayName ?? '선생님', approved }
      if (live && tAuth.currentUser?.uid === u.uid) cb(t)
    })
    return () => { live = false; un() }
  },
  async signIn() { await signInWithPopup(tAuth, new GoogleAuthProvider(), browserPopupRedirectResolver) },
  async signOut() { await signOut(tAuth) },
  async redeemInvite(code) {
    const u = tAuth.currentUser
    if (!u) throw new UserError('먼저 로그인해 주세요.')
    if (!/^[A-Za-z0-9-]{4,40}$/.test(code)) throw new UserError('초대 코드를 다시 확인해 주세요.')
    try { await setDoc(doc(tdb, 'teachers', u.uid), { invite: code, createdAt: serverTimestamp() }) }
    catch (e) {
      if ((e as { code?: string }).code === 'permission-denied') throw new UserError('쓸 수 없는 초대 코드예요. 코드를 다시 확인해 주세요.')
      throw e
    }
  },

  async listWikis(uid) {
    const r = await getDocs(query(collection(tdb, 'wikis'), where('ownerUid', '==', uid), limit(50)))
    return r.docs.map((d) => d.data() as Wiki).sort((a, b) => b.createdAt - a.createdAt)
  },
  async getWiki(code) {
    if (!code) return null
    let db = tdb
    await tAuth.authStateReady()
    if (!tAuth.currentUser) { await student(); db = sdb }
    const d = await getDoc(doc(db, 'wikis', code))
    return d.exists() ? (d.data() as Wiki) : null
  },
  async createWiki(uid, w) {
    const code = newCode()
    if ((await getDoc(teacherWiki(code))).exists()) throw new UserError('참여 코드가 겹쳤어요. 한 번 더 눌러 주세요.')
    const b = writeBatch(tdb)
    b.set(teacherWiki(code), { ...withIds(w), code, ownerUid: uid, createdAt: Date.now() })
    b.set(doc(tdb, 'wikis', code, 'meta', 'count'), { n: 0 })
    await b.commit()
    return code
  },
  async updateWiki(code, w) { await updateDoc(teacherWiki(code), withIds(w) as DocumentData) },
  async deleteWiki(code) {
    const refs: DocumentReference[] = []
    for (const c of ['posts', 'members']) refs.push(...(await getDocs(collection(tdb, 'wikis', code, c))).docs.map((d) => d.ref))
    for (let i = 0; i < refs.length; i += 400) {
      const b = writeBatch(tdb)
      refs.slice(i, i + 400).forEach((r) => b.delete(r))
      await b.commit()
    }
    const b = writeBatch(tdb)
    b.delete(doc(tdb, 'wikis', code, 'private', 'curation'))
    b.delete(doc(tdb, 'wikis', code, 'meta', 'count'))
    b.delete(doc(tdb, 'published', code))
    b.delete(teacherWiki(code))
    await b.commit()
  },

  watchPosts(code, cb, err) {
    return onSnapshot(query(collection(tdb, 'wikis', code, 'posts'), limit(2000)), (s) => cb(s.docs.map((d) => toPost(d.id, d.data()))), err)
  },
  watchCuration(code, cb, err) {
    return onSnapshot(doc(tdb, 'wikis', code, 'private', 'curation'), (d) => cb((d.data()?.items ?? {}) as Curation), err)
  },
  async curate(code, patch) { await setDoc(doc(tdb, 'wikis', code, 'private', 'curation'), { items: patch }, { merge: true }) },
  watchBlocked(code, cb, err) {
    return onSnapshot(query(collection(tdb, 'wikis', code, 'members'), where('blocked', '==', true)), (s) => cb(s.docs.map((d) => d.id)), err)
  },
  async setBlocked(code, uid, blocked) { await updateDoc(doc(tdb, 'wikis', code, 'members', uid), { blocked }) },

  studentId: student,
  async endStudent() { await sAuth.authStateReady(); await signOut(sAuth) },
  async myPosts(code) {
    const me = await student()
    const r = await getDocs(query(collection(sdb, 'wikis', code, 'posts'), where('authorId', '==', me)))
    return r.docs.map((d) => toPost(d.id, d.data()))
  },
  async savePost(code, sectionId, slot, text) {
    const me = await student()
    const member = doc(sdb, 'wikis', code, 'members', me)
    const m = await getDoc(member)
    if (m.data()?.blocked) throw new UserError('선생님이 이 기기의 글쓰기를 막았어요.')
    if (!m.exists()) {
      // 인원 제한을 보안 규칙이 확인할 수 있도록 참여 등록과 인원 수를 함께 쓴다.
      const count = doc(sdb, 'wikis', code, 'meta', 'count')
      const b = writeBatch(sdb)
      b.set(member, { blocked: false, joinedAt: serverTimestamp() })
      b.update(count, { n: increment(1) })
      try { await b.commit() } catch (e) {
        const c = await getDoc(count).catch(() => null)
        if ((c?.data()?.n ?? 0) >= MAX_MEMBERS) throw new UserError(`이 위키에는 ${MAX_MEMBERS}명까지 참여할 수 있어요.`)
        throw e
      }
    }
    const id = `${me}_${sectionId}_${slot}`
    const ref = doc(sdb, 'wikis', code, 'posts', id)
    const mine = await this.myPosts(code)
    if (mine.some((p) => p.id === id)) await updateDoc(ref, { text, updatedAt: serverTimestamp() })
    else await setDoc(ref, { authorId: me, sectionId, text, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    return toPost(id, (await getDoc(ref)).data()!)
  },
  async deletePost(code, id) {
    await deleteDoc(doc(sAuth.currentUser && id.startsWith(sAuth.currentUser.uid + '_') ? sdb : tdb, 'wikis', code, 'posts', id))
  },

  async getPublished(code) {
    if (!code) return null
    const d = await getDoc(doc(sdb, 'published', code))
    return d.exists() ? (d.data() as DocData) : null
  },
  async setPublished(code, d) {
    const ref = doc(tdb, 'published', code)
    if (d) await setDoc(ref, d); else await deleteDoc(ref)
  },
}
