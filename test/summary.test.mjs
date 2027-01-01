import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { OTHER } from '../src/classify.mjs';
import { codexAsk } from '../src/codex.mjs';
import { combine } from '../src/knowledge.mjs';
import { youtubeSource } from '../src/youtube/collect.mjs';
import { openHistory } from '../src/youtube/history.mjs';
import { checked, enough, summarySource } from '../src/youtube/summary.mjs';

const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC', about = '00:00 시작\n01:40 한계\n09:28 방식\n' + '설명 '.repeat(120);
const answer = { lines: ['하나', '둘', '셋'], claims: [{ at: '01:40', text: '있는 시각' }, { at: '02:22', text: '지어낸 시각' }], todo: [], check: [], concepts: ['MCP와 스킬', OTHER] };
const done = async s => { while (s.view().busy) await new Promise(r => setTimeout(r, 5)); };
function place(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'brain-')), file = path.join(dir, 'y.db'), h = openHistory(file); t.after(() => rmSync(dir, { recursive: true }));
  h.lists([{ id: 'P', name: '지식' }]); h.save('P', [A, B, C].map((video, i) => ({ video, title: '영상 ' + i, channel: '채널', at: `2026-12-0${i + 1}T03:00:00Z` })));
  h.describe([A, B, C], [A, B].map((id, i) => ({ id, title: '영상 ' + i, channel: '채널', published: '', about: i ? '짧다' : about, tags: '', category: '', seconds: 600 })).concat({ id: C, title: '영상 2', channel: '채널', published: '', about, tags: '', category: '', seconds: 600 }));
  h.log({ files: 0, added: 0, detailed: 3, error: null }); h.close();
  return file;
}

test('설명에 없는 시작 시각은 지우고, 모양이 틀린 답은 받지 않는다', () => {
  const b = checked(answer, { about, seconds: 600 });
  assert.deepEqual([b.claims.map(c => c.at), b.concepts], [['01:40', ''], ['MCP와 스킬']]);
  assert.deepEqual(checked({ ...answer, concepts: ['없는 개념'] }, { about }).concepts, [OTHER]);
  assert.throws(() => checked({ lines: [] }, { about }));
  assert.deepEqual([enough(about), enough('구독'), enough(null), enough('https://a.b/' + 'x'.repeat(400))], [true, false, false, false]);
});

test('세상 이야기를 다룬 영상은 제자리에 놓이고, 제목만으로는 그 개념을 달지 않는다', () => {
  const k = combine({ notes: [{ id: 'n', title: '경제와 산업 이야기', date: '2026-01-01', topics: [], projects: [] }], projects: [] }, null, [{ id: 'yt-' + A, video: A, title: '임대료', date: '2026-01-02', topics: [], projects: [], concepts: ['경제와 산업'] }]);
  assert.deepEqual(k.notes.map(n => n.domain), ['world', 'ui']); assert.equal(k.areas.find(a => a.id === 'world').count, 1);
});

test('고른 영상을 하나씩 요약해 지도에 올리고, 다시 요약해도 메모는 남는다', async t => {
  const file = place(t), asked = [], s = summarySource({ file, pause: 0, ask: async p => { asked.push(p); return answer; } });
  s.act.sum({ ids: [A, B] }); await done(s);
  let v = s.view();
  assert.deepEqual([v.data.notes.map(n => [n.id, n.date, n.title]), /짧아/.test(v.data.jobs[B].problem), asked.length], [[['yt-' + A, '2026-12-01', '영상 0']], true, 1]);
  const k = combine(null, null, v.data.notes);
  assert.deepEqual([k.notes[0].concepts, k.notes[0].domain, k.map.nodes.length], [['MCP와 스킬'], 'ai', 2]);
  s.act.memo({ id: A, text: '내 생각' }); s.act.sum({ ids: [A] }); await done(s);
  assert.equal(s.page(A).memo, '내 생각');
  s.act.drop({ ids: [A] }); assert.deepEqual([s.view().data.notes.length, s.page(A)], [0, undefined]);
  s.act.sum({ ids: [A] }); await done(s); assert.equal(s.page(A).memo, '내 생각');
  for (const bad of [{}, { ids: [] }, { ids: ["x' OR 1"] }]) assert.throws(() => s.act.sum(bad), e => e.status === 400);
});

test('영상을 보는 AI가 있으면 설명이 짧아도 요약하고, 무엇으로 했는지 남긴다', async t => {
  const file = place(t), said = [], s = summarySource({ file, pause: 0, ask: () => assert.fail(), watch: async (v, prompt) => { said.push(prompt); return { answer, spare: v.id === B }; } });
  s.act.sum({ ids: [A, B] }); await done(s);
  assert.deepEqual([s.page(A).from, s.page(A).spare, s.page(B).spare, s.page(B).claims.map(c => c.at), s.view().data.watches], ['video', undefined, true, ['1:40', '2:22'], true]);
  assert.ok(said.every(p => p.includes(`오늘은 ${new Date().getFullYear()}년`) && !p.includes('영상 0')));
});

