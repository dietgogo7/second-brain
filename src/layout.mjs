import { concepts, domains } from './classify.mjs';

// 지식, 개념, 프로젝트를 서로 당기고 밀어 지도의 자리를 정한다. 난수가 고정돼 있어 같은 지식이면 늘 같은 지도가 나온다.
// 좌표는 가로세로 모두 -1에서 1 사이로 돌려준다.
export function layout(notes, projects = []) {
  const nodes = [], index = new Map(), edges = [], keys = Object.keys(domains);
  const add = (key, node) => { index.set(key, nodes.length); nodes.push(node); };
  const usedConcepts = new Set(notes.flatMap(n => n.concepts)), usedProjects = new Set(notes.flatMap(n => n.projects ?? []));
  concepts.filter(c => usedConcepts.has(c.name)).forEach(c => add('c:' + c.name, { kind: 'concept', domain: c.domain, name: c.name }));
  projects.filter(p => usedProjects.has(p.id) || p.card).forEach(p => add('p:' + p.id, { kind: 'project', domain: '', id: p.id, name: p.name }));
  notes.forEach(n => add('n:' + n.id, { kind: 'note', domain: n.domain, id: n.id }));
  notes.forEach(n => [...n.concepts.map(c => 'c:' + c), ...(n.projects ?? []).map(p => 'p:' + p)].forEach(key => {
    if (index.has(key)) edges.push([index.get('n:' + n.id), index.get(key)]);
  }));

  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const homes = Object.fromEntries(keys.map((d, i) => { const a = i / keys.length * Math.PI * 2 - 2.2; return [d, [Math.cos(a) * 270, Math.sin(a) * 270]]; }));
  const body = nodes.map(n => { const [hx, hy] = homes[n.domain] ?? [0, 0]; return { hx, hy, note: n.kind === 'note', project: n.kind === 'project', x: hx + (random() - .5) * 260, y: hy + (random() - .5) * 260, vx: 0, vy: 0 }; });
  const steps = 320;
  for (let t = 0; t < steps; t++) {
    const cool = 1 - t / steps;
    for (let i = 0; i < body.length; i++) for (let j = i + 1; j < body.length; j++) {
      const a = body[i], b = body[j]; let dx = a.x - b.x, dy = a.y - b.y;
      const q = dx * dx + dy * dy + 20;
      if (q > 90000) continue;
      const push = (a.note && b.note ? 150 : !a.note && !b.note ? 2600 : 420) / q / 4;
      dx *= push; dy *= push; a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
    }
    for (const [i, j] of edges) {
      const a = body[i], b = body[j], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, pull = (l - 48) / l * (b.project ? .012 : .04);
      a.vx += dx * pull; a.vy += dy * pull; b.vx -= dx * pull * .3; b.vy -= dy * pull * .3;
    }
    for (const n of body) {
      n.vx = (n.vx + (n.hx - n.x) * .004 - n.x * .004) * .72; n.vy = (n.vy + (n.hy - n.y) * .004 - n.y * .004) * .72;
      n.x += n.vx * cool; n.y += n.vy * cool;
    }
  }
  const weight = nodes.map(() => 0);
  edges.forEach(([a, b]) => { weight[a]++; weight[b]++; });
  const fit = axis => {
    const v = body.map(n => n[axis]), mean = v.reduce((a, b) => a + b, 0) / (v.length || 1), far = v.map(x => Math.abs(x - mean)).sort((a, b) => a - b), reach = far[Math.floor(far.length * .95)] || 1;
    // 멀리 떨어진 몇 개 때문에 지도 전체가 작아지지 않게 바깥 5%만 가장자리로 모은다
    return v.map(x => { const p = (x - mean) / reach, m = Math.abs(p); return +(Math.sign(p) * (m <= 1 ? m * .86 : Math.min(.96, .86 + (m - 1) * .2))).toFixed(4); });
  };
  const x = fit('x'), y = fit('y');
  return { nodes: nodes.map((n, i) => ({ ...n, x: x[i], y: y[i], weight: weight[i] })), edges };
}
