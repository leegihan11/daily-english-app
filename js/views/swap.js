/* 바꿔 말하기(#/type/date/swap): 외운 문장·답변의 틀은 그대로 두고 대상만 바꿔 소리 내어 말한 뒤, 모범 답과 견줘 본다.
   카드 한 장의 순서는 늘 같다: 외운 것 → 바꿀 것 → 말하기 → 모범 답 → 말했어요 / 막혔어요.
   앱은 말소리를 채점하지 않는다. 막힌 문장은 복습의 '틀린 문장'에 담기고, 막힌 답변은 끝에서 다시 낸다. */
import { TYPES } from '../types/index.js';
import * as store from '../store.js';
import * as speech from '../speech.js';
import { esc } from '../util.js';
import { app, ICON, seg, studyTabs, lineHtml, marked, updateBadge, speakLines } from '../ui.js';
import { animateIn, moveProgress, countUp, motionOn } from '../motion.js';

const KINDS = { sentences: { label: '문장 바꾸기', unit: '문장' }, answers: { label: '답변 바꾸기', unit: '답변' } };

let round = null;
const paused = new Map(); // 다른 묶음으로 옮겨 가도 하던 카드에서 이어지게: 'type/date/kind' → 판
let last = { route: null, content: null };

const setsOf = (route, content) => TYPES[route.type].swaps?.(content) ?? { sentences: [], answers: [] };
const otherKind = kind => (kind === 'sentences' ? 'answers' : 'sentences');

/** 새 판. retry가 있으면 막힌 카드만 다시 낸다(기록은 남기지 않는다). */
function newRound(route, content, kind, retry = null) {
  const sets = setsOf(route, content);
  return { id: `${route.type}/${route.date}`, kind, sets, cards: retry ?? sets[kind], full: !retry, index: 0, open: false, said: 0, stuck: [], finished: false };
}

function changeHtml(card) {
  const rows = card.change.map(row => `<li>
      <p class="change-from">${esc(row.from)}</p>
      <p class="change-to">${ICON.next}<span>${esc(row.to)}</span></p>
      ${row.frame ? `<p class="change-frame" lang="en">${esc(row.frame)}</p>` : ''}
    </li>`).join('');
  return `<ol class="changes${card.kind === 'answers' ? ' by-line' : ''}">${rows}</ol>`;
}

function cardHtml() {
  const card = round.cards[round.index];
  const total = round.cards.length;
  const long = card.kind === 'answers';
  const base = long
    ? `<details class="examples base"><summary>외운 답변 보기</summary><div class="base-text">${card.base.map(line => `<p lang="en">${marked(line)}</p>`).join('')}</div></details>`
    : `<p class="swap-label">외운 문장</p><p class="base-line" lang="en">${marked(card.base[0])}</p>`;
  const reveal = round.open
    ? `<div class="reveal" aria-live="polite">
        <div class="reveal-head"><p class="swap-label">모범 답</p>${long ? `<button class="btn small" type="button" data-action="say-all" data-speech>${ICON.play}전체 듣기</button>` : ''}</div>
        <ul class="lines${long ? ' numbered' : ''}">${card.lines.map(line => lineHtml(line, { cls: 'ex' })).join('')}</ul>
        <p class="swap-ask">똑같지 않아도 돼요. 틀을 살려 끝까지 말했나요?</p>
        <div class="swap-actions">
          <button class="btn" type="button" data-action="stuck">막혔어요</button>
          <button class="btn primary" type="button" data-action="said">말했어요</button>
        </div>
      </div>`
    : '<button class="btn primary wide swap-open" type="button" data-action="open">소리 내어 말했어요 · 모범 답 보기</button>';
  return `<div class="quiz-top">
      <div class="progress" role="progressbar" aria-label="말해 본 카드" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${round.index}">
        <span class="progress-fill" style="transform:scaleX(${round.index / total})"></span></div>
      <span class="count">${round.index + 1} / ${total}</span>
    </div>
    <article class="q-card swap-card" data-from="${esc(round.id)}">
      <p class="q-tag">${esc(card.tag ?? '')}</p>
      <h2 class="swap-title">${esc(card.title)}</h2>
      ${long ? '' : base}
      <p class="swap-label">${long ? '한 줄씩 이렇게 바꿔서' : '이렇게 바꿔서'} 말해 보세요</p>
      ${changeHtml(card)}
      ${long ? base : ''}
      ${reveal}
    </article>`;
}

