import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

// 개발본부가 내주는 읽기 전용 브리핑(scripts/brief.mjs --json)으로 읽는다. 작업 엔진의 API는 운영자 키가 필요해 쓰지 않는다.
const run = promisify(execFile);
const tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim();

// 긴 문장을 목록에 쓸 짧은 제목과 나머지 설명으로 나눈다
export function headline(value) {
  const s = tidy(value), m = /^(.{4,60}?)(?:[.:]\s+)(.+)$/.exec(s);
  // 괄호를 연 채로 끊겼으면 괄호를 뗀다
  if (m?.[1].endsWith(' (')) return { title: m[1].slice(0, -2), detail: m[2].replace(/\)$/, '') };
  return m ? { title: m[1], detail: m[2] } : { title: s.replace(/\.$/, ''), detail: '' };
}

export function shape(brief, extra, studioUrl, teams = []) {
  const item = (kind, x) => {
    const { title, detail } = headline(x.text), href = x.href ?? `#/${brief.game}/roadmap`;
    return { key: createHash('sha1').update(`${brief.game}|${kind}|${x.id ?? ''}|${x.text}`).digest('hex').slice(0, 10), project: brief.game, kind, title, detail, why: tidy(x.why ?? x.note), source: [x.id, x.group ?? x.kind].filter(Boolean).join(' '), prompt: x.prompt, url: `${studioUrl}/${href}` };
  };
  const ms = brief.milestone, gate = brief.gate ?? [];
  // 마일스톤에 할 일이 없으면 다음 단계로 가는 조건으로 진행을 센다
  const goal = ms?.total ? { name: ms.name, done: ms.done, total: ms.total, unit: '할 일' } : { name: ms?.name ?? '', done: gate.filter(g => g.done).length, total: gate.length, unit: '단계 조건' };
  return {
    id: brief.game, name: extra.name, line: extra.line, topics: extra.topics, stage: tidy(brief.phase).replace(/^\d+\.\s*/, ''), updated: brief.updated, goal,
    decisions: (brief.inbox ?? []).map(x => item('결정', x)),
    next: [...(brief.todo ?? []).filter(x => x.kind !== '결정'), ...(brief.roadmapTodo ?? [])].slice(0, 6).map(x => item('할 일', x)),
    bugs: (brief.bugs ?? []).length, teams,
  };
}

export async function readStudio(config, root) {
  const dir = path.resolve(root, config.studio), projects = [];
  // 한 번에 하나씩 읽어 PC에 부담을 덜 준다
  for (const extra of config.projects) {
    const { stdout } = await run(process.execPath, [path.join(dir, 'scripts', 'brief.mjs'), extra.id, '--json'], { cwd: dir, maxBuffer: 32 * 1024 * 1024, timeout: 120_000, windowsHide: true });
    let teams = [];
    try { teams = (JSON.parse(readFileSync(path.join(dir, 'server', 'projects', `${extra.id}.json`), 'utf8')).teams ?? []).map(([id, name, agent]) => ({ id, name, agent })); } catch {}
    projects.push(shape(JSON.parse(stdout), extra, config.studioUrl, teams));
  }
  return { projects };
}

export function coverPaths(config, root) {
  const file = path.resolve(root, config.studio, 'projects.json'), { projects } = JSON.parse(readFileSync(file, 'utf8'));
  return Object.fromEntries(config.projects.filter(p => projects[p.id]).map(p => [p.id, path.join(path.resolve(path.dirname(file), projects[p.id].repo), p.cover)]));
}
