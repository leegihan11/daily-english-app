/* 영어 듣기: 브라우저 음성 합성(Web Speech API).
   기기에 영어 음성이 있을 때만 쓸 수 있다. 없으면 available()이 false이고, 화면은 듣기 버튼을 감춘다
   (영어 음성이 없는 기기는 영어 문장을 한국어 음성으로 읽거나 아무 소리도 내지 않기 때문이다). */
import { setting } from './store.js';

const synth = window.speechSynthesis ?? null;
const ENGLISH = /^en([-_]|$)/i;
const NATURAL = /natural|neural|enhanced|premium/i;
const KNOWN_GOOD = /samantha|ava|aria|jenny|emma|andrew|brian|guy|zira|david|mark|google us english/i;
const SHADOW_MIN_PAUSE = 1500;
const LINE_PAUSE = 300;

let voices = [];
let session = null;
let onVoices = () => {};

function refresh() {
  voices = synth.getVoices().filter(voice => ENGLISH.test(voice.lang));
  onVoices();
}

/* 목소리 목록은 늦게 오기도 한다(Chrome·Android). 올 때마다 다시 본다. */
if (synth) {
  synth.onvoiceschanged = refresh;
  refresh();
}

export const supported = () => Boolean(synth);
export const available = () => voices.length > 0;
/** 영어 음성 목록, 자동 선택이 고를 순서대로(미국 영어·자연스러운 음성이 먼저). */
export const englishVoices = () => [...voices].sort((a, b) => rank(b) - rank(a));

/** 쓸 수 있는 영어 음성이 바뀔 때 부를 함수 하나를 정한다. */
export function watchVoices(callback) { onVoices = callback; }

/* 자동 선택: 미국 영어 > 자연스러운(뉴럴) 음성 > 널리 쓰이는 목소리 > 기기 안 음성 순으로 고른다. */
const rank = voice => (/^en[-_]US/i.test(voice.lang) ? 8 : 0) + (NATURAL.test(voice.name) ? 4 : 0)
  + (KNOWN_GOOD.test(voice.name) ? 2 : 0) + (voice.localService ? 1 : 0);

function pickVoice() {
  return voices.find(voice => voice.voiceURI === setting('voice')) ?? englishVoices()[0] ?? null;
}

/**
 * texts를 한 문장씩 차례로 읽는다.
 * onStart(i): i번째 문장을 읽기 시작함. onDone(error): 다 읽음·멈춤(error 없음) 또는 실패(error 있음).
 * '따라 말하기'를 켜면 문장마다 방금 읽은 길이만큼 멈춘다.
 */
export function play(texts, { onStart, onDone } = {}) {
  stop();
  const voice = pickVoice();
  if (!voice || !texts.length) { onDone?.(voice ? null : 'no-voice'); return; }
  session = { texts, voice, onStart, onDone, timer: 0, utterance: null };
  speak(session, 0);
}

function speak(current, index) {
  if (current !== session) return;
  if (index >= current.texts.length) { finish(current, null); return; }
  const utterance = new SpeechSynthesisUtterance(current.texts[index]);
  utterance.voice = current.voice;
  utterance.lang = current.voice.lang;
  utterance.rate = setting('rate');
  let startedAt = 0;
  utterance.onstart = () => {
    startedAt = performance.now();
    if (current === session) current.onStart?.(index);
  };
  utterance.onend = () => {
    if (current !== session) return;
    const last = index + 1 === current.texts.length;
    const pause = setting('shadow') ? Math.max(SHADOW_MIN_PAUSE, performance.now() - startedAt) : LINE_PAUSE;
    current.timer = setTimeout(() => speak(current, index + 1), last ? 0 : pause);
  };
  utterance.onerror = event => {
    if (event.error !== 'interrupted' && event.error !== 'canceled') finish(current, event.error);
  };
  current.utterance = utterance; // 참조를 쥐고 있어야 Chrome이 onend를 빠뜨리지 않는다
  synth.speak(utterance);
}

function finish(current, error) {
  if (current !== session) return;
  session = null;
  clearTimeout(current.timer);
  current.onDone?.(error);
}

/** 읽는 중이면 멈추고, 그 재생의 onDone을 부른다. */
export function stop() {
  const current = session;
  if (!current) return;
  session = null;
  clearTimeout(current.timer);
  synth.cancel();
  current.onDone?.(null);
}