function resultHtml() {
  const { unit } = KINDS[round.kind];
  const total = round.cards.length;
  const stuck = round.stuck.length;
  const other = otherKind(round.kind);
  const goOther = round.kind === 'sentences' && round.sets[other].length;
  return `<section class="result">
    <p class="score"><span class="score-num">${round.said}</span><span class="score-total"> / ${total}</span></p>
    <p class="score-sub">${stuck ? `${unit} ${stuck}개가 막혔어요.${round.kind === 'sentences' ? " 복습의 '틀린 문장'에 담았어요." : ''}` : `${unit} ${total}개를 모두 바꿔 말했어요.`}</p>
    <div class="result-actions">
      ${stuck ? `<button class="btn primary" type="button" data-action="retry">막힌 ${stuck}개 다시</button>` : ''}
      ${goOther ? `<button class="btn${stuck ? '' : ' primary'}" type="button" data-action="kind" data-value="${other}">이어서 ${KINDS[other].label}</button>` : ''}
      <a class="btn${stuck || goOther ? '' : ' primary'}" href="#/">${goOther ? '홈으로' : '오늘 공부 끝 · 홈으로'}</a>
    </div>
  </section>`;
}

function finish() {
  if (round.finished) return;
  round.finished = true;
  if (round.full) store.recordSwaps(round.id, round.kind, round.said, round.cards.length);
  else store.markStudied();
}

function draw(change) {
  const box = document.getElementById('swap');
  if (!box) return;
  if (!round.cards.length) {
    box.innerHTML = '<p class="empty-state">이 날은 바꿔 말하기가 없어요.</p>';
    return;
  }
  if (round.index >= round.cards.length) {
    finish();
    box.innerHTML = resultHtml();
    countUp(box.querySelector('.score-num'), round.said);
    animateIn(box.querySelectorAll('.score-sub, .result-actions'));
    return;
  }
  box.innerHTML = cardHtml();
  if (change === 'enter') animateIn(box.querySelectorAll('.swap-card'), 18);
  if (change === 'open') {
    moveProgress(box.querySelector('.progress-fill'), (round.index + 1) / round.cards.length);
    animateIn(box.querySelectorAll('.reveal'), 8);
    box.querySelector('.reveal').scrollIntoView({ block: 'nearest', behavior: motionOn() ? 'smooth' : 'auto' });
  }
}

function begin(next) {
  round = next;
  view.render(last.route, last.content);
  window.scrollTo(0, 0);
}

function next() {
  speech.stop();
  round.index++;
  round.open = false;
  updateBadge();
  draw('enter');
  window.scrollTo(0, 0);
}

const view = {
  render(route, content) {
    last = { route, content };
    const id = `${route.type}/${route.date}`;
    if (!round || round.id !== id || round.finished) round = newRound(route, content, round?.id === id ? round.kind : 'sentences');
    const { sets } = round;
    const kinds = Object.keys(KINDS).filter(kind => sets[kind].length);
    app.innerHTML = `<h1 class="sr-only">${TYPES[route.type].title} 바꿔 말하기</h1>${studyTabs(route, 'swap', kinds.length > 0)}
      ${kinds.length > 1 ? `<div class="quiz-mode">${seg({ action: 'kind', options: kinds.map(kind => [kind, `${KINDS[kind].label} ${sets[kind].length}`]), current: round.kind, label: '무엇을 바꿀지' })}</div>` : ''}
      <div id="swap" class="quiz"></div>`;
    draw('enter');
  },

  actions: {
    open() { round.open = true; draw('open'); },
    said() {
      const card = round.cards[round.index];
      round.said++;
      if (card.kind === 'sentences') store.removeMistake(card.lines[0].en);
      next();
    },
    stuck() {
      const card = round.cards[round.index];
      round.stuck.push(card);
      if (card.kind === 'sentences') store.addMistake({ ...card.lines[0], tag: card.tag }, round.id);
      next();
    },
    retry() { begin(newRound(last.route, last.content, round.kind, round.stuck)); },
    kind(target) {
      if (!round.finished) paused.set(`${round.id}/${round.kind}`, round);
      const key = `${round.id}/${target.dataset.value}`;
      const kept = paused.get(key);
      paused.delete(key);
      begin(kept ?? newRound(last.route, last.content, target.dataset.value));
    },
    'say-all'(target) {
      if (target.classList.contains('playing')) { speech.stop(); return; }
      speakLines([...app.querySelectorAll('.reveal .line')], { button: target, follow: true });
    },
  },
};

export default view;
