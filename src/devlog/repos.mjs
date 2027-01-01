// 이 PC의 저장소에서 언제 시작했고 달마다 얼마나 일했는지, 어떤 기술의 흔적이 있는지 읽는다
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

export async function readRepos(list, root) {
  const repos = [], missing = [];
  for (const r of list) {
    const git = async (...args) => (await run('git', ['-C', path.resolve(root, r.dir), ...args], { maxBuffer: 64 << 20, windowsHide: true })).stdout;
    try {
      const files = (await git('ls-files')).split('\n').filter(Boolean), days = (await git('log', '--format=%ad', '--date=short')).split('\n').filter(Boolean).sort(), ext = {}, months = {};
      for (const f of files) { const m = /(\.test)?\.[a-z0-9]+$/i.exec(f); if (m) ext[m[0].toLowerCase()] = (ext[m[0].toLowerCase()] ?? 0) + 1; }
      days.forEach(d => months[d.slice(0, 7)] = (months[d.slice(0, 7)] ?? 0) + 1);
      const needs = [];
      for (const f of files.filter(f => /^(?:[^/]+\/)?package\.json$/.test(f))) { const p = JSON.parse(await git('show', 'HEAD:' + f)); needs.push(...Object.keys({ ...p.dependencies, ...p.devDependencies })); }
      const remote = /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\s*$/.exec(await git('remote', 'get-url', 'origin').catch(() => ''));
      // 한두 개뿐인 파일은 주로 쓴 기술로 보지 않는다
      repos.push({ id: r.id, name: r.name, area: r.area ?? '개인', url: remote ? 'https://github.com/' + remote[1] : '', first: days[0] ?? '', last: days.at(-1) ?? '', months, traces: [...new Set(needs), ...Object.keys(ext).filter(e => ext[e] > 2)].join(' ') });
    } catch { missing.push(r.name); }
  }
  return { repos, missing };
}
