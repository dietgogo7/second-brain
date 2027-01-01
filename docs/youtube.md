# 유튜브

두 가지를 읽는다. **담은 영상**은 남기려고 재생목록에 넣은 것이고 한 시간마다 맞춘다. **본 기록**은 전체 시청 기록이고 테이크아웃이 내보낼 때만 늘어난다.

## 재생목록

읽을 목록은 git에서 제외한 `config.local.json`에 적는다. `id`는 재생목록 주소의 `list=` 뒤에 있는 값이다.

```json
{ "youtube": { "playlists": [{ "id": "PL…", "name": "지식" }] } }
```

- YouTube에서 공개 범위가 `공개`나 `일부 공개`여야 한다. 비공개 목록은 API 키만으로 읽을 수 없다.
- 앱을 쓰는 동안 한 시간마다 읽는다. 바로 보려면 유튜브 화면에서 새로고침을 누른다.
- YouTube에 있는 그대로 맞춘다. 목록에서 뺀 영상은 앱에서도 빠진다.

## 본 기록

### 왜 이 방법인가

- YouTube Data API는 시청 기록을 내주지 않는다. Google 문서도 [접근할 수 없다](https://developers.google.com/youtube/v3/revision_history)고 적는다.
- 시청 기록을 주는 Data Portability API는 [지원 국가](https://support.google.com/accounts/answer/14452558)에 한국이 없다.
- 남는 공식 경로는 [Google 테이크아웃](https://support.google.com/accounts/answer/3024190)이다. 2개월마다 1년 동안 자동으로 내보내고 Drive에 넣을 수 있다.
- 로그인 쿠키를 도구에 넘겨 시청 기록 화면을 긁는 방식은 계정 위험이 있어 쓰지 않는다.

```text
테이크아웃 예약 내보내기 → Drive의 Takeout 폴더 ─┐
직접 받은 압축 파일 → 다운로드 폴더, data/inbox ─┴→ 적재 → data/youtube.db → 유튜브 화면
                                     YouTube Data API(영상 정보) ─┘
```

### 준비

1. **테이크아웃**: [YouTube만 고른 화면](https://takeout.google.com/settings/takeout/custom/youtube)에서 전송은 `Drive에 추가`, 빈도는 `2개월마다 1년간`으로 정한다. 기록 형식은 JSON과 HTML을 모두 읽는다. HTML은 한국어와 영어 화면에서 받은 것만 읽으므로 JSON이 더 안전하다.
2. **Google Cloud 프로젝트**: [콘솔](https://console.cloud.google.com/projectcreate)에서 만들고 [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com)와 [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com)를 켠다.
3. **API 키**: [사용자 인증 정보](https://console.cloud.google.com/apis/credentials)에서 API 키를 만들고 API 제한을 YouTube Data API v3 하나로 둔다. `.env`의 `YOUTUBE_API_KEY`에 넣는다.
4. **서비스 계정**: [서비스 계정](https://console.cloud.google.com/iam-admin/serviceaccounts)을 역할 없이 만들고 키 탭에서 JSON 키를 받아 `data/google-key.json`으로 옮긴다.
5. **공유**: Drive의 Takeout 폴더를 서비스 계정 메일에 `뷰어`로 공유한다. 이 계정은 공유받은 폴더만 볼 수 있다.

키가 하나도 없어도 압축 파일을 다운로드 폴더에 두면 적재된다.

### 실행

```
npm run youtube                                        # 한 번
powershell -ExecutionPolicy Bypass -File scripts/schedule.ps1          # 6시간마다 예약
powershell -ExecutionPolicy Bypass -File scripts/schedule.ps1 -Remove  # 예약 지우기
```

서버로 옮길 때는 같은 명령을 cron에 건다. Drive 키와 API 키만 있으면 PC 없이 돈다.

## 정한 것

- 같은 영상이라도 본 시각이 다르면 따로 센다. 같은 파일을 여러 번 넣어도 늘지 않는다.
- 광고로 표시된 줄, 게시물, 검색 기록은 넣지 않는다. YouTube Music은 적재하지만 화면의 수에는 넣지 않는다.
- 내용이 잘못된 파일은 이유를 남기고 다시 열지 않는다. 연결이 끊긴 것은 다음 실행에서 다시 읽는다.
- 영상 정보는 최근 1년에 본 영상만, 마지막에 본 것부터 한 번에 5,000개씩 채운다. 오래된 것까지 채우면 기한 안에 다 새로 읽을 수 없다.
- API로 받은 영상 정보는 28일마다 새로 읽고, 볼 수 없게 된 영상의 정보는 지운다. YouTube 정책의 보관 기한이 30일이다.
- `data/`는 git에 올리지 않는다.

## 나중에 할 일

본 기록은 AI 브라우저나 browser-use 같은 도구로 시청 기록 화면을 읽는 방식으로 바꾼다(2027-01-01 사용자 결정). 만들기 전에 정할 것:

- 로그인은 이 PC의 전용 브라우저 프로필에서 사용자가 직접 하고, 쿠키나 비밀번호를 도구나 외부 서비스에 넘기지 않는다.
- YouTube 약관은 자동화된 접근을 제한한다. 계정에 생길 수 있는 영향을 먼저 확인하고, 실행 간격과 읽는 범위를 작게 잡는다.
- 시청 기록 화면에는 날짜만 있고 시각이 없을 수 있다. 본 시각으로 겹침을 가리는 지금 방식과 어떻게 맞출지 정한다.
- 바꾸기 전까지는 테이크아웃을 그대로 쓴다.

## 알아 둘 한계

- 기록은 내보낸 날까지만 있다. 예약 내보내기는 2개월마다라서 최근 기록은 그만큼 늦다.
- 얼마나 오래 봤는지는 들어 있지 않다.
- 예약 내보내기는 1년 뒤 끝나므로 다시 신청해야 한다.
