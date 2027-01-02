/* 복습: 퀴즈에서 틀린 문장과 직접 저장한 문장을 모아 보고, 그 문장들로 퀴즈를 푼다. */
import { TYPES } from '../types/index.js';
import { kindName } from '../content.js';
import * as store from '../store.js';
import { esc, shortDate } from '../util.js';
import { app, ICON, lineHtml, quizzable, updateBadge } from '../ui.js';
import { animateIn } from '../motion.js';

/* 복습 묶음. 묶음을 더하려면 여기 한 항목을 더한다(주소는 #/review/<이름>). */
export const REVIEW_SETS = {
  mistakes: {
    label: '틀린 문장',
    href: '#/review',
    help: '퀴즈에서 틀리거나 바꿔 말하기에서 막힌 문장이 모여요. 다시 맞히면 목록에서 빠져요.',
    empty: '틀린 문장이 없어요. 퀴즈에서 틀리거나 바꿔 말하기에서 막힌 문장이 여기 모여요.',
    perfect: '모두 맞혔어요. 맞힌 문장은 틀린 문장 목록에서 빠졌어요.',
    items: store.mistakes,
  },
  saved: {
    label: '저장한 문장',
    href: '#/review/saved',
    help: '읽기 화면에서 별을 눌러 저장한 문장이에요. 별을 다시 누르면 빠져요.',
    empty: '저장한 문장이 없어요. 읽기 화면에서 외우고 싶은 문장 옆 별을 눌러 보세요.',
    perfect: '모두 맞혔어요.',
    items: store.savedLines,
  },
};

function sourceLink(from) {
  const [type, date] = from.split('/');
  return TYPES[type] && date ? `<a href="#/${from}">${kindName(type, date)} · ${shortDate(date)}</a>` : '';
}

function itemHtml(item, set) {
  const meta = [
    sourceLink(item.from),
    set === 'mistakes' && item.count > 1 ? `<span>${item.count}번 틀림</span>` : '',
    set === 'mistakes' ? `<button class="link-button" type="button" data-action="drop">${ICON.close}목록에서 빼기</button>` : '',
  ].filter(Boolean).join('');
  return lineHtml(item.line, { from: item.from, extra: `<p class="line-meta">${meta}</p>` });
}

const view = {
  render(route, content, { quiet = false } = {}) {
    const set = REVIEW_SETS[route.set];
    const items = set.items();
    const quizCount = items.filter(item => quizzable(item.line)).length;
    const tabs = Object.entries(REVIEW_SETS).map(([name, info]) =>
      `<a href="${info.href}"${name === route.set ? ' aria-current="page"' : ''}>${info.label} ${info.items().length}</a>`).join('');
    app.innerHTML = `
      <h1 class="page-title" data-anim>복습</h1>
      <nav class="tabs" aria-label="복습 묶음">${tabs}</nav>
      <p class="page-help">${set.help}</p>
      ${quizCount ? `<a class="btn primary wide review-start" href="#/review/${route.set}/quiz">${set.label} 퀴즈 · ${quizCount}문장</a>` : ''}
      ${items.length
        ? `<ul class="lines review-list">${items.map(item => itemHtml(item, route.set)).join('')}</ul>`
        : `<p class="empty-state">${esc(set.empty)}</p>`}`;
    if (!quiet) animateIn(app.querySelectorAll('[data-anim], .review-start, .review-list > li'));
  },

  actions: {
    drop(target) {
      store.removeMistake(target.closest('[data-en]').dataset.en);
      updateBadge();
      view.render({ view: 'review', set: 'mistakes' }, null, { quiet: true });
    },
  },

  /* 별을 눌러 저장을 빼면 '저장한 문장' 목록과 개수가 바로 바뀐다. */
  onLinesChanged(route) {
    view.render(route, null, { quiet: true });
  },
};

export default view;
