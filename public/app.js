// 주소를 읽어 화면을 고르고, 상단 바와 모든 클릭을 맡는다
import { mountMap } from './map.js';
import { decisions, feeds, guest, knowledge, limit, notes, picked, showMore, small, store } from './store.js';
import { esc, go, icon, page, problem } from './ui.js';
import home from './pages/home.js';
import know, { filter, reading } from './pages/know.js';
import dev from './pages/dev.js';
import todo from './pages/todo.js';
import ai from './pages/ai.js';
import log from './pages/log.js';
import lab from './pages/lab.js';
import tube from './pages/tube.js';
import folio from './pages/folio.js';
import link from './pages/link.js';
import find from './pages/find.js';
import parts from './pages/parts.js';

const pages = { home, know, dev, todo, ai, log, lab, tube, folio, link, find, parts };
// 상단 메뉴. 새 공간은 여기와 pages에 한 줄씩 더한다
const spaces = [['home', '홈'], ['know', '지식'], ['dev', '개발본부'], ['ai', 'AI 활용'], ['log', '개발 이력'], ['lab', 'AI 실험실'], ['tube', '유튜브'], ['folio', '포트폴리오']];
const open = ['know', 'log', 'find']; // 손님이 볼 수 있는 화면
const within = { todo: 'dev', parts: 'link' };

const $top = document.getElementById('top'), $main = document.getElementById('main'), $toast = document.getElementById('toast');
const scrolls = {};
// 지도 칸의 크기가 바뀌면 그 크기로 다시 그린다
let map;
const sized = new ResizeObserver(() => map?.resize());
let stamp = '', poll, toastTimer;

function parse() {
  const [, view, ...rest] = location.hash.split('/');
  store.view = Object.hasOwn(pages, view ?? '') ? view : 'home';
  if (guest() && !open.includes(store.view)) { store.view = 'know'; store.arg = ''; return; }
  try { store.arg = decodeURIComponent(rest.join('/')); } catch { store.arg = ''; }
}

function top() {
  const on = within[store.view] ?? store.view, n = decisions().length, bad = feeds.some(id => store.state[id]?.error), cur = id => id === on ? ' aria-current="page"' : '';
  $top.innerHTML = `<a class="brand" href="${go('home')}">세컨 브레인</a>
    <nav class="nav" aria-label="주 메뉴">${spaces.filter(([id]) => !guest() || open.includes(id)).map(([id, name]) => `<a href="${go(id)}"${cur(id)}>${name}${id === 'dev' && n ? `<b aria-label="답할 일 ${n}개">${n}</b>` : ''}</a>`).join('')}</nav>
    <form class="search" role="search">${icon('search')}<input class="input" name="q" type="search" placeholder="${guest() ? '지식에서 찾기' : '지식과 개발본부에서 찾기'}" aria-label="전체 검색" aria-keyshortcuts="/" autocomplete="off" value="${store.view === 'find' ? esc(store.arg) : ''}"><kbd aria-hidden="true">/</kbd></form>
    ${guest() ? '' : `<a class="btn quiet" href="${go('link')}"${cur('link')} aria-label="${bad ? '연결 확인' : '연결'}">${icon(bad ? 'alert' : 'link')}<span>${bad ? '연결 확인' : '연결'}</span></a>`}`;
  // 좁은 화면에서는 메뉴가 옆으로 길어서, 지금 메뉴가 보이는 자리로 옮긴다
  const nav = $top.querySelector('.nav'), now = nav.querySelector('[aria-current]');
  if (now) nav.scrollLeft = now.offsetLeft - nav.offsetLeft - (nav.clientWidth - now.offsetWidth) / 2;
}

function drawMap() {
  const box = $main.querySelector('[data-map]');
  if (!box) return;
  const { arg, view, scope } = store, rest = p => arg.startsWith(p) ? arg.slice(2) : '';
  map = mountMap(box, { ...knowledge().map, notes: notes(), room: view, gentle: view === 'home', small: small.matches, scope, ...(view === 'know' && { kind: store.kind, area: rest('a-'), concept: rest('c-'), project: rest('p-'), pick: rest('v-') && 'yt-' + rest('v-'), inbox: arg === 'inbox' }) });
}

