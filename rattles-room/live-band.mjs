import { Melody, chooseChord } from './music.mjs';
import {
  decideHit, drumPattern, hearSwing, heardAccents, isCymbal, learnComp, listen, listeningDelay,
  localClock, maxPhraseBars, near, nextCymbal, openingAccents, openingComp, phraseComplete,
  chord, followPianoChord, pianoColour, planBassRiff, slotOffset, supportedPianoChord,
} from './ver4-band.mjs';

const tempoBands = [[80,83,86,89], [93,96,99,102], [107,110,113,116], [120,123,126,128]];

function shuffle(values, random) {
  for (let index = values.length - 1; index > 0; index--) {
    const partner = Math.floor(random() * (index + 1));
    [values[index], values[partner]] = [values[partner], values[index]];
  }
  return values;
}

const phraseBars = 2;
export const repeatBars = 8;

class BackingLoop {
  events = [];
  cycle = 0;
  index = 0;

  constructor(start, { beat, meter }) {
    this.start = start;
    this.beat = beat;
    this.meter = meter;
    this.barSeconds = beat * meter;
    this.phraseSeconds = this.barSeconds * phraseBars;
  }

  get captureEnd() { return this.start + this.phraseSeconds; }

  record(event) {
    this.events.push({ ...event, at: event.at - this.start,
      plan: { ...event.plan, downbeat: event.plan.downbeat - this.start, barEnd: event.plan.barEnd - this.start } });
  }

  get nextTime() {
    if (this.cycle === repeatBars / phraseBars) return this.playAt + repeatBars * this.barSeconds;
    return this.playAt + this.cycle * this.phraseSeconds + this.events[this.index].at;
  }

  advance() {
    const at = this.nextTime;
    if (this.cycle === repeatBars / phraseBars) return { kind: 'finish', at, notes: [] };
    const event = this.events[this.index++];
    const cycle = this.cycle;
    const offset = this.playAt + cycle * this.phraseSeconds;
    const loopBar = 1 + cycle * phraseBars + Number(event.at >= this.barSeconds - 1e-8);
    if (this.index === this.events.length) {
      this.cycle++;
      this.index = 0;
    }
    return { ...event, at, bar: `loop-${cycle}-${event.bar}`, loopBar,
      plan: { ...event.plan, downbeat: event.plan.downbeat + offset, barEnd: event.plan.barEnd + offset } };
  }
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
  finished = false;
  heardThrough = -Infinity;

  start(at) {
    const ids = shuffle([2, 0, 1], this.random);
    const meters = shuffle([3, 4, 5, 6, 7], this.random);
    const bands = shuffle(tempoBands.slice(), this.random);
    const notes = shuffle(Array.from({ length: 12 }, (_, note) => note), this.random);
    this.players = ids.map((id, index) => ({
      id, bpm: bands[index][Math.floor(this.random() * bands[index].length)],
      meter: meters[index], openingRoot: notes[index], swing: 0, shuffle: false,
      bar: 0, step: 0, lastAttack: -Infinity, free: true, feelTarget: 0, feelBars: 0,
    }));
    const kit = this.players.find(player => player.id === 2);
    this.beatSeconds = 60 / kit.bpm;
    this.openingMeter = kit.meter;
    this.downbeat = at + 3 * this.beatSeconds;
    const spacing = .32 + this.random() * .36;
    this.players.forEach((player, index) => {
      const pickup = index === 0 ? 0 : (index + this.random() * .55) * spacing;
      player.at = this.downbeat + pickup * this.beatSeconds;
    });
  }

  get nextPlayer() {
    return this.players.reduce((first, player) => {
      return player.at < first.at || (player.at === first.at && player.id === 2) ? player : first;
    });
  }

  get nextTime() {
    if (this.finished) return Infinity;
    if (this.loop?.playAt != null) return this.loop.nextTime;
    return Math.min(this.nextPlayer.at, this.loop?.captureEnd ?? Infinity);
  }

