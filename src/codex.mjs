// Codex CLI로 정해진 모양의 답을 받는다. 계정은 적은 순서대로 쓰고, 사용 한도를 다 썼을 때만 다음 계정으로 넘어간다
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const REST = 30 * 60_000, LATE = 4 * 60_000, windows = process.platform === 'win32';
// 받은 글에 섞인 지시를 따르더라도 할 수 있는 일이 없게, 도구와 인터넷을 끄고 빈 폴더에서 읽기 전용으로 부른다
const OFF = ['shell_tool', 'unified_exec', 'apps', 'browser_use', 'browser_use_external', 'computer_use', 'in_app_browser', 'image_generation', 'view_image'];
const FLAGS = ['exec', '--ephemeral', '-s', 'read-only', '--skip-git-repo-check', '--ignore-user-config', '--ignore-rules', ...OFF.flatMap(f => ['--disable', f]), '-c', 'web_search=disabled', '-c', 'approval_policy=never', '-c', 'model_reasoning_effort=low', '--color', 'never', '--output-schema', 'shape.json', '-o', 'answer.json', '-'];

export function runCodex(prompt, schema, home) {
  return new Promise((resolve, reject) => {
    (async () => {
      const cwd = await mkdtemp(path.join(os.tmpdir(), 'brain-codex-')), clean = () => rm(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
      await writeFile(path.join(cwd, 'shape.json'), JSON.stringify(schema));
      // Windows의 codex는 .cmd라서 셸을 거친다. 인자는 모두 위의 고정된 낱말이고, 글은 표준 입력으로만 넘긴다
      const child = windows ? spawn(['codex', ...FLAGS].join(' '), { cwd, shell: true, windowsHide: true, env: { ...process.env, ...(home && { CODEX_HOME: home }) } }) : spawn('codex', FLAGS, { cwd, env: { ...process.env, ...(home && { CODEX_HOME: home }) } });
      let log = '', late = false;
      const timer = setTimeout(() => { late = true; if (windows) spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true }); else child.kill(); }, LATE);
      for (const s of [child.stdout, child.stderr]) { s.setEncoding('utf8'); s.on('data', t => { log = (log + t).slice(-20_000); }); }
      child.stdin.on('error', () => {}); child.stdin.end(prompt);
      child.on('error', e => { clearTimeout(timer); clean(); reject(e); });
      child.on('close', async code => {
        clearTimeout(timer);
        const answer = await readFile(path.join(cwd, 'answer.json'), 'utf8').catch(() => ''); await clean();
        resolve({ ok: code === 0 && !!answer, answer, late, log });
      });
    })().catch(reject);
  });
}

// stop이 붙은 오류는 이 영상만의 문제가 아니므로 대기열을 멈춘다
const stop = text => Object.assign(new Error(text), { stop: true });

export function codexAsk({ accounts = [], run = runCodex, notify = () => {} } = {}) {
  const list = accounts.length ? accounts : [{ name: 'Codex 계정' }], resting = new Map();
  return async (prompt, schema) => {
    for (const [i, a] of list.entries()) {
      if (Date.now() < (resting.get(a) ?? 0)) continue;
      const r = await run(prompt, schema, a.home && (a.home.startsWith('~') ? path.join(os.homedir(), a.home.slice(1)) : a.home));
      if (r.ok) { if (i === 0) notify(null); return JSON.parse(r.answer); }
      if (/usage limit|rate limit reached|quota exceeded/i.test(r.log)) {
        resting.set(a, Date.now() + REST);
        if (list[i + 1]) notify(`${a.name} 한도를 다 써서 ${list[i + 1].name}으로 전환합니다.`);
        continue;
      }
      if (/not logged in|unauthorized|401|token.*(expired|revoked)|sign in again/i.test(r.log)) throw stop(`${a.name}의 Codex 로그인이 풀렸습니다. 다시 로그인한 뒤 이어서 요약하세요.`);
      if (/is not recognized|command not found|ENOENT/i.test(r.log)) throw stop('Codex CLI를 찾지 못했습니다. 설치했는지 확인하세요.');
      throw new Error(r.late ? 'Codex가 제때 답하지 않았습니다.' : 'Codex가 요약을 끝내지 못했습니다.');
    }
    throw stop('Codex 사용 한도를 다 썼습니다. 한도가 풀린 뒤 이어서 요약하세요.');
  };
}
