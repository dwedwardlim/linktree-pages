const range = count => Array.from({ length: count }, (_, i) => i)
const pick = items => items[Math.floor(Math.random() * items.length)]
const pc = note => (note % 12 + 12) % 12
const beatsToSteps = 4
const noteNames = 'C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ')
const chordTypes = {
  0: [[0,3,7,10], 'm7'], 1: [[0,4,7,11], 'maj7'],
  2: [[0,3,6,10], 'm7♭5'], 3: [[0,4,7,11], 'maj7'],
  5: [[0,3,7,10], 'm7'], 7: [[0,4,7,10], '7'],
  8: [[0,4,7,11], 'maj7'], 10: [[0,4,7,10], '7']
}

export function chord(key, degree) {
  const root = pc(key + degree)
  const [intervals, quality] = chordTypes[degree]
  return { root, notes: intervals.map(interval => pc(root + interval)), label: noteNames[root] + quality, quality }
}
export const listeningDelay = .13
const meters = [3, 4, 5, 6, 7]

function shuffle(items) {
  const shuffled = [...items]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const note = shuffled[i]
    shuffled[i] = shuffled[j]
    shuffled[j] = note
  }
  return shuffled
}


// Recover a pulse from audible attacks even when a voice skips some beats.
// The listener sees only past attacks and elapsed sustain. No score coordinates.
export function listen(history,id,now,window) {
  const out=[], newer=new Map()
  for(let i=history.length-1;i>=0;i--){
    const e=history[i], age=now-e.at
    if(age<0 || e.id===id)continue
    if(age>window)break
    const held=Math.min(age,e.hold,e.id===1?Infinity:(newer.get(e.id)??now)-e.at)
    out.push({id:e.id, at:e.at, pitches:e.pitches, accent:e.accent,
      kick:e.kick, drum:e.drum, age, held, sounding:held===age})
    newer.set(e.id,e.at)
  }
  return out
}

function predicts(events,at,dt,length){
  const seen=k=>events.some(e=>Math.abs((at-e.at)/dt-k*length)<.65)
  return seen(1)&&seen(2)
}
export function near(note,pitch){return pitch+12*Math.round((note-pitch)/12)}
export function slotOffset(plan, step) {
  const swing = plan.swing * shuffleOffset(step)
  return (step + swing) * plan.beat / beatsToSteps +
    plan.drift * Math.sin(Math.PI * step / beatsToSteps)
}

function pianoHold(plan, step, at, guitarBusy) {
  const next = plan.comp.find(slot => slot > step)
  const available = next == null ? plan.barEnd - at :
    slotOffset(plan, next) - slotOffset(plan, step)
  const room = Math.max(.04, available - Math.min(.035, available * .18))
  const leading = step === plan.comp[0]
  const beats = leading || guitarBusy ? (plan.round === developing ? 2 : 3) :
    plan.comp.includes(step) ? pick([.5, 1, 1.5, 2]) : .5
  return Math.min(room, beats * plan.beat)
}

