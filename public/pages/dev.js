import { decisions, project, projects, related, store } from '../store.js';
import { board, card, counted, devTabs, empty, esc, link, noteRows, outLink, page, progress, projectCard, source, studioWaiting, sub, workRows } from '../ui.js';

const TEAM = ['management', 'design', 'art', 'gameplay', 'stages', 'qa'], AGENT = { claude: 'Claude', codex: 'Codex' };

const teamCard = p => {
  const shown = TEAM.map(id => p.teams.find(t => t.id === id)).filter(Boolean);
  return card({ w: 'w8', title: `${p.name}의 AI 팀`, side: sub(`${p.teams.length}개 팀 중 ${shown.length}개`), body: `<ul class="team">${shown.map(t => `<li><img src="/faces/${t.id}.webp" alt=""><b>${esc(t.name.replace(/^AI /, '').replace(/팀$/, ''))}</b>${sub(AGENT[t.agent] ?? t.agent)}</li>`).join('')}</ul>` });
};

function one(p) {
  return page({
    title: p.name, text: p.line, side: source('studio'), tools: devTabs(projects(), 'dev/' + p.id),
    body: board(`<section class="card cover w8"><img src="/cover/${esc(p.id)}" alt="${esc(p.name)} 대표 그림"><div><h2>${esc(p.goal.name || p.stage)}</h2><p class="sub">${esc(p.stage)}, ${esc(counted(p))} 완료</p>${progress(p.name, p.goal.done, p.goal.total)}</div></section>
      ${card({ w: 'w4', title: '다음에 할 일', side: sub(`${p.next.length}개`), body: workRows(p.next, { none: '정해 둔 일이 없습니다.', named: false }) + (store.state.studioUrl ? `<div class="end">${outLink('본부에서 자세히 보기', `${store.state.studioUrl}/${p.id}/`, { kind: 'sm' })}</div>` : '') })}
      ${card({ w: 'w6', title: '답을 기다리는 일', side: sub(`${p.decisions.length}개`), body: workRows(p.decisions, { named: false }) })}
      ${card({ w: 'w6', title: '관련 지식', body: noteRows(related(p)) })}`),
  });
}

export default function dev() {
  const head = { title: '개발본부', text: '게임과 앱을 AI 팀과 만들고 있습니다', side: source('studio') };
  if (!store.state.studio.data) return page({ ...head, body: card({ body: studioWaiting() }) });
  const tools = devTabs(projects(), store.arg ? '' : 'dev'), p = project(store.arg);
  if (p) return one(p);
  if (store.arg) return page({ ...head, tools, body: card({ body: empty({ title: '이 프로젝트는 본부에 없습니다', text: '이름이 바뀌었거나 본부 목록에서 빠졌을 수 있습니다.', action: link('전체 보기', 'dev') }) }) });
  const lead = projects().find(x => TEAM.some(id => x.teams.some(t => t.id === id))), first = projects().flatMap(x => x.next.slice(0, 1));
  return page({
    ...head, tools,
    body: board(`${projects().map(x => projectCard(x, 'w4')).join('')}${lead ? teamCard(lead) : ''}
      ${card({ w: lead ? 'w4' : '', title: '프로젝트마다 먼저 할 일', body: workRows(first, { none: '정해 둔 일이 없습니다.' }) })}
      ${card({ title: '답을 기다리는 일', side: sub(`${decisions().length}개`), body: workRows(decisions(), { two: true }) })}`),
  });
}
