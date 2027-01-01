// 시청 기록 보관소. data/youtube.db 파일 하나에 둔다
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const KEEP_DAYS = 28; // YouTube API로 받은 정보는 30일 안에 새로 읽거나 지워야 한다

export function openHistory(file) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  // 앱과 예약 작업이 동시에 열어도 서로 기다리게 한다
  db.exec(`PRAGMA busy_timeout = 10000; PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS videos (id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', channel TEXT NOT NULL DEFAULT '', channel_url TEXT NOT NULL DEFAULT '', published TEXT, about TEXT, tags TEXT, category TEXT, seconds INTEGER, gone INTEGER NOT NULL DEFAULT 0, checked TEXT);
    CREATE TABLE IF NOT EXISTS watches (video TEXT NOT NULL REFERENCES videos(id), at TEXT NOT NULL, product TEXT NOT NULL, PRIMARY KEY (video, at)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS watches_at ON watches(at);
    CREATE TABLE IF NOT EXISTS files (key TEXT PRIMARY KEY, name TEXT NOT NULL, read_at TEXT NOT NULL, rows INTEGER NOT NULL DEFAULT 0, added INTEGER NOT NULL DEFAULT 0, problem TEXT);
    CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY, at TEXT NOT NULL, files INTEGER NOT NULL, added INTEGER NOT NULL, detailed INTEGER NOT NULL, error TEXT);
    CREATE TABLE IF NOT EXISTS lists (id TEXT PRIMARY KEY, name TEXT NOT NULL, spot INTEGER NOT NULL, problem TEXT);
    CREATE TABLE IF NOT EXISTS saved (list TEXT NOT NULL REFERENCES lists(id), video TEXT NOT NULL REFERENCES videos(id), at TEXT NOT NULL, PRIMARY KEY (list, video)) WITHOUT ROWID;`);
  const q = sql => db.prepare(sql), now = () => new Date().toISOString();
  const all = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const putVideo = q(`INSERT INTO videos (id, title, channel, channel_url) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET
    title = CASE WHEN videos.title = '' THEN excluded.title ELSE videos.title END, channel = CASE WHEN videos.channel = '' THEN excluded.channel ELSE videos.channel END, channel_url = CASE WHEN videos.channel_url = '' THEN excluded.channel_url ELSE videos.channel_url END`);
  const putWatch = q('INSERT OR IGNORE INTO watches (video, at, product) VALUES (?, ?, ?)');
  const putFile = q('INSERT OR REPLACE INTO files (key, name, read_at, rows, added, problem) VALUES (?, ?, ?, ?, ?, ?)');

  return {
    close: () => db.close(),
    knows: key => !!q('SELECT 1 FROM files WHERE key = ?').get(key),
    // 같은 기록을 두 번 넣어도 늘지 않는다. 파일 하나는 모두 들어가거나 하나도 들어가지 않는다
    add: (file, rows) => all(() => {
      let added = 0;
      for (const r of rows) { putVideo.run(r.video, r.title, r.channel, r.channelUrl); added += Number(putWatch.run(r.video, r.at, r.product).changes); }
      putFile.run(file.key, file.name, now(), rows.length, added, null);
      return added;
    }),
    reject: (file, problem) => { putFile.run(file.key, file.name, now(), 0, 0, problem); },
    // 재생목록은 YouTube에 있는 그대로 맞춘다. 목록에서 뺀 영상은 여기서도 빠진다
    lists: list => all(() => {
      const ids = JSON.stringify(list.map(l => l.id));
      q('DELETE FROM saved WHERE list NOT IN (SELECT value FROM json_each(?))').run(ids); q('DELETE FROM lists WHERE id NOT IN (SELECT value FROM json_each(?))').run(ids);
      list.forEach((l, i) => q('INSERT INTO lists (id, name, spot) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, spot = excluded.spot').run(l.id, l.name, i));
    }),
    save: (id, videos, problem = null) => all(() => {
      q('DELETE FROM saved WHERE list = ?').run(id); q('UPDATE lists SET problem = ? WHERE id = ?').run(problem, id);
      for (const v of videos) { putVideo.run(v.video, v.title, v.channel, ''); q('INSERT OR IGNORE INTO saved (list, video, at) VALUES (?, ?, ?)').run(id, v.video, v.at); }
    }),
    // 재생목록의 영상과 최근 1년에 본 영상만, 마지막에 본 것부터 채운다. 그보다 오래된 영상의 정보는 기한이 지나면 지운다
    stale(limit) {
      const old = new Date(Date.now() - KEEP_DAYS * 86400_000).toISOString(), year = new Date(Date.now() - 365 * 86400_000).toISOString(), seen = "SELECT video FROM watches WHERE product = 'youtube' AND at >= ?";
      q(`UPDATE videos SET published = NULL, about = NULL, tags = NULL, category = NULL, seconds = NULL, checked = NULL WHERE checked < ? AND id NOT IN (${seen}) AND id NOT IN (SELECT video FROM saved)`).run(old, year);
      return q(`SELECT v.id FROM (SELECT video, max(at) last FROM (SELECT video, at FROM watches WHERE product = 'youtube' AND at >= ? UNION ALL SELECT video, '9' FROM saved) GROUP BY video) w JOIN videos v ON v.id = w.video WHERE v.checked IS NULL OR v.checked < ? ORDER BY w.last DESC LIMIT ?`).all(year, old, limit).map(r => r.id);
    },
    describe: (ids, found) => all(() => {
      const at = now(), have = new Set(found.map(v => v.id));
      const put = q('UPDATE videos SET title = ?, channel = ?, published = ?, about = ?, tags = ?, category = ?, seconds = ?, gone = 0, checked = ? WHERE id = ?');
      for (const v of found) put.run(v.title, v.channel, v.published, v.about, v.tags, v.category, v.seconds, at, v.id);
      const drop = q('UPDATE videos SET published = NULL, about = NULL, tags = NULL, category = NULL, seconds = NULL, gone = 1, checked = ? WHERE id = ?');
      for (const id of ids) if (!have.has(id)) drop.run(at, id);
    }),
    log: ({ files, added, detailed, error }) => { q('INSERT INTO runs (at, files, added, detailed, error) VALUES (?, ?, ?, ?, ?)').run(now(), files, added, detailed, error); },
    runs: () => q('SELECT max(id) n FROM runs').get().n,
    summary(recent = 300) {
      const run = q('SELECT at, files, added, detailed, error FROM runs ORDER BY id DESC LIMIT 1').get();
      if (!run) return null;
      const since = new Date(Date.now() - 90 * 86400_000).toISOString();
      return {
        at: run.at, run: { ...run },
        total: { ...q("SELECT count(*) watches, count(DISTINCT video) videos, min(at) first, max(at) last FROM watches WHERE product = 'youtube'").get(), detailed: q('SELECT count(*) n FROM videos WHERE seconds IS NOT NULL').get().n },
        recent: q("SELECT w.video id, w.at, v.title, v.channel, v.seconds, v.gone FROM watches w JOIN videos v ON v.id = w.video WHERE w.product = 'youtube' ORDER BY w.at DESC LIMIT ?").all(recent).map(r => ({ ...r })),
        channels: q("SELECT v.channel name, count(*) count FROM watches w JOIN videos v ON v.id = w.video WHERE w.product = 'youtube' AND v.channel <> '' AND w.at >= ? GROUP BY v.channel ORDER BY count DESC, name LIMIT 10").all(since).map(r => ({ ...r })),
        lists: q('SELECT id, name, problem, (SELECT count(*) FROM saved WHERE list = lists.id) count FROM lists ORDER BY spot').all().map(r => ({ ...r })),
        saved: q('SELECT s.video id, s.list, s.at, v.title, v.channel, v.seconds, v.gone FROM saved s JOIN videos v ON v.id = s.video ORDER BY s.at DESC, s.video').all().map(r => ({ ...r })),
        files: q('SELECT name, read_at, rows, added, problem FROM files ORDER BY read_at DESC LIMIT 6').all().map(r => ({ ...r })),
      };
    },
  };
}
