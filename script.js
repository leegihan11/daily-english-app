'use strict';

/* 콘텐츠 종류. 폴더 이름(content/<type>/)이 키다. */
const TYPES = {
  report: { name: '상무님 보고', title: '상무님 보고 스크립트' },
  spa: { name: 'SPA 패턴', title: 'SPA 매일 패턴' },
};
const QUIZ_SIZE = 10;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const STORAGE = { scores: 'daily-english:scores', mode: 'daily-english:quiz-mode' };

const ICON = {
  speak: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6"/><path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 18l-6-6 6-6"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/></svg>',
};

const app = document.getElementById('app');
const topbar = document.getElementById('topbar');
const indexes = {};          // type → [{ date, title }], 최신순
const contents = new Map();  // 'type/date' → 그날 콘텐츠
const view = { filter: 'all', hide: 'none', mode: readMode(), quiz: null };
let renderId = 0;
let lastView = null;
let homeScroll = 0;

/* ---------- 공통 ---------- */

const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeUrl = url => (/^https?:\/\//i.test(url) ? url : '#');
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());

function dateParts(date) {
  const [y, m, d] = date.split('-').map(Number);
  return { m, d, w: WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] };
}
const longDate = date => { const p = dateParts(date); return `${p.m}월 ${p.d}일 ${p.w}요일`; };
const shortDate = date => { const p = dateParts(date); return `${p.m}.${p.d} (${p.w})`; };

