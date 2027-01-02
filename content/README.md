# 콘텐츠 형식

앱(`index.html`)은 이 폴더의 JSON만 읽는다. 클라우드 예약 작업이 매일 아래 형식으로 파일을 추가하고 `main`에 푸시한다. `mine/`은 예약 작업이 아니라, 사용자가 대화에서 패턴을 물어보거나 교재 사진을 보낼 때마다 Claude가 더한다(저장소 맨 위 `CLAUDE.md`).

```
content/
  report/index.json         상무님 보고 스크립트 목록
  report/YYYY-MM-DD.json    그날의 상무님 보고 스크립트
  spa/index.json            SPA 매일 패턴 목록
  spa/YYYY-MM-DD.json       그날의 SPA 매일 패턴
  mine/index.json           내 패턴 자산 목록 (항목마다 count)
  mine/YYYY-MM-DD.json      그날 대화에서 모은 패턴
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
- 선택: `tag`(예: `"Part 1 · 출퇴근"`), `note`(예: `"변형: notice + 대상 + -ing"`), `more`(아래).

## 💡 더 알기 (more)

문장(line)·단어 쌍(words·plain의 `{en, ko}`)·패턴(`patterns[]`)에 붙일 수 있는 선택 필드. 앱에서 뜻 아래 '💡 더 알면 좋은 것' 칩이 되고, 누르면 말풍선으로 열린다. 빈칸 퀴즈에서는 답한 뒤에 펼쳐 보여 준다.

```json
"more": [
  "발음은 '파-버r-티'예요. 강세는 첫 음절 PA에 있어요.",
  "형용사 poor ↔ 명사 poverty. 같은 짝: rich ↔ wealth, safe ↔ safety."
]
```

- 비어 있지 않은 문자열 배열, 항목 1~3개. 한 항목은 한두 문장의 한국어(영어 예시는 그대로).
- 본문에 이미 있는 뜻을 되풀이하지 말고 '알면 한 단계 올라가는 것'만 쓴다: 발음·강세, 뉘앙스 차이, 비슷한 표현, 흔한 실수(✗ 표시), 같이 쓰는 말, 시제·어순 주의.
- 모든 줄에 달지 않는다. 정말 도움이 되는 줄에만.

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
- `answer.points`(선택): 고득점 포인트, 한국어 문자열 배열. 답변 아래 목록으로 보인다.
- `swaps`·`answer.frames`: 바꿔 말하기(아래). 2027-01-03부터 문장마다 1개, 답변에 2개가 꼭 있어야 한다.
- `review`(선택): 교재 복습판일 때, 재료로 쓴 교재 날(`content/mine`에서 `book`이 있는 파일)의 날짜. 앱이 그 교재로 가는 링크를 보여 준다. 복습 문장의 `tag`는 `"복습 · Part 4 · 원격근무"`, 새 문장은 `"새 · Part 1 · 출퇴근"`처럼 앞에 붙인다.
- `chart.series`는 1~3개, 각 `values`는 `labels`와 개수가 같은 숫자 배열.
- `sources`: 실제 사실·통계를 쓴 날의 출처. 없으면 `[]`.

## 🔁 바꿔 말하기 (swaps)

앱의 3단계. 외운 문장·답변의 틀은 그대로 두고 대상만 바꿔 소리 내어 말한 뒤 모범 답과 견준다. spa와 교재 날(mine)이 같은 형식을 쓴다.

```json
{
  "sentences": [ { "en": "...", "swaps": [
    { "title": "24시간 헬스장", "change": [ { "from": "이 가게", "to": "이 헬스장" }, { "from": "매일 아침 손으로 면을 뽑음", "to": "문을 닫지 않음" } ], "lines": [ { "en": "...", "ko": "...", "key": "..." } ] }
  ] } ],
  "answer": { "lines": [ "…5줄…" ], "frames": [ "___ is one of my favorite neighborhood spots, and I stop by ~", "…5개…" ], "swaps": [
    { "title": "미용실", "change": [ "…5개, 줄마다 하나…" ], "lines": [ "…5줄…" ] },
    { "title": "24시간 헬스장", "change": [ "…" ], "lines": [ "…" ] }
  ] }
}
```

- 개수는 늘 같다: 문장마다 1개, 답변마다 2개.
- `title`: 무엇으로 바꾸는지. `change`: 바꿀 것을 짧은 한국어로(`from` → `to`, 안에 화살표를 또 쓰지 않는다). `lines`: 모범 답, 모두 `key`.
- 문장: `lines` 1줄, `change` 1~3개. 답변: `lines`·`change`·`frames`의 수가 모두 `answer.lines`와 같아 줄마다 짝이 맞는다.
- `frames`: 답변 줄마다 그대로 쓸 틀. 바뀌는 곳은 `___`·`~`로 비운다.

## mine — 내 패턴 자산

사용자가 대화에서 물어본 패턴, 그리고 사용자가 보낸 SPA 교재 사진으로 만든 학습 세트. 하루에 한 파일이고, 같은 날 또 물어보면 그 파일의 `patterns`에 이어 붙인다. 앱의 '패턴' 탭(`#/patterns`)이 모든 날을 합쳐 한 목록으로 보여 준다.

