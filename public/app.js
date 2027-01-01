// 주소를 읽어 화면을 고르고, 상단 바와 모든 클릭을 맡는다
import { knowledgeMap } from './map.js';
import { decisions, feeds, knowledge, limit, notes, picked, showMore, small, store } from './store.js';
import { esc, go, icon, page, problem } from './ui.js';
import home from './pages/home.js';
import know, { filter, reading } from './pages/know.js';
import dev from './pages/dev.js';
import todo from './pages/todo.js';
import tube from './pages/tube.js';
import folio from './pages/folio.js';
import link from './pages/link.js';
import find from './pages/find.js';
import parts from './pages/parts.js';

const pages = { home, know, dev, todo, tube, folio, link, find, parts };
// 상단 메뉴. 새 공간은 여기와 pages에 한 줄씩 더한다
const spaces = [['home', '홈'], ['know', '지식'], ['dev', '개발본부'], ['tube', '유튜브'], ['folio', '포트폴리오']];
const within = { todo: 'dev', parts: 'link' };

const $top = document.getElementById('top'), $main = document.getElementById('main'), $toast = document.getElementById('toast');
const scrolls = {};
// 지도 칸의 크기가 바뀌면 그 비율로 다시 그린다
let resizing;
const sized = new ResizeObserver(() => { clearTimeout(resizing); resizing = setTimeout(drawMap, 120); });
let stamp = '', poll, toastTimer;

function parse() {
  const [, view, ...rest] = location.hash.split('/');
  store.view = Object.hasOwn(pages, view ?? '') ? view : 'home';
  try { store.arg = decodeURIComponent(rest.join('/')); } catch { store.arg = ''; }
}

function top() {
  const on = within[store.view] ?? store.view, n = decisions().length, bad = feeds.some(id => store.state[id].error), cur = id => id === on ? ' aria-current="page"' : '';
  $top.innerHTML = `<a class="brand" href="${go('home')}">세컨 브레인</a>
    <nav class="nav" aria-label="주 메뉴">${spaces.map(([id, name]) => `<a href="${go(id)}"${cur(id)}>${name}${id === 'dev' && n ? `<b aria-label="답할 일 ${n}개">${n}</b>` : ''}</a>`).join('')}</nav>
    <form class="search" role="search">${icon('search')}<input class="input" name="q" type="search" placeholder="지식과 개발본부에서 찾기" aria-label="전체 검색" aria-keyshortcuts="/" autocomplete="off" value="${store.view === 'find' ? esc(store.arg) : ''}"><kbd aria-hidden="true">/</kbd></form>
    <a class="btn quiet" href="${go('link')}"${cur('link')} aria-label="${bad ? '연결 확인' : '연결'}">${icon(bad ? 'alert' : 'link')}<span>${bad ? '연결 확인' : '연결'}</span></a>`;
}

function drawMap() {
  const box = $main.querySelector('[data-map]');
  if (!box) return;
  const { arg, view, scope } = store, rest = arg.slice(2), ratio = Math.min(2.4, Math.max(.8, box.clientWidth / box.clientHeight || 1.6));
  box.innerHTML = knowledgeMap({ ...knowledge().map, notes: notes(), ratio, small: small.matches, scope, ...(view === 'know' && { kind: store.kind, area: arg.startsWith('a-') ? rest : '', concept: arg.startsWith('c-') ? rest : '', project: arg.startsWith('p-') ? rest : '', inbox: arg === 'inbox' }) });
}

function render(moved = false) {
  if (!store.state) return;
  // 누른 줄의 초점을 화면을 다시 그린 뒤에도 이어 준다
  const focused = $main.contains(document.activeElement) ? document.activeElement.getAttribute('href') : null;
  $main.querySelectorAll('[data-keep]').forEach(el => { scrolls[el.dataset.keep] = el.scrollTop; });
  const { title, html } = pages[store.view]();
  top(); $main.innerHTML = html; drawMap();
  sized.disconnect();
  const box = $main.querySelector('[data-map]');
  if (box) sized.observe(box);
  document.title = store.view === 'home' ? '세컨 브레인' : `${title} | 세컨 브레인`;
  $main.querySelectorAll('[data-keep]').forEach(el => { el.scrollTop = scrolls[el.dataset.keep] ?? 0; });
  // 다른 글로 옮겨 왔을 때만, 고른 줄이 목록 밖에 있으면 보이게 한다
  if (moved) $main.querySelectorAll('[data-keep] [aria-current]').forEach(a => {
    const box = a.closest('[data-keep]'), b = box.getBoundingClientRect(), r = a.getBoundingClientRect();
    if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - b.height / 3;
  });
  if (focused) [...$main.querySelectorAll('a')].find(a => a.getAttribute('href') === focused)?.focus({ preventScroll: true });
  loadText();
}

