// 지식 지도. 캔버스에 그리고 확대, 축소, 옮기기를 맡는다.
// 서버가 준 자리(-1에서 1)를 칸 크기에 맞춰 펴고, 보는 자리는 { k: 배율, x, y: 가운데 }로 기억한다.
import { esc, icon } from './ui.js';

export const MIN = .7, MAX = 14;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const whole = () => ({ k: 1, x: 0, y: 0 });
export const toScreen = (v, size, n) => [size.w / 2 + (n.x - v.x) * v.k * size.w / 2, size.h / 2 + (n.y - v.y) * v.k * size.h / 2];
export const moved = (v, size, dx, dy) => ({ k: v.k, x: clamp(v.x - dx * 2 / (v.k * size.w), -1, 1), y: clamp(v.y - dy * 2 / (v.k * size.h), -1, 1) });
// 손가락이나 마우스가 가리키는 곳은 제자리에 두고 배율만 바꾼다
export function zoomed(v, size, factor, [px, py]) {
  const k = clamp(v.k * factor, MIN, MAX), ax = (px - size.w / 2) * 2 / size.w, ay = (py - size.h / 2) * 2 / size.h;
  return { k, x: clamp(v.x + ax / v.k - ax / k, -1, 1), y: clamp(v.y + ay / v.k - ay / k, -1, 1) };
}

// 고른 것과 거른 것으로 점마다 모양, 밝기, 주소를 정한다
export function scene({ nodes, edges, notes, scope = '전체', kind = '전체', area = '', concept = '', project = '', pick = '', inbox = false }) {
  const byId = new Map(notes.map(n => [n.id, n])), of = n => byId.get(n.id) ?? {};
  const key = nodes.findIndex(n => pick ? n.kind === 'note' && n.id === pick : concept ? n.kind === 'concept' && n.name === concept : !!project && n.kind === 'project' && n.id === project);
  const near = new Set(key < 0 ? [] : [key, ...edges.filter(e => e.includes(key)).map(([a, b]) => a === key ? b : a)]);
  const decided = new Set(edges.flatMap(([a, b]) => [[a, b], [b, a]]).filter(([a, b]) => nodes[a].kind === 'project' && of(nodes[b]).git).map(([a]) => a));
  const dots = nodes.map((n, i) => {
    const note = n.kind === 'note' ? of(n) : null, type = note && (note.video ? '본 것' : note.git ? '정한 것' : '배운 것');
    return {
      ...n, i, title: note ? note.title ?? '' : n.name,
      // 배운 것과 개념은 동그라미, 정한 것과 결정이 모인 프로젝트는 네모, 본 것은 세모, 나머지 프로젝트는 빈 동그라미
      shape: note ? { '본 것': 'play', '정한 것': 'box', '배운 것': 'dot' }[type] : n.kind === 'concept' ? 'dot' : decided.has(i) ? 'box' : 'ring',
      r: n.kind === 'concept' ? 6 + Math.sqrt(n.weight) * 1.4 : n.kind === 'project' ? (decided.has(i) ? 11 : 7) : { '본 것': 7, '정한 것': 6, '배운 것': 4.6 }[type],
      color: n.kind === 'project' ? 'ink' : n.domain,
      off: !!(area && n.domain !== area) || (key >= 0 && !near.has(i)) || !!(note && ((scope !== '전체' && note.area !== scope) || (kind !== '전체' && kind !== type) || (inbox && note.status !== 'Inbox'))),
      main: decided.has(i),
      to: 'know/' + (note ? (note.video ? 'v-' + note.video : n.id) : n.kind === 'concept' ? 'c-' + encodeURIComponent(n.name) : 'p-' + n.id),
    };
  });
  return { dots, edges, key, near, area };
}

