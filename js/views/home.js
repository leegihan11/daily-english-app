/* 홈: 오늘 날짜, 연속 학습, 오늘 콘텐츠 카드(매일 도착하는 종류), 최근 교재 카드, 복습·내 패턴 안내, 지난 학습 목록. */
import { TYPES, TYPE_IDS, DAILY_IDS } from '../types/index.js';
import { entries, entry, kindName } from '../content.js';
import * as store from '../store.js';
import { esc, todayKey, longDate, shortDate, weekday } from '../util.js';
import { app, ICON, seg, selectSeg } from '../ui.js';
import { animateIn } from '../motion.js';

const state = { filter: 'all' };

/* 그날 한 것: 퀴즈 점수와 바꿔 말하기(문장·답변을 더한 수). */
function resultText(id) {
  const quiz = store.result(id);
  const swaps = Object.values(store.swapResult(id) ?? {});
  const sum = field => swaps.reduce((total, item) => total + item[field], 0);
  return [
    quiz ? `퀴즈 ${quiz.last.correct} / ${quiz.last.total}` : '',
    swaps.length ? `바꿔 말하기 ${sum('said')} / ${sum('total')}` : '',
  ].filter(Boolean).map(text => `<span class="done">${ICON.check}${text}</span>`).join('');
}

function streakHtml(today) {
  const { count, doneToday } = store.streak(today);
  const label = count === 0 ? '퀴즈 한 판으로 오늘 학습을 시작해요'
    : doneToday ? `${count}일 연속 학습 중이에요` : `${count}일 연속 학습 중 · 오늘도 이어 가요`;
  const days = store.recentDays(7, today).map(day => `<li class="${day.studied ? 'on' : ''}${day.date === today ? ' today' : ''}">
      <span class="week-dot">${day.studied ? ICON.check : ''}</span><span class="week-day">${weekday(day.date)}</span>
      <span class="sr-only">${day.studied ? '학습함' : '학습 안 함'}</span></li>`).join('');
  return `<div class="streak">
    <p class="streak-label">${label}</p>
    <ol class="week" aria-label="최근 7일 학습">${days}</ol>
  </div>`;
}

function todayCard(type, today) {
  const info = TYPES[type];
  const item = entry(type, today);
  if (!item) {
    const latest = entries(type)[0];
    return `<article class="today-card waiting" data-type="${type}">
      <h2 class="card-kind">${info.title}</h2>
      <p class="card-title">오늘 것은 아직 도착 전이에요</p>
      <p class="card-meta">매일 오전 6시쯤 도착해요.</p>
      ${latest ? `<div class="card-actions"><a class="btn" href="#/${type}/${latest.date}">최근 것 보기 · ${shortDate(latest.date)}</a></div>` : ''}
    </article>`;
  }
  const id = `${type}/${today}`;
  return `<article class="today-card" data-type="${type}">
    <h2 class="card-kind">${info.title}</h2>
    <p class="card-title">${esc(item.title)}</p>
    ${cardFoot(id)}
  </article>`;
}

/* 카드의 버튼은 하나뿐이다. 누르면 1단계(읽고 듣기)부터 번호 순서대로 이어진다. */
function cardFoot(id) {
  const done = resultText(id);
  return `<p class="card-meta">${done || '아직 시작하지 않았어요'}</p>
    <div class="card-actions"><a class="btn primary" href="#/${id}">${done ? '다시 공부하기' : '공부 시작'}</a></div>`;
}

const latestBook = () => entries('mine').find(item => item.book);

/* 가장 최근 교재. 새 교재 사진을 보낼 때까지 아침 SPA도 이 교재를 복습하므로 늘 보여 준다. */
function bookCard() {
  const item = latestBook();
  if (!item) return '';
  return `<article class="today-card" data-type="mine">
    <h2 class="card-kind">최근 교재 · ${shortDate(item.date)}</h2>
    <p class="card-title">${esc(item.title)}</p>
    ${cardFoot(`mine/${item.date}`)}
  </article>`;
}