function render(moved = false) {
  if (!store.state) return;
  // 누른 줄의 초점을 화면을 다시 그린 뒤에도 이어 준다
  const held = document.activeElement, mark = el => el.getAttribute('href') ?? (el.dataset.pick && 'pick:' + el.dataset.pick) ?? (el.dataset.pickall && 'all'), focused = $main.contains(held) ? mark(held) : null;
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
  if (focused) [...$main.querySelectorAll('a, [data-pick], [data-pickall]')].find(a => mark(a) === focused)?.focus({ preventScroll: true });
  loadText();
}

// 고른 내용이 화면 밖에 있으면 그 자리로 옮긴다
function land() {
  const el = $main.querySelector('[data-land]');
  if (!el) return false;
  const { top, bottom } = el.getBoundingClientRect();
  if (top > innerHeight * .6 || bottom < innerHeight * .3) el.scrollIntoView({ block: 'start' });
  return true;
}

function route() {
  const before = store.view, old = store.arg;
  parse();
  // 다른 목록으로 가면 보이지 않는 영상이 골라진 채로 남지 않게 한다
  if (before !== store.view || old !== store.arg) { store.picks.clear(); store.sure = ''; store.editing = ''; }
  if (store.view === 'know' && filter(store.arg)) { const next = 'know' + (store.arg ? '/' + encodeURIComponent(store.arg) : ''); if (next !== store.listRoute) for (const key of Object.keys(scrolls)) if (key.startsWith(next + '/') || key === 'shelf/' + next) delete scrolls[key]; store.listRoute = next; }
  render(true);
  if (before !== store.view) { scrollTo(0, 0); $main.focus({ preventScroll: true }); } else if (!land()) { if (small.matches) scrollTo(0, 0); }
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

// 적다 만 글이 있으면 화면을 갈아 끼우지 않는다
const drafting = () => [...$main.querySelectorAll('[data-draft] :is(input, textarea)')].some(el => el.value !== el.defaultValue);

async function load() {
  clearTimeout(poll);
  try {
    const response = await fetch('/api/state');
    if (!response.ok) throw new Error();
    const next = await response.json(), mark = JSON.stringify([...feeds, 'ai'].map(id => next[id]).map(s => [s?.data?.at, s?.busy, s?.error, s?.ready, s?.notice, s?.data?.jobs])), first = !store.state;
    store.state = next;
    // 글을 쓰는 중이면 화면을 갈아 끼우지 않는다
    if (first) { stamp = mark; route(); } else if (mark !== stamp && !document.activeElement?.matches('input:not([type=checkbox]), textarea, select') && !document.getElementById('say')?.value && !drafting()) { stamp = mark; store.texts = {}; const y = scrollY; render(); scrollTo(0, y); }
  } catch (e) {
    if (e instanceof Error && e.message && !(e instanceof TypeError)) console.error(e);
    if (store.state) toast('앱 서버와 연결이 끊겼습니다. 앱이 켜져 있는지 확인하세요.');
    else $main.innerHTML = page({ title: '세컨 브레인', text: '', body: problem({ title: '앱 서버에 연결하지 못했습니다', text: '앱을 켜면 저절로 다시 연결합니다.' }) }).html;
  }
  poll = setTimeout(load, !store.state || feeds.some(id => store.state[id]?.busy) ? 3000 : 60_000);
}

// 앱이 따로 들고 있는 값을 고치고 화면을 새로 그린다
async function send(to, value) {
  const r = await fetch('/api/do/' + to, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) }).catch(() => null), body = await r?.json().catch(() => null);
  if (!r?.ok) { toast(body?.error ?? '저장하지 못했습니다. 앱이 켜져 있는지 확인하세요.'); return null; }
  return body;
}
async function change(to, value, done) {
  if (!await send(to, value)) return false;
  $main.querySelector('[data-draft]')?.removeAttribute('data-draft');
  store.picks.clear(); stamp = ''; document.activeElement?.blur?.();
  await load(); if (done) toast(done);
  return true;
}
const redraw = () => { const y = scrollY; render(); scrollTo(0, y); };
const chosen = button => button.dataset.ids?.split(' ') ?? [...store.picks];
let memoTimer;
function saveMemo(el) {
  const id = el.dataset.memo, text = el.value, t = store.texts['yt-' + id]?.video, state = document.getElementById('memo-state');
  if (t) t.memo = text;
  clearTimeout(memoTimer); state.textContent = '적는 중입니다.';
  memoTimer = setTimeout(async () => { const ok = await send('videos/memo', { id, text }); if (state.isConnected) state.textContent = ok ? '저장했습니다.' : '저장하지 못했습니다. 글을 복사해 두세요.'; }, 600);
}

