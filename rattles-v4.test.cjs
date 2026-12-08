const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(process.argv[2] ?? path.join(__dirname, 'The-Rattles-v4.html'), 'utf8');
const core = html.split('<script type="module">')[1].split('const midi =')[0];
const load = new Function('Math', `${core}\nreturn { Ensemble, createPlayers, rhythmTests, encodeMidi };`);

function engine(seed) {
  let state = seed;
  const random = Object.create(Math);
  random.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  return load(random);
}

const pitchClass = note => (note % 12 + 12) % 12;

function bassMeasure(piano, kickSlot) {
  const { Ensemble, createPlayers } = engine(7);
  const players = createPlayers();
  const [bass, ...otherPlayers] = players;
  const band = new Ensemble(players);
  band.section = 2;
  const at = band.anchor = 10;
  band.pulseBpm = bass.bpm;
  band.meter = bass.meter;
  const duration = 15 / bass.bpm;
  const length = bass.meter * 4;
  if (kickSlot != null) band.rememberAttack(2, at + (kickSlot - length) * duration, ['K'], 1, duration, []);
  band.rememberAttack(1, at - 4 * duration, piano, 1, duration, []);
  Object.assign(bass, { at, bar: 0, step: 0 });
  for (const player of otherPlayers) player.at = Infinity;
  return Array.from({ length }, () => band.advance(1, [])).filter(event => event.notes.length);
}

const overC = bassMeasure([60, 63, 67, 70]);
const overG = bassMeasure([55, 58, 62, 65], overC[1].step + 1);
assert.deepEqual([overC, overG].map(events => pitchClass(events[0].notes[0])), [0, 7], 'the bass anchors the riff to the piano chord it heard');
assert.equal(overG[1].step, overC[1].step + 1, 'the bass can move a riff note toward a nearby kick');

