// 가짜 학생 두 명으로 서로의 글이 막히는지 확인하고, 만든 글을 지운다. 시험용 위키에만 쓸 것.
// 실행: node --env-file=.env.local scripts/check-students.mjs 참여코드
import { initializeApp } from 'firebase/app'
import { deleteUser, getAuth, signInAnonymously } from 'firebase/auth'
import { collection, deleteDoc, doc, getDoc, getDocs, getFirestore, increment, query, serverTimestamp, setDoc, setLogLevel, updateDoc, where, writeBatch } from 'firebase/firestore'

setLogLevel('silent')
const code = process.argv[2]
const e = process.env
const cfg = { apiKey: e.VITE_FIREBASE_API_KEY, authDomain: e.VITE_FIREBASE_AUTH_DOMAIN, projectId: e.VITE_FIREBASE_PROJECT_ID, appId: e.VITE_FIREBASE_APP_ID }
let bad = 0
async function expect(name, allowed, f) {
  let r = '허용'
  try { await f() } catch (x) { r = x.code === 'permission-denied' ? '차단' : `오류 ${x.code ?? x.message}` }
  const ok = r === (allowed ? '허용' : '차단')
  if (!ok) bad++
  console.log(ok ? '통과' : '실패', '|', name, '|', r)
}
async function student(name) {
  const app = initializeApp(cfg, name), auth = getAuth(app), db = getFirestore(app)
  await signInAnonymously(auth)
  const uid = auth.currentUser.uid
  const D = (...p) => doc(db, 'wikis', code, ...p)
  return { db, uid, D, user: auth.currentUser, id: (s, n = 0) => `${uid}_${s}_${n}`,
    body: (s, o = {}) => ({ authorId: uid, sectionId: s, text: '접근 차단 시험용 글', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...o }),
    join: () => { const b = writeBatch(db); b.set(D('members', uid), { blocked: false, joinedAt: serverTimestamp() }); b.update(D('meta', 'count'), { n: increment(1) }); return b.commit() } }
}

const A = await student('A'), B = await student('B')
const made = []
try {
  const w = (await getDoc(doc(A.db, 'wikis', code))).data()
  if (!w) throw new Error('위키를 찾을 수 없음')
  const now = Date.now()
  console.log('위키 상태:', w.closed ? '닫힘' : now < w.startAt ? '시작 전' : now > w.endAt ? '마감' : '글쓰기 중', '| 문항', w.sections.length)
  const vis = w.sections.filter((s) => !s.hidden)
  const s = vis.find((x) => !x.private).id, priv = vis.find((x) => x.private)?.id
  const before = (await getDoc(A.D('meta', 'count'))).data()?.n

  console.log('\n[정상 사용]')
  await expect('참여 등록 없이 글쓰기', false, () => setDoc(A.D('posts', A.id(s)), A.body(s)))
  await expect('인원 수를 안 늘리고 참여 등록', false, () => setDoc(A.D('members', A.uid), { blocked: false, joinedAt: serverTimestamp() }))
  await expect('A 참여', true, A.join)
  await expect('B 참여', true, B.join)
  for (const [n, X, sec] of [['A', A, s], ['B', B, s], ...(priv ? [['B(비공개 문항)', B, priv]] : [])])
    await expect(`${n} 글쓰기`, true, async () => { await setDoc(X.D('posts', X.id(sec)), X.body(sec)); made.push([X, X.id(sec)]) })
  await expect('A 자기 글 수정', true, () => updateDoc(A.D('posts', A.id(s)), { text: '고친 시험 글', updatedAt: serverTimestamp() }))
  await expect('A 자기 글 목록', true, async () => { const r = await getDocs(query(collection(A.db, 'wikis', code, 'posts'), where('authorId', '==', A.uid))); if (r.size !== 1) throw new Error(`글 ${r.size}개`) })

  console.log('\n[A가 B를 공격]')
  await expect('B의 글 읽기', false, () => getDoc(A.D('posts', B.id(s))))
  if (priv) await expect('B의 비공개 글 읽기', false, () => getDoc(A.D('posts', B.id(priv))))
  await expect('반 전체 글 목록', false, () => getDocs(collection(A.db, 'wikis', code, 'posts')))
  await expect('B로 걸러서 글 목록', false, () => getDocs(query(collection(A.db, 'wikis', code, 'posts'), where('authorId', '==', B.uid))))
  await expect('B의 글 고치기', false, () => updateDoc(A.D('posts', B.id(s)), { text: 'x', updatedAt: serverTimestamp() }))
  await expect('B의 글 지우기', false, () => deleteDoc(A.D('posts', B.id(s))))
  await expect('B인 척 글쓰기', false, () => setDoc(A.D('posts', B.id(s, 1)), A.body(s, { authorId: B.uid })))
  await expect('B 참여 정보 읽기', false, () => getDoc(A.D('members', B.uid)))
  await expect('참여자 목록 보기', false, () => getDocs(collection(A.db, 'wikis', code, 'members')))

  console.log('\n[A가 교사 권한을 노림]')
  await expect('담고 뺀 기록 보기', false, () => getDoc(A.D('private', 'curation')))
  await expect('담고 뺀 기록 쓰기', false, () => setDoc(A.D('private', 'curation'), { items: {} }))
  await expect('위키 설정 바꾸기', false, () => updateDoc(doc(A.db, 'wikis', code), { title: 'x' }))
  await expect('위키 지우기', false, () => deleteDoc(doc(A.db, 'wikis', code)))
  await expect('공개본 만들기', false, () => setDoc(doc(A.db, 'published', code), { title: 'x' }))
  await expect('인원 수 조작', false, () => updateDoc(A.D('meta', 'count'), { n: 0 }))
  await expect('자기 차단 상태 바꾸기', false, () => updateDoc(A.D('members', A.uid), { blocked: true }))

  console.log('\n[글 제한]')
  await expect('한 문항에 네 번째 글', false, () => setDoc(A.D('posts', A.id(s, 3)), A.body(s)))
  await expect('1,200자 넘는 글', false, () => setDoc(A.D('posts', A.id(s, 1)), A.body(s, { text: '가'.repeat(1201) })))
  await expect('없는 문항에 글쓰기', false, () => setDoc(A.D('posts', A.id('nope')), A.body('nope')))
  await expect('쓴 시각 속이기', false, () => setDoc(A.D('posts', A.id(s, 1)), A.body(s, { createdAt: new Date(0) })))
  await expect('정해지지 않은 정보 끼워 넣기', false, () => setDoc(A.D('posts', A.id(s, 1)), A.body(s, { name: 'x' })))
  console.log('\n참여 인원 수:', before, '->', (await getDoc(A.D('meta', 'count'))).data()?.n)
} catch (x) { bad++; console.log('시험 중단:', x.code ?? x.message) } finally {
  let left = 0
  for (const [X, id] of made) await deleteDoc(X.D('posts', id)).catch(() => left++)
  for (const X of [A, B]) await deleteUser(X.user).catch(() => left++)
  console.log(left ? `정리 못 한 항목 ${left}개` : `가짜 글 ${made.length}개와 가짜 계정 2개를 지움`)
}
console.log(bad ? `${bad}개 실패` : '모두 통과')
process.exit(bad ? 1 : 0)
