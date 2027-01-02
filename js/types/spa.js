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
    extra: `<p class="frame-line"><b>틀</b> ${esc(s.frame)}</p>
      ${s.examples.length ? `<details class="examples"><summary>응용 예문 ${s.examples.length}개</summary>
        <ul class="lines">${s.examples.map(e => lineHtml(e, { cls: 'ex' })).join('')}</ul></details>` : ''}`,
  })).join('');
  return `<ol class="lines numbered">${items}</ol>`;
}

/** 답변에서 빈칸 퀴즈가 될 문장. */
export const answerQuizLines = a => [...a.lines, a.checkup?.a];

/** 답변 하나: 질문, (지문·사진·그래프), 모범 답변, Check-up, 흐름, 고득점 포인트. 내 패턴의 Make Your Answer도 같은 모양을 쓴다. */
export function answerHtml(a) {
  return [
    a.scope ? `<p class="scope">${esc(a.scope)}</p>` : '',
    subBlock('질문', lineHtml(a.question, { tag: 'div', cls: 'q' })),
    a.passage ? subBlock('지문', lineHtml(a.passage, { tag: 'div', cls: 'passage' })) : '',
    a.scenes?.length ? subBlock('사진', `<div class="scenes">${a.scenes.map(s =>
      `<div class="scene"><p class="scene-label">${esc(s.label)}</p><p class="scene-text">${esc(s.text)}</p></div>`).join('')}</div>`) : '',
    a.chart ? subBlock('그래프', chartHtml(a.chart)) : '',
    subBlock(a.passage ? '모범 요약' : '모범 답변', `<ul class="lines">${a.lines.map(line => lineHtml(line)).join('')}</ul>`),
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
};
