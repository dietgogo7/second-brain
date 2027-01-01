# 외부에서 접속하기

앱은 이 PC에서 돌고, Cloudflare Tunnel이 외부 주소를 앱에 잇는다. 로그인은 Cloudflare Access가 맡고, 앱은 로그인 토큰을 한 번 더 확인한다. PC가 꺼지면 외부에서도 열리지 않는다. 앱은 Windows에 로그인해야 켜지므로, 먼저 `scripts/startup.ps1`로 자동 실행을 등록하고 PC를 다시 시작한 뒤에는 한 번 로그인한다.

## 누가 무엇을 보나

| | 주인(`owners`에 적은 이메일) | 손님(그 밖에 Access가 허용한 이메일) |
|---|---|---|
| 지식 | 전부 | 영역이 `개인`인 것만. 프로젝트 이름은 가린 지식과 이어지지 않은 것만 |
| 개발 이력 | 전부 | 개인 저장소와 개인 경험만 |
| 유튜브, 영상 요약과 메모, 개발본부, AI 실험실, 포트폴리오 초안 | 전부 | 보이지 않음 |
| 고치기, 새로고침 | 가능 | 불가 |

`config.local.json`에 적은 저장소는 영역과 상관없이 손님에게 보내지 않는다. 기준은 `src/guest.mjs`에 있다. 영역은 사람이 적은 값이므로, 손님을 초대하기 전에 `개인`으로 적힌 글에 회사 내용이 없는지 훑어본다.

## 로그인 없이 여는 곳

지금은 포트폴리오(`/portfolio/`)만 열 수 있다. 앱 본체, API, 지식은 열 수 없다. 앱과 Cloudflare 양쪽에서 열어야 하며, 한쪽만 열면 계속 막힌다.

1. `config.local.json`의 `access`에 `"open": ["portfolio"]`를 더하고 앱을 다시 켠다.
2. Zero Trust > Access controls > Applications에서 앱을 하나 더 만든다. 주소는 `brain.내도메인`, 경로는 `portfolio`, 정책은 Action `Bypass`, 대상은 `Everyone`. 원래 있던 앱은 고치지 않는다.
3. 로그인하지 않은 브라우저에서 `/portfolio/`는 열리고 `/`와 `/api/state`는 로그인 화면으로 가는지 확인한다.

닫으려면 `open`을 지우고 앱을 다시 켠 뒤, 2번에서 만든 앱을 지운다. `portfolio/site/`의 파일은 모두 공개되고 이 저장소에도 커밋되므로, 공개하지 않을 파일은 `portfolio/private/`에 둔다.

## 켜는 순서

주소를 잇기 전에 로그인부터 만든다.

1. Cloudflare에 도메인을 등록한다. 다른 곳에서 샀으면 네임서버를 Cloudflare 것으로 바꾼다.
2. 아래 [구글 로그인](#구글-로그인)대로 로그인 방법을 만든 다음, Zero Trust > Access controls > Applications에서 `Self-hosted and private` 앱을 만든다. 주소는 `brain.내도메인`, 정책은 Allow에 허용할 구글 이메일을 한 명씩 적는다. `Everyone`이나 로그인 방법만으로 허용하면 구글 계정이 있는 누구나 들어온다. 로그인 방법은 Google만 고르고 Apply instant authentication을 켠다. 토큰 서명은 기본값인 `RS256`을 그대로 둔다.
3. `config.local.json`에 아래를 더하고 앱을 다시 켠다. `외부 주소: https://…`가 찍히면 켜진 것이다. 값이 빠졌으면 이유를 찍고 외부 접속만 끈다.

   ```json
   "access": {
     "host": "brain.내도메인",
     "team": "Zero Trust 팀 이름(<팀>.cloudflareaccess.com의 앞부분)",
     "aud": "Access 앱의 Application Audience (AUD) Tag",
     "owners": ["내 이메일"]
   }
   ```

4. Networking > Tunnels에서 터널을 만들고, 나온 설치 명령을 관리자 터미널에서 실행한다. 명령에 든 토큰은 비밀번호처럼 다룬다.
5. 터널의 Routes > Add route > Published application에서 `brain.내도메인`을 `http://localhost:8130`에 잇는다. HTTP Host Header는 바꾸지 않는다. 바꾸면 앱이 요청을 막는다.
6. 휴대폰 데이터로 열어 로그인 화면이 먼저 나오는지, 허용하지 않은 이메일이 막히는지, 손님 이메일로는 위 표대로만 보이는지 확인한다.

사람을 더하거나 뺄 때는 Access 정책의 이메일만 고친다. 외부 접속을 끄려면 터널의 경로를 지우거나 `access`를 지우고 앱을 다시 켠다.

## 구글 로그인

앱에는 구글 키를 넣지 않는다. 구글 로그인은 Access가 처리하고, 앱은 Access가 알려 준 이메일로 주인과 손님을 가린다.

1. Cloudflare의 Zero Trust > Settings > Team name and domain에서 팀 이름을 확인한다.
2. [Google Cloud 콘솔](https://console.cloud.google.com/)에서 새 프로젝트를 만들고 APIs & Services > Credentials > Configure Consent Screen을 연다. 앱 이름과 이메일을 적고 대상은 `External`로 고른다.
3. Create OAuth client에서 `Web application`을 고르고 두 주소를 넣는다.
   - Authorized JavaScript origins: `https://<팀>.cloudflareaccess.com`
   - Authorized redirect URIs: `https://<팀>.cloudflareaccess.com/cdn-cgi/access/callback`
4. 게시 상태는 테스트 중이어도 된다. 이름, 이메일, 프로필만 받는 로그인은 테스트 사용자로 적지 않은 사람도 쓸 수 있다([Google 안내](https://support.google.com/cloud/answer/15549945)).
5. Zero Trust > Integrations > Identity providers > Add new identity provider에서 Google을 고르고 Client ID와 Client secret을 넣는다. secret은 비밀번호처럼 다루고 저장소에 적지 않는다.
6. 목록의 Google 옆 Test로 확인한다.

## 다른 서버로 옮기기

도메인, 로그인, 허용한 이메일은 Cloudflare에 있으므로 그대로 둔다.

1. 새 서버에 Node 22.13 이상과 앱을 놓고, git에 없는 `.env`, `config.local.json`, `data/`를 옮긴다. `data/`는 앱을 끄고 복사한다. 메모와 직접 적은 경험은 여기에만 있다.
2. `config.json`과 `config.local.json`이 가리키는 저장소와 개발본부도 같은 위치에 받고, 영상 요약을 쓰면 Codex CLI에 로그인한다.
3. 새 서버에서 `http://localhost:8130`이 열리는지 본다.
4. 새 서버에 같은 터널의 설치 명령을 실행하고, **옛 PC의 `cloudflared` 서비스는 바로 지운다**. 둘 다 켜 두면 요청이 어느 쪽으로 갈지 정할 수 없어 서로 다른 데이터가 보인다.
