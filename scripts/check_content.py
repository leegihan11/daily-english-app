#!/usr/bin/env python3
"""content/ 의 JSON이 content/README.md 형식을 지키는지 검사한다.

문제가 있으면 목록을 출력하고 종료 코드 1로 끝난다. 앱이 기대는 구조만 검사하고,
문장 수 같은 편집 기준은 각 예약 작업의 지침이 정한다.
"""
import json
import re
import sys
from pathlib import Path

CONTENT = Path(__file__).resolve().parent.parent / "content"
TYPES = ("report", "spa", "mine")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
SWAPS_FROM = "2027-01-03"  # 이날부터 SPA 매일 패턴에도 바꿔 말하기가 꼭 있어야 한다(교재 날은 언제나)

errors = []


def fail(where, message):
    errors.append(f"{where}: {message}")


def has_text(where, obj, field):
    value = obj.get(field) if isinstance(obj, dict) else None
    if isinstance(value, str) and value.strip():
        return True
    fail(where, f"'{field}' 문자열이 없거나 비어 있음")
    return False


def check_more(where, obj):
    """선택 'more': 💡 더 알기 말풍선에 들어갈 짧은 설명 문자열 배열."""
    if not isinstance(obj, dict) or "more" not in obj:
        return
    more = obj["more"]
    if not isinstance(more, list) or not more or not all(isinstance(x, str) and x.strip() for x in more):
        fail(where, "'more'는 비어 있지 않은 문자열 배열이어야 함")


def check_pair(where, obj):
    """{"en", "ko"} 쌍."""
    if not isinstance(obj, dict):
        fail(where, "객체가 아님")
        return
    has_text(where, obj, "en")
    has_text(where, obj, "ko")
    check_more(where, obj)


def check_line(where, obj, key_required=True):
    """{"en", "ko", "key"} 문장. key는 en 안에 글자 그대로 있어야 한다."""
    if not isinstance(obj, dict):
        fail(where, "객체가 아님")
        return
    has_en = has_text(where, obj, "en")
    has_text(where, obj, "ko")
    check_more(where, obj)
    if "key" not in obj or obj["key"] is None:
        if key_required:
            fail(where, "'key' 없음")
        return
    if has_text(where, obj, "key") and has_en and obj["key"] not in obj["en"]:
        fail(where, f"key '{obj['key']}'가 en 안에 그대로 없음")


def check_list(where, obj, field):
    value = obj.get(field)
    if isinstance(value, list) and value:
        return value
    fail(where, f"'{field}' 배열이 없거나 비어 있음")
    return []


def check_report(where, doc):
    if not isinstance(doc.get("source"), dict):
        fail(where, "'source' 객체 없음")
    else:
        has_text(f"{where} source", doc["source"], "title")
        has_text(f"{where} source", doc["source"], "url")
    for i, line in enumerate(check_list(where, doc, "script"), 1):
        check_line(f"{where} script[{i}]", line)
    for i, pattern in enumerate(check_list(where, doc, "patterns"), 1):
        has_text(f"{where} patterns[{i}]", pattern, "frame")
        check_more(f"{where} patterns[{i}]", pattern)
        check_line(f"{where} patterns[{i}].example", pattern.get("example") if isinstance(pattern, dict) else None)
    for i, word in enumerate(check_list(where, doc, "words"), 1):
        check_pair(f"{where} words[{i}]", word)
    for i, plain in enumerate(check_list(where, doc, "plain"), 1):
        check_pair(f"{where} plain[{i}]", plain)
    for i, qa in enumerate(check_list(where, doc, "qa"), 1):
        qa = qa if isinstance(qa, dict) else {}
        check_pair(f"{where} qa[{i}].q", qa.get("q"))
        check_line(f"{where} qa[{i}].a", qa.get("a"))


def check_chart(where, chart):
    labels = chart.get("labels") if isinstance(chart, dict) else None
    if not isinstance(labels, list) or not labels or not all(isinstance(x, str) for x in labels):
        fail(where, "'labels' 문자열 배열 없음")
        return
    has_text(where, chart, "title")
    series = chart.get("series")
    if not isinstance(series, list) or not 1 <= len(series) <= 3:
        fail(where, "'series'는 1~3개여야 함")
        return
    for i, s in enumerate(series, 1):
        values = s.get("values") if isinstance(s, dict) else None
        has_text(f"{where} series[{i}]", s, "name")
        if not isinstance(values, list) or len(values) != len(labels) or not all(
            isinstance(v, (int, float)) and not isinstance(v, bool) for v in values
        ):
            fail(f"{where} series[{i}]", "'values'는 labels와 개수가 같은 숫자 배열이어야 함")


def check_strings(where, obj, field):
    """선택 문자열 배열(예: points). 있으면 비어 있지 않은 문자열만."""
    if not isinstance(obj, dict) or obj.get(field) is None:
        return
    value = obj[field]
    if not isinstance(value, list) or not value or not all(isinstance(x, str) and x.strip() for x in value):
        fail(where, f"'{field}'는 비어 있지 않은 문자열 배열이어야 함")


