import { LiveBand, repeatBars } from './live-band.mjs';
import { createStage } from './stage.mjs';
import { createScore } from './score.mjs';

const input = document.querySelector('#input');
const findDevices = document.querySelector('#devices');
const transport = document.querySelector('#transport');
const stageButton = document.querySelector('#go');
const status = document.querySelector('#status');
const chordReadout = document.querySelector('#chord');
const signal = document.querySelector('#signal');
const stage = createStage(document.querySelector('#stage'));
const score = createScore(document.querySelector('#score'), document.querySelectorAll('#phases li'));
const openingPrompt = '도입 · 소리 탐색 중. 지금 기타를 연주하세요.';
const phaseNames = ['도입', '합류', '변주', '회귀'];
const endingTail = .35;
const startPrompt = '입력을 선택한 뒤 중앙 드럼을 눌러 합주를 시작하세요.';
let assetsPromise;
let room;
let labelUpdate = 0;

async function fetchAsset(name, type) {
  const response = await fetch(new URL(name, import.meta.url));
  if (!response.ok) throw new Error(`Rattles asset ${name}: ${response.status}`);
  return response[type]();
}

function loadAssets() {
  assetsPromise ??= fetchAsset('../The-Rattles-Live.html', 'text').then(original => {
    const source = original.match(/^const bank=(.*)$/m)?.[1];
    const image = original.match(/data:image\/png;base64,[\w+/=]+/)?.[0];
    if (!source || !image) throw new Error('Rattles assets are missing');
    stage.load(image);
    return JSON.parse(source).slice(0, 3);
  }).catch(error => {
    assetsPromise = null;
    throw error;
  });
  return assetsPromise;
}

loadAssets().catch(console.error);

async function refreshInputs(keep = input.value) {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  const version = ++labelUpdate;
  const devices = await navigator.mediaDevices.enumerateDevices();
  if (version !== labelUpdate) return;
  const microphones = devices.filter(({ kind, deviceId }) => kind === 'audioinput' && deviceId && deviceId !== 'default');
  const options = [new Option('시스템 기본 입력', ''), ...microphones.map((device, i) =>
    new Option(device.label || `오디오 입력 ${i + 1}`, device.deviceId))];
  input.replaceChildren(...options);
  if (options.some(option => option.value === keep)) input.value = keep;
}

async function loadRide(context) {
  const files = Array.from({ length: 6 }, (_, index) =>
    `../the-rattles-v4/ride/${1 + Math.floor(index / 2)}-${1 + index % 2}.mp3`);
  const hits = await Promise.all(files.map(async file => {
    try { return await context.decodeAudioData(await fetchAsset(file, 'arrayBuffer')) }
    catch { return null }
  }));
  const available = hits.filter(Boolean);
  return Array.from({ length: 3 }, (_, index) => {
    const pair = hits.slice(index * 2, index * 2 + 2).filter(Boolean);
    return pair.length ? pair : available;
  });
}

function sustainPiano(context, pianoTails, src, original, gain, level, at, hold) {
  const rate = original.sampleRate
  const loopStart = Math.round(.88 * rate)
  const loopEnd = Math.round(1.42 * rate)
  const fade = Math.round(.24 * rate)
  if (!pianoTails.has(original)) {
    const tail = context.createBuffer(1, loopEnd, rate)
    const samples = tail.getChannelData(0)
    samples.set(original.getChannelData(0).subarray(0, loopEnd))
    const energy = end => samples.subarray(end - fade, end).reduce((sum, n) => sum + n*n, 0)
    const boost = Math.sqrt(energy(loopStart) / Math.max(1e-9, energy(loopEnd)))
    for (let i = loopStart; i < loopEnd; i++) {
      samples[i] *= boost ** ((i - loopStart) / (loopEnd - loopStart))
    }
    for (let i = 0; i < fade; i++) {
      const angle = Math.PI * .5 * i / fade
      const index = loopEnd - fade + i
      samples[index] = samples[index] * Math.cos(angle) +
        samples[loopStart - fade + i] * Math.sin(angle)
    }
    pianoTails.set(original, tail)
  }
  src.buffer = pianoTails.get(original)
  src.loopStart = loopStart / rate
  src.loopEnd = loopEnd / rate
  src.loop = true
  gain.setValueAtTime(level, at + src.loopStart / src.playbackRate.value)
  gain.exponentialRampToValueAtTime(level * .58, at + hold)
}

