import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import http from 'node:http';
import { createApp } from '../server.mjs';
import { accessGate } from '../src/access.mjs';

const pair = () => generateKeyPairSync('rsa', { modulusLength: 2048 }), good = pair(), bad = pair();
const access = { host: 'brain.example.com', team: 'mine', aud: 'AUD', owners: ['Me@example.com'] };
const enc = v => Buffer.from(JSON.stringify(v)).toString('base64url');
const token = (more = {}, { key = good.privateKey, kid = 'k1', alg = 'RS256' } = {}) => {
  const text = enc({ alg, kid }) + '.' + enc({ iss: 'https://mine.cloudflareaccess.com', aud: ['AUD'], exp: Date.now() / 1000 + 60, email: 'guest@example.com', ...more });
  return text + '.' + sign('RSA-SHA256', Buffer.from(text), key).toString('base64url');
};
let reads = 0;
const request = async () => { reads++; return { ok: true, json: async () => ({ keys: [{ ...good.publicKey.export({ format: 'jwk' }), kid: 'k1' }] }) }; };

test('제대로 서명된 Access 토큰만 받고 주인과 손님을 가린다', async () => {
  reads = 0;
  const gate = accessGate(access, { request });
  assert.deepEqual(await gate.who(token({ email: 'ME@example.com' })), { email: 'me@example.com', owner: true });
  assert.deepEqual(await gate.who(token()), { email: 'guest@example.com', owner: false });
  const no = [undefined, 'a.b.c', token({ exp: 1 }), token({ exp: undefined }), token({ aud: ['OTHER'] }), token({ iss: 'https://evil.cloudflareaccess.com' }), token({ email: '' }), token({}, { key: bad.privateKey }), token({}, { alg: 'none' }), token({}, { kid: 'k2' }), token({}, { kid: 'k3' })];
  for (const [i, t] of no.entries()) assert.equal(await gate.who(t), null, String(i));
  assert.equal(reads, 1);
});

test('설정이 없으면 끄고, 빠진 값이 있으면 켜지 않는다', () => {
  assert.equal(accessGate(null), null);
  for (const k of Object.keys(access)) assert.throws(() => accessGate({ ...access, [k]: undefined }), /access/);
});

