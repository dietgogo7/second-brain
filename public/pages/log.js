// 개발 이력: 써 본 기술(개발 스펙)과 달마다 한 일(히스토리). 지난 경험은 직접 적어 쌓는다
import { guest, kindOf, limit, notes, project, store } from '../store.js';
import { board, button, card, choices, empty, esc, go, link, logo, logoRow, more, noteRows, page, rows, source, split, sub, tabs, techTag } from '../ui.js';

const n = x => x.toLocaleString('ko-KR'), month = m => `${m.slice(0, 4)}년 ${+m.slice(5, 7)}월`, data = () => store.state.devlog.data;
const inArea = x => store.scope === '전체' || x.area === store.scope;
const to = name => 'log/t-' + encodeURIComponent(name);
const group = (title, body) => `<section class="group"><h3>${title}</h3>${body}</section>`;
const span = e => month(e.begun) + (!e.ended ? '부터' : e.ended === e.begun ? '' : `부터 ${month(e.ended)}까지`);
// 기술마다 고른 범위에서 쓴 곳만 센다
const used = () => data().tech.map(t => ({ ...t, uses: t.uses.filter(inArea) })).filter(t => t.uses.length);

const entry = e => `<article class="entry"><div class="entry-head"><h4>${esc(e.title)}</h4>${sub(`${span(e)}, ${e.area}`)}</div>${e.text ? `<p>${esc(e.text)}</p>` : ''}${e.tech.length ? `<div class="tags">${e.tech.map(t => techTag(t, to(t))).join('')}</div>` : ''}${guest() ? '' : `<div class="actions">${button('고치기', { kind: 'sm', data: `data-editlog="${esc(e.id)}"` })}${button(store.sure === e.id ? '정말 지우기' : '지우기', { kind: 'quiet sm', data: `data-droplog="${esc(e.id)}"` })}</div>`}</article>`;

// 경험 적기. 고칠 때도 같은 칸을 쓴다
function form() {
  if (guest()) return '';
  const fresh = store.arg.startsWith('new-'), about = fresh ? store.arg.slice(4) : '';
  const e = data().entries.find(x => x.id === store.editing) ?? { title: '', begun: '', ended: '', area: '개인', tech: about ? [about] : [], text: '' };
  const field = (id, label, input) => `<div class="field"><label for="log-${id}">${label}</label>${input}</div>`;
  return card({ title: e.id ? '경험 고치기' : '경험 적기', body: `<form class="log-form" data-draft="log"${e.id ? ` data-id="${esc(e.id)}"` : ''}>
    ${field('title', '무엇을 했나요', `<input class="input" id="log-title" name="title" maxlength="200" required value="${esc(e.title)}" placeholder="예: 주문 시스템을 웹으로 옮겼다">`)}
    <div class="two">${field('begun', '시작한 달', `<input class="input" id="log-begun" name="begun" type="month" required value="${esc(e.begun)}">`)}${field('ended', '끝난 달(하는 중이면 비움)', `<input class="input" id="log-ended" name="ended" type="month" value="${esc(e.ended)}">`)}</div>
    ${field('tech', '쓴 기술(쉼표로 나눔)', `<input class="input" id="log-tech" name="tech" list="log-known" value="${esc(e.tech.join(', '))}" placeholder="예: C#과 .NET, SQL Server"><datalist id="log-known">${data().tech.map(t => `<option value="${esc(t.name)}"></option>`).join('')}</datalist>`)}
    ${field('text', '맡은 일과 배운 점', `<textarea class="input" id="log-text" name="text">${esc(e.text)}</textarea>`)}
    ${field('area', '어디에서', `<select class="input" id="log-area" name="area">${['개인', '회사'].map(a => `<option${a === e.area ? ' selected' : ''}>${a}</option>`).join('')}</select>`)}
    <div class="actions"><button class="btn main">${e.id ? '고친 내용 저장' : '저장'}</button>${e.id ? button('그만두기', { data: 'data-editlog=""' }) : fresh ? link('그만두기', about ? to(about) : 'log') : ''}</div></form>` });
}