function shuffle(list) {
  const items = [...list];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/* 비교용: 대소문자·둥근 따옴표·문장부호 차이는 무시한다. */
const normalize = text => text.toLowerCase()
  .replace(/[‘’`´]/g, "'")
  .replace(/[^\p{L}\p{N}'\s-]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

function readScores() {
  try { return JSON.parse(localStorage.getItem(STORAGE.scores)) || {}; } catch { return {}; }
}
function saveScore(id, correct, total) {
  const scores = readScores();
  scores[id] = { correct, total, at: Date.now() };
  try { localStorage.setItem(STORAGE.scores, JSON.stringify(scores)); } catch { /* 저장 불가 환경: 점수만 남지 않는다 */ }
}
function readMode() {
  try { return localStorage.getItem(STORAGE.mode) === 'type' ? 'type' : 'choice'; } catch { return 'choice'; }
}

/* ---------- 데이터 ---------- */

async function getJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(response.status === 404 ? 'not-found' : `HTTP ${response.status}`);
  return response.json();
}

async function loadIndexes() {
  await Promise.all(Object.keys(TYPES).map(async type => {
    indexes[type] = await getJson(`content/${type}/index.json`);
  }));
}

async function loadContent(type, date) {
  const id = `${type}/${date}`;
  if (!contents.has(id)) contents.set(id, await getJson(`content/${id}.json`));
  return contents.get(id);
}

/* 빈칸 퀴즈가 될 문장: key가 en 안에 있는 문장만, 같은 문장은 한 번만. */
function quizPool(type, c) {
  const lines = type === 'report'
    ? [...c.script, ...c.patterns.map(p => p.example), ...c.qa.map(x => x.a)]
    : [...c.sentences.flatMap(s => [s, ...s.examples]), ...c.answer.lines, c.answer.checkup?.a];
  const seen = new Set();
  return lines.filter(line => line?.key && line.en.includes(line.key) && !seen.has(line.en) && seen.add(line.en));
}

/* ---------- 애니메이션 (anime.js) ----------
   transform·opacity만 움직이고, 끝나면 인라인 스타일을 지워 원래 레이아웃으로 돌아간다.
   anime.js를 못 불러왔거나 '동작 줄이기' 설정이면 아무것도 하지 않는다. */

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motionOn = () => Boolean(window.anime?.animate) && !reducedMotion.matches;

function clearInline(elements) {
  for (const el of elements) {
    el.style.removeProperty('opacity');
    el.style.removeProperty('transform');
  }
}

function animateIn(elements, distance = 14) {
  const targets = [...elements].slice(0, 16);
  if (!motionOn() || !targets.length) return;
  const { animate, stagger } = window.anime;
  animate(targets, {
    opacity: { from: 0 }, y: { from: distance }, duration: 460, delay: stagger(45), ease: 'outQuart',
    onComplete: () => clearInline(targets),
  });
}

function growBars(bars) {
  const targets = [...bars];
  if (!motionOn() || !targets.length) return;
  window.anime.animate(targets, {
    scaleX: { from: 0 }, duration: 700, delay: window.anime.stagger(40), ease: 'outQuart',
    onComplete: () => clearInline(targets),
  });
}

function pulse(el) {
  if (!motionOn() || !el) return;
  window.anime.animate(el, { scale: [1, 1.035, 1], duration: 380, ease: 'outQuad', onComplete: () => clearInline([el]) });
}

function shake(el) {
  if (!motionOn() || !el) return;
  window.anime.animate(el, { x: [0, -9, 8, -5, 3, 0], duration: 460, ease: 'outQuad', onComplete: () => clearInline([el]) });
}

function fadeIn(el) {
  if (!motionOn() || !el) return;
  window.anime.animate(el, { opacity: { from: 0 }, duration: 380, ease: 'outQuad', onComplete: () => clearInline([el]) });
}

function moveProgress(fill, to) {
  if (!motionOn()) { fill.style.transform = `scaleX(${to})`; return; }
  window.anime.animate(fill, { scaleX: to, duration: 450, ease: 'outQuart' });
}

function countUp(el, to) {
  if (!motionOn() || to === 0) { el.textContent = to; return; }
  const counter = { value: 0 };
  el.textContent = '0';
  window.anime.animate(counter, {
    value: to, duration: 800, ease: 'outQuart',
    onUpdate: () => { el.textContent = Math.round(counter.value); },
    onComplete: () => { el.textContent = to; },
  });
}

/* ---------- 듣기 (브라우저 음성 합성) ---------- */

const speech = {
  supported: 'speechSynthesis' in window,
  run: 0,
  button: null,

  voice() {
    const voices = speechSynthesis.getVoices().filter(v => /^en[-_]US/i.test(v.lang));
    return voices.find(v => /natural|google|samantha|aria|jenny/i.test(v.name)) || voices[0] || null;
  },

  /* lines: data-say를 가진 요소들. 긴 지문도 끊기지 않도록 문장 단위로 나눠 읽는다. */
  play(lines, button = null) {
    this.stop();
    if (!this.supported || !lines.length) return;
    const run = this.run;
    const voice = this.voice();
    const chunks = lines.flatMap(el => el.dataset.say.split(/(?<=[.!?])\s+/).map(text => ({ el, text })));
    this.button = button;
    button?.classList.add('playing');
    chunks.forEach(({ el, text }, i) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.92;
      if (voice) utterance.voice = voice;
      utterance.onstart = () => { if (run === this.run) el.classList.add('speaking'); };
      utterance.onend = utterance.onerror = () => {
        el.classList.remove('speaking');
        if (run === this.run && i === chunks.length - 1) this.release();
      };
      speechSynthesis.speak(utterance);
    });
  },

  release() {
    this.button?.classList.remove('playing');
    this.button = null;
  },

  stop() {
    this.run++;
    if (this.supported) speechSynthesis.cancel();
    document.querySelectorAll('.speaking').forEach(el => el.classList.remove('speaking'));
    this.release();
  },
};

/* ---------- 화면 조각 ---------- */

function marked(line) {
  const at = line.key ? line.en.indexOf(line.key) : -1;
  if (at < 0) return esc(line.en);
  return `${esc(line.en.slice(0, at))}<mark>${esc(line.key)}</mark>${esc(line.en.slice(at + line.key.length))}`;
}

const sayButton = () => `<button class="say" type="button" data-action="say" aria-label="문장 듣기">${ICON.speak}</button>`;

/* 영어 한 줄 + 뜻. 읽기 화면의 기본 단위이자 가리기·듣기의 단위. */
function lineHtml(line, { tag = 'li', cls = '', extra = '' } = {}) {
  return `<${tag} class="line ${cls}" data-say="${esc(line.en)}">
    ${line.tag ? `<p class="line-tag">${esc(line.tag)}</p>` : ''}
    <div class="line-main"><p class="en" lang="en">${marked(line)}</p>${sayButton()}</div>
    <p class="ko">${esc(line.ko)}</p>
    ${line.note ? `<p class="line-note">${esc(line.note)}</p>` : ''}${extra}
  </${tag}>`;
}

function seg(action, options, current, label) {
  return `<div class="seg" role="radiogroup" aria-label="${label}">${options.map(([value, text]) =>
    `<button type="button" role="radio" aria-checked="${value === current}" data-action="${action}" data-value="${value}">${text}</button>`).join('')}</div>`;
}

function selectSeg(button) {
  button.closest('.seg').querySelectorAll('[role="radio"]').forEach(b => b.setAttribute('aria-checked', String(b === button)));
}

const playButton = () => `<button class="btn small play" type="button" data-action="play">
  <span class="when-idle">${ICON.play}전체 듣기</span><span class="when-playing">${ICON.stop}멈춤</span></button>`;

function block(title, body, { play = false } = {}) {
  return `<section class="block" data-anim>
    <div class="block-head"><h2>${title}</h2>${play ? playButton() : ''}</div>
    ${body}
  </section>`;
}

const subBlock = (title, body) => `<div class="sub-block"><h3>${title}</h3>${body}</div>`;

function setTopbar(route) {
  topbar.innerHTML = route.view === 'home'
    ? '<a class="wordmark" href="#/">Daily English</a>'
    : `<a class="back" href="#/">${ICON.back}<span>목록</span></a>
       <span class="topbar-title">${TYPES[route.type].name} · ${shortDate(route.date)}</span>`;
}

function tabs(route, active) {
  const base = `#/${route.type}/${route.date}`;
  const current = name => (name === active ? ' aria-current="page"' : '');
  return `<nav class="tabs" aria-label="학습 방법">
    <a href="${base}"${current('read')}>읽고 듣기</a><a href="${base}/quiz"${current('quiz')}>빈칸 퀴즈</a></nav>`;
}

/* ---------- 홈 ---------- */

function todayCard(type, today, scores) {
  const info = TYPES[type];
  const entry = indexes[type].find(e => e.date === today);
  if (!entry) {
    const latest = indexes[type][0];
    return `<article class="today-card tint-${type} waiting">
      <h2 class="card-kind">${info.title}</h2>
      <p class="card-title">오늘 것은 아직 도착 전이에요</p>
      <p class="card-meta">매일 오전 6시쯤 도착해요.</p>
      ${latest ? `<div class="card-actions"><a class="btn" href="#/${type}/${latest.date}">최근 것 보기 · ${shortDate(latest.date)}</a></div>` : ''}
    </article>`;
  }
  const score = scores[`${type}/${today}`];
  return `<article class="today-card tint-${type}">
    <h2 class="card-kind">${info.title}</h2>
    <p class="card-title">${esc(entry.title)}</p>
    <p class="card-meta">${score ? `최근 퀴즈 ${score.correct} / ${score.total}` : '아직 퀴즈를 풀지 않았어요'}</p>
    <div class="card-actions">
      <a class="btn primary" href="#/${type}/${today}">읽고 듣기</a>
      <a class="btn" href="#/${type}/${today}/quiz">빈칸 퀴즈</a>
    </div>
  </article>`;
}

function archiveRows(today, scores) {
  const rows = Object.keys(TYPES)
    .filter(type => view.filter === 'all' || view.filter === type)
    .flatMap(type => indexes[type].filter(e => e.date !== today).map(e => ({ type, ...e })))
    .sort((a, b) => b.date.localeCompare(a.date) || a.type.localeCompare(b.type));
  if (!rows.length) return '<li class="empty">아직 지난 콘텐츠가 없어요.</li>';
  return rows.map(row => {
    const score = scores[`${row.type}/${row.date}`];
    return `<li><a class="row" href="#/${row.type}/${row.date}">
      <span class="row-date">${shortDate(row.date)}</span>
      <span class="row-kind kind-${row.type}">${TYPES[row.type].name}</span>
      <span class="row-title">${esc(row.title)}</span>
      <span class="row-score">${score ? `퀴즈 ${score.correct}/${score.total}` : ''}</span>
    </a></li>`;
  }).join('');
}

function renderHome({ animate = true } = {}) {
  const today = todayKey();
  const types = Object.keys(TYPES);
  const scores = readScores();
  const arrived = types.filter(type => indexes[type].some(e => e.date === today)).length;
  const total = types.reduce((n, type) => n + indexes[type].length, 0);
  const done = types.reduce((n, type) => n + indexes[type].filter(e => scores[`${type}/${e.date}`]).length, 0);
  const message = arrived === types.length ? '오늘의 보고 스크립트와 SPA 패턴이 모두 도착했어요.'
    : arrived ? `오늘 콘텐츠 ${types.length}편 중 ${arrived}편이 도착했어요.`
      : '오늘 콘텐츠는 매일 오전 6시쯤 도착해요.';

  app.innerHTML = `
    <section class="hello" data-anim>
      <h1 class="greeting">${longDate(today)}</h1>
      <p class="sub">${message}</p>
      ${total ? `<p class="stats">지금까지 <b>${total}</b>편 · 퀴즈 푼 콘텐츠 <b>${done}</b>편</p>` : ''}
    </section>
    <div class="today">${types.map(type => todayCard(type, today, scores)).join('')}</div>
    <section class="archive" data-anim>
      <div class="block-head">
        <h2>지난 학습</h2>
        ${seg('filter', [['all', '전체'], ...types.map(type => [type, TYPES[type].name])], view.filter, '종류')}
      </div>
      <ul class="archive-list" id="archive-list">${archiveRows(today, scores)}</ul>
    </section>`;
  if (animate) animateIn(app.querySelectorAll('[data-anim], .today-card, .archive-list > li'));
}

/* ---------- 읽기 ---------- */

function docHead(route, c) {
  const source = c.source
    ? `<p class="doc-source">오늘의 연구 · <a href="${esc(safeUrl(c.source.url))}" target="_blank" rel="noopener">${esc(c.source.title)}</a>${c.source.publisher ? ` · ${esc(c.source.publisher)}` : ''}</p>`
    : '';
  return `<header class="doc-head tint-${route.type}" data-anim>
    <h1>${esc(c.title)}</h1>
    <p class="doc-meta">${TYPES[route.type].title} · ${longDate(route.date)}</p>
    ${source}
  </header>`;
}

function reportBody(c) {
  const patterns = c.patterns.map(p => `<li class="pattern">
      <p class="frame" lang="en">${esc(p.frame)}</p>
      ${p.use ? `<p class="use">${esc(p.use)}</p>` : ''}
      ${lineHtml(p.example, { tag: 'div', cls: 'ex' })}
    </li>`).join('');
  const words = c.words.map(w => `<li class="line pair" data-say="${esc(w.en)}">
      <div class="line-main"><p class="en" lang="en">${esc(w.en)}</p>${sayButton()}</div><p class="ko">${esc(w.ko)}</p></li>`).join('');
  const plain = c.plain.map(p => `<li class="line pair" data-say="${esc(p.en)}">
      <p class="ko">${esc(p.ko)}</p><div class="line-main"><p class="en" lang="en">${esc(p.en)}</p>${sayButton()}</div></li>`).join('');
  const qa = c.qa.map(x => `<li class="qa">
      ${lineHtml(x.q, { tag: 'div', cls: 'q' })}
      ${lineHtml(x.a, { tag: 'div', cls: 'a' })}
    </li>`).join('');
  return [
    block('보고 스크립트', `<ol class="lines numbered">${c.script.map(line => lineHtml(line)).join('')}</ol>`, { play: true }),
    block('핵심 패턴', `<ul class="patterns">${patterns}</ul>`),
    block('단어·표현', `<ul class="pairs">${words}</ul>`),
    block('어려운 한국말 → 쉬운 영어', `<ul class="pairs">${plain}</ul>`),
    block('상무님 예상 질문', `<ul class="qa-list">${qa}</ul>`, { play: true }),
  ].join('');
}

function chartHtml(chart) {
  const max = Math.max(...chart.series.flatMap(s => s.values.map(Math.abs))) || 1;
  const unit = esc(chart.unit || '');
  const legend = chart.series.length > 1
    ? `<ul class="legend">${chart.series.map((s, k) => `<li><span class="swatch s${k}"></span>${esc(s.name)}</li>`).join('')}</ul>`
    : '';
  const rows = chart.labels.map((label, i) => `<div class="bar-row">
      <span class="bar-label">${esc(label)}</span>
      <div class="bar-group">${chart.series.map((s, k) => `<div class="bar">
        <span class="bar-track"><span class="bar-fill s${k}" style="width:${(Math.max(0, s.values[i]) / max) * 100}%"></span></span>
        <span class="bar-value">${Number(s.values[i]).toLocaleString('en-US')}${unit}</span></div>`).join('')}</div>
    </div>`).join('');
  return `<figure class="chart">
    <figcaption><b>${esc(chart.title)}</b>${chart.caption ? ` · ${esc(chart.caption)}` : ''}</figcaption>
    ${legend}<div class="bars">${rows}</div>
  </figure>`;
}

function spaBody(c) {
  const a = c.answer;
  const sentences = c.sentences.map(s => lineHtml(s, {
    extra: `<p class="frame-line"><b>틀</b> ${esc(s.frame)}</p>
      ${s.examples.length ? `<details class="examples"><summary>응용 예문 ${s.examples.length}개</summary>
        <ul class="lines">${s.examples.map(e => lineHtml(e, { cls: 'ex' })).join('')}</ul></details>` : ''}`,
  })).join('');
  const answer = [
    a.scope ? `<p class="scope">${esc(a.scope)}</p>` : '',
    subBlock('질문', lineHtml(a.question, { tag: 'div', cls: 'q' })),
    a.passage ? subBlock('지문', lineHtml(a.passage, { tag: 'div', cls: 'passage' })) : '',
    a.scenes?.length ? subBlock('사진', `<div class="scenes">${a.scenes.map(s =>
      `<div class="scene"><p class="scene-label">${esc(s.label)}</p><p class="scene-text">${esc(s.text)}</p></div>`).join('')}</div>`) : '',
    a.chart ? subBlock('그래프', chartHtml(a.chart)) : '',
    subBlock(a.passage ? '모범 요약' : '모범 답변', `<ul class="lines">${a.lines.map(line => lineHtml(line)).join('')}</ul>`),
    a.checkup ? subBlock('Check-up', lineHtml(a.checkup.q, { tag: 'div', cls: 'q' }) + lineHtml(a.checkup.a, { tag: 'div' })) : '',
    a.flow ? `<p class="flow"><b>흐름</b> ${esc(a.flow)}</p>` : '',
  ].join('');
  const sources = c.sources?.length
    ? block('출처', `<ul class="sources">${c.sources.map(s => `<li><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}</ul>`)
    : '';
  return block('오늘 외울 문장', `<ol class="lines numbered">${sentences}</ol>`, { play: true })
    + block(`오늘 외울 답변 · ${esc(a.label)}`, answer, { play: true })
    + sources;
}

function renderRead(route, c) {
  app.innerHTML = `
    ${docHead(route, c)}
    ${tabs(route, 'read')}
    <div class="study-bar">${seg('hide', [['none', '모두 보기'], ['en', '영어 가리기'], ['ko', '뜻 가리기']], view.hide, '가리기')}</div>
    <div class="reader hide-${view.hide}">${route.type === 'report' ? reportBody(c) : spaBody(c)}</div>
    <div class="cta"><a class="btn primary wide" href="#/${route.type}/${route.date}/quiz">빈칸 퀴즈 풀기</a></div>`;
  animateIn(app.querySelectorAll('[data-anim]'));
  growBars(app.querySelectorAll('.bar-fill'));
}

/* ---------- 빈칸 퀴즈 ---------- */

function newRound(id, pool, subset = null) {
  const keys = [...new Set(pool.map(line => line.key))];
  const lines = subset ? shuffle(subset) : shuffle(pool).slice(0, QUIZ_SIZE);
  return {
    id, pool, full: !subset, index: 0, answer: null, correct: 0, wrong: [], saved: false,
    items: lines.map(line => ({
      line,
      choices: shuffle([line.key, ...shuffle(keys.filter(key => key !== line.key)).slice(0, 3)]),
    })),
  };
}

function questionHtml(q) {
  const { line, choices } = q.items[q.index];
  const a = q.answer;
  const total = q.items.length;
  const at = line.en.indexOf(line.key);
  const blank = a
    ? `<span class="blank ${a.ok ? 'ok' : 'no'}">${esc(line.key)}</span>`
    : `<span class="blank" aria-hidden="true">${esc(line.key)}</span><span class="sr-only">빈칸</span>`;
  const words = line.key.split(/\s+/).length;
  const input = view.mode === 'choice'
    ? `<div class="choices">${choices.map(choice => {
      const state = !a ? '' : choice === line.key ? 'correct' : choice === a.given ? 'wrong' : '';
      return `<button type="button" class="choice ${state}" data-action="choose" data-value="${esc(choice)}" lang="en"${a ? ' disabled' : ''}>${esc(choice)}</button>`;
    }).join('')}</div>`
    : `<form class="type-form" data-form="type">
        <input class="type-input${a ? (a.ok ? ' ok' : ' no') : ''}" name="answer" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"
          aria-label="빈칸에 들어갈 표현" placeholder="${words}단어"${a ? ` value="${esc(a.given ?? '')}" disabled` : ''}>
        <button class="btn primary" type="submit"${a ? ' disabled' : ''}>확인</button>
      </form>
      ${a ? '' : '<button class="link-button" type="button" data-action="give-up">모르겠어요 · 정답 보기</button>'}`;
  const feedback = a ? `<div class="feedback" aria-live="polite">
      <p class="verdict ${a.ok ? 'ok' : 'no'}">${a.ok ? '정답이에요' : `정답은 <b lang="en">${esc(line.key)}</b>`}</p>
      <div class="feedback-actions">
        <button class="btn" type="button" data-action="say" data-say="${esc(line.en)}">${ICON.speak}문장 듣기</button>
        <button class="btn primary" type="button" data-action="next">${q.index + 1 === total ? '결과 보기' : '다음 문제'}</button>
      </div>
    </div>` : '';
  return `<div class="quiz-top">
      <div class="progress" role="progressbar" aria-label="푼 문제" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${q.index + (a ? 1 : 0)}">
        <span class="progress-fill" style="transform:scaleX(${q.index / total})"></span></div>
      <span class="count">${q.index + 1} / ${total}</span>
    </div>
    <div class="quiz-mode">${seg('mode', [['choice', '선택형'], ['type', '입력형']], view.mode, '문제 방식')}</div>
    <article class="q-card">
      ${line.tag ? `<p class="q-tag">${esc(line.tag)}</p>` : ''}
      <p class="q-ko">${esc(line.ko)}</p>
      <p class="q-en" lang="en">${esc(line.en.slice(0, at))}${blank}${esc(line.en.slice(at + line.key.length))}</p>
      ${input}
      ${feedback}
    </article>`;
}

function resultHtml(q) {
  const total = q.items.length;
  const wrong = q.wrong.length;
  return `<section class="result">
    <p class="score"><span class="score-num">${q.correct}</span><span class="score-total"> / ${total}</span></p>
    <p class="score-sub">정답률 ${Math.round((q.correct / total) * 100)}%${q.full ? '' : ' · 틀린 문제 다시 풀기'}</p>
    <div class="result-actions">
      ${wrong ? `<button class="btn primary" type="button" data-action="retry-wrong">틀린 ${wrong}문제 다시</button>` : ''}
      <button class="btn${wrong ? '' : ' primary'}" type="button" data-action="restart">새 문제로 다시</button>
      <a class="btn" href="#/${q.id}">읽고 듣기로</a>
    </div>
    ${wrong
      ? `<h2 class="result-head">틀린 문제</h2><ul class="lines">${q.wrong.map(line => lineHtml(line, { cls: 'ex' })).join('')}</ul>`
      : '<p class="perfect">모두 맞혔어요. 내일 콘텐츠로 이어서 공부해요.</p>'}
  </section>`;
}

/* change: 'enter'(새 문제) · 'answer'(방금 답함) · 'mode'(방식 전환) */
function drawQuiz(change) {
  const q = view.quiz;
  const box = document.getElementById('quiz');
  if (!q || !box) return;
  if (!q.items.length) {
    box.innerHTML = '<p class="state-text">빈칸으로 만들 문장이 없어요.</p>';
    return;
  }
  if (q.index >= q.items.length) {
    box.innerHTML = resultHtml(q);
    if (q.full && !q.saved) { saveScore(q.id, q.correct, q.items.length); q.saved = true; }
    countUp(box.querySelector('.score-num'), q.correct);
    animateIn(box.querySelectorAll('.score-sub, .result-actions, .result-head, .result .line, .perfect'));
    return;
  }
  box.innerHTML = questionHtml(q);
  const fill = box.querySelector('.progress-fill');
  if (change === 'enter') {
    animateIn(box.querySelectorAll('.q-card, .q-card .choice'), 18);
    if (view.mode === 'type') box.querySelector('.type-input').focus({ preventScroll: true });
  }
  if (change === 'mode' && view.mode === 'type' && !q.answer) box.querySelector('.type-input').focus({ preventScroll: true });
  if (change === 'answer') {
    moveProgress(fill, (q.index + 1) / q.items.length);
    fadeIn(box.querySelector('.blank'));
    pulse(box.querySelector('.choice.correct'));
    shake(box.querySelector('.choice.wrong') || box.querySelector('.type-input.no'));
    animateIn(box.querySelectorAll('.feedback'), 8);
    box.querySelector('[data-action="next"]').focus({ preventScroll: true });
    box.querySelector('.feedback').scrollIntoView({ block: 'nearest', behavior: motionOn() ? 'smooth' : 'auto' });
  } else if (q.answer) {
    fill.style.transform = `scaleX(${(q.index + 1) / q.items.length})`;
  }
}

function answer(given) {
  const q = view.quiz;
  if (!q || q.answer) return;
  const { line } = q.items[q.index];
  const ok = given !== null && normalize(given) === normalize(line.key);
  q.answer = { given, ok };
  if (ok) q.correct++; else q.wrong.push(line);
  drawQuiz('answer');
}

function renderQuiz(route, c) {
  const id = `${route.type}/${route.date}`;
  if (view.quiz?.id !== id) view.quiz = newRound(id, quizPool(route.type, c));
  app.innerHTML = `<h1 class="sr-only">${TYPES[route.type].title} 빈칸 퀴즈</h1>${tabs(route, 'quiz')}<div id="quiz" class="quiz"></div>`;
  drawQuiz('enter');
}

/* ---------- 상태 화면 ---------- */

function renderError(error) {
  const notFound = error.message === 'not-found';
  app.innerHTML = `<section class="state" data-anim>
    <h1>${notFound ? '이 날짜의 콘텐츠가 없어요' : '콘텐츠를 불러오지 못했어요'}</h1>
    <p>${notFound ? '목록에서 다른 날짜를 골라 주세요.' : '인터넷 연결을 확인하고 다시 시도해 주세요.'}</p>
    <div class="card-actions">
      ${notFound ? '' : '<button class="btn primary" type="button" data-action="retry">다시 시도</button>'}
      <a class="btn" href="#/">목록으로</a>
    </div>
  </section>`;
}

/* ---------- 라우팅 ---------- */

function parseRoute() {
  const [type, date, mode] = location.hash.replace(/^#\/?/, '').split('/');
  if (TYPES[type] && /^\d{4}-\d{2}-\d{2}$/.test(date || '')) return { type, date, view: mode === 'quiz' ? 'quiz' : 'read' };
  return { view: 'home' };
}

async function render() {
  const id = ++renderId;
  const route = parseRoute();
  speech.stop();
  if (lastView === 'home' && route.view !== 'home') homeScroll = window.scrollY;
  setTopbar(route);
  document.body.dataset.view = route.view;

  if (route.view === 'home') {
    renderHome();
    window.scrollTo(0, lastView && lastView !== 'home' ? homeScroll : 0);
    lastView = 'home';
    return;
  }
  lastView = route.view;
  if (!contents.has(`${route.type}/${route.date}`)) app.innerHTML = '<p class="status">불러오는 중…</p>';
  let content;
  try {
    content = await loadContent(route.type, route.date);
  } catch (error) {
    if (id === renderId) renderError(error);
    return;
  }
  if (id !== renderId) return;
  if (route.view === 'quiz') renderQuiz(route, content); else renderRead(route, content);
  window.scrollTo(0, 0);
}

async function boot() {
  try {
    await loadIndexes();
  } catch (error) {
    document.body.dataset.view = 'error';
    renderError(error);
    return;
  }
  render();
}

/* ---------- 이벤트 (모두 위임, 한 번만 등록) ---------- */

const actions = {
  say(target) {
    const line = target.closest('[data-say]');
    if (line) speech.play([line]);
  },
  play(target) {
    if (target.classList.contains('playing')) { speech.stop(); return; }
    const lines = target.closest('.block').querySelectorAll('[data-say]:not(.ex)');
    speech.play([...lines], target);
  },
  hide(target) {
    view.hide = target.dataset.value;
    selectSeg(target);
    const reader = app.querySelector('.reader');
    reader.className = `reader hide-${view.hide}`;
    reader.querySelectorAll('.revealed').forEach(el => el.classList.remove('revealed'));
  },
  filter(target) {
    view.filter = target.dataset.value;
    selectSeg(target);
    const list = document.getElementById('archive-list');
    list.innerHTML = archiveRows(todayKey(), readScores());
    animateIn(list.children, 10);
  },
  mode(target) {
    view.mode = target.dataset.value;
    try { localStorage.setItem(STORAGE.mode, view.mode); } catch { /* 저장 불가 환경 */ }
    drawQuiz('mode');
  },
  choose(target) { answer(target.dataset.value); },
  'give-up'() { answer(null); },
  next() {
    view.quiz.index++;
    view.quiz.answer = null;
    speech.stop();
    drawQuiz('enter');
    window.scrollTo(0, 0);
  },
  'retry-wrong'() {
    const q = view.quiz;
    view.quiz = newRound(q.id, q.pool, q.wrong);
    drawQuiz('enter');
    window.scrollTo(0, 0);
  },
  restart() {
    view.quiz = newRound(view.quiz.id, view.quiz.pool);
    drawQuiz('enter');
    window.scrollTo(0, 0);
  },
  retry() { boot(); },
};

app.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (target) { actions[target.dataset.action](target); return; }
  /* 가리기 중에는 줄을 눌러 그 줄만 보이게 한다. */
  const line = event.target.closest('.reader .line');
  if (line && view.hide !== 'none' && !event.target.closest('a, summary')) line.classList.toggle('revealed');
});

app.addEventListener('submit', event => {
  if (!event.target.matches('[data-form="type"]')) return;
  event.preventDefault();
  const given = event.target.elements.answer.value;
  if (given.trim()) answer(given);
});

/* 선택형에서는 숫자 1~4로 고를 수 있다. */
document.addEventListener('keydown', event => {
  const q = view.quiz;
  if (parseRoute().view !== 'quiz' || !q || q.answer || view.mode !== 'choice' || event.ctrlKey || event.metaKey || event.altKey) return;
  const choices = app.querySelectorAll('.choice');
  const n = Number(event.key);
  if (n >= 1 && n <= choices.length) choices[n - 1].click();
});

/* 앱을 다시 열면(탭 복귀) 새로 도착한 콘텐츠를 반영한다. */
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || parseRoute().view !== 'home') return;
  try {
    await loadIndexes();
    contents.clear();
    if (parseRoute().view === 'home') renderHome({ animate: false });
  } catch { /* 오프라인이면 지금 화면을 그대로 둔다 */ }
});

window.addEventListener('hashchange', render);
if (!speech.supported) document.documentElement.classList.add('no-speech');
else speechSynthesis.getVoices();
boot();
