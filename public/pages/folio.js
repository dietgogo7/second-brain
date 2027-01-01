import { projects, store } from '../store.js';
import { board, card, empty, esc, outLink, page } from '../ui.js';

export default () => page({
  title: '포트폴리오', text: store.state.portfolioUrl ? '아래 공개 주소는 로그인 없이 누구나 볼 수 있습니다' : '이 PC에 있는 초안입니다. 밖에는 공개하지 않았습니다',
  side: store.state.portfolioUrl ? outLink('공개 주소 열기', store.state.portfolioUrl, { kind: 'main' }) : store.state.portfolio ? outLink('초안 열기', '/portfolio/', { kind: 'main' }) : '',
  body: projects().length ? board(projects().map(p => `<section class="card proj w4"><img src="/cover/${esc(p.id)}" alt=""><div><h3>${esc(p.name)}</h3><p class="sub">${esc(p.line)}</p></div></section>`).join('')) : card({ body: empty({ title: '보여 줄 프로젝트가 없습니다', text: '개발본부를 읽으면 프로젝트가 여기에 나타납니다.' }) }),
});
