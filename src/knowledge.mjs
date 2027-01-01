import { classify, domains } from './classify.mjs';
import { layout } from './layout.mjs';

export function buildKnowledge({ notes, projects = [] }) {
  const sorted = classify(notes).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return { notes: sorted, areas: Object.entries(domains).map(([id, name]) => ({ id, name, count: sorted.filter(n => !n.card && n.domain === id).length })), projects, map: layout(sorted.filter(n => !n.card), projects) };
}

// 같은 프로젝트를 저장소와 Notion이 조금 다르게 부른다. 괄호 안팎의 이름을 모두 보고, 띄어쓰기와 흔한 뒷말은 뺀다
const tidy = s => s.toLowerCase().replace(/[\s-]+(platform|agent|assistant)$/, '').replace(/[^\p{L}\p{N}]/gu, '');
const names = s => [s.replace(/\s*\(.*$/, ''), /\((.*)\)/.exec(s)?.[1] ?? ''].map(x => tidy(x.trim())).filter(Boolean);
const short = s => s.replace(/\s*\(.*\)\s*$/, '');

// 배운 것(Notion)과 정한 것(저장소의 결정), 프로젝트 소개, 본 것(영상 요약)을 한 벌로 합친다
export function combine(notion, docs, seen = []) {
  const projects = (notion?.projects ?? []).map(p => ({ ...p })), same = new Map();
  for (const p of docs?.projects ?? []) {
    const mine = [...names(p.name), tidy(p.id.replace(/^.*\./, ''))], old = projects.find(x => names(x.name).some(n => mine.includes(n)));
    if (old) { same.set(p.id, old.id); old.name = short(old.name); if (p.card) old.card = true; } else projects.push({ ...p, name: short(p.name) });
  }
  // 본문은 크므로 목록에서는 뺀다
  const made = (docs?.notes ?? []).map(({ sections: _, ...n }) => ({ ...n, projects: [...new Set(n.projects.map(id => same.get(id) ?? id))] }));
  return buildKnowledge({ notes: [...notion?.notes ?? [], ...made, ...seen], projects });
}
