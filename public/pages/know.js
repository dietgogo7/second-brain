import { cards, guest, inScope, KINDS, kindOf, knowledge, limit, near, notes, showMore, small, store } from '../store.js';
import { areaTabs, button, card, choices, day, duo, empty, esc, link, mapBox, more, outLink, page, rows, source, split, sub, tag } from '../ui.js';
import { brief, summary } from './watched.js';

// 주소: know 전체, know/a-영역, know/c-개념, know/p-프로젝트, know/v-영상, know/inbox 정리할 지식, know/<id> 글 하나
export function filter(arg) {
  const rest = arg.slice(2), k = knowledge();
  if (arg.startsWith('a-')) return { name: k.areas.find(a => a.id === rest)?.name ?? '없는 영역', keep: n => n.domain === rest };
  if (arg.startsWith('c-')) return { name: rest, keep: n => n.concepts.includes(rest) };
  if (arg.startsWith('p-')) return { name: k.projects?.find(p => p.id === rest)?.name ?? '없는 프로젝트', keep: n => n.projects.includes(rest) };
  // 지도에서 영상을 고르면, 요약을 읽을 때 옆에 같은 개념의 글을 늘어놓는다
  if (arg.startsWith('v-')) { const v = notes().find(n => n.video === rest); return { name: v?.concepts[0] ?? '없는 영상', keep: n => !!v && n.concepts.includes(v.concepts[0]) }; }
  if (arg === 'inbox') return { name: '정리할 지식', keep: n => n.status === 'Inbox' };
  if (!arg) return { name: '모든 지식', keep: () => true };
  return null;
}
export const reading = () => store.view === 'know' && !filter(store.arg) ? notes().find(n => n.id === store.arg) : undefined;

const where = n => n.video ? '유튜브' : n.git ? n.repo : 'Notion', on = () => 'know/' + store.arg;
const line = meta => n => ({ to: 'know/' + n.id, title: n.title, meta: meta(n) });

// ── 지도 옆 칸 ──
function group(title, list, kind, count, meta, none) {
  const all = list.length > count ? button(`${list.length}건 모두 보기`, { kind: 'sm', data: `data-kind="${kind}"` }) : '';
  return `<section class="group"><h3>${title}</h3>${list.length ? rows(list.slice(0, count).map(line(meta))) : `<p class="sub">${none}</p>`}${all}</section>`;
}
function beside(arg) {
  const video = arg.startsWith('v-') && notes().find(n => n.video === arg.slice(2));
  if (video) return brief(video);
  const { name, keep } = filter(arg), found = inScope().filter(keep), about = arg.startsWith('p-') ? cards(arg.slice(2)) : [], [learned, made, seen] = KINDS.map(k => found.filter(n => kindOf(n) === k)), key = `${store.listRoute}/${store.kind}`;
  const body = store.kind !== '전체'
    ? (found.length ? rows(found.slice(0, limit(key)).map(line(n => n.git ? n.repo : n.video ? n.channel : day(n.date)))) + more(key, found.length) : '<p class="sub">이 조건에 맞는 지식이 없습니다.</p>')
    : `<div class="pair three">${[['배운 것', learned], ['정한 것', made], ['본 것', seen]].map(([t, l]) => `<p><span class="sub">${t}</span><b>${l.length}건</b></p>`).join('')}</div>
      ${about.length ? `<section class="group"><h3>프로젝트 소개</h3>${rows(about.map(line(n => day(n.date))))}</section>` : ''}${group('정한 것', made, '정한 것', 6, where, '아직 이어진 결정이 없습니다.')}${group('배운 것', learned, '배운 것', 8, n => day(n.date), '아직 이어진 배움이 없습니다.')}${seen.length ? group('본 것', seen, '본 것', 6, n => n.channel, '') : ''}`;
  return card({ title: name, side: arg ? link('전체 보기', 'know', { kind: 'quiet sm' }) : store.kind === '전체' ? '' : sub(`${found.length}건`), keep: key, body });
}

// ── 글 읽기 ──
function shelf() {
  const { name, keep } = filter(store.listRoute.split('/').slice(1).map(decodeURIComponent).join('/')) ?? filter(''), now = notes().find(n => n.id === store.arg), found = [...now?.card ? cards(now.projects[0]) : [], ...inScope().filter(keep)], key = 'shelf/' + store.listRoute;
  // 연 글이 목록 아래쪽에 있으면 거기까지 펼친다
  while (found.findIndex(n => n.id === store.arg) >= limit(key)) showMore(key);
  const days = Map.groupBy(found.slice(0, limit(key)), n => n.date);
  return card({ title: name, side: link('지도로', store.listRoute, { kind: 'quiet sm', ic: 'back' }), keep: key, body: [...days].map(([d, list]) => `<section class="group"><h3>${d ? day(d) : '날짜 없음'}</h3>${rows(list.map(line(where)), on())}</section>`).join('') + more(key, found.length) });
}

