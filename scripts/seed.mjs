// 시안을 만들 때 Notion에서 읽어 둔 사본을 앱의 첫 데이터로 옮긴다. 토큰을 연결하면 이 값은 새로 읽은 값으로 바뀐다.
import { mkdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { buildKnowledge } from '../src/knowledge.mjs';
const from = new URL('../mockups/main/graph.js', import.meta.url), to = new URL('../data/knowledge.json', import.meta.url), win = {};
if (existsSync(to) && !process.argv.includes('--force')) { console.log('이미 data/knowledge.json이 있어 그대로 둡니다. 덮어쓰려면 --force를 붙입니다.'); process.exit(0); }
new Function('window', readFileSync(from, 'utf8'))(win);
const { notes, projects } = win.GRAPH;
const data = { projects, notes: notes.map(({ c, p, ...n }) => ({ gist: '', ...n, id: n.url.split('/').pop(), projects: p })) }, built = buildKnowledge(data);
mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
writeFileSync(to, JSON.stringify({ at: statSync(from).mtime.toISOString(), copy: true, ...data }));
const old = new Map(notes.map(n => [n.url.split('/').pop(), n.c.map(i => win.GRAPH.concepts[i].name).join()]));
console.log(`지식 ${data.notes.length}건, 점 ${built.map.nodes.length}개, 선 ${built.map.edges.length}개, 시안과 분류가 다른 지식 ${built.notes.filter(n => old.get(n.id) !== n.concepts.join()).length}건`);
