// 개발 스펙과 히스토리. 저장소, 프로젝트 소개, 지식에서 찾은 기술에 직접 적은 경험을 더한다
import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { groupOf, GROUPS, inRepo, inText, order, sameTech } from './tech.mjs';

export function openEntries(file) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout = 10000; CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY, title TEXT NOT NULL, begun TEXT NOT NULL, ended TEXT NOT NULL DEFAULT '', area TEXT NOT NULL, tech TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', changed TEXT NOT NULL) WITHOUT ROWID");
  return {
    close: () => db.close(),
    all: () => db.prepare('SELECT * FROM entries ORDER BY begun DESC, changed DESC').all().map(r => ({ ...r, tech: JSON.parse(r.tech) })),
    put: e => { db.prepare('INSERT OR REPLACE INTO entries (id, title, begun, ended, area, tech, text, changed) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(e.id, e.title, e.begun, e.ended, e.area, JSON.stringify(e.tech), e.text, new Date().toISOString()); },
    remove: id => Number(db.prepare('DELETE FROM entries WHERE id = ?').run(id).changes),
  };
}

const bad = text => Object.assign(new Error(text), { status: 400 }), MONTH = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/;
export function entryFrom(v) {
  const s = k => typeof v[k] === 'string' ? v[k].trim() : '', e = { id: s('id') || randomUUID(), title: s('title'), begun: s('begun'), ended: s('ended'), area: s('area') === '회사' ? '회사' : '개인', text: s('text'), tech: [...new Set(s('tech').split(/[,\n]/).map(t => t.trim()).filter(Boolean).map(sameTech))] };
  if (!e.title) throw bad('무엇을 했는지 제목을 적어 주세요.');
  if (!MONTH.test(e.begun)) throw bad('시작한 달을 골라 주세요.');
  if (e.ended && (!MONTH.test(e.ended) || e.ended < e.begun)) throw bad('끝난 달은 시작한 달보다 빠를 수 없습니다.');
  if (e.title.length > 200 || e.text.length > 20_000 || e.tech.length > 30) throw bad('적은 글이 너무 깁니다.');
  return e;
}

// 소개 문서의 기술 스택 가운데 그 프로젝트가 쓰는 것만 본다. 점검 대상이나 지원하는 앱의 기술은 뺀다
const stackText = card => card.sections.filter(s => /기술 스택/.test(s.name)).flatMap(s => s.blocks).map(b => b.li ?? b.p ?? (b.table ?? []).flat().join(' ')).filter(t => t && !/^(대상|지원 앱)/.test(t)).join('\n');

export function buildDevlog({ repos = [], cards = [], notes = [], entries = [] }) {
  const found = new Map(), at = name => { if (!found.has(name)) found.set(name, { name, group: groupOf(name), uses: [], notes: [] }); return found.get(name); };
  for (const r of repos) for (const t of inRepo(r.traces)) at(t).uses.push({ name: r.name, area: r.area, repo: r.id });
  for (const c of cards) for (const t of inText(stackText(c))) at(t).uses.push({ name: c.title.replace(/\s*\(.*\)\s*$/, ''), area: c.area, note: c.id });
  for (const e of entries) for (const t of e.tech) at(t).uses.push({ name: e.title, area: e.area, entry: e.id });
  // 배운 것과 정한 것은 이미 쓴 기술에만 잇는다. 읽어 본 것과 써 본 것을 섞지 않기 위해서다
  for (const n of notes) for (const t of inText(n.title)) found.get(t)?.notes.push(n.id);
  const spot = t => GROUPS.indexOf(t.group) * 1000 + (order.get(t.name) ?? 999);
  return { tech: [...found.values()].sort((a, b) => spot(a) - spot(b)), groups: GROUPS, repos: repos.map(({ traces: _, ...r }) => r), entries };
}

export function devlogSource({ repos, file, docs, knowledge }) {
  let made = { mark: '' }, edits = 0, entries = null;
  const open = fn => { const d = openEntries(file); try { return fn(d); } finally { d.close(); } };
  return {
    refresh: repos.refresh, keep: repos.keep,
    act: {
      save(v) { const e = entryFrom(v); open(d => d.put(e)); edits++; entries = null; return { id: e.id }; },
      remove({ id }) { if (typeof id !== 'string' || !open(d => d.remove(id))) throw bad('이미 지운 기록입니다.'); edits++; entries = null; },
    },
    view() {
      const v = repos.view(), d = docs.view().data, k = knowledge.view().data, mark = [v.data?.at, d?.at, k?.at, edits].join();
      if (made.mark !== mark) {
        try { entries ??= open(x => x.all()); } catch (e) { return { ...v, error: '적어 둔 경험을 읽지 못했습니다. ' + e.message }; }
        made = { mark, data: { at: v.data?.at ?? null, missing: v.data?.missing ?? [], ...buildDevlog({ repos: v.data?.repos, cards: d?.notes.filter(n => n.card), notes: [...k?.notes ?? [], ...d?.notes.filter(n => !n.card) ?? []], entries }) } };
      }
      return { ...v, data: made.data };
    },
  };
}