function blocks(list) {
  let out = '', open = '';
  const shut = next => { if (open !== next) { if (open) out += `</${open}>`; if (next) out += `<${next}>`; open = next; } };
  for (const b of list) {
    if (b.li !== undefined) { shut(b.in && open ? open : b.n ? 'ol' : 'ul'); out += `<li${b.in ? ' class="in"' : b.n ? ` value="${+b.n}"` : ''}>${esc(b.li)}</li>`; continue; }
    shut('');
    if (b.table) out += `<div class="wide"><table><thead><tr>${b.table[0].map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.table.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    else out += b.code !== undefined ? `<pre tabindex="0"><code>${esc(b.code)}</code></pre>` : b.h ? `<h4>${esc(b.h)}</h4>` : `<p>${esc(b.p)}</p>`;
  }
  shut('');
  return out;
}
const section = (name, body, cls = '') => `<section${cls ? ` class="${cls}"` : ''}>${name ? `<h3>${esc(name)}</h3>` : ''}${body}</section>`;

function text(n) {
  const t = store.texts[n.id], lead = !n.git && n.gist ? section('핵심 결론', `<p>${esc(n.gist)}</p>`, 'lead') : '';
  if (!t || t.busy) return lead + '<p class="sub" role="status">본문을 읽는 중입니다.</p>';
  if (t.error) return lead + `<div class="state"><p>${esc(t.error)}</p>${t.locked && guest() ? '' : t.locked ? link('Notion 연결하기', 'link', { ic: 'link' }) : button('다시 읽기', { ic: 'refresh', data: 'data-reread="1"' })}</div>`;
  if (!t.sections.length) return lead + '<p class="sub">본문이 비어 있습니다.</p>';
  // 본문에도 핵심 결론이 있으면 제목을 되풀이하지 않고 요약 아래에 이어 쓴다
  if (!n.git) return lead + t.sections.map(s => section(lead && s.name === '핵심 결론' ? '' : s.name, blocks(s.blocks))).join('');
  if (n.card) return t.sections.map(s => section(s.name, blocks(s.blocks), s.name ? '' : 'lead')).join('');
  // 결정은 왜 그렇게 정했는지부터 읽는다. 제목 바로 아래의 상태와 링크 모음은 맨 뒤로 보낸다
  const why = t.sections.find(s => /이유/.test(s.name)), facts = t.sections.filter(s => !s.name), rest = t.sections.filter(s => s !== why && s.name);
  return (why ? section('왜 이렇게 정했나', blocks(why.blocks), 'lead') : '') + rest.map(s => section(s.name, blocks(s.blocks))).join('') + facts.map(s => section('문서 정보', blocks(s.blocks))).join('');
}

function article(n) {
  const facts = [n.git ? n.repo + ' 저장소' : 'Notion', n.area, n.type, n.status === 'Inbox' ? '정리 전' : n.status, n.date && day(n.date) + (n.card ? ' 기준' : '')].filter(Boolean);
  // 프로젝트 소개 아래에는 그 프로젝트의 글을, 나머지 글 아래에는 같은 개념의 글을 잇는다
  const by = n.card ? '이 프로젝트' : '같은 개념', alike = git => n.card ? notes().filter(m => !m.card && !m.video && !!m.git === git && m.projects.includes(n.projects[0])).slice(0, 4) : near(n, git ? '정한 것' : '배운 것');
  const same = (title, list, meta, none) => `<section class="group"><h3>${title}</h3>${list.length ? rows(list.map(line(meta))) : `<p class="sub">${none}</p>`}</section>`;
  return card({ keep: 'note/' + n.id, cls: 'reader', body: `<div class="actions back">${link('지도로', store.listRoute, { kind: 'sm', ic: 'back' })}</div>
    <div class="reader-head"><div class="tags">${facts.map(f => tag(f)).join('')}</div><h2>${esc(n.title)}</h2>${n.card ? '' : `<div class="tags">${n.concepts.map(c => tag(c, 'know/c-' + encodeURIComponent(c))).join('')}</div>`}</div>
    <div class="body">${text(n)}</div>
    ${n.url ? `<div class="actions">${outLink(n.git ? 'GitHub에서 열기' : 'Notion에서 열기', n.url, { kind: 'main' })}</div>` : ''}
    <div class="linked">${same(by + '의 배움', alike(false), x => day(x.date), '아직 없습니다.')}${same(by + '의 결정', alike(true), where, '아직 없습니다.')}</div>` });
}

export default function know() {
  const { arg } = store, list = filter(arg), one = list ? null : reading();
  const head = {
    title: '지식', text: guest() ? '배운 것과 정한 것을 한 지도에서 봅니다' : '배운 것, 정한 것, 본 것을 한 지도에서 봅니다', fill: true, side: `<div class="sources">${source('docs')}${source('knowledge')}</div>`,
    tools: areaTabs(list ? (arg ? 'know/' + arg : 'know') : '') + `<div class="actions">${choices('지식의 종류', 'kind', ['전체', ...KINDS.filter(k => !guest() || k !== '본 것')], store.kind)}${guest() ? '' : choices('개인과 회사', 'scope', ['전체', '개인', '회사'], store.scope)}</div>`,
  };
  // 보던 목록에 없는 글을 열었으면 전체 목록 옆에서 읽는다. 휴대폰에서는 글부터 보이게 거르는 줄을 뺀다
  if (one && !filter(store.listRoute.split('/').slice(1).map(decodeURIComponent).join('/'))?.keep(one)) store.listRoute = 'know';
  if (!list) return page({ ...head, ...(small.matches && { side: '', tools: '' }), body: duo(shelf(), one ? (one.video ? summary(one) : article(one)) : card({ body: empty({ title: '이 지식은 목록에 없습니다', text: '원본에서 지웠거나 옮겼을 수 있습니다.', action: link('지도 보기', 'know') }) }), true) });
  const legend = '<div class="legend"><span><i class="round"></i>배운 것, Notion</span><span><i></i>정한 것, GitHub</span>' + (guest() ? '' : '<span><i class="play"></i>본 것, 유튜브</span>') + '</div>';
  return page({ ...head, body: split(card({ cls: 'mapcard', title: '지식 지도', side: legend, body: mapBox() }), beside(arg)) });
}
