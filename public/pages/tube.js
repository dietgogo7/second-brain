import { limit, store, tube } from '../store.js';
import { board, card, day, empty, esc, more, outLink, page, rows, source, stat, sub, when } from '../ui.js';

const length = s => s == null ? '' : s < 3600 ? `${Math.max(1, Math.round(s / 60))}분` : `${Math.floor(s / 3600)}시간 ${Math.round(s % 3600 / 60)}분`;
const count = n => n.toLocaleString('ko-KR');
const local = iso => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const files = list => card({ w: 'w4', title: '가져온 파일', body: `<ul class="files">${list.map(f => `<li><span>${esc(f.name)}</span>${f.problem ? `<span class="sub bad">${esc(f.problem)}</span>` : sub(`${when(f.read_at)}, 기록 ${count(f.rows)}건 가운데 새 기록 ${count(f.added)}건`)}</li>`).join('')}</ul>` });

const begin = d => board(`${card({ w: d?.files.length ? 'w8' : '', title: '시청 기록을 가져오는 순서', body: `<ol class="steps">
    <li>Google 테이크아웃에서 YouTube만 고르고, 기록의 형식을 <b>JSON</b>으로 바꿉니다.</li>
    <li>전송 방법은 <b>Drive에 추가</b>, 빈도는 <b>2개월마다 1년간</b>으로 정합니다.</li>
    <li>서비스 계정 키를 <code>data/google-key.json</code>으로 넣고, Drive의 Takeout 폴더를 그 계정에 보기 권한으로 공유합니다.</li>
    <li>위의 새로고침을 누르거나 예약된 시각을 기다립니다.</li></ol>
    <p class="sub">키 없이 바로 해 보려면 받은 압축 파일을 다운로드 폴더에 두고 새로고침하세요.</p>
    <div class="actions">${outLink('Google 테이크아웃 열기', 'https://takeout.google.com/settings/takeout/custom/youtube', { kind: 'main' })}</div>` })}${d?.files.length ? files(d.files) : ''}`);

// 날짜가 바뀌는 줄에 날짜를 적고, 그 아래에 그날 본 영상을 시각과 함께 둔다
function watched(list) {
  const days = Map.groupBy(list, w => local(w.at));
  return [...days].map(([d, ws]) => `<section class="day"><h3>${day(d)}</h3>${rows(ws.map(w => ({
    url: 'https://www.youtube.com/watch?v=' + w.id, title: w.title || '제목을 알 수 없는 영상',
    meta: [w.channel, w.gone ? '볼 수 없음' : length(w.seconds)].filter(Boolean).join(', '),
  })))}</section>`).join('');
}

export default function youtube() {
  const d = tube(), head = { title: '유튜브', text: '본 영상을 모아 두고 지식으로 옮깁니다', side: source('youtube') };
  if (!d?.total.watches) return page({ ...head, body: begin(d) });
  const key = 'tube', { total, recent, channels } = d;
  return page({ ...head, body: `<div class="stats">${stat({ to: 'tube', title: '본 기록', value: count(total.watches), text: `${local(total.first).replaceAll('-', '.')}부터` })}${stat({ to: 'tube', title: '영상', value: count(total.videos), text: `정보를 채운 영상 ${count(total.detailed)}개` })}${stat({ to: 'tube', title: '마지막 기록', value: day(local(total.last)), text: '다음 내보내기에서 이어집니다' })}</div>
    ${board(`${card({ w: 'w8', title: '최근에 본 영상', side: sub(`최근 ${count(recent.length)}건`), body: watched(recent.slice(0, limit(key))) + more(key, recent.length) })}
    <div class="w4 stack">${card({ title: '최근 석 달 동안 자주 본 채널', body: channels.length ? rows(channels.map(c => ({ url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(c.name), title: c.name, meta: `${c.count}번` }))) : empty({ title: '아직 없습니다', text: '최근 석 달 동안의 기록이 들어오면 나타납니다.' }) })}${files(d.files).replace(' w4', '')}</div>`)}` });
}
