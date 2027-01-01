// 공통 부품 모음. 실제 부품 함수를 그대로 불러 보여 주므로 부품을 고치면 여기도 함께 바뀐다
import { board, button, card, choices, empty, link, logoRow, page, problem, progress, rows, stat, sub, tabs, tag, techTag } from '../ui.js';

const here = 'parts';

export default () => page({
  title: '공통 부품', text: '새 화면은 여기 있는 것부터 씁니다', side: link('연결로 돌아가기', 'link', { kind: 'quiet sm', ic: 'back' }),
  body: board(`
    ${card({ w: 'w6', title: '단추', side: sub('button, link, outLink'), body: `<div class="actions">${button('대표', { kind: 'main', ic: 'copy' })}${button('기본')}${button('조용한', { kind: 'quiet' })}${button('쓸 수 없음', { disabled: true })}</div><div class="actions">${button('작은 대표', { kind: 'main sm' })}${button('작은 기본', { kind: 'sm' })}${button('작은 조용한', { kind: 'quiet sm', ic: 'refresh' })}</div><p class="sub">대표 단추는 한 화면에 하나만 둡니다.</p>` })}
    ${card({ w: 'w6', title: '탭과 고르기', side: sub('tabs, choices'), body: `${tabs('탭 예시', [{ to: here, name: '고른 탭' }, { to: 'home', name: '홈' }, { to: 'todo', name: '숫자 있음', count: 3 }, { to: 'know/a-data', name: '영역 표시', key: 'data' }], here)}${choices('고르기 예시', 'sample', ['전체', '개인', '회사'], '개인')}<p class="sub">주소가 바뀌면 탭, 그 자리에서 거르면 고르기를 씁니다.</p>` })}
    ${card({ w: 'w4', title: '목록', side: sub('rows'), body: rows([{ to: here, title: '고른 줄', meta: '12월 30일' }, { to: 'home', title: '보통 줄', meta: 'CLEANUP' }, { to: 'home', title: '제목이 길면 두 줄로 넘어가고 오른쪽 정보는 첫 줄에 그대로 맞춥니다', meta: '요만큼' }], here) })}
    ${card({ w: 'w4', title: '비어 있음', side: sub('empty'), body: empty({ title: '아직 없습니다', text: '왜 비었는지와 다음에 할 일을 함께 적습니다.', action: button('할 일') }) })}
    ${card({ w: 'w4', title: '문제', side: sub('problem'), body: problem({ title: '읽지 못했습니다', text: '무엇이 안 됐는지 적고 다시 할 수 있게 합니다.', action: button('다시 읽기', { ic: 'refresh' }) }).replace(' role="alert"', '') })}
    ${stat({ to: here, title: '숫자 카드', value: 24, text: 'stat' }).replace('card stat', 'card stat w4')}
    ${card({ w: 'w4', title: '진행 막대', side: sub('progress'), body: `${progress('예시', 7, 10)}<p class="sub">막대 옆에는 늘 숫자를 글로 적습니다.</p>` })}
    ${card({ w: 'w4', title: '꼬리표', side: sub('tag'), body: `<div class="tags">${tag('꼬리표')}${tag('누르는 꼬리표', 'parts')}</div>` })}
    ${card({ w: 'w4', title: '기술', side: sub('techTag, logoRow'), body: `<div class="tags">${techTag('Cloudflare', here)}${techTag('아이콘 없는 기술', here)}</div>${logoRow(['JavaScript', 'Node.js', '자동 테스트'], () => here)}` })}
    ${card({ w: 'w4', title: '입력', side: sub('field, input'), body: '<div class="field"><label for="sample">이름표</label><input class="input" id="sample" placeholder="예시 글"></div>' })}`),
});
