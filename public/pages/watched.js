// 영상 요약. 지도 옆에서 훑어보기와 전체 읽기
import { near, store } from '../store.js';
import { button, card, day, esc, link, noteRows, outLink, shot, sub, tag, watchUrl } from '../ui.js';

const lines = list => `<ul class="lines">${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
const group = (title, body) => `<section class="group"><h3>${title}</h3>${body}</section>`;
const secs = t => t.split(':').reduce((s, x) => s * 60 + Number(x), 0);
const opened = n => 'know/' + n.id;
// 무엇을 보고 요약했는지. 다 읽기 전에는 알 수 없다
const basis = v => v && (v.from === 'video' ? 'AI가 영상을 보고 요약' : 'AI가 영상 설명으로 요약');
export const concepts = n => n.concepts.map(c => tag(c, 'know/c-' + encodeURIComponent(c))).join('');

// 지도에서 세모를 골랐을 때 옆 칸
export const brief = n => card({ keep: 'brief/' + n.id, title: '본 것', side: link('전체 보기', 'know', { kind: 'quiet sm' }), body: `${shot(n)}
  <div class="group"><h3 class="watched-title">${esc(n.title)}</h3>${sub(`${n.channel}, ${day(n.date)}에 담음`)}</div>${lines(n.lines)}
  <div class="actions">${link('요약 읽기', opened(n), { kind: 'main' })}${outLink('영상 열기', watchUrl(n.video))}</div>
  ${group('같은 개념의 결정', noteRows(near(n, '정한 것', 3), '아직 없습니다.'))}${group('같은 개념의 배움', noteRows(near(n, '배운 것', 3), '아직 없습니다.'))}` });

// 시작 시각이 있는 주장은 누르면 그 지점부터 열린다
const claims = (n, list) => `<ul class="claims">${list.map(c => `<li>${c.at ? `<a href="${watchUrl(n.video, secs(c.at))}" target="_blank" rel="noopener"><span class="t">${esc(c.at)}</span><span>${esc(c.text)}</span></a>` : `<p><span></span><span>${esc(c.text)}</span></p>`}</li>`).join('')}</ul>`;
const section = (title, body, cls = '') => `<section${cls ? ` class="${cls}"` : ''}><h3>${title}</h3>${body}</section>`;

function body(n) {
  const t = store.texts[n.id];
  if (!t || t.busy) return section('세 줄 요약', lines(n.lines), 'lead') + '<p class="sub" role="status">요약을 읽는 중입니다.</p>';
  if (t.error) return section('세 줄 요약', lines(n.lines), 'lead') + `<div class="state"><p>${esc(t.error)}</p>${button('다시 읽기', { ic: 'refresh', data: 'data-reread="1"' })}</div>`;
  const v = t.video, two = [v.todo.length && section('따라 할 일', lines(v.todo)), v.check.length && section('확인이 필요한 주장', lines(v.check))].filter(Boolean);
  return section('세 줄 요약', lines(v.lines), 'lead') + section(v.claims.some(c => c.at) ? '핵심 주장. 시각을 누르면 그 지점부터 열립니다' : '핵심 주장', claims(n, v.claims))
    + (two.length ? `<div class="halves">${two.join('')}</div>` : '')
    + section('<label for="memo">내 메모</label>', `<textarea class="input" id="memo" data-memo="${esc(n.video)}" placeholder="보고 나서 든 생각을 적어 두세요">${esc(v.memo)}</textarea><p class="sub" id="memo-state" role="status">적으면 저절로 저장됩니다.</p>`);
}

export function summary(n) {
  const job = store.state.videos?.data?.jobs[n.video], ids = `data-ids="${esc(n.video)}"`;
  return card({ keep: 'note/' + n.id, cls: 'reader', body: `<div class="actions back">${link('지도로', store.listRoute, { kind: 'sm', ic: 'back' })}</div>
    <div class="watched">${shot(n)}<div><div class="tags">${['유튜브', n.channel, day(n.date) + '에 담음', basis(store.texts[n.id]?.video)].filter(Boolean).map(t => tag(t)).join('')}</div><h2>${esc(n.title)}</h2><div class="tags">${concepts(n)}</div></div></div>
    <div class="body">${body(n)}</div>
    <div class="actions">${outLink('영상 열기', watchUrl(n.video), { kind: 'main' })}${button(job && job.state !== 'failed' ? '다시 요약하는 중' : '다시 요약', { data: `data-sum="1" ${ids}`, disabled: !!job && job.state !== 'failed' })}${button('지도에서 빼기', { data: `data-unsum="1" ${ids}` })}</div>
    ${store.texts[n.id]?.video?.spare ? '<p class="sub">Gemini가 혼잡해 예비 모델로 요약했습니다. 이름이나 용어가 틀릴 수 있으니, 한가할 때 다시 요약해 보세요.</p>' : ''}${job?.problem ? `<p class="sub bad">${esc(job.problem)}</p>` : ''}
    <div class="linked">${group('같은 개념의 배움', noteRows(near(n, '배운 것'), '아직 없습니다.'))}${group('같은 개념의 결정', noteRows(near(n, '정한 것'), '아직 없습니다.'))}</div>` });
}
