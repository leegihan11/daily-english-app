/* 여러 화면이 함께 쓰는 조각: 아이콘, 문장 한 줄, 더 알기 말풍선, 세그먼트 버튼, 탭, 알림, 듣기 연결. */
import { esc, sentences } from './util.js';
import * as store from './store.js';
import * as speech from './speech.js';
import { motionOn } from './motion.js';

export const app = document.getElementById('app');
const toastBox = document.getElementById('toast');
const reviewBadge = document.getElementById('review-badge');

const svg = (body, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICON = {
  speak: svg('<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6"/><path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/>'),
  star: svg('<path d="M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z"/>'),
  back: svg('<path d="M14.5 18l-6-6 6-6"/>'),
  next: svg('<path d="M9.5 6l6 6-6 6"/>', 18),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 16),
  close: svg('<path d="M7 7l10 10M17 7 7 17"/>', 18),
  play: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/></svg>',
  bulb: svg('<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.7 10.7c.7.6 1.2 1.4 1.2 2.3h5c0-.9.5-1.7 1.2-2.3A6 6 0 0 0 12 3z"/>'),
};

/* ---------- 문장 ---------- */

/* 이번 화면에 그린 문장. 저장 버튼이 영어 문장으로 문장 전체(뜻·key·tag)를 찾는다. 화면을 새로 그릴 때마다 비운다. */
const drawnLines = new Map();
export const resetLines = () => drawnLines.clear();
export const remember = line => { drawnLines.set(line.en, line); };
export const lineFor = en => drawnLines.get(en) ?? null;

export const quizzable = line => Boolean(line?.key && line.en?.includes(line.key));

/** 영어 문장에서 key 부분을 형광펜으로 칠한다. */
export function marked(line) {
  const at = line.key ? line.en.indexOf(line.key) : -1;
  if (at < 0) return esc(line.en);
  return `${esc(line.en.slice(0, at))}<mark>${esc(line.key)}</mark>${esc(line.en.slice(at + line.key.length))}`;
}

/* ---------- 더 알기 ----------
   콘텐츠의 more(짧은 설명 배열: 발음, 뉘앙스, 비슷한 표현, 흔한 실수 등)는 '💡 더 알면 좋은 것' 칩으로 여닫는 말풍선이 된다.
   칩은 설명 글(뜻) 바로 아래에 두어 영어 문장 폭을 줄이지 않고, 말풍선 꼬리가 칩을 가리킨다. 여닫기는 main.js의 공통 동작 'more'. */

let moreCount = 0;

/** 칩 + 접힌 말풍선. more가 없으면 빈 문자열. */
export function moreHtml(item) {
  if (!Array.isArray(item?.more) || !item.more.length) return '';
  const id = `more-${++moreCount}`;
  return `<button class="more-chip" type="button" data-action="more" aria-expanded="false" aria-controls="${id}">${ICON.bulb}<span>더 알면 좋은 것</span><span class="more-count">${item.more.length}</span></button>
    ${moreBox(item.more, { id })}`;
}

/** 더 알기 말풍선. open이면 칩 없이 처음부터 펼친 상자(퀴즈 정답 뒤)이고 제목을 단다. */
export const moreBox = (notes, { id = '', open = false } = {}) => `<div class="more${open ? ' open' : ''}"${id ? ` id="${id}"` : ''}${open ? '' : ' hidden'}>
    ${open ? `<p class="more-head">${ICON.bulb}더 알면 좋은 것</p>` : ''}
    <ul class="more-list">${notes.map(note => `<li>${esc(note)}</li>`).join('')}</ul>
  </div>`;

export const sayButton = () => `<button class="icon-btn say" type="button" data-action="say" data-speech aria-label="문장 듣기">${ICON.speak}</button>`;
export const saveButton = en => `<button class="icon-btn save" type="button" data-action="save" aria-pressed="${store.isSaved(en)}" aria-label="복습할 문장으로 저장">${ICON.star}</button>`;

/**
 * 영어 문장 한 줄 + 뜻 + 듣기·저장 버튼. 읽기·복습 화면의 기본 단위이자 가리기·듣기의 단위.
 * 저장 버튼은 빈칸 퀴즈가 될 수 있는 문장(key가 있는 문장)에만 붙는다. from: 문장이 나온 날('type/YYYY-MM-DD').
 */
export function lineHtml(line, { tag = 'li', cls = '', extra = '', from = '' } = {}) {
  remember(line);
  return `<${tag} class="line ${cls}" data-en="${esc(line.en)}"${from ? ` data-from="${esc(from)}"` : ''}>
    ${line.tag ? `<p class="line-tag">${esc(line.tag)}</p>` : ''}
    <div class="line-main"><p class="en" lang="en">${marked(line)}</p>
      <div class="line-tools">${sayButton()}${quizzable(line) ? saveButton(line.en) : ''}</div></div>
    <p class="ko">${esc(line.ko)}</p>
    ${line.note ? `<p class="line-note">${esc(line.note)}</p>` : ''}${moreHtml(line)}${extra}
  </${tag}>`;
}

/** 단어·표현 한 쌍. koFirst면 한국말을 위에 둔다(어려운 한국말 → 쉬운 영어). */
export function pairHtml(pair, { koFirst = false } = {}) {
  const en = `<div class="line-main"><p class="en" lang="en">${esc(pair.en)}</p><div class="line-tools">${sayButton()}</div></div>`;
  const ko = `<p class="ko">${esc(pair.ko)}</p>`;
  return `<li class="line pair" data-en="${esc(pair.en)}">${koFirst ? ko + en : en + ko}${moreHtml(pair)}</li>`;
}

/* ---------- 묶음·선택 ---------- */