const actions = {
  sum(_, button) { const ids = chosen(button); change('videos/sum', { ids }, `${ids.length}개를 요약 차례에 넣었습니다.`); },
  unsum(_, button) { location.hash = go('know'); change('videos/drop', { ids: chosen(button) }, '지도에서 뺐습니다. 메모는 남아 있어 다시 요약하면 보입니다.'); },
  unwait(ids) { change('videos/wait', { ids: ids.split(' ') }, '기다리던 요약을 취소했습니다.'); },
  hide() { const ids = [...store.picks]; change('youtube/hide', { ids }, `${ids.length}개를 지웠습니다. 지운 영상에서 되돌릴 수 있습니다.`); },
  unhide() { const ids = [...store.picks]; change('youtube/unhide', { ids }, `${ids.length}개를 되돌렸습니다.`); },
  editlog(id) { store.editing = id; redraw(); if (id) { const el = document.getElementById('log-title'); el?.focus(); el?.scrollIntoView({ block: 'center' }); } },
  // 적은 경험은 되돌릴 수 없으므로 한 번 더 눌러야 지워진다
  droplog(id) { if (store.sure !== id) { store.sure = id; redraw(); $main.querySelector(`[data-droplog="${id}"]`)?.focus(); return; } store.sure = ''; if (store.editing === id) store.editing = ''; change('devlog/remove', { id }, '경험을 지웠습니다.'); },
  unpick() { store.picks.clear(); redraw(); },
  more(key) { const from = limit(key); showMore(key); render(); $main.querySelectorAll(`[data-keep] .rows a, .w8 .rows a`)[from]?.focus(); },
  scope(value) { store.scope = value; try { localStorage.setItem('scope', value); } catch {} render(); $main.querySelector(`[data-scope="${value}"]`)?.focus(); },
  kind(value) { store.kind = value; render(); $main.querySelector(`.seg [data-kind="${value}"]`)?.focus(); },
  labkind(value) { store.labKind = value; render(); $main.querySelector(`[data-labkind="${value}"]`)?.focus(); },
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
    actions.clip(t.prompt + mine);
  },
  async clip(text) {
    try { await navigator.clipboard.writeText(text); toast('복사했습니다. Claude Code나 Codex에 붙여 넣으세요.'); } catch { toast('복사하지 못했습니다. 브라우저의 클립보드 권한을 확인하세요.'); }
  },
};

addEventListener('hashchange', route);
small.addEventListener('change', () => render());
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
document.addEventListener('keydown', e => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !document.activeElement?.matches('input:not([type=checkbox]), textarea, select')) { e.preventDefault(); $top.querySelector('input')?.select(); } });
$top.addEventListener('submit', e => { e.preventDefault(); const q = new FormData(e.target).get('q').trim(); if (q) location.hash = go('find/' + encodeURIComponent(q)); });
$main.addEventListener('click', e => {
  const button = e.target.closest('button');
  for (const name of Object.keys(button?.dataset ?? {})) if (Object.hasOwn(actions, name)) actions[name](button.dataset[name], button);
});
$main.addEventListener('change', e => {
  const { pick, pickall } = e.target.dataset;
  if (pick) store.picks[e.target.checked ? 'add' : 'delete'](pick);
  else if (pickall) pickall.split(' ').forEach(id => store.picks[e.target.checked ? 'add' : 'delete'](id));
  else return;
  redraw();
});
$main.addEventListener('submit', e => {
  const form = e.target.closest('[data-draft="log"]');
  if (!form) return;
  e.preventDefault();
  const v = { ...Object.fromEntries(new FormData(form)), id: form.dataset.id ?? '' };
  store.editing = '';
  // 새로 적은 경험은 적기 시작한 기술로 돌아가서 보여 준다
  const about = store.arg.startsWith('new-') ? store.arg.slice(4) : null;
  change('devlog/save', v, '경험을 저장했습니다.').then(ok => { if (ok && about !== null) location.hash = go('log' + (about ? '/t-' + encodeURIComponent(about) : '')); });
});
$main.addEventListener('input', e => { if (e.target.dataset.memo) saveMemo(e.target); });
parse(); load();
