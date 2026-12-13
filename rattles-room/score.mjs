import { slotOffset } from './ver4-band.mjs';

const maxSteps = 28;

export function createScore(element, phases) {
  const tracks = [];
  for (const [id, name] of [[2, 'D.'], [1, 'P.'], [3, 'G.'], [0, 'B.']]) {
    const row = document.createElement('div');
    const label = document.createElement('span');
    row.className = 'track';
    row.dataset.lane = id;
    label.className = 'track-label';
    label.textContent = name;
    const cells = Array.from({ length: maxSteps }, () => {
      const cell = document.createElement('span');
      cell.className = 'step';
      return cell;
    });
    row.append(label, ...cells);
    element.append(row);
    tracks[id] = { row, cells, bar: -1, cursor: null };
  }

  let phase = -1;
  let guitarPlan;
  let openingGrid;
  const pendingGuitar = [];

  function clear(track, length = 16) {
    track.row.style.setProperty('--steps', length);
    track.cells.forEach((cell, index) => {
      cell.hidden = index >= length;
      cell.removeAttribute('data-current');
      cell.removeAttribute('data-note');
      cell.removeAttribute('data-light');
    });
    track.cursor = null;
  }

  function setPhase(index) {
    if (index === phase) return;
    phases.forEach((item, position) => {
      if (position === index) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
      item.toggleAttribute('data-passed', position < index);
    });
    phase = index;
  }

  function move(id, { bar, step, plan }) {
    const track = tracks[id];
    if (bar !== track.bar) {
      track.bar = bar;
      clear(track, plan.steps.length);
    }
    track.cursor?.removeAttribute('data-current');
    track.cursor = track.cells[step];
    track.cursor.setAttribute('data-current', '');
    return track.cursor;
  }

  function showStep(event) {
    const cell = move(event.id, event);
    cell.toggleAttribute('data-note', event.notes.length > 0);
    cell.toggleAttribute('data-light', event.light);
    if (event.id === 2) {
      move(3, event);
      openingGrid = null;
      guitarPlan = event.plan;
      for (let i = pendingGuitar.length - 1; i >= 0; i--) {
        if (pendingGuitar[i] >= guitarPlan.barEnd) continue;
        markGuitar(pendingGuitar[i]);
        pendingGuitar.splice(i, 1);
      }
    }
  }

  function markGuitar(at) {
    if (at < guitarPlan.downbeat) return;
    let step = guitarPlan.steps.length - 1;
    while (step > 0 && guitarPlan.downbeat + slotOffset(guitarPlan, step) > at) step--;
    tracks[3].cells[step].setAttribute('data-note', '');
  }

  function guitarNote(at) {
    if (!guitarPlan || at >= guitarPlan.barEnd) pendingGuitar.push(at);
    else markGuitar(at);
  }

  function startOpening(at, beat, meter) {
    const plan = { downbeat: at, beat, steps: Array(meter * 4), barEnd: at + beat * meter, swing: 0, drift: 0 };
    openingGrid = plan;
    guitarPlan = plan;
    move(3, { bar: -2, step: 0, plan });
    tracks[3].cursor.removeAttribute('data-current');
  }

  function showOpening(time) {
    if (!openingGrid || time < openingGrid.downbeat) return;
    const step = Math.floor((time - openingGrid.downbeat) * 4 / openingGrid.beat);
    if (step < openingGrid.steps.length) move(3, { bar: -2, step, plan: openingGrid });
  }

  function reset() {
    guitarPlan = openingGrid = null;
    pendingGuitar.length = 0;
    for (const track of tracks) {
      track.bar = -1;
      clear(track);
    }
    setPhase(0);
  }

  reset();
  return { setPhase, showStep, guitarNote, startOpening, showOpening, reset };
}
