import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pageReader } from '../server.mjs';
import { parse, pullDocs, readDocs } from '../src/docs.mjs';
import { combine } from '../src/knowledge.mjs';
import { readPage } from '../src/notion.mjs';

const DOC = `---
date: 2026-12-25
status: 대체됨
---

# 기기에 먼저 **저장**한다

- 상태: [확정](x.md)

## 이유

첫 줄과
다음 줄은 한 문단이다.

1. 하나
   이어진 줄
2. 둘
   - 안쪽

### 표
| 이름 | 값 |
|---|---:|
| 가 | 1 |

\`\`\`js
# 제목이 아니다
\`\`\`
`;

test('결정 문서를 제목, 머리 정보, 본문 덩어리로 나눈다', () => {
  const d = parse(DOC.replace(/\n/g, '\r\n'));
  assert.deepEqual([d.title, d.head.status, d.sections.map(s => s.name)], ['기기에 먼저 저장한다', '대체됨', ['', '이유']]);
  assert.deepEqual(d.sections[0].blocks, [{ li: '상태: 확정' }]);
  assert.deepEqual(d.sections[1].blocks, [{ p: '첫 줄과 다음 줄은 한 문단이다.' }, { li: '하나 이어진 줄', n: 1 }, { li: '둘', n: 2 }, { li: '안쪽', in: true }, { h: '표' }, { table: [['이름', '값'], ['가', '1']] }, { code: '# 제목이 아니다' }]);
});

test('저장소의 날짜가 붙은 문서만 읽고 GitHub 주소를 만든다', t => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'docs-')); t.after(() => rmSync(root, { recursive: true }));
  mkdirSync(path.join(root, 'repo/.git'), { recursive: true }); mkdirSync(path.join(root, 'repo/docs/결정'), { recursive: true });
  writeFileSync(path.join(root, 'repo/.git/config'), '[remote "origin"]\n\turl = https://github.com/me/repo.git\n');
  writeFileSync(path.join(root, 'repo/docs/결정/2026-12-25-a.md'), DOC); writeFileSync(path.join(root, 'repo/docs/결정/README.md'), '# 안내');
  const d = readDocs([{ id: 'r', name: '앱', dir: 'repo/docs/결정', concept: '게임' }, { id: 'x', name: '없음', dir: 'nope' }], root);
  assert.deepEqual([d.notes.length, d.missing, d.projects], [1, ['없음'], [{ id: 'r', name: '앱' }]]);
  assert.equal(d.notes[0].url, `https://github.com/me/repo/blob/HEAD/docs/${encodeURIComponent('결정')}/2026-12-25-a.md`);
  assert.equal(d.notes[0].gist, '첫 줄과 다음 줄은 한 문단이다.');
  assert.throws(() => readDocs([{ id: 'x', name: '없음', dir: 'nope' }], root), /config.json/);
});

test('프로젝트 소개를 읽고, 결정은 머리 정보로 프로젝트에 잇는다', t => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'cards-')); t.after(() => rmSync(root, { recursive: true }));
  mkdirSync(path.join(root, 'd')); mkdirSync(path.join(root, 'c'));
  writeFileSync(path.join(root, 'd/2026-12-25-a.md'), '---\nprojects: [shop-web-platform, lost]\n---\n# 화면을 바꾼다\n\n## 배경\n글');
  writeFileSync(path.join(root, 'c/shop-web-platform.md'), '---\nupdated_at: 2026-12-20\nstatus: 운영\n---\n# 상점 (화면)\n\n> 한 줄 요약: 물건을 판다.');
  writeFileSync(path.join(root, 'c/shop-web-platform.menus.md'), '# 상점 메뉴\n\n글');
  const d = readDocs([{ id: 'w', name: '일', dir: 'd', cards: 'c', area: '회사' }], root), cards = d.notes.filter(n => n.card);
  assert.deepEqual(d.projects, [{ id: 'w.shop-web-platform', name: '상점 (화면)', card: true }, { id: 'w.lost', name: 'lost' }]);
  assert.deepEqual(cards.map(n => [n.gist, n.date, n.projects[0]]), [['물건을 판다.', '2026-12-20', 'w.shop-web-platform'], ['글', '', 'w.shop-web-platform']]);
  // 이름이 달라도 저장소 이름이 같으면 Notion의 프로젝트와 하나로 본다
  const k = combine({ notes: [], projects: [{ id: 'N', name: 'Shop Web' }] }, d);
  assert.deepEqual(k.projects, [{ id: 'N', name: 'Shop Web', card: true }, { id: 'w.lost', name: 'lost' }]);
  assert.deepEqual(k.notes.find(n => !n.card).projects, ['N', 'w.lost']);
  assert.deepEqual([k.map.nodes.filter(n => n.kind === 'note').length, k.areas.reduce((a, b) => a + b.count, 0)], [1, 1]);
});

