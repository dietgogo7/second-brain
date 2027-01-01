import test from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../src/classify.mjs';
import { buildKnowledge } from '../src/knowledge.mjs';
import { readNotion } from '../src/notion.mjs';

const note = (id, title, more = {}) => ({ id, title, gist: '', date: '2026-12-01', topics: [], projects: [], ...more });

test('제목에서 개념을 찾고 드문 개념을 앞에 둔다', () => {
  const [a, , c] = classify([note('a', 'three.js 화면'), note('b', '화면 하나'), note('c', '아무 낱말 없음', { topics: ['운영'] })]);
  assert.deepEqual(a.concepts, ['3D 그래픽', '웹 화면']);
  assert.equal(c.concepts[0], '배포와 서버');
  assert.equal(c.domain, 'ops');
});

test('같은 지식이면 같은 지도가 나오고 모든 점이 화면 안에 있다', () => {
  const input = { notes: Array.from({ length: 40 }, (_, i) => note('n' + i, ['Godot 게임', 'SQL 집계', '에이전트 기록'][i % 3], { projects: i % 5 ? [] : ['p'] })), projects: [{ id: 'p', name: '프로젝트' }, { id: 'x', name: '연결 없음' }] };
  const one = buildKnowledge(input), two = buildKnowledge(input);
  assert.deepEqual(one, two);
  assert.ok(one.map.nodes.every(n => Math.abs(n.x) <= 1 && Math.abs(n.y) <= 1));
  assert.equal(one.map.nodes.filter(n => n.kind === 'project').length, 1);
});

test('지식이 하나도 없어도 멈추지 않는다', () => assert.deepEqual(buildKnowledge({ notes: [], projects: [] }).map, { nodes: [], edges: [] }));

const page = (id, title, status = 'Inbox') => ({ id: `${id}-0`, url: 'https://app.notion.com/p/' + id, created_time: '2026-12-02T01:00:00Z', properties: {
  제목: { title: [{ plain_text: title }] }, '핵심 결론': { rich_text: [{ plain_text: '결' }, { plain_text: '론' }] }, 유형: { select: { name: '개발 원칙' } }, 상태: { status: { name: status } }, 영역: { select: null }, 확인일: { date: null }, 주제: { multi_select: [{ name: '운영' }] }, 프로젝트: { relation: [{ id: 'p-1' }] } } });
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('Notion의 다음 쪽까지 읽고, 읽기 주소에만 요청한다', async () => {
  const calls = [], pages = [reply({ results: [page('a', '첫째')], has_more: true, next_cursor: 'c2' }), reply({ results: [page('b', '둘째'), page('c', '보관한 것', '보관')], has_more: false }), reply({ results: [{ id: 'p-1', properties: { 이름: { title: [{ plain_text: '프로젝트' }] } } }], has_more: false })];
  const { notes, projects } = await readNotion({ knowledge: 'K', projects: 'P' }, 'token', async (url, options) => { calls.push([url, JSON.parse(options.body)]); return pages.shift(); });
  assert.deepEqual(notes.map(n => n.title), ['첫째', '둘째']);
  assert.deepEqual([notes[0].id, notes[0].gist, notes[0].date, notes[0].projects], ['a0', '결론', '2026-12-02', ['p1']]);
  assert.deepEqual(projects, [{ id: 'p1', name: '프로젝트' }]);
  assert.equal(calls[1][1].start_cursor, 'c2');
  assert.ok(calls.every(([url]) => url.endsWith('/query')));
});

test('Notion이 거절하면 무엇을 할지 알려 준다', async () => {
  await assert.rejects(readNotion({ knowledge: 'K', projects: 'P' }, 'x', async () => reply({}, 404)), /연결을 추가했는지/);
});
