import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { accessGate } from './src/access.mjs';
import { aiSource } from './src/ai.mjs';
import { loadConfig } from './src/config.mjs';
import { devlogSource } from './src/devlog/devlog.mjs';
import { readRepos } from './src/devlog/repos.mjs';
import { pullDocs, readDocs } from './src/docs.mjs';
import { guestView } from './src/guest.mjs';
import { labSource } from './src/lab.mjs';
import { combine } from './src/knowledge.mjs';
import { readNotion, readPage } from './src/notion.mjs';
import { source } from './src/source.mjs';
import { backup } from './src/backup.mjs';
import { startClock } from './src/clock.mjs';
import { codexAsk } from './src/codex.mjs';
import { geminiWatch } from './src/gemini.mjs';
import { coverPaths, readStudio } from './src/studio.mjs';
import { youtubeConfig, youtubeSource } from './src/youtube/collect.mjs';
import { summarySource } from './src/youtube/summary.mjs';

const root = fileURLToPath(new URL('./', import.meta.url)), config = loadConfig(root);
const envFile = path.join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
// 실험실의 작업물은 한 파일에 스크립트를 담는 일이 많아 앱보다 느슨하게 둔다. 대신 앱의 API와 바깥으로는 요청을 보내지 못한다
const labRule = "default-src 'self' 'unsafe-inline' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; connect-src data: blob:; frame-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const minute = 60_000;

export function defaultSources() {
  const token = process.env.NOTION_TOKEN?.trim(), data = name => path.join(root, 'data', name);
  const youtube = youtubeConfig(config, root), told = {}, gemini = process.env.GEMINI_API_KEY?.trim();
  const notify = text => { if (text && text !== told.notice) console.log(text); told.notice = text; };
  const videos = summarySource({ file: youtube.file, ask: codexAsk({ ...config.codex, notify }), watch: gemini && geminiWatch({ key: gemini, notify }), from: gemini ? config.youtube.summarizeFrom : null });
  const knowledge = source({ file: data('knowledge.json'), maxAge: 60 * minute, ready: () => !!token, read: () => readNotion(config.notion, token) });
  const docs = source({ file: data('docs.json'), maxAge: 10 * minute, read: async () => { const late = await pullDocs(config.docs, root); return { ...readDocs(config.docs, root), late }; } });
  const repos = source({ file: data('devlog.json'), maxAge: 60 * minute, read: () => readRepos(config.repos, root) });
  return {
    knowledge, docs, devlog: devlogSource({ repos, file: data('devlog.db'), docs, knowledge }),
    videos: { ...videos, view: () => ({ ...videos.view(), ...told }) },
    studio: source({ file: data('studio.json'), maxAge: 10 * minute, read: () => readStudio(config, root) }),
    youtube: youtubeSource(youtube),
    ai: aiSource(path.join(root, 'content/ai.json')),
    lab: labSource(data('lab')),
    backup: source({ file: data('backup.json'), maxAge: 24 * 60 * minute, ready: () => !!config.backup, read: () => backup({ dir: config.backup.dir, history: youtube.file, entries: data('devlog.db') }) }),
  };
}

// Notion 본문은 글을 열 때 읽고, 고쳐지지 않았으면 다시 읽지 않는다
export function pageReader(token = process.env.NOTION_TOKEN?.trim(), read = readPage) {
  const kept = new Map();
  return async note => {
    if (!token) throw Object.assign(new Error('Notion 토큰을 연결하면 본문까지 여기서 읽을 수 있습니다.'), { status: 409 });
    const old = kept.get(note.id);
    if (old && old.edited === note.edited) return old.sections;
    const sections = await read(note.id, token);
    kept.set(note.id, { edited: note.edited, sections });
    return sections;
  };
}

async function readJson(request) {
  let size = 0; const parts = [], bad = (text, status) => Object.assign(new Error(text), { status });
  for await (const c of request) { if ((size += c.length) > 200_000) throw bad('보낸 글이 너무 깁니다.', 413); parts.push(c); }
  try { const v = JSON.parse(Buffer.concat(parts).toString('utf8')); if (v && typeof v === 'object') return v; } catch {}
  throw bad('보낸 값을 읽지 못했습니다.', 400);
}

