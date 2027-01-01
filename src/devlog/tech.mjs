// 글과 저장소에서 개발 기술을 찾는다. [이름, 묶음, 글에서 찾을 말, 저장소에서 찾을 흔적]
// 흔적은 package.json의 의존 이름과 `.ts`처럼 점을 붙인 확장자다
export const GROUPS = ['언어', '웹 화면', '서버와 API', '데이터', '데스크톱과 확장', '앱과 게임', 'AI', '테스트와 보안', '배포와 운영', '직접 적은 기술'];
const TECH = [
  ['C#과 .NET', '언어', /\.NET|C#|ASP\.NET|WPF|EF Core/, /\.cs\b/],
  ['JavaScript', '언어', /JavaScript|Vanilla JS|바닐라 JS|순수 JS|JS\/TS|CSS\/JS|Node(\.js)?\b/i, /\.m?js\b/],
  ['TypeScript', '언어', /TypeScript|JS\/TS/i, /\.tsx?\b/],
  ['Python', '언어', /Python/i, /\.py\b/],
  ['PowerShell', '언어', /PowerShell/i, /\.ps1\b/],
  ['GDScript', '언어', /GDScript/i, /\.gd\b/],
  ['SQL', '언어', /T-SQL|\bSQL은|\.sql|저장 프로시저|\bSP\b/, /\.sql\b/],
  ['HTML과 CSS', '웹 화면', /HTML|CSS/, /\.css\b/],
  ['Razor', '웹 화면', /Razor/, /\.cshtml\b/],
  ['React', '웹 화면', /\bReact\b(?! Native)/, /(^|\s)react(\s|$)/],
  ['Astro', '웹 화면', /\bAstro\b/, /\.astro\b/],
  ['three.js', '웹 화면', /three\.?js/i, /(^|\s)three(\s|$)/],
  ['디자인 토큰', '웹 화면', /디자인 시스템|디자인 토큰|CSS 변수 기반/, /(?!)/],
  ['ASP.NET Core', '서버와 API', /ASP\.NET Core/, /(?!)/],
  ['Node.js', '서버와 API', /Node(\.js)?\b/, /\.mjs\b/],
  ['Express', '서버와 API', /\bExpress\b/, /(^|\s)express(\s|$)/],
  ['OpenAPI 문서', '서버와 API', /Swashbuckle|Scalar|OpenAPI 문서/, /(?!)/],
  ['Supabase', '서버와 API', /Supabase/i, /@supabase\//],
  ['PostgreSQL', '데이터', /PostgreSQL|Npgsql|jsonb/i, /(^|\s)pg(\s|$)/],
  ['SQL Server', '데이터', /MSSQL|SQL Server|SqlClient/i, /(?!)/],
  ['SQLite', '데이터', /SQLite/i, /(^|\s)(better-)?sqlite3?(\s|$)/],
  ['Dapper', '데이터', /Dapper/, /(?!)/],
  ['EF Core', '데이터', /EF Core/, /(?!)/],
  ['크롤링', '데이터', /크롤|cheerio|Playwright\(Chromium/i, /cheerio/],
  ['WPF', '데스크톱과 확장', /\bWPF\b/, /\.xaml\b/],
  ['WebView2', '데스크톱과 확장', /WebView2/, /(?!)/],
  ['Electron', '데스크톱과 확장', /Electron/, /(^|\s)electron(\s|$)/],
  ['크롬 확장', '데스크톱과 확장', /크롬 확장|Chrome\/Edge 확장|Manifest V3/, /(?!)/],
  ['UI Automation', '데스크톱과 확장', /UI Automation/, /(?!)/],
  ['Inno Setup', '데스크톱과 확장', /Inno Setup/, /\.iss\b/],
  ['React Native', '앱과 게임', /React Native/, /(^|\s)react-native(\s|$)/],
  ['Expo', '앱과 게임', /\bExpo\b/, /(^|\s)expo(\s|$)/],
  ['Godot', '앱과 게임', /Godot/, /\.gd\b/],
  ['셰이더', '앱과 게임', /셰이더|shader/i, /\.gdshader\b/],
  ['Blender', '앱과 게임', /Blender|블렌더/, /\.blend\b/],
  ['LLM 연동', 'AI', /LLM|llama/i, /(?!)/],
  ['RAG와 임베딩', 'AI', /\bRAG\b|임베딩|RRF|벡터/, /(?!)/],
  ['MCP', 'AI', /\bMCP\b/, /modelcontextprotocol/],
  ['에이전트 개발', 'AI', /Claude Code|Codex|코딩 에이전트|멀티 에이전트|에이전트 스킬/, /(?!)/],
  ['자동 테스트', '테스트와 보안', /xUnit|단위 테스트|회귀|e2e/i, /\.test\.m?[jt]s\b/],
  ['Playwright와 CDP', '테스트와 보안', /Playwright|puppeteer|CDP/i, /playwright|puppeteer/],
  ['코드 서명', '테스트와 보안', /코드 서명/, /(?!)/],
  ['시큐어 코딩 점검', '테스트와 보안', /Opengrep|Gitleaks|시큐어코딩/i, /(?!)/],
  ['암호화', '테스트와 보안', /AES-256|DPAPI|SQLCipher|암호화/, /(?!)/],
  ['구글 로그인', '테스트와 보안', /(Google|구글) 로그인|OAuth/i, /(?!)/],
  ['Cloudflare', '배포와 운영', /Cloudflare/i, /(^|\s)wrangler(\s|$)/],
  ['Docker', '배포와 운영', /Docker/i, /(?!)/],
  ['IIS', '배포와 운영', /\bIIS\b/, /(?!)/],
  ['Hangfire', '배포와 운영', /Hangfire/i, /(?!)/],
  ['n8n', '배포와 운영', /n8n/i, /(?!)/],
  ['OpenTelemetry', '배포와 운영', /OpenTelemetry|OTLP/i, /(?!)/],
  ['GitHub Actions', '배포와 운영', /GitHub Actions/i, /(?!)/],
];
const tidy = s => s.toLowerCase().replace(/[\s.]/g, '');
export const inText = text => TECH.filter(t => t[2].test(text)).map(t => t[0]);
export const inRepo = traces => TECH.filter(t => t[3].test(traces)).map(t => t[0]);
export const groupOf = name => TECH.find(t => t[0] === name)?.[1] ?? GROUPS.at(-1);
// 직접 적은 이름이 아는 기술이면 같은 이름으로 모은다
export const sameTech = name => TECH.find(t => tidy(t[0]) === tidy(name))?.[0] ?? name;
export const order = new Map(TECH.map((t, i) => [t[0], i]));
