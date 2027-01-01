import { card, empty, page } from '../ui.js';

export default () => page({
  title: '유튜브', text: '본 영상을 지식으로 옮기는 곳',
  body: card({ body: empty({ title: '아직 연결한 영상이 없습니다', text: 'Google은 시청 기록을 자동으로 내주지 않습니다. Google 테이크아웃에서 받은 기록 파일을 넣고, 고른 영상만 요약해 지식으로 옮기는 방식으로 만들 예정입니다.' }) }),
});
