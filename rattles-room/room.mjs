import { Melody, chooseChord, accompanimentAt } from './music.mjs';

const input = document.querySelector('#input');
const findDevices = document.querySelector('#devices');
const transport = document.querySelector('#transport');
const status = document.querySelector('#status');
const chordReadout = document.querySelector('#chord');
const signal = document.querySelector('#signal');
const canvas = document.querySelector('#stage');
const beat = 60 / 96;
const sixteenth = beat / 4;
const startPrompt = '입력을 선택한 뒤 합주를 시작하세요.';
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
    const bank = JSON.parse(source);
    return { bank: bank.slice(0, 3), image };
  }).catch(error => {
    assetsPromise = null;
    throw error;
  });
  return assetsPromise;
}

loadAssets().then(({ image }) => {
  const art = new Image();
  art.onload = () => canvas.getContext('2d').drawImage(art, 0, 0, canvas.width, canvas.height,
    0, 0, canvas.width, canvas.height);
  art.src = image;
}).catch(console.error);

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

function makePlayers(context, bank, click) {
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
  output.connect(context.destination);
  const channels = [-.18, .24, 0].map(pan => {
    const node = context.createStereoPanner();
    node.pan.value = pan;
    node.connect(output);
    return node;
  });
  const drumLevels = { K: .34, S: .28, H: .09, stick: .38 };
  return (player, note, at, length, accent = 1) => {
    const samples = buffers[player];
    const root = player === 2 ? note : Object.keys(samples).reduce((a, b) =>
      Math.abs(note - a) <= Math.abs(note - b) ? a : b);
    const source = context.createBufferSource();
    const volume = context.createGain();
    source.buffer = samples[root];
    source.playbackRate.value = player === 2 ? 1 : 2 ** ((note - Number(root)) / 12);
    volume.gain.setValueAtTime((player === 2 ? drumLevels[note] : [ .24, .10 ][player]) * accent, at);
    source.connect(volume).connect(channels[player]);
    source.onended = () => { source.disconnect(); volume.disconnect() };
    source.start(at);
    if (player !== 2) {
      volume.gain.setTargetAtTime(0, at + length, .045);
      source.stop(at + length + .22);
    }
  };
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
  status.textContent = message;
  chordReadout.textContent = '–';
  signal.value = 0;
}

function updatePlayback(session) {
  const now = session.context.currentTime;
  while (session.events[0]?.at <= now) {
    const { chord } = session.events.shift();
    chordReadout.textContent = chord.label;
    status.textContent = '합주 중 · 96 BPM';
  }
  if (now >= session.downbeat && !session.chord && status.textContent !== '기타 멜로디를 연주하세요.') {
    status.textContent = '기타 멜로디를 연주하세요.';
  }
  if (session.nextAt < now) {
    session.step = Math.ceil((now - session.downbeat) / sixteenth);
    session.nextAt = session.downbeat + session.step * sixteenth;
  }
  while (session.nextAt < now + .08) {
    const step = session.step % 16;
    const at = session.nextAt;
    if (step === 0 || step === 8) {
      const heardAt = Math.min(at, now);
      const chord = chooseChord(session.melody.notes, heardAt, beat, session.downbeat,
        session.chord, session.lastHarmonyCheck);
      session.lastHarmonyCheck = heardAt;
      if (chord !== session.chord) {
        session.chord = chord;
        session.events.push({ at, chord });
      }
    }
    const parts = accompanimentAt(step, session.chord);
    for (const drum of parts.drums) session.play(2, drum, at, 0, step % 4 === 2 ? .65 : 1);
    for (const note of parts.piano) session.play(1, note, at, beat * 1.1, step === 11 ? .65 : 1);
    if (parts.bass !== null) session.play(0, parts.bass, at, step % 8 === 0 ? beat * .98 : beat * .38);
    session.nextAt = session.downbeat + ++session.step * sixteenth;
  }
}

async function start() {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
    stop('마이크 권한을 사용할 수 있는 HTTPS 페이지와 브라우저에서 열어주세요.');
    return;
  }
  const selected = input.value;
  const context = new AudioContext();
  const session = { context, melody: new Melody(), events: [], chord: null, step: 0 };
  room = session;
  input.disabled = true;
  findDevices.disabled = true;
  transport.textContent = '합주 멈추기';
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
    const [{ bank }, stick] = await Promise.all([
      loadAssets(), fetchAsset('drumsticks.wav', 'arrayBuffer'),
      context.audioWorklet.addModule(new URL('input-worklet.mjs', import.meta.url)),
    ]);
    if (room !== session) return;
    session.play = makePlayers(context, bank, await context.decodeAudioData(stick));
    if (room !== session) return;
    session.worklet = new AudioWorkletNode(context, 'rattles-guitar-input');
    context.createMediaStreamSource(stream).connect(session.worklet).connect(context.destination);
    session.worklet.addEventListener('processorerror', () => {
      if (room === session) stop('기타 분석을 계속할 수 없습니다. 다시 시작하세요.');
    });
    session.worklet.port.onmessage = ({ data: { midi, level, at } }) => {
      if (room !== session) return;
      signal.value = Math.min(1, Math.sqrt(level * 3));
      if (at >= session.downbeat) session.melody.push(midi, at);
    };
    const countIn = context.currentTime + .10;
    session.downbeat = countIn + 4 * beat;
    session.nextAt = session.downbeat;
    for (let i = 0; i < 3; i++) session.play(2, 'stick', countIn + i * beat, 0);
    status.textContent = '드럼 카운트인 · 96 BPM';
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

transport.addEventListener('click', () => {
  if (room) stop();
  else start().catch(error => {
    console.error(error);
    stop('오디오를 시작할 수 없습니다. 브라우저의 소리 설정을 확인하세요.');
  });
});
findDevices.addEventListener('click', async () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = '마이크 권한을 사용할 수 있는 HTTPS 페이지와 브라우저에서 열어주세요.';
    return;
  }
  findDevices.disabled = transport.disabled = true;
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
    findDevices.disabled = transport.disabled = false;
  }
});
navigator.mediaDevices?.addEventListener('devicechange', () => refreshInputs().catch(console.error));
refreshInputs().catch(console.error);
addEventListener('pagehide', () => { if (room) stop() });
