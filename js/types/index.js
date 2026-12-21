/* 콘텐츠 종류 목록. 여기 순서대로 홈 화면에 나온다.

   종류를 더하려면:
   1) content/<id>/index.json과 날짜별 JSON 형식을 content/README.md에 정하고, scripts/check_content.py에 검사를 더한다.
   2) 이 폴더에 <id>.js를 만들어 아래 모양으로 내보내고, TYPE_LIST에 넣는다.
   3) style.css 맨 위 토큰에 --<id>, --<id>-strong, --<id>-tint를 밝은·어두운 화면 둘 다 정하고, '종류별 색'에 한 줄을 더한다.

   모양: {
     id, name(짧은 이름), title(전체 이름),
     daily?: false  매일 아침 도착하는 콘텐츠가 아니면 false. 홈의 '오늘' 카드와 도착 안내에서 빠진다(기본은 매일 도착),
     body(content) → 읽기 화면 HTML,
     quizLines(content) → 빈칸 퀴즈 후보 문장 배열,
     source?(content) → { label, title, url, publisher? } 문서 머리에 보일 출처
   } */
import report from './report.js';
import spa from './spa.js';
import mine from './mine.js';

const TYPE_LIST = [report, spa, mine];

export const TYPES = Object.fromEntries(TYPE_LIST.map(type => [type.id, type]));
export const TYPE_IDS = TYPE_LIST.map(type => type.id);
export const DAILY_IDS = TYPE_LIST.filter(type => type.daily !== false).map(type => type.id);