// ── 개발 스펙 ──
const LEADS = 6, SHOWN = 9; // 크게 보일 기술과 처음에 펼칠 프로젝트 수
const place = u => u.note ? { to: 'know/' + u.note } : project(u.repo) ? { to: 'dev/' + u.repo } : { url: data().repos.find(r => r.id === u.repo)?.url || undefined, to: 'log/history' };
const all = (key, total, unit) => button(`${total}${unit} 모두 보기`, { kind: 'sm', data: `data-more="${esc(key)}"` });

// 고른 기술 하나. 어디에 썼고 무엇을 배웠는지
function detail(one, land) {
  const where = one.uses.filter(u => !u.entry), mine = data().entries.filter(e => e.tech.includes(one.name) && inArea(e)), linked = one.notes.map(id => notes().find(x => x.id === id)).filter(x => x && inArea(x)), by = k => linked.filter(x => kindOf(x) === k).slice(0, 5);
  const learned = by('배운 것'), made = by('정한 것'), key = 'log/uses/' + one.name, cut = store.limits[key] ? where.length : SHOWN;
  return `<section class="card"${land ? ' data-land' : ''} aria-label="${esc(one.name)}"><div class="tech-head"><span class="chip big">${logo(one.name)}</span><div><h2>${esc(one.name)}</h2>${sub(`${one.group}, ${one.uses.length}곳에서 씀`)}</div></div>
    ${mine.length ? group('적어 둔 경험', `<div class="entries">${mine.map(entry).join('')}</div>`) : ''}
    ${where.length ? group('쓴 프로젝트', rows(where.slice(0, cut).map(u => ({ ...place(u), title: u.name, meta: u.area }))) + (where.length > cut ? all(key, where.length, '곳') : '')) : ''}
    ${learned.length ? group('배운 것', noteRows(learned)) : ''}${made.length ? group('정한 것', noteRows(made)) : ''}
    ${guest() ? '' : `<div class="actions">${link('이 기술로 한 일 적기', 'log/new-' + encodeURIComponent(one.name), { kind: 'sm' })}</div>`}</section>`;
}

function spec() {
  const d = data(), list = used().sort((a, b) => b.uses.length - a.uses.length), name = store.arg.startsWith('t-') ? store.arg.slice(2) : '';
  if (!list.length) return board(`<div class="w8">${card({ body: empty({ title: '아직 없습니다', text: '저장소를 읽거나 경험을 적으면 여기에 모입니다.' }) })}</div>`);
  const one = name ? list.find(t => t.name === name) : list[0], leads = list.slice(0, LEADS), others = d.groups.map(g => [g, list.slice(LEADS).filter(t => t.group === g)]).filter(([, l]) => l.length);
  const recent = d.entries.filter(inArea).sort((a, b) => b.begun.localeCompare(a.begun)).slice(0, 4);
  // 프로젝트마다 쓴 기술을 모은다. 내 프로젝트를 먼저, 기술이 많은 것부터
  const by = new Map();
  for (const t of list) for (const u of t.uses) if (!u.entry) { const p = by.get(u.name) ?? { u, tech: [] }; if (!p.tech.includes(t.name)) p.tech.push(t.name); by.set(u.name, p); }
  const made = [...by.values()].sort((a, b) => (a.u.area !== '개인') - (b.u.area !== '개인') || b.tech.length - a.tech.length), key = 'log/made', cut = store.limits[key] ? made.length : SHOWN;
  const title = u => { const p = place(u); return `<a href="${p.url ? esc(p.url) : go(p.to)}"${p.url ? ' target="_blank" rel="noopener"' : ''}>${esc(u.name)}</a>`; };
  const side = store.editing ? form() : one ? detail(one, !!name) : card({ body: empty({ title: '이 범위에는 쓴 곳이 없습니다', text: `${name}을(를) 쓴 곳이 없거나, 적은 경험을 지웠습니다.`, action: link('개발 스펙 보기', 'log') }) });
  return `<nav class="leads" aria-label="많이 쓴 기술">${leads.map(t => `<a class="card lead-tech" href="${go(to(t.name))}"${t === one ? ' aria-current="true"' : ''}><span class="chip big">${logo(t.name)}</span><span><b>${esc(t.name)}</b>${sub(`${t.uses.length}곳`)}</span></a>`).join('')}</nav>${split(`<div class="stack">
    ${recent.length ? card({ title: '최근에 한 일', side: link('히스토리 보기', 'log/history', { kind: 'quiet sm' }), body: `<div class="did">${recent.map(e => `<article>${logoRow(e.tech, to)}<h3>${esc(e.title)}</h3><p class="sub">${esc(e.text.split('\n')[0])}</p></article>`).join('')}</div>` }) : ''}
    ${made.length ? card({ title: '프로젝트는 이렇게 만들었습니다', side: sub(`${made.length}개`), body: `<ul class="made">${made.slice(0, cut).map(p => `<li><div>${title(p.u)}${sub(p.u.area)}</div>${logoRow(p.tech, to)}</li>`).join('')}</ul>${made.length > cut ? all(key, made.length, '개') : ''}` }) : ''}</div>`, `<div class="stack">${side}
    ${others.length ? card({ title: '그 밖의 기술', side: sub(`${list.length - leads.length}개`), body: others.map(([g, l]) => group(esc(g), `<div class="tags">${l.map(t => techTag(t.name, to(t.name), t === one)).join('')}</div>`)).join('') }) : ''}
    <p class="sub">이 PC의 저장소 ${d.repos.length}개와 프로젝트 소개 문서에서 찾았습니다.${d.missing.length ? ` 찾지 못한 저장소: ${esc(d.missing.join(', '))}` : ''}</p></div>`, !!name || !!store.editing)}`;
}

