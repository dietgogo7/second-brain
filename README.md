# 세컨 브레인

배운 것(Notion), 정한 것(GitHub의 결정 문서), 본 것(유튜브), 만드는 것(개발본부), 해 온 것(개발 이력)을 한 화면에서 보는 개인용 로컬 앱이다. 원본은 Notion과 각 저장소에 그대로 두고 읽기만 한다.

## 실행

```
npm start      # http://localhost:8130
npm run youtube  # 시청 기록 한 번 적재
npm test
```

Node 22.13 이상이 필요하고 설치할 패키지는 없다.

PC에 로그인할 때 저절로 켜지게 하려면 한 번 등록한다. 창 없이 돌고, 꺼지면 5분 안에 다시 켜진다.

```
pwsh scripts/startup.ps1           # 등록
pwsh scripts/startup.ps1 -Restart  # 코드나 설정을 고친 뒤 다시 켠다
pwsh scripts/startup.ps1 -Remove   # 해제하고 앱도 끈다
```

`Stop-ScheduledTask`로는 앱이 꺼지지 않으니 쓰지 않는다.

## Notion 연결

1. Notion에서 내부 연결을 만들고 콘텐츠 읽기 권한만 켠다.
2. Knowledge와 Projects 데이터베이스에 그 연결을 추가한다.
3. `.env.example`을 `.env`로 복사하고 `NOTION_TOKEN`을 채운 뒤 앱을 다시 켠다.

토큰이 없으면 `data/knowledge.json`에 있는 사본을 보여 준다. 토큰이 있으면 한 시간마다 새로 읽고, 본문은 글을 열 때 읽는다.

## GitHub 결정 문서

이 PC에 받아 둔 저장소에서 `YYYY-MM-DD-제목.md` 문서를 읽는다. 작업하는 저장소는 건드리지 않으므로 최신으로 보려면 그 저장소에서 `git pull`을 한다. 저장소를 더하려면 `config.json`의 `docs`에 한 줄 넣는다.

| 값 | 뜻 |
|---|---|
| `dir` | 이 폴더에서 본 문서 위치 |
| `concept` | 제목에서 개념을 찾지 못한 문서를 둘 곳. `src/classify.mjs`의 이름 가운데 하나 |
| `area` | `개인`(기본) 또는 `회사` |
| `cards` | 프로젝트마다 소개 문서가 하나씩 있는 폴더. 지도에서 프로젝트를 누르면 보인다. 결정은 머리 정보의 `projects`로 프로젝트에 잇는다 |
| `pull` | `true`면 읽기 전에 새로 받는다. `data/repos/`에 따로 받은 앱 전용 사본에만 쓴다 |

이름이나 내용을 공개하면 안 되는 저장소는 `config.json`이 아니라 `config.local.json`에 같은 모양(`{ "docs": [] }`)으로 적는다. 이 파일과 `data/`는 커밋되지 않는다. 외부에서 접속하게 하려면 [docs/external.md](docs/external.md)의 순서대로 로그인부터 둔다.

## 자동 갱신

앱이 켜져 있으면 화면을 열지 않아도 저절로 새로 읽는다. 앱이 1분마다 차례가 된 원본을 찾는다.

| 원본 | 간격 |
|---|---|
| 결정 문서, 개발본부 | 10분 |
| Notion, 개발 이력, 유튜브 재생목록과 새 테이크아웃 파일 | 1시간 |
| 백업 | 하루 |

- 읽지 못하면 10분 뒤에 다시 해 보고, 그동안은 마지막으로 읽은 값을 보여 준다.
- 마지막으로 읽은 때와 다음 차례, 실패한 이유는 앱의 `연결` 화면에 있다.
- 작업하는 저장소는 이 PC에 있는 상태로 읽는다. GitHub에서 새로 받지는 않는다.
- 같은 일을 두 번 하지 않도록 `scripts/schedule.ps1`의 유튜브 예약은 앱을 늘 켜 두지 않을 때만 쓴다.

## 백업

