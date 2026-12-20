# 콘텐츠 형식

앱(`index.html`)은 이 폴더의 JSON만 읽는다. 클라우드 예약 작업이 매일 아래 형식으로 파일을 추가하고 `main`에 푸시한다.

```
content/
  report/index.json         상무님 보고 스크립트 목록
  report/YYYY-MM-DD.json    그날의 상무님 보고 스크립트
  spa/index.json            SPA 매일 패턴 목록
  spa/YYYY-MM-DD.json       그날의 SPA 매일 패턴
```

- 날짜는 한국 날짜(Asia/Seoul)다. 파일 이름, `date`, 목록의 `date`가 모두 같아야 한다.
- `index.json`은 `[{"date": "YYYY-MM-DD", "title": "..."}]` 배열이다. 최신 날짜가 맨 앞에 오고, `title`은 그날 파일의 `title`과 같다. 같은 날짜를 다시 만들면 파일과 항목을 바꿔 쓴다.
- 커밋 전에 `python3 scripts/check_content.py`를 실행하고, 오류가 없을 때만 커밋한다.
- JSON은 UTF-8, 들여쓰기 2칸으로 쓴다. 영어 문장 안의 아포스트로피·따옴표는 문서에 쓴 글자 그대로 둔다.

## 문장 (line)

영어 문장 하나와 그 뜻. 읽기 화면의 한 줄이자 빈칸 퀴즈의 한 문제다.

```json
{ "en": "I'd like to share a brief update on humanoid robot safety.", "ko": "휴머노이드 로봇 안전에 관해 간단히 보고드리겠습니다.", "key": "I'd like to share a brief update" }
```

- `key`: 퀴즈에서 빈칸이 되는 표현. `en` 안에 글자 그대로(대소문자·아포스트로피 포함) 들어 있어야 한다. 외울 가치가 있는 2~8단어의 패턴·연어·업무 표현을 고른다. 문장 전체, 관사·전치사 한 단어는 고르지 않는다.
- 선택: `tag`(예: `"Part 1 · 출퇴근"`), `note`(예: `"변형: notice + 대상 + -ing"`).

## report — 상무님 보고 스크립트

```json
{
  "date": "2026-12-21",
  "title": "휴머노이드는 비상정지하면 넘어진다 → 단계별 정지가 필요",
  "source": { "title": "Runtime Safety and Emergency Stops on a Full-Size Humanoid", "url": "https://arxiv.org/abs/2611.15928", "publisher": "arXiv", "published": "2026-11-11" },
  "script": [ { "en": "...", "ko": "...", "key": "..." } ],
  "patterns": [ { "frame": "I'd like to share a brief update on ___.", "use": "보고를 시작할 때", "example": { "en": "...", "ko": "...", "key": "..." } } ],
  "words": [ { "en": "roll out", "ko": "도입하다" } ],
  "plain": [ { "ko": "실증", "en": "test it on a real line" } ],
  "qa": [ { "q": { "en": "How much would it cost?", "ko": "비용은 얼마나 들까요?" }, "a": { "en": "...", "ko": "...", "key": "..." } } ]
}
```

- `title`: 한 줄 요약(한국어 40자 안팎).
- `script`: 보고 스크립트 문장 순서대로, `ko`는 1:1 번역. 모든 문장에 `key`.
- `patterns`: 핵심 패턴. `example`에 `key`(틀이 쓰인 부분).
- `words`: 단어·표현. `plain`: 어려운 한국말 → 쉬운 영어.
- `qa`: 상무님 예상 질문과 모범 답. `a`에 `key`.

## spa — SPA 매일 패턴

```json
{
  "date": "2026-12-21",
  "title": "Day 20 · Part 2 설명형 — 전기차 배터리 재활용",
  "day": 20,
  "round": 1,
  "sentences": [
    {
      "tag": "Part 1 · 출퇴근",
      "en": "...", "ko": "...", "key": "helps me spot problems",
      "frame": "help + 사람 + 동사원형",
      "examples": [ { "tag": "Part 4 · 원격근무", "en": "...", "ko": "...", "key": "...", "note": "변형: ..." } ]
    }
  ],
  "answer": {
    "label": "Part 2 · 설명형",
    "scope": "Part 2 지문 요약 · 요약 전체 + Check-up 한 줄 · 문장 ③④⑨ 포함",
    "question": { "en": "...", "ko": "..." },
    "passage": { "en": "...", "ko": "..." },
    "scenes": [ { "label": "사진 A", "text": "한국어 3~5줄을 줄바꿈(\n)으로" } ],
    "chart": { "title": "...", "unit": "%", "caption": "가상 데이터", "labels": ["2022", "2023", "2024"], "series": [ { "name": "...", "values": [12, 18, 25] } ] },
    "lines": [ { "en": "...", "ko": "...", "key": "..." } ],
    "checkup": { "q": { "en": "...", "ko": "..." }, "a": { "en": "...", "ko": "...", "key": "..." } },
    "flow": "핵심 → 주요 내용 1 → 주요 내용 2 → 마무리"
  },
  "sources": [ { "title": "...", "url": "https://..." } ]
}
```

- `title`: `Day N · Part X 유형 — 주제`.
- `sentences`: 오늘 외울 문장. `key`는 굵게·주황 배경으로 칠한 패턴 부분. `examples`는 응용 예문 3개, 각각 `key`(같은 틀 부분).
- `answer.lines`: 모범 답변(Part 2는 모범 요약)을 문장 단위로 나누고 `ko`를 1:1로 붙인다. 오늘 문장에서 온 패턴이 든 문장에는 그 부분을 `key`로 단다.
- `passage`·`checkup`은 Part 2 날만, `scenes`는 Part 5 사진 날만, `chart`는 Part 5 그래프 날만 넣고, 그 밖의 날은 키를 빼거나 `null`로 둔다.
- `chart.series`는 1~3개, 각 `values`는 `labels`와 개수가 같은 숫자 배열.
- `sources`: 실제 사실·통계를 쓴 날의 출처. 없으면 `[]`.
