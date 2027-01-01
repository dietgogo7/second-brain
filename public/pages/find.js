import { guest, limit, notes, project, projects, saved, store, work } from '../store.js';
import { board, card, more, noteRows, page, sub, tabs, videoList, workRows } from '../ui.js';

export default function find() {
  const words = store.arg.toLowerCase().split(/\s+/).filter(Boolean), key = 'find/' + store.arg;
  const hit = (...s) => { const t = s.join(' ').toLowerCase(); return words.length > 0 && words.every(w => t.includes(w)); };
  const ns = notes().filter(n => hit(n.title, n.gist, n.type, n.area, ...n.concepts, ...n.topics)), ps = projects().filter(p => hit(p.name, p.line, p.stage)), ts = work().filter(t => hit(t.title, t.detail, t.source, project(t.project).name));
  const vs = saved().filter((v, i, all) => hit(v.title, v.channel) && all.findIndex(x => x.id === v.id) === i), more2 = key + '/video';
  return page({
    title: store.arg || '검색', text: words.length ? guest() ? `지식 ${ns.length}건을 찾았습니다` : `지식 ${ns.length}건, 개발본부 ${ps.length + ts.length}건, 담은 영상 ${vs.length}개를 찾았습니다` : '위 검색창에 낱말을 넣어 주세요',
    body: words.length ? board(`${card({ w: 'w8', title: '지식', side: sub(`${ns.length}건`), body: noteRows(ns.slice(0, limit(key)), '맞는 지식이 없습니다. 다른 낱말로 찾아보세요.') + more(key, ns.length) })}
      ${guest() ? '' : card({ w: 'w4', title: '개발본부', side: sub(`${ps.length + ts.length}건`), body: (ps.length ? tabs('찾은 프로젝트', ps.map(p => ({ to: 'dev/' + p.id, name: p.name }))) : '') + (ts.length || !ps.length ? workRows(ts, { none: '맞는 항목이 없습니다.' }) : '') })}
      ${vs.length ? card({ w: 'w8', title: '담은 영상', side: sub(`${vs.length}개`), body: videoList(vs.slice(0, limit(more2))) + more(more2, vs.length) }) : ''}`) : '',
  });
}
