import { demoConceptCount, demoLanguages, isMatch, normalizeWord, pickDemo } from './game.js?v=07ac0f2582';
import { mountOrbits } from './orbits.js';

const byId = id => document.getElementById(id);
const arena = document.querySelector('.arena');
const [status, round, actionLabel, actionIcon, log, comparison, speed, feedback] = [
  'status', 'round', 'play-label', 'play-icon', 'history-body', 'comparison', 'speed', 'feedback',
].map(byId);
const labels = ['a', 'b'].map(side => ({
  word: byId('word-' + side), language: byId('language-' + side), meaning: byId('meaning-' + side),
}));
const languageNames = new Intl.DisplayNames(['ko'], { type: 'language', fallback: 'code' });
const roundNumber = count => String(count).padStart(2, '0');
const dialog = byId('rules');

let mode = 'demo';
let state = 'loading';
let history = [];
let timer;
let request;

const copy = {
  loading: ['연결 확인 중', '게임 시작', '▶'],
  ready: ['시작 대기 중', '게임 시작', '▶'],
  running: ['단어 고르는 중', '일시정지', 'Ⅱ'],
  paused: ['일시정지', '계속 보기', '▶'],
  matched: ['마인드멜드 성공', '다시 시작', '▶'],
  error: ['라운드 일시정지', '다시 시도', '▶'],
};

function setState(next) {
  state = next;
  arena.dataset.state = next;
  [status.textContent, actionLabel.textContent, actionIcon.textContent] = copy[next];
  byId('play').disabled = next === 'loading';
  byId('reset').disabled = next === 'loading';
}

function renderMeaning(target, entry) {
  target.replaceChildren();
  if (!entry?.meaningKo) return;
  if (entry.wordKo) {
    const term = document.createElement('strong');
    term.textContent = entry.wordKo + ':';
    target.append(term, ' ');
  }
  target.append(entry.meaningKo);
}

function renderPair(pair, matched, animate = false) {
  labels.forEach(({ word, language, meaning }, i) => {
    const entry = pair?.[i];
    word.classList.remove('reveal');
    word.textContent = entry?.word ?? '—';
    word.lang = entry?.language ?? '';
    word.title = entry?.word ?? '';
    word.classList.toggle('word-long', (entry?.word.length ?? 0) > 17);
    language.textContent = entry?.language.toUpperCase() ?? '—';
    renderMeaning(meaning, entry);
    if (entry) {
      const name = document.createElement('span');
      name.textContent = languageNames.of(entry.language);
      language.append(name);
    }
    if (animate) {
      word.getBoundingClientRect();
      word.classList.add('reveal');
    }
  });
  comparison.textContent = pair ? (matched ? '=' : '≠') : '·';
  comparison.setAttribute('aria-label', pair ? (matched ? '일치' : '불일치') : '대기 중');
}

function updateCount() {
  round.querySelector('b').textContent = roundNumber(Math.max(1, history.length));
  byId('round-count').textContent = history.length + ' 라운드';
}

function addRound(pair, animate) {
  history.push(pair);
  const matched = isMatch(...pair);
  renderPair(pair, matched, animate);
  updateCount();

  log.querySelector('.empty')?.parentElement.remove();
  const row = log.insertRow(0);
  row.insertCell().textContent = roundNumber(history.length);
  for (const entry of pair) {
    const cell = row.insertCell();
    const word = document.createElement('bdi');
    word.lang = entry.language;
    word.textContent = entry.word;
    const badge = document.createElement('span');
    badge.className = 'log-language';
    badge.textContent = entry.language.toUpperCase();
    cell.append(word, badge);
    if (entry.meaningKo) {
      const gloss = document.createElement('span');
      gloss.className = 'log-meaning';
      renderMeaning(gloss, entry);
      cell.append(gloss);
    }
  }
  const result = row.insertCell();
  result.className = matched ? 'result match' : 'result';
  result.textContent = matched ? '✓ 일치' : '불일치';

  if (matched) {
    setState('matched');
    byId('observation').textContent = history.length + '라운드에서 같은 단어에 도달했어요.';
  }
}

function reset() {
  halt();
  history = [];
  log.replaceChildren();
  feedback.hidden = true;
  byId('observation').textContent = '같은 언어 · 같은 단어에서 종료';
  setState('ready');
  renderPair(null, false);
  updateCount();
  const cell = log.insertRow().insertCell();
  cell.colSpan = 4;
  cell.className = 'empty';
  cell.textContent = '두 AI의 단어가 공개되면 여기에 기록됩니다.';
}

function halt() {
  clearTimeout(timer);
  request?.abort();
  request = undefined;
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(nextRound, 2200 / Number(speed.value));
}

async function nextRound() {
  const current = new AbortController();
  request = current;
  try {
    let pair;
    if (mode === 'live') {
      const response = await fetch('./api/round', {
        method: 'POST', signal: current.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ history: history.slice(-6) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      pair = data.pair.map(normalizeWord);
    } else {
      pair = [pickDemo(history, 0), pickDemo(history, 1)];
    }
    if (current.signal.aborted || state !== 'running') return;
    addRound(pair, true);
    if (state === 'running') schedule();
  } catch (error) {
    if (current.signal.aborted) return;
    feedback.textContent = error.message || '잠시 후 같은 라운드를 다시 시도해 주세요.';
    feedback.hidden = false;
    setState('error');
  } finally {
    if (request === current) request = undefined;
  }
}

function play() {
  if (state === 'running') {
    halt();
    setState('paused');
    return;
  }
  if (state === 'matched') reset();
  feedback.hidden = true;
  setState('running');
  if (history.length) schedule();
  else nextRound();
}

byId('play').addEventListener('click', play);
byId('reset').addEventListener('click', () => {
  reset();
  play();
});
speed.addEventListener('change', () => {
  if (state === 'running' && !request) schedule();
});

for (const id of ['rules-button', 'footer-rules', 'mode']) {
  byId(id).addEventListener('click', () => dialog.showModal());
}
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});

mountOrbits(byId('orbits'), () => state);
setState('loading');
const supported = new Intl.ListFormat('ko').format(demoLanguages.map(code => languageNames.of(code)));
byId('engine-note').textContent = '다국어 데모에서는 ' + demoLanguages.length +
  '개 언어에서 ' + demoConceptCount + '개 개념의 표본 어휘를 사용합니다. 일상어, 전문 용어, 세계적으로 알려진 작품과 시리즈 이름이 모두 나올 수 있습니다. ' +
  supported + ' 단어가 나올 수 있습니다.';
if (document.documentElement.dataset.engine !== 'demo') {
  try {
    const response = await fetch('./api/config', { signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error('Configuration unavailable');
    const config = await response.json();
    mode = config.mode;
    if (mode === 'live') {
      byId('mode-label').textContent = '생성형 AI';
      byId('mode').setAttribute('aria-label', '생성형 AI 모델 안내');
      byId('engine-note').textContent = 'AI A는 ' + config.models[0] + ', AI B는 ' + config.models[1] +
        ' 모델입니다. 각 모델이 단어를 고르고 한국어 표제어와 설명을 덧붙입니다.';
    }
  } catch {
    byId('engine-note').textContent += ' 서버 연결을 확인하지 못해 데모로 실행 중입니다.';
  }
}
reset();
if (mode === 'demo') play();