export const playButton = () => `<button class="btn small play" type="button" data-action="play" data-speech aria-pressed="false">
  <span class="when-idle">${ICON.play}전체 듣기</span><span class="when-playing">${ICON.stop}멈춤</span></button>`;

export function block(title, body, { play = false } = {}) {
  return `<section class="block" data-anim>
    <div class="block-head"><h2>${title}</h2>${play ? playButton() : ''}</div>
    ${body}
  </section>`;
}

/** 접는 묶음. note는 제목 아래 작은 글씨, play면 펼친 안쪽에 '전체 듣기'를 둔다. title·note는 HTML. */
export const fold = (title, body, { open = false, play = false, note = '' } = {}) => `<details class="fold"${open ? ' open' : ''}>
    <summary><span class="fold-title">${title}${note ? `<small>${note}</small>` : ''}</span></summary>
    <div class="fold-body">${play ? `<div class="fold-tools" data-speech>${playButton()}</div>` : ''}${body}</div>
  </details>`;

export const subBlock = (title, body) => `<div class="sub-block"><h3>${title}</h3>${body}</div>`;

/**
 * 하나만 고르는 버튼 묶음. name이 있으면 그 설정을 바꾸는 'set' 동작이 되고,
 * 없으면 action 이름으로 화면이 직접 처리한다.
 */
export function seg({ action = 'set', name = '', options, current, label }) {
  return `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${options.map(([value, text]) =>
    `<button type="button" role="radio" aria-checked="${value === current}" data-action="${action}"${name ? ` data-name="${name}"` : ''} data-value="${esc(String(value))}">${esc(text)}</button>`).join('')}</div>`;
}

export function selectSeg(button) {
  button.closest('.seg').querySelectorAll('[role="radio"]').forEach(b => b.setAttribute('aria-checked', String(b === button)));
}

/* 하루 공부 순서. 어느 종류든 이 순서와 이름을 그대로 쓴다. 바꿔 말하기는 카드가 있는 날만 나온다. */
const STEPS = [['read', '읽고 듣기', ''], ['quiz', '빈칸 퀴즈', '/quiz'], ['swap', '바꿔 말하기', '/swap']];

/** 그날의 단계 목록: [{ name, label, href }]. hasSwaps: 바꿔 말하기 카드가 있는지. */
export const studySteps = (route, hasSwaps) => STEPS
  .filter(([name]) => name !== 'swap' || hasSwaps)
  .map(([name, text, path], i) => ({ name, label: `${i + 1} ${text}`, href: `#/${route.type}/${route.date}${path}` }));

export const studyTabs = (route, active, hasSwaps) => `<nav class="tabs steps" aria-label="공부 순서">${studySteps(route, hasSwaps).map(step =>
  `<a href="${step.href}"${step.name === active ? ' aria-current="page"' : ''}>${step.label}</a>`).join('')}</nav>`;

/** 다음 단계로 가는 버튼. 마지막 단계면 빈 문자열. */
export function nextStep(route, active, hasSwaps, cls = 'btn primary wide') {
  const steps = studySteps(route, hasSwaps);
  const next = steps[steps.findIndex(step => step.name === active) + 1];
  return next ? `<a class="${cls}" href="${next.href}">다음 · ${next.label}</a>` : '';
}

/* ---------- 알림·전역 상태 ---------- */

let toastTimer = 0;
export function toast(message) {
  toastBox.textContent = message;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastBox.hidden = true; }, 2600);
}

export function updateBadge() {
  const count = store.mistakes().length;
  reviewBadge.hidden = count === 0;
  reviewBadge.textContent = count > 99 ? '99+' : String(count);
}

export function applySettings() {
  document.documentElement.dataset.textSize = store.setting('textSize');
}

/* ---------- 듣기 연결 ---------- */

/** 문장이 화면 밖에 있으면 가운데로 옮긴다(전체 듣기 중 읽는 줄 따라가기). */
function keepInView(el) {
  const { top, bottom } = el.getBoundingClientRect();
  if (top < 80 || bottom > window.innerHeight - 24) el.scrollIntoView({ block: 'center', behavior: motionOn() ? 'smooth' : 'auto' });
}

/**
 * texts를 읽는다. button은 재생 중 표시(.playing)를 받고, onLine(i)은 i번째 문장을 읽기 시작할 때 불린다.
 * 실패하면 이유를 알린다.
 */
export function speakTexts(texts, { button = null, onLine, onEnd } = {}) {
  button?.classList.add('playing');
  button?.setAttribute('aria-pressed', 'true');
  speech.play(texts, {
    onStart: onLine,
    onDone(error) {
      button?.classList.remove('playing');
      button?.setAttribute('aria-pressed', 'false');
      onEnd?.();
      if (error) toast(error === 'no-voice' ? '이 기기에는 영어 음성이 없어요. 설정에서 확인해 주세요.' : '듣기를 재생하지 못했어요. 설정에서 다른 목소리를 골라 보세요.');
    },
  });
}

/** 문장 요소(data-en)들을 차례로 읽으며, 읽는 줄을 칠한다. follow면 읽는 줄로 화면을 옮긴다. */
export function speakLines(elements, { button = null, follow = false } = {}) {
  const parts = elements.flatMap(el => sentences(el.dataset.en).map(text => ({ el, text })));
  let reading = null;
  const mark = el => {
    reading?.classList.remove('speaking');
    reading = el;
    el?.classList.add('speaking');
  };
  speakTexts(parts.map(part => part.text), {
    button,
    onLine(i) {
      if (parts[i].el === reading) return;
      mark(parts[i].el);
      if (follow) keepInView(reading);
    },
    onEnd: () => mark(null),
  });
}
