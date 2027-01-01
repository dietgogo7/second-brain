import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const { labels, MAX, MIN, moved, scene, toScreen, whole, zoomed } = await import('../public/map.js');

const size = { w: 800, h: 600 }, near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

test('가리킨 곳은 제자리에 두고 확대하고, 끈 만큼 움직인다', () => {
  const n = { x: .3, y: -.2 }, p = toScreen(whole(), size, n), v = zoomed(whole(), size, 3, p);
  assert.ok(near(toScreen(v, size, n), p)); assert.equal(v.k, 3);
  assert.ok(near(toScreen(moved(v, size, 40, -25), size, n), [p[0] + 40, p[1] - 25]));
});

test('배율과 자리는 지도를 잃어버리지 않는 범위에 머문다', () => {
  assert.equal(zoomed(whole(), size, 1e9, [0, 0]).k, MAX); assert.equal(zoomed(whole(), size, 1e-9, [0, 0]).k, MIN);
  const far = moved(whole(), size, 1e9, -1e9); assert.deepEqual([far.x, far.y], [-1, 1]);
});

const input = {
  nodes: [{ kind: 'concept', domain: 'ai', name: 'MCP와 스킬', weight: 3 }, { kind: 'project', domain: '', id: 'p', name: '앱', weight: 1 }, ...['a', 'g', 'yt-v'].map(id => ({ kind: 'note', domain: 'ai', id, weight: 1 }))].map((n, i) => ({ ...n, x: i / 10, y: 0 })),
  edges: [[2, 0], [3, 0], [3, 1], [4, 0]], notes: [{ id: 'a', title: '배움', area: '회사' }, { id: 'g', title: '결정', git: true, area: '개인' }, { id: 'yt-v', video: 'v', title: '영상', area: '개인' }],
};

test('배운 것, 정한 것, 본 것은 모양이 다르고 거른 것만 밝다', () => {
  const s = scene(input);
  assert.deepEqual(s.dots.map(d => d.shape), ['dot', 'box', 'dot', 'box', 'play']);
  assert.equal(s.dots[4].to, 'know/v-v');
  assert.deepEqual(scene({ ...input, kind: '본 것' }).dots.map(d => d.off), [false, false, true, true, false]);
  assert.deepEqual(scene({ ...input, pick: 'yt-v' }).dots.map(d => d.off), [false, true, true, true, false]);
  assert.deepEqual(scene({ ...input, scope: '회사' }).dots.map(d => d.off), [false, false, false, true, true]);
});

test('고른 영역의 개념은 작아도 이름이 먼저 보인다', () => {
  const nodes = [...Array.from({ length: 20 }, (_, i) => ({ kind: 'concept', domain: 'ui', name: '큰 ' + i, weight: 9 })), { kind: 'concept', domain: 'world', name: '경제와 산업', weight: 1 }].map(n => ({ ...n, x: 0, y: 0 }));
  const names = area => labels(scene({ nodes, edges: [], notes: [], area }), 1, false).map(d => d.title);
  assert.ok(!names('').includes('경제와 산업')); assert.equal(names('world')[0], '경제와 산업');
});

test('다가갈수록 글 제목까지 보인다', () => {
  const s = scene(input), names = k => labels(s, k, false).map(d => d.title);
  assert.deepEqual(names(1), ['MCP와 스킬', '앱']); assert.deepEqual(names(3), ['MCP와 스킬', '앱', '배움', '결정', '영상']);
});
