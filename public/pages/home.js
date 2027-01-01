import { decisions, learned, made, notes, projects, store, watched } from '../store.js';
import { areaTabs, board, card, day, link, mapBox, page, projectCard, stat, studioWaiting, workRows } from '../ui.js';

const WEEKS = 8, SHOWN = 8;
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function calendar() {
  const count = {};
  learned().forEach(n => count[n.date] = (count[n.date] ?? 0) + 1);
  const today = new Date(), end = local(today), monday = today.getDate() - (today.getDay() + 6) % 7;
  const at = i => local(new Date(today.getFullYear(), today.getMonth(), monday - (WEEKS - 1) * 7 + i));
  const shown = Array.from({ length: WEEKS * 7 }, (_, i) => at(i)).filter(d => d <= end), total = shown.reduce((a, d) => a + (count[d] ?? 0), 0);
  const best = shown.reduce((a, d) => (count[d] ?? 0) > (count[a] ?? 0) ? d : a, shown[0]);
  const level = n => !n ? '' : n < 4 ? 'l1' : n < 9 ? 'l2' : n < 16 ? 'l3' : 'l4';
  const heads = Array.from({ length: WEEKS }, (_, w) => `<span>${w % 2 ? '' : `${+at(w * 7).slice(5, 7)}.${+at(w * 7).slice(8)}`}</span>`).join('');
  const lines = [...'월화수목금토일'].map((name, r) => `<span>${name}</span>` + Array.from({ length: WEEKS }, (_, w) => {
    const d = at(w * 7 + r), n = count[d] ?? 0;
    return d > end ? '<i class="no"></i>' : `<i class="${level(n)}" title="${day(d)}, ${n}건"></i>`;
  }).join('')).join('');
  const text = total ? `${day(best)}에 ${count[best]}건으로 가장 많습니다.` : `최근 ${WEEKS}주 동안 새로 배운 기록이 없습니다.`;
  return `<div class="cal" role="img" aria-label="최근 ${WEEKS}주 동안 날짜별로 배운 지식 수. ${text}"><span></span>${heads}${lines}</div><p class="sub">${text}</p>`;
}

export default function home() {
  const inbox = notes().filter(n => n.status === 'Inbox'), mine = inbox.filter(n => n.area === '개인').length, d = decisions(), read = !!store.state.studio.data;
  return page({
    title: '오늘은 무엇을\n이어서 할까요?', text: '배운 것과 만드는 것을 한곳에서 봅니다', big: true,
    side: `<div class="stats">${stat({ to: 'know', title: '지식', value: learned().length + made().length + watched().length, text: `배운 것 ${learned().length}, 정한 것 ${made().length}, 본 것 ${watched().length}` })}${stat({ to: 'know/inbox', title: '정리할 지식', value: inbox.length, text: `그중 개인 지식 ${mine}건` })}${stat({ to: 'todo', title: '답할 일', value: read ? d.length : '…', text: '개발본부의 결정', tone: 'accent' })}</div>`,
    body: board(`${card({ w: 'w8', cls: 'mapcard', title: '지식 지도', side: areaTabs(''), body: mapBox() })}
      ${card({ w: 'w4', title: '답을 기다리는 일', body: read ? workRows(d.slice(0, SHOWN)) + (d.length > SHOWN ? `<div class="end">${link(`${d.length}개 모두 보기`, 'todo', { kind: 'sm' })}</div>` : '') : studioWaiting() })}
      ${card({ w: 'w3', title: '배움 달력', body: calendar() })}${projects().map(p => projectCard(p, 'w3')).join('')}`),
  });
}
