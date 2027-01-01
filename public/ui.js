// 공통 부품. 화면은 이 함수들만 조합하고, 새 모양이 필요하면 여기와 css/parts.css에 먼저 만든다.
// 글자를 받는 인자는 여기서 이스케이프한다. 이름이 body, side처럼 HTML을 받는 인자는 그대로 넣는다.
import { LOGOS, PLAIN } from './logos.js';
import { decisions, guest, knowledge, limit, project, store } from './store.js';

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const go = p => `#/${p}`;
const FEEDS = { knowledge: 'Notion', docs: 'GitHub 사본', studio: '개발본부', youtube: '유튜브', devlog: '저장소', backup: '백업' };
export const day = d => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일`;
export const when = iso => new Date(iso).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const web = u => /^https?:\/\//.test(u ?? '') ? esc(u) : '#/home';
const current = on => on ? ' aria-current="page"' : '';

// 아이콘은 Lucide(ISC)의 선 모양이다
const ICONS = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  out: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  copy: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  // AI 활용의 할 일
  terminal: '<path d="m7 11 2-2-2-2"/><path d="M11 13h4"/><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  box: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
  sound: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
  panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/>',
  pointer: '<path d="M14 4.1 12 6"/><path d="m5.1 8-2.9-.8"/><path d="m6 12-1.9 2"/><path d="M7.2 2.2 8 5.1"/><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"/>',
  layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  file: '<path d="M13 22h5a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v3.3"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="m7.69 16.479 1.29 4.88a.5.5 0 0 1-.698.591l-1.843-.849a1 1 0 0 0-.879.001l-1.846.85a.5.5 0 0 1-.692-.593l1.29-4.88"/><circle cx="6" cy="14" r="3"/>',
  play: '<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  person: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
};
export const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

// ── 틀 ──
// 화면 하나. fill이면 넓은 화면에서 높이를 채우고 칸 안에서만 스크롤한다
export const page = ({ title, text, side = '', tools = '', body, fill = false, big = false }) => ({
  title: title.replace('\n', ' '),
  html: `<div class="page${fill ? ' fill' : ''}"><header class="head${big ? ' big' : ''}"><div><h1>${esc(title)}</h1><p class="sub">${esc(text)}</p></div>${side}</header>${tools ? `<div class="tools">${tools}</div>` : ''}${body}</div>`,
});
export const board = body => `<div class="board">${body}</div>`;
export const split = (main, side, isPicked) => `<div class="split${isPicked ? ' picked' : ''}">${main}${side}</div>`;
export const duo = (list, detail, isPicked) => `<div class="duo${isPicked ? ' picked' : ''}">${list}${detail}</div>`;

// ── 카드 ──
// keep을 주면 화면이 바뀌어도 그 칸의 스크롤 자리를 기억한다
export const card = ({ title = '', side = '', body, w = '', cls = '', keep = '' }) => `<section class="card ${w} ${cls}${keep ? ' scroll' : ''}"${keep ? ` data-keep="${esc(keep)}"` : ''}>${title || side ? `<div class="card-head"><h2>${esc(title)}</h2>${side}</div>` : ''}${body}</section>`;
export const stat = ({ to, title, value, text, tone = '' }) => `<a class="card stat ${tone}" href="${go(to)}"><h2>${esc(title)}</h2><p><b>${esc(value)}</b><span class="sub">${esc(text)}</span></p></a>`;
export const sub = t => `<span class="sub">${esc(t)}</span>`;

// ── 단추와 탭 ──
const face = (label, ic) => (ic ? icon(ic) : '') + esc(label);
export const button = (label, { kind = '', ic = '', data = '', disabled = false } = {}) => `<button type="button" class="btn ${kind}" ${data}${disabled ? ' disabled' : ''}>${face(label, ic)}</button>`;
export const link = (label, to, { kind = '', ic = '' } = {}) => `<a class="btn ${kind}" href="${go(to)}">${face(label, ic)}</a>`;
export const outLink = (label, url, { kind = '' } = {}) => `<a class="btn ${kind}" href="${url.startsWith('/') ? esc(url) : web(url)}" target="_blank" rel="noopener">${face(label, 'out')}</a>`;
export const tabs = (label, items, on) => `<nav class="tabs" aria-label="${esc(label)}">${items.map(({ to, name, key, count }) => `<a href="${go(to)}"${current(to === on)}>${key ? `<span class="key ${key}" aria-hidden="true"></span>` : ''}${esc(name)}${count ? `<b>${count}</b>` : ''}</a>`).join('')}</nav>`;
export const choices = (label, name, items, on) => `<div class="seg" role="group" aria-label="${esc(label)}">${items.map(v => `<button type="button" data-${name}="${esc(v)}" aria-pressed="${v === on}">${esc(v)}</button>`).join('')}</div>`;

// ── 목록 ──
// url을 주면 바깥 주소를 새 창으로 연다
export const rows = (items, on, two = false) => `<ul class="rows${two ? ' two' : ''}">${items.map(({ to, url, title, meta }) => `<li><a ${url ? `href="${web(url)}" target="_blank" rel="noopener"` : `href="${go(to)}"${current(on && to === on)}`}><span>${esc(title)}</span>${meta ? sub(meta) : ''}</a></li>`).join('')}</ul>`;
export const tag = (text, to) => to ? `<a class="tag" href="${go(to)}">${esc(text)}</a>` : `<span class="tag">${esc(text)}</span>`;
// 기술은 늘 아이콘과 함께 보인다. 아이콘은 logos.js에 적는다
export const logo = name => { const [color, box, body] = Object.hasOwn(LOGOS, name) ? LOGOS[name] : PLAIN; return `<svg class="logo${color ? '' : ' line'}" viewBox="${box}" aria-hidden="true"${color ? ` fill="${color}"` : ''}>${body}</svg>`; };
export const techTag = (name, to, on = false) => to === undefined ? `<span class="tag tech">${logo(name)}${esc(name)}</span>` : `<a class="tag tech" href="${go(to)}"${current(on)}>${logo(name)}${esc(name)}</a>`;
// 이름을 적을 자리가 없을 때 쓰는 아이콘 줄. 이름은 마우스를 올리거나 화면 낭독기로 읽는다
export const logoRow = (names, to) => `<div class="logos">${names.map(x => `<a class="chip sm" href="${go(to(x))}" aria-label="${esc(x)}" title="${esc(x)}">${logo(x)}</a>`).join('')}</div>`;
// 시간 길이와 YouTube 영상 한 줄
export const length = s => s == null ? '' : s < 3600 ? `${Math.max(1, Math.round(s / 60))}분` : `${Math.floor(s / 3600)}시간 ${Math.round(s % 3600 / 60)}분`;
export const watchUrl = (id, from) => `https://www.youtube.com/watch?v=${esc(id)}${from ? `&t=${from}s` : ''}`;
const clock = s => [s >= 3600 && Math.floor(s / 3600), String(Math.floor(s % 3600 / 60)).padStart(s >= 3600 ? 2 : 1, '0'), String(s % 60).padStart(2, '0')].filter(x => x !== false).join(':');
export const videoRows = (list, extra = () => '') => rows(list.map(v => ({
  url: watchUrl(v.id), title: v.title || '제목을 알 수 없는 영상',
  meta: [extra(v), v.channel, v.gone ? '볼 수 없음' : length(v.seconds)].filter(Boolean).join(', '),
})));
const picture = (id, v) => `${v.gone ? icon('alert') : `<img src="https://i.ytimg.com/vi/${esc(id)}/mqdefault.jpg" alt="" width="320" height="180" loading="lazy" referrerpolicy="no-referrer">`}${v.seconds ? `<span>${clock(v.seconds)}</span>` : ''}`;
export const shot = n => `<a class="thumb shot" href="${watchUrl(n.video)}" target="_blank" rel="noopener" aria-label="영상 열기">${picture(n.video, n)}</a>`;
// 담은 영상은 그림으로 알아보기 쉽게 썸네일을 붙인다. 볼 수 없게 된 영상은 빈 칸으로 둔다.
// picks를 주면 줄마다 체크박스가 붙고, state(v)가 돌려준 HTML은 제목 아래에 놓인다
export const videoList = (list, extra = () => '', { picks = null, state = () => '' } = {}) => `<ul class="rows videos${picks ? ' picking' : ''}">${list.map(v => `<li>${picks ? `<label class="pick"><input type="checkbox" data-pick="${esc(v.id)}"${picks.has(v.id) ? ' checked' : ''} aria-label="${esc(v.title || '제목을 알 수 없는 영상')} 고르기"></label>` : ''}<a href="${watchUrl(v.id)}" target="_blank" rel="noopener"><span class="thumb">${picture(v.id, v)}</span><span class="about"><b>${esc(v.title || '제목을 알 수 없는 영상')}</b>${sub([extra(v), v.channel, v.gone && '볼 수 없음'].filter(Boolean).join(', '))}</span></a>${state(v)}</li>`).join('')}</ul>`;
export const noteRows = (list, none = '이어진 지식이 아직 없습니다.') => list.length ? rows(list.map(n => ({ to: 'know/' + n.id, title: n.title, meta: n.video ? '유튜브' : n.git ? n.repo : day(n.date) })), 'know/' + store.arg) : `<p class="sub">${esc(none)}</p>`;
export const workRows = (list, { none = '기다리는 일이 없습니다.', named = true, on = '', two = false } = {}) => list.length ? rows(list.map(t => ({ to: 'todo/' + t.key, title: t.title, meta: named ? project(t.project).name : '' })), 'todo/' + on, two) : `<p class="sub">${esc(none)}</p>`;
export const more = (key, total) => total > limit(key) ? button(`${total - limit(key)}건 더 보기`, { kind: 'sm', data: `data-more="${esc(key)}"` }) : '';

