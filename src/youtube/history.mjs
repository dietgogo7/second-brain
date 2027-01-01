// 시청 기록 보관소. data/youtube.db 파일 하나에 둔다
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const KEEP_DAYS = 28; // YouTube API로 받은 정보는 30일 안에 새로 읽거나 지워야 한다

const day = iso => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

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
    CREATE TABLE IF NOT EXISTS saved (list TEXT NOT NULL REFERENCES lists(id), video TEXT NOT NULL REFERENCES videos(id), at TEXT NOT NULL, PRIMARY KEY (list, video)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS hidden (video TEXT PRIMARY KEY REFERENCES videos(id), at TEXT NOT NULL) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS sums (video TEXT PRIMARY KEY REFERENCES videos(id), asked TEXT, made TEXT, body TEXT, problem TEXT, memo TEXT NOT NULL DEFAULT '', changed TEXT NOT NULL) WITHOUT ROWID;`);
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
    // 지운 영상은 목록과 지도에서만 감춘다. 재생목록을 다시 읽어도 돌아오지 않고, 되돌리면 요약과 메모까지 그대로 나타난다
    hide: ids => all(() => { for (const id of ids) q('INSERT OR IGNORE INTO hidden (video, at) SELECT id, ? FROM videos WHERE id = ?').run(now(), id); q('UPDATE sums SET asked = NULL WHERE video IN (SELECT video FROM hidden)').run(); }),
    unhide: ids => all(() => { for (const id of ids) q('DELETE FROM hidden WHERE video = ?').run(id); }),
    // 요약. 다시 요약하는 동안에는 전에 만든 것을 보여 주고, 메모는 어떤 경우에도 지우지 않는다
    askSum: ids => all(() => { const at = now(); for (const id of ids) q('INSERT INTO sums (video, asked, changed) SELECT id, ?, ? FROM videos WHERE id = ? AND id NOT IN (SELECT video FROM hidden) ON CONFLICT(video) DO UPDATE SET asked = coalesce(sums.asked, excluded.asked), problem = NULL, changed = excluded.changed').run(at, at, id); }),
    // from 뒤에 처음 담은 영상 가운데 한 번도 차례에 넣지 않은 것만 넣는다. 취소했거나 실패한 것은 다시 넣지 않는다. 길이를 아직 모르면 다음에 넣는다
    askNew: from => Number(q(`INSERT INTO sums (video, asked, changed) SELECT s.video, ?1, ?1 FROM (SELECT video, min(at) at FROM saved GROUP BY video) s JOIN videos v ON v.id = s.video
      WHERE s.at >= ?2 AND v.checked IS NOT NULL AND v.gone = 0 AND s.video NOT IN (SELECT video FROM sums) AND s.video NOT IN (SELECT video FROM hidden)`).run(now(), from).changes),
    // 원본이 따로 없는 기록. 백업과 되살리기에 쓴다
    own: () => ({ sums: q("SELECT video, made, body, memo FROM sums WHERE body IS NOT NULL OR memo <> '' ORDER BY video").all(), hidden: q('SELECT video, at FROM hidden ORDER BY video').all() }),
    putBack: ({ sums, hidden }) => all(() => {
      let n = 0;
      for (const s of sums) {
        putVideo.run(s.video, '', '', '');
        n += Number(q(`INSERT INTO sums (video, made, body, memo, changed) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(video) DO UPDATE SET made = CASE WHEN body IS NULL THEN excluded.made ELSE made END, body = coalesce(body, excluded.body), memo = CASE WHEN memo = '' THEN excluded.memo ELSE memo END, changed = excluded.changed
          WHERE (body IS NULL AND excluded.body IS NOT NULL) OR (memo = '' AND excluded.memo <> '')`).run(s.video, s.made, s.body, s.memo, now()).changes);
      }
      for (const h of hidden) { putVideo.run(h.video, '', '', ''); n += Number(q('INSERT OR IGNORE INTO hidden (video, at) VALUES (?, ?)').run(h.video, h.at).changes); }
      return n;
    }),
    nextToSum: () => q('SELECT v.id, v.title, v.channel, v.about, v.seconds, v.gone FROM sums s JOIN videos v ON v.id = s.video WHERE s.asked IS NOT NULL ORDER BY s.asked, s.video LIMIT 1').get(),
    // 기다리는 사이에 취소한 것은 만들었어도 넣지 않는다
    summed: (id, body) => { q('UPDATE sums SET asked = NULL, made = ?1, body = ?2, problem = NULL, changed = ?1 WHERE video = ?3 AND asked IS NOT NULL').run(now(), JSON.stringify(body), id); },
    unsummed: (id, problem) => { q('UPDATE sums SET asked = NULL, problem = ?, changed = ? WHERE video = ?').run(problem, now(), id); },
    dropSum: (ids, made) => all(() => { for (const id of ids) q(`UPDATE sums SET asked = NULL, problem = NULL, ${made ? 'made = NULL, body = NULL, ' : ''}changed = ? WHERE video = ?`).run(now(), id); }),
    memo: (id, text) => { q('UPDATE sums SET memo = ? WHERE video = ?').run(text, id); },
    sumOf(id) { const r = q('SELECT body, made, memo FROM sums WHERE video = ? AND body IS NOT NULL').get(id); return r && { ...JSON.parse(r.body), made: r.made, memo: r.memo }; },
    sums() {
      const rows = q('SELECT s.video, s.asked, s.made, s.body, s.problem, s.changed, v.title, v.channel, v.seconds, v.gone, (SELECT min(at) FROM saved WHERE video = s.video) saved FROM sums s JOIN videos v ON v.id = s.video WHERE s.video NOT IN (SELECT video FROM hidden)').all();
      return {
        at: rows.reduce((a, r) => r.changed > a ? r.changed : a, ''),
        jobs: Object.fromEntries(rows.flatMap(r => r.asked ? [[r.video, { state: 'wait' }]] : r.problem ? [[r.video, { state: 'failed', problem: r.problem }]] : [])),
        notes: rows.filter(r => r.body).map(r => { const b = JSON.parse(r.body); return { id: 'yt-' + r.video, video: r.video, title: r.title || b.lines[0], channel: r.channel, seconds: r.seconds, gone: r.gone, gist: b.lines.join(' '), lines: b.lines, concepts: b.concepts, date: day(r.saved ?? r.made), area: '개인', type: '영상 요약', status: '', topics: [], projects: [] }; }),
      };
    },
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
        lists: q('SELECT id, name, problem, (SELECT count(*) FROM saved WHERE list = lists.id AND video NOT IN (SELECT video FROM hidden)) count FROM lists ORDER BY spot').all().map(r => ({ ...r })),
        saved: q('SELECT s.video id, s.list, s.at, v.title, v.channel, v.seconds, v.gone FROM saved s JOIN videos v ON v.id = s.video WHERE s.video NOT IN (SELECT video FROM hidden) ORDER BY s.at DESC, s.video').all().map(r => ({ ...r })),
        hidden: q('SELECT h.video id, h.at, v.title, v.channel, v.seconds, v.gone FROM hidden h JOIN videos v ON v.id = h.video WHERE h.video IN (SELECT video FROM saved) ORDER BY h.at DESC, h.video').all().map(r => ({ ...r })),
        files: q('SELECT name, read_at, rows, added, problem FROM files ORDER BY read_at DESC LIMIT 6').all().map(r => ({ ...r })),
      };
    },
  };
}
