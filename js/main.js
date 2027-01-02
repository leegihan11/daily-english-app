/* 앱 시작점: 주소(#/...)를 화면으로 잇고, 모든 클릭·입력을 한곳에서 받아 지금 화면에 넘긴다.

   주소                        화면
   #/                          home      오늘 콘텐츠, 연속 학습, 지난 학습
   #/<종류>/<날짜>             read      읽고 듣기
   #/<종류>/<날짜>/quiz        quiz      그날 빈칸 퀴즈
   #/<종류>/<날짜>/swap        swap      그날 바꿔 말하기
   #/patterns                  patterns  내 패턴 자산(대화에서 모은 패턴 전체)
   #/patterns/quiz             quiz      모은 패턴 전체 퀴즈
   #/review[/saved]            review    틀린 문장 · 저장한 문장
   #/review/<묶음>/quiz        quiz      복습 퀴즈
   #/settings                  settings  설정

   화면 모듈(views/*.js)의 모양: {
     render(route, content),               content는 하루 콘텐츠가 필요한 화면에만 온다(내 패턴 화면은 모든 날의 배열)
     actions?: { 이름(target) },            data-action="이름" 클릭
     forms?: { 이름(form) },                data-form="이름" 제출
     changes?: { 이름(input) },             data-change="이름" 값 바뀜
     inputs?: { 이름(input) },              data-input="이름" 글자 칠 때마다
     onSetting?(name), onLinesChanged?(route), onClick?(event), onKey?(event)
   } */
import { TYPES } from './types/index.js';
import { refreshIndexes, indexesLoaded, kindName, loadDay, isDayLoaded, loadAll, isAllLoaded } from './content.js';
import * as store from './store.js';
import * as speech from './speech.js';
import { app, ICON, resetLines, lineFor, selectSeg, toast, updateBadge, applySettings, speakLines } from './ui.js';
import { shortDate } from './util.js';
import * as wordSheet from './word-sheet.js';
import { fadeIn } from './motion.js';
import home from './views/home.js';
import read from './views/read.js';
import quiz from './views/quiz.js';
import swap from './views/swap.js';
import review, { REVIEW_SETS } from './views/review.js';
import settings from './views/settings.js';
import patterns from './views/patterns.js';

const VIEWS = { home, read, quiz, swap, review, settings, patterns };
const TOP_LEVEL = new Set(['home', 'patterns', 'review', 'settings']);
const DAY_VIEWS = { quiz: 'quiz', swap: 'swap' }; // 하루 주소의 마지막 칸 → 화면. 없으면 읽고 듣기
const TOP_LABELS = { home: '홈', patterns: '패턴', review: '복습', settings: '설정' };
const topbar = document.getElementById('topbar');
const tabbar = document.getElementById('tabbar');

let route = { view: 'home', hash: '#/' };
let renderId = 0;
let top = { view: 'home', hash: '#/' }; // 공부 화면의 '뒤로'가 돌아갈 곳: 마지막으로 본 메뉴 화면
const scrollByHash = new Map();     // 메뉴 화면으로 돌아오면 보던 자리로