function makePlayers(context, bank, click, rideBuffers) {
  const buffers = bank.map(group => Object.fromEntries(Object.entries(group).map(([key, data]) => {
    const binary = atob(data);
    const pcm = new DataView(Uint8Array.from(binary, char => char.charCodeAt(0)).buffer);
    const buffer = context.createBuffer(1, pcm.byteLength / 2, 44100);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = pcm.getInt16(i * 2, true) / 32768;
    return [key, buffer];
  })));
  buffers[2].stick = click;
  const output = context.createDynamicsCompressor();
  const master = context.createGain();
  output.connect(master).connect(context.destination);
  const channels = [-.18, .24, 0].map(pan => {
    const node = context.createStereoPanner();
    node.pan.value = pan;
    node.connect(output);
    return node;
  });
  const drumLevels = { K: .34, S: .28, H: .09, T: .24, R: .27, stick: .38 };
  const rideTakes = [0, 0, 0];
  const pianoTails = new WeakMap();
  let previousBass;
  function play(player, note, at, duration, accent = 1, noteHold) {
    const samples = buffers[player];
    const root = player === 2 ? note : Object.keys(samples).reduce((a, b) =>
      Math.abs(note - a) <= Math.abs(note - b) ? a : b);
    const source = context.createBufferSource();
    const volume = context.createGain();
    const layer = accent < .65 ? 0 : accent < 1 ? 1 : 2;
    const takes = rideBuffers[layer];
    const buffer = note === 'R' && takes.length ? takes[rideTakes[layer]++ % takes.length]
      : note === 'R' ? samples.H : samples[root];
    source.playbackRate.value = player === 2 ? 1 : 2 ** ((note - Number(root)) / 12);
    const level = (player === 2 ? drumLevels[note] : [ .24, .10 ][player]) * accent;
    const hold = noteHold ?? duration * [2.2, 2.7, 0][player];
    volume.gain.setValueAtTime(level, at);
    if (player === 1 && hold * source.playbackRate.value > 1.25) {
      sustainPiano(context, pianoTails, source, buffer, volume.gain, level, at, hold);
    } else source.buffer = buffer;
    if (player === 0) {
      if (previousBass) {
        previousBass.cancelScheduledValues(at);
        previousBass.setTargetAtTime(0, at, .022);
      }
      previousBass = noteHold == null ? volume.gain : null;
    }
    source.connect(volume).connect(channels[player]);
    source.onended = () => { source.disconnect(); volume.disconnect() };
    source.start(at);
    if (player !== 2) {
      const release = player === 1 ? Math.min(.085, hold * .18) : noteHold == null ? .09 : .025;
      volume.gain.setTargetAtTime(0, at + hold, release);
      source.stop(at + hold + .55);
    }
  }

  function fadeOut(at) {
    master.gain.setValueAtTime(1, at);
    master.gain.linearRampToValueAtTime(0, at + endingTail);
  }

  return { play, fadeOut };
}

function dispose(session) {
  clearInterval(session.timer);
  for (const track of session.stream?.getTracks() ?? []) track.stop();
  if (session.worklet) {
    session.worklet.port.onmessage = null;
    session.worklet.port.close();
  }
  if (session.context.state !== 'closed') session.context.close().catch(console.error);
}

function stop(message = startPrompt) {
  const session = room;
  room = null;
  if (session) dispose(session);
  input.disabled = false;
  findDevices.disabled = false;
  transport.textContent = '합주 시작';
  stageButton.setAttribute('aria-label', transport.textContent);
  stage.reset();
  score.reset();
  status.textContent = message;
  chordReadout.textContent = '–';
  signal.value = 0;
}

function updatePlayback(session) {
  const now = session.context.currentTime;
  const band = session.band;
  if (now >= band.downbeat && session.phase == null) {
    session.phase = 0;
    status.textContent = openingPrompt;
  }
  score.showOpening(now);
  if (band.nextTime < now) band.delay(now + .025 - band.nextTime);
  while (band.nextTime < now + .08) {
    const event = band.advance();
    if (event.kind === 'finish') {
      session.player.fadeOut(event.at);
      session.finishAt = event.at + endingTail;
      break;
    }
    for (const note of event.notes) {
      session.player.play(event.id, note, event.at, event.duration, event.accent * event.gain, event.hold);
    }
    session.events.push(event);
  }
  while (session.events[0]?.at <= now) {
    const event = session.events.shift();
    score.showStep(event);
    if (event.notes.length && !event.light) stage.hit(event.id, event.at);
    if (event.id !== 2) continue;
    const bpm = Math.round(event.plan.bpm);
    if (session.phase !== event.round || event.chord || session.bpm !== bpm || session.loopBar !== event.loopBar) {
      session.phase = event.round;
      session.bpm = bpm;
      session.loopBar = event.loopBar;
      if (event.chord) chordReadout.textContent = event.chord.label;
      score.setPhase(event.round);
      const phase = event.loopBar ? `루프 ${event.loopBar}/${repeatBars}마디` : phaseNames[event.round];
      status.textContent = event.round === 0 ? openingPrompt : `${phase} · ${chordReadout.textContent} · ${bpm} BPM`;
    }
  }
  if (now >= session.finishAt) {
    stop(`합주 완료 · 루프 ${repeatBars}마디`);
    return;
  }
  stage.draw(now);
}