export function decideHit(p,plan,step,history,at,dt){
  const id=p.id,L=plan.steps.length,beat=dt*4
  const heard=listen(history,id,at-listeningDelay,dt*(2*L+2))
  const partner=heard.filter(e=>e.id===[2,3,0,1][id])
  const space=at-p.lastAttack>1.5*dt
  const busy = heard.filter(e => e.age < beat && !isCymbal(e.drum)).length >= 4
  const recent = partner.filter(e => e.age < beat && !isCymbal(e.drum))
  const gap = !recent.length && partner.some(e => e.age >= beat && e.age < 2 * beat)
  const answer = gap && space && !busy && step % 4 === 2
  const leaveRoom = recent.length >= 2 && step % 4 !== 0
  let notes = [], hold
  if(id===2){
    if (plan.shuffle && step % 2 === 1) return { notes }
    const beatIndex = Math.floor(step / beatsToSteps)
    const backbeat = step % beatsToSteps === 0 &&
      ([5,6].includes(plan.meter) ? [1,4].includes(beatIndex) : beatIndex % 2 === 1)
    const fill = plan.round === developing && p.bar % 2 === 1 && step >= L - 2
    const pickup = step === L - 2 && predicts(partner, at, dt, L)
    const anticipate = plan.round === developing && step === 3 && partner.some(e =>
      Math.abs(at - e.at - beat * plan.meter) < dt * .65)
    if (plan.kicks.includes(step) || pickup || anticipate) notes = ['K','H']
    else if (backbeat) notes = ['S','H']
    else if (fill || (answer && step === L - 2)) notes = ['T']
    else if (p.free && step % 2 === 0 && Math.random() < .45) notes = []
    else if (step % 4 === 0 || (!busy && step % 2 === 0) || (plan.shuffle && step % 4 === 2)) notes = ['H']
  } else if(id===1){
    const planned = plan.comp.includes(step)
    const first = step === plan.comp[0]
    const respond = answer && at >= (p.heldUntil ?? 0) && !plan.comp.some(slot => Math.abs(slot - step) <= 1)
    const steady = plan.round <= 1 && step % 4 === 0 && at - p.lastAttack >= 1.75 * beat
    if (steady || (plan.round === opening ? planned : first || (planned && !leaveRoom) || respond)) {
      const low=heard.find(e=>e.id===0 && e.age<beat)
      const guitar=partner[0]?.age<beat?partner[0].pitches[0]:90
      const tones = plan.colour.notes
      notes=tones.filter(n=>!low||n!==pc(low.pitches[0])).map((n,i)=>{
        const target=p.voicing?.[i]??(55+i*3)
        const midi=near(Math.max(53,Math.min(65,target)),n)
        return Math.abs(midi-guitar)<4 && midi>=60?midi-12:midi
      }).sort((a,b)=>a-b)
      if (notes.length) {
        p.voicing = notes
        hold = pianoHold(plan, step, at, recent.length >= 2)
        p.heldUntil = at + hold
      }
    }

  }
  if(notes.length){
    if(notes[0]!=='H')p.lastAttack=at
    p.current=plan.chord
  }
  return {notes, hold}
}

const opening = 0
const developing = 2
const minPhraseBars = 3
export const maxPhraseBars = 6

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value))
}


export function openingAccents(length) {
  const pool = range(length - 3).map(i => i + 2)
  const accents = [0]
  const count = pick([2, 3, 4])
  for (const slot of shuffle(pool)) {
    if (accents.every(other => Math.abs(other - slot) >= 2)) accents.push(slot)
    if (accents.length === count) break
  }
  return accents.sort((a,b) => a-b)
}


export function openingComp(player, length) {
  const entrance = pick([0, 1, 2, 3].filter(slot => slot !== player.lastEntrance))
  player.lastEntrance = entrance
  const middle = 4 + Math.floor(Math.random() * (Math.floor(length / 2) - 3))
  const last = Math.floor(length * .66) + Math.floor(Math.random() * (length - Math.floor(length * .66)))
  return [entrance, middle, last]
}

export function learnComp(heard, key, meter, beat, downbeat, random = Math.random) {
  const step = beat / beatsToSteps
  const length = meter * beatsToSteps
  const rhythm = heard.filter(event => event.id === 0 || event.kick)
  const occupied = slot => rhythm.reduce((weight, event) => {
    const offset = ((event.at - downbeat) / step - slot) / length
    return weight + (Math.abs(offset - Math.round(offset)) * length < .8 ? event.accent : 0)
  }, 0)
  const half = Math.floor(meter / 2) * beatsToSteps
  const quietest = options => options.reduce((a, b) => occupied(a) <= occupied(b) ? a : b)
  const slots = [quietest([2, 0, 3]), quietest([half + 2, half, half + 3])]
  const alternatives = [8, 5, 3, 10, 7, 1, 2]
  const voices = heard.filter(event => event.id === 0 || event.id === 3)
  const support = degree => {
    const tones = chord(key, degree).notes
    return voices.reduce((total, event) => total + event.pitches.filter(note => tones.includes(pc(note))).length * event.accent, 0)
  }
  const answer = alternatives.reduce((a,b) => support(a) >= support(b) ? a : b)
  // Keep the first answer grounded in what was played, then allow a
  // predominant–dominant turnaround or a move to the relative major.
  const endings = [[2,7], [5,10], [1,7], [10,3], [0,answer]]
    .filter(([degree]) => degree !== answer)
  const ending = endings.map(pair => ({pair, weight: support(pair[0]) + support(pair[1]) + random()*3}))
    .sort((a,b) => b.weight-a.weight)[0].pair
  return { slots, degrees:[0, answer, ...ending] }
}

