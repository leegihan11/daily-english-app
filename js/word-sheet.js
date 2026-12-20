/* 낱말 사전 창. 영어 글(lang="en")에서 낱말 하나를 고르면(휴대폰은 길게 누르기, PC는 두 번 누르기) 화면 아래에 뜻이 올라온다.
   고르기가 잠깐 멈춘 뒤에 찾으므로, 문장을 끌어서 고르는 동안에는 뜨지 않는다.
   창은 포커스를 가져가지 않는다(아이폰의 '말하기'·'찾아보기' 메뉴와 고른 글자를 그대로 둔다). 닫기 버튼·Esc·화면 이동으로 닫힌다. */
import { lookup } from './dictionary.js';
import { esc } from './util.js';
import { ICON, speakTexts } from './ui.js';
import { slideUp } from './motion.js';

const sheet = document.getElementById('word-sheet');
const WORD = /^[A-Za-z][A-Za-z'’-]{0,39}$/;
const SETTLE_MS = 350;
const LICENSE = 'https://creativecommons.org/licenses/by-sa/4.0/deed.ko';

let settleTimer = 0;
let current = ''; // 창에 띄운 낱말. 늦게 도착한 찾기 결과가 새로 고른 낱말을 덮지 않게 한다

const ACTIONS = {
  close: () => close(),
  word: button => open(button.dataset.word),
  say: button => speakTexts([button.dataset.word], { button }),
};

document.addEventListener('selectionchange', () => {
  clearTimeout(settleTimer);
  settleTimer = setTimeout(openSelection, SETTLE_MS);
});
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !sheet.hidden) close(); });
sheet.addEventListener('click', event => {
  const button = event.target.closest('[data-sheet]');
  if (button) ACTIONS[button.dataset.sheet](button);
});

/** 앱 본문의 영어 글에서 고른 낱말 하나. 아니면 ''. */
function selectedWord() {
  const selection = document.getSelection();
  const text = selection.toString().trim();
  const node = selection.anchorNode;
  const element = node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  return WORD.test(text) && element?.closest?.('#app [lang="en"]') ? text : '';
}

function openSelection() {
  const word = selectedWord();
  if (word) open(word);
}

export async function open(word) {
  if (word === current && !sheet.hidden) return;
  current = word;
  sheet.innerHTML = noteHtml(word, '찾는 중…');
  if (sheet.hidden) {
    sheet.hidden = false;
    slideUp(sheet);
  }
  let html;
  try {
    const item = await lookup(word);
    html = item ? entryHtml(item) : noteHtml(word, '사전에 없는 낱말이에요.');
  } catch {
    html = noteHtml(word, '사전을 받지 못했어요. 인터넷에 연결되면 다시 골라 주세요.');
  }
  if (word === current) sheet.innerHTML = html;
}

export function close() {
  current = '';
  sheet.hidden = true;
}

/* ---------- 그리기 ---------- */

const headHtml = (word, ipa = '') => `<div class="word-head">
    <p class="word-title" id="word-title" lang="en">${esc(word)}</p>${ipa ? `<p class="word-ipa">${esc(ipa)}</p>` : ''}
    <div class="word-tools">
      <button class="icon-btn" type="button" data-sheet="say" data-word="${esc(word)}" data-speech aria-label="낱말 듣기">${ICON.speak}</button>
      <button class="icon-btn" type="button" data-sheet="close" aria-label="사전 닫기">${ICON.close}</button>
    </div>
  </div>`;

const noteHtml = (word, note) => `${headHtml(word)}<p class="word-note">${note}</p>`;

const groupHtml = (title, items) => `<div class="word-group"><p class="word-pos">${esc(title)}</p><ol class="word-list">${items.join('')}</ol></div>`;

const wikiLink = (host, label, word) => `<a href="https://${host}/wiki/${encodeURIComponent(word)}" target="_blank" rel="noopener">${label}</a>`;

/** 한국어 뜻 → 한국어 번역 → 영어 뜻풀이 차례. */
function entryHtml(item) {
  const meanings = item.meanings.map(([pos, glosses]) => groupHtml(pos || '뜻', glosses.map(gloss => `<li>${esc(gloss)}</li>`)));
  const translations = item.translations.length ? [groupHtml('번역어', item.translations.map(([pos, sense, ko]) => `<li><b>${esc(ko)}</b>
    ${pos ? `<span class="word-tag">${esc(pos)}</span>` : ''}${sense ? ` <span class="word-sense" lang="en">${esc(sense)}</span>` : ''}</li>`))] : [];
  const definitions = item.definitions.map(([pos, glosses]) => groupHtml(`영어 풀이${pos ? ` · ${pos}` : ''}`,
    glosses.map(gloss => `<li lang="en">${esc(gloss)}</li>`)));
  const sources = [
    item.meanings.length && wikiLink('ko.wiktionary.org', '한국어 위키낱말사전', item.word),
    (item.translations.length || item.definitions.length) && wikiLink('en.wiktionary.org', '영어 위키낱말사전', item.word),
  ].filter(Boolean).join(', ');
  return `${headHtml(item.word, item.ipa)}
    ${item.from ? `<p class="word-note"><span lang="en">${esc(item.from)}</span>의 원형이에요.</p>` : ''}
    ${[...meanings, ...translations, ...definitions].join('')}
    ${item.base ? `<button class="btn word-base" type="button" data-sheet="word" data-word="${esc(item.base)}">원형 <span lang="en">${esc(item.base)}</span> 보기</button>` : ''}
    <p class="word-credit">출처: ${sources} · <a href="${LICENSE}" target="_blank" rel="noopener">CC BY-SA 4.0</a></p>`;
}
