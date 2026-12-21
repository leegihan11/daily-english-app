/* 내 패턴 자산 (content/mine). 대화에서 직접 물어본 패턴을 날짜별로 모은다. 형식은 content/README.md의 mine.
   매일 도착하는 콘텐츠가 아니라서(daily: false) 홈의 '오늘' 카드에는 나오지 않는다. 모든 날을 합친 목록은 views/patterns.js가 그린다. */
import { esc } from '../util.js';
import { lineHtml, pairHtml, moreHtml, block, subBlock } from '../ui.js';

/**
 * 패턴 하나: 틀, 뜻, 언제 쓰나, 더 알기, 예문, 팁.
 * compact면 첫 예문만 펼치고 나머지는 접는다(전체 목록 화면). meta는 카드 맨 위 한 줄(번호·날짜) HTML.
 */
export function patternHtml(p, { compact = false, meta = '' } = {}) {
  const shown = compact ? p.examples.slice(0, 1) : p.examples;
  const folded = compact ? p.examples.slice(1) : [];
  return `<li class="pattern mine">
    ${meta ? `<p class="pattern-meta">${meta}</p>` : ''}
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

  body(c) {
    return [
      c.from ? `<p class="scope from"><b>출발점</b>${esc(c.from)}</p>` : '',
      block('모은 패턴', `<ol class="patterns">${c.patterns.map(p => patternHtml(p)).join('')}</ol>`, { play: true }),
      c.words?.length ? block('단어·표현', `<ul class="pairs">${c.words.map(word => pairHtml(word)).join('')}</ul>`) : '',
      c.answer ? block(`패턴으로 답하기 · ${esc(c.answer.label)}`, answerHtml(c.answer), { play: true }) : '',
    ].join('');
  },

  quizLines: c => [...c.patterns.flatMap(p => p.examples), ...(c.answer?.lines ?? [])],
};
