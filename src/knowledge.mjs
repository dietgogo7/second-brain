import { classify, domains } from './classify.mjs';
import { layout } from './layout.mjs';

export function buildKnowledge({ notes, projects = [] }) {
  const sorted = classify(notes).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return { notes: sorted, areas: Object.entries(domains).map(([id, name]) => ({ id, name, count: sorted.filter(n => n.domain === id).length })), projects, map: layout(sorted, projects) };
}

// 배운 것(Notion)과 정한 것(저장소의 결정)을 한 벌로 합친다. Notion 프로젝트의 이름이 저장소 이름으로 시작하면 같은 프로젝트로 본다
export function combine(notion, docs) {
  const projects = [...notion?.projects ?? []], same = new Map();
  for (const p of docs?.projects ?? []) { const old = projects.find(x => x.name === p.name || x.name.startsWith(p.name + ' ')); if (old) { same.set(p.id, old.id); old.name === p.name || projects.splice(projects.indexOf(old), 1, { ...old, name: p.name }); } else projects.push(p); }
  // 본문은 크므로 목록에서는 뺀다
  const made = (docs?.notes ?? []).map(({ sections: _, ...n }) => ({ ...n, projects: n.projects.map(id => same.get(id) ?? id) }));
  return buildKnowledge({ notes: [...notion?.notes ?? [], ...made], projects });
}
