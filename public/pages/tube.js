import { limit, store, tube } from '../store.js';
import { board, card, day, empty, esc, more, outLink, page, rows, source, stat, sub, tabs, videoList, videoRows, when } from '../ui.js';

const count = n => n.toLocaleString('ko-KR');
const local = iso => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const files = list => card({ w: 'w4', title: '가져온 파일', body: `<ul class="files">${list.map(f => `<li><span>${esc(f.name)}</span>${f.problem ? `<span class="sub bad">${esc(f.problem)}</span>` : sub(`${when(f.read_at)}, 기록 ${count(f.rows)}건 가운데 새 기록 ${count(f.added)}건`)}</li>`).join('')}</ul>` });

const begin = d => board(`${card({ w: d?.files.length ? 'w8' : '', title: '시청 기록을 가져오는 순서', body: `<ol class="steps">
    <li>Google 테이크아웃에서 YouTube만 고릅니다.</li>
    <li>전송 방법은 <b>Drive에 추가</b>, 빈도는 <b>2개월마다 1년간</b>으로 정합니다.</li>
    <li>서비스 계정 키를 <code>data/google-key.json</code>으로 넣고, Drive의 Takeout 폴더를 그 계정에 보기 권한으로 공유합니다.</li>
    <li>위의 새로고침을 누르거나 예약된 시각을 기다립니다.</li></ol>
    <p class="sub">키 없이 바로 해 보려면 받은 압축 파일을 다운로드 폴더에 두고 새로고침하세요.</p>
    <div class="actions">${outLink('Google 테이크아웃 열기', 'https://takeout.google.com/settings/takeout/custom/youtube', { kind: 'main' })}</div>` })}${d?.files.length ? files(d.files) : ''}`);

// 날짜가 바뀌는 줄에 날짜를 적고, 그 아래에 그날의 영상을 둔다
const daily = (list, draw = videoRows) => [...Map.groupBy(list, v => local(v.at))].map(([d, vs]) => `<section class="day"><h3>${d.slice(0, 4) === local(new Date()).slice(0, 4) ? '' : d.slice(0, 4) + '년 '}${day(d)}</h3>${draw(vs)}</section>`).join('');

// 남기려고 재생목록에 담은 영상
function kept(d, on) {
  const list = d.saved.filter(v => !on || v.list === on.id), key = 'tube/' + (on?.id ?? ''), name = Object.fromEntries(d.lists.map(l => [l.id, l.name]));
  return board(`${card({ w: 'w8', title: on ? on.name : '담은 영상', side: sub(`${count(list.length)}개`), body: list.length ? daily(list.slice(0, limit(key)), vs => videoList(vs, on ? undefined : v => name[v.list])) + more(key, list.length) : empty({ title: '아직 없습니다', text: on?.problem ?? 'YouTube에서 이 재생목록에 영상을 담으면 한 시간 안에 나타납니다.' }) })}
    ${card({ w: 'w4', title: '재생목록', body: `${rows(d.lists.map(l => ({ url: 'https://www.youtube.com/playlist?list=' + l.id, title: l.name, meta: l.problem ? '읽지 못함' : `${count(l.count)}개` })))}
      ${d.lists.filter(l => l.problem).map(l => `<p class="sub bad">${esc(l.name)}: ${esc(l.problem)}</p>`).join('')}<p class="sub">YouTube에서 영상을 이 목록에 담으면 한 시간 안에 여기 나타나고, 목록에서 빼면 여기서도 빠집니다.</p>` })}`);
}

// 테이크아웃으로 받은 전체 시청 기록
function watched(d) {
  const key = 'tube/seen', { total, recent, channels } = d;
  return `<div class="stats">${stat({ to: key, title: '본 기록', value: count(total.watches), text: `${local(total.first).replaceAll('-', '.')}부터` })}${stat({ to: key, title: '영상', value: count(total.videos), text: `정보를 채운 영상 ${count(total.detailed)}개` })}${stat({ to: key, title: '마지막 기록', value: day(local(total.last)), text: '다음 내보내기에서 이어집니다' })}</div>
    ${board(`${card({ w: 'w8', title: '최근에 본 영상', side: sub(`최근 ${count(recent.length)}건`), body: daily(recent.slice(0, limit(key))) + more(key, recent.length) })}
    <div class="w4 stack">${card({ title: '최근 석 달 동안 자주 본 채널', body: channels.length ? rows(channels.map(c => ({ url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(c.name), title: c.name, meta: `${c.count}번` }))) : empty({ title: '아직 없습니다', text: '최근 석 달 동안의 기록이 들어오면 나타납니다.' }) })}${files(d.files).replace(' w4', '')}</div>`)}`;
}

export default function youtube() {
  const d = tube(), lists = d?.lists ?? [], on = lists.find(l => l.id === store.arg), seen = store.arg === 'seen' || !lists.length;
  return page({
    title: '유튜브', text: '남기려고 담은 영상과 본 기록을 모아 둡니다', side: source('youtube'),
    tools: lists.length ? tabs('유튜브 보기', [{ to: 'tube', name: '담은 영상', count: d.saved.length }, ...lists.map(l => ({ to: 'tube/' + l.id, name: l.name })), { to: 'tube/seen', name: '본 기록' }], seen ? 'tube/seen' : on ? 'tube/' + on.id : 'tube') : '',
    body: !seen ? kept(d, on) : d?.total.watches ? watched(d) : begin(d),
  });
}
