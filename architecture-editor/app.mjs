import { createViewer } from './scene.mjs';
import { catalog } from './catalog.mjs';
import { finishAppearance, isCustomFinish, materialLabel } from './finishes.mjs';
import { farnsworthHouse, interpret, isMaterialWord } from './state.mjs';

const element = (id) => document.getElementById(id);
const editor = element('prose');
const undo = element('undo');
const issues = element('issues');
const status = element('view-status');
const editedView = element('view-edited');
const originalView = element('view-original');
const viewport = element('viewport');
const roofButton = element('roof-visibility');
const planButton = element('plan');
const modeButtons = [...element('stage-modes').querySelectorAll('button')];
const buildingButtons = [...element('buildings').querySelectorAll('button')];
const sessions = new Map();
let viewer;
let selected;
let session;
let stageMode = 'day';
let composing = false;
let timer;
let lastInput = -Infinity;
const measure = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function writeEditor(text) {
  if (text !== selected.building.story) {
    editor.textContent = text;
    return;
  }
  const parts = document.createDocumentFragment();
  let previousIndex = 0;
  for (const match of text.matchAll(selected.terms)) {
    parts.append(text.slice(previousIndex, match.index));
    const span = document.createElement('span');
    span.className = 'term';
    span.textContent = match[0];
    parts.append(span);
    previousIndex = match.index + match[0].length;
  }
  parts.append(text.slice(previousIndex));
  editor.replaceChildren(parts);
}

function readEditor() {
  return editor.innerText.replace(/[\u200b\uFEFF]/gu, '').replace(/\r\n/g, '\n');
}

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function statusText(text, waiting = false) {
  status.textContent = text;
  status.parentElement.classList.toggle('waiting', waiting);
}

function displayModel(keys = [], redraw = true) {
  const { mode, result } = session;
  const { original } = selected.building;
  const active = mode === 'original' ? original : result.state;
  if (redraw) viewer?.update(active, keys, selected.building);
  for (const key of ['length', 'width', 'height']) element(`${key}-value`).textContent = `${measure.format(active[key])} m`;
  const count = Object.keys(original).filter((key) => result.state[key] !== original[key]).length;
  statusText(mode === 'original' || count === 0 ? '원본 모델' : `편집 반영 · ${count}개 항목`);
  const finishes = [
    ['deckMaterial', '테라스 바닥'], ['floorMaterial', active.poolWidth ? '기단 바닥' : '실내 바닥'],
    ['coreMaterial', '원통 마감'], ['wallMaterial', '중앙 벽'], ['screenMaterial', '녹색 석재 벽'],
  ].flatMap(([key, label]) => {
    const value = active[key];
    if (!value || value === original[key]) return [];
    const note = isCustomFinish(value) ? finishAppearance(value).neutral ? ' (중성 표현)' : ' (근사)' : '';
    return [`${label} ${materialLabel(value)}${note}`];
  });
  if (active.poolWidth !== original.poolWidth) finishes.push(`큰 수반 폭 ${measure.format(active.poolWidth)} m`);
  const note = element('foot-note');
  note.textContent = finishes.join(' · ') || selected.sourceLabel;
  note.classList.toggle('has-finish', Boolean(finishes.length));
}

function selectPhrase(phrase) {
  editor.focus();
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const offset = node.textContent.indexOf(phrase);
    if (offset !== -1) {
      const range = document.createRange();
      range.setStart(node, offset);
      range.setEnd(node, offset + phrase.length);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      node.parentElement.scrollIntoView({ block: 'nearest' });
      return;
    }
    node = walker.nextNode();
  }
}

function showIssues() {
  const { result } = session;
  issues.replaceChildren();
  issues.hidden = !result.issues.length;
  for (const { message, text } of result.issues) {
    const control = document.createElement('button');
    const quote = document.createElement('span');
    control.className = 'issue';
    quote.className = 'quote';
    quote.textContent = text;
    control.append(message, quote);
    control.addEventListener('click', () => selectPhrase(text));
    issues.append(control);
  }
}

