import { classify, domains } from './classify.mjs';
import { layout } from './layout.mjs';

export function buildKnowledge({ notes, projects }) {
  const sorted = classify(notes).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return { notes: sorted, areas: Object.entries(domains).map(([id, name]) => ({ id, name, count: sorted.filter(n => n.domain === id).length })), map: layout(sorted, projects) };
}
