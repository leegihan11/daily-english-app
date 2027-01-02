/* 읽고 듣기: 하루 콘텐츠 전체. 가리기(누르면 그 줄만 보임), 문장·섹션 듣기, 문장 저장, 앞뒤 날짜 이동. */
import { TYPES, hasSwaps } from '../types/index.js';
import { neighbors, kindName } from '../content.js';
import * as store from '../store.js';
import * as speech from '../speech.js';
import { esc, safeUrl, longDate, shortDate } from '../util.js';
import { app, seg, studyTabs, nextStep, speakLines } from '../ui.js';
import { animateIn, growBars } from '../motion.js';

function docHead(route, content) {
  const type = TYPES[route.type];
  const source = type.source?.(content);
  return `<header class="doc-head" data-anim>
    <h1>${esc(content.title)}</h1>
    <p class="doc-meta">${content.book ? kindName(route.type, route.date) : type.title} · ${longDate(route.date)}</p>
    ${source ? `<p class="doc-source">${esc(source.label)} · <a href="${esc(safeUrl(source.url))}" target="_blank" rel="noopener">${esc(source.title)}</a>${source.publisher ? ` · ${esc(source.publisher)}` : ''}</p>` : ''}
  </header>`;
}

function dayNav(route) {
  const { older, newer } = neighbors(route.type, route.date);
  if (!older && !newer) return '';
  const link = (item, cls, label) => (item
    ? `<a class="${cls}" href="#/${route.type}/${item.date}"><small>${label} · ${shortDate(item.date)}</small><span>${esc(item.title)}</span></a>`
    : '<span></span>');
  return `<nav class="day-nav" aria-label="다른 날 콘텐츠">${link(older, 'older', '이전 날')}${link(newer, 'newer', '다음 날')}</nav>`;
}

export default {
  render(route, content) {
    const id = `${route.type}/${route.date}`;
    const hide = store.setting('hide');
    const swaps = hasSwaps(route, content);
    app.innerHTML = `
      ${docHead(route, content)}
      ${studyTabs(route, 'read', swaps)}
      <div class="study-bar">${seg({ name: 'hide', options: store.SETTINGS.hide.options, current: hide, label: '가리기' })}</div>
      <div class="reader hide-${hide}" data-from="${id}">${TYPES[route.type].body(content)}</div>
      <div class="cta">${nextStep(route, 'read', swaps)}</div>
      ${dayNav(route)}`;
    animateIn(app.querySelectorAll('[data-anim]'));
    growBars(app.querySelectorAll('.bar-fill'));
  },

  actions: {
    /* 묶음 전체 듣기: 응용 예문(.ex)은 접혀 있으니 빼고, 읽는 줄을 따라 화면을 옮긴다. */
    play(target) {
      if (target.classList.contains('playing')) { speech.stop(); return; }
      speakLines([...target.closest('.fold, .block').querySelectorAll('.line:not(.ex)')], { button: target, follow: true });
    },
  },

  onSetting(name) {
    if (name !== 'hide') return;
    const reader = app.querySelector('.reader');
    reader.className = `reader hide-${store.setting('hide')}`;
    reader.querySelectorAll('.revealed').forEach(el => el.classList.remove('revealed'));
  },

  /* 가리기 중에는 줄을 눌러 그 줄만 보이게 한다. */
  onClick(event) {
    const line = event.target.closest('.reader .line');
    if (line && store.setting('hide') !== 'none' && !event.target.closest('a, summary')) line.classList.toggle('revealed');
  },
};
