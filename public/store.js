// 앱이 들고 있는 값과, 화면들이 함께 쓰는 계산
export const PAGE = 30;
export const small = matchMedia('(max-width: 48rem)');
export const store = { state: null, view: 'home', arg: '', scope: '전체', listRoute: 'know', limits: {} };
try { store.scope = localStorage.getItem('scope') || '전체'; } catch {}

export const knowledge = () => store.state.knowledge.data ?? { notes: [], areas: [], map: { nodes: [], edges: [] } };
export const notes = () => knowledge().notes;
export const inScope = () => store.scope === '전체' ? notes() : notes().filter(n => n.area === store.scope);
export const projects = () => store.state.studio.data?.projects ?? [];
export const project = id => projects().find(p => p.id === id);
export const decisions = () => projects().flatMap(p => p.decisions);
export const work = () => projects().flatMap(p => [...p.decisions, ...p.next]);
export const tube = () => store.state.youtube.data;
export const feeds = ['knowledge', 'studio', 'youtube'];
export const related = p => notes().filter(n => n.concepts.some(c => p.topics.includes(c))).slice(0, 5);

// 답할 일 화면에서 고른 일. 넓은 화면에서는 아무것도 안 골랐으면 첫 결정을 편다
export const picked = () => work().find(t => t.key === store.arg) ?? (store.arg || small.matches ? undefined : decisions()[0]);

// 목록마다 몇 건까지 펼쳤는지 기억한다
export const limit = key => store.limits[key] ?? PAGE;
export const showMore = key => { store.limits[key] = limit(key) + PAGE; };
