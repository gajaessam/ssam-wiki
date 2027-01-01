# 쌤위키

학생이 쓰고, 선생님이 골라 담아, 위키 모양 PDF로 간직하는 롤링페이퍼.

## 실행

```powershell
npm install
npm run dev
```

Firebase 설정이 없으면 **시험 모드**로 실행됩니다. 글이 그 브라우저에만 저장되므로 다른 기기에서는 참여할 수 없습니다.

## Firebase 연결

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트를 만듭니다. Google Analytics는 끕니다. 요금제는 무료(Spark) 그대로 둡니다.
2. Authentication에서 **Google**과 **익명** 로그인을 켭니다.
3. Firestore Database를 **서울(asia-northeast3)**, 프로덕션 모드로 만듭니다. 위치는 나중에 바꿀 수 없습니다.
4. `firestore.rules` 내용을 Firestore의 "규칙" 탭에 붙여 넣고 게시합니다. **이 단계를 건너뛰면 안 됩니다.**
5. Firestore에 `invites` 컬렉션을 만들고, 문서 ID를 초대 코드(영문, 숫자, `-`로 4~40자)로 하고 필드 `active`(boolean)를 `true`로 둡니다. `false`로 바꾸면 새로 가입할 수 없습니다.
6. 프로젝트 설정에서 웹앱을 추가하고, `.env.example`을 `.env.local`로 복사해 값을 채웁니다.
7. `npm run build` 뒤 `dist` 폴더를 Firebase Hosting이나 Cloudflare Pages 등에 올립니다. 배포 주소는 Authentication 설정의 "승인된 도메인"에 추가합니다.

웹앱의 `apiKey`는 브라우저에 공개되는 식별값입니다. 데이터는 이 값이 아니라 `firestore.rules`가 지킵니다.

## 운영할 때 알아 둘 점

- 새 익명 로그인은 IP 하나당 시간당 100개로 제한됩니다. 학교 와이파이에서 네 반 이상이 한 시간에 몰리면 막힐 수 있습니다.
- 위키 하나에 60명, 학생 한 명이 문항마다 글 3개까지 쓸 수 있습니다.
- 자동 삭제는 없습니다. 마감 30일이 지나면 교사 목록에 삭제 안내가 뜹니다.
- 금칙어 필터는 보조 수단입니다. 화면에서만 검사하므로 최종 확인은 교사가 합니다.
