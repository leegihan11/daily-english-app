# Daily English

매일 도착하는 영어 콘텐츠를 읽고, 듣고, 빈칸 퀴즈로 외우는 앱입니다. GitHub Pages로 배포됩니다.

https://leegihan11.github.io/daily-english-app/

## 콘텐츠

| 종류 | 폴더 | 만드는 곳 |
| --- | --- | --- |
| 상무님 보고 스크립트 | `content/report/` | 클라우드 예약 작업 「아침 상무님 보고 영어 스크립트」 |
| SPA 매일 패턴 | `content/spa/` | 클라우드 예약 작업 「SPA 매일 패턴 (출퇴근용)」 |

예약 작업이 매일 오전 6시 무렵 그날 콘텐츠를 JSON으로 추가하고 `main`에 푸시하면, Pages가 다시 배포되어 앱에 나타납니다. 형식은 [content/README.md](content/README.md)에 있고, 커밋 전에 `python3 scripts/check_content.py`로 검사합니다.

## 앱

- `index.html` · `style.css` · `script.js`: 빌드 없는 정적 페이지. 애니메이션은 [anime.js](https://animejs.com), 글꼴은 Pretendard(CDN).
- 읽고 듣기: 문장별 듣기(브라우저 음성 합성), 섹션 전체 듣기, 영어/뜻 가리기(줄을 누르면 그 줄만 보임).
- 빈칸 퀴즈: 콘텐츠의 `key` 표현이 빈칸이 됩니다. 선택형·입력형, 10문제씩, 틀린 문제 다시 풀기. 최근 점수는 이 기기의 브라우저에 저장됩니다.

로컬에서 보려면 폴더에서 정적 서버를 띄웁니다.

```
python -m http.server 8765
```
