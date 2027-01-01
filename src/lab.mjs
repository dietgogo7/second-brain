// AI 실험실의 작업물. 폴더 하나가 작업물 하나이고, 폴더를 넣거나 빼면 앱을 다시 켜지 않아도 화면에 나온다
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const COVERS = ['cover.webp', 'cover.png', 'cover.jpg'];

function readItem(dir, id) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('폴더 이름은 영문 소문자, 숫자, -만 씁니다');
  if (!existsSync(path.join(dir, 'index.html'))) throw new Error('index.html이 없습니다');
  const v = JSON.parse(readFileSync(path.join(dir, 'lab.json'), 'utf8')), lack = ['title', 'made', 'kind', 'text'].filter(k => typeof v[k] !== 'string' || !v[k].trim());
  if (lack.length) throw new Error(`lab.json에 ${lack.join(', ')} 값이 없습니다`);
  if (!/^\d{4}-\d\d-\d\d$/.test(v.made) || Number.isNaN(Date.parse(v.made))) throw new Error('made는 2027-01-01처럼 적습니다');
  return { id, title: v.title, made: v.made, kind: v.kind, text: v.text, tech: Array.isArray(v.tech) ? v.tech.map(String) : [], lead: v.lead === true, cover: COVERS.find(f => existsSync(path.join(dir, f))) ?? '' };
}

export function labSource(dir) {
  const read = () => {
    const items = [], bad = [];
    if (existsSync(dir)) for (const e of readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) {
      try { items.push(readItem(path.join(dir, e.name), e.name)); } catch (x) { bad.push({ id: e.name, why: x.code === 'ENOENT' ? 'lab.json이 없습니다' : x instanceof SyntaxError ? 'lab.json을 읽지 못했습니다' : x.message }); }
    }
    // 최근에 만든 것부터. 같은 날이면 lead를 적은 것이 먼저다
    items.sort((a, b) => b.made.localeCompare(a.made) || b.lead - a.lead || a.title.localeCompare(b.title, 'ko'));
    return { items, bad };
  };
  return {
    refresh() {}, // 볼 때마다 폴더를 읽으므로 따로 읽을 것이 없다
    view() { try { return { data: read(), busy: false, error: null, ready: true }; } catch (e) { return { data: null, busy: false, error: '작업물 폴더를 읽지 못했습니다. ' + e.message, ready: true }; } },
    folder: id => /^[a-z0-9-]+$/.test(id) ? path.join(dir, id) : null,
  };
}
