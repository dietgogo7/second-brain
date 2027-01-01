// 손님에게 보일 값만 골라 새로 만든다. 새 원본이 늘어도 여기에 적기 전에는 손님에게 가지 않는다.
// 회사 지식, config.local.json에 적은 저장소, 유튜브, 개발본부는 보내지 않는다
import { buildKnowledge } from './knowledge.mjs';

const none = { data: null, busy: false, error: null, ready: true };

// hidden: 공개하지 않을 저장소의 { docs: 이름들, repos: id들 }
export function guestView({ docs = [], repos = [] } = {}) {
  const names = new Set(docs), ids = new Set(repos);
  const shown = n => n.area === '개인' && !n.video && !(n.git && names.has(n.repo));
  let made = { from: null, data: null };
  function knowledgeOf(all) {
    if (!all || made.from === all) return all && made.data;
    const notes = all.notes.filter(shown), used = new Set(notes.flatMap(n => n.projects ?? []));
    // 가린 지식에도 이어진 프로젝트는 회사 일의 이름일 수 있으므로 뺀다
    for (const n of all.notes) if (!shown(n)) for (const id of n.projects ?? []) used.delete(id);
    made = { from: all, data: { at: all.at, copy: all.copy, ...buildKnowledge({ notes: notes.map(n => ({ ...n, projects: (n.projects ?? []).filter(id => used.has(id)) })), projects: all.projects.filter(p => used.has(p.id)) }) } };
    return made.data;
  }
  function devlogOf(d, known) {
    if (!d) return null;
    const repos = d.repos.filter(r => r.area === '개인' && !ids.has(r.id)), entries = d.entries.filter(e => e.area === '개인');
    const notes = new Set(known?.notes.map(n => n.id)), from = { repo: new Set(repos.map(r => r.id)), note: notes, entry: new Set(entries.map(e => e.id)) };
    const seen = u => Object.keys(from).some(k => u[k] && from[k].has(u[k]));
    return { at: d.at, missing: [], groups: d.groups, repos, entries, tech: d.tech.map(t => ({ ...t, uses: t.uses.filter(seen), notes: t.notes.filter(id => notes.has(id)) })).filter(t => t.uses.length) };
  }
  return {
    shown,
    state(all) {
      const known = knowledgeOf(all.knowledge.data);
      return {
        guest: true, studioUrl: '', portfolio: false, studio: none, youtube: none, videos: none,
        knowledge: { ...none, data: known }, docs: { ...none, data: all.docs.data && { at: all.docs.data.at, missing: [], late: [] } }, devlog: { ...none, data: devlogOf(all.devlog?.data, known) },
      };
    },
  };
}
