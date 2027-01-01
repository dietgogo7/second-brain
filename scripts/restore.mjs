// 백업 파일에서 없어진 기록을 되살린다. 파일을 적지 않으면 가장 새 백업을 쓴다
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { backups, restore } from '../src/backup.mjs';
import { loadConfig } from '../src/config.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)), { backup } = loadConfig(root), last = backup && !process.argv[2] ? backups(backup.dir).at(-1) : null;
const from = process.argv[2] ?? (last && path.join(backup.dir, last));
if (!from) { console.error('백업 파일을 찾지 못했습니다. config.local.json의 backup.dir을 확인하거나 파일 위치를 적어 주세요.'); process.exit(1); }
const r = restore({ from, history: path.join(root, 'data/youtube.db'), entries: path.join(root, 'data/devlog.db') });
console.log(`${from}에서 영상 기록 ${r.videos}건, 경험 ${r.entries}건을 되살렸습니다.`);