  delay(seconds) {
    if (this.loop?.playAt != null) {
      this.loop.playAt += seconds;
      return;
    }
    if (this.loop) this.loop.start += seconds;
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
    if (this.loop?.playAt == null) {
      const index = this.history.findLastIndex(event => event.at <= note.start);
      this.history.splice(index + 1, 0, this.guitarAttack);
    }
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
    const captureClock = player.id === 2 && this.loop;
    const { meter, beat, source, transitional } = captureClock
      ? { meter: captureClock.meter, beat: captureClock.beat, source: player.plan?.source, transitional: false }
      : localClock(player, heard, at, 1);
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
      if (!comp || comp.round !== this.section || comp.meter !== meter || comp.index >= 4 ||
          (this.harmony && !comp.degrees)) {
        const reprise = this.section === 3 ? player.openingComp?.[meter] : null;
        const tonic = reprise?.tonic ?? this.harmony?.root;
        const phrase = heard.filter(event => event.age <= 2.25 * meter * beat);
        const arranged = reprise ?? (this.harmony
          ? { ...learnComp(phrase, tonic, meter, beat, at, this.random), tonic }
          : { slots: openingComp(player, length) });
        player.comp = { ...arranged, meter, round: this.section, index: 0 };
        if (this.harmony && this.section === 1) {
          player.openingComp ??= {};
          player.openingComp[meter] ??= arranged;
        }
      }
      const { slots, degrees, tonic, index } = player.comp;
      player.comp.index++;
      plan.comp = index % 2 === 0 ? [0, ...slots.slice(1)] : slots;
      plan.phraseChord = degrees ? chord(tonic, degrees[index]) : null;
    }
    if (!this.harmony && player.id !== 2) plan.openingTones = chord(player.openingRoot, 0).notes;
    return plan;
  }

  openingLine(player, plan, step, at) {
    const bass = player.id === 0;
    const spacing = bass ? 4 : 6;
    const statement = step % spacing === 0;
    const pickup = bass ? step % 4 === 2 && (step % 8 === 6 || plan.kicks.includes(step))
      : plan.comp.includes(step) && Math.min(step % spacing, spacing - step % spacing) > 1;
    if (!statement && !pickup) return [];

    const recent = listen(this.history, player.id, at - listeningDelay, plan.beat);
    const guitar = recent.filter(event => event.id === 3);
    if (!statement && guitar.length >= 2) return [];

    const phraseStep = Math.floor(step / spacing);
    const tones = plan.openingTones;
    const ownNote = tones[(phraseStep + player.bar % 2) % tones.length];
    // Keep the main line, then answer a recent guitar or partner note between statements.
    const partner = guitar[0] ?? recent.find(event => event.id !== 2 && event.accent > 1.06);
    const reply = step !== 0 && (!statement || phraseStep % 2 === 1) ? partner?.pitches[0] : null;
    const tone = reply == null ? ownNote : reply % 12;
    const note = near(bass ? 36 : 57, tone);
    if (bass || !statement || phraseStep % 2 || guitar.length) return [note];
    const upper = near(65, tones[(phraseStep + player.bar % 2 + 2) % tones.length]);
    return [note, upper];
  }

  advance() {
    const player = this.nextPlayer;
    const { id, at, bar, step } = player;
    if (this.loop && this.loop.playAt == null && at >= this.loop.captureEnd - 1e-8) {
      this.loop.playAt = this.loop.captureEnd;
    }
    if (this.loop?.playAt != null) {
      const event = this.loop.advance();
      if (event.kind === 'finish') this.finished = true;
      return event;
    }
    if (step === 0) {
      player.plan = this.nextMeasure(player, at);
      if (id === 2 && this.section === 3 && !this.loop) this.loop = new BackingLoop(at, player.plan);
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
      if (id === 0) {
        const response = this.history.findLast(event =>
          event.id === 1 && event.guide === this.harmony && event.at <= at - listeningDelay);
        if (!plan.bassRiff || plan.guide !== this.harmony || plan.response !== response) {
          const heard = listen(this.history, id, at - listeningDelay, 4.4 * plan.beat * plan.meter);
          const target = followPianoChord(this.harmony, response?.chord, heard, at, plan.beat, plan.meter);
          const revoice = plan.chord !== target;
          plan.chord = target;
          plan.guide = this.harmony;
          plan.response = response;
          if (!plan.bassRiff || revoice) plan.bassRiff = planBassRiff(player, plan, this.random);
        }
        const riff = plan.bassRiff[step];
        const steady = plan.round <= 1 && step % 4 === 0 && at - player.lastAttack >= 1.5 * plan.beat;
        if (joining || (steady && !riff)) notes = [near(36, plan.chord.root)];
        else if (riff) notes = [riff.note];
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
        const heard = listen(this.history, id, at - listeningDelay, 2 * plan.beat);
        const target = supportedPianoChord(this.harmony, plan.phraseChord, heard, plan.beat);
        if (!plan.colour || plan.guide !== this.harmony || plan.chord !== target) {
          plan.guide = this.harmony;
          plan.chord = target;
          plan.colour = pianoColour(target, heard, plan.beat, player.lastColour, this.random);
          player.lastColour = plan.colour.name;
        }
        if (joining && !plan.comp.includes(step)) plan.comp = [...plan.comp, step].sort((a, b) => a - b);
        const hit = decideHit(player, plan, step, this.history, at, duration);
        notes = hit.notes;
        hold = hit.hold;
      }
      if (notes.length) player.current = plan.chord;
    } else {
      notes = this.openingLine(player, plan, step, at);
      if (notes.length) {
        player.lastAttack = at;
        hold = plan.beat * (id === 0 ? (step % 4 === 0 ? .62 : .38) : .85);
      }
    }
    const shared = plan.kicks.includes(step) && (id === 0 || id === 2);
    const weight = step === 0 ? 1.18 : shared ? .95 : step % 4 === 0 ? .81 : step % 2 ? .36 : .49;
    const accent = (.96 + .08 * this.random()) * weight;
    const gain = !this.harmony && id !== 2 ? .68 : 1;
    if (notes.length) this.history.push({ id, at, hold: hold ?? duration * [2.2, 2.7, 1][id], accent,
      pitches: id === 2 ? [] : notes, drum: id === 2 ? notes[0] : null, kick: id === 2 && notes.includes('K'),
      ...(id === 1 && this.harmony ? { guide: this.harmony, chord: plan.chord } : {}) });
    if (++player.step === plan.steps.length) {
      player.at = plan.barEnd;
      player.bar++;
      player.step = 0;
    } else {
      player.at = plan.downbeat + slotOffset(plan, player.step);
    }
    const loopDownbeat = this.loop?.start === at && id === 2 && step === 0;
    const event = { id, at, bar, step, notes, duration, accent, gain, hold, plan, round: this.section,
      chord: chordChange || loopDownbeat ? this.harmony : null, light: notes.length === 1 && isCymbal(notes[0]) };
    this.loop?.record(event);
    return event;
  }
}