export function pianoColour(c, heard, beat, prior, random = Math.random) {
  const root = c.notes[0]
  const options = {
    '': [['(add9)', 2], ['', null]],
    m: [['m(add9)', 2], ['m(add11)', 5], ['m', null]],
    m7: [['m9',2],['m11',5],['m7',null]],
    maj7: [['maj9',2],['maj7(♯11)',6],['maj7',null]],
    '7': [['9',2],['13',9],['7(♭9)',1]],
    'm7♭5': [['m7♭5',null],['m7♭5(11)',5]]
  }[c.quality]
  const melody = heard.filter(e => e.id === 3 && e.age < 2 * beat)
  const rank = ([name, interval]) => {
    let weight = random() * .7 - (prior === name ? .65 : 0)
    if (interval == null) return weight - .32
    const pitch = pc(root + interval)
    for (const e of melody) {
      const d = pc(e.pitches[0] - pitch)
      if (d === 0) weight += e.accent
      if (d === 1 || d === 11) weight -= .65 * e.accent
    }
    return weight
  }
  const [name, interval] = options.map(option => ({option, score:rank(option)}))
    .sort((a,b) => b.score-a.score)[0].option
  const notes = interval == null ? c.notes : [...c.notes, pc(root + interval)]
  return { name, label:noteNames[root]+name, notes }
}

export function planBassRiff(player, plan, random = Math.random) {
  player.riff ??= {
    offbeat: pick([2, 3]),
    variation: pick(range(4)),
    degrees: pick([[0, 1, 2, 3], [0, 2, 1, 0], [0, 2, 3, 1], [0, 3, 1, 4]])
  }
  const { offbeat, variation, degrees } = player.riff
  const { length } = plan.steps
  const middle = Math.floor(plan.meter / 2) * beatsToSteps
  let slots
  if (player.free) {
    slots = shuffle(range(length)).slice(0, pick([1, 2, 3]))
  } else if (plan.shuffle) {
    const endings = [[], [length - 2], [middle + 2, length - 2], [middle + 2, length - 4, length - 2]]
    slots = [0, 2, ...endings[variation]]
  } else {
    const run = [middle + 1, middle + 2, middle + 3]
    const endings = [[middle + 2], [middle + 1, length - 2], [...run, length - 2], [...run, length - 3, length - 2, length - 1]]
    const pattern = plan.round === developing ? Math.max(2, variation) : variation
    // Always voice an offbeat when starting a change so the kit can hear it.
    slots = [0, plan.swing > .04 ? 2 : offbeat, ...endings[pattern]]
  }
  // The riff can move between the kit accents. Give group starts their own space.
  const shared = plan.kicks
  slots = [...new Set([...shared, ...slots.filter(slot =>
    !shared.some(kick => Math.abs(kick - slot) === 1) || plan.round === developing)])].sort((a,b) => a-b)
  const [root, third, fifth, seventh = fifth] = plan.chord.notes
  const lowRoot = near(36, root)
  const intervals = [0, pc(third - root), pc(fifth - root), pc(seventh - root) - 12, 12]
  // Answer a low attack in the upper octave. Leave the downbeat and
  // drum accents low, and keep high notes separated by a lower hit.
  const candidates = slots.filter((slot,i) => i && slot % 4 !== 0 && !shared.includes(slot))
  const lifts = new Set()
  if (candidates.length && (plan.round === developing || random() < .78)) {
    const first = candidates[Math.floor(random() * candidates.length)]
    lifts.add(first)
    const later = candidates.filter(slot => Math.abs(slots.indexOf(slot)-slots.indexOf(first)) > 1)
    if (later.length && plan.round === developing && random() < .58) lifts.add(later[Math.floor(random() * later.length)])
  }
  const riff = []
  slots.forEach((slot, i) => {
    let degree = i === 0 ? degrees[0] : degrees[1 + (i - 1) % 3]
    if (i === slots.length - 1 && plan.round === developing && player.bar % 2 === 1) degree = degree === 1 ? 2 : 1
    if (shared.includes(slot)) degree = slot === 0 ? 0 : 2
    const previous = riff[slots[i-1]]?.note
    let note = lowRoot + intervals[degree]
    if (lifts.has(slot)) {
      note = previous <= 42 ? previous + 12 : lowRoot + 12
    } else if (previous >= lowRoot + 12 && degree === 4) note = lowRoot
    riff[slot] = { note, sixteenth: slots[i + 1] === slot + 1 }
  })
  return riff
}

