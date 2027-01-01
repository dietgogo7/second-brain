// Notion 공식 API에서 Knowledge와 Projects를 읽는다. 쓰는 요청은 보내지 않는다.
const API = 'https://api.notion.com/v1/data_sources/', VERSION = '2025-09-03';
const text = p => (p?.title ?? p?.rich_text ?? []).map(t => t.plain_text).join('').trim();
const bare = id => id.replaceAll('-', '');

const problems = {
  401: '연결 토큰이 맞지 않습니다. .env의 NOTION_TOKEN을 확인하세요.',
  403: '이 연결에 읽기 권한이 없습니다. Notion 연결 설정을 확인하세요.',
  404: 'Knowledge나 Projects를 찾지 못했습니다. Notion에서 두 데이터베이스에 이 연결을 추가했는지 확인하세요.',
  429: 'Notion이 잠시 요청을 제한했습니다. 조금 뒤에 다시 시도하세요.',
};

async function readAll(id, token, request) {
  const rows = [];
  let cursor;
  do {
    const response = await request(`${API}${id}/query`, {
      method: 'POST', signal: AbortSignal.timeout(30_000),
      headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSION, 'Content-Type': 'application/json' },
      body: JSON.stringify({ page_size: 100, ...(cursor && { start_cursor: cursor }) }),
    });
    if (!response.ok) throw new Error(problems[response.status] ?? `Notion이 ${response.status}로 답했습니다. 잠시 뒤에 다시 시도하세요.`);
    const page = await response.json();
    rows.push(...page.results);
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return rows.filter(r => !r.in_trash && !r.archived);
}

export const toNote = page => {
  const p = page.properties;
  return {
    id: bare(page.id), url: page.url, title: text(p['제목']) || '제목 없음', gist: text(p['핵심 결론']),
    type: p['유형']?.select?.name ?? '', status: p['상태']?.status?.name ?? '', area: p['영역']?.select?.name ?? '',
    date: (p['확인일']?.date?.start ?? page.created_time).slice(0, 10), topics: (p['주제']?.multi_select ?? []).map(t => t.name),
    projects: (p['프로젝트']?.relation ?? []).map(r => bare(r.id)),
  };
};

export async function readNotion(ids, token, request = fetch) {
  const [notes, projects] = [await readAll(ids.knowledge, token, request), await readAll(ids.projects, token, request)];
  return { notes: notes.map(toNote).filter(n => n.status !== '보관'), projects: projects.map(p => ({ id: bare(p.id), name: text(p.properties['이름']) })) };
}
