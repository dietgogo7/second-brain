// Google 테이크아웃 압축 파일에서 YouTube 시청 기록만 꺼낸다.
// 압축 파일 전체를 읽지 않고 필요한 자리만 read(시작, 길이)로 읽는다. PC의 파일과 Drive의 파일을 같은 방법으로 다룬다.
import { promisify } from 'node:util';
import { inflateRaw } from 'node:zlib';

const inflate = promisify(inflateRaw), MAX = 300 * 1024 * 1024;

export async function zipEntries({ size, read }) {
  const from = Math.max(0, size - 65_557), tail = await read(from, size - from), end = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error('압축 파일이 아니거나 덜 받은 파일입니다.');
  const count = tail.readUInt16LE(end + 10), length = tail.readUInt32LE(end + 12), start = tail.readUInt32LE(end + 16);
  if (count === 0xffff || start === 0xffffffff) throw new Error('압축 파일이 너무 큽니다. 테이크아웃에서 YouTube 기록만 골라 다시 내보내세요.');
  const dir = await read(start, length), entries = [];
  for (let at = 0, i = 0; i < count; i++) {
    if (dir.readUInt32LE(at) !== 0x02014b50) throw new Error('압축 파일의 목록을 읽지 못했습니다.');
    const name = dir.readUInt16LE(at + 28), skip = dir.readUInt16LE(at + 30) + dir.readUInt16LE(at + 32);
    entries.push({ name: dir.toString('utf8', at + 46, at + 46 + name).normalize('NFC'), method: dir.readUInt16LE(at + 10), packed: dir.readUInt32LE(at + 20), size: dir.readUInt32LE(at + 24), at: dir.readUInt32LE(at + 42) });
    at += 46 + name + skip;
  }
  return entries;
}

async function open({ read }, entry) {
  if (entry.size > MAX) throw new Error('시청 기록 파일이 너무 큽니다.');
  const head = await read(entry.at, 30), data = await read(entry.at + 30 + head.readUInt16LE(26) + head.readUInt16LE(28), entry.packed);
  if (entry.method === 0) return data;
  if (entry.method === 8) return inflate(data, { maxOutputLength: MAX });
  throw new Error('읽을 수 없는 방식으로 압축된 파일입니다.');
}

const VIDEO = /^https:\/\/(www|m|music)\.youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/)([\w-]{11})/;
// "제목 을(를) 시청했습니다." 또는 "Watched 제목"에서 제목만 남긴다. 지워진 영상은 제목 자리에 주소가 들어 있다
const title = s => { const t = String(s ?? '').replace(/^Watched\s+/, '').replace(/\s*을\(를\)\s*시청했습니다\.?\s*$/, '').trim(); return /^https?:\/\//.test(t) ? '' : t; };
const isAd = x => (x.details ?? []).some(d => /Google Ads|Google 광고/.test(d?.name ?? ''));

// 시청 기록 JSON을 { rows, ads, skipped }로 바꾼다. 검색 기록이나 게시물처럼 영상이 아닌 줄은 세지 않고 넘긴다
export function parseHistory(text) {
  let list;
  try { list = JSON.parse(text); } catch { throw new Error('시청 기록 파일이 깨졌습니다.'); }
  const out = { rows: [], ads: 0, skipped: 0 };
  for (const x of Array.isArray(list) ? list : []) {
    const m = VIDEO.exec(x?.titleUrl ?? '');
    if (!m) continue;
    if (isAd(x)) { out.ads++; continue; }
    const at = new Date(x.time);
    if (Number.isNaN(+at)) { out.skipped++; continue; }
    out.rows.push({ video: m[2], at: at.toISOString().slice(0, 19) + 'Z', product: m[1] === 'music' ? 'music' : 'youtube', title: title(x.title), channel: x.subtitles?.[0]?.name ?? '', channelUrl: x.subtitles?.[0]?.url ?? '' });
  }
  return out;
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', emsp: ' ' };
const plain = s => s.replace(/<[^>]*>/g, '').replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, d, h, n) => d || h ? String.fromCodePoint(d ? +d : parseInt(h, 16)) : NAMED[n] ?? all).trim();
const ZONE = { KST: 9, UTC: 0, GMT: 0 };
// "2027. 1. 1. 오후 2:02:11 KST" 또는 "Jan 1, 2027, 2:02:11 PM KST"
function when(s) {
  const k = /(\d{4})\.\s*(\d+)\.\s*(\d+)\.\s*(오전|오후)\s*(\d+):(\d+):(\d+)\s*([A-Z]+)/.exec(s), e = k ? null : /([A-Z][a-z]{2} \d+, \d{4}),\s*(\d+):(\d+):(\d+)\s*(AM|PM)\s*([A-Z]+)/.exec(s);
  if (!k && !e) return NaN;
  const [h, m, sec, late, zone] = k ? [k[5], k[6], k[7], k[4] === '오후', k[8]] : [e[2], e[3], e[4], e[5] === 'PM', e[6]], day = k ? Date.UTC(k[1], k[2] - 1, k[3]) : Date.parse(e[1] + ' UTC');
  return zone in ZONE ? day + ((h % 12 + (late ? 12 : 0) - ZONE[zone]) * 3600 + m * 60 + +sec) * 1000 : NaN;
}

