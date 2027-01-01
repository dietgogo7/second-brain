import { store } from '../store.js';
import { board, card, esc, link, outLink, page, source, sub, when } from '../ui.js';

const status = s => s.error ? '문제 있음' : !s.ready ? '연결 전' : s.data ? '연결됨' : '읽는 중';

// 화면을 닫아 두어도 이때 저절로 읽는다
const next = s => s.busy || !s.next ? '' : `<p class="sub">다음 자동 갱신: ${Date.parse(s.next) <= Date.now() ? '곧' : when(s.next)}</p>`;

export default function connections() {
  const { knowledge, docs, studio, youtube, videos, devlog, backup } = store.state, seen = youtube.data?.total.watches ?? 0;
  return page({
    title: '연결', text: '이 앱이 값을 읽어 오는 곳입니다. 원본은 고치지 않습니다', side: link('공통 부품 보기', 'parts', { kind: 'quiet sm' }),
    body: board(`${card({ w: 'w6', title: 'Notion', side: sub(status(knowledge)), body: `<p>배운 것의 제목과 분류를 한 시간마다 읽고, 본문은 글을 열 때 읽습니다.</p>${next(knowledge)}<div class="end">${source('knowledge')}</div>` })}
      ${card({ w: 'w6', title: 'GitHub', side: sub(status(docs)), body: `<p>이 PC에 있는 저장소에서 결정 ${docs.data?.count ?? 0}건과 프로젝트 소개 ${docs.data?.cards ?? 0}건을 10분마다 읽습니다.</p>${docs.data?.late.length ? `<p class="sub">새로 받지 못해 있던 사본을 보여 줍니다: ${esc(docs.data.late.join(', '))}</p>` : ''}${docs.data?.missing.length ? `<p class="sub">찾지 못한 위치: ${esc(docs.data.missing.join(', '))}</p>` : ''}${next(docs)}<div class="end">${source('docs')}</div>` })}
      ${card({ w: 'w6', title: '개발본부', side: sub(status(studio)), body: `<p>프로젝트의 진행, 할 일, 결정을 10분마다 읽습니다.</p>${next(studio)}<div class="end">${source('studio')}</div>` })}
      ${card({ w: 'w6', title: '유튜브', side: sub(youtube.error ? '문제 있음' : youtube.drive || seen || youtube.data?.lists.length ? '연결됨' : '연결 전'), body: `<p>재생목록 ${youtube.data?.lists.length ?? 0}개를 한 시간마다 읽고, Google이 내보낸 시청 기록을 모읍니다. Drive 폴더는 ${youtube.drive ? '연결했고' : '연결 전이고'}, 영상 정보 키는 ${youtube.details ? '넣었습니다' : '아직 없습니다'}.</p>${videos?.error ? `<p class="sub bad">영상 요약: ${esc(videos.error)}</p>` : ''}<p class="sub">영상 요약은 ${videos?.data?.watches ? 'Gemini가 영상을 직접 보고 합니다.' : 'Codex가 영상 설명을 읽고 합니다.'}</p>${next(youtube)}<div class="end">${source('youtube')}</div>` })}
      ${devlog ? card({ w: 'w6', title: '개발 이력', side: sub(status(devlog)), body: `<p>이 PC에 있는 저장소의 커밋과 쓴 기술을 한 시간마다 읽습니다.</p>${devlog.data?.missing.length ? `<p class="sub">읽지 못한 저장소: ${esc(devlog.data.missing.join(', '))}</p>` : ''}${next(devlog)}<div class="end">${source('devlog')}</div>` }) : ''}
      ${backup ? card({ w: 'w6', title: '백업', side: sub(status(backup)), body: backup.ready ? `<p>이 앱에만 있는 영상 요약, 메모, 직접 적은 경험을 하루에 한 번 다른 디스크에 남깁니다.</p>${backup.data ? `<p class="sub">요약 ${backup.data.sums}건, 메모 ${backup.data.memos}건, 경험 ${backup.data.entries}건. ${esc(backup.data.dir)}</p>` : ''}${next(backup)}<div class="end">${source('backup')}</div>` : '<p>백업할 폴더를 아직 정하지 않았습니다. 이 PC의 <code>config.local.json</code>에 적습니다.</p>' }) : ''}
      ${knowledge.ready ? '' : card({ title: 'Notion을 연결하는 순서', body: `<ol class="steps"><li>Notion 개발자 포털에서 새 연결을 만듭니다. 인증 방식은 API token, 권한은 콘텐츠 읽기만 고릅니다.</li><li>연결의 Content access 탭에서 Knowledge와 Projects 데이터베이스를 추가합니다.</li><li>앱 폴더의 <code>.env.example</code>을 <code>.env</code>로 복사하고 <code>NOTION_TOKEN=</code> 뒤에 토큰을 붙여 넣습니다.</li><li>앱을 껐다가 다시 켭니다.</li></ol><div class="actions">${outLink('Notion 개발자 포털 열기', 'https://app.notion.com/developers/connections', { kind: 'main' })}</div>` })}`),
  });
}
