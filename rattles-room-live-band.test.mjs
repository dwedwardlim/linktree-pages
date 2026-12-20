import assert from 'node:assert/strict';
import test from 'node:test';
import { LiveBand } from './rattles-room/live-band.mjs';
import { localClock } from './rattles-room/ver4-band.mjs';

function until(band, time, afterStep = () => {}) {
  const moves = [];
  while (band.nextTime < time) {
    assert.ok(moves.length < 10000, 'scheduler must advance');
    const event = band.advance();
    moves.push(event);
    afterStep(event);
  }
  assert.ok(Number.isFinite(band.nextTime) || band.finished);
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

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('each take picks its own entrance, tempi and meters; the guitarist can join on the first beat', () => {
  const firstIn = new Set();
  const tempi = new Set();
  for (let seed = 1; seed <= 24; seed++) {
    const band = new LiveBand(seeded(seed * 0x1234567));
    band.start(0);
    assert.equal(new Set(band.players.map(player => player.meter)).size, 3);
    assert.equal(new Set(band.players.map(player => player.bpm)).size, 3);
    assert.equal(new Set(band.players.map(player => player.at)).size, 3);
    firstIn.add(band.nextPlayer.id);
    tempi.add(band.beatSeconds);
    const beat = band.downbeat;
    band.input(69, .13, beat);
    assert.equal(band.input(69, .13, beat + .02)?.midi, 69);
  }
  assert.equal(firstIn.size, 3);
  assert.ok(tempi.size > 3);
});

test('the opening follows the three stick clicks without skipping another beat', () => {
  const band = new LiveBand(seeded(91));
  band.start(2);
  assert.ok(Math.abs(band.downbeat - 2 - 3 * band.beatSeconds) < 1e-8);
  assert.equal(band.nextTime, band.downbeat);
});

test('a fresh picking attack on the same pitch reaches the band as a new event', () => {
  const band = new LiveBand(seeded(12));
  band.start(0);
  const start = band.downbeat + .1;
  for (let i = 0; i < 15; i++) band.input(64, .05, start + i * .02);
  assert.equal(band.history.filter(event => event.id === 3).length, 1);
  assert.equal(band.input(64, .20, start + .3)?.midi, 64);
  assert.equal(band.history.filter(event => event.id === 3).length, 2);
});

test('the kit only follows a guitar pulse after consistent accent and beat evidence', () => {
  const at = 10.7;
  const regular = Array.from({length: 20}, (_, index) => ({
    id: 3, at: index * .5 + 1, age: at - (index * .5 + 1), accent: index % 5 === 0 ? 1.18 : .81,
  })).reverse();
  const kit = () => ({ id: 2, meter: 4, bpm: 96, bar: 4, free: false, plan: { beat: .625, speed: 1 } });
  const chosen = kit();
  assert.equal(localClock(chosen, regular, at, 1).source, 3);
  assert.equal(chosen.meter, 5);
  assert.ok(Math.abs(chosen.bpm - 120) < 1);
  assert.notEqual(localClock(kit(), regular.slice(0, 4), at, 1).source, 3);
});

test('the kit keeps the guitar tempo after the groove falls silent near the tempo limits', () => {
  for (const bpm of [69, 145]) {
    const beat = 60 / bpm;
    const at = 19.25 * beat;
    const heard = Array.from({length: 20}, (_, index) => ({
      id: 3, at: index * beat, age: at - index * beat, accent: index % 5 === 0 ? 1.18 : .81,
    })).reverse();
    const kit = { id: 2, meter: 4, bpm: 96, bar: 4, free: false, plan: { beat: .625, speed: 1 } };
    assert.equal(localClock(kit, heard, at, 1).source, 3);
    const silence = localClock(kit, [], at + 12, 1);
    assert.ok(Math.abs(60 / silence.beat - bpm) < .001);
  }
});

test('a repeated live 5/4 guitar groove can move the drummer to the new tempo and meter', () => {
  const band = new LiveBand(seeded(456));
  band.start(0);
  const meters = [];
  const start = band.downbeat + .15;
  for (let beat = 0; beat < 64; beat++) {
    const level = beat % 5 === 0 ? .28 : .07;
    const pitch = [69,72,76,69,76][beat % 5];
    for (let frame = 0; frame < 25; frame++) {
      const at = start + beat * .5 + frame * .02;
      until(band, at, event => {
        if (event.id === 2 && event.step === 0 && event.plan.source === 3) {
          const kit = band.players.find(player => player.id === 2);
          meters.push({ meter: kit.meter, bpm: kit.bpm });
        }
      });
      band.input(frame < 9 ? pitch : null, frame < 9 ? level : 0, at);
    }
  }
  assert.ok(meters.some(kit => kit.meter === 5 && Math.abs(kit.bpm - 120) < 1));
});

test('the three instruments explore and the guitar grounds two distinct backing harmonies', () => {
  const band = new LiveBand(seeded(456));
  band.start(0);
  const intro = band.downbeat;
  const opening = until(band, intro + 1.2);
  assert.ok([0,1,2].every(id => opening.some(event => event.id === id && event.notes.length)));
  assert.equal(band.harmony, null);
  phrase(band, intro + 1.25, [69,60,64,69], [.38,.38,.38,2.9]);
  const first = until(band, intro + 7.0);
  assert.equal(band.harmony.root, 9);
  assert.ok(first.some(e => e.id === 0 && e.notes.length));
  assert.ok(first.some(e => e.id === 1 && e.notes.length));
  assert.ok(first.every(e => e.id !== 3));
  phrase(band, intro + 7.1, [65,69,72,65], [.55,.40,.45,3.0]);
  until(band, intro + 13.2);
  assert.equal(band.harmony.root, 5);
  const held = band.harmony;
  until(band, intro + 19);
  assert.equal(band.harmony, held);
});

test('dense fleeting guitar notes do not silence the independent opening lines', () => {
  const band = new LiveBand(() => .24);
  band.start(0);
  const opening = [];
  const end = band.downbeat + 6;
  for (let frame = 0; ; frame++) {
    const at = band.downbeat + .01 + frame * .02;
    if (at >= end) break;
    opening.push(...until(band, at));
    const active = frame % 7 < 3;
    band.input(active ? [69,72,74][Math.floor(frame / 7) % 3] : null, active ? .08 : 0, at);
  }
  assert.equal(band.harmony, null);
  for (const id of [0, 1]) {
    const line = opening.filter(event => event.id === id && event.notes.length);
    assert.ok(line.length >= 5, 'opening instrument should keep playing');
    assert.ok(new Set(line.flatMap(event => event.notes)).size >= 2, 'opening line should have a contour');
    const attacks = [opening.find(event => event.id === id).at, ...line.map(event => event.at), end];
    assert.ok(attacks.slice(1).every((at, index) => at - attacks[index] < 1.65), 'opening should avoid multi-beat gaps');
  }
});

test('without guitar the opening players keep phrasing as they start to follow the kit', () => {
  const band = new LiveBand(seeded(456));
  band.start(0);
  const events = until(band, band.downbeat + 18);
  assert.equal(band.harmony, null);
  for (const id of [0, 1]) {
    const line = events.filter(event => event.id === id && event.notes.length);
    assert.ok(line.length >= 16);
    assert.equal(line[0].plan.source, null);
    assert.ok(line.some(event => event.plan.source === 2));
  }
});

test('the completed backing phrase repeats for eight bars and then ends', () => {
  const band = new LiveBand(seeded(789));
  band.start(0);
  phrase(band, band.downbeat + .1, [69,60,64,69], [.38,.38,.38,2.9]);
  const events = until(band, 88);
  assert.ok(events.some(e => e.round === 2 && e.notes.length));
  assert.ok(events.some(e => e.round === 3 && e.notes.length));
  assert.ok(events.some(e => e.id === 0 && e.plan.source === 2));
  assert.ok(events.every(e => e.notes.every(n => typeof n === 'string' || Number.isFinite(n))));
  const loopBars = events.filter(e => e.id === 2 && e.step === 0 && e.loopBar);
  assert.deepEqual(loopBars.map(e => e.loopBar), [1,2,3,4,5,6,7,8]);
  const starts = loopBars.filter(e => e.loopBar % 2 === 1).map(e => e.at);
  const end = events.find(e => e.kind === 'finish');
  assert.ok(end);
  const span = starts[1] - starts[0];
  const repeated = starts.map(start => events.filter(e => e.loopBar && e.at >= start && e.at - start < span - 1e-8)
    .map(e => [e.id, (e.at - start).toFixed(6), e.notes, e.hold, e.accent]));
  for (const cycle of repeated) assert.deepEqual(cycle, repeated[0]);
  assert.ok(Math.abs(end.at - starts[0] - 4 * span) < 1e-8);
  assert.equal(band.nextTime, Infinity);
});
