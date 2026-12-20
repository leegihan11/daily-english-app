/* 설정: 듣기(목소리·속도·따라 말하기), 글자 크기, 퀴즈, 앱 설치, 학습 기록 백업·복원·초기화. */
import * as store from '../store.js';
import * as speech from '../speech.js';
import { esc, todayKey } from '../util.js';
import { app, ICON, seg, toast, applySettings, updateBadge, speakTexts } from '../ui.js';
import { animateIn } from '../motion.js';

const PREVIEW = ['Good morning. I would like to share a brief update on our project.'];
const BACKUP_URL_LIFETIME = 10_000;

/* 브라우저가 설치를 제안하면(Chrome·Edge·Android) 그 제안을 쥐고 있다가 '홈 화면에 설치' 버튼으로 연다. */
let installPrompt = null;
window.addEventListener('beforeinstallprompt', event => { installPrompt = event; });
window.addEventListener('appinstalled', () => { installPrompt = null; });

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const section = (title, body) => `<section class="settings-section" data-anim><h2>${title}</h2>${body}</section>`;

function settingRow(name, help = '') {
  const spec = store.SETTINGS[name];
  return `<div class="setting">
    <div class="setting-text"><p class="setting-name">${spec.label}</p>${help ? `<p class="setting-help">${help}</p>` : ''}</div>
    ${seg({ name, options: spec.options, current: store.setting(name), label: spec.label })}
  </div>`;
}

function listenSection() {
  if (!speech.supported()) {
    return section('듣기', '<div class="setting"><p class="setting-help">이 브라우저는 음성 합성을 지원하지 않아 듣기를 쓸 수 없어요.</p></div>');
  }
  if (!speech.available()) {
    return section('듣기', `<div class="setting"><div class="setting-text">
      <p class="setting-name">이 기기에는 영어 음성이 없어요</p>
      <p class="setting-help">영어 음성이 생기면 듣기 버튼이 바로 나타나요. Windows는 설정 › 시간 및 언어 › 음성 › 음성 추가에서 English (United States)를 설치하거나 Microsoft Edge로 열어 주세요. 아이폰과 대부분의 안드로이드 폰은 바로 들을 수 있어요.</p>
    </div></div>`);
  }
  const chosen = store.setting('voice');
  const options = speech.englishVoices().map(voice =>
    `<option value="${esc(voice.voiceURI)}"${voice.voiceURI === chosen ? ' selected' : ''}>${esc(voice.name)}</option>`).join('');
  return section('듣기', `
    <div class="setting">
      <div class="setting-text"><label class="setting-name" for="voice">목소리</label></div>
      <div class="setting-control">
        <select id="voice" class="select" data-change="voice"><option value="">자동으로 고르기</option>${options}</select>
        <button class="btn" type="button" data-action="preview" aria-pressed="false">${ICON.speak}미리 듣기</button>
      </div>
    </div>
    ${settingRow('rate')}
    ${settingRow('shadow', '켜면 문장마다 방금 들은 길이만큼 멈춰서 따라 말할 시간을 줘요.')}`);
}

function installSection() {
  if (standalone()) {
    return section('앱 설치', '<div class="setting"><p class="setting-name">홈 화면 앱으로 쓰고 있어요</p></div>');
  }
  const how = installPrompt
    ? '<button class="btn primary" type="button" data-action="install">홈 화면에 설치</button>'
    : isIos()
      ? '<p class="setting-help">Safari 아래쪽 공유 버튼을 누르고 \'홈 화면에 추가\'를 고르세요. 아이폰은 설치한 앱과 Safari의 학습 기록이 따로 저장되니, 옮길 때는 아래 백업을 쓰세요.</p>'
      : '<p class="setting-help">브라우저 메뉴에서 \'앱 설치\' 또는 \'홈 화면에 추가\'를 고르세요.</p>';
  return section('앱 설치', `<div class="setting">
    <div class="setting-text"><p class="setting-name">홈 화면에 두고 앱처럼 쓰기</p>
      <p class="setting-help">주소창 없이 바로 열리고, 한 번 연 콘텐츠는 인터넷이 없어도 볼 수 있어요.</p></div>
    ${how}
  </div>`);
}

