// 이 앱에만 있는 기록(영상 요약과 메모, 지운 영상, 직접 적은 경험)을 다른 디스크의 폴더에 파일로 남긴다. 나머지는 원본에서 다시 읽을 수 있어 넣지 않는다
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { openEntries } from './devlog/devlog.mjs';
import { openHistory } from './youtube/history.mjs';

const NAME = /^second-brain-[\d-]+\.json$/, KEEP = 60;
const using = (db, fn) => { try { return fn(db); } finally { db.close(); } };
export const backups = dir => readdirSync(dir).filter(n => NAME.test(n)).sort();

// 바뀐 것이 없으면 새 파일을 만들지 않는다. 그래서 실수로 지운 기록도 오래 남는다
export function backup({ dir, history, entries, now = new Date() }) {
  const kept = { ...using(openHistory(history), h => h.own()), entries: using(openEntries(entries), d => d.all()) }, text = JSON.stringify(kept, null, 1);
  mkdirSync(dir, { recursive: true });
  let file = backups(dir).at(-1), same = false;
  if (file) try { const { at: _, ...old } = JSON.parse(readFileSync(path.join(dir, file), 'utf8')); same = JSON.stringify(old, null, 1) === text; } catch {}
  if (!same) {
    file = `second-brain-${now.toISOString().slice(0, 19).replace(/[T:]/g, '-')}.json`;
    const full = path.join(dir, file);
    writeFileSync(full + '.tmp', JSON.stringify({ at: now.toISOString(), ...kept }, null, 1)); renameSync(full + '.tmp', full);
    for (const old of backups(dir).slice(0, -KEEP)) rmSync(path.join(dir, old));
  }
  return { dir, file, sums: kept.sums.filter(s => s.body).length, memos: kept.sums.filter(s => s.memo).length, entries: kept.entries.length };
}

// 없어진 것만 채운다. 지금 있는 기록은 덮어쓰지 않는다
export function restore({ from, history, entries }) {
  const { sums = [], hidden = [], entries: list = [] } = JSON.parse(readFileSync(from, 'utf8'));
  const videos = using(openHistory(history), h => h.putBack({ sums, hidden }));
  return using(openEntries(entries), d => { const have = new Set(d.all().map(e => e.id)), lost = list.filter(e => !have.has(e.id)); lost.forEach(d.put); return { videos, entries: lost.length }; });
}
