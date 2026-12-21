/* 상무님 보고 스크립트 (content/report). 형식은 content/README.md의 report. */
import { esc } from '../util.js';
import { lineHtml, pairHtml, moreHtml, block } from '../ui.js';

export default {
  id: 'report',
  name: '상무님 보고',
  title: '상무님 보고 스크립트',

  source: c => (c.source ? { label: '오늘의 연구', ...c.source } : null),

  body(c) {
    const patterns = c.patterns.map(p => `<li class="pattern">
        <p class="frame" lang="en">${esc(p.frame)}</p>
        ${p.use ? `<p class="use">${esc(p.use)}</p>` : ''}
        ${moreHtml(p)}
        ${lineHtml(p.example, { tag: 'div', cls: 'ex' })}
      </li>`).join('');
    const qa = c.qa.map(x => `<li class="qa">
        ${lineHtml(x.q, { tag: 'div', cls: 'q' })}
        ${lineHtml(x.a, { tag: 'div', cls: 'a' })}
      </li>`).join('');
    return [
      block('보고 스크립트', `<ol class="lines numbered">${c.script.map(line => lineHtml(line)).join('')}</ol>`, { play: true }),
      block('핵심 패턴', `<ul class="patterns">${patterns}</ul>`),
      block('단어·표현', `<ul class="pairs">${c.words.map(word => pairHtml(word)).join('')}</ul>`),
      block('어려운 한국말 → 쉬운 영어', `<ul class="pairs">${c.plain.map(pair => pairHtml(pair, { koFirst: true })).join('')}</ul>`),
      block('상무님 예상 질문', `<ul class="qa-list">${qa}</ul>`, { play: true }),
    ].join('');
  },

  quizLines: c => [...c.script, ...c.patterns.map(p => p.example), ...c.qa.map(x => x.a)],
};
