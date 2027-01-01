// AI 활용. 할 일을 고르면 쓸 도구와 부르는 말이 나온다. 내용은 content/ai.json에 적는다
import { notes, small, store } from '../store.js';
import { button, card, day, duo, empty, esc, go, icon, link, logo, noteRows, outLink, page, problem, sub, tag } from '../ui.js';
import { LOGOS } from '../logos.js';

const group = (title, body, cls = '') => `<section class="group ${cls}"><h3>${esc(title)}</h3>${body}</section>`;
// 로고가 없는 도구는 이름을 글자로 적는다
const who = names => `<span class="who">${names.map(n => Object.hasOwn(LOGOS, n) ? `<span role="img" aria-label="${esc(n)}" title="${esc(n)}">${logo(n)}</span>` : sub(n)).join('')}</span>`;
const isNew = j => j.added && Date.now() - Date.parse(j.added) < 14 * 864e5;

const shelf = ({ groups, jobs }, on) => card({ keep: 'ai', body: groups.map(g => group(g, `<ul class="rows jobs">${jobs.filter(j => j.group === g).map(j => `<li><a href="${go('ai/' + j.id)}"${j === on ? ' aria-current="page"' : ''}>${icon(j.icon)}<span>${esc(j.name)}</span>${who(j.by)}</a></li>`).join('')}</ul>`)).join('') });

function recipe(j, counted) {
  const says = `<ul class="says">${j.say.map(t => `<li><span>${esc(t)}</span>${button('복사', { kind: 'sm', ic: 'copy', data: `data-clip="${esc(t)}" aria-label="${esc(t)} 복사"` })}</li>`).join('')}</ul>`;
  const picks = `<div class="picks">${[['먼저', j.first], ...j.others.map(o => ['다른 선택', o])].map(([when, [name, why, to]]) => `<div>${sub(when)}<b>${to ? `<a href="${go('ai/' + to)}">${esc(name)}</a>` : esc(name)}</b><p>${esc(why)}</p></div>`).join('')}</div>`;
  const items = list => list.map(t => `<li>${esc(t)}</li>`).join(''), known = j.notes.map(id => notes().find(n => n.id === id)).filter(Boolean);
  const facts = [j.skill && `스킬 ${j.skill}`, `쓰는 곳 ${j.where}`, j.used && `${day(counted)}까지 Claude Code에서 ${j.used}`].filter(Boolean);
  return card({ cls: 'reader', keep: 'ai/' + j.id, body: `<div class="actions back">${link('목록으로', 'ai', { kind: 'sm', ic: 'back' })}</div>
    <article class="recipe"><header><span class="chip big">${icon(j.icon)}</span><div><h2>${esc(j.name)}</h2><p class="sub">${esc(j.line)}</p></div>${isNew(j) ? tag('새로 만듦') : ''}</header>
    ${group('이렇게 말한다', says, 'full')}${group('무엇을 쓰나', picks, 'full')}
    ${group('순서', `<ol>${items(j.steps)}</ol>`)}${group('주의할 점', `<ul class="dots">${items(j.care)}</ul>`)}
    ${known.length ? group('이어진 지식', noteRows(known), 'full') : ''}
    <div class="actions full">${sub(facts.join(', '))}${j.link ? outLink(...j.link, { kind: 'quiet sm' }) : ''}</div></article>` });
}

export default function ai() {
  const head = { title: 'AI 활용', text: '할 일을 고르면 쓸 도구와 부르는 말이 나온다' }, { data, error } = store.state.ai ?? {};
  if (!data) return page({ ...head, body: card({ body: error ? problem({ title: '내용을 읽지 못했습니다', text: error }) : empty({ title: '아직 읽지 못했습니다', text: '앱을 다시 켜면 나타납니다.' }) }) });
  // 넓은 화면에서는 아무것도 안 골랐으면 첫 할 일을 편다
  const j = data.jobs.find(x => x.id === store.arg) ?? (store.arg || small.matches ? null : data.jobs[0]);
  const none = store.arg ? { title: '이 할 일은 목록에 없습니다', text: '이름이 바뀌었거나 지웠을 수 있습니다.', action: link('목록 보기', 'ai') } : { title: '할 일을 고르세요', text: '고른 일에 쓸 도구와 부르는 말이 여기에 나옵니다.' };
  return page({ ...head, fill: true, side: error ? `<span class="sub bad">${esc(error)}</span>` : '', body: duo(shelf(data, j), j ? recipe(j, data.counted) : card({ body: empty(none) }), !!store.arg) });
}
