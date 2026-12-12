import { clockLabel, localDate, sunAt, validDate } from './solar.mjs';
import { draft, saveDraft, saved, saveVersion, removeVersion, readShare, shareLink } from './project.mjs';
import { requestTone } from './intent.mjs';
import { createViewer } from './scene.mjs';
import { catalog } from './catalog.mjs';
import { finishAppearance, isCustomFinish, materialLabel } from './finishes.mjs';
import { farnsworthHouse, interpret, isMaterialWord, maxTextLength } from './state.mjs';

const element = (id) => document.getElementById(id);
const editor = element('prose');
const undo = element('undo');
const redo = element('redo');
const resetStory = element('reset-story');
const checkIssues = element('check-issues');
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
let sharedProject;
let loadingError = '';
const timeSlider = element('solar-time');
const dateField = element('solar-date');
const saveState = element('draft-state');
let composing = false;
let timer;
let cameraTimer;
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
  const nodes = [];
  let text = '';
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.length) continue;
    nodes.push({ node, start: text.length });
    text += node.data;
  }
  const index = text.indexOf(phrase);
  if (!phrase || index < 0) return;
  const end = index + phrase.length;
  const first = nodes.find((item) => item.start + item.node.length > index);
  const last = nodes.find((item) => item.start + item.node.length >= end);
  const range = document.createRange();
  range.setStart(first.node, index - first.start);
  range.setEnd(last.node, end - last.start);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  const reading = editor.closest('.reading');
  reading.scrollTop += range.getBoundingClientRect().top - reading.getBoundingClientRect().top - reading.clientHeight / 3;
}

