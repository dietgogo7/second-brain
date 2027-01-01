import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import { collect, youtubeConfig, youtubeSource } from '../src/youtube/collect.mjs';
import { seconds } from '../src/youtube/google.mjs';
import { openHistory } from '../src/youtube/history.mjs';
import { parseHistory, parseHtml } from '../src/youtube/takeout.mjs';

// 시험용 압축 파일. 실제 파일과 같은 구조(목록과 압축된 내용)로 만든다
function zip(files) {
  const body = [], dir = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), raw = Buffer.from(text), data = deflateRawSync(raw), head = Buffer.alloc(30), list = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50); head.writeUInt16LE(8, 8); head.writeUInt16LE(n.length, 26);
    list.writeUInt32LE(0x02014b50); list.writeUInt16LE(8, 10); list.writeUInt32LE(crc32(raw), 16); list.writeUInt32LE(data.length, 20); list.writeUInt32LE(raw.length, 24); list.writeUInt16LE(n.length, 28); list.writeUInt32LE(at, 42);
    body.push(head, n, data); dir.push(list, n); at += 30 + n.length + data.length;
  }
  const end = Buffer.alloc(22), size = dir.reduce((a, b) => a + b.length, 0);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, ...dir, end]);
}
const seen = (id, title, time, more = {}) => ({ header: 'YouTube', title, titleUrl: `https://www.youtube.com/watch?v=${id}`, subtitles: [{ name: '채널', url: 'https://www.youtube.com/channel/c' }], time, ...more });
// 최근 1년, 28일 같은 기준이 있어 오늘을 고정한다
mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-01T00:00:00Z') });
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc', HISTORY = 'Takeout/YouTube 및 YouTube Music/시청 기록/시청 기록.json';
const sample = [seen(A, '첫 영상\u00a0을(를) 시청했습니다.', '2026-12-30T01:02:03.456Z'), seen(B, 'Watched Second', '2026-12-29T01:02:03Z')];
function place(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'tube-')); t.after(() => rmSync(dir, { recursive: true }));
  const inbox = path.join(dir, 'inbox'); mkdirSync(inbox);
  return { dir, inbox, options: { file: path.join(dir, 'y.db'), folders: [inbox, path.join(dir, '없는 폴더')], keyFile: path.join(dir, 'key.json'), apiKey: '', request: () => { throw new Error('요청하면 안 된다'); } } };
}
const look = o => { const h = openHistory(o.file); try { return h.summary(); } finally { h.close(); } };
const json = (v, status = 200) => new Response(JSON.stringify(v), { status });

test('영상만 남기고 광고, 게시물, 시각이 없는 줄을 뺀다', () => {
  const r = parseHistory(JSON.stringify([...sample, seen(C, 'Watched 광고', '2026-12-28T00:00:00Z', { details: [{ name: 'From Google Ads' }] }), { title: '게시물', titleUrl: 'https://www.youtube.com/post/x', time: '2026-12-28T00:00:00Z' }, seen(C, 'x', '모름'), seen(C, `https://www.youtube.com/watch?v=${C} 을(를) 시청했습니다.`, '2026-12-27T00:00:00Z'), { ...seen(C, 'Watched 노래', '2026-12-26T00:00:00Z'), titleUrl: `https://music.youtube.com/watch?v=${C}` }]));
  assert.deepEqual([r.rows.map(x => x.title), r.ads, r.skipped], [['첫 영상', 'Second', '', '노래'], 1, 1]);
  assert.deepEqual([r.rows[0].at, r.rows[3].product], ['2026-12-30T01:02:03Z', 'music']);
});

test('PC 폴더의 압축 파일을 적재하고, 겹치는 기록은 늘리지 않는다', async t => {
  const { inbox, options } = place(t);
  writeFileSync(path.join(inbox, 'takeout-1.zip'), zip({ 'Takeout/archive_browser.html': '<p>', [HISTORY.normalize('NFD')]: JSON.stringify(sample) }));
  assert.deepEqual(await collect(options), { files: 1, added: 2, saved: 0, detailed: 0, error: null });
  assert.deepEqual(await collect(options), { files: 0, added: 0, saved: 0, detailed: 0, error: null });
  writeFileSync(path.join(inbox, 'takeout-2.zip'), zip({ [HISTORY]: JSON.stringify([...sample, seen(A, 'Watched 첫 영상', '2026-12-31T00:00:00Z')]) }));
  assert.equal((await collect(options)).added, 1);
  const s = look(options);
  assert.deepEqual([s.total.watches, s.total.videos, s.recent[0].title, s.channels[0].count], [3, 2, '첫 영상', 3]);
});

