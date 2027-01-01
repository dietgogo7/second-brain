import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { guestView } from '../src/guest.mjs';
import { labSource } from '../src/lab.mjs';

const width = globalThis.matchMedia = () => width;
width.matches = false;
const { store } = await import('../public/store.js'), { default: page } = await import('../public/pages/lab.js');
const info = { title: '<b>놀이</b>', made: '2027-01-01', kind: '놀이', text: '눌러 본다', tech: ['WebGL'] };

function folder(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'lab-')); t.after(() => rmSync(dir, { recursive: true }));
  const put = (id, lab, html = '<p>작업물</p>') => { mkdirSync(path.join(dir, id)); if (lab) writeFileSync(path.join(dir, id, 'lab.json'), typeof lab === 'string' ? lab : JSON.stringify(lab)); if (html) writeFileSync(path.join(dir, id, 'index.html'), html); };
  return { dir, put };
}

test('폴더를 넣으면 최근 것부터 나오고, 잘못 넣은 폴더는 이유를 알려 준다', t => {
  const { dir, put } = folder(t), s = labSource(dir);
  assert.deepEqual(labSource(path.join(dir, 'nope')).view().data, { items: [], bad: [] });
  put('old', { ...info, made: '2026-12-26' }); put('b', { ...info, title: '가' }); put('a', { ...info, title: '나', lead: true });
  put('no-info'); put('broken', '{'); put('no-page', info, null); put('no-date', { ...info, made: '어제' }); put('no-title', { ...info, title: '' }); put('Bad Name', info);
  const { items, bad } = s.view().data;
  assert.deepEqual(items.map(x => x.id), ['a', 'b', 'old']);
  assert.deepEqual(bad.map(b => b.id).sort(), ['Bad Name', 'broken', 'no-date', 'no-info', 'no-page', 'no-title']);
  assert.ok(bad.every(b => b.why && !b.why.includes(dir)));
});

test('날짜별로 나누고 종류로 거르며, 글자는 그대로 보여 준다', () => {
  const item = (id, made, kind) => ({ ...info, id, made, kind, lead: false, cover: '' });
  store.view = 'lab'; store.state = { lab: { data: { items: [item('a', '2027-01-01', '놀이'), item('b', '2026-12-26', '소리')], bad: [] }, error: null } };
  let { html } = page();
  assert.equal(html.match(/class="lab-day"/g).length, 2);
  assert.ok(html.includes('href="/lab/a/"') && html.includes('&lt;b&gt;놀이') && !html.includes('<b>놀이</b>'));
  store.labKind = '소리'; ({ html } = page());
  assert.ok(!html.includes('href="/lab/a/"') && html.includes('href="/lab/b/"'));
  store.labKind = '전체';
  store.state = { lab: { data: { items: [], bad: [] } } };
  assert.ok(page().html.includes('아직 없습니다'));
});

test('작업물 폴더의 파일만 주고, 작업물은 앱의 API로 요청을 보낼 수 없다', async t => {
  const { dir, put } = folder(t); put('a', info);
  const none = { view: () => ({ data: null, ready: true }), refresh() {} }, app = createApp({ sources: { knowledge: none, docs: none, lab: labSource(dir) }, port: 18133 });
  await new Promise(r => app.listen(18133, '127.0.0.1', r)); t.after(() => app.close());
  const ask = p => new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port: 18133, path: p, headers: { host: 'localhost:18133' } }, r => { r.resume(); resolve(r); }).on('error', reject));
  const ok = await ask('/lab/a/');
  assert.equal(ok.statusCode, 200);
  assert.match(ok.headers['content-security-policy'], /connect-src data: blob:;.*form-action 'none'/);
  for (const p of ['/lab/', '/lab/a', '/lab/nope/', '/lab/a/lab.json', '/lab/../config.json', '/lab/..%2f/', '/lab/%2e%2e%2fyoutube.db', '/lab/a/..%2f..%2fpackage.json', '/lab/a/..%5c..%5cindex.html']) assert.equal((await ask(p)).statusCode, 404, p);
});

test('손님에게는 실험실을 보내지 않는다', () => {
  const none = { data: null }, state = guestView().state({ knowledge: none, docs: none, lab: { data: { items: [{ ...info, id: 'a' }], bad: [] } } });
  assert.ok(!('lab' in state));
});