let minBars = Infinity;
let maxBars = 0;
const phraseCounts = new Set();
const bassCounts = new Set();
for (let seed = 1; seed <= 24; seed++) {
  const { Ensemble, createPlayers, rhythmTests, encodeMidi } = engine(seed);
  if (seed === 1) assert(rhythmTests().every(test => test.pass));
  const speed = [.75, 1, 1.35][seed % 3];
  const muted = seed === 24 ? [true, true, true, true] : seed % 7 === 0 ? [false, false, false, true] : [];
  const players = createPlayers();
  assert.equal(new Set(players.map(voice => voice.bpm)).size, 4);
  const band = new Ensemble(players);
  band.start(1, speed);
  const events = [];
  while (Number.isFinite(band.nextTime)) {
    assert(events.length < 5000, 'the song reaches a cadence');
    const event = band.advance(speed, muted);
    assert(event.at >= (events.at(-1)?.at ?? 1) - 1e-7, 'events stay chronological');
    events.push(event);
  }
  const countIns = events.filter(event => event.kind === 'countIn');
  assert.equal(countIns.length, 1, 'there is exactly one count-in');
  assert.equal(events[0], countIns[0], 'the count-in is before the song');
  assert(!events.some(event => event.kind === 'idle'), 'musicians do not stop to wait between phrases');
  const steps = events.filter(event => event.kind === 'step');
  const sounding = steps.filter(event => event.notes.length);
  assert(Math.abs(steps[0].at - 1 - 4 * countIns[0].beatSeconds) < 1e-7);
  assert.equal(new Set(steps.map(event => event.round)).size, 4);
  assert(Math.max(...steps.map(event => event.bar)) > 4, 'bar numbers continue through the song');
  for (let i = 1; i < steps.length; i++) assert(steps[i].at - steps[i-1].at < .36, 'the rhythm grid never waits for a new take');
  let previousForm = 0;
  for (const event of events.filter(step => step.kind === 'form' || step.kind === 'cadence')) {
    if (event.round === previousForm) continue;
    const before = sounding.findLast(note => note.at < event.at - 1e-7);
    const after = sounding.find(note => note.at >= event.at - 1e-7);
    assert(after.at - before.at < 1.3 * countIns[0].beatSeconds, 'musical transitions do not insert a silent count');
    previousForm = event.round;
  }
  const opened = sounding.filter(event => event.id === 3 && event.round === 0 && event.loopIndex == null);
  phraseCounts.add(opened.length);
  assert(opened.length >= 10 && opened.length <= 18, 'the initial melody can play a longer, variable phrase');
  assert.deepEqual([...new Set(opened.map(event => event.bar))], [0, 1], 'the original phrase spans two measures');
  for (const bar of [0, 1]) {
    const notes = opened.filter(event => event.bar === bar);
    assert(notes.some((event, i) => notes[i + 1]?.step === event.step + 1 && notes[i + 2]?.step === event.step + 2),
      'each opening measure includes a short sixteenth-note run');
  }
  const recalled = sounding.filter(event => event.id === 3 && event.motifIndex != null);
  assert.equal(recalled.length, opened.length, 'the band recalls the entire first phrase before the cadence');
  const openingRepeat = sounding.filter(event => event.id === 3 && event.round === 0 && event.loopIndex != null).slice(0, opened.length);
  assert.deepEqual(openingRepeat.map(event => event.notes[0]), opened.map(event => event.notes[0]), 'guitar repeats its original pitches before adapting');
  assert.deepEqual(openingRepeat.map(event => event.step), opened.map(event => event.step), 'the first loop repeats the opening rhythm');
  assert.deepEqual(openingRepeat.map(event => event.bar - 2), opened.map(event => event.bar), 'the first loop preserves the two-bar structure');
  const adapting = sounding.filter(event => event.id === 3 && event.round > 0 && event.round < 3 && event.loopIndex != null);
  assert(adapting.length >= 8, 'guitar keeps looping across the middle of the song');
  for (const event of adapting) {
    assert.equal(event.motifSource, opened[event.loopIndex].notes[0]);
    assert(event.loopTones.includes((event.notes[0] % 12 + 12) % 12));
  }
  if (!muted.every(Boolean) || !muted.length) {
    assert(adapting.some(event => event.notes[0] !== event.motifSource), 'the loop responds to audible harmony');
  }
  assert.deepEqual(recalled.map(event => event.motifSource), opened.map(event => event.notes[0]));
  assert(recalled.every(event => event.round === 3 && event.at > opened.at(-1).at));
  for (const phrase of [opened, openingRepeat, adapting, recalled]) {
    const leadIns = phrase.filter((event, i) => phrase[i + 1]?.bar === event.bar && phrase[i + 1].step === event.step + 1);
    assert(leadIns.length > 0, 'sixteenth-note runs persist through the form');
    for (const event of leadIns) {
      const next = phrase[phrase.indexOf(event) + 1];
      assert.equal(event.hold, event.duration, 'a quick guitar note sustains for one sixteenth');
      assert(Math.abs(next.at - event.at - event.duration) < 1e-7, 'the next attack comes one sixteenth later');
    }
  }

  const bass = sounding.filter(event => event.id === 0 && event.cadence == null);
  const bassBar = bar => bass.filter(event => event.bar === bar);
  bassCounts.add(bassBar(0).length);
  const contour = bar => bassBar(bar).map(event => event.plan.chord.notes.indexOf(pitchClass(event.notes[0])));
  assert(new Set(contour(0)).size >= 3, 'the opening bass riff uses multiple chord tones');
  assert(contour(0).every(degree => degree >= 0), 'the opening riff supports the chord');
  assert.deepEqual(contour(1), contour(0), 'the bass repeats its contour against the next chord');
  assert.deepEqual(bassBar(1).map(event => event.step), bassBar(0).map(event => event.step), 'the opening bass riff repeats its rhythm');
  assert(bass.some(event => event.round === 2 && event.step !== 0 && pitchClass(event.notes[0]) !== event.plan.chord.notes[0]),
    'the developed bass line keeps playing a riff');
  for (const id of [0, 2]) {
    const hits = sounding.filter(event => event.id === id && event.cadence == null);
    const shuffleStart = hits.find(event => event.round === 1 && event.step === 0);
    const offbeat = hits.find(event => event.bar === shuffleStart.bar && event.step === 2);
    const nextBeat = hits.find(event => event.bar === shuffleStart.bar && event.step === 4);
    assert(offbeat && nextBeat, `${id} plays the shuffle subdivision`);
    const long = offbeat.at - shuffleStart.at;
    const short = nextBeat.at - offbeat.at;
    assert(Math.abs(long - 2 * short) < 1e-7, `${id} plays a real 2:1 shuffle in time`);
    assert(hits.some((event, i) => {
      const next = hits[i + 1];
      return next?.bar === event.bar && next.step === event.step + 1 &&
        Math.abs(next.at - event.at - event.duration) < 1e-7 &&
        (id === 0 ? event.hold === event.duration : event.notes.includes('H') && next.notes.includes('H'));
    }), `${id} plays straight sixteenth notes`);
  }

  const pianoOpening = steps.filter(event => event.id === 1 && event.round === 0 && event.step === 0);
  assert(pianoOpening.length >= 2);
  assert.notEqual(pianoOpening[0].plan.chord.label, pianoOpening[1].plan.chord.label, 'the first two piano chords differ');
  assert.notDeepEqual(pianoOpening[0].plan.comp, pianoOpening[1].plan.comp, 'the first two piano measures have different rhythms');
  const pianoLoops = steps.filter(event => event.id === 1 && event.round > 0 && event.round < 3 && event.step === 0);
  assert(pianoLoops.length >= 4);
  assert(pianoLoops.every(event => JSON.stringify(event.plan.comp) === JSON.stringify(pianoLoops[0].plan.comp)), 'a regular piano rhythm persists across the middle');
  assert.notEqual(pianoLoops[0].plan.chord.label, pianoLoops[1].plan.chord.label);
  assert.equal(pianoLoops[0].plan.chord.label, pianoLoops[2].plan.chord.label, 'the first two-bar harmony repeats');

  const cadence = events.filter(event => event.kind === 'cadence');
  assert.equal(cadence.length, 1, 'the band chooses one final cadence');
  const ending = sounding.filter(event => event.cadence != null);
  assert.equal(new Set(ending.filter(event => event.cadence === 'dominant').map(event => event.id)).size, 4);
  const tonic = ending.filter(event => event.cadence === 'tonic');
  assert.equal(new Set(tonic.map(event => event.id)).size, 4);
  assert.equal(new Set(tonic.map(event => event.at)).size, 1, 'the band lands the tonic together');
  const firstDominant = ending.find(event => event.cadence === 'dominant');
  const chordRoot = event => event.plan.chord.notes[0];
  assert.equal((chordRoot(firstDominant) - chordRoot(tonic[0]) + 12) % 12, 7);
  assert.equal(events.at(-1).kind, 'finish');
  assert.equal(sounding.at(-1).at, tonic[0].at);
  assert(events.at(-1).at > tonic[0].at);
  assert.equal(band.history.length > 0, seed !== 24);

  const recorded = [0, 1, 2].map(step => ({kind:'stick', id:2, step, at: 1 + step * countIns[0].beatSeconds, notes:['stick'], accent:1})).concat(sounding);
  const midi = Buffer.from(encodeMidi(recorded, 1, muted, events.at(-1).at));
  assert.equal(midi.toString('ascii', 0, 4), 'MThd');
  assert.equal(midi.readUInt16BE(10), 5, 'one timing track plus four instruments');
  assert(midi.length > (seed === 24 ? 80 : 500));
  if (seed === 1) {
    const shortNote = { id: 3, at: 1, notes: [64], duration: .125, hold: .125, accent: 1 };
    const solo = Buffer.from(encodeMidi([shortNote], 1, [], 2));
    assert(solo.includes(Buffer.from([0, 0x92, 64, 96, 0x81, 0x70, 0x82, 64, 0])),
      'MIDI releases the guitar after exactly 240 ticks at 960 PPQ and 120 BPM');
  }
  minBars = Math.min(minBars, cadence[0].formBars);
  maxBars = Math.max(maxBars, cadence[0].formBars);
}
assert(maxBars > minBars, 'the cadence time depends on the unfolding performance');
assert(phraseCounts.size >= 3, 'the guitar chooses different note counts between songs');
assert(Math.min(...bassCounts) < 4 && Math.max(...bassCounts) > 4, 'bass riffs vary in length around four notes');
console.log(`24 ver4 performances passed: ${Math.min(...phraseCounts)}–${Math.max(...phraseCounts)} opening notes, complete repeats and recalls, and cadence after ${minBars}–${maxBars} form bars.`);
