import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { source } from '../src/source.mjs';
import { headline, shape } from '../src/studio.mjs';

const wait = async s => { while (s.view().busy) await new Promise(r => setTimeout(r, 5)); };

test('읽기에 실패해도 보관한 값은 남고, 바로 다시 시도하지 않는다', async t => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'brain-')); t.after(() => rmSync(dir, { recursive: true }));
  let tries = 0, fail = false;
  const s = source({ file: path.join(dir, 'a.json'), maxAge: 60_000, read: () => { tries++; if (fail) throw new Error('끊김'); return { value: 1 }; } });
  s.view(); await wait(s);
  assert.equal(s.view().data.value, 1);
  fail = true; await s.refresh();
  assert.deepEqual([s.view().data.value, s.view().error, s.view().busy, tries], [1, '끊김', false, 2]);
  assert.equal(source({ file: path.join(dir, 'a.json'), maxAge: 60_000, read: () => ({}) }).view().data.value, 1);
});

test('보관한 파일이 깨졌으면 새로 읽는다', async t => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'brain-')); t.after(() => rmSync(dir, { recursive: true }));
  writeFileSync(path.join(dir, 'a.json'), '{');
  const s = source({ file: path.join(dir, 'a.json'), maxAge: 1000, read: () => ({ value: 2 }) });
  s.view(); await wait(s);
  assert.deepEqual([s.view().data.value, s.view().error], [2, null]);
});

test('긴 문장을 제목과 설명으로 나눈다', () => {
  assert.deepEqual(headline('방마다 다른 청소. 물건의 자리를 정한다.'), { title: '방마다 다른 청소', detail: '물건의 자리를 정한다.' });
  assert.deepEqual(headline('배치 병력 1~3성을 지원한다.'), { title: '배치 병력 1~3성을 지원한다', detail: '' });
  assert.deepEqual(headline('링크가 없는 문서를 가리킨다 (. → a.md 외 3)'), { title: '링크가 없는 문서를 가리킨다', detail: '→ a.md 외 3' });
});

test('마일스톤에 할 일이 없으면 단계 조건으로 진행을 센다', () => {
  const p = shape({ game: 'g', phase: '1. 컨셉', milestone: { name: 'M', done: 0, total: 0 }, gate: [{ done: true }, { done: false }], inbox: [{ id: 'A', text: '하나', prompt: 'P' }], todo: [{ kind: '결정', text: '중복' }, { kind: '게이트', text: '조건' }], roadmapTodo: [] }, { name: 'G' }, 'http://s');
  assert.deepEqual([p.stage, p.goal, p.decisions.length, p.next.map(x => x.title)], ['컨셉', { name: 'M', done: 1, total: 2, unit: '단계 조건' }, 1, ['조건']]);
});

test('이 PC의 주소와 앱 화면에서 온 요청만 받는다', async t => {
  let refreshed = 0; const hidden = [];
  const fake = ready => ({ view: () => ({ data: null, busy: false, error: null, ready }), refresh: () => refreshed++ });
  const app = createApp({ sources: { knowledge: fake(false), studio: fake(true), videos: { ...fake(true), view: () => ({ data: { at: 'v', notes: [], jobs: {}, watches: true }, busy: false, error: null, ready: true }) }, youtube: { ...fake(true), act: { hide({ ids }) { if (!ids) throw Object.assign(new Error('골라 주세요.'), { status: 400 }); hidden.push(...ids); } } }, docs: { ...fake(true), view: () => ({ data: { at: 'd', missing: [], projects: [], notes: [{ id: 'g-1', git: true, title: '결정', gist: '', date: '2026-12-01', topics: [], projects: [], sections: [{ name: '이유', blocks: [{ p: '본문' }] }] }] }, busy: false, error: null, ready: true }) } }, port: 18130 });
  await new Promise(r => app.listen(18130, '127.0.0.1', r)); t.after(() => app.close());
  const ask = (method, p, headers = {}) => new Promise((resolve, reject) => http.request({ host: '127.0.0.1', port: 18130, method, path: p, headers: { host: 'localhost:18130', ...headers } }, r => { r.resume(); r.on('end', () => resolve(r.statusCode)); }).on('error', reject).end());
  const own = { origin: 'http://localhost:18130' };
  assert.equal(await ask('GET', '/'), 200);
  assert.equal(await ask('GET', '/api/state'), 200);
  assert.equal(await ask('GET', '/api/state', { host: 'evil.example' }), 403);
  assert.equal(await ask('POST', '/api/refresh/studio'), 403);
  assert.equal(await ask('POST', '/api/refresh/studio', { origin: 'http://evil.example' }), 403);
  assert.equal(await ask('POST', '/api/refresh/studio', own), 202);
  assert.equal(await ask('POST', '/api/refresh/knowledge', own), 409);
  assert.equal(await ask('POST', '/api/refresh/toString', own), 404);
  for (const p of ['/..%2fconfig.json', '/..%5c..%5c.env', '/%2e%2e/data/knowledge.json', '/cover/nope', '/%']) assert.ok([400, 404].includes(await ask('GET', p)), p);
  assert.equal(refreshed, 1);
  const say = async (p, body, origin = own.origin) => (await fetch('http://localhost:18130/api/do/' + p, { method: 'POST', headers: { origin }, body })).status;
  assert.deepEqual([await say('youtube/hide', '{"ids":["a"]}'), await say('youtube/hide', '{"ids":["b"]}', 'http://evil.example'), await say('youtube/hide', '{}'), await say('youtube/hide', '{'), await say('youtube/hide', JSON.stringify({ ids: ['x'.repeat(300_000)] })), await say('youtube/constructor', '{}'), await say('studio/hide', '{}')], [200, 403, 400, 400, 413, 404, 404]);
  assert.deepEqual(hidden, ['a']);
  // 영상을 어디로 보내는지 알리는 문구가 이 값으로 정해진다
  assert.deepEqual((await (await fetch('http://localhost:18130/api/state')).json()).videos.data, { at: 'v', jobs: {}, watches: true });
  const body = async p => (await fetch('http://localhost:18130' + p)).json();
  const state = await body('/api/state');
  assert.deepEqual([state.knowledge.data.notes.length, 'sections' in state.knowledge.data.notes[0], state.docs.data.count], [1, false, 1]);
  assert.equal((await body('/api/note/g-1')).sections[0].blocks[0].p, '본문');
  assert.equal(await ask('GET', '/api/note/nope'), 404);
});
