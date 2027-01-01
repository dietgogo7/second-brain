import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { backup, backups, restore } from '../src/backup.mjs';
import { openEntries } from '../src/devlog/devlog.mjs';
import { openHistory } from '../src/youtube/history.mjs';

const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB';
const entry = (id, title) => ({ id, title, begun: '2026-01', ended: '', area: '개인', text: '', tech: ['Node.js'] });
const use = (db, fn) => { try { return fn(db); } finally { db.close(); } };

test('이 앱에만 있는 기록을 백업하고, 없어진 것만 되살린다', t => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'brain-')), at = n => path.join(root, n); t.after(() => rmSync(root, { recursive: true }));
  const o = { dir: at('out'), history: at('y.db'), entries: at('d.db') }, save = day => backup({ ...o, now: new Date(`2027-01-0${day}T00:00:00Z`) });
  use(openHistory(o.history), h => { h.lists([{ id: 'P', name: '지식' }]); h.save('P', [A, B].map(video => ({ video, title: '제목', channel: '', at: '2027-01-01T00:00:00Z' }))); h.askSum([A]); h.summed(A, { lines: ['하나'] }); h.memo(A, '내 생각'); h.hide([B]); });
  use(openEntries(o.entries), d => { d.put(entry('1', '첫 일')); d.put(entry('2', '둘째 일')); });
  const first = save(1);
  assert.deepEqual([first.sums, first.memos, first.entries], [1, 1, 2]);
  // 바뀐 것이 없으면 파일을 늘리지 않는다
  assert.equal(save(2).file, first.file); assert.equal(backups(o.dir).length, 1);
  use(openEntries(o.entries), d => { d.remove('1'); d.put(entry('2', '고친 일')); });
  save(3); assert.equal(backups(o.dir).length, 2);
  const from = path.join(o.dir, first.file);
  assert.deepEqual(restore({ ...o, from }), { videos: 0, entries: 1 });
  assert.deepEqual(use(openEntries(o.entries), d => d.all().map(e => e.title).sort()), ['고친 일', '첫 일']);
  // 보관소를 통째로 잃어도 되살아난다
  const lost = { history: at('new.db'), entries: at('new-d.db') };
  assert.deepEqual(restore({ ...lost, from }), { videos: 2, entries: 2 });
  assert.deepEqual(use(openHistory(lost.history), h => [h.sumOf(A).memo, h.sumOf(A).lines, h.own().hidden.length]), ['내 생각', ['하나'], 1]);
});
