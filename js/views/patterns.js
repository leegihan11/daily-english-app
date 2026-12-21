/* 내 패턴 자산: 대화에서 모은 패턴(content/mine) 전체를 한 목록으로 본다.
   최근에 모은 것이 위에 오고, 번호는 모은 순서(가장 먼저 모은 패턴이 1). 찾기 칸으로 틀·뜻·예문을 거른다. */
import { TYPES } from '../types/index.js';
import { patternHtml } from '../types/mine.js';
import { uniqueQuizLines } from '../content.js';
import { esc, shortDate, normalize } from '../util.js';
import { app } from '../ui.js';
import { animateIn } from '../motion.js';

const state = { query: '' };
let patterns = [];

/** days(최신 날짜부터) → 모은 순서 번호를 붙인 패턴 목록, 최신부터. */
function collect(days) {
  const oldestFirst = [...days].reverse().flatMap(day => day.patterns.map(p => ({ ...p, date: day.date })));
  return oldestFirst.map((p, i) => ({ ...p, num: i + 1 })).reverse();
}

const searchText = p => normalize([p.frame, p.meaning, p.use, p.tip, ...p.examples.flatMap(e => [e.en, e.ko])].join(' '));

function listHtml() {
  const query = normalize(state.query);
  const shown = query ? patterns.filter(p => searchText(p).includes(query)) : patterns;
  if (!shown.length) {
    return `<p class="empty-state">${query ? `'${esc(state.query.trim())}'이(가) 들어간 패턴이 없어요.` : '아직 모은 패턴이 없어요. 대화에서 패턴을 물어보면 여기 쌓여요.'}</p>`;
  }
  return `<ol class="patterns bank">${shown.map(p => patternHtml(p, {
    compact: true,
    meta: `<span class="pattern-num">패턴 ${p.num}</span><a href="#/mine/${p.date}">${shortDate(p.date)}에 모음</a>`,
  })).join('')}</ol>`;
}

export default {
  render(route, days, { quiet = false } = {}) {
    patterns = collect(days);
    const quizCount = uniqueQuizLines(days.flatMap(day => TYPES.mine.quizLines(day))).length;
    app.innerHTML = `
      <h1 class="page-title" data-anim>내 패턴 자산</h1>
      <p class="page-help">대화에서 물어본 패턴이 여기 쌓여요.${patterns.length ? ` 지금까지 <b>${patterns.length}개</b>를 모았어요.` : ''}</p>
      ${quizCount ? `<a class="btn primary wide review-start" href="#/patterns/quiz">모은 패턴 전체 퀴즈 · ${quizCount}문장</a>` : ''}
      ${patterns.length > 1 ? `<input class="search" type="search" data-input="search" value="${esc(state.query)}"
        placeholder="패턴·뜻·예문에서 찾기" aria-label="패턴 찾기" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">` : ''}
      <div id="pattern-list">${listHtml()}</div>`;
    if (!quiet) animateIn(app.querySelectorAll('[data-anim], .review-start, .bank > li'));
  },

  inputs: {
    search(input) {
      state.query = input.value;
      document.getElementById('pattern-list').innerHTML = listHtml();
    },
  },
};
