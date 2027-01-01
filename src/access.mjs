// 외부 주소로 들어온 요청이 Cloudflare Access 로그인을 거쳤는지 확인하고, 누구인지 정한다.
// Access 설정이 빠지거나 풀려도 로그인하지 않은 요청이 들어오지 못하게 앱에서 한 번 더 본다
import { createPublicKey, verify } from 'node:crypto';

const HOUR = 3600_000, MINUTE = 60_000, mail = s => String(s ?? '').trim().toLowerCase();
const open = part => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

// 로그인 없이 열 수 있는 곳. 앱 본체와 API는 넣지 않는다
const OPEN = ['portfolio'];

// access: { host, team, aud, owners, open }. open에는 로그인 없이 열 곳을 적고, 없으면 모두 막는다. 적지 않았으면 외부 접속을 쓰지 않고, 일부만 적었으면 켜지 않고 알린다
export function accessGate(access, { request = fetch, now = Date.now } = {}) {
  if (!access) return null;
  const host = mail(access.host), team = mail(access.team), aud = String(access.aud ?? '').trim(), owners = new Set((access.owners ?? []).map(mail).filter(Boolean));
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || !/^[a-z0-9-]+$/.test(team) || !aud || !owners.size) throw new Error('config.local.json의 access에 host, team, aud, owners를 모두 적어 주세요.');
  const free = new Set(access.open ?? []);
  for (const x of free) if (!OPEN.includes(x)) throw new Error(`config.local.json의 access.open에는 ${OPEN.join(', ')}만 적을 수 있습니다.`);
  const issuer = `https://${team}.cloudflareaccess.com`;
  let keys = new Map(), read = 0, tried = 0, busy = null;
  const load = () => busy ??= (async () => {
    tried = now();
    const r = await request(issuer + '/cdn-cgi/access/certs', { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`Access 공개 키를 읽지 못했습니다(${r.status}).`);
    keys = new Map((await r.json()).keys.filter(k => k.kty === 'RSA').map(k => [k.kid, createPublicKey({ key: k, format: 'jwk' })])); read = now();
  })().finally(() => { busy = null; });
  // 키는 주기적으로 바뀐다. 모르는 키를 단 요청이 몰려도 1분에 한 번만 새로 읽는다
  async function keyOf(kid) {
    if (busy || ((!keys.has(kid) || now() - read > HOUR) && now() - tried > MINUTE)) await load().catch(e => console.error(e.message));
    return keys.get(kid);
  }
  return {
    host,
    open: name => free.has(name),
    // 로그인한 사람이면 { email, owner }, 아니면 null
    async who(token) {
      try {
        const parts = String(token ?? '').split('.');
        if (parts.length !== 3) return null;
        const head = open(parts[0]), body = open(parts[1]), at = now() / 1000;
        if (head.alg !== 'RS256' || typeof head.kid !== 'string') return null;
        const key = await keyOf(head.kid);
        if (!key || !verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, Buffer.from(parts[2], 'base64url'))) return null;
        if (body.iss !== issuer || ![body.aud].flat().includes(aud) || !(body.exp > at) || body.nbf > at + 60) return null;
        const email = mail(body.email);
        return email ? { email, owner: owners.has(email) } : null;
      } catch { return null; }
    },
  };
}
