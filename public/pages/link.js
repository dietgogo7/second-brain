import { store } from '../store.js';
import { board, card, link, outLink, page, source, sub } from '../ui.js';

const status = s => s.error ? '문제 있음' : !s.ready ? '연결 전' : s.data ? '연결됨' : '읽는 중';

export default function connections() {
  const { knowledge, studio } = store.state;
  return page({
    title: '연결', text: '이 앱이 값을 읽어 오는 곳입니다. 원본은 고치지 않습니다', side: link('공통 부품 보기', 'parts', { kind: 'quiet sm' }),
    body: board(`${card({ w: 'w4', title: 'Notion', side: sub(status(knowledge)), body: `<p>지식 제목과 분류를 한 시간마다 읽습니다.</p><div class="end">${source('knowledge')}</div>` })}
      ${card({ w: 'w4', title: '개발본부', side: sub(status(studio)), body: `<p>프로젝트의 진행, 할 일, 결정을 10분마다 읽습니다.</p><div class="end">${source('studio')}</div>` })}
      ${card({ w: 'w4', title: '유튜브', side: sub('만들기 전'), body: '<p>테이크아웃 기록 파일을 넣는 방식으로 만들 예정입니다.</p>' })}
      ${card({ title: knowledge.ready ? 'Notion 토큰이 들어 있습니다' : 'Notion을 연결하는 순서', body: `<ol class="steps"><li>Notion 연결 관리에서 새 내부 연결을 만듭니다. 권한은 콘텐츠 읽기만 켭니다.</li><li>Knowledge와 Projects 데이터베이스의 더 보기 메뉴에서 방금 만든 연결을 추가합니다.</li><li>앱 폴더의 <code>.env.example</code>을 <code>.env</code>로 복사하고 <code>NOTION_TOKEN=</code> 뒤에 토큰을 붙여 넣습니다.</li><li>앱을 껐다가 다시 켭니다.</li></ol><div class="actions">${outLink('Notion 연결 관리 열기', 'https://www.notion.so/profile/integrations', { kind: knowledge.ready ? '' : 'main' })}</div>` })}`),
  });
}