function recordSection() {
  const s = store.summary();
  const stat = (label, value) => `<div class="stat"><dt>${label}</dt><dd>${value}</dd></div>`;
  return section('학습 기록', `
    <dl class="stats">${stat('학습한 날', `${s.days}일`)}${stat('퀴즈 푼 콘텐츠', `${s.rounds}편`)}${stat('틀린 문장', `${s.mistakes}개`)}${stat('저장한 문장', `${s.saved}개`)}</dl>
    <div class="setting">
      <div class="setting-text"><p class="setting-name">백업</p>
        <p class="setting-help">학습 기록과 설정은 이 기기의 브라우저에만 저장돼요. 기기를 바꾸기 전에 백업 파일을 저장해 두고, 새 기기에서 불러오세요.</p></div>
      <div class="setting-control">
        <button class="btn" type="button" data-action="export">백업 파일 저장</button>
        <button class="btn" type="button" data-action="import">백업 불러오기</button>
        <input class="sr-only" id="import-file" type="file" accept=".json,application/json" data-change="import" tabindex="-1" aria-hidden="true">
      </div>
    </div>
    <div class="setting">
      <div class="setting-text"><p class="setting-name">기록 지우기</p><p class="setting-help">학습 기록, 복습 문장, 설정을 모두 지워요. 되돌릴 수 없어요.</p></div>
      <button class="btn danger" type="button" data-action="reset">모두 지우기</button>
    </div>`);
}

const view = {
  render(route, content, { quiet = false } = {}) {
    app.innerHTML = `
      <h1 class="page-title" data-anim>설정</h1>
      ${listenSection()}
      ${section('읽기', settingRow('textSize', '영어 문장, 뜻, 퀴즈 글자에 적용돼요.'))}
      ${section('퀴즈', settingRow('quizSize') + settingRow('quizMode', '복습 문장이 하나뿐이면 입력형으로 나와요.'))}
      ${installSection()}
      ${recordSection()}`;
    if (!quiet) animateIn(app.querySelectorAll('[data-anim]'));
  },

  actions: {
    preview(target) {
      if (target.classList.contains('playing')) { speech.stop(); return; }
      speakTexts(PREVIEW, { button: target });
    },
    async install() {
      if (!installPrompt) return;
      const prompt = installPrompt;
      installPrompt = null;
      await prompt.prompt();
      view.render(null, null, { quiet: true });
    },
    export() {
      const url = URL.createObjectURL(new Blob([store.exportJson()], { type: 'application/json' }));
      const link = Object.assign(document.createElement('a'), { href: url, download: `daily-english-backup-${todayKey()}.json` });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), BACKUP_URL_LIFETIME); // 내려받기가 시작될 시간을 준 뒤 놓는다
      toast('백업 파일을 저장했어요.');
    },
    import() { document.getElementById('import-file').click(); },
    reset() {
      if (!confirm('학습 기록, 복습 문장, 설정을 모두 지울까요? 되돌릴 수 없어요.')) return;
      store.resetAll();
      applySettings();
      updateBadge();
      view.render(null, null, { quiet: true });
      toast('기록을 모두 지웠어요.');
    },
  },

  changes: {
    voice(select) {
      store.setSetting('voice', select.value);
      speakTexts(PREVIEW);
    },
    async import(input) {
      const [file] = input.files;
      input.value = '';
      if (!file) return;
      try {
        store.importJson(await file.text());
      } catch {
        toast('백업 파일을 읽지 못했어요. Daily English에서 저장한 파일인지 확인해 주세요.');
        return;
      }
      applySettings();
      updateBadge();
      view.render(null, null, { quiet: true });
      toast('백업을 불러왔어요.');
    },
  },
};

export default view;