// ── 히스토리 ──
function history() {
  const d = data(), repos = d.repos.filter(inArea), mine = d.entries.filter(inArea), known = notes().filter(x => !x.card && !x.video && x.date && inArea(x));
  const months = [...new Set([...repos.flatMap(r => Object.keys(r.months)), ...mine.map(e => e.begun), ...known.map(x => x.date.slice(0, 7))])].sort().reverse(), key = 'log/history', shown = months.slice(0, limit(key));
  const one = m => {
    const now = known.filter(x => x.date.startsWith(m)), made = now.filter(x => x.git), learned = now.filter(x => !x.git), work = repos.filter(r => r.months[m]).sort((a, b) => b.months[m] - a.months[m]), commits = work.reduce((a, r) => a + r.months[m], 0), solved = learned.filter(x => x.type === '문제 해결'), key = 'log/solved/' + m, cut = store.limits[key] ? solved.length : 5;
    const facts = [commits && `커밋 ${n(commits)}개`, made.length && `정한 것 ${made.length}건`, learned.length && `배운 것 ${learned.length}건`].filter(Boolean).join(', ');
    return card({ title: month(m), side: facts ? sub(facts) : '', body: `${mine.some(e => e.begun === m) ? `<div class="entries">${mine.filter(e => e.begun === m).map(entry).join('')}</div>` : ''}
      ${work.length || solved.length ? `<div class="halves">${work.length ? group('일한 프로젝트', rows(work.map(r => ({ ...(project(r.id) ? { to: 'dev/' + r.id } : r.url ? { url: r.url } : { to: 'log' }), title: r.name + (r.first.startsWith(m) ? ', 시작' : ''), meta: `커밋 ${n(r.months[m])}개` })))) : ''}${solved.length ? group('해결한 문제', noteRows(solved.slice(0, cut)) + (solved.length > cut ? button(`${solved.length}건 모두 보기`, { kind: 'sm', data: `data-more="${key}"` }) : '')) : ''}</div>` : ''}` });
  };
  return board(`<div class="w8 stack">${shown.map(one).join('') || card({ body: empty({ title: '아직 없습니다', text: '저장소를 읽거나 경험을 적으면 달마다 쌓입니다.' }) })}${more(key, months.length)}</div><div class="w4 stack aside">${form()}</div>`);
}

export default function log() {
  const old = store.arg === 'history', fresh = store.arg.startsWith('new-');
  return page({
    title: '개발 이력', text: '써 본 기술과 해 온 일을 쌓아 둡니다', side: source('devlog'),
    tools: tabs('개발 이력 보기', [{ to: 'log', name: '개발 스펙' }, { to: 'log/history', name: '히스토리' }], old ? 'log/history' : 'log') + (guest() ? '' : `<div class="actions">${choices('개인과 회사', 'scope', ['전체', '개인', '회사'], store.scope)}${fresh || old ? '' : link('경험 적기', 'log/new-', { kind: 'sm', ic: 'plus' })}</div>`),
    body: fresh ? board(`<div class="w6">${form()}</div>`) : old ? history() : spec(),
  });
}
