/* 이 기기에 남는 학습 기록과 설정. localStorage 한 칸에 JSON 하나로 저장한다.
   저장 형식을 바꿀 때는 VERSION을 올리고, read()가 옛 형식을 새 형식으로 옮기게 한다. */
import { todayKey, addDays, isDateKey } from './util.js';

const KEY = 'daily-english';
const VERSION = 1;

/* 설정 목록. 새 설정은 여기 한 줄을 더하면 저장·검사·설정 화면의 선택지가 함께 생긴다.
   options가 없는 설정(voice)은 기기마다 선택지가 달라 화면이 직접 채운다. */
export const SETTINGS = {
  rate: { label: '듣기 속도', default: 0.95, options: [[0.75, '느리게'], [0.95, '보통'], [1.15, '빠르게']] },
  shadow: { label: '따라 말하기', default: false, options: [[false, '끔'], [true, '켬']] },
  voice: { label: '목소리', default: '' },
  textSize: { label: '글자 크기', default: 'm', options: [['m', '보통'], ['l', '크게'], ['xl', '아주 크게']] },
  hide: { label: '가리기', default: 'none', options: [['none', '모두 보기'], ['en', '영어 가리기'], ['ko', '뜻 가리기']] },
  quizSize: { label: '한 번에 풀 문제', default: 10, options: [[10, '10문제'], [20, '20문제'], [0, '전부']] },
  quizMode: { label: '퀴즈 방식', default: 'choice', options: [['choice', '선택형'], ['type', '입력형']] },
};

const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const isLine = value => isObject(value) && typeof value.en === 'string' && typeof value.ko === 'string';

function isValidSetting(name, value) {
  const spec = SETTINGS[name];
  if (!spec) return false;
  return spec.options ? spec.options.some(([option]) => option === value) : typeof value === typeof spec.default;
}

function blank() {
  const settings = Object.fromEntries(Object.entries(SETTINGS).map(([name, spec]) => [name, spec.default]));
  return { version: VERSION, settings, results: {}, swaps: {}, studyDays: [], mistakes: {}, saved: {} };
}

/* 저장된 값(또는 백업 파일)에서 알아보는 칸만 받아들이고, 나머지는 기본값으로 둔다. */
function read(raw) {
  if (!isObject(raw) || raw.version !== VERSION) throw new Error('unknown-format');
  const data = blank();
  for (const [name, value] of Object.entries(isObject(raw.settings) ? raw.settings : {})) {
    if (isValidSetting(name, value)) data.settings[name] = value;
  }
  for (const [id, result] of Object.entries(isObject(raw.results) ? raw.results : {})) {
    if (isObject(result?.last)) data.results[id] = result;
  }
  for (const [id, result] of Object.entries(isObject(raw.swaps) ? raw.swaps : {})) {
    if (isObject(result?.sentences) || isObject(result?.answers)) data.swaps[id] = result;
  }
  data.studyDays = Array.isArray(raw.studyDays) ? [...new Set(raw.studyDays.filter(isDateKey))] : [];
  for (const field of ['mistakes', 'saved']) {
    for (const [en, item] of Object.entries(isObject(raw[field]) ? raw[field] : {})) {
      if (isLine(item?.line)) data[field][en] = item;
    }
  }
  return data;
}

function load() {
  try {
    const stored = localStorage.getItem(KEY);
    return stored ? read(JSON.parse(stored)) : blank();
  } catch {
    return blank();
  }
}

let data = load();

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* 저장할 수 없는 환경(사생활 보호 모드 등): 이번 방문 동안만 기억한다 */ }
}

/* ---------- 설정 ---------- */

export const setting = name => data.settings[name];

export function setSetting(name, value) {
  if (!isValidSetting(name, value)) return;
  data.settings[name] = value;
  persist();
}

/** 화면의 data-value(문자열)를 설정의 실제 값(숫자·불리언 포함)으로 바꾼다. */
export const optionValue = (name, text) => SETTINGS[name]?.options?.find(([value]) => String(value) === text)?.[0];

/* ---------- 학습 기록 ---------- */

export function markStudied(day = todayKey()) {
  if (data.studyDays.includes(day)) return;
  data.studyDays.push(day);
  persist();
}

/** 하루 콘텐츠 퀴즈 한 판을 끝까지 풀었을 때. id는 'type/YYYY-MM-DD'. */
export function recordRound(id, correct, total) {
  const rounds = (data.results[id]?.rounds ?? 0) + 1;
  data.results[id] = { last: { correct, total }, rounds, at: Date.now() };
  persist();
  markStudied();
}

export const result = id => data.results[id] ?? null;

/** 바꿔 말하기 한 묶음(kind: sentences · answers)을 끝까지 했을 때. */
export function recordSwaps(id, kind, said, total) {
  data.swaps[id] = { ...data.swaps[id], [kind]: { said, total, at: Date.now() } };
  persist();
  markStudied();
}

export const swapResult = id => data.swaps[id] ?? null;

/** 오늘(또는 어제)까지 이어진 학습일 수. 오늘 아직 안 했어도 어제까지 이어졌으면 끊기지 않는다. */
export function streak(today = todayKey()) {
  const days = new Set(data.studyDays);
  let day = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(day)) { count++; day = addDays(day, -1); }
  return { count, doneToday: days.has(today) };
}

export function recentDays(length, today = todayKey()) {
  const days = new Set(data.studyDays);
  return Array.from({ length }, (_, i) => addDays(today, i - length + 1)).map(date => ({ date, studied: days.has(date) }));
}

/* ---------- 복습 문장 ---------- */

const copyLine = ({ en, ko, key, tag, more }) => ({
  en, ko, ...(key ? { key } : {}), ...(tag ? { tag } : {}), ...(Array.isArray(more) && more.length ? { more } : {}),
});
const newestFirst = collection => Object.values(collection).sort((a, b) => b.at - a.at);

/** 퀴즈에서 틀린 문장. 같은 문장을 다시 틀리면 횟수만 늘어난다. from은 'type/YYYY-MM-DD'. */
export function addMistake(line, from) {
  const count = (data.mistakes[line.en]?.count ?? 0) + 1;
  data.mistakes[line.en] = { line: copyLine(line), from, count, at: Date.now() };
  persist();
}

export function removeMistake(en) {
  if (!(en in data.mistakes)) return;
  delete data.mistakes[en];
  persist();
}

export const mistakes = () => newestFirst(data.mistakes);
export const isSaved = en => en in data.saved;
export const savedLines = () => newestFirst(data.saved);

/** 문장 저장을 켜고 끈다. 저장된 상태가 되면 true. */
export function toggleSaved(line, from) {
  if (isSaved(line.en)) delete data.saved[line.en];
  else data.saved[line.en] = { line: copyLine(line), from, at: Date.now() };
  persist();
  return isSaved(line.en);
}

/* ---------- 기록 전체 ---------- */

export const summary = () => ({
  days: data.studyDays.length,
  rounds: Object.keys(data.results).length,
  mistakes: Object.keys(data.mistakes).length,
  saved: Object.keys(data.saved).length,
});

export const exportJson = () => JSON.stringify(data, null, 2);

/** 백업 파일 내용으로 바꾼다. 형식이 맞지 않으면 예외를 던지고 지금 기록은 그대로 둔다. */
export function importJson(text) {
  data = read(JSON.parse(text));
  persist();
}

export function resetAll() {
  data = blank();
  persist();
}