const cell = (body, note = '') => `<div class="outer-cell x"><div class="header-cell"><p>YouTube<br></p></div><div class="content-cell mdl-typography--body-1">${body}<br></div><div class="content-cell mdl-typography--body-1 right"></div><div class="content-cell mdl-typography--caption">제품: ${note}</div></div>`;
test('HTML 기록을 JSON과 같은 모양으로 읽는다', () => {
  const v = (id, name, host = 'www') => `<a href="https://${host}.youtube.com/watch?v=${id}">${name}</a>`, by = '<a href="https://www.youtube.com/channel/UC1">채널 &#39;가&#39;</a>';
  const r = parseHtml(Buffer.from('<body>' + [
    cell(v(A, '<b>Google 광고</b> &amp; 나') + '\u00a0을(를) 시청했습니다.<br>' + by + '<br>2027. 1. 1. 오전 12:02:11 KST'),
    cell('Watched ' + v(B, `https://www.youtube.com/watch?v=${B}`, 'music') + '<br>Jan 1, 2027, 12:02:11\u202fPM UTC'),
    cell(v(C, '광고') + '<br>2027. 1. 1. 오후 1:00:00 KST', 'Google 광고'), cell(v(C, '모르는 날짜') + '<br>어제'), cell('<a href="https://www.youtube.com/post/x">글</a> 목록을 확인함<br>2027. 1. 1. 오후 1:00:00 KST'),
  ].join('')));
  assert.deepEqual([r.ads, r.skipped], [1, 1]);
  assert.deepEqual(r.rows, [{ video: A, at: '2026-12-31T15:02:11Z', product: 'youtube', title: 'Google 광고 & 나', channel: "채널 '가'", channelUrl: 'https://www.youtube.com/channel/UC1' }, { video: B, at: '2027-01-01T12:02:11Z', product: 'music', title: '', channel: '', channelUrl: '' }]);
});

test('날짜를 못 읽거나 깨진 파일은 이유를 남기고 나머지를 계속 읽는다', async t => {
  const { inbox, options } = place(t);
  writeFileSync(path.join(inbox, 'takeout-1.zip'), zip({ 'Takeout/YouTube/history/watch-history.html': cell(`<a href="https://www.youtube.com/watch?v=${A}">가</a><br>어제`) }));
  writeFileSync(path.join(inbox, 'takeout-2.zip'), 'zip이 아니다');
  writeFileSync(path.join(inbox, 'takeout-3.zip'), zip({ [HISTORY]: JSON.stringify(sample) }));
  writeFileSync(path.join(inbox, '가계부.zip'), '건드리지 않는다');
  assert.equal((await collect(options)).added, 2);
  const by = Object.fromEntries(look(options).files.map(f => [f.name, f.problem]));
  assert.match(by['takeout-1.zip'], /JSON으로/); assert.match(by['takeout-2.zip'], /덜 받은/);
  assert.deepEqual([by['takeout-3.zip'], Object.keys(by).length], [null, 3]);
});

test('공유받은 Drive 파일에서 필요한 자리만 읽고, 끊기면 다음에 다시 읽는다', async t => {
  const { options } = place(t), data = zip({ [HISTORY]: JSON.stringify(sample) });
  writeFileSync(options.keyFile, JSON.stringify({ type: 'service_account', client_email: 'a@b', private_key: generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }) }));
  let down = true; const methods = [];
  options.request = async (url, o) => {
    methods.push(`${o.method ?? 'GET'} ${new URL(url).host}`);
    if (url.includes('oauth2')) return json({ access_token: 't' });
    if (!url.includes('alt=media')) return json({ files: [{ id: 'f', name: 'takeout-9.zip', size: String(data.length) }, { id: 'g', name: 'takeout 메모.txt', size: '1' }] });
    if (down) return json({}, 500);
    const [, a, b] = /bytes=(\d+)-(\d+)/.exec(o.headers.Range); return new Response(data.subarray(+a, +b + 1), { status: 206 });
  };
  assert.match((await collect(options)).error, /500/);
  down = false;
  assert.deepEqual(await collect(options), { files: 1, added: 2, saved: 0, detailed: 0, error: null });
  assert.ok(methods.every(m => m === 'POST oauth2.googleapis.com' || m.startsWith('GET')));
});

