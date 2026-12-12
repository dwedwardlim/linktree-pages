const pitchClass = midi => (midi % 12 + 12) % 12;
const names = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const qualities = [
  ['', [0, 4, 7]], ['m', [0, 3, 7]], ['maj7', [0, 4, 7, 11]],
  ['m7', [0, 3, 7, 10]], ['7', [0, 4, 7, 10]],
];
const chords = names.flatMap((name, root) => qualities.map(([suffix, intervals]) => ({
  root, label: name + suffix, notes: intervals.map(interval => pitchClass(root + interval)),
})));

export class Melody {
  notes = [];
  active = null;
  pending = null;

  push(midi, at) {
    if (this.active && midi === this.active.midi) {
      this.active.end = at;
      this.pending = null;
      return;
    }
    if (this.pending?.midi !== midi) {
      this.pending = { midi, at };
      return;
    }
    const start = this.pending.at;
    if (this.active) this.active.end = start;
    this.active = midi === null ? null : { midi, start, end: at };
    this.pending = null;
    if (this.active) this.notes.push(this.active);
    while (this.notes[0]?.end < at - 10) this.notes.shift();
  }
}

export function chooseChord(notes, at, beat, downbeat, previous = null, heardThrough = -Infinity) {
  if (previous && !notes.some(note => Math.min(note.end, at) - Math.max(note.start, heardThrough) >= .15 * beat)) {
    return previous;
  }
  const weights = Array(12).fill(0);
  let last = null;
  let total = 0;
  for (const { midi, start, end } of notes) {
    const heardEnd = Math.min(end, at);
    const duration = (heardEnd - start) / beat;
    const age = (at - heardEnd) / beat;
    if (duration < .15 || age >= 4) continue;
    const beatPosition = (start - downbeat) / beat;
    const nearest = Math.round(beatPosition);
    const strong = nearest % 2 === 0 && Math.abs(nearest - beatPosition) < .24;
    const weight = Math.min(duration, 2) * (strong ? 1.35 : 1) * 2 ** (-age / 1.05);
    const pitch = pitchClass(midi);
    weights[pitch] += weight;
    total += weight;
    last = pitch;
  }
  if (total < .50) return previous;

  function score(chord) {
    const covered = chord.notes.reduce((weight, note) => weight + weights[note], 0);
    const seventh = chord.notes.length === 4;
    const rootDistance = previous && pitchClass(chord.root - previous.root);
    const related = rootDistance === 5 || rootDistance === 7 || rootDistance === 2 || rootDistance === 10;
    return covered * 1.5 + .24 * weights[chord.root] + .08 * weights[chord.notes[1]]
      + (chord.root === last ? .12 * total : 0) + (related ? .04 * total : 0)
      - (seventh ? .16 * total : 0);
  }

  let best = previous;
  let bestScore = previous ? score(previous) + .14 * total : -Infinity;
  for (const candidate of chords) {
    // Require melodic evidence for at least two chord tones when establishing a harmony.
    if (candidate.notes.filter(note => weights[note] >= .09).length < 2) continue;
    const value = score(candidate);
    if (value > bestScore) {
      best = candidate;
      bestScore = value;
    }
  }
  return best;
}

export function accompanimentAt(step, chord) {
  const drums = step % 2 === 0 ? ['H'] : [];
  if (step === 0 || step === 8 || step === 14) drums.push('K');
  if (step === 4 || step === 12) drums.push('S');

  const bass = chord && (step === 0 || step === 6 || step === 8 || step === 14)
    ? 36 + (step === 6 || step === 14 ? chord.notes[2] : chord.root) : null;
  const piano = chord && (step === 0 || step === 8 || step === 11)
    ? chord.notes.map((note, i) => (i === 0 ? 48 : 60) + note).sort((a, b) => a - b) : [];
  return { drums, piano, bass };
}
