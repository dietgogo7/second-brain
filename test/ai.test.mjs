import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { aiSource } from '../src/ai.mjs';
import { guestView } from '../src/guest.mjs';

const content = JSON.parse(readFileSync(new URL('../content/ai.json', import.meta.url), 'utf8'));
// 화면 파일은 브라우저에서 돌므로 창의 너비만 흉내 낸다
const width = globalThis.matchMedia = () => width;
width.matches = false;
const { store } = await import('../public/store.js'), { icon } = await import('../public/ui.js'), { default: page } = await import('../public/pages/ai.js');
const note = { id: '4478fc90c45a8140804bd44e0cadcc83', title: '<b>영상</b>', date: '2027-01-01', projects: [] };
const draw = (arg, ai = { data: { at: 'a', ...content }, error: null }) => { store.view = 'ai'; store.arg = arg; store.state = { knowledge: { data: { notes: [note] } }, studio: {}, ai }; return page().html; };

test('할 일마다 화면에 필요한 값이 있고 가리키는 곳이 실제로 있다', () => {
  const ids = content.jobs.map(j => j.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const j of content.jobs) {
    for (const k of ['name', 'line', 'where']) assert.ok(j[k], `${j.id}의 ${k}`);
    for (const k of ['by', 'first', 'say', 'steps', 'care']) assert.ok(j[k].length, `${j.id}의 ${k}`);
    assert.ok(content.groups.includes(j.group), `${j.id}의 묶음`);
    assert.ok(!icon(j.icon).includes('undefined'), `${j.id}의 아이콘`);
    for (const [name, why, to] of j.others) assert.ok(name && why && (!to || ids.includes(to)), `${j.id}의 다른 선택`);
    // 회사 지식의 제목이 저장소에 들어가지 않도록 이어진 지식은 ID로만 적는다
    for (const id of j.notes) assert.match(id, /^[0-9a-f]{32}$/);
  }
  assert.match(content.counted, /^\d{4}-\d\d-\d\d$/);
});

test('고른 할 일의 사용법을 펴고, 목록에 없는 지식은 잇지 않는다', () => {
  const html = draw('tube');
  assert.match(html, /href="#\/ai\/tube" aria-current="page"/);
  assert.match(html, /data-clip="이 영상 보고/);
  assert.match(html, /&lt;b&gt;영상/);
  assert.doesNotMatch(draw('code'), /이어진 지식/);
  assert.match(draw('npc'), /href="https:\/\/github\.com\/tkdguscjsgk-alt\/Tammi3D"/);
  for (const j of content.jobs) assert.doesNotMatch(draw(j.id), /undefined|\[object/, j.id);
});

test('고르지 않았거나, 없는 할 일이거나, 내용을 못 읽었을 때도 화면이 나온다', () => {
  assert.match(draw(''), new RegExp(`<h2>${content.jobs[0].name}</h2>`));
  width.matches = true; assert.doesNotMatch(draw(''), /class="recipe"/); width.matches = false;
  assert.match(draw('없는것'), /목록에 없습니다/);
  assert.match(draw('', { data: null, error: '끊김' }), /끊김/);
  store.state = { knowledge: {}, studio: {} }; assert.match(page().html, /앱을 다시 켜면/);
});

test('내용 파일을 고치면 바로 보이고, 잘못 고치면 앞의 내용을 지키고 알린다', t => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'brain-')), file = path.join(dir, 'ai.json'); t.after(() => rmSync(dir, { recursive: true }));
  const put = (text, at) => { writeFileSync(file, text); utimesSync(file, at, at); };
  const s = aiSource(file);
  assert.deepEqual([s.view().data, !!s.view().error], [null, true]);
  put('{"jobs":[1]}', 1000); assert.deepEqual([s.view().data.jobs, s.view().error], [[1], null]);
  put('{"jobs":[2]}', 2000); assert.deepEqual(s.view().data.jobs, [2]);
  put('{', 3000); assert.deepEqual([s.view().data.jobs, !!s.view().error], [[2], true]);
});

test('손님에게는 AI 활용 내용을 보내지 않는다', () => {
  const none = { data: null };
  assert.equal(JSON.stringify(guestView().state({ knowledge: none, docs: none, devlog: none, ai: { data: content } })).includes('Tammi3D'), false);
});