// 이름을 보일 순서. 고른 것과 고른 영역의 개념을 가장 먼저 둔다. 멀리서는 큰 개념만, 다가갈수록 나머지 개념과 프로젝트, 글 제목까지 보인다
export function labels({ dots, key, near, area }, k, small) {
  const concepts = dots.filter(d => d.kind === 'concept').sort((a, b) => b.weight - a.weight), far = k < 1.5;
  const first = key < 0 ? concepts.filter(d => d.domain === area) : [dots[key], ...dots.filter(d => near.has(d.i) && d.i !== key && d.kind !== 'note')];
  const rest = key >= 0 && far ? [] : [...(far ? concepts.slice(0, small ? 10 : 18) : concepts), ...dots.filter(d => d.kind === 'project' && (!far || d.main))];
  return [...new Set([...first, ...rest, ...(k >= 2.8 ? dots.filter(d => d.kind === 'note' && !d.off) : [])])].filter(d => d.title);
}

const views = {}, tint = ['ink', 'ink-2', 'card', 'accent', 'ui', 'ai', 'data', 'ops', 'kb', 'world'];
const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const cut = (s, n) => s.length > n ? s.slice(0, n).trimEnd() + '…' : s;

// box 안에 지도를 만든다. room마다 보던 자리를 기억한다. gentle이면 그냥 굴리는 휠은 화면 스크롤에 양보한다
export function mountMap(box, { room, small, gentle = false, ...input }) {
  if (!input.nodes.length) { box.innerHTML = '<p class="sub">아직 읽어 온 지식이 없습니다.</p>'; return { resize() {} }; }
  const s = scene(input), { dots, edges, key } = s, tool = (name, label, ic) => `<button type="button" class="btn sm" data-zoom="${name}" aria-label="${label}" title="${label}">${icon(ic)}</button>`;
  box.innerHTML = `<canvas class="map${gentle ? ' gentle' : ''}" tabindex="0" role="application" aria-label="지식 지도. 화살표로 옮기고 더하기와 빼기로 확대와 축소, 0으로 전체를 봅니다"></canvas>
    <nav class="map-links" aria-label="지도의 개념과 프로젝트">${dots.filter(d => d.kind !== 'note').map(d => `<a href="#/${d.to}" data-dot="${d.i}">${esc(d.title)}</a>`).join('')}</nav>
    <div class="map-tip" hidden></div><div class="map-tools">${tool('in', '확대', 'plus')}${tool('out', '축소', 'minus')}${tool('all', '전체 보기', 'fit')}</div>`;
  const canvas = box.querySelector('canvas'), tip = box.querySelector('.map-tip'), ctx = canvas.getContext('2d'), css = getComputedStyle(document.documentElement);
  const color = Object.fromEntries(tint.map(n => [n, css.getPropertyValue('--' + n).trim()])), font = css.getPropertyValue('--font');
  const size = { w: 1, h: 1 }, touches = new Map();
  let view = views[room] ??= whole(), hover = -1, frame = 0, glide = 0, goal = null, drag = null;

  const radius = d => d.r * clamp(size.h / 1010, .55, .9) * view.k ** .5 + (d.i === key ? 4 : 0);
  const show = next => { view = views[room] = next; frame ||= requestAnimationFrame(draw); };
  const centre = () => [size.w / 2, size.h / 2];
  const halt = () => { cancelAnimationFrame(glide); goal = null; };
  function move(to) {
    halt();
    if (still?.matches) return show(to);
    goal = to;
    const from = view, start = performance.now(), step = now => {
      const t = Math.min(1, (now - start) / 220), e = 1 - (1 - t) ** 3, k = from.k * (to.k / from.k) ** e, p = to.k === from.k ? e : (1 / from.k - 1 / k) / (1 / from.k - 1 / to.k);
      show({ k, x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p });
      if (t < 1 && canvas.isConnected) glide = requestAnimationFrame(step); else goal = null;
    };
    glide = requestAnimationFrame(step);
  }

  function path(d, x, y, r) {
    ctx.beginPath();
    if (d.shape === 'box') ctx.roundRect(x - r, y - r, r * 2, r * 2, Math.min(5, r * .3));
    else if (d.shape === 'play') { ctx.moveTo(x - r * .8, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x - r * .8, y + r); ctx.closePath(); }
    else ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  function draw() {
    frame = 0;
    const dpr = devicePixelRatio || 1, W = Math.round(size.w * dpr), H = Math.round(size.h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size.w, size.h);
    const at = dots.map(d => toScreen(view, size, d)), seen = (i, m = 30) => at[i][0] > -m && at[i][0] < size.w + m && at[i][1] > -m && at[i][1] < size.h + m;
    // 선은 밝기별로 묶어 한 번에 그린다
    for (const [style, alpha, width, keep] of [
      ['ink-2', .05, 1, ([a, b]) => dots[a].off || dots[b].off], ['ink-2', .17, 1, ([a, b]) => !dots[a].off && !dots[b].off && a !== key && b !== key],
      ['accent', .85, 2, e => key >= 0 && e.includes(key)], ['ink', .6, 1.5, e => hover >= 0 && hover !== key && e.includes(hover)],
    ]) {
      ctx.globalAlpha = alpha; ctx.strokeStyle = color[style]; ctx.lineWidth = width; ctx.beginPath();
      for (const e of edges) if (keep(e)) { ctx.moveTo(...at[e[0]]); ctx.lineTo(...at[e[1]]); }
      ctx.stroke();
    }
    for (const d of dots) {
      if (!seen(d.i)) continue;
      const on = d.i === key || d.i === hover;
      ctx.globalAlpha = d.off && !on ? .2 : 1; path(d, ...at[d.i], radius(d));
      ctx.fillStyle = color[d.shape === 'ring' ? 'card' : d.color]; ctx.fill();
      if (on || d.shape === 'ring') { ctx.strokeStyle = color[on ? 'ink' : 'ink-2']; ctx.lineWidth = on ? 3 : 1.5; ctx.stroke(); }
    }
    // 먼저 놓은 이름과 겹치면 뺀다
    const taken = [], zone = box.querySelector('.map-tools');
    if (zone) taken.push([zone.offsetLeft, zone.offsetTop, zone.offsetLeft + zone.offsetWidth, zone.offsetTop + zone.offsetHeight]);
    ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = color.card; ctx.fillStyle = color.ink; ctx.lineWidth = 5;
    for (const d of labels(s, view.k, small)) {
      if (!seen(d.i, 0)) continue;
      const note = d.kind === 'note', px = note ? 13 : small ? 14 : 16, name = note ? cut(d.title, 26) : d.title, [x, y] = at[d.i], gap = radius(d) + 7;
      ctx.font = `${note ? 500 : 600} ${px}px ${font}`;
      const wide = ctx.measureText(name).width, left = x + gap + wide > size.w - 4 ? x - gap - wide : x + gap, b = [left - 3, y - px * .7, left + wide + 3, y + px * .7];
      if (d.i !== key && taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) continue;
      taken.push(b); ctx.globalAlpha = 1; ctx.strokeText(name, left, y); ctx.globalAlpha = d.off ? .35 : 1; ctx.fillText(name, left, y);
    }
    ctx.globalAlpha = 1;
    if (hover >= 0) { const [x, y] = at[hover], r = radius(dots[hover]) + 10; tip.style.left = clamp(x, tip.offsetWidth / 2 + 4, Math.max(tip.offsetWidth / 2 + 4, size.w - tip.offsetWidth / 2 - 4)) + 'px'; tip.style.top = (y - r - tip.offsetHeight < 0 ? y + r : y - r - tip.offsetHeight) + 'px'; }
  }

  const spot = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // 가리킨 곳에서 가장 가까운 점. 흐린 점보다 밝은 점을 먼저 고른다
  const hit = ([px, py], slack) => dots.map(d => { const [x, y] = toScreen(view, size, d); return { d, gap: Math.hypot(x - px, y - py) - radius(d) }; }).filter(h => h.gap <= slack).sort((a, b) => a.d.off - b.d.off || a.gap - b.gap)[0]?.d;
  function point(i) { if (i === hover) return; hover = i; tip.hidden = i < 0; tip.textContent = i < 0 ? '' : dots[i].title; canvas.classList.toggle('over', i >= 0); show(view); }

  canvas.addEventListener('wheel', e => {
    const pinch = e.ctrlKey || e.metaKey;
    // 더 줄일 수 없을 때와 홈에서는 화면이 그대로 스크롤되게 둔다
    if (!pinch && (gentle || (e.deltaY > 0 && view.k <= MIN))) return;
    e.preventDefault(); halt();
    show(zoomed(view, size, Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -150, 150) * (pinch && Math.abs(e.deltaY) < 50 ? .01 : .0022)), spot(e)));
  }, { passive: false });
  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    halt(); canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, spot(e));
    drag = touches.size === 1 ? { from: spot(e), far: false } : { far: true };
  });
  canvas.addEventListener('pointermove', e => {
    const now = spot(e), old = touches.get(e.pointerId);
    if (!old) { if (e.pointerType === 'mouse') point(hit(now, 6)?.i ?? -1); return; }
    if (touches.size === 2) {
      const [other] = [...touches].filter(([id]) => id !== e.pointerId).map(([, p]) => p), span = p => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1, mid = p => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2], a = mid(old), b = mid(now);
      show(zoomed(moved(view, size, b[0] - a[0], b[1] - a[1]), size, span(now) / span(old), b));
    } else if (drag && (drag.far ||= Math.hypot(now[0] - drag.from[0], now[1] - drag.from[1]) > 5)) { point(-1); canvas.classList.add('held'); show(moved(view, size, now[0] - old[0], now[1] - old[1])); } else return;
    touches.set(e.pointerId, now);
  });
  const release = e => {
    if (!touches.delete(e.pointerId)) return;
    const d = e.type === 'pointerup' && drag && !drag.far && hit(spot(e), e.pointerType === 'mouse' ? 6 : 14);
    if (!touches.size) { drag = null; canvas.classList.remove('held'); }
    if (d) location.hash = '#/' + d.to;
  };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => point(-1));
  canvas.addEventListener('dblclick', e => { if (!hit(spot(e), 6)) move(zoomed(view, size, 2, spot(e))); });
  // 움직이는 도중에 또 누르면 가려던 자리에서 이어서 계산한다
  const act = { in: () => move(zoomed(goal ?? view, size, 1.6, centre())), out: () => move(zoomed(goal ?? view, size, 1 / 1.6, centre())), all: () => move(whole()) };
  box.querySelector('.map-tools').addEventListener('click', e => act[e.target.closest('button')?.dataset.zoom]?.());
  canvas.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const arrow = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key], name = { '+': 'in', '=': 'in', '-': 'out', 0: 'all' }[e.key];
    if (!arrow && !name) return;
    e.preventDefault(); if (arrow) { halt(); show(moved(view, size, ...arrow)); } else act[name]();
  });
  // 점이 보이는 자리 밖에 있으면 가운데로 데려온다
  const reveal = i => { const [x, y] = toScreen(view, size, dots[i]), m = 24; if (x < m || y < m || x > size.w - m || y > size.h - m) move({ k: view.k, x: dots[i].x, y: dots[i].y }); };
  box.querySelector('.map-links').addEventListener('focusin', e => { const i = +e.target.dataset.dot; point(i); reveal(i); });
  box.querySelector('.map-links').addEventListener('focusout', () => point(-1));

  const resize = () => { size.w = box.clientWidth || 1; size.h = box.clientHeight || 1; show(view); };
  resize();
  if (key >= 0) reveal(key);
  document.fonts?.ready.then(() => canvas.isConnected && show(view));
  return { resize };
}
