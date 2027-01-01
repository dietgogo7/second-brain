// 화면을 열지 않아도 오래된 값을 새로 읽게 한다. 언제 다시 읽을지는 원본마다 정하고, 여기서는 1분마다 물어보기만 한다
const MINUTE = 60_000;
export const RETRY = 10 * MINUTE;

// 마지막으로 읽었거나 읽어 본 때부터 maxAge가 지나면 읽을 차례다. 실패했으면 더 일찍 다시 해 본다
export const dueAt = ({ at, tried = 0, maxAge, failed }) => Math.max(at ? Date.parse(at) : 0, tried) + (failed ? Math.min(maxAge, RETRY) : maxAge);

// 연결이 끊겼을 때 Node가 주는 말은 화면에서 알아볼 수 없어 바꿔 적는다
export const reason = e => e.message === 'fetch failed' || e.name === 'TimeoutError' ? '인터넷 연결이 끊겼거나 상대 서버가 답하지 않습니다. 10분 안에 저절로 다시 해 봅니다.' : e.message;

export function startClock(sources, { every = MINUTE, log = console.error } = {}) {
  // 하나가 실패해도 나머지는 읽는다
  const tick = () => { for (const [id, s] of Object.entries(sources)) try { s.keep?.(); } catch (e) { log(`${id}: 자동 갱신을 하지 못했습니다.`, e.message); } };
  tick();
  const timer = setInterval(tick, every);
  return () => clearInterval(timer);
}