test('한도에 걸리면 멈추고, 이어서 하면 남은 영상부터 요약한다', async t => {
  const file = place(t); let blocked = true;
  const s = summarySource({ file, pause: 0, ask: async () => { if (blocked) throw Object.assign(new Error('한도를 다 썼습니다.'), { stop: true }); return answer; } });
  s.act.sum({ ids: [A, C] }); await done(s);
  assert.deepEqual([s.view().error, Object.values(s.view().data.jobs).map(j => j.state)], ['한도를 다 썼습니다.', ['wait', 'wait']]);
  blocked = false; s.act.wait({ ids: [C] }); s.refresh(); await done(s);
  assert.deepEqual([s.view().error, s.view().data.notes.map(n => n.video)], [null, [A]]);
});

test('지운 영상은 목록과 지도에서 빠지고, 재생목록을 다시 읽어도 돌아오지 않으며, 되돌릴 수 있다', async t => {
  const file = place(t), s = summarySource({ file, pause: 0, ask: async () => answer }), y = youtubeSource({ file, keyFile: path.join(file, '없음'), folders: [] });
  s.act.sum({ ids: [A] }); await done(s);
  const look = () => { const d = y.view().data; return [d.saved.map(v => v.id), d.hidden.map(v => v.id), d.lists[0].count, s.view().data.notes.length]; };
  assert.deepEqual(look(), [[C, B, A], [], 3, 1]);
  y.act.hide({ ids: [A] }); assert.deepEqual(look(), [[C, B], [A], 2, 0]);
  const h = openHistory(file); h.save('P', [{ video: A, title: '영상 0', channel: '채널', at: '2026-12-01T03:00:00Z' }]); h.close();
  y.act.unhide({ ids: [B] }); assert.deepEqual(look(), [[], [A], 0, 0]);
  y.act.unhide({ ids: [A] }); assert.deepEqual(look(), [[A], [], 1, 1]);
});

test('한도를 다 썼을 때만 다음 계정을 쓰고, 먼저 알린다', async () => {
  const used = [], told = []; let log = "You've hit your usage limit.";
  const ask = codexAsk({ accounts: [{ name: '첫 계정', home: 'a' }, { name: '둘째 계정', home: 'b' }], notify: x => told.push(x), run: async (p, s, home) => { used.push(home); return home === 'a' ? { ok: false, log } : { ok: true, answer: '{"v":1}' }; } });
  assert.deepEqual([await ask('', {}), await ask('', {}), used, told], [{ v: 1 }, { v: 1 }, ['a', 'b', 'b'], ['첫 계정 한도를 다 써서 둘째 계정으로 전환합니다.']]);
  log = 'Not logged in'; used.length = 0;
  const other = codexAsk({ accounts: [{ name: '첫 계정', home: 'a' }, { name: '둘째 계정', home: 'b' }], run: async (p, s, home) => { used.push(home); return { ok: false, log }; } });
  await assert.rejects(other('', {}), e => e.stop && /로그인/.test(e.message)); assert.deepEqual(used, ['a']);
});

test('정한 날 뒤에 담은 영상만 저절로 요약하고, 취소하거나 실패하거나 지운 영상은 다시 넣지 않는다', async t => {
  const file = place(t), seen = [], make = from => summarySource({ file, pause: 0, from, watch: async v => { seen.push(v.id); if (v.id === C) throw Object.assign(new Error('열지 못했습니다.'), { final: true }); return { answer }; } });
  const off = make(null); off.keep(); await done(off); assert.deepEqual([seen, off.view().auto], [[], false]);
  const s = make('2026-12-02'), D = 'DDDDDDDDDDD', E = 'EEEEEEEEEEE';
  s.keep(); await done(s); assert.deepEqual([seen, s.view().auto], [[B, C], true]);
  s.keep(); await done(s); assert.equal(seen.length, 2);
  // 새로 담았어도 영상 정보를 읽기 전에는 기다린다
  const h = openHistory(file);
  h.save('P', [A, B, C, D, E].map(video => ({ video, title: '', channel: '', at: video === A ? '2026-12-01T03:00:00Z' : '2026-12-05T03:00:00Z' })));
  s.keep(); await done(s); assert.equal(seen.length, 2);
  h.hide([E]); h.describe([D, E], [D, E].map(id => ({ id, title: '새 영상', channel: '', published: '', about: '', tags: '', category: '', seconds: 60 })));
  s.keep(); await done(s); assert.deepEqual(seen, [B, C, D]);
  h.close();
  s.act.drop({ ids: [D] }); s.keep(); await done(s); assert.equal(seen.length, 3);
});