def check_swaps(where, owner, count, base_lines, required):
    """바꿔 말하기: 바꿀 것(change)과 모범 답(lines). 답변은 원래 답변과 줄 수가 모두 같아야 줄마다 짝이 맞는다."""
    swaps = owner.get("swaps")
    if swaps is None:
        if required:
            fail(where, "'swaps'(바꿔 말하기) 없음")
        return
    if not isinstance(swaps, list) or len(swaps) != count:
        fail(where, f"'swaps'는 {count}개여야 함")
        return
    for i, swap in enumerate(swaps, 1):
        at = f"{where}.swaps[{i}]"
        if not isinstance(swap, dict):
            fail(at, "객체가 아님")
            continue
        has_text(at, swap, "title")
        change, lines = check_list(at, swap, "change"), check_list(at, swap, "lines")
        for j, row in enumerate(change, 1):
            has_text(f"{at}.change[{j}]", row, "from")
            has_text(f"{at}.change[{j}]", row, "to")
        for j, line in enumerate(lines, 1):
            check_line(f"{at}.lines[{j}]", line)
        if len(lines) != len(base_lines):
            fail(at, f"'lines'는 원래와 같은 {len(base_lines)}줄이어야 함 (지금 {len(lines)}줄)")
        if count == 1 and len(change) > 3:
            fail(at, "문장의 'change'는 1~3개여야 함")
        if count > 1 and len(change) != len(base_lines):
            fail(at, f"답변의 'change'는 줄마다 하나씩 {len(base_lines)}개여야 함 (지금 {len(change)}개)")


def check_sentences(where, doc, swaps_required=False):
    """외울 문장: 문장 + 틀 + 응용 예문 + 바꿔 말하기 1개. spa와 mine(교재 날)이 같이 쓴다."""
    for i, sentence in enumerate(check_list(where, doc, "sentences"), 1):
        check_line(f"{where} sentences[{i}]", sentence)
        if isinstance(sentence, dict):
            has_text(f"{where} sentences[{i}]", sentence, "frame")
            for j, example in enumerate(check_list(f"{where} sentences[{i}]", sentence, "examples"), 1):
                check_line(f"{where} sentences[{i}].examples[{j}]", example)
            check_swaps(f"{where} sentences[{i}]", sentence, 1, [sentence], swaps_required)


def check_answer(where, answer, swaps_required=False):
    """답변 하나: spa의 answer, mine의 answers[] 항목. 바꿔 말하기는 2개."""
    if not isinstance(answer, dict):
        fail(where, "답변이 객체가 아님")
        return
    has_text(where, answer, "label")
    check_pair(f"{where}.question", answer.get("question"))
    for i, line in enumerate(check_list(where, answer, "lines"), 1):
        check_line(f"{where}.lines[{i}]", line, key_required=False)
    check_swaps(where, answer, 2, answer.get("lines") or [], swaps_required)
    check_strings(where, answer, "frames")
    if answer.get("swaps") is not None and len(answer.get("frames") or []) != len(answer.get("lines") or []):
        fail(where, "바꿔 말하기가 있는 답변은 'frames'(줄마다 쓸 틀)가 lines와 같은 수여야 함")
    for field in ("scope", "flow"):
        if answer.get(field) is not None:
            has_text(where, answer, field)
    check_strings(where, answer, "points")
    if answer.get("passage") is not None:
        check_pair(f"{where}.passage", answer["passage"])
    if answer.get("checkup") is not None:
        checkup = answer["checkup"] if isinstance(answer["checkup"], dict) else {}
        check_pair(f"{where}.checkup.q", checkup.get("q"))
        check_line(f"{where}.checkup.a", checkup.get("a"), key_required=False)
    if answer.get("scenes") is not None:
        for i, scene in enumerate(check_list(where, answer, "scenes"), 1):
            has_text(f"{where}.scenes[{i}]", scene, "label")
            has_text(f"{where}.scenes[{i}]", scene, "text")
    if answer.get("chart") is not None:
        check_chart(f"{where}.chart", answer["chart"])


def check_spa(where, doc):
    swaps_required = str(doc.get("date")) >= SWAPS_FROM
    check_sentences(where, doc, swaps_required)
    if not isinstance(doc.get("answer"), dict):
        fail(where, "'answer' 객체 없음")
        return
    check_answer(f"{where} answer", doc["answer"], swaps_required)
    if doc.get("review") is not None and not DATE.match(str(doc["review"])):
        fail(where, "'review'는 복습한 교재 날짜(YYYY-MM-DD)여야 함")
    sources = doc.get("sources", [])
    if not isinstance(sources, list):
        fail(where, "'sources'는 배열이어야 함")
    for i, source in enumerate(sources if isinstance(sources, list) else [], 1):
        has_text(f"{where} sources[{i}]", source, "title")
        has_text(f"{where} sources[{i}]", source, "url")


frames_seen = {}  # 내 패턴: 정규화한 틀 → 처음 나온 곳. 같은 패턴은 한 번만 모은다


def frame_key(frame):
    return re.sub(r"[^a-z0-9]+", " ", frame.lower().replace("’", "'")).strip()


