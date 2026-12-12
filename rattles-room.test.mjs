import assert from 'node:assert/strict';
import test from 'node:test';
import { detectPitch } from './rattles-room/pitch.mjs';
import { Melody, chooseChord, accompanimentAt } from './rattles-room/music.mjs';

const rate = 12000;
const guitarTone = frequency => Float32Array.from({ length: 1024 }, (_, i) => {
  const phase = 2 * Math.PI * frequency * i / rate;
  return Math.exp(-i / 900) * (.20 * Math.sin(phase) + .13 * Math.sin(2 * phase) + .09 * Math.sin(3 * phase));
});
const event = (midi, start, end) => ({ midi, start, end });
const phrase = [event(64, 0, .18), event(60, .18, .33), event(67, .34, .49), event(69, .5, 1.15)];
const phraseTwo = [event(65, 2, 2.4), event(69, 2.5, 2.76), event(72, 2.8, 3.4)];
const chordAt = (notes, time, last = null) => chooseChord(notes, time, .5, 0, last);

test('detects low and high guitar pitches and rejects silence and noise', () => {
  for (const midi of [40, 45, 57, 64, 76, 88]) {
    assert.equal(detectPitch(guitarTone(440 * 2 ** ((midi - 69) / 12)), rate).midi, midi);
  }
  assert.equal(detectPitch(new Float32Array(1024), rate).midi, null);
  let state = 42;
  const noise = Float32Array.from({ length: 1024 }, () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state / 2 ** 32 - .5) * .3;
  });
  assert.equal(detectPitch(noise, rate).midi, null);
});

test('collects stable notes with their timing and filters brief pitch flicker', () => {
  const melody = new Melody();
  for (const [midi, at] of [[64,.1],[64,.12],[65,.14],[64,.16],[null,.18],[null,.20],[67,.24],[67,.26],[67,.30]]) {
    melody.push(midi, at);
  }
  assert.deepEqual(melody.notes, [event(64,.1,.18), event(67,.24,.30)]);
});

test('creates a chord from a phrase, changes with a new phrase, and holds through noise or a rest', () => {
  assert.equal(chordAt([event(69,.49,.54)], .55), null);
  const first = chordAt(phrase, 1.2);
  assert.equal(first.root, 9);
  assert.ok(first.notes.includes(0));
  const second = chordAt([...phrase, ...phraseTwo], 3.5, first);
  assert.equal(second.root, 5);
  assert.ok(second.notes.includes(9));
  assert.equal(chordAt([event(66,3.75,3.80)], 4, second), second);
  assert.equal(chordAt([], 5, second), second);
});

test('does not change harmony once the last phrase has already been heard', () => {
  const notes = [event(71,.07,1.44), event(67,1.55,3.19), event(60,3.2,3.65)];
  const first = chooseChord(notes, 2.42, .625, 0);
  const settled = chooseChord(notes, 3.67, .625, 0, first, 2.42);
  assert.equal(settled.label, 'Cmaj7');
  assert.equal(chooseChord(notes, 4.92, .625, 0, settled, 3.67), settled);
});

test('drums start alone and piano and bass follow the same chosen harmony', () => {
  const opening = accompanimentAt(0, null);
  assert.ok(opening.drums.length);
  assert.deepEqual(opening.piano, []);
  assert.equal(opening.bass, null);
  const chord = chordAt(phrase, 1.2);
  const together = accompanimentAt(8, chord);
  assert.equal(together.bass % 12, chord.root);
  assert.ok(together.piano.length >= 3);
  assert.ok(together.piano.every(note => chord.notes.includes(note % 12)));
  assert.deepEqual(together.drums, opening.drums);
});
