import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDevlog, devlogSource, entryFrom } from '../src/devlog/devlog.mjs';
import { order } from '../src/devlog/tech.mjs';
import { LOGOS } from '../public/logos.js';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const card = (id, ...li) => ({ id, title: `${id} (옛 이름)`, area: '회사', sections: [{ name: '기술 스택', blocks: li.map(x => ({ li: x })) }, { name: '주의 사항', blocks: [{ li: 'Electron은 쓰지 않는다' }] }] });

test('저장소와 소개 문서에서 기술을 찾고, 써 보지 않은 기술은 넣지 않는다', () => {
  const d = buildDevlog({
    repos: [{ id: 'g', name: '게임', area: '개인', traces: '.gd .gdshader .md', months: {}, first: '', last: '' }],
    cards: [card('앱', '.NET 10, WPF', '대상 스택: Docker')],
    notes: [{ id: 'n1', title: 'WPF 목록 깜빡임' }, { id: 'n2', title: 'Docker 살펴보기' }],
    entries: [{ id: 'e', title: '옛 일', area: '회사', tech: ['Delphi', 'WPF'] }],
  });
  const by = Object.fromEntries(d.tech.map(t => [t.name, t]));
  assert.deepEqual(Object.keys(by), ['C#과 .NET', 'GDScript', 'WPF', 'Godot', '셰이더', 'Delphi']);
  assert.deepEqual([by.WPF.uses.map(u => u.name), by.WPF.notes, by.Delphi.group], [['앱', '옛 일'], ['n1'], '직접 적은 기술']);
  assert.ok(!('traces' in d.repos[0]));
});

test('경험을 적고 고치고 지우며, 빠진 값은 이유를 알려 준다', t => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'brain-')); t.after(() => rmSync(dir, { recursive: true }));
  const fixed = data => ({ view: () => ({ data, busy: false, error: null, ready: true }), refresh() {} });
  const s = devlogSource({ repos: fixed({ at: 'r', repos: [], missing: [] }), docs: fixed(null), knowledge: fixed(null), file: path.join(dir, 'd.db') });
  const { id } = s.act.save({ title: ' 전환 ', begun: '2019-03', ended: '', area: '회사', tech: 'c#과 .net, Delphi, Delphi', text: '' });
  assert.deepEqual(s.view().data.entries.map(e => [e.title, e.tech]), [['전환', ['C#과 .NET', 'Delphi']]]);
  s.act.save({ id, title: '고침', begun: '2019-03', ended: '2020-01' });
  assert.deepEqual(s.view().data.entries.map(e => [e.title, e.ended, e.area]), [['고침', '2020-01', '개인']]);
  s.act.remove({ id }); assert.equal(s.view().data.entries.length, 0);
  assert.throws(() => s.act.remove({ id }), e => e.status === 400);
  for (const bad of [{}, { title: 'a', begun: '어제' }, { title: 'a', begun: '2020-02', ended: '2020-01' }]) assert.throws(() => entryFrom(bad), e => e.status === 400);
});

test('찾는 기술에는 모두 아이콘이 있다', () => {
  assert.deepEqual([...order.keys()].filter(name => !Object.hasOwn(LOGOS, name)), []);
});
