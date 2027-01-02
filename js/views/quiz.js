/* 빈칸 퀴즈: 하루 콘텐츠(#/type/date/quiz), 복습 묶음(#/review/<묶음>/quiz), 모은 패턴 전체(#/patterns/quiz)의 문장으로 문제를 낸다.
   틀린 문장은 복습의 '틀린 문장'에 모이고, 어디서든 다시 맞히면 빠진다. */
import { TYPES, hasSwaps } from '../types/index.js';
import { uniqueQuizLines, kindName } from '../content.js';
import * as store from '../store.js';
import * as speech from '../speech.js';
import { esc, shuffle, normalize, shortDate } from '../util.js';
import { app, ICON, seg, studyTabs, nextStep, lineHtml, moreBox, remember, quizzable, updateBadge } from '../ui.js';
import { animateIn, moveProgress, fadeIn, pulse, shake, countUp, motionOn } from '../motion.js';
import { REVIEW_SETS } from './review.js';

const CHOICES = 4;

let round = null;
let last = { route: null, content: null };

/* 문제를 낼 문장 묶음. items: [{ line, from }], keys: 오답 선택지로 쓸 표현들.
   core: 먼저 낼 문장(외울 문장·답변)의 en. 한 판이 그보다 길 때만 나머지를 섞는다. review: 점수를 남기지 않는 복습 묶음. showFrom: 문제마다 어느 날 문장인지 보여 준다. */
function sourceFor(route, content) {
  if (route.set) {
    const set = REVIEW_SETS[route.set];
    const items = set.items().filter(item => quizzable(item.line)).map(({ line, from }) => ({ line, from }));
    const keys = [...store.mistakes(), ...store.savedLines()].map(item => item.line.key).filter(Boolean);
    return { id: `review/${route.set}`, review: true, showFrom: true, items, keys, back: set.href, backLabel: `${set.label} 목록`, perfect: set.perfect };
  }
  if (route.bank) { // content: 내 패턴의 모든 날(최신부터)
    const seen = new Set();
    const items = content
      .flatMap(day => uniqueQuizLines(TYPES.mine.quizLines(day)).map(line => ({ line, from: `mine/${day.date}` })))
      .filter(item => !seen.has(item.line.en) && seen.add(item.line.en));
    return {
      id: 'mine/all', review: false, showFrom: true, items, keys: items.map(item => item.line.key),
      back: '#/patterns', backLabel: '패턴 목록으로', perfect: '모두 맞혔어요. 모은 패턴이 이제 내 것이 됐어요.',
    };
  }
  const id = `${route.type}/${route.date}`;
  const lines = uniqueQuizLines(TYPES[route.type].quizLines(content));
  return {
    id, review: false, showFrom: false, core: new Set(TYPES[route.type].coreLines?.(content).map(line => line?.en)), items: lines.map(line => ({ line, from: id })), keys: lines.map(line => line.key),
    back: `#/${id}`, backLabel: '읽고 듣기로', perfect: '모두 맞혔어요. 내일 콘텐츠로 이어서 공부해요.',
  };
}

function distinctKeys(keys) {
  const seen = new Set();
  return keys.filter(key => !seen.has(normalize(key)) && seen.add(normalize(key)));
}

/** 새 판. retry가 있으면 그 문제들만 다시 낸다(점수는 남기지 않는다). */
function newRound(source, retry = null) {
  const size = store.setting('quizSize');
  const isCore = item => source.core?.has(item.line.en) ?? false;
  const inOrder = shuffle(source.items).sort((a, b) => isCore(b) - isCore(a));
  const picked = shuffle(retry ?? inOrder.slice(0, size || source.items.length));
  const keys = distinctKeys(source.keys);
  return {
    source, full: !retry, index: 0, answer: null, correct: 0, wrong: [], finished: false,
    canChoose: keys.length >= 2,
    items: picked.map(item => ({
      ...item,
      choices: shuffle([item.line.key, ...shuffle(keys.filter(key => normalize(key) !== normalize(item.line.key))).slice(0, CHOICES - 1)]),
    })),
  };
}

/* 오답 선택지를 만들 표현이 모자라면(복습 문장이 하나뿐일 때) 입력형으로만 낸다. */
const mode = () => (round.canChoose ? store.setting('quizMode') : 'type');

function fromLabel(from) {
  const [type, date] = from.split('/');
  return TYPES[type] ? `${kindName(type, date)} · ${shortDate(date)}` : '';
}

