// Notion 공식 API에서 Knowledge와 Projects를 읽는다. 쓰는 요청은 보내지 않는다.
const API = 'https://api.notion.com/v1/', VERSION = '2025-09-03';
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
    const response = await request(`${API}data_sources/${id}/query`, {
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
    projects: (p['프로젝트']?.relation ?? []).map(r => bare(r.id)), edited: page.last_edited_time ?? '',
  };
};

export async function readNotion(ids, token, request = fetch) {
  const [notes, projects] = [await readAll(ids.knowledge, token, request), await readAll(ids.projects, token, request)];
  return { notes: notes.map(toNote).filter(n => n.status !== '보관'), projects: projects.map(p => ({ id: bare(p.id), name: text(p.properties['이름']) })) };
}

// 페이지 본문을 저장소 문서와 같은 덩어리(src/docs.mjs의 parse 참고)로 읽는다
const rich = b => (b?.rich_text ?? []).map(t => t.plain_text).join('').trim();

async function children(id, token, request) {
  const all = [];
  let cursor;
  do {
    const response = await request(`${API}blocks/${id}/children?page_size=100${cursor ? '&start_cursor=' + encodeURIComponent(cursor) : ''}`, { signal: AbortSignal.timeout(30_000), headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSION } });
    if (!response.ok) throw new Error(response.status === 404 ? '이 페이지를 찾지 못했습니다. Notion에서 지웠거나 연결이 빠졌을 수 있습니다.' : problems[response.status] ?? `Notion이 ${response.status}로 답했습니다. 잠시 뒤에 다시 시도하세요.`);
    const page = await response.json();
    all.push(...page.results);
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return all;
}

export async function readPage(id, token, request = fetch) {
  const sections = [{ name: '', blocks: [] }], put = b => sections.at(-1).blocks.push(b);
  const walk = async (parent, depth) => {
    let n = 0;
    for (const b of await children(parent, token, request)) {
      const v = b[b.type], t = rich(v), inner = depth > 0 && { in: true };
      n = b.type === 'numbered_list_item' ? n + 1 : 0;
      if (/^heading_[12]$/.test(b.type)) sections.push({ name: t, blocks: [] });
      else if (b.type === 'heading_3') put({ h: t });
      else if (b.type === 'numbered_list_item') put({ li: t, n, ...inner });
      else if (b.type === 'bulleted_list_item' || b.type === 'to_do') put({ li: t, ...inner });
      else if (b.type === 'code') put({ code: t });
      else if (b.type === 'table') { put({ table: (await children(b.id, token, request)).map(r => r.table_row.cells.map(c => c.map(x => x.plain_text).join(''))) }); continue; }
      else if (['image', 'video', 'file', 'pdf', 'embed'].includes(b.type)) put({ p: '그림이나 첨부는 Notion 원문에서 볼 수 있습니다.' });
      else if (t) put({ p: t });
      if (b.has_children && depth < 3 && !['child_page', 'child_database'].includes(b.type)) await walk(b.id, depth + 1);
    }
  };
  await walk(id, 0);
  return sections.filter(s => s.blocks.length);
}
