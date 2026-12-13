import assert from 'node:assert/strict';
import test from 'node:test';
import { followPianoChord, learnComp, pianoColour, planBassRiff, supportedPianoChord } from './rattles-room/ver4-band.mjs';

import { LiveBand } from './rattles-room/live-band.mjs';

const minor = { root: 9, quality: 'm7', label: 'Am7', notes: [9,0,4,7] };
const earlyGuitar = (midi, accent = 1) => ({id: 3, pitches: [midi], at: .1, age: .05, accent});
const constant = () => .2;

test('piano learns a four-bar phrase and selects a tension that fits the heard live guitar', () => {
  const phrase = learnComp([earlyGuitar(71)], 9, 4, .5, 0, constant);
  assert.equal(phrase.degrees.length, 4);
  assert.equal(phrase.degrees[0], 0);
  assert.equal(phrase.slots.length, 2);
  const colour = pianoColour(minor, [earlyGuitar(71)], .5, undefined, constant);
  assert.equal(colour.label, 'Am9');
  assert.deepEqual(colour.notes, [9,0,4,7,11]);
  assert.equal(pianoColour(minor, [earlyGuitar(70), earlyGuitar(69)], .5, undefined, constant).label, 'Am11');
});

test('a planned alternative yields to the guitar when its note clashes', () => {
  const alternative = { root: 2, quality: '7', label: 'D7', notes: [2,6,9,0] };
  assert.equal(supportedPianoChord(minor, alternative, [earlyGuitar(72), earlyGuitar(69)], .5), alternative);
  assert.equal(supportedPianoChord(minor, alternative, [earlyGuitar(67,1.2), earlyGuitar(64)], .5), minor);
  assert.equal(supportedPianoChord(minor, alternative, [], .5), minor);
});

test('piano abandons the planned alternative when the live melody moves within the bar', () => {
  const band = new LiveBand(constant);
  band.start(0);
  band.harmony = minor;
  const alternate = { root: 2, quality: '7', label: 'D7', notes: [2,6,9,0] };
  const piano = band.players.find(player => player.id === 1);
  for (const player of band.players) player.at = 99;
  piano.at = 4.5;
  piano.step = 4;
  const plan = band.nextMeasure(piano, 4);
  Object.assign(plan, { comp: [4,8], phraseChord: alternate });
  piano.plan = plan;
  const note = (midi, at) => ({id:3, at, hold:.22, pitches:[midi], accent:1});
  band.history.push(note(69,4.22), note(72,4.29));
  band.advance();
  assert.equal(plan.chord, alternate);
  band.history.push(note(67,4.56), note(64,4.66));
  piano.step = 8;
  piano.at = 5;
  band.advance();
  assert.equal(plan.chord, minor);
});

test('bass waits to hear the piano shell before accepting a new supported harmony', () => {
  const alternative = { root: 2, quality: '7', label: 'D7', notes: [2,6,9,0] };
  const sound = { id: 1, at: 9.8, age: .2, accent: 1.15, pitches: [54,57,60,62] };
  assert.equal(followPianoChord(minor, alternative, [], 10, .5, 4), minor);
  assert.equal(followPianoChord(minor, alternative, [sound], 10, .5, 4), alternative);
});

test('bass reacts within the current bar when a new piano attack completes the shell', () => {
  const band = new LiveBand(constant);
  band.start(0);
  band.harmony = minor;
  const alternate = { root: 2, quality: '7', label: 'D7', notes: [2,6,9,0] };
  const bass = band.players.find(player => player.id === 0);
  for (const player of band.players) player.at = 99;
  bass.at = 4.5;
  bass.step = 4;
  bass.plan = band.nextMeasure(bass, 4);
  const hit = (at, pitches) => ({id:1, at, hold:.35, guide:minor, chord:alternate, pitches, accent:1.15});
  band.history.push(hit(4.24,[57,60,64]));
  band.advance();
  assert.equal(bass.plan.chord, minor);
  band.history.push(hit(4.66,[50,54,57,60]));
  bass.step = 8;
  bass.at = 5;
  band.advance();
  assert.equal(bass.plan.chord, alternate);
});

test('bass answers at the octave between kit accents without lifting the downbeat', () => {
  const player = { riff: { offbeat: 3, variation: 0, degrees: [0,0,0,0] }, free: false, bar: 0 };
  const plan = { meter: 4, swing: 0, shuffle: false, round: 1, kicks: [0,8], steps: Array(16), chord: minor };
  const riff = planBassRiff(player, plan, constant);
  const slots = Object.keys(riff).map(Number);
  const attack = riff[0].note;
  assert.ok(attack <= 42);
  assert.ok(slots.some((slot, i) => i && slot % 4 !== 0 && riff[slot].note === riff[slots[i-1]].note + 12));
  assert.ok(riff[8].note <= 45);
});


test('a live melody makes the room play a piano extension and a bass octave response', () => {
  let seed = 456;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const room = new LiveBand(random);
  room.start(0);
  const start = room.downbeat + .15;
  const played = [];
  let step = 0;
  while (!room.finished && room.nextTime < start + 22) {
    const at = start + step * .02;
    while (room.nextTime <= at) played.push(room.advance());
    const beat = Math.floor(step / 25);
    room.input(beat % 4 < 3 ? [69,60,64][beat % 4] : null, .10, at);
    step++;
    assert.ok(step < 1500);
  }
  const piano = played.filter(event => event.id === 1 && event.notes.length && event.plan.colour);
  assert.ok(piano.some(event => {
    const added = event.plan.colour.notes.find(note => !event.plan.chord.notes.includes(note));
    return added != null && event.notes.some(note => note % 12 === added);
  }));
  const bass = played.filter(event => event.id === 0 && event.notes.length && event.plan.chord);
  assert.ok(bass.some((event, i) => i && event.notes[0] - bass[i-1].notes[0] === 12));
});
