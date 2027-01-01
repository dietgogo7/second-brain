import test from 'node:test';
import assert from 'node:assert/strict';
import { fpsFor, geminiWatch } from '../src/gemini.mjs';
import { checked } from '../src/youtube/summary.mjs';

const v = { id: 'AAAAAAAAAAA', seconds: 600 }, good = { status: 200, json: { candidates: [{ content: { parts: [{ text: '생각', thought: true }, { text: '{"v":1}' }] } }] } };
const limit = (id, delay) => ({ status: 429, json: { error: { message: 'quota', details: [{ violations: [{ quotaId: id }] }, { retryDelay: delay }] } } });
const fail = (status, message) => ({ status, json: { error: { message } } });
function make(answers) {
  const calls = [], waits = [], told = [];
  const watch = geminiWatch({ key: 'K', models: ['m1', 'm2'], sleep: async ms => { waits.push(ms); }, notify: x => told.push(x), post: async (url, o) => { calls.push({ model: url.match(/models\/(.+):/)[1], o }); const a = answers.length > 1 ? answers.shift() : answers[0]; if (a instanceof Error) throw a; return { ok: a.status === 200, status: a.status, json: async () => a.json }; } });
  return { watch, calls, waits, told, models: () => calls.map(c => c.model) };
}

test('영상 주소와 정해진 말만 보내고, 키는 주소에 넣지 않는다', async () => {
  const g = make([good]); assert.deepEqual(await g.watch({ ...v, title: '제목', about: '설명' }, '정리', {}), { answer: { v: 1 }, spare: false });
  const { o } = g.calls[0]; assert.equal(o.headers['x-goog-api-key'], 'K');
  assert.deepEqual(JSON.parse(o.body).contents, [{ parts: [{ fileData: { fileUri: 'https://www.youtube.com/watch?v=AAAAAAAAAAA' }, videoMetadata: { fps: 1 } }, { text: '정리' }] }]);
  assert.deepEqual(g.told, [null]);
});

test('잠깐 막히면 기다렸다 다시 하고, 하루 한도를 쓰면 다음 모델로 간다', async () => {
  const a = make([limit('X-PerMinute-FreeTier', '20s'), good]); await a.watch(v, '', {});
  assert.deepEqual([a.models(), a.waits], [['m1', 'm1'], [21000]]);
  const b = make([limit('X-PerDay-FreeTier'), good]), spare = (await b.watch(v, '', {})).spare; await b.watch(v, '', {});
  assert.deepEqual([b.models(), spare, /예비/.test(b.told[0])], [['m1', 'm2', 'm2'], true, true]);
});

test('모두 막히면 이유에 맞게 멈추고, 고칠 수 없는 영상은 그 영상만 건너뛴다', async () => {
  const end = async a => { const g = make([a]); let e; try { await g.watch(v, '', {}); } catch (x) { e = x; } return [!!e.stop, !!e.again, !!e.final, g.calls.length]; };
  assert.deepEqual(await end(limit('X-PerDay-FreeTier')), [true, true, false, 2]);
  assert.deepEqual(await end(new Error('network')), [true, true, false, 4]);
  assert.deepEqual(await end(limit('X-PerMinute-FreeTier')), [false, false, true, 4]);
  assert.deepEqual(await end(fail(400, 'API key not valid')), [true, false, false, 1]);
  assert.deepEqual(await end(fail(403, 'permission denied')), [false, false, true, 1]);
});

test('긴 영상은 화면을 덜 자주 보고, 본 시각은 영상 길이 안의 것만 남긴다', () => {
  assert.deepEqual([fpsFor(300), fpsFor(3600), fpsFor(20_000), fpsFor(null)], [1, .27, .05, 1]);
  const at = (t, seconds) => checked({ lines: ['가'], claims: [{ at: t, text: '나' }] }, { seconds }, true).claims[0].at;
  assert.deepEqual([at('00:25', 321), at('05:30', 321), at('75:30', 5000), at('1:02:03', 5000), at('곧', 321)], ['0:25', '', '1:15:30', '1:02:03', '']);
});
