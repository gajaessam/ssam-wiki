import { KEEP_DAYS } from '../lib/types'
import { useTitle } from '../components/ui'

const ROWS: [string, string, string][] = [
  ['학생', '쓴 글과 각주, 쓴 시각, 기기에 임의로 붙는 번호', '글을 모으고, 쓴 사람만 고칠 수 있게 하려고'],
  ['선생님', '구글 계정의 이름, 이메일, 프로필 사진 주소, 사용한 초대 코드, 위키에 적은 내용', '로그인과 위키 관리를 위해'],
  ['모두', 'IP 주소 같은 접속 정보(구글 Firebase가 처리)', '접속과 보안을 위해'],
]

export function Privacy() {
  useTitle('개인정보 안내')
  const contact = import.meta.env.VITE_CONTACT as string | undefined
  return (
    <div className="page max-w-3xl [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-xl [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
      <h1 className="text-[1.75rem]">개인정보 안내</h1>
      <p className="mt-2">쌤위키는 학생의 이름, 번호, 전화번호, 이메일을 묻지 않아요. 글에도 적지 말아 주세요.</p>

      <h2>무엇을 저장하나요?</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-[0.9375rem] [&_td]:border [&_td]:border-line [&_td]:p-2.5 [&_td]:align-top [&_th]:border [&_th]:border-line [&_th]:bg-wash [&_th]:p-2.5 [&_th]:text-left">
          <thead><tr><th scope="col" className="w-20">누구</th><th scope="col">저장하는 것</th><th scope="col">이유</th></tr></thead>
          <tbody>{ROWS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-2">쓰던 글은 저장하기 전까지 그 기기의 브라우저에만 임시로 남아요. 방문 통계나 광고 도구는 쓰지 않아요.</p>

      <h2>누가 볼 수 있나요?</h2>
      <ul>
        <li>학생이 쓴 글은 그 위키를 만든 선생님과 글을 쓴 학생이 봐요.</li>
        <li>선생님이 골라 공개한 글은 링크나 참여 코드를 아는 사람이면 누구나 볼 수 있어요. 누가 썼는지는 표시하지 않아요.</li>
        <li>“선생님만 봐요”라고 적힌 문항의 글은 공개본에 들어가지 않아요. 선생님이 만드는 PDF에는 넣을 수 있어요.</li>
        <li>쌤위키를 운영하는 사람은 서버를 관리하므로 저장된 내용에 접근할 수 있어요.</li>
      </ul>

      <h2>어디에 저장하나요?</h2>
      <p>글과 위키는 구글 Firebase의 서울 데이터베이스에 저장해요. 로그인 정보는 구글이 미국 등 해외에서 처리할 수 있어요. 화면은 Vercel, 글꼴은 jsDelivr에서 받아 오므로 그곳에도 접속 정보가 전달돼요.</p>

      <h2>언제 지우나요?</h2>
      <ul>
        <li>선생님이 위키를 삭제하면 학생 글과 공개본이 함께 지워져요. 자동으로 지워지지는 않아서, 마감 후 {KEEP_DAYS}일이 지나면 선생님에게 삭제하라고 안내해요.</li>
        <li>로그인 정보와 기기 번호는 위키를 지워도 남고, 운영자가 따로 지워요.</li>
        <li>선생님이 이미 저장한 PDF는 쌤위키에서 지울 수 없어요.</li>
      </ul>

      <h2>내 글을 지우고 싶어요</h2>
      <p>참여 기간에는 글을 쓴 기기에서 바로 지울 수 있어요. “다 썼어요”를 눌렀거나 기간이 끝났다면 선생님에게 말해 주세요. 만 14세 미만이라면 쓰기 전에 보호자 동의가 필요한지 선생님의 안내를 따라 주세요.</p>

      <h2>문의</h2>
      <p>{contact ? `운영자: ${contact}` : '참여 코드를 준 선생님에게 문의해 주세요.'}</p>
    </div>
  )
}
