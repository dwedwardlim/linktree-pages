import { Melody, chooseChord } from './music.mjs';
import {
  decideHit, drumPattern, hearSwing, heardAccents, isCymbal, learnComp, listen, listeningDelay,
  localClock, maxPhraseBars, near, nextCymbal, openingAccents, openingComp, phraseComplete,
  planBassRiff, slotOffset,
} from './ver4-band.mjs';

const tempoBands = [[80,83,86,89], [93,96,99,102], [107,110,113,116], [120,123,126,128]];

function shuffle(values, random) {
  for (let index = values.length - 1; index > 0; index--) {
    const partner = Math.floor(random() * (index + 1));
    [values[index], values[partner]] = [values[partner], values[index]];
  }
  return values;
}

export class LiveBand {
  constructor(random = Math.random) {
    this.random = random;
  }

  melody = new Melody();
  history = [];
  harmony = null;
  section = 0;
  sectionBars = 0;
  heardThrough = -Infinity;

  start(at) {
    const ids = shuffle([2, 0, 1], this.random);
    const meters = shuffle([3, 4, 5, 6, 7], this.random);
    const bands = shuffle(tempoBands.slice(), this.random);
    const notes = shuffle(Array.from({ length: 12 }, (_, note) => note), this.random);
    this.players = ids.map((id, index) => ({
      id, bpm: bands[index][Math.floor(this.random() * bands[index].length)],
      meter: meters[index], probePitch: notes[index], swing: 0, shuffle: false,
      bar: 0, step: 0, lastAttack: -Infinity, free: true, feelTarget: 0, feelBars: 0,
    }));
    const kit = this.players.find(player => player.id === 2);
    this.beatSeconds = 60 / kit.bpm;
    this.openingMeter = kit.meter;
    this.downbeat = at + 4 * this.beatSeconds;
    const spacing = .32 + this.random() * .36;
    this.players.forEach((player, index) => {
      const pickup = index === 0 ? 0 : (index + this.random() * .55) * spacing;
      player.at = this.downbeat + pickup * this.beatSeconds;
    });
  }

  get nextPlayer() {
    return this.players.reduce((first, player) => first.at <= player.at ? first : player);
  }

  get nextTime() { return this.nextPlayer.at; }

  delay(seconds) {
    for (const player of this.players) {
      player.at += seconds;
      if (player.plan) {
        player.plan.downbeat += seconds;
        player.plan.barEnd += seconds;
      }
      if (player.heldUntil != null) player.heldUntil += seconds;
    }
  }

  input(midi, level, at) {
    if (at < this.downbeat) return null;
    const previous = this.melody.active;
    const envelope = this.guitarEnvelope ?? level;
    const reattack = previous?.midi === midi && at - previous.start >= .14 &&
      level > .02 + 1.65 * envelope;
    this.guitarEnvelope = .55 * envelope + .45 * level;
    this.melody.push(midi, at, reattack);
    const note = this.melody.active;
    if (previous) this.guitarAttack.hold = Math.max(0, previous.end - previous.start);
    if (!note || note === previous) return null;
    const baseline = this.guitarLevel ?? level;
    const relativeAttack = level / Math.max(.003, baseline);
    const accent = relativeAttack >= 1.55 ? Math.min(1.2, .90 + .17 * relativeAttack)
      : relativeAttack < .35 ? .55 : .80;
    this.guitarLevel = .82 * baseline + .18 * level;
    this.guitarAttack = { id: 3, at: note.start, hold: note.end - note.start,
      pitches: [note.midi], accent };
    const index = this.history.findLastIndex(event => event.at <= note.start);
    this.history.splice(index + 1, 0, this.guitarAttack);
    return note;
  }

  updateSection(at, beat) {
    if (!this.harmony || this.section >= 3) return;
    const heard = listen(this.history, -1, at - listeningDelay, 10);
    if (++this.sectionBars >= maxPhraseBars || phraseComplete(heard, this.sectionBars, beat)) {
      this.section++;
      this.sectionBars = 0;
    }
  }

  nextMeasure(player, at) {
    const heard = listen(this.history, player.id, at - listeningDelay, 24);
    hearSwing(player, heard, at);
    const { meter, beat, source, transitional } = localClock(player, heard, at, 1);
    if (player.id === 2 && player.bar) this.updateSection(at, beat);
    const length = meter * 4;
    player.shuffle = player.swing >= (player.shuffle ? .42 : .56);
    const plan = { meter, beat, bpm: 60 / beat, steps: Array(length), chord: this.harmony,
      round: this.section, swing: player.swing, shuffle: player.shuffle, downbeat: at,
      barEnd: at + meter * beat, source, transitional, speed: 1, drift: 0, kicks: [] };
    if (player.id === 2) {
      plan.cymbal = nextCymbal(player, heard, beat, meter);
      plan.kicks = player.free ? openingAccents(length) : drumPattern(heard, meter, beat, at);
    } else if (player.id === 0) {
      plan.kicks = player.free ? openingAccents(length) : heardAccents(heard, 2, meter, beat, at);
    } else {
      const comp = player.comp;
      if (!comp || comp.round !== this.section || comp.meter !== meter || comp.index >= 4) {
        const learned = this.harmony ? learnComp(heard, meter, beat, at) : null;
        const reprised = this.section === 3 ? player.openingComp?.[meter] : null;
        const slots = reprised ?? learned ?? openingComp(player, length);
        player.comp = { slots, round: this.section, meter, index: 0 };
        if (this.harmony && this.section === 1) {
          player.openingComp ??= {};
          player.openingComp[meter] ??= slots;
        }
      }
      const { slots } = player.comp;
      plan.comp = player.comp.index++ % 2 === 0 ? [0, ...slots.slice(1)] : slots;
    }
    return plan;
  }