영상 요약과 메모, 지운 영상, 직접 적은 경험은 이 앱에만 있다. `config.local.json`에 폴더를 적으면 하루에 한 번 JSON 파일로 남긴다. 앱과 다른 디스크를 고른다.

```json
{ "backup": { "dir": "D:/backups/second-brain" } }
```

- 바뀐 것이 있을 때만 새 파일을 만들고, 최근 60개를 남긴다.
- 메모가 그대로 들어가므로 공유 폴더나 저장소 안에는 두지 않는다.
- 되살릴 때는 `npm run restore`를 쓴다. 없어진 것만 채우고 지금 있는 기록은 덮어쓰지 않는다. 특정 파일을 쓰려면 `npm run restore -- <파일>`로 적는다.

## 유튜브 연결

키 발급, 주기 실행, 영상 요약, 한계는 [docs/youtube.md](docs/youtube.md)에 있다.

## 개발 이력

- **개발 스펙**: `config.json`의 `repos`에 적은 저장소(의존 목록, 파일 종류)와 프로젝트 소개 문서의 `기술 스택`에서 써 본 기술을 찾는다. 찾을 기술은 `src/devlog/tech.mjs`에 한 줄씩 더하고, 같은 이름의 아이콘을 `public/logos.js`에 넣는다. 배운 글은 이미 써 본 기술에만 이어 붙인다.
- **히스토리**: 달마다 커밋 수, 정한 것과 배운 것, 해결한 문제를 모은다.
- **직접 적기**: 저장소에 없는 지난 경험은 화면에서 적는다. `data/devlog.db`에 쌓이고 적은 기술은 개발 스펙에도 나타난다. 이 파일은 원본이 따로 없으므로 [백업](#백업)한다.

공개하지 않을 저장소는 `config.local.json`의 `repos`에 같은 모양으로 적는다.

## AI 활용

할 일마다 어떤 AI 도구를 쓰고 어떻게 부르는지 모은 화면이다. 내용은 `content/ai.json`에 직접 적고, 고치면 앱을 다시 켜지 않아도 1분 안에 화면에 나온다.

| 값 | 뜻 |
|---|---|
| `by` | 목록 오른쪽에 보일 도구. `public/logos.js`에 같은 이름의 아이콘이 있으면 아이콘으로, 없으면 글자로 나온다 |
| `first`, `others` | 먼저 쓸 것과 다른 선택. `[이름, 쓰는 때]`이고 세 번째 칸에 다른 할 일의 `id`를 적으면 그리로 이어진다 |
| `say` | 그대로 복사해 쓸 말 |
| `notes` | 이어진 지식의 ID. 회사 지식의 제목이 커밋되지 않도록 제목은 적지 않는다 |
| `used`, `counted` | 사용 횟수와 센 날짜. 저절로 늘지 않으므로 다시 세면 둘 다 고친다 |
| `added` | 새로 만든 날짜. 2주 동안 "새로 만듦"이 붙는다 |

`icon`은 `public/ui.js`의 이름을 쓴다. 손님에게는 보이지 않는다.

## AI 실험실

AI와 만들어 본 페이지와 놀이를 만든 날짜별로 모은 화면이다. `data/lab/`에 작업물마다 폴더를 하나씩 넣으면 앱을 다시 켜지 않아도 1분 안에 나온다. 폴더 이름은 영문 소문자, 숫자, `-`만 쓴다.

| 파일 | 뜻 |
|---|---|
| `index.html` | 누르면 열리는 페이지. 그림, 스크립트, 글꼴도 같은 폴더에 넣는다 |
| `lab.json` | `title`, `made`(예: `2027-01-01`), `kind`(놀이, 그림처럼 고르기에 쓸 종류), `text`. `tech`는 쓴 기술의 목록이고, `lead`를 `true`로 적으면 그날의 맨 앞에 온다 |
| `cover.webp` | 카드에 보일 그림. 16:10. `png`와 `jpg`도 된다 |

값이 빠진 폴더는 화면 아래에 이유와 함께 나온다. 작업물은 바깥 주소와 앱의 API에 요청을 보내지 못하지만 앱과 같은 주소에서 열리므로, 직접 만든 것만 넣는다. 손님에게는 보이지 않는다. `data/`는 커밋되지 않으니 원본은 따로 보관한다.

## 구조

| 경로 | 하는 일 |
|---|---|
| `config.json` | 포트, 본부 위치, Notion 데이터베이스, 프로젝트의 그림과 관련 개념 |
| `server.mjs` | 로컬 서버. `127.0.0.1`에서만 열린다 |
| `src/access.mjs`, `src/guest.mjs` | 외부 주소로 온 사람의 로그인 확인과 손님에게 보일 값 고르기 |
| `src/notion.mjs` | Notion 목록과 본문 읽기 |
| `src/config.mjs` | `config.json`과 이 PC에만 두는 `config.local.json` 읽기 |
| `src/docs.mjs` | 저장소의 결정 문서 읽기 |
| `src/knowledge.mjs` | 둘을 합쳐 지식 한 벌로 만든다 |
| `src/classify.mjs`, `src/layout.mjs` | 제목으로 개념을 나누고 지도의 자리를 정한다 |
| `src/studio.mjs` | 본부의 `scripts/brief.mjs --json`을 읽는다 |
| `src/youtube/` | 테이크아웃 파일을 읽어 `data/youtube.db`에 적재한다. 앱, `npm run youtube`, 예약 작업이 같은 코드를 쓴다 |
| `src/youtube/summary.mjs` | 고른 영상을 차례로 요약한다 |
| `src/gemini.mjs`, `src/codex.mjs` | 영상을 직접 보는 Gemini와, 키가 없을 때 설명만 읽는 Codex CLI를 부른다 |
| `src/devlog/` | 저장소와 소개 문서에서 기술과 이력을 찾고, 직접 적은 경험을 보관한다 |
| `content/ai.json`, `src/ai.mjs` | AI 활용의 내용과, 고친 내용을 바로 읽는 코드 |
| `src/lab.mjs` | AI 실험실의 작업물 폴더 읽기 |
| `src/backup.mjs` | 이 앱에만 있는 기록을 백업하고 되살린다 |
| `src/clock.mjs` | 1분마다 원본을 살펴 차례가 된 것을 새로 읽게 한다 |
| `src/source.mjs` | 읽은 값을 `data/`에 보관하고 오래되면 뒤에서 새로 읽는다. 개발본부와 결정 문서는 10분, Notion은 1시간 |
| `portfolio/site/` | 포트폴리오 페이지. 앱이 `/portfolio/`로 보여 주고, 고치면 바로 반영된다 |
| `public/app.js` | 주소로 화면을 고르고 상단 바와 클릭을 맡는다 |
| `public/map.js` | 지식 지도. 캔버스에 그리고 확대와 이동을 맡는다 |
| `public/ui.js`, `public/css/` | 공통 부품과 모양. 규칙은 [docs/ui.md](docs/ui.md) |
| `public/pages/` | 화면마다 파일 하나 |

## 화면을 더할 때

1. `public/pages/<이름>.js`에서 `page({ title, text, side, tools, body })`를 돌려준다.
2. `public/app.js`의 `pages`에 넣는다. 상단 메뉴에도 보이게 하려면 `spaces`에도 넣는다.
3. 부품은 앱의 `#/parts`에서 골라 쓴다.

## 알아 둘 것

- `data/`와 `mockups/`에는 회사 지식 제목이 들어 있어 git에서 제외한다. `portfolio/private/`에는 회사 업무를 어디까지 공개할지 검토한 글이 있어 함께 제외한다.
- `data/youtube.db`의 메모와 `data/devlog.db`의 경험은 이 앱에만 있다. 나머지는 원본에서 다시 읽을 수 있다.
- 본부의 막힌 작업 카드는 보이지 않는다. 그 값은 운영자 접속 키가 필요한 작업 엔진에만 있다.
- 결정 단추는 본부를 직접 고치지 않는다. Claude Code나 Codex에 붙여 넣을 지시문을 복사한다.
- 새 프로젝트는 본부의 `projects.json`에 넣은 다음 `config.json`의 `projects`에 추가한다.