function questionHtml() {
  const { line, choices, from } = round.items[round.index];
  const a = round.answer;
  const total = round.items.length;
  const at = line.en.indexOf(line.key);
  const blank = a
    ? `<span class="blank ${a.ok ? 'ok' : 'no'}">${esc(line.key)}</span>`
    : `<span class="blank" aria-hidden="true">${esc(line.key)}</span><span class="sr-only">빈칸</span>`;
  const input = mode() === 'choice'
    ? `<div class="choices">${choices.map((choice, i) => {
      const state = !a ? '' : choice === line.key ? 'correct' : choice === a.given ? 'wrong' : '';
      return `<button type="button" class="choice ${state}" data-action="choose" data-value="${esc(choice)}" lang="en"${a ? ' disabled' : ''}>
        <span class="choice-num" aria-hidden="true">${i + 1}</span>${esc(choice)}</button>`;
    }).join('')}</div>`
    : `<form class="type-form" data-form="type">
        <input class="type-input${a ? (a.ok ? ' ok' : ' no') : ''}" name="answer" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"
          aria-label="빈칸에 들어갈 표현" placeholder="${line.key.split(/\s+/).length}단어"${a ? ` value="${esc(a.given ?? '')}" disabled` : ''}>
        <button class="btn primary" type="submit"${a ? ' disabled' : ''}>확인</button>
      </form>
      ${a ? '' : '<button class="link-button" type="button" data-action="give-up">모르겠어요 · 정답 보기</button>'}`;
  remember(line);
  const feedback = a ? `<div class="feedback" data-en="${esc(line.en)}" aria-live="polite">
      <p class="verdict ${a.ok ? 'ok' : 'no'}">${a.ok ? '정답이에요' : `정답은 <b lang="en">${esc(line.key)}</b>`}</p>
      ${a.ok ? '' : '<p class="verdict-note">틀린 문장에 담았어요. 복습에서 다시 풀 수 있어요.</p>'}
      ${line.more?.length ? moreBox(line.more, { open: true }) : ''}
      <div class="feedback-actions">
        <button class="btn" type="button" data-action="say" data-speech>${ICON.speak}문장 듣기</button>
        <button class="btn save-toggle" type="button" data-action="save" aria-pressed="${store.isSaved(line.en)}">${ICON.star}저장</button>
        <button class="btn primary" type="button" data-action="next">${round.index + 1 === total ? '결과 보기' : '다음 문제'}</button>
      </div>
    </div>` : '';
  return `<div class="quiz-top">
      <div class="progress" role="progressbar" aria-label="푼 문제" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${round.index + (a ? 1 : 0)}">
        <span class="progress-fill" style="transform:scaleX(${round.index / total})"></span></div>
      <span class="count">${round.index + 1} / ${total}</span>
    </div>
    ${round.canChoose ? `<div class="quiz-mode">${seg({ name: 'quizMode', options: store.SETTINGS.quizMode.options, current: mode(), label: '문제 방식' })}</div>` : ''}
    <article class="q-card" data-from="${esc(from)}">
      <p class="q-tag">${[round.source.showFrom ? fromLabel(from) : '', line.tag ? esc(line.tag) : ''].filter(Boolean).join(' · ')}</p>
      <p class="q-ko">${esc(line.ko)}</p>
      <p class="q-en" lang="en">${esc(line.en.slice(0, at))}${blank}${esc(line.en.slice(at + line.key.length))}</p>
      ${input}
      ${feedback}
    </article>`;
}

function resultHtml() {
  const total = round.items.length;
  const wrong = round.wrong.length;
  const { source } = round;
  const more = sourceFor(last.route, last.content).items.length > 0; // 복습 문장을 다 맞히면 낼 문제가 없다
  const { route, content } = last;
  const nextUp = route.type ? nextStep(route, 'quiz', hasSwaps(route, content), `btn${wrong ? '' : ' primary'}`) : '';
  return `<section class="result">
    <p class="score"><span class="score-num">${round.correct}</span><span class="score-total"> / ${total}</span></p>
    <p class="score-sub">정답률 ${Math.round((round.correct / total) * 100)}%${round.full ? '' : ' · 틀린 문제 다시 풀기'}</p>
    <div class="result-actions">
      ${wrong ? `<button class="btn primary" type="button" data-action="retry-wrong">틀린 ${wrong}문제 다시</button>` : ''}
      ${nextUp}
      ${more ? `<button class="btn${wrong || nextUp ? '' : ' primary'}" type="button" data-action="restart">새 문제로 다시</button>` : ''}
      <a class="btn" href="${source.back}">${source.backLabel}</a>
    </div>
    ${wrong
      ? `<h2 class="result-head">틀린 문제</h2><p class="result-note">복습의 '틀린 문장'에도 담겼어요.</p>
        <ul class="lines">${round.wrong.map(item => lineHtml(item.line, { cls: 'ex', from: item.from })).join('')}</ul>`
      : `<p class="perfect">${source.perfect}</p>`}
  </section>`;
}