function parseRoute(hash) {
  const [a = '', b = '', c = ''] = hash.replace(/^#\/?/, '').split('/');
  if (a === 'settings') return { view: 'settings', hash: '#/settings' };
  if (a === 'patterns') {
    if (b === 'quiz') return { view: 'quiz', bank: true, hash: '#/patterns/quiz' };
    return { view: 'patterns', bank: true, hash: '#/patterns' };
  }
  if (a === 'review') {
    const set = REVIEW_SETS[b] ? b : 'mistakes';
    if (c === 'quiz') return { view: 'quiz', set, hash: `#/review/${set}/quiz` };
    return { view: 'review', set, hash: REVIEW_SETS[set].href };
  }
  if (TYPES[a] && /^\d{4}-\d{2}-\d{2}$/.test(b)) {
    const view = DAY_VIEWS[c] ?? 'read';
    return { view, type: a, date: b, hash: `#/${a}/${b}${view === 'read' ? '' : `/${view}`}` };
  }
  return { view: 'home', hash: '#/' };
}

function backLink(next) {
  if (next.set) return { href: REVIEW_SETS[next.set].href, label: '복습' };
  if (next.bank) return { href: '#/patterns', label: '패턴' };
  return { href: top.hash, label: TOP_LABELS[top.view] };
}

/* 화면 틀: 위쪽 막대, 아래쪽 메뉴, 종류 색. */
function setChrome(next) {
  document.body.dataset.view = next.view;
  const color = next.type ?? (next.bank ? 'mine' : null);
  if (color) app.dataset.type = color; else delete app.dataset.type;
  if (TOP_LEVEL.has(next.view)) {
    topbar.innerHTML = '<a class="wordmark" href="#/">Daily English</a>';
  } else {
    const back = backLink(next);
    const title = next.set ? `${REVIEW_SETS[next.set].label} 퀴즈`
      : next.bank ? '모은 패턴 전체 퀴즈' : `${kindName(next.type, next.date)} · ${shortDate(next.date)}`;
    topbar.innerHTML = `<a class="back" href="${back.href}">${ICON.back}<span>${back.label}</span></a><span class="topbar-title">${title}</span>`;
  }
  for (const link of tabbar.querySelectorAll('a')) {
    if (link.dataset.tab === next.view) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
}

function renderError(error) {
  const notFound = error.message === 'not-found';
  const offline = !navigator.onLine;
  const title = notFound ? '이 날짜의 콘텐츠가 없어요' : offline ? '인터넷에 연결되어 있지 않아요' : '콘텐츠를 불러오지 못했어요';
  const help = notFound ? '목록에서 다른 날짜를 골라 주세요.'
    : offline ? '한 번 연 콘텐츠는 오프라인에서도 볼 수 있어요. 연결되면 다시 시도해 주세요.' : '잠시 뒤 다시 시도해 주세요.';
  app.innerHTML = `<section class="state">
    <h1>${title}</h1><p>${help}</p>
    <div class="card-actions">
      ${notFound ? '' : '<button class="btn primary" type="button" data-action="retry">다시 시도</button>'}
      <a class="btn" href="#/">홈으로</a>
    </div>
  </section>`;
}

async function render() {
  const id = ++renderId;
  const next = parseRoute(location.hash);
  speech.stop();
  wordSheet.close();
  if (TOP_LEVEL.has(route.view)) scrollByHash.set(route.hash, window.scrollY);
  if (TOP_LEVEL.has(next.view)) top = next;
  route = next;
  setChrome(next);

  let content = null;
  try {
    if (next.view !== 'review' && next.view !== 'settings' && !indexesLoaded()) await refreshIndexes();
    if (next.bank) {
      if (!isAllLoaded('mine')) app.innerHTML = '<p class="status">불러오는 중…</p>';
      content = await loadAll('mine');
    } else if (next.type) {
      if (!isDayLoaded(next.type, next.date)) app.innerHTML = '<p class="status">불러오는 중…</p>';
      content = await loadDay(next.type, next.date);
    }
  } catch (error) {
    if (id === renderId) renderError(error);
    return;
  }
  if (id !== renderId) return;

  setChrome(next); // 목록을 받은 뒤라야 교재 날 이름을 안다
  resetLines();
  VIEWS[next.view].render(next, content);
  window.scrollTo(0, TOP_LEVEL.has(next.view) ? scrollByHash.get(next.hash) ?? 0 : 0);
}

/* ---------- 모든 화면이 함께 쓰는 동작 ---------- */

const shared = {
  say(target) {
    const line = target.closest('[data-en]');
    if (line) speakLines([line]);
  },
  save(target) {
    const line = lineFor(target.closest('[data-en]')?.dataset.en);
    if (!line) return;
    const saved = store.toggleSaved(line, target.closest('[data-from]')?.dataset.from ?? '');
    target.setAttribute('aria-pressed', String(saved));
    toast(saved ? '복습 › 저장한 문장에 담았어요.' : '저장한 문장에서 뺐어요.');
    VIEWS[route.view].onLinesChanged?.(route);
  },
  set(target) {
    const { name } = target.dataset;
    store.setSetting(name, store.optionValue(name, target.dataset.value));
    selectSeg(target);
    applySettings();
    VIEWS[route.view].onSetting?.(name);
  },
  /* 💡 더 알기 말풍선 여닫기 */
  more(target) {
    const box = document.getElementById(target.getAttribute('aria-controls'));
    if (!box) return;
    const open = box.hidden;
    box.hidden = !open;
    target.setAttribute('aria-expanded', String(open));
    if (open) fadeIn(box);
  },
  retry() { render(); },
};

app.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (!target) { VIEWS[route.view].onClick?.(event); return; }
  const name = target.dataset.action;
  (VIEWS[route.view].actions?.[name] ?? shared[name])?.(target);
});

app.addEventListener('submit', event => {
  const name = event.target.dataset.form;
  if (!name) return;
  event.preventDefault();
  VIEWS[route.view].forms?.[name]?.(event.target);
});

app.addEventListener('change', event => {
  const name = event.target.dataset.change;
  if (name) VIEWS[route.view].changes?.[name]?.(event.target);
});

app.addEventListener('input', event => {
  const name = event.target.dataset.input;
  if (name) VIEWS[route.view].inputs?.[name]?.(event.target);
});

document.addEventListener('keydown', event => VIEWS[route.view].onKey?.(event));
window.addEventListener('hashchange', render);

/* 앱으로 돌아오면 새로 도착한 콘텐츠를 반영한다. 오프라인이면 지금 화면을 그대로 둔다. */
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  try { await refreshIndexes(); } catch { return; }
  if (route.view === 'home') home.render(route, null, { quiet: true });
  if (route.view === 'patterns') {
    const shown = route;
    try { const days = await loadAll('mine'); if (route === shown) patterns.render(route, days, { quiet: true }); } catch { /* 지금 목록을 그대로 둔다 */ }
  }
});

/* 듣기를 쓸 수 있을 때만 듣기 버튼이 보인다(style.css의 .can-speak). 설정 화면은 목소리 목록을 다시 그린다. */
function syncSpeech() {
  document.documentElement.classList.toggle('can-speak', speech.available());
  if (route.view === 'settings') settings.render(route, null, { quiet: true });
}

speech.watchVoices(syncSpeech);
document.documentElement.classList.toggle('can-speak', speech.available());
applySettings();
updateBadge();
navigator.storage?.persist?.().catch(() => { /* 브라우저가 거절해도 기록은 평소처럼 저장된다 */ });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* 오프라인 저장 없이도 앱은 동작한다 */ });
render();