// 형식을 바꾸지 않고 내보낸 HTML 기록. 수백 MB까지 커지므로 한 칸씩만 글자로 바꿔 읽는다
export function parseHtml(data) {
  const out = { rows: [], ads: 0, skipped: 0 }, mark = Buffer.from('<div class="outer-cell');
  for (let at = data.indexOf(mark), next; at >= 0; at = next) {
    next = data.indexOf(mark, at + mark.length);
    const cell = data.toString('utf8', at, next < 0 ? data.length : next), body = /<div class="content-cell[^"]*body-1">([\s\S]*?)<\/div>/.exec(cell)?.[1] ?? '';
    const [video, channel] = [...body.matchAll(/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => ({ url: plain(m[1]), text: plain(m[2]) })), m = VIDEO.exec(video?.url ?? '');
    if (!m) continue;
    if (/Google 광고|Google Ads/.test(cell.slice(cell.lastIndexOf('<div class="content-cell')))) { out.ads++; continue; }
    const time = when(plain(body.split('<br>').filter(Boolean).at(-1)));
    if (Number.isNaN(time)) { out.skipped++; continue; }
    const mine = /\/(channel|user|@)/.test(channel?.url ?? '') ? channel : null;
    out.rows.push({ video: m[2], at: new Date(time).toISOString().slice(0, 19) + 'Z', product: m[1] === 'music' ? 'music' : 'youtube', title: title(video.text), channel: mine?.text ?? '', channelUrl: mine?.url ?? '' });
  }
  return out;
}

export async function readTakeout(file) {
  const entries = await zipEntries(file), mine = entries.filter(e => /youtube/i.test(e.name));
  const total = { rows: [], ads: 0, skipped: 0 };
  const take = part => { for (const r of part.rows) total.rows.push(r); total.ads += part.ads; total.skipped += part.skipped; };
  for (const e of mine.filter(e => e.name.endsWith('.json'))) take(parseHistory((await open(file, e)).toString('utf8')));
  if (!total.rows.length) for (const e of mine.filter(e => /(watch-history|시청 기록)\.html$/i.test(e.name))) take(parseHtml(await open(file, e)));
  if (!total.rows.length && total.skipped) throw new Error('시청 기록의 날짜를 읽지 못했습니다. 테이크아웃에서 형식을 JSON으로 바꿔 다시 내보내세요.');
  if (!total.rows.length) throw new Error('이 파일에는 YouTube 시청 기록이 없습니다.');
  return total;
}