async function start() {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
    stop('마이크 권한을 사용할 수 있는 HTTPS 페이지와 브라우저에서 열어주세요.');
    return;
  }
  const selected = input.value;
  const context = new AudioContext();
  const session = { context, band: new LiveBand(), events: [], finishAt: Infinity };
  room = session;
  input.disabled = true;
  findDevices.disabled = true;
  transport.textContent = '합주 멈추기';
  stageButton.setAttribute('aria-label', transport.textContent);
  status.textContent = '기타 입력 연결 중…';
  try {
    await context.resume();
    if (room !== session) return;
    if (!context.audioWorklet) throw new Error('AudioWorklet unavailable');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: {
      ...(selected && { deviceId: { exact: selected } }),
      channelCount: { ideal: 2 }, echoCancellation: false, noiseSuppression: false, autoGainControl: false,
    } });
    session.stream = stream;
    if (room !== session) { dispose(session); return }
    const track = stream.getAudioTracks()[0];
    if (!track || track.readyState !== 'live') throw new DOMException('Input ended', 'NotReadableError');
    track.addEventListener('ended', () => {
      if (room === session) stop('기타 입력 연결이 끊겼습니다. 입력을 선택해 다시 시작하세요.');
    });
    refreshInputs(selected).catch(console.error);
    status.textContent = '반주 음원 준비 중…';
    const [bank, stick, rideBuffers] = await Promise.all([
      loadAssets(), fetchAsset('drumsticks.wav', 'arrayBuffer'), loadRide(context),
      context.audioWorklet.addModule(new URL('input-worklet.mjs', import.meta.url)),
    ]);
    if (room !== session) return;
    session.player = makePlayers(context, bank, await context.decodeAudioData(stick), rideBuffers);
    if (room !== session) return;
    session.worklet = new AudioWorkletNode(context, 'rattles-guitar-input');
    context.createMediaStreamSource(stream).connect(session.worklet).connect(context.destination);
    session.worklet.addEventListener('processorerror', () => {
      if (room === session) stop('기타 분석을 계속할 수 없습니다. 다시 시작하세요.');
    });
    session.worklet.port.onmessage = ({ data: { midi, level, at } }) => {
      if (room !== session) return;
      signal.value = Math.min(1, Math.sqrt(level * 3));
      const note = session.band.input(midi, level, at);
      if (note) {
        score.guitarNote(note.start);
        stage.hit(3, session.context.currentTime);
      }
    };
    const countIn = context.currentTime + .10;
    session.band.start(countIn);
    const { beatSeconds } = session.band;
    stage.countIn(countIn, beatSeconds);
    for (let i = 0; i < 3; i++) session.player.play(2, 'stick', countIn + i * beatSeconds, 0);
    score.startOpening(session.band.downbeat, beatSeconds, session.band.openingMeter);
    status.textContent = `드럼 카운트인 · ${Math.round(60 / beatSeconds)} BPM`;
    session.timer = setInterval(() => updatePlayback(session), 25);
  } catch (error) {
    if (room !== session) return;
    console.error(error);
    const message = error.name === 'NotAllowedError' ? '마이크 권한을 허용한 뒤 다시 시작하세요.'
      : ['NotFoundError', 'NotReadableError', 'OverconstrainedError'].includes(error.name)
        ? '기타 입력을 열 수 없습니다. 오디오 인터페이스를 확인하고 다시 시작하세요.'
        : '합주를 시작할 수 없습니다. 페이지를 새로고침해 다시 시도하세요.';
    stop(message);
  }
}

function toggleSession() {
  if (room) stop();
  else start().catch(error => {
    console.error(error);
    stop('오디오를 시작할 수 없습니다. 브라우저의 소리 설정을 확인하세요.');
  });
}
transport.addEventListener('click', toggleSession);
stageButton.addEventListener('click', toggleSession);
findDevices.addEventListener('click', async () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = '마이크 권한을 사용할 수 있는 HTTPS 페이지와 브라우저에서 열어주세요.';
    return;
  }
  findDevices.disabled = transport.disabled = stageButton.disabled = true;
  status.textContent = '오디오 입력 장치 확인 중…';
  let probe;
  try {
    probe = await navigator.mediaDevices.getUserMedia({ audio: true });
    await refreshInputs();
    status.textContent = '기타가 연결된 입력을 선택한 뒤 합주를 시작하세요.';
  } catch (error) {
    status.textContent = error.name === 'NotAllowedError' ? '마이크 권한을 허용하면 장치 목록을 볼 수 있습니다.'
      : '입력 장치를 찾을 수 없습니다. 오디오 인터페이스를 확인하세요.';
  } finally {
    for (const track of probe?.getTracks() ?? []) track.stop();
    findDevices.disabled = transport.disabled = stageButton.disabled = false;
  }
});
navigator.mediaDevices?.addEventListener('devicechange', () => refreshInputs().catch(console.error));
refreshInputs().catch(console.error);
addEventListener('pagehide', () => { if (room) stop() });
