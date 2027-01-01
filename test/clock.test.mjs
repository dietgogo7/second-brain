import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dueAt, reason, startClock } from '../src/clock.mjs';
import { source } from '../src/source.mjs';

const MINUTE = 60_000, settle = async () => { for (let i = 0; i < 10; i++) await null; };

test('화면을 열지 않아도 정한 때마다 새로 읽고, 실패하면 10분 뒤에 다시 해 본다', async t => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'brain-'));
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2027-01-01T00:00:00Z') });
  let tries = 0, fail = false;
  const s = source({ file: path.join(dir, 'a.json'), maxAge: 60 * MINUTE, read: () => { tries++; if (fail) throw new Error('끊김'); return { value: tries }; } });
  const stop = startClock({ s }); t.after(() => { stop(); rmSync(dir, { recursive: true }); });
  const pass = async n => { for (let i = 0; i < n; i++) { t.mock.timers.tick(MINUTE); await settle(); } };
  await settle(); assert.equal(tries, 1);
  await pass(60); assert.equal(tries, 1);
  fail = true; await pass(1); assert.equal(tries, 2);
  await pass(10); assert.equal(tries, 2);
  fail = false; await pass(1); assert.equal(tries, 3);
  await pass(60); assert.equal(tries, 3);
  assert.deepEqual([s.view().data.value, s.view().error, s.view().next], [3, null, '2027-01-01T02:12:00.000Z']);
});

test('연결하지 않은 원본은 읽지 않고, 하나가 실패해도 나머지는 읽는다', () => {
  let read = 0; const told = [];
  const off = source({ file: path.join(os.tmpdir(), 'brain-none', 'a.json'), maxAge: MINUTE, ready: () => false, read: () => { read += 100; } });
  startClock({ off, broken: { keep() { throw new Error('잠김'); } }, plain: {}, ok: { keep() { read++; } } }, { log: (...a) => told.push(a.join(' ')) })();
  assert.deepEqual([read, told.length, off.view().next], [1, 1, null]);
  assert.match(told[0], /broken.*잠김/);
});

test('연결이 끊긴 것은 알아볼 말로 적고, 다른 이유는 그대로 둔다', () => {
  assert.match(reason(new TypeError('fetch failed')), /인터넷 연결/);
  assert.equal(reason(new Error('토큰이 맞지 않습니다.')), '토큰이 맞지 않습니다.');
});

test('실패 뒤의 기다림은 원래 주기보다 길지 않다', () => {
  assert.equal(dueAt({ tried: 0, maxAge: 5 * MINUTE, failed: true }), 5 * MINUTE);
  assert.equal(dueAt({ at: '1970-01-01T01:00:00Z', tried: 1, maxAge: 60 * MINUTE }), 120 * MINUTE);
});
