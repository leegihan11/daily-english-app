/* SPA 매일 패턴 (content/spa). 형식은 content/README.md의 spa. */
import { esc, safeUrl } from '../util.js';
import { lineHtml, block, subBlock } from '../ui.js';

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

/** 외울 문장 목록: 문장마다 틀 한 줄과 접힌 응용 예문. 내 패턴(교재 날)도 같은 모양을 쓴다. */
export function sentencesHtml(list) {
  const items = list.map(s => lineHtml(s, {
    extra: `<p class="frame-line"><b>틀</b> ${esc(s.frame)}</p>${s.origin ? `<p class="frame-line"><b>교재</b> ${esc(s.origin)}</p>` : ''}
      ${s.examples.length ? `<details class="examples"><summary>응용 예문 ${s.examples.length}개</summary>
        <ul class="lines">${s.examples.map(e => lineHtml(e, { cls: 'ex' })).join('')}</ul></details>` : ''}`,
  })).join('');
  return `<ol class="lines numbered">${items}</ol>`;
}

/**
 * 바꿔 말하기 카드. 외운 문장·답변(base)에서 무엇을 바꿀지(change) 보고 말한 뒤 모범 답(lines)을 연다.
 * 답변은 change가 줄마다 하나라서, 줄마다 그대로 쓸 틀(answer.frames)을 붙인다.
 */
export function swapSets(sentences = [], answers = []) {
  return {
    sentences: sentences.flatMap(s => (s.swaps ?? []).map(swap => ({ ...swap, kind: 'sentences', tag: s.tag, base: [s] }))),
    answers: answers.flatMap(a => (a.swaps ?? []).map(swap => ({
      ...swap, kind: 'answers', tag: a.label, base: a.lines,
      change: swap.change.map((row, i) => ({ ...row, frame: a.frames?.[i] })),
    }))),
  };
}

/** 답변에서 빈칸 퀴즈가 될 문장. */
export const answerQuizLines = a => [...a.lines, a.checkup?.a];

/* 답변 문장들. step(교재의 Step 1·2·3 같은 칸)이 있으면 칸마다 제목을 달아 나눈다. */
function answerLinesHtml(lines) {
  const groups = [];
  for (const line of lines) {
    if (!groups.length || groups.at(-1).step !== line.step) groups.push({ step: line.step, lines: [] });
    groups.at(-1).lines.push(line);
  }
  return groups.map(g => `${g.step ? `<p class="step-name">${esc(g.step)}</p>` : ''}<ul class="lines">${g.lines.map(line => lineHtml(line)).join('')}</ul>`).join('');
}

/** 답변 하나: 질문, (지문·사진·그래프), 모범 답변, Check-up, 흐름, 고득점 포인트. 내 패턴의 Make Your Answer도 같은 모양을 쓴다. */
export function answerHtml(a) {
  return [
    a.scope ? `<p class="scope">${esc(a.scope)}</p>` : '',
    subBlock('질문', lineHtml(a.question, { tag: 'div', cls: 'q' })),
    a.passage ? subBlock('지문', lineHtml(a.passage, { tag: 'div', cls: 'passage' })) : '',
    a.scenes?.length ? subBlock('사진', `<div class="scenes">${a.scenes.map(s =>
      `<div class="scene"><p class="scene-label">${esc(s.label)}</p><p class="scene-text">${esc(s.text)}</p></div>`).join('')}</div>`) : '',
    a.chart ? subBlock('그래프', chartHtml(a.chart)) : '',
    subBlock(a.passage ? '모범 요약' : '모범 답변', answerLinesHtml(a.lines)),
    a.checkup ? subBlock('Check-up', lineHtml(a.checkup.q, { tag: 'div', cls: 'q' }) + lineHtml(a.checkup.a, { tag: 'div' })) : '',
    a.flow ? `<p class="flow"><b>흐름</b> ${esc(a.flow)}</p>` : '',
    a.points?.length ? subBlock('고득점 포인트', `<ul class="points">${a.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`) : '',
  ].join('');
}

export default {
  id: 'spa',
  name: 'SPA 패턴',
  title: 'SPA 매일 패턴',

  body(c) {
    const sources = c.sources?.length
      ? block('출처', `<ul class="sources">${c.sources.map(s => `<li><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}</ul>`)
      : '';
    const review = c.review
      ? `<p class="scope from"><b>교재 복습</b><a href="#/mine/${esc(c.review)}">${esc(c.review)}에 보낸 교재</a>의 패턴으로 만든 복습판이에요.</p>`
      : '';
    return review
      + block('오늘 외울 문장', sentencesHtml(c.sentences), { play: true })
      + block(`오늘 외울 답변 · ${esc(c.answer.label)}`, answerHtml(c.answer), { play: true })
      + sources;
  },

  quizLines: c => [...c.sentences.flatMap(s => [s, ...s.examples]), ...answerQuizLines(c.answer)],
  coreLines: c => [...c.sentences, ...answerQuizLines(c.answer)],
  swaps: c => swapSets(c.sentences, [c.answer]),
};
