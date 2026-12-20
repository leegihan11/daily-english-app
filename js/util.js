/* 날짜·문자열·배열·기기 도우미. 화면과 저장소에 기대지 않는 함수만 둔다. */

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const KST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' });
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ENTITIES[c]);
export const safeUrl = url => (/^https?:\/\//i.test(url) ? url : '#');

/** 아이폰·아이패드. 이 기기의 브라우저는 모두 WebKit이고, 아이패드는 Mac처럼 자신을 밝힌다. */
export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 한국 날짜 'YYYY-MM-DD'. 콘텐츠 날짜와 학습 기록이 모두 이 기준을 쓴다. */
export const todayKey = () => KST.format(new Date());
export const isDateKey = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

function toUtc(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export const addDays = (key, days) => {
  const date = toUtc(key);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export const weekday = key => WEEKDAYS[toUtc(key).getUTCDay()];
export const longDate = key => { const d = toUtc(key); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${weekday(key)}요일`; };
export const shortDate = key => { const d = toUtc(key); return `${d.getUTCMonth() + 1}.${d.getUTCDate()} (${weekday(key)})`; };

export function shuffle(list) {
  const items = [...list];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** 답 비교용: 대소문자·둥근 따옴표·문장부호 차이는 무시한다. */
export const normalize = text => String(text).toLowerCase()
  .replace(/[‘’`´]/g, "'")
  .replace(/[^\p{L}\p{N}'\s-]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

/** 긴 지문도 끊기지 않고 읽히도록 문장 단위로 나눈다. */
export const sentences = text => text.split(/(?<=[.!?])\s+/).filter(Boolean);