function finish() {
  if (round.finished) return;
  round.finished = true;
  if (round.full && !round.source.review) store.recordRound(round.source.id, round.correct, round.items.length);
  else store.markStudied();
}

/* change: 'enter'(새 문제) · 'answer'(방금 답함) · 'mode'(방식 전환) */
function draw(change) {
  const box = document.getElementById('quiz');
  if (!box) return;
  if (!round.items.length) {
    box.innerHTML = `<p class="empty-state">빈칸으로 낼 문장이 없어요.</p>
      <div class="result-actions"><a class="btn" href="${round.source.back}">${round.source.backLabel}</a></div>`;
    return;
  }
  if (round.index >= round.items.length) {
    finish();
    box.innerHTML = resultHtml();
    countUp(box.querySelector('.score-num'), round.correct);
    animateIn(box.querySelectorAll('.score-sub, .result-actions, .result-head, .result-note, .result .line, .perfect'));
    return;
  }
  box.innerHTML = questionHtml();
  const input = box.querySelector('.type-input:not(:disabled)');
  if (change === 'enter') {
    animateIn(box.querySelectorAll('.q-card, .q-card .choice'), 18);
    input?.focus({ preventScroll: true });
  }
  if (change === 'mode') input?.focus({ preventScroll: true });
  if (change === 'answer') {
    moveProgress(box.querySelector('.progress-fill'), (round.index + 1) / round.items.length);
    fadeIn(box.querySelector('.blank'));
    pulse(box.querySelector('.choice.correct'));
    shake(box.querySelector('.choice.wrong') || box.querySelector('.type-input.no'));
    animateIn(box.querySelectorAll('.feedback'), 8);
    box.querySelector('[data-action="next"]').focus({ preventScroll: true });
    box.querySelector('.feedback').scrollIntoView({ block: 'nearest', behavior: motionOn() ? 'smooth' : 'auto' });
  }
}

function answer(given) {
  if (!round || round.answer || round.index >= round.items.length) return;
  const item = round.items[round.index];
  const ok = given !== null && normalize(given) === normalize(item.line.key);
  round.answer = { given, ok };
  if (ok) {
    round.correct++;
    store.removeMistake(item.line.en);
  } else {
    round.wrong.push(item);
    store.addMistake(item.line, item.from);
  }
  updateBadge();
  draw('answer');
}

function begin(next) {
  round = next;
  draw('enter');
  window.scrollTo(0, 0);
}

export default {
  render(route, content) {
    last = { route, content };
    const source = sourceFor(route, content);
    if (!round || round.source.id !== source.id || round.finished) round = newRound(source);
    const head = route.set ? `<h1 class="page-title">${REVIEW_SETS[route.set].label} 퀴즈</h1>`
      : route.bank ? '<h1 class="page-title">모은 패턴 전체 퀴즈</h1>'
        : `<h1 class="sr-only">${TYPES[route.type].title} 빈칸 퀴즈</h1>${studyTabs(route, 'quiz', hasSwaps(route, content))}`;
    app.innerHTML = `${head}<div id="quiz" class="quiz"></div>`;
    draw('enter');
  },

  actions: {
    choose(target) { answer(target.dataset.value); },
    'give-up'() { answer(null); },
    next() {
      speech.stop();
      round.index++;
      round.answer = null;
      draw('enter');
      window.scrollTo(0, 0);
    },
    'retry-wrong'() { begin(newRound(round.source, round.wrong)); },
    restart() { begin(newRound(sourceFor(last.route, last.content))); },
  },

  forms: {
    type(form) {
      const given = form.elements.answer.value;
      if (given.trim()) answer(given);
    },
  },

  onSetting(name) {
    if (name === 'quizMode' && round.index < round.items.length) draw('mode');
  },

  /* 선택형은 숫자 1~4로 고른다. */
  onKey(event) {
    if (!round || round.answer || mode() !== 'choice' || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest?.('input, textarea, select')) return;
    const choices = app.querySelectorAll('.choice');
    const n = Number(event.key);
    if (n >= 1 && n <= choices.length) choices[n - 1].click();
  },
};
