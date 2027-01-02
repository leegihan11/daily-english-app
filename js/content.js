/* 콘텐츠 JSON 불러오기(형식은 content/README.md).
   목록(index.json)은 앱을 열 때와 다시 볼 때마다 새로 받고, 날짜별 파일은 한 번 받으면 메모리에 둔다. */
import { TYPES, TYPE_IDS } from './types/index.js';
import { quizzable } from './ui.js';

const indexes = Object.fromEntries(TYPE_IDS.map(type => [type, []]));
const days = new Map();
let loaded = false;

async function getJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(response.status === 404 ? 'not-found' : `HTTP ${response.status}`);
  return response.json();
}

export async function refreshIndexes() {
  const lists = await Promise.all(TYPE_IDS.map(type => getJson(`content/${type}/index.json`)));
  TYPE_IDS.forEach((type, i) => { indexes[type] = lists[i]; });
  days.clear(); // 같은 날짜를 다시 만들어 올렸을 수 있다
  loaded = true;
}

export const indexesLoaded = () => loaded;

/** 그 종류의 목록, 최신 날짜부터. */
export const entries = type => indexes[type];
export const entry = (type, date) => indexes[type].find(item => item.date === date) ?? null;

/** 화면에 보일 종류 이름. 교재 날처럼 그날만 다르게 부르는 이름이 있으면 그것을 쓴다. */
export const kindName = (type, date) => TYPES[type].nameFor?.(entry(type, date)) ?? TYPES[type].name;

export const isDayLoaded = (type, date) => days.has(`${type}/${date}`);

export async function loadDay(type, date) {
  const id = `${type}/${date}`;
  if (!days.has(id)) days.set(id, await getJson(`content/${id}.json`));
  return days.get(id);
}

/** 그 종류의 하루 콘텐츠 전부, 최신 날짜부터(내 패턴 전체 목록·전체 퀴즈). */
export const loadAll = type => Promise.all(indexes[type].map(item => loadDay(type, item.date)));
export const isAllLoaded = type => indexes[type].every(item => isDayLoaded(type, item.date));

/** 목록에서 바로 앞뒤 날짜. older는 하루 전 쪽, newer는 하루 뒤 쪽. */
export function neighbors(type, date) {
  const list = indexes[type];
  const at = list.findIndex(item => item.date === date);
  return at < 0 ? { older: null, newer: null } : { older: list[at + 1] ?? null, newer: list[at - 1] ?? null };
}

/** 빈칸 퀴즈가 될 문장: key가 en 안에 있는 문장만, 같은 문장은 한 번만. */
export function uniqueQuizLines(lines) {
  const seen = new Set();
  return lines.filter(line => quizzable(line) && !seen.has(line.en) && seen.add(line.en));
}
