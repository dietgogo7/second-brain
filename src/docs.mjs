// 이 PC에 있는 저장소의 결정 문서를 읽는다. 받아 오기(pull)나 고치기는 하지 않는다.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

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

export function readDocs(list, root) {
  const notes = [], missing = [];
  for (const d of list) {
    const dir = path.resolve(root, d.dir);
    if (!existsSync(dir)) { missing.push(d.name); continue; }
    const link = web(dir);
    for (const name of readdirSync(dir).filter(n => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(n))) {
      const { title, head, sections } = parse(readFileSync(path.join(dir, name), 'utf8')), why = sections.find(s => /이유/.test(s.name)) ?? sections[0], first = why?.blocks.find(b => b.p || b.li);
      notes.push({ id: `${d.id}-${name.slice(0, -3)}`, git: true, url: link(name), title: title || name.slice(11, -3), gist: first?.p ?? first?.li ?? '', type: '결정', status: head.status || '확정', area: d.area ?? '개인', date: name.slice(0, 10), topics: [], concept: d.concept, projects: [d.id], repo: d.name, sections });
    }
  }
  if (!notes.length) throw new Error(`결정 문서를 찾지 못했습니다. config.json의 docs 위치를 확인하세요: ${missing.join(', ')}`);
  return { notes, projects: list.filter(d => !missing.includes(d.name)).map(d => ({ id: d.id, name: d.name })), missing };
}