// ── 상태 ──
export const empty = ({ title, text, action = '' }) => `<div class="state"><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
export const problem = ({ title, text, action = '' }) => `<div class="state bad" role="alert">${icon('alert')}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
// 값을 언제 읽었는지와 새로고침. 모든 화면의 머리 오른쪽에 둔다
export function source(name) {
  const s = store.state[name], label = FEEDS[name];
  const at = s.data?.at ? `${label} ${when(s.data.at)}${s.data.copy ? ' 사본' : ' 기준'}` : `${label}에서 아직 읽지 못했습니다`;
  if (guest()) return `<div class="source">${sub(at)}</div>`;
  const act = s.ready ? button(s.busy ? '읽는 중' : '새로고침', { kind: 'quiet sm', ic: 'refresh', data: `data-refresh="${name}"`, disabled: s.busy }) : store.view === 'link' ? '' : link('Notion 연결하기', 'link', { kind: 'quiet sm', ic: 'link' });
  return `<div class="source">${s.error ? `<span class="sub bad">${esc(s.error)}</span>` : ''}${sub(at)}${act}</div>`;
}
// 개발본부 값을 아직 못 읽었을 때 모든 화면이 같은 안내를 쓴다
export function studioWaiting() {
  const s = store.state.studio;
  return s.error && !s.busy ? problem({ title: '개발본부를 읽지 못했습니다', text: s.error, action: button('다시 읽기', { ic: 'refresh', data: 'data-refresh="studio"' }) }) : empty({ title: '개발본부를 읽고 있습니다', text: '처음 읽을 때는 30초쯤 걸립니다. 다 읽으면 저절로 나타납니다.' });
}