export function supportedPianoChord(guide, answer, heard, beat) {
  if (!answer || answer.label === guide.label) return guide;
  const melody = heard.filter(event => event.id === 3 && event.age < 2 * beat && event.pitches.length);
  const tones = new Set(melody.map(event => pc(event.pitches[0])));
  if (tones.size < 2) return guide;
  const compatible = event => answer.notes.includes(pc(event.pitches[0])) ||
    (!guide.notes.includes(pc(event.pitches[0])) && event.held < .32 * beat);
  return melody.every(compatible) ? answer : guide;
}

// Leave speculative chords to the piano until the bass has heard their shell.
export function followPianoChord(guide, answer, heard, at, beat, meter) {
  if (!answer || answer.label === guide.label) return guide;
  const span = beat * meter;
  const piano = heard.filter(event => event.id === 1 && event.pitches.length >= 3 && event.age < 4.4 * span);
  const matches = (events, chord) => {
    const pitches = new Set(events.flatMap(event => event.pitches.map(pc)));
    return pitches.has(chord.notes[1]) && pitches.has(chord.notes.at(-1)) &&
      chord.notes.filter(note => pitches.has(note)).length >= 3;
  };
  const sameBar = piano.filter(event => event.at >= at - .78 * span);
  if (matches(sameBar, answer) && !matches(sameBar, guide)) return answer;
  if (guide.quality === 'm' || guide.quality === 'm7') {
    for (const index of [2, 4, 3, 1]) {
      const phrase = piano.filter(event => {
        const offset = event.at - (at - index * span);
        return offset >= -.075 * beat && offset < .94 * span;
      });
      if (phrase.some(event => event.accent > 1.06) && matches(phrase, guide)) return guide;
    }
  }
  return matches(sameBar, answer) ? answer : guide;
}


// Swing runs from 0 (even eighths) to 1 (triplet subdivision).
// The quarter-note boundaries stay fixed as the offbeat moves.
function shuffleOffset(slot) {
  return [0, 1/3, 2/3, 1/3][slot % beatsToSteps]
}

// Measure an instrument's offbeats against the pulse of the bar just heard.
// Remove its small downbeat lag and reject sixteenths outside the eighth window.
function heardSwing(events, start, period) {
  const downbeat = events.find(e => e.at >= start && e.at - start < period * .10 && e.accent > .7)
  if (!downbeat) return null
  const offsets = []
  for (const event of events) {
    const phase = ((event.at - downbeat.at) / period) % 1
    if (phase >= .43 && phase <= .71) offsets.push(clamp((phase - .5) * 6, 0, 1))
  }
  if (!offsets.length) return null
  offsets.sort((a,b) => a-b)
  const middle = Math.floor(offsets.length / 2)
  return (offsets[middle] + offsets[Math.floor((offsets.length - 1) / 2)]) / 2
}

// Group odd meters as 3+2 and 2+2+3. Let a bass pickup return as a kick.
function grooveKicks(meter, recent, beat, at, previousBar) {
  const groups = {3:[0,2], 4:[0,2], 5:[0,3], 6:[0,3], 7:[0,2,4]}
  const slots = groups[meter].map(group => group * beatsToSteps)
  const pickup = recent.some(e => e.id === 0 && e.at >= previousBar &&
    at - e.at > .27 * beat && at - e.at < .65 * beat)
  if (pickup && slots.at(-1) !== (meter - 1) * beatsToSteps) slots.push(meter * beatsToSteps - 2)
  return slots
}

export function phraseComplete(heard, bars, beat) {
  if (bars < minPhraseBars) return false
  const recent = heard.filter(event => event.age < 3 * beat)
  const locked = recent.filter(kick => kick.kick && recent.some(bass =>
    bass.id === 0 && Math.abs(kick.at - bass.at) < .14 * beat)).length
  const replies = recent.filter(event =>
    (event.id === 1 || event.id === 3) && event.age < beat).length
  if (replies === 0 && locked) return true
  if (replies >= 3) return false
  return Math.random() < .18 + .21 * (bars - minPhraseBars) + .15 * Math.min(2, locked)
}

