// 한 번의 적재: 새 테이크아웃 파일을 찾아 시청 기록을 넣고, 재생목록을 맞추고, 영상 정보를 채운다.
// 앱의 새로고침 단추, npm run youtube, 예약 작업이 모두 이 함수를 부른다.
import { existsSync } from 'node:fs';
import { open, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { dueAt, reason } from '../clock.mjs';
import { driveFiles, playlistVideos, videoDetails } from './google.mjs';
import { openHistory } from './history.mjs';
import { videoIds } from './summary.mjs';
import { parseHistory, readTakeout } from './takeout.mjs';

const CALLS = 100; // 한 번에 영상 5,000개까지만 읽는다. 나머지는 다음 실행이 이어서 읽는다
const HOUR = 3600_000;
const LOOSE = /^(watch-history|시청 기록).*\.json$/i;

export function youtubeConfig(config, root, env = process.env) {
  const at = p => p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : path.resolve(root, p);
  return { file: at('data/youtube.db'), folders: config.youtube.folders.map(at), keyFile: at(env.GOOGLE_KEY_FILE?.trim() || 'data/google-key.json'), apiKey: env.YOUTUBE_API_KEY?.trim() || '', playlists: config.youtube.playlists ?? [] };
}

async function localFiles(folder) {
  if (!existsSync(folder)) return [];
  const names = (await readdir(folder)).filter(n => /^takeout-.*\.zip$/i.test(n) || LOOSE.test(n.normalize('NFC')));
  return names.map(name => ({ name, folder }));
}

async function readLocal({ name, folder }, done) {
  const handle = await open(path.join(folder, name));
  try {
    const { size, mtimeMs } = await handle.stat(), file = { key: `pc:${name}:${size}:${Math.round(mtimeMs)}`, name, size, async read(start, length) { const b = Buffer.alloc(length); await handle.read(b, 0, length, start); return b; } };
    await done(file, async () => LOOSE.test(name.normalize('NFC')) ? parseHistory(await handle.readFile('utf8')) : readTakeout(file));
  } finally { await handle.close(); }
}

export async function collect({ file, folders, keyFile, apiKey, playlists = [], request = fetch, history = openHistory(file) }) {
  const result = { files: 0, added: 0, saved: 0, detailed: 0, error: null }, errors = [];
  const attempt = async fn => { try { await fn(); } catch (e) { errors.push(reason(e)); } };
  const take = async (source, parse) => {
    if (history.knows(source.key)) return;
    try { const { rows } = await parse(); result.added += history.add(source, rows); result.files++; }
    // 잠깐 끊긴 것은 다음에 다시 읽고, 내용이 잘못된 파일은 기록해 두고 다시 열지 않는다
    catch (e) { if (e.retry || e.cause || e.syscall || e.name === 'TimeoutError') throw e; history.reject(source, e.message); }
  };
  try {
    for (const folder of folders) await attempt(async () => { for (const f of await localFiles(folder)) await readLocal(f, take); });
    if (existsSync(keyFile)) await attempt(async () => { for (const f of await driveFiles(keyFile, request)) await take(f, () => readTakeout(f)); });
    history.lists(playlists);
    if (apiKey) for (const l of playlists) await attempt(async () => {
      const videos = await playlistVideos(l.id, apiKey, request);
      history.save(l.id, videos ?? [], videos ? null : '찾지 못했습니다. YouTube에서 공개 범위를 일부 공개로 바꿨는지 확인하세요.');
      result.saved += videos?.length ?? 0;
    });
    if (apiKey) await attempt(async () => {
      const ids = history.stale(CALLS * 50);
      for (let i = 0; i < ids.length; i += 50) { const some = ids.slice(i, i + 50), found = await videoDetails(some, apiKey, request); history.describe(some, found); result.detailed += found.length; }
    });
    result.error = [...new Set(errors)].join(' ') || null;
    history.log(result);
    return result;
  } finally { history.close(); }
}

// 앱이 쓰는 모양으로 감싼다. 예약 작업이 따로 넣은 것도 바로 보이게 볼 때마다 보관소를 살피되, 새로 적재했을 때만 다시 센다
export function youtubeSource(options) {
  let busy = null, failed = null, counted, last = null, tried = 0;
  const refresh = () => { tried = Date.now(); return busy ??= collect(options).then(() => { failed = null; }, e => { failed = e.message; }).finally(() => { busy = null; }); };
  const change = fn => { const h = openHistory(options.file); try { fn(h); } finally { h.close(); } counted = undefined; };
  const look = () => { const h = openHistory(options.file); try { const n = h.runs(); if (n !== counted) { last = h.summary(); counted = n; } return last; } finally { h.close(); } };
  // 읽을 재생목록이 있으면 한 시간마다 뒤에서 새로 읽는다
  const auto = !!(options.apiKey && options.playlists?.length);
  const due = data => dueAt({ at: data?.at, tried, maxAge: HOUR, failed: !!(failed ?? data?.run.error) });
  const keep = (data = look()) => { if (auto && !busy && Date.now() > due(data)) refresh(); };
  return {
    refresh, keep: () => keep(),
    act: { hide({ ids }) { ids = videoIds(ids); change(h => h.hide(ids)); }, unhide({ ids }) { ids = videoIds(ids); change(h => h.unhide(ids)); } },
    view() {
      let data = null, error = failed;
      try { data = look(); } catch (e) { error = '시청 기록 보관소를 열지 못했습니다. ' + e.message; }
      keep(data);
      return { data, busy: !!busy, error: error ?? data?.run.error ?? null, ready: true, drive: existsSync(options.keyFile), details: !!options.apiKey, next: auto ? new Date(due(data)).toISOString() : null };
    },
  };
}
