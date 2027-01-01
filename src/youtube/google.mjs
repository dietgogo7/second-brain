// Google에 보내는 읽기 요청 두 가지: 공유받은 Drive 폴더의 테이크아웃 파일, 영상 정보
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const part = v => Buffer.from(JSON.stringify(v)).toString('base64url');
const ask = (request, url, options = {}) => request(url, { signal: AbortSignal.timeout(60_000), ...options });

async function token(keyFile, request) {
  let key;
  try { key = JSON.parse(readFileSync(keyFile, 'utf8')); } catch { throw new Error('서비스 계정 키 파일을 읽지 못했습니다. 내려받은 JSON 파일을 그대로 넣었는지 확인하세요.'); }
  if (key.type !== 'service_account') throw new Error('서비스 계정 키가 아닙니다. 서비스 계정의 키 탭에서 만든 JSON 파일이 필요합니다.');
  const now = Math.floor(Date.now() / 1000), aud = 'https://oauth2.googleapis.com/token';
  const body = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/drive.readonly', aud, iat: now, exp: now + 3600 })}`;
  const r = await ask(request, aud, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${body}.${createSign('RSA-SHA256').update(body).sign(key.private_key, 'base64url')}` }) });
  if (!r.ok) throw new Error('Google이 서비스 계정 키를 받아 주지 않았습니다. 키를 지웠거나 PC 시계가 틀어졌는지 확인하세요.');
  return (await r.json()).access_token;
}

// 서비스 계정은 사용자가 공유한 폴더만 볼 수 있다
export async function driveFiles(keyFile, request = fetch) {
  const headers = { Authorization: `Bearer ${await token(keyFile, request)}` }, api = 'https://www.googleapis.com/drive/v3/files', files = [];
  let next = '';
  do {
    const q = new URLSearchParams({ q: "name contains 'takeout' and trashed = false", fields: 'nextPageToken,files(id,name,size)', orderBy: 'createdTime', pageSize: '100', ...(next && { pageToken: next }) });
    const r = await ask(request, `${api}?${q}`, { headers });
    if (!r.ok) throw new Error(r.status === 403 ? 'Drive를 읽지 못했습니다. Google Cloud에서 Google Drive API를 켰는지 확인하세요.' : `Drive가 ${r.status}로 답했습니다.`);
    const page = await r.json();
    files.push(...page.files); next = page.nextPageToken;
  } while (next);
  return files.filter(f => /^takeout-.*\.zip$/i.test(f.name)).map(f => ({
    key: 'drive:' + f.id, name: f.name, size: Number(f.size),
    async read(start, length) {
      if (!length) return Buffer.alloc(0);
      const r = await ask(request, `${api}/${f.id}?alt=media`, { headers: { ...headers, Range: `bytes=${start}-${start + length - 1}` } });
      if (r.status !== 206) throw Object.assign(new Error(`Drive 파일을 받지 못했습니다(${r.status}).`), { retry: true });
      return Buffer.from(await r.arrayBuffer());
    },
  }));
}

export const seconds = s => { const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(s ?? ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : null; };

// 영상 50개까지의 정보를 한 번에 읽는다. 하루 기본 한도 10,000 가운데 1을 쓴다
export async function videoDetails(ids, key, request = fetch) {
  const q = new URLSearchParams({ part: 'snippet,contentDetails', id: ids.join(), maxResults: '50', fields: 'items(id,snippet(title,channelTitle,publishedAt,description,tags,categoryId),contentDetails/duration)' });
  const r = await ask(request, `https://www.googleapis.com/youtube/v3/videos?${q}`, { headers: { 'X-Goog-Api-Key': key } });
  if (!r.ok) throw await refusal(r);
  return ((await r.json()).items ?? []).map(({ id, snippet: s, contentDetails: c }) => ({ id, title: s.title, channel: s.channelTitle, published: s.publishedAt, about: s.description ?? '', tags: JSON.stringify(s.tags ?? []), category: s.categoryId ?? '', seconds: seconds(c?.duration) }));
}

async function refusal(r) {
  const why = (await r.json().catch(() => null))?.error?.errors?.[0]?.reason;
  return new Error(/quota/i.test(why) ? '오늘 쓸 수 있는 YouTube API 한도를 다 썼습니다. 내일 이어서 읽습니다.' : [400, 403].includes(r.status) ? 'YouTube API 키를 쓸 수 없습니다. 키 값과 YouTube Data API v3 사용 설정, 키 제한을 확인하세요.' : `YouTube가 ${r.status}로 답했습니다.`);
}

// 공개나 일부 공개인 재생목록의 영상과 담은 시각. 비공개 목록은 키만으로 읽을 수 없고 null을 돌려준다. 50개마다 한도 1을 쓴다
export async function playlistVideos(id, key, request = fetch) {
  const list = [];
  let next = '';
  do {
    const q = new URLSearchParams({ part: 'snippet,contentDetails', playlistId: id, maxResults: '50', fields: 'nextPageToken,items(snippet(title,publishedAt,videoOwnerChannelTitle),contentDetails/videoId)', ...(next && { pageToken: next }) });
    const r = await ask(request, `https://www.googleapis.com/youtube/v3/playlistItems?${q}`, { headers: { 'X-Goog-Api-Key': key } });
    if (r.status === 404) return null;
    if (!r.ok) throw await refusal(r);
    const page = await r.json();
    // 지워졌거나 비공개가 된 영상은 채널이 없고 제목 자리에 안내 문구가 온다
    for (const { snippet: s, contentDetails: c } of page.items ?? []) list.push({ video: c.videoId, at: s.publishedAt, title: s.videoOwnerChannelTitle ? s.title : '', channel: s.videoOwnerChannelTitle ?? '' });
    next = page.nextPageToken;
  } while (next);
  return list;
}
