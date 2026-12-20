# 영한사전 데이터

앱에서 영어 낱말을 길게 누르면(PC는 두 번 누르면) 보이는 뜻입니다. `js/dictionary.js`가 `<낱말 앞 두 글자>.json`을 필요할 때만 받습니다.

## 출처와 라이선스

이 폴더의 데이터는 아래 원본을 줄이고 형식을 바꾼 것이며, 원본과 같은 **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.ko)** 라이선스를 따릅니다. 상업적으로 써도 되지만, 출처를 밝히고 이 데이터를 고쳐 배포할 때도 같은 라이선스를 붙여야 합니다.

| 원본 | 쓰는 것 | 추출본 |
| --- | --- | --- |
| [한국어 위키낱말사전](https://ko.wiktionary.org/) 기여자 | 영어 낱말의 한국어 뜻풀이 | [kaikki.org](https://kaikki.org/kowiktionary/) |
| [영어 위키낱말사전(Wiktionary)](https://en.wiktionary.org/) 기여자 | 한국어 번역, 영어 뜻풀이, 발음기호, 변화형 → 원형 | [kaikki.org](https://kaikki.org/dictionary/English/) |

추출은 [Wiktextract](https://github.com/tatuylonen/wiktextract)(Tatu Ylonen, LREC 2022)로 만든 kaikki.org 데이터를 썼습니다. 앱의 사전 창은 낱말마다 원본 문서 링크와 라이선스를 보여 줍니다.

## 다시 만들기

1. 원본 두 개를 받습니다(새 데이터는 매주 올라옵니다).
   - https://kaikki.org/kowiktionary/영어/kaikki.org-dictionary-영어.jsonl (약 18MB)
   - https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz (약 530MB, 압축을 풀지 않고 씁니다)
2. 저장소 맨 위에서 `python scripts/build_dict.py <영어.jsonl> <English.jsonl.gz>`를 실행합니다. 이 폴더의 `*.json`을 지우고 새로 씁니다.

항목 형식과 넣고 빼는 규칙은 `scripts/build_dict.py` 맨 위에 있습니다.