// Each listener gets only audible attacks, newest first. A strong recurring
// accent suggests the bar length. Test several groupings against the attacks
// inside it, retaining a previous reading when the evidence is ambiguous.
const timeVoices = [2, 0, 3, 1]
const minPulseBpm = 68, maxPulseBpm = 148
const pocket = [.012, .023, 0, .017]
function readPulse(events, id, prior, speed) {
  const voice = events.filter(e => e.id === id)
  const marks = voice.filter(e => e.accent > 1.06)
  if (marks.length < 2) return null
  const span = marks[0].at - marks[1].at
  if (span < 1 || span > 8 || marks[0].age > span * 1.25) return null
  const regular = marks.length > 2 && Math.abs(marks[1].at - marks[2].at - span) < .045 * span
  const since = marks[regular ? 2 : 1].at
  const sample = voice.filter(e => e.at >= since && e.at < marks[0].at)
  let best
  for (const meter of meters) {
    const beat = span / meter
    if (beat * speed < 60 / maxPulseBpm || beat * speed > 60 / minPulseBpm) continue
    let score = -.6 * Math.abs(Math.log(beat / prior))
    for (const e of sample) {
      const phase = (e.at - marks[0].at) / beat
      const error = Math.abs(phase - Math.round(phase))
      const quarter = e.accent > .7 && e.accent < .88
      if (quarter || e.drum === 'S') score += error < .10 ? 1 : -1.5
      else if (e.accent < .6) score += error < .10 ? -.42 : .12
      else if (e.accent < 1.06) score += error < .1 ? .17 : 0
    }
    if (!best || score > best.score) best = { meter, beat, score }
  }
  return best && { ...best, id, at: marks[0].at, span, regular }
}

export function localClock(p, heard, at, speed) {
  const natural = 60 / (p.bpm * speed)
  if (!p.bar) return { meter: p.meter, beat: natural, source: null, transitional: false }
  const prior = p.plan?.beat ?? natural
  const rank = timeVoices.indexOf(p.id)
  const pulses = timeVoices.filter(id => id !== p.id).map(id =>
    readPulse(heard, id, p.observed?.[id] ?? prior, p.plan?.speed ?? speed)).filter(Boolean)
  p.observed ??= {}
  for (const v of pulses) p.observed[v.id] = v.beat
  // A live guitarist can establish a new pulse when repeated accents agree with the beats between them.
  const guitar = p.id === 2 && pulses.find(v => v.id === 3 && v.regular && v.score >= 2)
  const lead = guitar || pulses.find(v => timeVoices.indexOf(v.id) < rank &&
    (p.free || v.regular || (v.beat / prior > .76 && v.beat / prior < 1.30)))
  let beat = natural, meter = p.meter
  const close = pulses.filter(v => v.regular && Math.abs(v.span - prior * meter) < .06 * prior * meter)
  if (lead) {
    // Predict a future accent. Use a short or long transition bar to meet
    // it, without cancelling a note or resetting the other players.
    const rate = (p.plan?.speed ?? speed) / speed
    const cycle = lead.span * rate
    const target = lead.at + pocket[p.id] - pocket[lead.id]
    const phase = target + Math.round((at - target) / lead.span) * lead.span
    const error = phase - at
    meter = lead.meter
    p.bpm = clamp(60 / (lead.beat * (p.plan?.speed ?? speed)), minPulseBpm, maxPulseBpm)
    let span = cycle + error
    if (span < cycle * .60) span += cycle
    const transitional = Math.abs(error) > .15 * lead.beat
    const count = transitional ? clamp(Math.round(span / (lead.beat * rate)), 3, 7) : meter
    beat = clamp(span / count, 60 / (152 * speed), 60 / (66 * speed))
    p.meter = meter
    p.free = false
    return { meter: count, beat, source: lead.id, transitional }
  }
  // With no stronger reference, keep time but yield slightly to partners
  // whose repeated accents are already close to this player's pulse.
  if (close.length && p.bar >= 3) {
    const offsets = close.map(v => {
      const origin = v.at + pocket[p.id] - pocket[v.id]
      return origin + Math.round((at - origin) / v.span) * v.span - at
    })
    const average = xs => xs.reduce((a,b) => a + b, 0) / xs.length
    const period = average(close.map(v => v.span / meter))
    const tug = clamp(.08 * (period - prior) + .06 * average(offsets) / meter, -.0015, .0015)
    beat = natural + tug
    p.bpm = clamp(60 / (beat * speed), 72, 138)
  }
  p.free = p.bar < (p.id === 2 ? 1 : 3)
  return { meter, beat, source: close[0]?.id ?? null, transitional: false }
}