function showIssues() {
  const { result } = session;
  const notes = element('interpretations');
  const inferred = readingMode(session.appliedText)==='v1' ? [] : result.inferred ?? [];
  notes.hidden = !inferred.length;
  notes.replaceChildren(...inferred.slice(0,6).map(({raw,suggestion})=>{
    const button=document.createElement('button');
    button.textContent='AI · '+suggestion;
    button.title=raw;
    button.addEventListener('click',()=>selectPhrase(raw));
    return button;
  }));
  issues.replaceChildren();
  issues.hidden = checkIssues.hidden = !result.issues.length;
  checkIssues.textContent = '문장 확인 ' + result.issues.length + (result.issues.length === 10 ? '+' : '') + '건';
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

// Preserve saved scenes until their prose or interpretation setting changes.
function readingMode(text) {
  return session.ai && text===session.legacyText ? 'v1' : session.ai;
}

function applyText(text, fallback = session.result.state) {
  const previous = session.result.state;
  session.result = interpret(text, fallback, selected.building, readingMode(text));
  session.appliedText = text;
  persist();
  syncHistoryButtons();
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

function syncHistoryButtons() {
  undo.disabled = !session.history.length;
  redo.disabled = !session.future.length;
  resetStory.disabled = session.observed === selected.building.story;
}

function saveSnapshot(stack, text) {
  if (stack.at(-1)?.text === text) return;
  const { appliedText, result } = session;
  const state = appliedText === text ? result.state : interpret(text, result.state, selected.building, readingMode(text)).state;
  stack.push({ text, state });
  // Preserve a single oversized paste for undo without retaining 100 copies of it.
  let size = 0;
  for (let i = stack.length - 1; i >= 0; i--) {
    size += stack[i].text.length;
    if (stack.length - i > 100 || (size > maxTextLength * 100 && i < stack.length - 1)) {
      stack.splice(0, i + 1);
      break;
    }
  }
}

function remember(text) {
  saveSnapshot(session.history, text);
  session.future.length = 0;
  syncHistoryButtons();
}

function restoreSnapshot(from, to) {
  if (composing || !from.length) return;
  clearTimeout(timer);
  saveSnapshot(to, session.observed);
  const snapshot = from.pop();
  session.observed = snapshot.text;
  writeEditor(snapshot.text);
  lastInput = -Infinity;
  view('edited');
  applyText(snapshot.text, snapshot.state);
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
  resetStory.disabled = next === selected.building.story;
  const previous = session.observed;
  if (next === previous) {
    if (session.appliedText !== next) {
      clearTimeout(timer);
      timer = setTimeout(() => applyText(next), 450);
    }
    return;
  }
  session.observed = next;
  persist();
  const now = performance.now();
  const bulkEdit = /Paste|Drop|Replacement/u.test(event?.inputType ?? '') || Math.abs(next.length - previous.length) > 8;
  if (bulkEdit || now - lastInput > 650) remember(previous);
  lastInput = now;
  clearTimeout(timer);
  view('edited');
  if (next.length <= maxTextLength && previous.length <= maxTextLength && isDirectEdit(previous, next)) {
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
    link.rel = 'noopener noreferrer';
    row.append(link);
    return row;
  });
  element('source-measurements').replaceChildren(...rows);
  element('source-links').replaceChildren(...links);
}

function renderExamples() {
  const buttons = selected.building.examples.filter(([, , aiOnly])=>!aiOnly || session.ai).map(([label, sentence]) => {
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
  clearTimeout(cameraTimer);
  if (session) session.camera=viewer?.cameraState();
  clearTimeout(timer);
  if (session && session.observed !== session.appliedText) {
    session.result = interpret(session.observed, session.result.state, selected.building, readingMode(session.observed));
    session.appliedText = session.observed;
  }
  selected = entry;
  const { building, title, name, architect, location, year } = entry;
  if (!sessions.has(id)) {
    const shared = sharedProject?.id === id;
    let data = shared ? sharedProject : null;
    if (!shared) {
      try { data = draft(id); } catch { loadingError = '자동 저장본을 읽을 수 없습니다.'; }
    }
    const text = data?.text ?? building.story;
    const ai = data?.ai ?? true;
    sessions.set(id, {
      observed:text, appliedText:text, mode:'edited', history:[], future:[], ai, shared,
      roofVisible:data?.roof ?? true, drawingRoofVisible:data?.planRoof ?? false,
      camera:data?.camera, date:data?.date ?? localDate(id), minutes:data?.minutes ?? 840, drawing:data?.stage==='drawing',
      legacyText:data?.v===1 ? text : null,
      result:interpret(text,building.original,building,ai && data?.v===1 ? 'v1' : ai), stored:Boolean(data),
    });
  }
  session = sessions.get(id);
  lastInput = -Infinity;
  composing = false;
  const url = new URL(window.location.href);
  if (id === farnsworthHouse.id) url.searchParams.delete('building');
  else url.searchParams.set('building', id);
  if (!session.shared && url.hash.startsWith('#edit=')) url.hash='';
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
  syncHistoryButtons();
  updateViewButtons();
  roofButton.hidden = !viewer;
  syncAI();
  saveState.textContent = loadingError || (session.shared ? '공유본 · 자동 저장 꺼짐' : session.stored ? '자동 저장본' : '이 기기에 자동 저장');
  loadingError='';
  updateSun();
  renderSources();
  showIssues();
  displayModel();
  if (session.camera) viewer?.restoreCamera(session.camera);
}

if (location.hash.startsWith('#edit=')) {
  try { sharedProject=await readShare(location.hash); }
  catch { loadingError='공유 링크를 열 수 없습니다.'; }
}
const requestedBuilding = sharedProject?.id ?? new URLSearchParams(window.location.search).get('building');
selectBuilding(catalog.has(requestedBuilding) ? requestedBuilding : farnsworthHouse.id);
buildingButtons.forEach((button) => button.addEventListener('click', () => selectBuilding(button.dataset.building)));

editor.addEventListener('input', inputChanged);
editor.addEventListener('compositionstart', () => { composing = true; clearTimeout(timer); });
editor.addEventListener('compositionend', () => { composing = false; inputChanged(); });
editor.addEventListener('blur', () => { lastInput = -Infinity; });
undo.addEventListener('click', () => restoreSnapshot(session.history, session.future));
redo.addEventListener('click', () => restoreSnapshot(session.future, session.history));
resetStory.addEventListener('click', () => {
  clearTimeout(timer);
  remember(session.observed);
  lastInput = -Infinity;
  session.observed = selected.building.story;
  writeEditor(session.observed);
  view('edited');
  applyText(session.observed);
  editor.closest('.reading').scrollTop = 0;
});
editor.addEventListener('keydown', (event) => {
  if (event.isComposing || composing || event.altKey || !(event.ctrlKey || event.metaKey)) return;
  if (event.code !== 'KeyZ' && event.code !== 'KeyY') return;
  event.preventDefault();
  if (event.shiftKey || event.code === 'KeyY') redo.click();
  else undo.click();
});
checkIssues.addEventListener('click', () => {
  issues.querySelector('button')?.focus({ preventScroll: true });
  issues.scrollIntoView({ block: 'nearest' });
});
editedView.addEventListener('click', () => view('edited'));
originalView.addEventListener('click', () => view('original'));
viewport.addEventListener('view-end',()=>{
  clearTimeout(cameraTimer);
  cameraTimer=setTimeout(persist,450);
});
for (const control of ['home','zoom-in','zoom-out','plan']) {
  element(control).addEventListener('click',()=>queueMicrotask(persist));
}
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
  persist();
});
modeButtons.forEach((button) => button.addEventListener('click', () => {
  const mode = button.dataset.mode;
  session.drawing = mode === 'drawing';
  if (!session.drawing && stageMode !== mode) {
    const night=sunAt(selected.building.id,session.date,session.minutes).night;
    if ((mode === 'night') !== night) session.minutes = mode === 'night' ? 1320 : 840;
  }
  updateSun();
  persist();
}));

function updateSun() {
  const sun = sunAt(selected.building.id,session.date,session.minutes);
  const mode = session.drawing ? 'drawing' : sun.night ? 'night' : 'day';
  const changed = mode !== stageMode;
  stageMode = mode;
  viewport.dataset.mode = mode;
  modeButtons.forEach(button=>button.setAttribute('aria-pressed',button.dataset.mode===mode));
  planButton.hidden = mode !== 'drawing';
  element('solar-controls').hidden = session.drawing;
  dateField.value = session.date;
  timeSlider.value = session.minutes;
  const time = clockLabel(session.minutes);
  timeSlider.setAttribute('aria-valuetext',time);
  element('solar-clock').textContent = time;
  element('altitude').textContent = sun.night ? '야간' : '고도 '+Math.round(sun.altitude)+'°';
  viewer?.setTime(session.date,session.minutes);
  updateRoofVisibility(changed);
}
timeSlider.addEventListener('input',()=>{
  session.minutes=Number(timeSlider.value);
  updateSun();
});
timeSlider.addEventListener('change',persist);
dateField.addEventListener('change',()=>{
  if (validDate(dateField.value)) session.date=dateField.value;
  updateSun();
  persist();
});
function project() {
  return { v:session.observed===session.legacyText ? 1 : 2,id:selected.building.id,text:session.observed,stage:stageMode,camera:viewer?.cameraState(),
    minutes:session.minutes,date:session.date,roof:session.roofVisible,planRoof:session.drawingRoofVisible,ai:session.ai };
}
function persist() {
  if (session.shared) { saveState.textContent='공유본 · 자동 저장 꺼짐'; return; }
  if (session.observed.length>maxTextLength) { saveState.textContent='저장 길이 초과'; return; }
  try { saveDraft(project()); saveState.textContent='자동 저장됨'; }
  catch { saveState.textContent='자동 저장 불가'; }
}
function syncAI() {
  renderExamples();
  element('open-ai').disabled=!session.ai;
  element('toggle-ai').setAttribute('aria-pressed',session.ai);
  element('editor-instruction').textContent=session.ai
    ? '“서쪽 창 너머로 나무의 윤곽만 비친다.”처럼 공간을 묘사해 보세요.'
    : '치수와 재료 이름을 직접 적어 보세요. AI 해석은 꺼져 있습니다.';
}
element('toggle-ai').addEventListener('click',()=>{
  clearTimeout(timer);
  session.ai=!session.ai;
  session.legacyText=null;
  syncAI();
  view('edited');
  applyText(session.observed,selected.building.original);
});

const library=element('library');
const libraryStatus=element('library-status');
function loadVersion(data) {
  clearTimeout(timer);
  remember(session.observed);
  session.observed=data.text;
  session.date=data.date;
  session.minutes=data.minutes;
  session.drawing=data.stage==='drawing';
  session.roofVisible=data.roof;
  session.drawingRoofVisible=data.planRoof;
  session.ai=data.ai;
  session.legacyText=data.v===1 ? data.text : null;
  writeEditor(data.text);
  syncAI();
  view('edited');
  updateSun();
  applyText(data.text,selected.building.original);
  if (data.camera) {
    viewer?.restoreCamera(data.camera);
    persist();
  }
  editor.closest('.reading').scrollTop=0;
  library.close();
}
function renderLibrary() {
  const list=element('versions');
  list.replaceChildren();
  try {
    const versions=saved(selected.building.id);
    if (!versions.length) list.textContent='아직 저장한 편집본이 없습니다.';
    for (const {data,title,at} of versions) {
      const row=document.createElement('div');
      row.className='version';
      const open=document.createElement('button');
      const stamp=document.createElement('small');
      open.textContent=title;
      stamp.textContent=new Date(at).toLocaleString('ko-KR')+' · '+clockLabel(data.minutes);
      open.append(stamp);
      open.addEventListener('click',()=>loadVersion(data));
      const del=document.createElement('button');
      del.textContent='삭제';
      del.setAttribute('aria-label',title+' 삭제');
      del.addEventListener('click',()=>{
        if (!confirm('“'+title+'” 저장본을 삭제할까요?')) return;
        try {removeVersion(data.id,at);renderLibrary();libraryStatus.textContent='저장본을 삭제했습니다.';}
        catch {libraryStatus.textContent='삭제할 수 없습니다.';}
      });
      row.append(open,del);
      list.append(row);
    }
  } catch {libraryStatus.textContent='브라우저의 사이트 저장 권한을 확인해 주세요.';}
}
element('save-project').addEventListener('click',()=>{
  element('library-note').textContent=selected.name+' · 이 브라우저에 최대 25개까지 보관합니다. 저장본 이름을 누르면 불러옵니다.';
  libraryStatus.textContent='';
  element('version-name').value='';
  renderLibrary();
  library.showModal();
});
element('save-version').addEventListener('submit',event=>{
  event.preventDefault();
  try {
    saveVersion(project(),element('version-name').value);
    element('version-name').value='';
    renderLibrary();
    libraryStatus.textContent='이 기기에 저장했습니다.';
  } catch(error) {
    libraryStatus.textContent=error instanceof RangeError ? error.message : '저장할 수 없습니다. 본문 길이와 브라우저 저장 공간을 확인해 주세요.';
  }
});
const link=element('share-url');
const copy=element('copy-link');
const shareInfo=element('share-info');
element('share-project').addEventListener('click',async()=>{
  clearTimeout(timer);
  if (session.observed!==session.appliedText) applyText(session.observed);
  copy.disabled=true;
  link.value='';
  shareInfo.textContent='링크를 만들고 있습니다.';
  element('share-dialog').showModal();
  if (session.result.issues.length) {
    shareInfo.textContent='모델이 같은 모습으로 열리도록 본문의 문장 확인 항목을 먼저 수정해 주세요.';
    return;
  }
  try {
    link.value=await shareLink(project(),location.href);
    shareInfo.textContent=link.value.length>8000 ? '주소가 깁니다. 일부 메신저에서 잘릴 수 있습니다.' : '복사한 시점의 편집본이 공유됩니다.';
    copy.disabled=false;
  } catch {shareInfo.textContent='공유 링크를 만들 수 없습니다. 본문 길이를 확인해 주세요.';}
});
link.addEventListener('click',()=>link.select());
copy.addEventListener('click',async()=>{
  try {await navigator.clipboard.writeText(link.value);shareInfo.textContent='링크를 복사했습니다.';}
  catch {link.focus();link.select();shareInfo.textContent='선택된 주소를 복사해 주세요.';}
});
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#edit=')) location.reload();});

const description=element('description');
const aiInfo=element('ai-info');
const addProposal=element('insert-proposal');
const suggest=element('suggest');
let generation=0;
function previewDescription() {
  generation++;
  addProposal.disabled=true;
  suggest.hidden=true;
  const text=description.value.trim();
  if (!text) { aiInfo.textContent='본문에는 직접 쓴 묘사가 그대로 들어갑니다.'; return; }
  if (requestTone.test(text)) {
    aiInfo.textContent='지금 눈앞에 있는 건물의 모습을 서술해 보세요.';
    return;
  }
  const reading=interpret(text,undefined,selected.building);
  if (!reading.inferred?.length) {
    aiInfo.textContent='천장이나 바닥, 창처럼 감각이 느껴지는 곳을 함께 묘사해 보세요. 치수와 재료는 본문에 직접 적을 수 있습니다.';
    suggest.hidden=!window.LanguageModel;
    return;
  }
  const combined=interpret(session.observed.trimEnd()+'\n\n'+text,session.result.state,selected.building);
  const applied=reading.inferred.filter(i=>combined.inferred?.some(j=>j.raw===i.raw && j.suggestion===i.suggestion));
  if (combined.issues.length || !applied.length) {
    aiInfo.textContent=combined.issues[0]?.message ?? '본문에 직접 적은 치수와 재료가 우선합니다.';
    return;
  }
  aiInfo.textContent=applied.map(i=>i.suggestion).join(' ');
  addProposal.disabled=false;
  return true;
}
element('open-ai').addEventListener('click',()=>{
  description.value='';
  previewDescription();
  element('ai-dialog').showModal();
  description.focus();
});
description.addEventListener('input',previewDescription);
for(const example of document.querySelectorAll('.prompt-samples button')) {
  example.addEventListener('click',()=>{description.value=example.textContent; previewDescription();});
}
element('ai-dialog').addEventListener('close',()=>{generation++;});
async function browserProposal(input) {
  // Use the browser's Korean foundation model only if already available locally.
  if (!window.LanguageModel) return '';
  const options={expectedInputs:[{type:'text',languages:['ko']}],expectedOutputs:[{type:'text',languages:['ko']}]};
  if (await window.LanguageModel.availability(options)!=='available') return '';
  const signal=AbortSignal.timeout(12000);
  const local=await window.LanguageModel.create({...options,signal});
  try {
    const rules='다음 글은 '+selected.name+'에 대한 묘사입니다. 원래 느낌과 방향을 유지하고, 공간의 높이와 너비, 유리 너머의 시야, 바닥의 촉감 중 글에 있는 것만 자연스러운 한국어 서술문으로 풀어 쓰세요. 요청이나 개선안, 숫자, 설명을 덧붙이지 마세요. 예시 문체는 '+
      selected.building.examples.filter(([, , aiOnly])=>aiOnly).map(([,s])=>s).join(' ');
    return (await local.prompt(rules+'\n원문\n'+input,{signal})).trim().slice(0,1000);
  } finally {local.destroy();}
}
suggest.addEventListener('click',async()=>{
  const input=description.value.trim();
  if (!input || requestTone.test(input)) return;
  const request=++generation;
  suggest.hidden=true;
  aiInfo.textContent='묘사를 다듬고 있습니다.';
  const generated=await browserProposal(input).catch(()=>'');
  if (request!==generation) return;
  if (!generated || requestTone.test(generated) || !interpret(generated,undefined,selected.building).inferred?.length) {
    aiInfo.textContent='기기에서 다른 표현을 찾지 못했습니다. 공간의 특징을 조금 더 구체적으로 적어 보세요.';
    return;
  }
  description.value=generated;
  previewDescription();
});
addProposal.addEventListener('click',()=>{
  if (!previewDescription()) return;
  const sentence=description.value.trim();
  if (session.observed.includes(sentence)) {
    element('ai-dialog').close();
    selectPhrase(sentence);
    return;
  }
  clearTimeout(timer);
  remember(session.observed);
  session.observed=[session.observed.trimEnd(),sentence].filter(Boolean).join('\n\n');
  writeEditor(session.observed);
  view('edited');
  applyText(session.observed);
  element('ai-dialog').close();
  selectPhrase(sentence);
});