`index.json` 항목에는 그날 패턴 수 `count`가 더 있다: `{ "date": "2026-12-21", "title": "...", "count": 5 }`. 교재 날에는 `"book": true`도 적는다(홈의 '최근 교재' 카드와 종류 이름이 이걸 본다).

```json
{
  "date": "2026-12-21",
  "title": "Poverty 자막에서 — 이유·확장·비례·결과·눈에 띄는 점 패턴 5개",
  "from": "영상 자막 'Part of what makes poverty so difficult to tackle'",
  "patterns": [
    {
      "frame": "Part of what makes ___ so ___ (to V) is that ~",
      "meaning": "~가 그렇게 ~한 이유 중 하나는 ~야",
      "use": "Part 4 원인·이유, Part 1 업무가 힘든 점 · 이유를 하나 꺼내고 하나 더 붙일 때",
      "tip": "...",
      "more": ["..."],
      "examples": [ { "tag": "SPA · Part 4 사회 이슈", "en": "...", "ko": "...", "key": "...", "more": ["..."] } ]
    }
  ],
  "words": [ { "en": "poverty", "ko": "가난, 빈곤", "more": ["..."] } ],
  "answer": { "label": "Part 4 · 사회 이슈", "question": { "en": "...", "ko": "..." }, "lines": [ { "en": "...", "ko": "...", "key": "..." } ] }
}
```

- `title`: 그날 출발점과 패턴 수(한국어 40자 안팎). 같은 날 패턴을 더하면 제목과 `count`를 함께 고친다.
- `from`(선택): 사용자가 가져온 자막·문장·질문.
- `patterns`: `frame`(틀, `___`·`~`로 빈자리), `meaning`(뜻), `use`(선택, 언제 쓰나), `tip`(선택, 고득점 요령), `more`(선택), `examples`(SPA 예문 2~3개 + 회화 1개, 모두 `key`).
- 같은 패턴은 한 번만 모은다. `frame`이 이미 다른 날에 있으면(대소문자·문장부호 무시) 검사가 실패한다. 새로 만들지 말고 그 패턴의 `examples`나 `more`에 더한다.
- `words`(선택): 단어·표현 `{en, ko, more?}`. `answer`(선택): 그날 패턴을 엮은 모범 답변. `lines`의 `key`는 선택.

### 교재 날 (book)

사용자가 SPA 교재 사진을 보낸 날은 아래 필드가 더 있다(만드는 법은 `CLAUDE.md`). 다음 날 아침부터 예약 작업 「SPA 매일 패턴」이 `book`이 있는 가장 최근 날을 교재 복습판의 재료로 쓴다.

```json
{
  "book": { "unit": "Unit 7 · Part 4 찬반 의견", "pages": "p.88–91", "points": ["첫 문장에 입장을 분명히 말한다.", "..."] },
  "sentences": [ { "tag": "Part 4 · 원격근무", "en": "...", "ko": "...", "key": "...", "frame": "let + O + 동사원형", "examples": [ { "tag": "...", "en": "...", "ko": "...", "key": "..." } ] } ],
  "answers": [ { "label": "Part 4 · 찬반", "scope": "...", "question": { "en": "...", "ko": "..." }, "lines": [ { "en": "...", "ko": "...", "key": "..." } ], "flow": "...", "points": ["..."] } ]
}
```

- `book`: `unit`(교재 단원·Part·유형), `pages`(선택), `points`(선택, 이 페이지의 요점을 내 말로 쓴 한국어 문자열 배열).
- `sentences`: 외울 문장. spa의 `sentences`와 같은 형식(문장·`frame`·응용 예문, 모두 `key`). 문장마다 `swaps` 1개.
- `origin`: 문장과 패턴마다 꼭 적는다. 교재 어느 원문을 활용했고 어느 칸에 적는지("p.20 Level 5 Step 1 문장을 활용 · p.19 Step 1에 적기"). 패턴은 교재 쪽 순서로 놓는다. 원문 자체는 옮기지 않는다.
- `answers[].lines[].step`: 교재의 칸 이름("Step 1 · 소개", "Key Detail 1"). 이어진 같은 이름끼리 한 묶음으로 보인다. `scope`에는 적을 쪽수를 쓴다. 아침 복습판(spa)도 복습 문장·답변의 `origin`·`step`을 그대로 가져간다.
- `answers`: 교재 Make Your Answer 질문마다 모범 답변 하나. 답변마다 `frames`와 `swaps` 2개. spa의 `answer`와 같은 형식(`label`, `scope`, `question`, `passage`, `scenes`, `chart`, `lines`, `checkup`, `flow`, `points`).
- 앱은 교재 날을 외울 문장 → 외울 답변 → 참고(교재 원문 활용·교재 요점·단어, 접어 둠) 순서로 보여 준다.
- 교재 패턴이 모두 이미 다른 날에 있어서 그날 새 패턴이 없으면 `patterns`는 `[]`로 둘 수 있다(`count`는 0).
- 저장소가 공개이므로 교재의 지문·예문·예시 답변 원문은 옮기지 않는다. 교재의 질문과 패턴 틀만 그대로 쓰고, 예문·답변은 모두 새로 쓴다.