  probe(player, plan, step, at) {
    const tentative = player.id === 0 ? [0, Math.floor(plan.meter / 2) * 4 + 2] : plan.comp;
    if (!tentative.includes(step)) return [];
    const recent = listen(this.history, player.id, at - listeningDelay, plan.beat * 1.25);
    const guitar = recent.filter(event => event.id === 3);
    if (guitar.length >= 2) return [];
    const anchor = guitar[0]?.pitches[0] ?? player.probePitch;
    const interval = step && !guitar.length ? 7 : 0;
    const target = player.id === 0 ? 36 : 57;
    const note = near(target, (anchor + interval) % 12);
    return [note];
  }

  advance() {
    const player = this.nextPlayer;
    const { id, at, bar, step } = player;
    if (step === 0) {
      player.plan = this.nextMeasure(player, at);
      if (id === 2 && this.history[0]?.at < at - 25) {
        this.history = this.history.filter(event => event.at >= at - 25);
      }
    }
    const plan = player.plan;
    const duration = plan.beat / 4;
    let chordChange = false;
    if (id === 2 && (step === 0 || step === Math.floor(plan.meter / 2) * 4)) {
      const cutoff = at - listeningDelay;
      const chord = chooseChord(this.melody.notes, cutoff, plan.beat, plan.downbeat,
        this.harmony, this.heardThrough);
      this.heardThrough = cutoff;
      chordChange = chord !== this.harmony;
      if (chord && !this.harmony) {
        this.section = 1;
        this.sectionBars = 0;
      }
      this.harmony = chord;
    }

    let notes = [], hold;
    if (id === 2) {
      ({ notes } = decideHit(player, plan, step, this.history, at, duration));
      if (plan.cymbal === 'R') notes = notes.map(note => note === 'H' ? 'R' : note);
    } else if (this.harmony) {
      const joining = !player.current;
      const revoice = plan.chord !== this.harmony;
      plan.chord = this.harmony;
      if (id === 0) {
        if (!plan.bassRiff || revoice) plan.bassRiff = planBassRiff(player, plan);
        const riff = plan.bassRiff[step];
        if (riff || joining) notes = [joining ? near(36, this.harmony.root) : riff.note];
        if (riff?.sixteenth) hold = slotOffset(plan, step + 1) - slotOffset(plan, step);
        if (!notes.length && plan.round === 2 && step % 4 === 2 && at - player.lastAttack > 1.5 * duration) {
          const heard = listen(this.history, id, at - listeningDelay, 2 * plan.beat);
          const kick = heard.find(event => event.kick);
          if (kick?.age >= plan.beat && heard.filter(event => event.age < plan.beat && !isCymbal(event.drum)).length < 4) {
            notes = [near(38, plan.chord.notes[2])];
          }
        }
        if (notes.length) player.lastAttack = at;
      } else {
        if (joining && !plan.comp.includes(step)) plan.comp = [...plan.comp, step].sort((a, b) => a - b);
        const hit = decideHit(player, plan, step, this.history, at, duration);
        notes = hit.notes;
        hold = hit.hold;
      }
      if (notes.length) player.current = this.harmony;
    } else {
      notes = this.probe(player, plan, step, at);
      if (notes.length) {
        player.lastAttack = at;
        hold = duration * 1.1;
      }
    }
    const shared = plan.kicks.includes(step) && (id === 0 || id === 2);
    const weight = step === 0 ? 1.18 : shared ? .95 : step % 4 === 0 ? .81 : step % 2 ? .36 : .49;
    const accent = (.96 + .08 * this.random()) * weight;
    const gain = !this.harmony && id !== 2 ? .68 : 1;
    if (notes.length) this.history.push({ id, at, hold: hold ?? duration * [2.2, 2.7, 1][id], accent,
      pitches: id === 2 ? [] : notes, drum: id === 2 ? notes[0] : null, kick: id === 2 && notes.includes('K') });
    if (++player.step === plan.steps.length) {
      player.at = plan.barEnd;
      player.bar++;
      player.step = 0;
    } else {
      player.at = plan.downbeat + slotOffset(plan, player.step);
    }
    return { id, at, bar, step, notes, duration, accent, gain, hold, plan, round: this.section,
      chord: chordChange ? this.harmony : null, light: notes.length === 1 && isCymbal(notes[0]) };
  }
}
