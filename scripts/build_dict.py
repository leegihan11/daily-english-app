"""영한사전 데이터(dict/*.json) 만들기.

원본은 위키낱말사전(Wiktionary)을 kaikki.org가 JSON으로 뽑은 것이다. 라이선스는 CC BY-SA 4.0(dict/README.md).
  ko: 한국어 위키낱말사전의 영어 낱말  https://kaikki.org/kowiktionary/영어/kaikki.org-dictionary-영어.jsonl
  en: 영어 위키낱말사전의 영어 낱말    https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz

쓰는 법: python scripts/build_dict.py <ko .jsonl> <en .jsonl.gz>

결과: dict/<낱말 앞 두 글자>.json = { 낱말(소문자): 항목 }. 휴대폰이 받는 양을 줄이려고 키를 짧게 쓴다.
  w  표제어. 소문자 키와 다를 때만(I'd, Ford)
  p  발음기호(IPA, 미국 발음 먼저)
  m  [[품사, [뜻, ...]], ...]                 한국어 위키낱말사전의 뜻풀이
  t  [[품사, 영어 뜻풀이, 한국어 번역], ...]  영어 위키낱말사전의 한국어 번역
  e  [[품사, [영어 뜻풀이, ...]], ...]        영어 위키낱말사전의 뜻풀이(품사마다 앞 3개)
  b  원형. 그 낱말의 표제가 '…의 변화형·다른 철자'라고 밝힌 낱말(made → make). 옛말·방언·줄임말 관계는 쓰지 않는다
항목은 뜻(m·t·e)이 있거나, b만 있는 변화형이다. 원형에는 늘 뜻이 있다.
영어 뜻풀이만 있는 낱말은 번역 표가 있는 낱말(여러 언어 사전에 오른 낱말)과 축약형만 넣는다. 모두 넣으면 데이터가 몇 배로 커진다.
js/dictionary.js가 같은 규칙(keyOf, shardOf)으로 찾는다.
"""
import gzip
import json
import re
import sys
from pathlib import Path

DICT_DIR = Path(__file__).resolve().parent.parent / 'dict'
KEY = re.compile(r"^[a-z][a-z'-]*$")       # 낱말 하나(하이픈·아포스트로피 포함). 띄어 쓴 구는 뺀다
HANGUL = re.compile(r'[가-힣]')
NUMBERING = re.compile(r'^\d+\.\s*:?\s*')  # '1. : 아라비아 숫자…'의 앞 번호
US_TAGS = {'US', 'General-American'}
OLD_TAGS = {'obsolete', 'archaic', 'misspelling'}  # 배우는 사람에게 헷갈리기만 하는 뜻
EXPLAINED = {'abbreviation', 'contraction', 'initialism', 'acronym', 'ellipsis'}  # 'Contraction of I + had.'는 원형이 아니라 뜻풀이다
NOT_A_BASE = OLD_TAGS | EXPLAINED | {'dated', 'dialectal', 'nonstandard', 'rare'}
ENGLISH_GLOSSES = 3
POS_KO = {
    'noun': '명사', 'verb': '동사', 'adj': '형용사', 'adv': '부사', 'prep': '전치사', 'pron': '대명사',
    'conj': '접속사', 'intj': '감탄사', 'num': '수사', 'det': '한정사', 'article': '관사', 'name': '고유명사',
    'phrase': '구', 'prep_phrase': '전치사구', 'contraction': '축약형', 'abbrev': '약어', 'particle': '불변화사',
    'prefix': '접두사', 'suffix': '접미사',
}


def key_of(word):
    return word.replace('’', "'").lower()


def shard_of(key):
    return re.sub('[^a-z]', '_', key[:2].ljust(2, '_'))


def read_korean(path):
    """한국어 위키낱말사전 → { 낱말: (표제어, { 품사: [뜻...] }) }. 한글이 없는 뜻(출처 표시 등)은 뺀다."""
    words = {}
    with open(path, encoding='utf-8') as lines:
        for line in lines:
            entry = json.loads(line)
            key = key_of(entry['word'])
            glosses = [NUMBERING.sub('', gloss).strip() for sense in entry.get('senses', []) for gloss in sense.get('glosses', [])]
            glosses = [gloss for gloss in glosses if HANGUL.search(gloss)]
            if not KEY.match(key) or not glosses:
                continue
            _, meanings = words.setdefault(key, (entry['word'], {}))
            meanings.setdefault(entry.get('pos_title') or '', []).extend(glosses)
    return words


def pick_ipa(sounds):
    ipas = [sound for sound in sounds if sound.get('ipa')]
    us = [sound for sound in ipas if US_TAGS & set(sound.get('tags', []))]
    return (us or ipas)[0]['ipa'] if ipas else ''


