/* 콘텐츠 종류 목록. 여기 순서대로 홈 화면에 나온다.

   종류를 더하려면:
   1) content/<id>/index.json과 날짜별 JSON 형식을 content/README.md에 정하고, scripts/check_content.py에 검사를 더한다.
   2) 이 폴더에 <id>.js를 만들어 아래 모양으로 내보내고, TYPE_LIST에 넣는다.
   3) style.css 맨 위 토큰에 --<id>, --<id>-strong, --<id>-tint를 밝은·어두운 화면 둘 다 정하고, '종류별 색'에 한 줄을 더한다.

   모양: {
     id, name(짧은 이름), title(전체 이름),
     daily?: false  매일 아침 도착하는 콘텐츠가 아니면 false. 홈의 '오늘' 카드와 도착 안내에서 빠진다(기본은 매일 도착),
     body(content) → 읽기 화면 HTML,
     nameFor?(목록 항목) → 그날만 다르게 부를 짧은 이름(교재 날 등). 없으면 null,
     quizLines(content) → 빈칸 퀴즈 후보 문장 배열,
     coreLines?(content) → 그중 먼저 낼 문장(외울 문장·답변). 모자라면 나머지에서 채운다,
     swaps?(content) → { sentences: [카드], answers: [카드] } 바꿔 말하기. 카드가 있는 날만 3단계가 나온다,
     source?(content) → { label, title, url, publisher? } 문서 머리에 보일 출처
   } */
import report from './report.js';
import spa from './spa.js';
import mine from './mine.js';

const TYPE_LIST = [report, spa, mine];

export const TYPES = Object.fromEntries(TYPE_LIST.map(type => [type.id, type]));
export const TYPE_IDS = TYPE_LIST.map(type => type.id);
export const DAILY_IDS = TYPE_LIST.filter(type => type.daily !== false).map(type => type.id);

/** 그날 바꿔 말하기 카드가 있는지. 없으면 공부 순서는 2단계까지다. */
export const hasSwaps = (route, content) => Object.values(TYPES[route.type].swaps?.(content) ?? {}).some(cards => cards.length > 0);
