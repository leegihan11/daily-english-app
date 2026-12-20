/* 애니메이션 (anime.js).
   transform·opacity만 움직이고, 끝나면 인라인 스타일을 지워 원래 레이아웃으로 돌아간다.
   anime.js를 못 불러왔거나 '동작 줄이기' 설정이면 아무것도 하지 않는다. 그래서 내용이 숨은 채로 남는 일이 없다. */

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export const motionOn = () => Boolean(window.anime?.animate) && !reducedMotion.matches;

function clearInline(elements) {
  for (const el of elements) {
    el.style.removeProperty('opacity');
    el.style.removeProperty('transform');
  }
}

/** 요소들이 차례로 떠오른다. 화면 밖까지 오래 걸리지 않게 앞쪽 16개만 움직인다. */
export function animateIn(elements, distance = 14) {
  const targets = [...elements].slice(0, 16);
  if (!motionOn() || !targets.length) return;
  window.anime.animate(targets, {
    opacity: { from: 0 }, y: { from: distance }, duration: 460, delay: window.anime.stagger(45), ease: 'outQuart',
    onComplete: () => clearInline(targets),
  });
}

export function growBars(bars) {
  const targets = [...bars];
  if (!motionOn() || !targets.length) return;
  window.anime.animate(targets, {
    scaleX: { from: 0 }, duration: 700, delay: window.anime.stagger(40), ease: 'outQuart',
    onComplete: () => clearInline(targets),
  });
}

export function pulse(el) {
  if (!motionOn() || !el) return;
  window.anime.animate(el, { scale: [1, 1.035, 1], duration: 380, ease: 'outQuad', onComplete: () => clearInline([el]) });
}

export function shake(el) {
  if (!motionOn() || !el) return;
  window.anime.animate(el, { x: [0, -9, 8, -5, 3, 0], duration: 460, ease: 'outQuad', onComplete: () => clearInline([el]) });
}

/** 아래에서 올라온다(낱말 사전 창). */
export function slideUp(el) {
  if (!motionOn() || !el) return;
  window.anime.animate(el, { opacity: { from: 0 }, y: { from: 28 }, duration: 320, ease: 'outQuart', onComplete: () => clearInline([el]) });
}

export function fadeIn(el) {
  if (!motionOn() || !el) return;
  window.anime.animate(el, { opacity: { from: 0 }, duration: 380, ease: 'outQuad', onComplete: () => clearInline([el]) });
}

export function moveProgress(fill, to) {
  if (!motionOn()) { fill.style.transform = `scaleX(${to})`; return; }
  window.anime.animate(fill, { scaleX: to, duration: 450, ease: 'outQuart' });
}

export function countUp(el, to) {
  if (!motionOn() || to === 0) { el.textContent = to; return; }
  const counter = { value: 0 };
  el.textContent = '0';
  window.anime.animate(counter, {
    value: to, duration: 800, ease: 'outQuart',
    onUpdate: () => { el.textContent = Math.round(counter.value); },
    onComplete: () => { el.textContent = to; },
  });
}
