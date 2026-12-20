# Daily English

매일 도착하는 영어 콘텐츠를 읽고, 듣고, 빈칸 퀴즈로 외우는 앱입니다. GitHub Pages로 배포됩니다.

https://leegihan11.github.io/daily-english-app/

## 콘텐츠

| 종류 | 폴더 | 만드는 곳 |
| --- | --- | --- |
| 상무님 보고 스크립트 | `content/report/` | 클라우드 예약 작업 「아침 상무님 보고 영어 스크립트」 |
| SPA 매일 패턴 | `content/spa/` | 클라우드 예약 작업 「SPA 매일 패턴 (출퇴근용)」 |

예약 작업이 매일 오전 6시 무렵 그날 콘텐츠를 JSON으로 추가하고 `main`에 푸시하면, Pages가 다시 배포되어 앱에 나타납니다. 형식은 [content/README.md](content/README.md)에 있고, 커밋 전에 `python3 scripts/check_content.py`로 검사합니다.

## 기능

- **홈**: 오늘 콘텐츠, 연속 학습일과 최근 7일, 복습할 문장 수, 지난 학습 목록(종류별 거르기, 최근 퀴즈 점수).
- **읽고 듣기**: 영어·뜻 가리기(줄을 누르면 그 줄만 보임), 문장 저장(별), 이전·다음 날로 이동.
- **듣기**: 브라우저 음성 합성을 씁니다. 기기에 영어 음성이 있을 때만 듣기 버튼이 나타나고, 문장별 듣기와 섹션 전체 듣기(읽는 줄 강조), 목소리·속도 선택, 따라 말하기(문장마다 방금 들은 길이만큼 쉼)를 지원합니다. 영어 음성이 없으면 설정 화면이 설치 방법을 알려 줍니다.
- **빈칸 퀴즈**: 콘텐츠의 `key` 표현이 빈칸이 됩니다. 선택형(숫자 키 1–4)·입력형, 한 번에 10·20문제·전부, 틀린 문제만 다시 풀기.
- **복습**: 퀴즈에서 틀린 문장과 저장한 문장을 모아 다시 풉니다. 틀린 문장은 맞히면 목록에서 빠집니다.
- **설정**: 글자 크기, 퀴즈 방식, 앱 설치 안내, 학습 기록 백업·불러오기·지우기.
- 다크 모드(기기 설정을 따름), 홈 화면 설치(PWA), 한 번 연 콘텐츠는 오프라인에서도 열림.

학습 기록은 이 기기 브라우저의 `localStorage`(`daily-english` 키 하나)에만 저장됩니다. 기기를 바꿀 때는 설정의 백업 파일로 옮깁니다.

## 구조

빌드 없이 브라우저가 바로 읽는 ES 모듈입니다. 애니메이션은 [anime.js](https://animejs.com), 글꼴은 Pretendard(둘 다 CDN).

| 파일 | 하는 일 |
| --- | --- |
| `index.html` · `style.css` | 화면 틀과 스타일. 색·크기는 `:root` 토큰으로만 씀 |
| `sw.js` · `manifest.webmanifest` · `icons/` | 홈 화면 설치와 오프라인. 같은 출처는 네트워크 먼저, CDN은 캐시 먼저 |
| `js/main.js` | 주소(`#/…`) 해석, 화면 고르기, 공통 이벤트 위임 |
| `js/views/` | 화면 하나에 파일 하나: `home` · `read` · `quiz` · `review` · `settings` |
| `js/types/` | 콘텐츠 종류 하나에 파일 하나. 읽기 화면 HTML과 퀴즈 문장을 만듦 |
| `js/store.js` | 설정·기록·복습 저장. 설정 항목과 허용 값은 `SETTINGS` 한곳에 있음 |
| `js/speech.js` | 영어 음성 찾기와 순서대로 읽기 |
| `js/content.js` | `content/` JSON 불러오기와 캐시 |
| `js/ui.js` · `js/motion.js` · `js/util.js` | 공용 HTML 조각, 애니메이션, 날짜·문자열 도구 |

콘텐츠 종류를 더하는 방법은 [js/types/index.js](js/types/index.js) 맨 위에 있습니다. 설정 항목을 더할 때는 `js/store.js`의 `SETTINGS`에 넣고 `js/views/settings.js`에 한 줄을 더합니다.

## 로컬에서 보기

```
python -m http.server 8765
```
