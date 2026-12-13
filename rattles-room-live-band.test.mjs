import assert from 'node:assert/strict';
import test from 'node:test';
import { LiveBand } from './rattles-room/live-band.mjs';

function until(band, time, afterStep = () => {}) {
  const moves = [];
  while (band.nextTime < time) {
    assert.ok(moves.length < 10000, 'scheduler must advance');
    const event = band.advance();
    moves.push(event);
    afterStep(event);
  }
  assert.ok(Number.isFinite(band.nextTime));
  return moves;
}

function phrase(band, origin, notes, lengths) {
  let start = origin;
  for (const [i, midi] of notes.entries()) {
    for (let at = start; at < start + lengths[i]; at += .02) {
      until(band, at);
      band.input(midi, .13, at);
    }
    for (const at of [start + lengths[i], start + lengths[i] + .02]) {
      until(band, at);
      band.input(null, 0, at);
    }
    start += lengths[i] + .04;
  }
}

test('the drummer starts alone and the guitar grounds two distinct backing harmonies', () => {
  const band = new LiveBand();
  band.start(0);
  const opening = until(band, 3.1);
  assert.ok(opening.some(event => event.id === 2 && event.notes.length));
  assert.ok(opening.every(event => event.id === 2 || !event.notes.length));
  phrase(band, 3.13, [64,60,67,69], [.19,.22,.23,1.0]);
  const first = until(band, 6.7);
  assert.equal(band.harmony.root, 9);
  assert.ok(first.some(e => e.id === 0 && e.notes.length));
  assert.ok(first.some(e => e.id === 1 && e.notes.length));
  assert.ok(first.every(e => e.id !== 3));
  phrase(band, 6.8, [65,69,72,65], [.5,.21,.27,1.14]);
  until(band, 10.1);
  assert.equal(band.harmony.root, 5);
  const held = band.harmony;
  until(band, 14.0);
  assert.equal(band.harmony, held);
});

test('the ver.4 phrasing progresses to variation and return without ending the live session', () => {
  const band = new LiveBand();
  band.start(0);
  phrase(band, 3, [64,60,67,69], [.19,.22,.23,1.0]);
  const events = until(band, 49);
  assert.ok(events.some(e => e.round === 2 && e.notes.length));
  assert.ok(events.some(e => e.round === 3 && e.notes.length));
  assert.ok(events.some(e => e.id === 0 && e.plan.source === 2));
  assert.ok(events.every(e => e.notes.every(n => typeof n === 'string' || Number.isFinite(n))));
  assert.ok(Number.isFinite(band.nextTime));
});