// Learn the rhythm of the partner's last phrase relative to its own accent.
// Missing attacks do not turn into an invisible shared kick track.
export function heardAccents(heard, id, meter, beat, at) {
  const voice = heard.filter(e => e.id === id)
  const origin = voice.find(e => e.accent > 1.06 && at - e.at > beat * .55)
  if (!origin || at - origin.at > beat * (meter + 1)) return []
  const slots = new Set()
  for (const e of voice) {
    if (e.at < origin.at) break
    if (id === 2 ? !e.kick : e.accent < .72) continue
    const phase = (e.at - origin.at) / beat
    const slot = Math.round(phase * beatsToSteps)
    if (slot >= 0 && slot < meter * beatsToSteps) slots.add(slot)
  }
  return [...slots].sort((a,b) => a-b)
}

export function drumPattern(heard, meter, beat, at) {
  const base = grooveKicks(meter, heard, beat, at, at - beat * meter)
  const bass = heardAccents(heard, 0, meter, beat, at)
  // Answer a repeated syncopation even when it had a soft attack.
  const phrase = heard.filter(e => e.id === 0)
  const first = phrase.find(e => e.accent > 1.06)
  if (first) {
    const echo = phrase.find(e => e.at > first.at && e.at - first.at > beat &&
      predicts(phrase, e.at + beat * meter, beat / 4, meter * beatsToSteps))
    if (echo) bass.push(Math.round((echo.at - first.at) / beat * 4))
  }
  const extra = bass.find(slot => slot > 0 && slot < meter * beatsToSteps && slot % 4 !== 0 &&
    !base.some(k => Math.abs(k - slot) < 2))
  if (extra != null) base.push(extra)
  return base.sort((a,b) => a-b)
}


export function hearSwing(p, heard, at) {
  if (!p.plan) return
  const { downbeat, beat } = p.plan
  const bar = heard.filter(e => e.at >= downbeat - .08 * beat && e.at < at)
  const measure = id => {
    const voice = bar.filter(e => e.id === id)
    const first = voice.find(e => e.accent > 1.06 && Math.abs(e.at - downbeat) < .15 * beat)
    return first ? heardSwing(voice, first.at, beat) : null
  }
  const bass = measure(0), kit = measure(2)
  if (p.id === 0) {
    const melody = bar.filter(e => e.id === 1 || e.id === 3)
    const flurry = melody.filter((e,i) => i && e.id === melody[i-1].id &&
      melody[i-1].at - e.at < beat * .32).length >= 2
    if (p.feelBars > 0) p.feelBars--
    else if (p.feelTarget > 0) {
      if (Math.random() < (flurry ? .78 : .34)) {
        p.feelTarget = 0
        p.feelBars = 2
      }
    } else if (bar.some(e => e.drum === 'S') && Math.random() < (flurry ? .12 : .36)) {
      p.feelTarget = .8 + .2 * Math.random()
      p.feelBars = pick([3,4])
    }
    const pull = kit == null ? 0 : .12 * (kit - p.swing)
    p.swing = clamp(p.swing + clamp(.6 * (p.feelTarget - p.swing) + pull, -.24, .24), 0, 1)
  } else {
    const observed = p.id === 2 ? bass : bass == null ? kit : kit == null ? bass : .65 * bass + .35 * kit
    if (observed == null) p.swing *= .85
    else p.swing += (p.id === 2 ? .86 : .78) * (observed - p.swing)
  }
  if (p.swing < .04) p.swing = 0
}

// Count one attack per instrument, including a piano chord as one event.
// Compare the latest bar against this take's own density, in attacks per beat.
export function nextCymbal(player, heard, beat, meter) {
  if (!player.cymbal) {
    player.density = []
    player.cymbal = 'H'
    return player.cymbal
  }
  const previous = player.plan
  const beats = previous?.meter ?? meter
  const span = (previous?.beat ?? beat) * beats
  const events = heard.filter(e => e.age >= 0 && e.age < span && e.id !== 2)
  const density = events.length / beats
  const parts = new Set(events.map(e => e.id)).size
  const memory = player.density
  const baseline = memory.length ? memory.reduce((sum,n) => sum+n,0) / memory.length : density
  // Separate thresholds leave the current surface in place for small changes.
  const margin = Math.max(1.5 / beats, .11 * baseline)
  if (parts < 2 || density < 1.4 || density <= baseline - margin) player.cymbal = 'H'
  else if (density >= baseline + margin || (!memory.length && density >= 3.6)) player.cymbal = 'R'
  memory.push(density)
  if (memory.length > 4) memory.shift()
  return player.cymbal
}
export const isCymbal = n => n === 'H' || n === 'R'