export function createApp({ sources, pageOf = pageReader(), covers = {}, portfolio, port = config.port, gate = null, hidden = config.hidden }) {
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]), pub = path.join(root, 'public'), guests = guestView(hidden);
  let made = { mark: '' };
  // 지도 계산은 원본이 바뀌었을 때만 다시 한다
  const state = () => {
    const all = Object.fromEntries(Object.entries(sources).map(([id, s]) => [id, s.view()])), { knowledge: k, docs: d, videos: v } = all, seen = v?.data?.notes ?? [], mark = [k.data?.at, d.data?.at, JSON.stringify(seen)].join();
    if (made.mark !== mark) made = { mark, data: k.data || d.data || seen.length ? { at: k.data?.at ?? null, copy: k.data?.copy, ...combine(k.data, d.data, seen) } : null };
    return { ...all, ...(v && { videos: { ...v, data: v.data && { at: v.data.at, jobs: v.data.jobs, watches: v.data.watches } } }), knowledge: { ...k, data: made.data }, docs: { ...d, data: d.data && { at: d.data.at, count: d.data.notes.filter(n => !n.card).length, cards: d.data.notes.filter(n => n.card).length, missing: d.data.missing, late: d.data.late ?? [] } } };
  };
  return createServer(async (request, response) => {
    let outside = false;
    const send = (status, body, type = 'application/json; charset=utf-8', extra = {}) => { response.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': outside ? 'private, no-store' : 'no-cache', ...extra }); response.end(request.method === 'HEAD' ? undefined : body); };
    const json = (status, value) => send(status, JSON.stringify(value));
    const file = async (base, name, headers) => {
      const full = path.resolve(base, '.' + path.sep + name), type = types[path.extname(full).toLowerCase()];
      if (!type || !full.startsWith(path.resolve(base) + path.sep)) return json(404, { error: '없는 주소입니다.' });
      try { send(200, await readFile(full), type, headers); } catch { json(404, { error: '파일을 찾지 못했습니다.' }); }
    };
    try {
      // 회사 지식 제목을 다루므로 이 PC의 브라우저와, 외부 주소에서 로그인한 사람의 요청만 받는다.
      // 터널을 거쳐 온 요청은 이 PC의 주소를 달고 있어도 이 PC의 요청으로 보지 않는다
      const host = request.headers.host, tunneled = Object.keys(request.headers).some(h => h.startsWith('cf-'));
      outside = !!gate && host === gate.host;
      if (!outside && (tunneled || !hosts.has(host))) return json(403, { error: '이 주소로는 열 수 없습니다.' });
      // 포트폴리오를 공개하기로 했으면 그 폴더의 파일만 로그인 없이 준다
      const shown = outside && portfolio && gate.open('portfolio') && ['GET', 'HEAD'].includes(request.method) && /^\/portfolio(?:\/|$)/.test(request.url.split('?')[0]) ? decodeURIComponent(request.url.split('?')[0]) : null;
      if (shown === '/portfolio') return send(302, '', 'text/plain; charset=utf-8', { Location: '/portfolio/' });
      if (shown) return file(portfolio, shown.slice(11) || 'index.html');
      const who = outside ? await gate.who(request.headers['cf-access-jwt-assertion']) : { owner: true };
      if (!who) return json(403, { error: '로그인이 필요합니다.' });
      const url = new URL(request.url, `${outside ? 'https' : 'http'}://${host}`), name = decodeURIComponent(url.pathname);
      if (request.method === 'POST') {
        if (!who.owner) return json(403, { error: '보기만 할 수 있습니다.' });
        if (request.headers.origin !== url.origin) return json(403, { error: '이 앱 화면에서만 할 수 있습니다.' });
        // /api/do/<원본>/<할 일>. 앱이 따로 들고 있는 값만 고치고 Notion, 저장소, YouTube의 원본은 고치지 않는다
        if (name.startsWith('/api/do/')) {
          const [id, what] = name.slice(8).split('/'), act = Object.hasOwn(sources, id) ? sources[id].act : null;
          if (!act || !Object.hasOwn(act, what ?? '')) return json(404, { error: '없는 주소입니다.' });
          try { return json(200, { ok: true, ...await act[what](await readJson(request)) }); } catch (e) { if (!e.status) console.error(e); return json(e.status ?? 500, { error: e.status ? e.message : '저장하지 못했습니다.' }); }
        }
        const target = name.startsWith('/api/refresh/') && Object.hasOwn(sources, name.slice(13)) ? sources[name.slice(13)] : null;
        if (!target) return json(404, { error: '없는 주소입니다.' });
        if (!target.view().ready) return json(409, { error: '먼저 Notion 연결 토큰을 넣어 주세요.' });
        target.refresh();
        return json(202, { ok: true });
      }
      if (!['GET', 'HEAD'].includes(request.method)) return json(405, { error: '쓸 수 없는 요청입니다.' });
      if (name === '/api/state') return json(200, who.owner ? { ...state(), studioUrl: outside ? '' : config.studioUrl, portfolio: !!portfolio, portfolioUrl: portfolio && gate?.open('portfolio') ? `https://${gate.host}/portfolio/` : '' } : guests.state(state()));
      if (name.startsWith('/api/note/')) {
        if (!who.owner && name.startsWith('/api/note/yt-')) return json(404, { error: '이 지식은 목록에 없습니다.' });
        if (name.startsWith('/api/note/yt-') && sources.videos) { const video = sources.videos.page(name.slice(13)); return video ? json(200, { video }) : json(404, { error: '이 요약은 지웠습니다.' }); }
        const id = name.slice(10), doc = sources.docs.view().data?.notes.find(n => n.id === id), note = doc ?? sources.knowledge.view().data?.notes.find(n => n.id === id);
        if (!note || (!who.owner && !guests.shown(note))) return json(404, { error: '이 지식은 목록에 없습니다.' });
        try { return json(200, { sections: doc ? doc.sections : await pageOf(note) }); } catch (e) { return json(e.status ?? 502, { error: e.message }); }
      }
      if (!who.owner && /^\/(cover|portfolio|lab)\//.test(name)) return json(404, { error: '없는 주소입니다.' });
      if (name.startsWith('/cover/')) { const cover = covers[name.slice(7)]; return cover ? file(path.dirname(cover), path.basename(cover)) : json(404, { error: '그림이 없습니다.' }); }
      if (name.startsWith('/portfolio/') && portfolio) return file(portfolio, name.slice(11) || 'index.html');
      if (name.startsWith('/lab/') && sources.lab) {
        const [id, ...rest] = name.slice(5).split('/'), dir = sources.lab.folder(id);
        return dir && rest.length ? file(dir, rest.join('/') || 'index.html', { 'Content-Security-Policy': labRule }) : json(404, { error: '없는 주소입니다.' });
      }
      return file(pub, name === '/' ? 'index.html' : name.slice(1), { 'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https://i.ytimg.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" });
    } catch (e) { if (!response.headersSent) json(e instanceof URIError ? 400 : 500, { error: '요청을 처리하지 못했습니다.' }); if (!(e instanceof URIError)) console.error(e); }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let covers = {};
  try { covers = coverPaths(config, root); } catch (e) { console.error('프로젝트 그림 위치를 읽지 못했습니다.', e.message); }
  const portfolio = path.resolve(root, config.portfolio), port = Number(process.env.PORT || config.port);
  let gate = null;
  try { gate = accessGate(config.access); } catch (e) { console.error('외부 접속을 켜지 않았습니다.', e.message); }
  const sources = defaultSources(), app = createApp({ sources, covers, portfolio: existsSync(portfolio) ? portfolio : null, port, gate });
  app.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `${port} 포트를 이미 쓰고 있습니다. 앱이 켜져 있는지 확인하세요.` : e); process.exit(1); });
  // 저장소 설정을 고치고 다시 켰을 때 바로 보이도록 문서는 켤 때마다 읽는다
  app.listen(port, '127.0.0.1', () => { sources.docs.refresh(); sources.videos.refresh(); startClock(sources); console.log(`세컨 브레인: http://localhost:${port}`); if (gate) console.log(`외부 주소: https://${gate.host}`); });
}