function applyText(text, fallback = session.result.state) {
  const previous = session.result.state;
  session.result = interpret(text, fallback, selected.building);
  session.appliedText = text;
  const modified = Object.keys(selected.building.original).filter((key) => previous[key] !== session.result.state[key]);
  showIssues();
  displayModel(modified, modified.length > 0);
}

function view(next) {
  if (session.mode === next) return;
  session.mode = next;
  updateViewButtons();
  displayModel();
}

function updateViewButtons() {
  editedView.setAttribute('aria-pressed', session.mode === 'edited');
  originalView.setAttribute('aria-pressed', session.mode === 'original');
}

function remember(text) {
  const { history, appliedText, result } = session;
  if (history.at(-1)?.text !== text) {
    history.push({ text, state: appliedText === text ? result.state : interpret(text, result.state, selected.building).state });
  }
  if (history.length > 100) history.shift();
  undo.disabled = false;
}

function isDirectEdit(previous, current) {
  let start = 0;
  while (start < previous.length && start < current.length && previous[start] === current[start]) start++;
  let end = 0;
  while (end < previous.length - start && end < current.length - start && previous.at(-1 - end) === current.at(-1 - end)) end++;
  const oldPart = previous.slice(start, previous.length - end);
  const newPart = current.slice(start, current.length - end);
  const number = /^[\d.,+\-]*$/u;
  const finish = (part) => isMaterialWord(part) || /반투명|불투명|투명/u.test(part);
  return (number.test(oldPart) && number.test(newPart)) || (finish(oldPart) && finish(newPart));
}

function inputChanged(event) {
  if (composing) return;
  const next = readEditor();
  const previous = session.observed;
  if (next === previous) {
    if (session.appliedText !== next) {
      clearTimeout(timer);
      timer = setTimeout(() => applyText(next), 450);
    }
    return;
  }
  session.observed = next;
  const now = performance.now();
  const bulkEdit = /Paste|Drop|Replacement/u.test(event?.inputType ?? '') || Math.abs(next.length - previous.length) > 8;
  if (bulkEdit || now - lastInput > 650) remember(previous);
  lastInput = now;
  clearTimeout(timer);
  view('edited');
  if (isDirectEdit(previous, next)) {
    applyText(next);
  } else {
    statusText('문장 읽는 중', true);
    timer = setTimeout(() => applyText(next), 450);
  }
}

try {
  viewer = createViewer(viewport);
} catch (error) {
  element('render-message').hidden = false;
  for (const id of ['home', 'zoom-in', 'zoom-out']) element(id).disabled = true;
  modeButtons.forEach((button) => { button.disabled = true; });
  console.warn('3D renderer unavailable', error);
}

function renderSources() {
  element('source-description').textContent = selected.description;
  const rows = selected.measurements.map(([label, value]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const definition = document.createElement('dd');
    term.textContent = label;
    definition.textContent = value;
    row.append(term, definition);
    return row;
  });
  const links = selected.links.map(([label, href]) => {
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.textContent = label;
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener';
    row.append(link);
    return row;
  });
  element('source-measurements').replaceChildren(...rows);
  element('source-links').replaceChildren(...links);
}

function renderExamples() {
  const buttons = selected.building.examples.map(([label, sentence]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(icon('plus'), label);
    button.addEventListener('click', () => {
      const text = readEditor().trimEnd();
      if (text.includes(sentence)) {
        selectPhrase(sentence);
        return;
      }
      clearTimeout(timer);
      remember(text);
      session.observed = text ? `${text}\n\n${sentence}` : sentence;
      writeEditor(session.observed);
      view('edited');
      applyText(session.observed);
      selectPhrase(sentence);
    });
    return button;
  });
  element('example-buttons').replaceChildren(...buttons);
}

