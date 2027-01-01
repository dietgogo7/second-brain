// 시청 기록을 한 번 적재한다. 예약 작업이 주기적으로 부르고, 나중에 서버로 옮기면 cron이 부른다
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config.mjs';
import { collect, youtubeConfig } from '../src/youtube/collect.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)), env = path.join(root, '.env');
if (existsSync(env)) process.loadEnvFile(env);
const options = youtubeConfig(loadConfig(root), root), r = await collect(options);
console.log(`새 파일 ${r.files}개, 새 시청 기록 ${r.added}건, 재생목록 영상 ${r.saved}개, 영상 정보 ${r.detailed}건`);
if (!existsSync(options.keyFile)) console.log('Drive 연결 전입니다. 이 PC의 폴더만 살폈습니다.');
if (!options.apiKey) console.log('YOUTUBE_API_KEY가 없어 재생목록과 영상 정보는 읽지 않았습니다.');
if (r.error) { console.error(r.error); process.exitCode = 1; }
