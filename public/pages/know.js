import { inScope, knowledge, limit, notes, store } from '../store.js';
import { areaTabs, card, choices, day, empty, esc, link, mapBox, more, noteRows, outLink, page, source, split, sub, tabs } from '../ui.js';

// 주소: know 전체, know/a-영역, know/c-개념, know/inbox 정리할 지식, know/<id> 지식 하나
export function filter(arg) {
  const rest = arg.slice(2);
  if (arg.startsWith('a-')) return { name: knowledge().areas.find(a => a.id === rest)?.name ?? '없는 영역', keep: n => n.domain === rest };
  if (arg.startsWith('c-')) return { name: rest, keep: n => n.concepts.includes(rest) };
  if (arg === 'inbox') return { name: '정리할 지식', keep: n => n.status === 'Inbox' };
  if (!arg) return { name: '최근에 배운 것', keep: () => true };
  return null;
}

function list(arg) {
  const { name, keep } = filter(arg), found = inScope().filter(keep), key = store.listRoute;
  return card({ title: name, side: sub(`${found.length}건`), keep: key, body: noteRows(found.slice(0, limit(key)), '이 조건에 맞는 지식이 없습니다.') + more(key, found.length) });
}

function detail(n) {
  const facts = [n.area, n.type, n.status === 'Inbox' ? '정리 전' : n.status, day(n.date)].filter(Boolean).join(', ');
  const near = notes().filter(m => m !== n && m.concepts.some(c => n.concepts.includes(c))).slice(0, 5);
  return card({ keep: 'note/' + n.id, body: `<div class="actions">${link('목록으로', store.listRoute, { kind: 'sm', ic: 'back' })}</div>
    <h3>${esc(n.title)}</h3><p class="sub">${esc(facts)}</p>${n.gist ? `<p>${esc(n.gist)}</p>` : '<p class="sub">핵심 결론은 Notion 원문에서 볼 수 있습니다.</p>'}
    ${tabs('개념', n.concepts.map(c => ({ to: 'know/c-' + encodeURIComponent(c), name: c })))}<div class="actions">${outLink('Notion에서 열기', n.url, { kind: 'main' })}</div>
    <h2>비슷한 지식</h2>${noteRows(near)}` });
}

export default function know() {
  const { arg } = store, one = filter(arg) ? null : notes().find(n => n.id === arg);
  const side = one ? detail(one) : filter(arg) ? list(arg) : card({ body: empty({ title: '이 지식은 목록에 없습니다', text: 'Notion에서 지웠거나 옮겼을 수 있습니다.', action: link('전체 지식 보기', 'know') }) });
  return page({
    title: '지식', text: '점을 누르면 이어진 지식만 밝아집니다', side: source('knowledge'), fill: true,
    tools: areaTabs(one ? '' : arg ? 'know/' + arg : 'know') + choices('개인과 회사', 'scope', ['전체', '개인', '회사'], store.scope),
    body: split(card({ cls: 'mapcard', title: '지식 지도', side: arg ? link('전체 보기', 'know', { kind: 'quiet sm' }) : '', body: mapBox() }), side, !!one),
  });
}
