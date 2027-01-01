# 세컨 브레인

배운 것(Notion), 본 것(유튜브), 만드는 것(개발본부)을 한 화면에서 보는 개인용 로컬 앱이다. 원본은 Notion과 각 저장소에 그대로 두고 읽기만 한다.

## 실행

```
npm start      # http://localhost:8130
npm run youtube  # 시청 기록 한 번 적재
npm test
```

Node 22.13 이상이 필요하고 설치할 패키지는 없다.

## Notion 연결

1. Notion에서 내부 연결을 만들고 콘텐츠 읽기 권한만 켠다.
2. Knowledge와 Projects 데이터베이스에 그 연결을 추가한다.
3. `.env.example`을 `.env`로 복사하고 `NOTION_TOKEN`을 채운 뒤 앱을 다시 켠다.

토큰이 없으면 `data/knowledge.json`에 있는 사본을 보여 준다. 토큰이 있으면 한 시간마다 새로 읽는다.

## 유튜브 연결

키 발급, 주기 실행, 한계는 [docs/youtube.md](docs/youtube.md)에 있다.

## 구조

| 경로 | 하는 일 |
|---|---|
| `config.json` | 포트, 본부 위치, Notion 데이터베이스, 프로젝트의 그림과 관련 개념 |
| `server.mjs` | 로컬 서버. `127.0.0.1`에서만 열린다 |
| `src/notion.mjs` | Notion 읽기 |
| `src/classify.mjs`, `src/layout.mjs` | 제목으로 개념을 나누고 지도의 자리를 정한다 |
| `src/studio.mjs` | 본부의 `scripts/brief.mjs --json`을 읽는다 |
| `src/youtube/` | 테이크아웃 파일을 읽어 `data/youtube.db`에 적재한다. 앱, `npm run youtube`, 예약 작업이 같은 코드를 쓴다 |
| `src/source.mjs` | 읽은 값을 `data/`에 보관하고 오래되면 뒤에서 새로 읽는다. 개발본부는 10분, Notion은 1시간 |
| `public/app.js` | 주소로 화면을 고르고 상단 바와 클릭을 맡는다 |
| `public/ui.js`, `public/css/` | 공통 부품과 모양. 규칙은 [docs/ui.md](docs/ui.md) |
| `public/pages/` | 화면마다 파일 하나 |

## 화면을 더할 때

1. `public/pages/<이름>.js`에서 `page({ title, text, side, tools, body })`를 돌려준다.
2. `public/app.js`의 `pages`에 넣는다. 상단 메뉴에도 보이게 하려면 `spaces`에도 넣는다.
3. 부품은 앱의 `#/parts`에서 골라 쓴다.

## 알아 둘 것

- `data/`와 `mockups/`에는 회사 지식 제목이 들어 있어 git에서 제외한다.
- 본부의 막힌 작업 카드는 보이지 않는다. 그 값은 운영자 접속 키가 필요한 작업 엔진에만 있다.
- 결정 단추는 본부를 직접 고치지 않는다. Claude Code나 Codex에 붙여 넣을 지시문을 복사한다.
- 새 프로젝트는 본부의 `projects.json`에 넣은 다음 `config.json`의 `projects`에 추가한다.
