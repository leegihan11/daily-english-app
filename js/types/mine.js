/* 내 패턴 자산 (content/mine). 대화에서 직접 물어본 패턴과 교재 사진으로 만든 학습 세트를 날짜별로 모은다. 형식은 content/README.md의 mine.
   매일 도착하는 콘텐츠가 아니라서(daily: false) 홈의 '오늘' 카드에는 나오지 않는다. 모든 날을 합친 목록은 views/patterns.js가 그린다.
   교재 날(book)은 SPA 매일 패턴과 같은 순서로 그린다: 외울 문장 → 외울 답변. 패턴·단어·교재 요점은 '참고'로 접어 둔다. */
import { esc } from '../util.js';
import { lineHtml, pairHtml, moreHtml, block, subBlock, fold } from '../ui.js';
import { sentencesHtml, answerHtml as fullAnswerHtml, answerQuizLines, swapSets } from './spa.js';

const wordsHtml = words => `<ul class="pairs">${words.map(word => pairHtml(word)).join('')}</ul>`;

/* 교재 날: 외울 것(문장·답변)만 펼치고, 나머지는 필요할 때 여는 참고로 둔다. */
function bookBody(c) {
  const answers = c.answers ?? [];
  const points = c.book.points ?? [];
  return [
    c.sentences?.length ? block(`외울 문장 ${c.sentences.length}`, sentencesHtml(c.sentences), { play: true }) : '',
    answers.length ? block(`외울 답변 ${answers.length}`, `<p class="block-help">하루에 하나씩만 외워도 충분해요.</p>
      <div class="folds">${answers.map((a, i) => fold(`${i + 1}. ${esc(a.question.ko)}`, fullAnswerHtml(a), { open: i === 0, play: true, note: esc(a.label) })).join('')}</div>`) : '',
    block('참고', `<p class="block-help">외우지 않아도 돼요. 찾아볼 때만 열어 보세요.</p>
      <div class="folds">${[
        c.patterns.length ? fold(`교재 원문 활용 ${c.patterns.length}`, `<ol class="patterns">${c.patterns.map(p => patternHtml(p, { compact: true })).join('')}</ol>`, { note: '책을 펴고 그 쪽 원문을 읽은 다음, 여기 활용 예문을 읽어 보세요' }) : '',
        points.length ? fold('교재 요점', `<ul class="points">${points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`, { note: [c.book.unit, c.book.pages].filter(Boolean).map(esc).join(' · ') }) : '',
        c.words?.length ? fold(`단어·표현 ${c.words.length}`, wordsHtml(c.words)) : '',
      ].join('')}</div>`),
  ].join('');
}

/**
 * 패턴 하나: 틀, 뜻, 언제 쓰나, 더 알기, 예문, 팁.
 * compact면 첫 예문만 펼치고 나머지는 접는다(전체 목록 화면). meta는 카드 맨 위 한 줄(번호·날짜) HTML.
 */
export function patternHtml(p, { compact = false, meta = '' } = {}) {
  const shown = compact ? p.examples.slice(0, 1) : p.examples;
  const folded = compact ? p.examples.slice(1) : [];
  return `<li class="pattern mine">
    ${meta ? `<p class="pattern-meta">${meta}</p>` : ''}
    ${p.origin ? `<p class="line-tag">교재 ${esc(p.origin)}</p>` : ''}
    <p class="frame" lang="en">${esc(p.frame)}</p>
    <p class="meaning">${esc(p.meaning)}</p>
    ${p.use ? `<p class="use"><b>언제</b>${esc(p.use)}</p>` : ''}
    ${moreHtml(p)}
    <ul class="lines">${shown.map(e => lineHtml(e)).join('')}</ul>
    ${folded.length ? `<details class="examples"><summary>예문 ${folded.length}개 더</summary>
      <ul class="lines">${folded.map(e => lineHtml(e)).join('')}</ul></details>` : ''}
    ${p.tip ? `<p class="tip"><b>팁</b>${esc(p.tip)}</p>` : ''}
  </li>`;
}

function answerHtml(a) {
  return subBlock('질문', lineHtml(a.question, { tag: 'div', cls: 'q' }))
    + subBlock('모범 답변', `<ul class="lines">${a.lines.map(line => lineHtml(line)).join('')}</ul>`);
}

export default {
  id: 'mine',
  name: '내 패턴',
  title: '내 패턴 자산',
  daily: false,
  nameFor: item => (item?.book ? '교재' : null),

  body(c) {
    if (c.book) return bookBody(c);
    return [
      c.from ? `<p class="scope from"><b>출발점</b>${esc(c.from)}</p>` : '',
      block('모은 패턴', `<ol class="patterns">${c.patterns.map(p => patternHtml(p)).join('')}</ol>`, { play: true }),
      c.words?.length ? block('단어·표현', wordsHtml(c.words)) : '',
      c.answer ? block(`패턴으로 답하기 · ${esc(c.answer.label)}`, answerHtml(c.answer), { play: true }) : '',
    ].join('');
  },

  quizLines: c => [
    ...c.patterns.flatMap(p => p.examples),
    ...(c.sentences ?? []).flatMap(s => [s, ...s.examples]),
    ...(c.answers ?? []).flatMap(answerQuizLines),
    ...(c.answer?.lines ?? []),
  ],
  coreLines: c => [...(c.sentences ?? []), ...(c.answers ?? []).flatMap(answerQuizLines)],
  swaps: c => swapSets(c.sentences, c.answers),
};