function reviewPrompt() {
  const count = store.mistakes().length;
  if (!count) return '';
  return `<a class="review-prompt" href="#/review/mistakes/quiz" data-anim>
    <span>틀린 문장 <b>${count}개</b>가 복습을 기다려요</span><span class="go">복습 퀴즈${ICON.next}</span></a>`;
}

/* 내 패턴 자산 바로 가기. 개수는 content/mine/index.json의 count를 더한 값. */
function patternsPrompt() {
  const list = entries('mine');
  const count = list.reduce((sum, item) => sum + (Number(item.count) || 0), 0);
  const text = count ? `내 패턴 자산 <b>${count}개</b> · 최근: ${esc(list[0].title)}` : '내 패턴 자산 · 대화에서 물어본 패턴이 여기 쌓여요';
  return `<a class="patterns-prompt" href="#/patterns" data-type="mine" data-anim>
    <span>${text}</span><span class="go">전체 보기${ICON.next}</span></a>`;
}

function archiveRows(today) {
  const book = latestBook();
  const onCard = (type, item) => (DAILY_IDS.includes(type) ? item.date === today : item === book); // 위 카드에 이미 있는 것
  const rows = TYPE_IDS
    .filter(type => state.filter === 'all' || state.filter === type)
    .flatMap(type => entries(type).filter(item => !onCard(type, item)).map(item => ({ type, ...item })))
    .sort((a, b) => b.date.localeCompare(a.date) || TYPE_IDS.indexOf(a.type) - TYPE_IDS.indexOf(b.type));
  if (!rows.length) return '<li class="empty">아직 지난 콘텐츠가 없어요.</li>';
  return rows.map(row => `<li><a class="row" href="#/${row.type}/${row.date}" data-type="${row.type}">
      <span class="row-date">${shortDate(row.date)}</span>
      <span class="row-kind">${kindName(row.type, row.date)}</span>
      <span class="row-title">${esc(row.title)}</span>
      <span class="row-score">${resultText(`${row.type}/${row.date}`)}</span>
    </a></li>`).join('');
}

export default {
  render(route, content, { quiet = false } = {}) {
    const today = todayKey();
    const arrived = DAILY_IDS.filter(type => entry(type, today)).length;
    const message = arrived === DAILY_IDS.length ? '오늘의 보고 스크립트와 SPA 패턴이 모두 도착했어요.'
      : arrived ? `오늘 콘텐츠 ${DAILY_IDS.length}편 중 ${arrived}편이 도착했어요.`
        : '오늘 콘텐츠는 매일 오전 6시쯤 도착해요.';
    const filters = [['all', '전체'], ...TYPE_IDS.map(type => [type, TYPES[type].name])];

    app.innerHTML = `
      <section class="hello" data-anim>
        <h1 class="greeting">${longDate(today)}</h1>
        <p class="sub">${message}</p>
        ${streakHtml(today)}
      </section>
      <div class="today">${DAILY_IDS.map(type => todayCard(type, today)).join('')}${bookCard()}</div>
      ${reviewPrompt()}
      ${patternsPrompt()}
      <section class="archive" data-anim>
        <div class="block-head">
          <h2>지난 학습</h2>
          ${seg({ action: 'filter', options: filters, current: state.filter, label: '종류' })}
        </div>
        <ul class="archive-list" id="archive-list">${archiveRows(today)}</ul>
      </section>`;
    if (!quiet) animateIn(app.querySelectorAll('[data-anim], .today-card, .archive-list > li'));
  },

  actions: {
    filter(target) {
      state.filter = target.dataset.value;
      selectSeg(target);
      const list = document.getElementById('archive-list');
      list.innerHTML = archiveRows(todayKey());
      animateIn(list.children, 10);
    },
  },
};