test('pull을 켠 사본만 새로 받고, 실패하면 이름을 알린다', async t => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'pull-')); t.after(() => rmSync(root, { recursive: true }));
  for (const d of ['a', 'b', 'c']) mkdirSync(path.join(root, d));
  const asked = [], list = [{ name: '가', dir: 'a' }, { name: '나', dir: 'b', pull: true }, { name: '다', dir: 'c', pull: true }, { name: '라', dir: 'none', pull: true }];
  const late = await pullDocs(list, root, async args => { asked.push(path.basename(args[1])); if (args[1].endsWith('c')) throw new Error('끊김'); });
  assert.deepEqual([asked, late], [['b', 'c'], ['다']]);
});

test('배운 것과 정한 것을 합치고 같은 프로젝트는 하나로 본다', () => {
  const note = { id: 'n', title: '화면', gist: '', date: '2026-12-01', topics: [], projects: ['N'] }, doc = { ...note, id: 'g', git: true, title: '낱말 없음', concept: '게임', projects: ['cleanup'], sections: [1] };
  const k = combine({ notes: [note], projects: [{ id: 'N', name: 'CLEANUP (청소 게임)' }] }, { notes: [doc], projects: [{ id: 'cleanup', name: 'CLEANUP' }, { id: 'new', name: '새것' }] });
  assert.deepEqual(k.projects, [{ id: 'N', name: 'CLEANUP' }, { id: 'new', name: '새것' }]);
  const g = k.notes.find(n => n.git);
  assert.deepEqual([g.projects, g.concepts, g.sections], [['N'], ['게임'], undefined]);
  assert.equal(combine(null, null).notes.length, 0);
});

test('Notion 본문의 다음 쪽과 안쪽 목록까지 읽는다', async () => {
  const r = t => ({ rich_text: [{ plain_text: t }] }), b = (type, t, more) => ({ id: t, type, [type]: r(t), ...more }), asked = [];
  const replies = {
    P: { results: [b('paragraph', '머리'), b('heading_2', '배경'), b('numbered_list_item', '하나', { has_children: true })], has_more: true, next_cursor: 'c' },
    'P+c': { results: [{ id: 'T', type: 'table', table: {}, has_children: true }, { id: 'I', type: 'image', image: {} }] },
    하나: { results: [b('bulleted_list_item', '안')] }, T: { results: [{ table_row: { cells: [[{ plain_text: '가' }], []] } }] },
  };
  const got = await readPage('P', 't', async (url, o) => { const u = new URL(url), id = decodeURIComponent(u.pathname.split('/')[3]), c = u.searchParams.get('start_cursor'); asked.push(o.method ?? 'GET'); return new Response(JSON.stringify(replies[id + (c ? '+' + c : '')])); });
  assert.deepEqual(got[0], { name: '', blocks: [{ p: '머리' }] });
  assert.deepEqual(got[1].blocks.slice(0, 3), [{ li: '하나', n: 1 }, { li: '안', in: true }, { table: [['가', '']] }]);
  assert.ok(asked.every(m => m === 'GET'));
});

test('본문은 고쳐졌을 때만 다시 읽고, 토큰이 없으면 알려 준다', async () => {
  let n = 0; const page = pageReader('t', async () => [++n]);
  await page({ id: 'a', edited: '1' }); await page({ id: 'a', edited: '1' });
  assert.deepEqual(await page({ id: 'a', edited: '2' }), [2]);
  await assert.rejects(pageReader('')({ id: 'a' }), e => e.status === 409);
});