class English:
    """영어 위키낱말사전에서 모은 것. 모두 { 낱말: … }.
    영어 뜻풀이는 listed 낱말이나 한국어 위키낱말사전에 있는 낱말에서만 모은다(전부 모으면 메모리와 데이터가 너무 커진다)."""

    def __init__(self, korean_keys):
        self.korean_keys = korean_keys
        self.translations = {}  # [[품사, 영어 뜻풀이, 한국어 번역], ...]
        self.definitions = {}   # { 품사: [영어 뜻풀이, ...] }
        self.bases = {}         # [원형 후보, ...] 표제에 적힌 차례
        self.ipas = {}
        self.names = {}         # 표제어(대소문자 그대로)
        self.listed = set()     # 번역 표가 있는 낱말과 축약형

    def add(self, entry):
        key = key_of(entry.get('word', ''))
        if not KEY.match(key):
            return
        pos = POS_KO.get(entry.get('pos'), '')
        senses = entry.get('senses', [])
        items = entry.get('translations', []) + [item for sense in senses for item in sense.get('translations', [])]
        if items or entry.get('pos') == 'contraction':  # 축약형(I'd, can't)은 번역 표가 없어도 자주 쓴다
            self.listed.add(key)
            self.names.setdefault(key, entry['word'])
        korean = {}
        for item in items:
            if item.get('lang_code', item.get('code')) == 'ko' and item.get('word'):
                korean.setdefault(item.get('sense', ''), []).append(item['word'])
        if korean:
            self.translations.setdefault(key, []).extend([pos, sense, ', '.join(dict.fromkeys(words))] for sense, words in korean.items())
        if key not in self.ipas and (ipa := pick_ipa(entry.get('sounds', []))):
            self.ipas[key] = ipa
        keep_definitions = key in self.listed or key in self.korean_keys
        for sense in senses:
            tags = set(sense.get('tags', []))
            targets = sense.get('form_of', []) + sense.get('alt_of', [])
            if targets and not NOT_A_BASE & tags:
                self.bases.setdefault(key, []).extend(key_of(target.get('word', '')) for target in targets)
            elif (not targets or EXPLAINED & tags) and keep_definitions and sense.get('glosses') \
                    and entry.get('pos') != 'name' and not OLD_TAGS & tags:
                glosses = self.definitions.setdefault(key, {}).setdefault(pos, [])
                if len(glosses) < ENGLISH_GLOSSES:
                    glosses.append(' '.join(sense['glosses']))


def read_english(path, korean_keys):
    english = English(korean_keys)
    with gzip.open(path, 'rt', encoding='utf-8') as lines:
        for line in lines:
            english.add(json.loads(line))
    return english


def build(korean, english):
    has_korean = set(korean) | set(english.translations)
    has_meaning = has_korean | (english.listed & set(english.definitions))

    def base_of(key):
        return next((base for base in english.bases.get(key, []) if base != key and base in has_meaning), None)

    entries = {}
    for key in has_meaning | set(english.bases):
        base = base_of(key)
        if key not in has_korean and base:  # 변화형은 원형의 한국어 뜻을 보여 준다
            entries[key] = {'b': base}
            continue
        if key not in has_meaning:
            continue
        item = {}
        word = korean[key][0] if key in korean else english.names.get(key, key)
        if word != key:
            item['w'] = word
        if key in english.ipas:
            item['p'] = english.ipas[key]
        if key in korean:
            item['m'] = [[pos, list(dict.fromkeys(glosses))] for pos, glosses in korean[key][1].items()]
        if english.translations.get(key):
            item['t'] = english.translations[key]
        if key in english.definitions:
            item['e'] = [[pos, glosses] for pos, glosses in english.definitions[key].items()]
        if base:
            item['b'] = base
        entries[key] = item
    return entries


def write(entries):
    DICT_DIR.mkdir(exist_ok=True)
    for old in DICT_DIR.glob('*.json'):
        old.unlink()
    shards = {}
    for key, item in entries.items():
        shards.setdefault(shard_of(key), {})[key] = item
    for name, words in shards.items():
        text = json.dumps(words, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
        (DICT_DIR / f'{name}.json').write_text(text, encoding='utf-8')
    korean = sum(1 for item in entries.values() if 'm' in item or 't' in item)
    english = sum(1 for item in entries.values() if item.keys() & {'m', 't', 'e'} == {'e'})
    forms = sum(1 for item in entries.values() if item.keys() == {'b'})
    print(f'낱말 {len(entries)}개: 한국어 뜻 {korean}, 영어 뜻풀이만 {english}, 변화형 {forms} → dict/ 파일 {len(shards)}개')


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    korean = read_korean(sys.argv[1])
    write(build(korean, read_english(sys.argv[2], set(korean))))


if __name__ == '__main__':
    main()
