// 이 PC에 있는 저장소의 결정 문서와 프로젝트 소개를 읽는다. 문서를 고치지 않는다.
// 사람이 작업하는 저장소는 건드리지 않고, pull을 켠 앱 전용 사본만 읽기 전에 새로 받는다.
import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

const plain = s => s.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();

// 마크다운을 화면이 그릴 덩어리로 나눈다. { title, head, sections: [{ name, blocks }] }
// 덩어리: { p } 문단, { li, n, in } 목록, { h } 작은 제목, { code }, { table }
export function parse(text) {
  const s = text.replace(/^\uFEFF/, '').replace(/\r/g, ''), front = /^---\n([\s\S]*?)\n---\n/.exec(s), head = {};
  for (const line of front?.[1].split('\n') ?? []) { const m = /^(\w+):\s*(.+)$/.exec(line); if (m) head[m[1]] = m[2].trim(); }
  const sections = [{ name: '', blocks: [] }];
  let title = '', open = null, code = null;
  const put = b => { sections.at(-1).blocks.push(b); return b; };
  for (const line of s.slice(front?.[0].length ?? 0).split('\n')) {
    if (/^\s*```/.test(line)) { if (code) { put({ code: code.join('\n') }); code = null; } else code = []; open = null; continue; }
    if (code) { code.push(line); continue; }
    let m;
    if (!line.trim() || /^\s*(-{3,}|\*{3,})\s*$/.test(line)) open = null;
    else if ((m = /^# (.+)/.exec(line)) && !title) title = plain(m[1]);
    else if ((m = /^##? (.+)/.exec(line))) { sections.push({ name: plain(m[1]), blocks: [] }); open = null; }
    else if ((m = /^#{3,} (.+)/.exec(line))) { put({ h: plain(m[1]) }); open = null; }
    else if (/^\s*\|/.test(line)) {
      const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(plain);
      if (cells.every(c => /^:?-+:?$/.test(c))) continue;
      if (open?.table) open.table.push(cells); else open = put({ table: [cells] });
    }
    else if ((m = /^(\s*)(?:[-*]|(\d+)\.) (.+)/.exec(line))) open = put({ li: plain(m[3]), ...(m[2] && { n: +m[2] }), ...(m[1].length > 1 && { in: true }) });
    else {
      const t = plain(line.replace(/^\s*> ?/, ''));
      if (!t) continue;
      if (open?.li) open.li += ' ' + t; else if (open?.p) open.p += ' ' + t; else open = put({ p: t });
    }
  }
  if (code) put({ code: code.join('\n') });
  return { title, head, sections: sections.filter(x => x.blocks.length) };
}

// 저장소의 원격 주소로 GitHub 링크를 만든다
function web(dir) {
  for (let at = dir; path.dirname(at) !== at; at = path.dirname(at)) {
    if (!existsSync(path.join(at, '.git'))) continue;
    try {
      const m = /url = (?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?\s*$/m.exec(readFileSync(path.join(at, '.git', 'config'), 'utf8'));
      return m ? name => `https://github.com/${m[1]}/blob/HEAD/${path.relative(at, path.join(dir, name)).split(path.sep).map(encodeURIComponent).join('/')}` : () => '';
    } catch { return () => ''; }
  }
  return () => '';
}

const slugs = s => (/^\[(.*)\]$/.exec(s ?? '')?.[1] ?? '').split(',').map(x => x.trim()).filter(Boolean);
const gistOf = section => { const b = section?.blocks.find(x => x.p || x.li); return (b?.p ?? b?.li ?? '').replace(/^한 줄 요약:\s*/, ''); };

// dir은 결정 문서 폴더. cards가 있으면 프로젝트마다 소개 문서가 하나씩 있는 폴더이고, 결정은 머리 정보의 projects로 프로젝트에 잇는다
export function readDocs(list, root) {
  const notes = [], missing = [], projects = [];
  for (const d of list) {
    const dir = path.resolve(root, d.dir), add = (base, name, more) => {
      const doc = parse(readFileSync(path.join(base, name), 'utf8'));
      notes.push({ git: true, url: web(base)(name), area: d.area ?? '개인', topics: [], concept: d.concept, repo: d.name, ...more(doc), sections: doc.sections });
    };
    if (!existsSync(dir)) { missing.push(d.name); continue; }
    const found = new Map(d.cards ? [] : [[d.id, { id: d.id, name: d.name }]]), project = slug => { const id = `${d.id}.${slug}`; if (!found.has(id)) found.set(id, { id, name: slug }); return id; };
    const cards = d.cards && path.resolve(root, d.cards);
    for (const name of cards && existsSync(cards) ? readdirSync(cards).filter(n => n.endsWith('.md') && !/^readme/i.test(n)).sort() : []) add(cards, name, ({ title, head, sections }) => {
      const slug = name.replace(/\..*$/, ''), id = project(slug);
      if (name === slug + '.md') Object.assign(found.get(id), { name: title || slug, card: true });
      return { id: `${d.id}-card-${name.slice(0, -3)}`, card: true, title: title || slug, gist: gistOf(sections[0]), type: '프로젝트 소개', status: head.status ?? '', date: head.updated_at?.slice(0, 10) ?? '', projects: [id] };
    });
    for (const name of readdirSync(dir).filter(n => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(n))) add(dir, name, ({ title, head, sections }) => ({
      id: `${d.id}-${name.slice(0, -3)}`, title: title || name.slice(11, -3), gist: gistOf(sections.find(s => /이유/.test(s.name)) ?? sections[0]), type: '결정', status: head.status || '확정', date: name.slice(0, 10), projects: d.cards ? slugs(head.projects).map(project) : [d.id],
    }));
    projects.push(...found.values());
  }
  if (!notes.length) throw new Error(`결정 문서를 찾지 못했습니다. config.json의 docs 위치를 확인하세요: ${missing.join(', ')}`);
  return { notes, projects, missing };
}

// 앱 전용 사본을 새로 받는다. 받지 못한 이름을 돌려주고, 있던 사본은 그대로 읽는다
export async function pullDocs(list, root, git = args => run('git', args, { timeout: 60_000, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } })) {
  const late = [];
  for (const d of list.filter(x => x.pull && existsSync(path.resolve(root, x.dir)))) await git(['-C', path.resolve(root, d.dir), 'pull', '--ff-only', '--quiet']).catch(() => late.push(d.name));
  return late;
}
