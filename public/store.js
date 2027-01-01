// 앱이 들고 있는 값과, 화면들이 함께 쓰는 계산
export const PAGE = 30;
export const small = matchMedia('(max-width: 48rem)');
export const store = { state: null, view: 'home', arg: '', scope: '전체', kind: '전체', labKind: '전체', texts: {}, listRoute: 'know', limits: {}, picks: new Set(), editing: '', sure: '' };
try { store.scope = localStorage.getItem('scope') || '전체'; } catch {}

// 외부에서 들어온 손님은 보기만 한다. 서버도 같은 기준으로 막는다
export const guest = () => !!store.state?.guest;
export const knowledge = () => store.state.knowledge.data ?? { notes: [], areas: [], projects: [], map: { nodes: [], edges: [] } };
export const notes = () => knowledge().notes;
// 지식은 셋으로 나뉜다: 배운 것(Notion), 정한 것(GitHub), 본 것(유튜브 요약)
export const KINDS = ['배운 것', '정한 것', '본 것'];
export const kindOf = n => n.video ? '본 것' : n.git ? '정한 것' : '배운 것';
export const learned = () => notes().filter(n => kindOf(n) === '배운 것');
export const watched = () => notes().filter(n => n.video);
export const made = () => notes().filter(n => n.git && !n.card);
// 프로젝트 소개는 배운 것도 정한 것도 아니라서 목록과 수에 넣지 않고, 프로젝트를 골랐을 때만 보인다
export const cards = id => notes().filter(n => n.card && n.projects.includes(id));
export const inScope = () => notes().filter(n => !n.card && (store.scope === '전체' || n.area === store.scope) && (store.kind === '전체' || store.kind === kindOf(n)));
export const projects = () => store.state.studio.data?.projects ?? [];
export const project = id => projects().find(p => p.id === id);
export const decisions = () => projects().flatMap(p => p.decisions);
export const work = () => projects().flatMap(p => [...p.decisions, ...p.next]);
export const tube = () => store.state.youtube.data;
export const saved = () => tube()?.saved ?? [];
export const feeds = ['knowledge', 'docs', 'studio', 'youtube', 'videos', 'devlog', 'backup'];
// 개념이 많이 겹치고 날짜가 가까운 것부터
export const near = (n, kind, count = 4) => notes().filter(m => m !== n && !m.card && kindOf(m) === kind)
  .map(m => ({ m, same: m.concepts.filter(c => n.concepts.includes(c)).length, gap: Math.abs(new Date(m.date) - new Date(n.date)) })).filter(x => x.same)
  .sort((a, b) => b.same - a.same || a.gap - b.gap).slice(0, count).map(x => x.m);
export const related = p => learned().filter(n => n.concepts.some(c => p.topics.includes(c))).slice(0, 5);

// 답할 일 화면에서 고른 일. 넓은 화면에서는 아무것도 안 골랐으면 첫 결정을 편다
export const picked = () => work().find(t => t.key === store.arg) ?? (store.arg || small.matches ? undefined : decisions()[0]);

// 목록마다 몇 건까지 펼쳤는지 기억한다
export const limit = key => store.limits[key] ?? PAGE;
export const showMore = key => { store.limits[key] = limit(key) + PAGE; };