function selectBuilding(id) {
  const entry = catalog.get(id);
  if (!entry || entry === selected) return;
  clearTimeout(timer);
  if (session && session.observed !== session.appliedText) {
    session.result = interpret(session.observed, session.result.state, selected.building);
    session.appliedText = session.observed;
  }
  selected = entry;
  const { building, title, name, architect, location, year } = entry;
  if (!sessions.has(id)) {
    sessions.set(id, {
      observed: building.story, appliedText: building.story, mode: 'edited', history: [],
      roofVisible: true, drawingRoofVisible: false,
      result: { state: building.original, issues: [] },
    });
  }
  session = sessions.get(id);
  lastInput = -Infinity;
  composing = false;
  const url = new URL(window.location.href);
  if (id === farnsworthHouse.id) url.searchParams.delete('building');
  else url.searchParams.set('building', id);
  window.history.replaceState(null, '', url);
  document.title = `${name} · 건축 편집실`;
  element('house-title').replaceChildren(title[0], document.createElement('br'), title[1]);
  element('place').replaceChildren(location, document.createElement('span'), year);
  element('credit').textContent = `${name} · ${architect}`;
  const measureNames = entry.measureNames ?? ['길이', '폭', '실내 높이'];
  ['length', 'width', 'height'].forEach((key, index) => { element(`${key}-label`).textContent = measureNames[index]; });
  viewport.querySelector('canvas')?.setAttribute('aria-label', `회전하고 확대할 수 있는 ${name} 3D 모델`);
  buildingButtons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.building === id));
  writeEditor(session.observed);
  editor.closest('.reading').scrollTop = 0;
  undo.disabled = !session.history.length;
  updateViewButtons();
  roofButton.hidden = !viewer;
  updateRoofVisibility();
  renderSources();
  renderExamples();
  showIssues();
  displayModel();
}

const requestedBuilding = new URLSearchParams(window.location.search).get('building');
selectBuilding(catalog.has(requestedBuilding) ? requestedBuilding : farnsworthHouse.id);
buildingButtons.forEach((button) => button.addEventListener('click', () => selectBuilding(button.dataset.building)));

editor.addEventListener('input', inputChanged);
editor.addEventListener('compositionstart', () => { composing = true; clearTimeout(timer); });
editor.addEventListener('compositionend', () => { composing = false; inputChanged(); });
editor.addEventListener('blur', () => { lastInput = -Infinity; });
undo.addEventListener('click', () => {
  const { history } = session;
  if (!history.length) return;
  clearTimeout(timer);
  const snapshot = history.pop();
  session.observed = snapshot.text;
  writeEditor(session.observed);
  lastInput = -Infinity;
  undo.disabled = !history.length;
  view('edited');
  applyText(session.observed, snapshot.state);
});
editedView.addEventListener('click', () => view('edited'));
originalView.addEventListener('click', () => view('original'));
element('home').addEventListener('click', () => viewer?.home());
element('zoom-in').addEventListener('click', () => viewer?.zoom(1.25));
element('zoom-out').addEventListener('click', () => viewer?.zoom(.8));
planButton.addEventListener('click', () => viewer?.plan());
element('show-sources').addEventListener('click', () => element('sources').showModal());
function roofSetting() {
  return stageMode === 'drawing' ? 'drawingRoofVisible' : 'roofVisible';
}
function updateRoofVisibility(modeChanged = false) {
  const visible = session[roofSetting()];
  roofButton.textContent = visible ? '지붕 숨기기' : '지붕 보이기';
  if (modeChanged) viewer?.setMode(stageMode, visible);
  else viewer?.setRoofVisible(visible);
}
roofButton.addEventListener('click', () => {
  const setting = roofSetting();
  session[setting] = !session[setting];
  updateRoofVisibility();
});
modeButtons.forEach((button) => button.addEventListener('click', () => {
  if (stageMode === button.dataset.mode) return;
  stageMode = button.dataset.mode;
  viewport.dataset.mode = stageMode;
  modeButtons.forEach((choice) => choice.setAttribute('aria-pressed', choice === button));
  planButton.hidden = stageMode !== 'drawing';
  updateRoofVisibility(true);
}));