// ── 프로젝트 ──
export const counted = p => p.goal.total ? `${p.goal.unit} ${p.goal.total}개 중 ${p.goal.done}개` : '진행 기록 없음';
export const progress = (name, done, total) => `<progress max="${total || 1}" value="${done}" aria-label="${esc(name)} 진행률"></progress>`;
export const projectCard = (p, w) => `<a class="card proj ${w}" href="${go('dev/' + p.id)}"><img src="/cover/${esc(p.id)}" alt=""><div><div class="card-head"><h3>${esc(p.name)}</h3>${p.decisions.length ? sub(`답할 일 ${p.decisions.length}개`) : ''}</div>${progress(p.name, p.goal.done, p.goal.total)}<p class="sub">${esc(p.stage)}, ${esc(counted(p))}</p></div></a>`;

// ── 공간마다 쓰는 탭 ──
export const areaTabs = on => tabs('지식 영역', [{ to: 'know', name: '전체' }, ...knowledge().areas.filter(a => a.count).map(a => ({ to: 'know/a-' + a.id, name: a.name, key: a.id }))], on);
export const devTabs = (list, on) => tabs('개발본부 보기', [{ to: 'dev', name: '전체' }, { to: 'todo', name: '답할 일', count: decisions().length }, ...list.map(p => ({ to: 'dev/' + p.id, name: p.name }))], on);
// 지도는 칸의 크기를 잰 다음 app.js가 그린다
export const mapBox = () => '<div class="mapbox" data-map></div>';
