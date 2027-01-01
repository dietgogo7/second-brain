// 지식 제목에서 개념을 찾아 분야로 묶는다. Notion의 '주제'가 여섯 개뿐이라 지도에 쓸 더 잘게 나눈 개념이 필요하다.
export const domains = { ui: '화면과 그래픽', ai: 'AI와 에이전트', data: '데이터와 레거시', ops: '품질과 운영', kb: '지식과 기록', world: '세상과 사회' };

const rules = [
  ['ui', '웹 화면', /화면|페이지|모달|그리드|헤더|입력칸|iframe/],
  ['ui', 'CSS와 디자인', /CSS|디자인|토큰|글꼴|글래스|유리 질감|시안|Shadow DOM/i],
  ['ui', '3D 그래픽', /three\.?js|3D|WebGL|셰이더|Blender|Meshy|GLB|Mixamo/i],
  ['ui', '게임', /Godot|게임|캐릭터/i],
  ['ui', '움직임과 전환', /애니메이션|View Transition|스크롤 월드|모션|날갯짓|카메라/i],
  ['ui', '이미지와 영상', /이미지|PNG|WebP|그림|영상|녹화|Canvas|캔버스/i],
  ['ui', '브라우저', /크롬|Chrome|브라우저|localStorage|pushState|확장은/i],
  ['ui', 'WPF와 데스크톱', /WPF|WebView2|데스크톱|UI Automation|UI 자동화|PowerPoint|Excel/i],
  ['ai', '에이전트', /에이전트|세션|AI 개발팀/],
  ['ai', 'LLM', /LLM|AI의|AI가|AI 가|AI 분류|AI 모델|AI 호출|AI 결과|프롬프트/i],
  ['ai', '검색과 RAG', /RAG|RRF|임베딩|색인|벡터|검색/i],
  ['ai', 'MCP와 스킬', /MCP|스킬/i],
  ['ai', '챗봇', /챗봇|봇은|예약 채팅/],
  ['ai', '음성과 소리', /TTS|오디오|ElevenLabs|나레이션/i],
  ['ai', 'GEO', /GEO/],
  ['data', '데이터베이스', /PostgreSQL|jsonb|SQLite|EF Core|DB|psql|SQL/i],
  ['data', '저장 프로시저', /SP |SP·|저장 프로시저| SP/],
  ['data', '레거시 전환', /레거시|이관|웹 전환|WinForms|전환의/],
  ['data', '집계와 지표', /집계|합계|지표|수치|금액|건수|통계/],
  ['data', '수집과 적재', /수집|적재|크롤|재조회|스트림/],
  ['ops', '테스트와 검증', /테스트|시험|검증|점검|대조/],
  ['ops', '배포와 서버', /배포|IIS|서버|프록시|재시작/],
  ['ops', '권한과 보안', /권한|보안|로그인|마스킹|사내 주소|비밀값|개인정보|인증/],
  ['ops', 'API', /API/],
  ['ops', '자동화', /자동화|무인|상시 가동|워크플로|n8n|배치/],
  ['ops', '감시와 오류', /감시|오류|예외|경보|관측/],
  ['ops', 'Git과 폴더', /git|worktree|워크트리|폴더|저장소/i],
  ['kb', '결정과 기록', /결정|기록|회의록|이력/],
  ['kb', '문서와 지식', /지식|문서|매뉴얼|보고 자료|업무 보드|로드맵/],
];
// 영상에서만 쓰는 개념. AI가 내용을 보고 고르며, 제목으로는 고르지 않는다. 어디에도 맞지 않으면 OTHER에 둔다
export const OTHER = '그 밖의 배움';
const never = /(?!)/;
rules.push(['world', '경제와 산업', never], ['world', '국제 정세와 역사', never], ['world', '과학과 사회', never], ['kb', OTHER, never]);
export const concepts = rules.map(([domain, name]) => ({ domain, name }));

const at = name => concepts.findIndex(c => c.name === name);
const byTopic = [['AI·에이전트', at('에이전트')], ['데이터베이스', at('데이터베이스')], ['운영', at('배포와 서버')], ['지식 관리', at('문서와 지식')]];
const fallback = topics => byTopic.find(([topic]) => topics.includes(topic))?.[1] ?? at('웹 화면');

// 한 지식에 개념을 최대 세 개 단다. 드문 개념이 그 지식을 더 잘 설명하므로 앞에 둔다. 첫 개념의 분야가 그 지식의 분야다.
export function classify(notes) {
  const hits = notes.map(n => rules.flatMap(([, , pattern], i) => !n.video && pattern.test(n.title) ? [i] : []));
  const count = rules.map((_, i) => hits.filter(h => h.includes(i)).length);
  return notes.map((n, k) => {
    // 영상은 요약할 때 내용을 보고 고른 개념을 그대로 쓴다
    const own = n.video ? n.concepts.filter(c => at(c) >= 0) : [];
    if (own.length) return { ...n, concepts: own, domain: concepts[at(own[0])].domain };
    const c = (hits[k].length ? [...hits[k]] : [n.concept && at(n.concept) >= 0 ? at(n.concept) : fallback(n.topics ?? [])]).sort((a, b) => count[a] - count[b]).slice(0, 3);
    return { ...n, concepts: c.map(i => concepts[i].name), domain: concepts[c[0]].domain };
  });
}
