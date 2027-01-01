// AI 실험실. AI와 만들어 본 페이지와 놀이를 만든 날짜별 카드로 보여 준다
import { store } from '../store.js';
import { card, choices, day, empty, esc, icon, page, problem, sub, techTag } from '../ui.js';

const url = (x, file = '') => `/lab/${esc(x.id)}/${esc(file)}`;
// 세 칸에 맞춰 남는 수를 첫 줄에서 채운다. 하나 남으면 크게, 둘 남으면 반씩
const size = (i, n) => n % 3 === 1 && !i ? ' big' : n % 3 === 2 && i < 2 ? ' half' : '';
const work = (x, i, all) => `<article class="exp${size(i, all.length)}"><a href="${url(x)}" target="_blank" rel="noopener"><span class="frame">${x.cover ? `<img src="${url(x, x.cover)}" alt="" loading="lazy">` : icon('box')}</span><span class="what">${sub(x.kind)}<b>${esc(x.title)}</b><span>${esc(x.text)}</span>${x.tech.length ? `<span class="tags">${x.tech.map(t => techTag(t)).join('')}</span>` : ''}</span></a></article>`;

export default function lab() {
  const head = { title: 'AI 실험실', text: 'AI와 만들어 본 페이지와 놀이입니다. 누르면 새 창에서 바로 해 볼 수 있습니다' }, { data, error } = store.state.lab ?? {};
  if (!data) return page({ ...head, body: card({ body: problem({ title: '작업물을 읽지 못했습니다', text: error ?? '앱을 다시 켜면 나타납니다.' }) }) });
  const bad = data.bad.length ? card({ title: '보이지 않는 작업물', side: sub(`${data.bad.length}개`), body: `<ul>${data.bad.map(b => `<li>${esc(b.id)}: ${esc(b.why)}</li>`).join('')}</ul>` }) : '';
  if (!data.items.length) return page({ ...head, body: card({ body: empty({ title: '아직 없습니다', text: 'data/lab 폴더에 작업물을 넣으면 여기에 나타납니다. 넣는 방법은 README에 있습니다.' }) }) + bad });
  const kinds = [...new Set(data.items.map(x => x.kind))], on = kinds.includes(store.labKind) ? store.labKind : '전체', days = new Map();
  for (const x of data.items) if (on === '전체' || x.kind === on) days.set(x.made, [...days.get(x.made) ?? [], x]);
  return page({
    ...head, tools: kinds.length > 1 ? choices('종류', 'labkind', ['전체', ...kinds], on) : '',
    body: `<ol class="lab-days">${[...days].map(([d, l]) => `<li><div class="lab-day"><h2>${day(d)}</h2>${sub(`${d.slice(0, 4)}년, ${l.length}개`)}</div><div class="exps">${l.map(work).join('')}</div></li>`).join('')}</ol>${bad}`,
  });
}
