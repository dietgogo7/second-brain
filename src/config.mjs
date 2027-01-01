// 설정을 읽는다. 공개하지 않을 저장소와 재생목록은 git에서 제외한 config.local.json에 적는다
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const read = file => JSON.parse(readFileSync(file, 'utf8'));

export function loadConfig(root) {
  const config = read(path.join(root, 'config.json')), local = path.join(root, 'config.local.json'), mine = existsSync(local) ? read(local) : {};
  config.docs.push(...mine.docs ?? []);
  config.youtube.playlists = [...config.youtube.playlists ?? [], ...mine.youtube?.playlists ?? []];
  config.repos = [...config.repos ?? [], ...mine.repos ?? []];
  config.codex = mine.codex ?? {};
  config.backup = mine.backup ?? null;
  config.access = mine.access ?? null;
  // 이 PC에만 적은 저장소는 외부 손님에게 보내지 않는다
  config.hidden = { docs: (mine.docs ?? []).map(d => d.name), repos: (mine.repos ?? []).map(r => r.id) };
  return config;
}
