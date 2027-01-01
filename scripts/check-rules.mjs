// 익명 사용자로 접근해 보안 규칙이 막아야 할 일을 막는지 확인한다. 실행: node --env-file=.env.local scripts/check-rules.mjs
import { initializeApp } from 'firebase/app'
import { deleteUser, getAuth, signInAnonymously } from 'firebase/auth'
import { collection, doc, getDoc, getDocs, getFirestore, serverTimestamp, setDoc, setLogLevel, terminate } from 'firebase/firestore'

setLogLevel('silent')
const e = process.env
const app = initializeApp({ apiKey: e.VITE_FIREBASE_API_KEY, authDomain: e.VITE_FIREBASE_AUTH_DOMAIN, projectId: e.VITE_FIREBASE_PROJECT_ID, appId: e.VITE_FIREBASE_APP_ID })
const db = getFirestore(app), auth = getAuth(app)
let bad = 0
async function expect(name, allowed, f) {
  let r = '허용'
  try { await f() } catch (x) { r = x.code === 'permission-denied' ? '차단' : `오류 ${x.code}` }
  const ok = r === (allowed ? '허용' : '차단')
  if (!ok) bad++
  console.log(ok ? '통과' : '실패', '|', name, '|', r)
}
const D = (...p) => doc(db, ...p)

await expect('로그인 없이 위키 읽기', false, () => getDoc(D('wikis', 'TESTQQ')))
await expect('로그인 없이 공개본 조회', true, () => getDoc(D('published', 'TESTQQ')))
await signInAnonymously(auth)
const uid = auth.currentUser.uid
try {
  await expect('익명: 코드로 위키 조회', true, () => getDoc(D('wikis', 'TESTQQ')))
  await expect('익명: 위키 전체 목록', false, () => getDocs(collection(db, 'wikis')))
  await expect('익명: 위키 만들기', false, () => setDoc(D('wikis', 'TESTQQ'), { code: 'TESTQQ', ownerUid: uid, sectionIds: [] }))
  await expect('익명: 초대 코드 목록', false, () => getDocs(collection(db, 'invites')))
  await expect('익명: 초대 코드 만들기', false, () => setDoc(D('invites', 'hack'), { active: true }))
  await expect('익명: 교사로 등록', false, () => setDoc(D('teachers', uid), { invite: 'hack', createdAt: serverTimestamp() }))
  await expect('익명: 공개본 쓰기', false, () => setDoc(D('published', 'TESTQQ'), { title: 'x' }))
  await expect('익명: 공개본 목록', false, () => getDocs(collection(db, 'published')))
  await expect('익명: 없는 위키에 글쓰기', false, () => setDoc(D('wikis', 'TESTQQ', 'posts', `${uid}_a_0`), { authorId: uid, sectionId: 'a', text: 'x', createdAt: serverTimestamp(), updatedAt: serverTimestamp() }))
  await expect('익명: 규칙에 없는 곳에 쓰기', false, () => setDoc(D('other', 'x'), { a: 1 }))
} finally { await deleteUser(auth.currentUser).catch(() => console.log('시험 계정 삭제 실패')) }
await terminate(db)
console.log(bad ? `${bad}개 실패` : '모두 통과')
process.exit(bad ? 1 : 0)