function route() {
  const before = store.view;
  parse();
  if (store.view === 'know' && filter(store.arg)) { const next = 'know' + (store.arg ? '/' + encodeURIComponent(store.arg) : ''); if (next !== store.listRoute) for (const key of Object.keys(scrolls)) if (key.startsWith(next + '/') || key === 'shelf/' + next) delete scrolls[key]; store.listRoute = next; }
  render(true);
  if (before !== store.view) { scrollTo(0, 0); $main.focus({ preventScroll: true }); } else if (small.matches) scrollTo(0, 0);
}

// 글을 열면 본문을 읽어 온다. 한 번 읽은 글은 원본이 바뀔 때까지 다시 읽지 않는다
async function loadText() {
  const n = reading();
  if (!n || store.texts[n.id]) return;
  const texts = store.texts;
  texts[n.id] = { busy: true };
  const r = await fetch('/api/note/' + encodeURIComponent(n.id)).catch(() => null), body = await r?.json().catch(() => null);
  texts[n.id] = r?.ok && body ? body : { error: body?.error ?? '본문을 읽지 못했습니다. 앱이 켜져 있는지 확인하세요.', locked: r?.status === 409 };
  if (reading()?.id === n.id) render();
}

function toast(text) { $toast.textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => $toast.textContent = '', 4000); }

async function load() {
  clearTimeout(poll);
  try {
    const response = await fetch('/api/state');
    if (!response.ok) throw new Error();
    const next = await response.json(), mark = JSON.stringify(feeds.map(id => next[id]).map(s => [s.data?.at, s.busy, s.error, s.ready])), first = !store.state;
    store.state = next;
    // 글을 쓰는 중이면 화면을 갈아 끼우지 않는다
    if (first) { stamp = mark; route(); } else if (mark !== stamp && !document.activeElement?.matches('input, textarea') && !document.getElementById('say')?.value) { stamp = mark; store.texts = {}; const y = scrollY; render(); scrollTo(0, y); }
  } catch (e) {
    if (e instanceof Error && e.message && !(e instanceof TypeError)) console.error(e);
    if (store.state) toast('앱 서버와 연결이 끊겼습니다. 앱이 켜져 있는지 확인하세요.');
    else $main.innerHTML = page({ title: '세컨 브레인', text: '', body: problem({ title: '앱 서버에 연결하지 못했습니다', text: '앱을 켜면 저절로 다시 연결합니다.' }) }).html;
  }
  poll = setTimeout(load, !store.state || feeds.some(id => store.state[id].busy) ? 3000 : 60_000);
}

const actions = {
  more(key) { const from = limit(key); showMore(key); render(); $main.querySelectorAll(`[data-keep] .rows a, .w8 .rows a`)[from]?.focus(); },
  scope(value) { store.scope = value; try { localStorage.setItem('scope', value); } catch {} render(); $main.querySelector(`[data-scope="${value}"]`)?.focus(); },
  kind(value) { store.kind = value; render(); $main.querySelector(`.seg [data-kind="${value}"]`)?.focus(); },
  reread() { delete store.texts[store.arg]; render(); },
  async refresh(name, button) {
    button.disabled = true;
    const r = await fetch('/api/refresh/' + name, { method: 'POST' }).catch(() => null);
    if (!r?.ok) toast((await r?.json().catch(() => null))?.error ?? '새로고침하지 못했습니다.');
    load();
  },
  async copy(answer) {
    const t = picked(), say = document.getElementById('say'), mine = [answer, say?.value.trim()].filter(Boolean).join('. ');
    if (t.kind === '결정' && !mine) { toast('덧붙일 말을 먼저 적어 주세요.'); say.focus(); return; }
    try { await navigator.clipboard.writeText(t.prompt + mine); toast('복사했습니다. Claude Code나 Codex에 붙여 넣으세요.'); } catch { toast('복사하지 못했습니다. 브라우저의 클립보드 권한을 확인하세요.'); }
  },
};

addEventListener('hashchange', route);
small.addEventListener('change', () => render());
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
document.addEventListener('keydown', e => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !document.activeElement?.matches('input, textarea')) { e.preventDefault(); $top.querySelector('input')?.select(); } });
$top.addEventListener('submit', e => { e.preventDefault(); const q = new FormData(e.target).get('q').trim(); if (q) location.hash = go('find/' + encodeURIComponent(q)); });
$main.addEventListener('click', e => {
  const button = e.target.closest('button');
  for (const name of Object.keys(button?.dataset ?? {})) if (Object.hasOwn(actions, name)) actions[name](button.dataset[name], button);
});
parse(); load();