test('외부 주소는 로그인해야 열리고 손님은 공개할 것만 본다', async t => {
  const note = (id, area, more = {}) => ({ id, title: id, gist: '', type: '', status: '', area, date: '2026-12-01', topics: [], projects: [], ...more });
  const fake = (data, more = {}) => ({ view: () => ({ data, busy: false, error: 'C:/비밀/경로', ready: true }), refresh() {}, ...more });
  const git = { git: true, sections: [{ name: '', blocks: [{ p: '본문' }] }] };
  const sources = {
    knowledge: fake({ at: 'k', notes: [note('mine', '개인', { projects: ['p1', 'p2'] }), note('SECRET-work', '회사', { projects: ['p2'] }), note('SECRET-blank', '')], projects: [{ id: 'p1', name: '공개 프로젝트' }, { id: 'p2', name: 'SECRET-project' }] }),
    docs: fake({ at: 'd', projects: [], missing: ['SECRET-missing'], notes: [note('doc', '개인', { ...git, repo: '공개 저장소' }), note('SECRET-doc', '개인', { ...git, repo: 'SECRET-repo' })] }),
    videos: fake({ at: 'v', jobs: {}, notes: [note('yt-SECRET', '개인', { video: 'SECRET', concepts: ['API'], lines: [] })] }, { page: () => ({ memo: 'SECRET-memo' }) }),
    youtube: fake({ at: 'y', saved: ['SECRET-watch'] }, { act: { hide() {} } }), studio: fake({ at: 's', projects: [{ name: 'SECRET-studio' }] }),
    devlog: fake({ at: 'l', missing: ['SECRET'], groups: [], entries: [{ id: 'e1', area: '개인', title: '경험' }, { id: 'e2', area: '회사', title: 'SECRET-entry' }], repos: [{ id: 'r1', area: '개인', name: '저장소' }, { id: 'r2', area: '개인', name: 'SECRET-local' }], tech: [{ name: 'T', uses: [{ repo: 'r1', name: '저장소', area: '개인' }, { entry: 'e2', name: 'SECRET-entry', area: '회사' }, { repo: 'r2', name: 'SECRET-local', area: '개인' }], notes: ['mine', 'SECRET-work'] }, { name: 'SECRET-tech', uses: [{ note: 'SECRET-work', name: 'x', area: '개인' }], notes: [] }] }),
  };
  const app = createApp({ sources, pageOf: async () => [], covers: { p: import.meta.filename }, portfolio: 'public', port: 18131, gate: accessGate(access, { request }), hidden: { docs: ['SECRET-repo'], repos: ['r2'] } });
  await new Promise(r => app.listen(18131, '127.0.0.1', r)); t.after(() => app.close());
  const ask = (p, { method = 'GET', port = 18131, body, ...headers } = {}) => new Promise((resolve, reject) => http.request({ host: '127.0.0.1', port, method, path: p, headers: { host: 'brain.example.com', ...headers } }, r => { let text = ''; r.on('data', c => text += c); r.on('end', () => resolve({ status: r.statusCode, text, cache: r.headers['cache-control'] })); }).on('error', reject).end(body));
  const status = async (...a) => (await ask(...a)).status, as = email => ({ 'cf-ray': '1', 'cf-access-jwt-assertion': token({ email }) }), guest = as('guest@example.com'), me = as('me@example.com');
  for (const p of ['/', '/app.js', '/api/state']) assert.equal(await status(p), 403, p);
  // 터널로 들어와 이 PC의 주소인 척해도 막는다
  assert.equal(await status('/api/state', { host: 'localhost:18131', 'cf-ray': '1' }), 403);
  assert.equal(await status('/api/state', { host: 'localhost:18131' }), 200);

  const seen = await ask('/api/state', guest), v = JSON.parse(seen.text);
  assert.equal(seen.status, 200); assert.equal(seen.cache, 'private, no-store');
  assert.ok(!/SECRET|비밀/.test(seen.text), seen.text);
  assert.deepEqual([v.guest, v.knowledge.data.notes.map(n => n.id).sort(), v.knowledge.data.projects.map(p => p.id), v.devlog.data.tech.map(x => [x.name, x.uses.length, x.notes])], [true, ['doc', 'mine'], ['p1'], [['T', 1, ['mine']]]]);
  assert.deepEqual(await Promise.all(['/', '/api/note/mine', '/api/note/doc', '/api/note/SECRET-work', '/api/note/SECRET-blank', '/api/note/SECRET-doc', '/api/note/yt-SECRET', '/cover/p', '/portfolio/', '/lab/a/'].map(p => status(p, guest))), [200, 200, 200, 404, 404, 404, 404, 404, 404, 404]);

  // 포트폴리오만 공개하면 그 폴더만 열리고 나머지는 그대로 막힌다
  const shown = createApp({ sources, portfolio: 'public', port: 18132, gate: accessGate({ ...access, open: ['portfolio'] }, { request }) });
  await new Promise(r => shown.listen(18132, '127.0.0.1', r)); t.after(() => shown.close());
  const anyone = (p, more = {}) => status(p, { port: 18132, 'cf-ray': '1', ...more });
  assert.deepEqual(await Promise.all(['/portfolio', '/portfolio/', '/portfolio/icon.svg'].map(p => anyone(p))), [302, 200, 200]);
  for (const p of ['/', '/app.js', '/api/state', '/api/note/mine', '/cover/p', '/portfolios/', '/%70ortfolio/', '/portfolio/../api/state', '/portfolio/../../server.mjs', '/portfolio/..%2f..%2fconfig.local.json', '/portfolio/..%5c..%5cpackage.json', '/portfolio/%2e%2e/%2e%2e/docs/ui.md']) assert.ok([403, 404].includes(await anyone(p)), p);
  assert.deepEqual([await anyone('/portfolio/%ff'), await anyone('/portfolio/', { method: 'POST' }), await anyone('/portfolio/', { host: 'localhost:18132' })], [400, 403, 403]);
  assert.throws(() => accessGate({ ...access, open: ['api'] }), /open/);

  const post = { method: 'POST', body: '{}', origin: 'https://brain.example.com' };
  assert.deepEqual([await status('/api/do/youtube/hide', { ...post, ...guest }), await status('/api/refresh/studio', { ...post, ...guest }), await status('/api/do/youtube/hide', { ...post, ...me }), await status('/api/do/youtube/hide', { ...post, ...me, origin: 'https://evil.example' })], [403, 403, 200, 403]);
  const mine = JSON.parse((await ask('/api/state', me)).text);
  assert.deepEqual([mine.guest, mine.knowledge.data.notes.length, mine.studioUrl], [undefined, 6, '']);
});
