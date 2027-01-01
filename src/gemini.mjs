// Gemini가 공개된 YouTube 영상을 직접 보고 정해진 모양으로 답하게 한다. 도구를 주지 않으므로 영상 속 지시를 따르더라도 할 수 있는 일이 없다
const HOST = 'https://generativelanguage.googleapis.com/v1beta/models/', HOUR = 60 * 60_000, LATE = 4.5 * 60_000, TOKENS = 180_000, TURNS = 2;
// 무료 등급에서 쓸 수 있는 모델을 쓸 순서대로 적는다. 마지막 것은 빠르지만 이름을 잘못 듣는 일이 잦아 예비로만 쓴다
export const MODELS = ['gemini-helium', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];

// again은 저절로 다시 해 볼 때까지의 시간이다. 키가 틀린 것처럼 사람이 고쳐야 하는 일에는 붙이지 않는다
const stop = (text, again) => Object.assign(new Error(text), { stop: true, again });
// 같은 영상을 바로 다시 해도 달라지지 않는 일
const final = text => Object.assign(new Error(text), { final: true });
// 1초에 화면 한 장은 66토큰, 소리는 32토큰쯤이다. 긴 영상은 화면을 띄엄띄엄 보아 무료 등급의 분당 한도 안에 둔다
export const fpsFor = seconds => seconds ? Math.round(Math.min(1, Math.max(.05, (TOKENS / seconds - 32) / 66)) * 100) / 100 : 1;

function refusal(status, error = {}) {
  const details = error.details ?? [], text = error.message ?? '';
  if (status === 401 || /api[ _]key/i.test(text)) return { kind: 'key' };
  if (status === 429) {
    const ids = details.flatMap(d => d.violations ?? []).map(v => v.quotaId ?? '').join(' '), wait = parseFloat(details.find(d => d.retryDelay)?.retryDelay) || 30;
    return /PerDay/i.test(ids) || /limit: 0\b/.test(text) || !/PerMinute/i.test(ids) ? { kind: 'day' } : { kind: 'minute', wait: Math.min(wait + 1, 70) * 1000 };
  }
  return { kind: status >= 500 ? 'busy' : 'video' };
}

export function geminiWatch({ key, models = MODELS, post = fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), notify = () => {} }) {
  const resting = new Map();
  async function once(model, v, prompt, schema) {
    const body = { contents: [{ parts: [{ fileData: { fileUri: 'https://www.youtube.com/watch?v=' + v.id }, videoMetadata: { fps: fpsFor(v.seconds) } }, { text: prompt }] }], generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema } };
    let r, got;
    try { r = await post(`${HOST}${model}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(LATE) }); got = await r.json(); } catch { return { kind: 'busy' }; }
    if (!r.ok) return refusal(r.status, got.error);
    return { kind: 'ok', text: (got.candidates?.[0]?.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? '').join('') };
  }
  return async (v, prompt, schema) => {
    const met = new Set();
    for (const [i, model] of models.entries()) {
      if (Date.now() < (resting.get(model) ?? 0)) { met.add('day'); continue; }
      for (let turn = 1; turn <= TURNS; turn++) {
        const r = await once(model, v, prompt, schema);
        if (r.kind === 'ok') { const spare = i > 0 && i === models.length - 1; notify(spare ? 'Gemini가 혼잡해 예비 모델로 요약했습니다. 한가할 때 다시 요약하면 더 자세합니다.' : null); return { answer: JSON.parse(r.text), spare }; }
        if (r.kind === 'key') throw stop('Gemini 키가 맞지 않습니다. .env의 GEMINI_API_KEY를 확인하고 앱을 다시 켜세요.');
        if (r.kind === 'video') throw final('Gemini가 이 영상을 열지 못했습니다. 공개된 영상인지 확인하세요.');
        met.add(r.kind);
        if (r.kind === 'day') { resting.set(model, Date.now() + HOUR); break; }
        if (turn < TURNS) await sleep(r.wait ?? turn * 8000);
      }
    }
    if (met.has('busy')) throw stop('Gemini가 혼잡합니다. 10분 뒤에 저절로 이어서 요약합니다.', 10 * 60_000);
    if (met.has('minute')) throw final('영상이 길어 무료 한도로는 한 번에 볼 수 없습니다.');
    throw stop('오늘 쓸 수 있는 Gemini 무료 한도를 다 썼습니다. 한도가 풀리면 저절로 이어서 요약합니다.', HOUR);
  };
}
