import { decisions, picked, project, projects, related, store } from '../store.js';
import { button, card, devTabs, duo, empty, esc, link, noteRows, outLink, page, source, studioWaiting, sub, workRows } from '../ui.js';

const copy = (label, answer, options) => button(label, { ...options, data: `data-copy="${answer}"` });

function detail(t) {
  const p = project(t.project), asks = t.kind === '결정';
  return card({ keep: 'work/' + t.key, body: `<div class="actions back">${link('목록으로', asks ? 'todo' : 'dev/' + p.id, { kind: 'sm', ic: 'back' })}</div>
    <div><p class="sub">${esc(p.name)}, ${esc(t.source)}</p><h3>${esc(t.title)}</h3></div>
    ${t.detail ? `<p class="prose">${esc(t.detail)}</p>` : ''}${t.why ? `<p class="prose sub">${esc(t.why)}</p>` : ''}
    ${asks ? '<div class="field"><label for="say">내 결정에 덧붙일 말</label><textarea class="input" id="say" placeholder="예: 아파트부터 먼저 적용해 줘"></textarea></div>' : ''}
    <div class="actions">${asks ? copy('채택 지시문 복사', '채택', { kind: 'main', ic: 'copy' }) + copy('반려 지시문 복사', '반려') + copy('덧붙인 말만 복사', '') : copy('지시문 복사', '', { kind: 'main', ic: 'copy' })}${store.state.studioUrl ? outLink('본부에서 보기', t.url, { kind: 'quiet' }) : ''}</div>
    <p class="sub">복사한 글을 Claude Code나 Codex에 붙여 넣으면 본부 기획안에 반영합니다.</p>
    <h2>관련 지식</h2>${noteRows(related(p))}` });
}

export default function todo() {
  const t = picked(), next = t?.kind === '할 일', p = next && project(t.project), list = next ? p.next : decisions();
  const head = { title: next ? '다음에 할 일' : '답할 일', text: next ? `${p.name}에서 이어서 할 일입니다` : '하나씩 정하면 다음 작업이 이어집니다', side: source('studio') };
  if (!store.state.studio.data) return page({ ...head, body: card({ body: studioWaiting() }) });
  const none = store.arg
    ? { title: '이 일은 목록에 없습니다', text: '이미 처리됐거나 본부에서 내용이 바뀌었을 수 있습니다.', action: link('답할 일 보기', 'todo') }
    : list.length ? { title: '하나를 고르세요', text: '고른 일의 내용과 지시문이 여기에 나옵니다.' } : { title: '답할 일을 모두 마쳤습니다', text: '새 결정이 생기면 여기에 나타납니다.' };
  return page({
    ...head, fill: true, tools: devTabs(projects(), next ? 'dev/' + p.id : 'todo'),
    body: duo(card({ title: next ? p.name : '기다리는 순서', side: sub(`${list.length}개`), keep: next ? 'next/' + p.id : 'todo', body: workRows(list, { on: t?.key, named: !next }) }), t ? detail(t) : card({ body: empty(none) }), !!store.arg),
  });
}