test('영상 정보를 채우고, 사라진 영상과 잘못된 키를 구분한다', async t => {
  const { inbox, options } = place(t); let calls = 0;
  writeFileSync(path.join(inbox, 'watch-history.json'), JSON.stringify(sample));
  const bad = await collect({ ...options, apiKey: 'k', request: async () => json({ error: { errors: [{ reason: 'badRequest' }] } }, 400) });
  assert.deepEqual([bad.added, /API 키/.test(bad.error)], [2, true]);
  const request = async (url, o) => { calls++; assert.ok(!url.includes('SECRET')); assert.equal(o.headers['X-Goog-Api-Key'], 'SECRET'); return json({ items: [{ id: A, snippet: { title: '새 제목', channelTitle: '새 채널', publishedAt: '2026-01-01T00:00:00Z', description: '설명' }, contentDetails: { duration: 'PT1H2M3S' } }] }); };
  assert.equal((await collect({ ...options, apiKey: 'SECRET', request })).detailed, 1);
  await collect({ ...options, apiKey: 'SECRET', request });
  const r = look(options).recent;
  assert.deepEqual([calls, r[0].title, r[0].seconds, r[1].title, r[1].gone], [1, '새 제목', 3723, 'Second', 1]);
  assert.deepEqual([seconds('P1DT1S'), seconds('없음')], [86401, null]);
});

test('앱은 적재 전에도 열리고 마지막 적재의 문제를 보여 준다', async t => {
  const { options } = place(t), s = youtubeSource(options);
  assert.deepEqual([s.view().data, s.view().error, s.view().ready], [null, null, true]);
  writeFileSync(options.keyFile, '{}');
  await s.refresh();
  assert.match(s.view().error, /서비스 계정 키가 아닙니다/);
  assert.equal(youtubeConfig({ youtube: { folders: ['~/Downloads'] } }, '.', {}).folders[0], path.join(os.homedir(), 'Downloads'));
});

test('재생목록을 YouTube에 있는 그대로 맞추고, 못 읽은 목록은 이유를 남긴다', async t => {
  const { options } = place(t), asked = [], item = (id, at, title, who) => ({ snippet: { title, publishedAt: at, videoOwnerChannelTitle: who }, contentDetails: { videoId: id } });
  let first = { items: [item(A, '2026-12-30T00:00:00Z', '하나', '채널')], nextPageToken: 'n' };
  Object.assign(options, { apiKey: 'k', playlists: [{ id: 'P', name: '지식' }, { id: 'X', name: '비공개' }], request: async url => {
    const u = new URL(url), list = u.searchParams.get('playlistId'); asked.push(u.pathname);
    if (!list) return json({ items: u.searchParams.get('id').split(',').filter(id => id === A).map(id => ({ id, snippet: { title: '하나', channelTitle: '채널', publishedAt: '2026-12-01T00:00:00Z' }, contentDetails: { duration: 'PT5M' } })) });
    if (list === 'X') return json({}, 404);
    return json(u.searchParams.get('pageToken') ? { items: [item(B, '2026-12-31T00:00:00Z', 'Private video')] } : first);
  } });
  assert.deepEqual(await collect(options), { files: 0, added: 0, saved: 2, detailed: 1, error: null });
  let s = look(options);
  assert.deepEqual(s.saved.map(v => [v.id, v.title, v.seconds, v.gone]), [[B, '', null, 1], [A, '하나', 300, 0]]);
  assert.deepEqual(s.lists.map(l => [l.name, l.count, !!l.problem]), [['지식', 2, false], ['비공개', 0, true]]);
  // 목록에서 뺀 영상과 설정에서 뺀 목록은 사라진다
  first = { items: [item(C, '2026-12-31T00:00:00Z', '셋', '채널')] }; options.playlists = [{ id: 'P', name: '지식' }];
  await collect(options); s = look(options);
  assert.deepEqual([s.saved.map(v => v.id), s.lists.length], [[C], 1]);
  // 앱은 한 시간이 지났을 때만 스스로 다시 읽는다
  const app = youtubeSource(options), before = asked.length;
  app.view(); assert.equal(app.view().busy, false);
  mock.timers.tick(3600_001); app.view(); assert.equal(app.view().busy, true);
  await app.refresh(); assert.ok(asked.length > before);
});