def check_mine(where, doc):
    if "from" in doc and not (isinstance(doc["from"], str) and doc["from"].strip()):
        fail(where, "'from'은 비어 있지 않은 문자열이어야 함")
    book = doc.get("book")
    if book is not None:
        if not isinstance(book, dict):
            fail(where, "'book'은 객체여야 함")
        else:
            has_text(f"{where} book", book, "unit")
            if book.get("pages") is not None:
                has_text(f"{where} book", book, "pages")
            check_strings(f"{where} book", book, "points")
    if isinstance(book, dict) and doc.get("patterns") == []:
        patterns = []  # 교재 날: 교재 패턴이 모두 다른 날에 이미 있으면 그날 새 패턴이 없을 수 있다
    else:
        patterns = check_list(where, doc, "patterns")
    for i, pattern in enumerate(patterns, 1):
        at = f"{where} patterns[{i}]"
        if not isinstance(pattern, dict):
            fail(at, "객체가 아님")
            continue
        if has_text(at, pattern, "frame"):
            key = frame_key(pattern["frame"])
            if key in frames_seen:
                fail(at, f"같은 패턴이 이미 {frames_seen[key]}에 있음 — 새로 만들지 말고 그 패턴에 예문을 더할 것")
            else:
                frames_seen[key] = at
        has_text(at, pattern, "meaning")
        if isinstance(book, dict) or "origin" in pattern:
            has_text(at, pattern, "origin")
        for field in ("use", "tip"):
            if field in pattern:
                has_text(at, pattern, field)
        check_more(at, pattern)
        for j, example in enumerate(check_list(at, pattern, "examples"), 1):
            check_line(f"{at}.examples[{j}]", example)
    if doc.get("words") is not None:
        for i, word in enumerate(check_list(where, doc, "words"), 1):
            check_pair(f"{where} words[{i}]", word)
    is_book = isinstance(book, dict)
    if is_book or doc.get("sentences") is not None:
        check_sentences(where, doc, is_book)
        for i, sentence in enumerate(doc.get("sentences") or [], 1):
            if is_book:
                has_text(f"{where} sentences[{i}]", sentence, "origin")
    if is_book or doc.get("answers") is not None:
        for i, answer in enumerate(check_list(where, doc, "answers"), 1):
            check_answer(f"{where} answers[{i}]", answer, is_book)
            for j, line in enumerate(answer.get("lines") or [] if is_book and isinstance(answer, dict) else [], 1):
                has_text(f"{where} answers[{i}].lines[{j}]", line, "step")
    if doc.get("answer") is not None:
        check_answer(f"{where} answer", doc["answer"])


CHECKS = {"report": check_report, "spa": check_spa, "mine": check_mine}


def load(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        fail(str(path.relative_to(CONTENT.parent)), f"JSON을 읽을 수 없음 ({error})")
        return None


def check_type(kind):
    folder = CONTENT / kind
    where = f"content/{kind}/index.json"
    index = load(folder / "index.json")
    if not isinstance(index, list):
        if index is not None:
            fail(where, "배열이 아님")
        return
    dates = [entry.get("date") if isinstance(entry, dict) else None for entry in index]
    if dates != sorted(dates, reverse=True, key=str):
        fail(where, "최신 날짜가 맨 앞에 오도록 정렬되어 있지 않음")
    if len(set(dates)) != len(dates):
        fail(where, "같은 날짜가 두 번 이상 있음")
    for entry in index:
        if not isinstance(entry, dict) or not DATE.match(str(entry.get("date"))):
            fail(where, f"항목 {entry!r}의 date가 YYYY-MM-DD가 아님")
            continue
        has_text(where, entry, "title")
        path = folder / f"{entry['date']}.json"
        file_where = f"content/{kind}/{path.name}"
        if not path.exists():
            fail(where, f"{path.name} 파일이 없음")
            continue
        doc = load(path)
        if not isinstance(doc, dict):
            continue
        if doc.get("date") != entry["date"]:
            fail(file_where, "'date'가 파일 이름과 다름")
        if has_text(file_where, doc, "title") and doc["title"] != entry.get("title"):
            fail(file_where, "'title'이 index.json의 title과 다름")
        CHECKS[kind](file_where, doc)
        if kind == "mine" and entry.get("count") != len(doc.get("patterns") or []):
            fail(where, f"{entry['date']}의 'count'가 그날 patterns 개수({len(doc.get('patterns') or [])})와 다름")
        if kind == "mine" and bool(entry.get("book")) != isinstance(doc.get("book"), dict):
            fail(where, f"{entry['date']}: 교재 날(파일에 'book'이 있는 날)에만 \"book\": true를 적을 것")
    listed = {f"{d}.json" for d in dates}
    for path in folder.glob("*.json"):
        if path.name != "index.json" and path.name not in listed:
            fail(f"content/{kind}/{path.name}", "index.json에 없는 파일")


def main():
    for kind in TYPES:
        check_type(kind)
    if errors:
        print("\n".join(errors))
        print(f"\n오류 {len(errors)}개")
        return 1
    print("콘텐츠 형식 이상 없음")
    return 0


if __name__ == "__main__":
    sys.exit(main())
