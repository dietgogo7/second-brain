// 지식 지도 SVG. 서버가 준 자리(-1에서 1)를 화면 비율에 맞춰 편다
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function knowledgeMap({ nodes, edges, notes, ratio, small, scope, area = '', concept = '', project = '', inbox = false, kind = '전체' }) {
  if (!nodes.length) return '<p class="q">아직 읽어 온 지식이 없습니다.</p>';
  const H = 1010, W = Math.round(H * ratio), x = n => Math.round(n.x * W / 2), y = n => Math.round(n.y * H / 2), byId = new Map(notes.map(n => [n.id, n]));
  const key = concept ? nodes.findIndex(n => n.kind === 'concept' && n.name === concept) : project ? nodes.findIndex(n => n.kind === 'project' && n.id === project) : -1;
  const near = new Set(key < 0 ? [] : [key, ...edges.filter(e => e.includes(key)).map(([a, b]) => a === key ? b : a)]);
  const off = nodes.map((n, i) => (area && n.domain !== area) || (key >= 0 && !near.has(i)) || (n.kind === 'note' && ((scope !== '전체' && byId.get(n.id)?.area !== scope) || (kind !== '전체' && (kind === '정한 것') === !byId.get(n.id)?.git) || (inbox && byId.get(n.id)?.status !== 'Inbox'))));
  const named = new Set(nodes.map((n, i) => [n, i]).filter(([n]) => n.kind === 'concept').sort((a, b) => b[0].weight - a[0].weight).slice(0, small ? 10 : 18).map(([, i]) => i));
  // 결정이 모인 프로젝트는 이름을 늘 보인다
  nodes.forEach((n, i) => { if (n.kind === 'project' && edges.some(e => e.includes(i) && e.some(j => byId.get(nodes[j].id)?.git))) named.add(i); });
  const line = ([a, b]) => `<line x1="${x(nodes[a])}" y1="${y(nodes[a])}" x2="${x(nodes[b])}" y2="${y(nodes[b])}"${key >= 0 && (a === key || b === key) ? ' class="on"' : off[a] || off[b] ? ' class="dim"' : ''}/>`;
  const dot = (n, i) => {
    const git = n.kind === 'note' && byId.get(n.id)?.git, r = (n.kind === 'concept' ? 6 + Math.sqrt(n.weight) * 1.4 : n.kind === 'project' ? (named.has(i) ? 11 : 7) : git ? 6 : 4.6) + (i === key ? 5 : 0), label = n.kind === 'note' ? byId.get(n.id)?.title ?? '' : n.name;
    const look = `class="${n.domain || (named.has(i) ? 'p' : 'p ring')}${off[i] ? ' dim' : ''}${i === key ? ' me' : ''}"`, name = `<title>${esc(label)}</title>`;
    // 배운 것과 개념은 동그라미, 정한 것과 결정이 모인 프로젝트는 네모, 나머지 프로젝트는 빈 동그라미
    const shape = git || (n.kind === 'project' && named.has(i)) ? `<rect x="${(x(n) - r).toFixed(1)}" y="${(y(n) - r).toFixed(1)}" width="${(r * 2).toFixed(1)}" height="${(r * 2).toFixed(1)}" rx="${n.kind === 'project' ? 5 : 2}" ${look}>${name}</rect>` : `<circle cx="${x(n)}" cy="${y(n)}" r="${r.toFixed(1)}" ${look}>${name}</circle>`;
    return `<a href="#/know/${n.kind === 'concept' ? 'c-' + encodeURIComponent(n.name) : n.kind === 'project' ? 'p-' + n.id : n.id}"${n.kind === 'note' ? ' tabindex="-1"' : ''} aria-label="${esc(label)}">${shape}</a>`;
  };
  // 연결이 많은 개념의 이름부터 놓고, 이미 놓은 이름과 겹치면 뺀다
  const taken = [], size = small ? 40 : 25;
  const text = (n, i) => {
    if (!n.name || !(key >= 0 ? near.has(i) : named.has(i)) || (small && key < 0 && n.x > .44)) return '';
    const flip = n.x > (small ? .3 : .6), gap = i === key ? 28 : 17;
    const wide = [...n.name].reduce((w, c) => w + (c > '\u1100' ? .9 : .6), 0) * size, left = flip ? x(n) - gap - wide : x(n) + gap, box = [left, y(n) - size * .6, left + wide, y(n) + size * .6];
    if (i !== key && taken.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return '';
    taken.push(box);
    return `<text x="${x(n) + (flip ? -gap : gap)}" y="${y(n) + 8}"${flip ? ' text-anchor="end"' : ''}${off[i] ? ' class="dim"' : ''}>${esc(n.name)}</text>`;
  };
  return `<svg class="map" viewBox="${-W / 2} ${-H / 2} ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="group" aria-label="지식 지도">${edges.map(line).join('')}${nodes.map(dot).join('')}${nodes.map((n, i) => [n, i]).sort((a, b) => (b[1] === key) - (a[1] === key) || b[0].weight - a[0].weight).map(([n, i]) => text(n, i)).join('')}</svg>`;
}
