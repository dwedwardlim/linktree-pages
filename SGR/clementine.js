/* Melody transcribed from the supplied upper voice and guitar TAB. */
(function () {
    'use strict';
    const pitches = {
        D3: [50, '레 (D)', 4, 0, -1], 'F#3': [54, '파♯ (F♯)', 4, 4, 1],
        G3: [55, '솔 (G)', 3, 0, 2], A3: [57, '라 (A)', 3, 2, 3],
        B3: [59, '시 (B)', 2, 0, 4], C4: [60, '도 (C)', 2, 1, 5], D4: [62, '레 (높은 D)', 2, 3, 6]
    };
    const raw = [
        [['G3', .75], ['G3', .25]],
        [['G3', 1], ['D3', 1], ['B3', .75], ['B3', .25]],
        [['B3', 1], ['G3', 1], ['G3', .75], ['B3', .25]],
        [['D4', 1], ['D4', 1], ['C4', .75], ['B3', .25]],
        [['A3', 2], ['A3', .75], ['B3', .25]],
        [['C4', 1], ['C4', 1], ['B3', .75], ['A3', .25]],
        [['B3', 1], ['G3', 1], ['G3', .75], ['B3', .25]],
        [['A3', 1], ['D3', 1], ['F#3', .75], ['A3', .25]],
        [['G3', 2], ['G3', .75], ['G3', .25]],
        [['G3', 1], ['D3', 1], ['B3', .75], ['B3', .25]],
        [['B3', 1], ['G3', 1], ['G3', .75], ['B3', .25]],
        [['D4', 1], ['D4', 1], ['C4', .75], ['B3', .25]],
        [['A3', 2], ['A3', .75], ['B3', .25]],
        [['C4', 1], ['C4', 1], ['B3', .75], ['A3', .25]],
        [['B3', 1], ['G3', 1], ['G3', .75], ['B3', .25]],
        [['A3', 1], ['D3', 1], ['F#3', .75], ['A3', .25]],
        [['G3', 2], [null, 1]]
    ];
    const sections = Array.from({ length: 4 }, (_, section) => {
        const first = section * 4 + 1, last = first + 3;
        let beat = 0, index = 0;
        const events = [];
        const append = (sourceMeasure, sourceIndex, pickup = false) => {
                const [pitch, beats] = raw[sourceMeasure][sourceIndex];
                const measure = pickup ? first : sourceMeasure;
                const p = pitches[pitch];
                events.push(p ? { pitch, beats, beat, measure, pickup, sourceId: `${sourceMeasure}:${sourceIndex}`, index: index++, name: p[1],
                    freq: 440 * 2 ** ((p[0] - 69) / 12), string: p[2], fret: p[3], step: p[4] } :
                    { rest: true, beats, beat, measure });
                beat += beats;
        };
        const pickupMeasure = first - 1;
        for (let i = raw[pickupMeasure].length - 2; i < raw[pickupMeasure].length; i++) append(pickupMeasure, i, true);
        for (let measure = first; measure <= last; measure++) {
            raw[measure].forEach((_, i) => {
                // The last beat belongs to the next phrase's pickup. Keep the final written rest.
                if (measure !== last || i === 0 || section === 3) append(measure, i);
            });
        }
        return { first, last, events, notes: events.filter(n => !n.rest), beats: beat };
    });

    const defaultSong = {id:'clementine',title:'클레멘타인',meter:3,tempo:88,key:'G',sections,
        attribution:'제공 악보의 위 성부 · 편곡 WoojeongPark (박우정)'};

    const starPitches = { ...pitches, C3:[48, '도 (C)', 5, 3, -2], E3:[52, '미 (E)', 4, 2, 0], F3:[53, '파 (F)', 4, 3, 1] };
    const starPhrase = ['C3 C3 G3 G3', 'A3 A3 G3', 'F3 F3 E3 E3', 'D3 D3 C3'];
    const starMiddle = ['G3 G3 F3 F3', 'E3 E3 D3'];
    const littleStar = {
        id: 'little-star', title: '작은별', meter: 4, tempo: 96, key: 'C',
        sections: [starPhrase, [...starMiddle, ...starMiddle], starPhrase].map((bars, part) => {
            const first = part * 4 + 1;
            let beat = 0;
            const notes = [];
            bars.forEach((bar, i) => {
                const notesInBar = bar.split(' ');
                notesInBar.forEach((pitch, j) => {
                    const [midi, name, string, fret, step] = starPitches[pitch];
                    const beats = notesInBar.length === 3 && j === 2 ? 2 : 1;
                    notes.push({ pitch, name, string, fret, step, beat, beats, measure: first + i,
                        index: notes.length, freq: 440 * 2 ** ((midi - 69) / 12) });
                    beat += beats;
                });
            });
            return { first, last: first + 3, notes, events: notes, beats: beat };
        })
    };

    function scoreSVG(section, start, target, done, demo, song) {
        const end = Math.min(start + 1, section.last);
        const label = `${start === end ? start : `${start}–${end}`}마디 오선보와 TAB`;
        const keyWidth = song.key === 'G' ? 88 : 71;
        let cursor = keyWidth;
        const measures = [];
        for (let number = start; number <= end; number++) {
            const events = section.events.filter(n => n.measure === number);
            const spacing = Math.max(38, 138 / Math.max(1, events.length));
            const positions = events.map((_, i) => cursor + spacing * (i + .5));
            cursor += spacing * events.length;
            measures.push({ number, events, positions, end: cursor });
        }
        const right = Math.round(cursor);
        const width = right + 12;
        const descriptions = measures.flatMap(m => m.events.map(n => n.rest ? '쉼표' : `${n.name}, ${n.string}번줄 ${n.fret}프렛`));
        let svg = `<svg viewBox="0 0 ${width} 174" style="--score-width:${Math.round(width * .86)}px" role="img" aria-label="${label}"><title>${label}</title><desc>${[song.attribution, ...descriptions].filter(Boolean).join(' · ')}</desc>`;
        for (const { events, positions } of measures) {
            const index = events.findIndex(n => !n.rest && n.index === target);
            if (index >= 0) svg += `<rect x="${positions[index] - 16}" y="25" width="34" height="142" rx="8" class="note-highlight"/>`;
        }
        for (let i = 0; i < 5; i++) svg += `<path d="M12 ${40 + i * 10}H${right}" class="staff-line"/>`;
        for (let i = 0; i < 6; i++) svg += `<path d="M${keyWidth} ${112 + i * 10}H${right}" class="tab-line"/>`;
        const timeX = keyWidth - 14;
        svg += `<text x="16" y="79" class="clef">𝄞</text>${song.key === 'G' ? '<text x="50" y="49" class="key-sharp">♯</text>' : ''}<text x="${timeX}" y="55" class="time-signature">${song.meter}</text><text x="${timeX}" y="76" class="time-signature">4</text><text x="16" y="137" class="tab-label">TAB</text>`;
        for (const measure of measures) {
            svg += `<g id="clem-measure-${measure.number}">${measureNotes(measure.events, measure.positions, target, done, demo)}</g>`;
            svg += `<path d="M${measure.end} 40V80M${measure.end} 112V162" class="staff-line"/>`;
        }
        return svg + '</svg>';
    }

    function measureNotes(events, positions, target, done, demo) {
        let svg = '';
        if (events[0]?.pickup) {
            const firstFull = events.findIndex(n => !n.pickup);
            const barX = (positions[firstFull - 1] + positions[firstFull]) / 2;
            svg += `<path d="M${barX} 40V80M${barX} 112V162" class="staff-line pickup-boundary"/>`;
        }
        events.forEach((n, i) => {
            const x = positions[i], y = n.rest ? 60 : 80 - n.step * 5;
            const state = !n.rest && n.index === target ? 'current' : !demo && !n.rest && n.index < done ? 'done' : '';
            svg += `<g${n.rest ? '' : ` id="clem-score-note-${n.index}"`} class="score-note ${state}">`;
            if (n.rest) svg += `<text x="${x - 6}" y="77" class="rest-symbol">${n.beats === .5 ? '𝄾' : '𝄽'}</text>`;
            else {
                if (n.step <= -2) for (let ledger = -2; ledger >= n.step; ledger -= 2)
                    svg += `<path d="M${x - 11} ${80 - ledger * 5}H${x + 11}" class="staff-line ledger-line"/>`;
                if (n.accidental) svg += `<text x="${x - 21}" y="${y + 7}" class="note-accidental">${n.accidental}</text>`;
                const whole = n.beats >= 4;
                svg += `<ellipse cx="${x}" cy="${y}" rx="${whole ? 8 : 6.5}" ry="4.3" transform="rotate(${whole ? 0 : -18} ${x} ${y})" class="note-head ${whole ? 'whole-note' : n.beats >= 2 ? 'half-note' : ''}"/>`;
                if (!whole) svg += `<path d="M${x + 6} ${y}V30" class="note-stem"/>`;
                if ([.75,1.5,3].includes(n.beats)) svg += `<circle cx="${x + 13}" cy="${y - (n.step % 2 === 0 ? 5 : 0)}" r="2" class="note-dot"/>`;
                const canBeam = (a,b) => a && b && !a.rest && !b.rest && a.beats < 1 && b.beats < 1 &&
                    Math.floor(a.measureBeat ?? a.beat) === Math.floor(b.measureBeat ?? b.beat);
                const startsBeam = canBeam(n,events[i + 1]), endsBeam = canBeam(events[i - 1],n);
                if (startsBeam) {
                    const end = positions[i + 1] + 6;
                    svg += `<path d="M${x + 6} 30H${end}${events[i+1].beats === .25 ? `M${end - 13} 36H${end}` : ''}" class="note-beam"/>`;
                } else if (n.beats < 1 && !endsBeam) {
                    svg += `<path d="M${x+6} 30q15 7 6 20q5-11-6-13" class="note-flag"/>`;
                }
                const tabY = 112 + (n.string - 1) * 10;
                svg += `<rect x="${x - 9}" y="${tabY - 8}" width="19" height="16" class="tab-mask"/><text x="${x}" y="${tabY + 5}" class="tab-number">${n.fret}</text>`;
            }
            svg += '</g>';
        });
        return svg;
    }

    function neckSVG(note) {
        const position = note ? ` data-current-string="${note.string}" data-current-fret="${note.fret}"` : '';
        let svg = `<svg viewBox="0 0 440 140" role="img" aria-label="${note ? `${note.name}, ${note.string}번줄 ${note.fret}프렛` : '기타 넥'}"${position}><title>1번줄이 위, 6번줄이 아래인 기타 넥. 0은 개방현입니다.</title>`;
        svg += '<rect x="85" y="12" width="336" height="103" rx="5" fill="#774e36"/><path d="M85 17H421M85 110H421" stroke="#a57b52" stroke-width="2"/>';
        for (let fret = 1; fret <= 4; fret++) {
            const x = 85 + fret * 80;
            svg += `<path d="M${x} 12V115" stroke="#d6d3d1" stroke-width="4"/><text x="${x - 40}" y="133" text-anchor="middle" class="neck-label">${fret}</text>`;
        }
        svg += '<rect x="81" y="12" width="9" height="103" rx="2" fill="#fff4d6"/>';
        for (let string = 1; string <= 6; string++) {
            const y = 25 + (string - 1) * 15;
            svg += `<text x="22" y="${y + 5}" text-anchor="middle" class="neck-label">${string}</text><path d="M48 ${y}H421" stroke="${note?.string === string ? '#fb7185' : '#e7e5e4'}" stroke-width="${note?.string === string ? 2.4 : .6 + string * .22}"/>`;
        }
        if (note) {
            const x = note.fret === 0 ? 64 : 85 + (note.fret - .5) * 80, y = 25 + (note.string - 1) * 15;
            svg += `<circle cx="${x}" cy="${y}" r="9" class="neck-position${note.fret === 0 ? ' open-position' : ''}"/>`;
            if (note.fret === 0) svg += `<text x="${x}" y="${y + 4}" text-anchor="middle" class="neck-open-zero">0</text>`;
        }
        return svg + '</svg>';
    }

    const fingerNames = ['', '검지', '중지', '약지', '새끼손가락'];
    function handSVG(finger) {
        const handShape = 'M30 59 18 49Q12 44 9 49Q6 53 11 59L26 76Q33 84 48 84H58Q75 84 77 62V37A6 6 0 0 0 65 37V49 22A6 6 0 0 0 53 22V46 15A6 6 0 0 0 41 15V45 23A6 6 0 0 0 29 23V59Z';
        const fingers = [[35, 23], [47, 15], [59, 22], [71, 37]];
        return `<svg viewBox="0 0 87 92" focusable="false" data-finger="${finger}"><path d="${handShape}" class="hand-palm"/>${fingers.map(([x,y], index) =>
            `<g class="hand-finger${finger === index + 1 ? ' active' : ''}"><circle cx="${x}" cy="${y + 3}" r="5.2"/><text x="${x}" y="${y + 6}">${index + 1}</text></g>`).join('')}</svg>`;
    }

    function guitarBuffer(context, frequency, duration) {
        const length = Math.ceil(Math.min(duration * .94, 2.4) * context.sampleRate);
        const buffer = context.createBuffer(1, length, context.sampleRate), samples = buffer.getChannelData(0);
        // A short pluck with independently decaying string harmonics. No samples or network needed.
        for (let i = 0; i < length; i++) {
            const t = i / context.sampleRate;
            let value = 0;
            for (let h = 1; h <= 9; h++) value += Math.sin(2 * Math.PI * frequency * h * t) * Math.exp(-t * (2.7 + h * .65)) / h ** 1.45;
            samples[i] = value * .27 * Math.min(1, t / .004) * Math.min(1, (length - i) / (context.sampleRate * .03));
        }
        return buffer;
    }

    function createLesson(hooks) {
        const el = id => document.getElementById(id);
        let song = defaultSong, sections = song.sections;
        let sectionIndex = 0, noteIndex = 0, phase = 'idle', canRepeat = false;
        let generation = 0, context = null, sources = [], frame = null, resumeTimer = null, cancelResume = null;
        let stableSince = null, quietSince = null, previousFreq = null, fresh = true;
        let acceptedSensitivity = 0;
        let scoreStart = null, totalNotes = 0;
        const songProgress = new Map();
        let completed = new Set();
        songProgress.set(song.id, completed);
        const section = () => sections[sectionIndex];
        function notesPlayed() {
            const finished = [...completed].reduce((sum, i) => sum + sections[i].notes.length, 0);
            return finished + (completed.has(sectionIndex) ? 0 : noteIndex);
        }
        function updateProgress() {
            const played = notesPlayed();
            const percent = played === totalNotes ? 100 : Math.min(99, Math.round(100 * played / totalNotes));
            const tag = el('progress-tag');
            tag.innerText = `${percent}%`;
            tag.setAttribute('role', 'progressbar');
            tag.setAttribute('aria-label', '곡 전체 진행률');
            tag.setAttribute('aria-valuenow', String(percent));
        }
        function clearGate() { stableSince = quietSince = previousFreq = null; fresh = true; acceptedSensitivity = 0; }
        function cancelAudio() {
            generation++;
            if (frame !== null) cancelAnimationFrame(frame);
            if (resumeTimer !== null) clearTimeout(resumeTimer);
            if (cancelResume) cancelResume();
            frame = resumeTimer = cancelResume = null;
            for (const source of sources) { try { source.stop(); source.disconnect(); } catch (_) {} }
            sources = [];
            const old = context; context = null;
            if (old && old.state !== 'closed') old.close().catch(() => {});
        }
        function focusScore(score, target) {
            const note = target >= 0 ? el(`clem-score-note-${target}`) : null;
            if (!note?.getBoundingClientRect || score.clientWidth >= score.scrollWidth) return;
            const view = score.getBoundingClientRect(), bounds = note.getBoundingClientRect();
            if (bounds.left < view.left + 12) score.scrollLeft -= view.left + 12 - bounds.left;
            else if (bounds.right > view.right - 12) score.scrollLeft += bounds.right - view.right + 12;
        }
        function render(target = noteIndex, demo = false, restMeasure = null) {
            const s = section();
            const current = s.notes[target];
            const measure = current?.measure ?? restMeasure ?? (phase === 'complete' ? s.last : scoreStart ?? s.first);
            const first = measure < s.first + 2 ? s.first : s.first + 2;
            const score = el('clementine-score');
            score.innerHTML = scoreSVG(s, first, target, noteIndex, demo, song);
            if (first !== scoreStart) score.scrollLeft = 0;
            scoreStart = first;
            focusScore(score, target);
            updateProgress();
            el('clem-demo-btn').disabled = false;
            el('clem-demo-btn').innerText = phase === 'demo' ? '↻ 시범 다시 듣기' : '▶ 시범 듣기';
            el('clem-stop-btn').hidden = phase !== 'demo';
            el('clem-reset-btn').hidden = phase === 'demo' || !canRepeat;
            el('clem-next-btn').hidden = phase !== 'complete';
            el('clem-next-btn').innerText = completed.size === sections.length ? '처음부터 다시' : '다음 구간 →';
            const finger = current?.fret ?? 0;
            el('clem-hand').innerHTML = handSVG(finger);
            el('clem-neck').innerHTML = neckSVG(current);
            el('clem-neck-caption').innerText = phase === 'complete' ? '구간 완료! 참 잘했어요 🎉' : current ?
                `${current.name} · ${current.string}번줄 ${finger === 0 ? '개방현 (누르지 않아요)' : `${finger}프렛 · ${fingerNames[finger]}`}` :
                restMeasure !== null ? '쉼표 · 잠깐 쉬어요' : '멜로디를 듣고 있어요 🎵';
        }
        function decorateTarget() {
            el('note-display').innerText = song.title;
            el('clementine-panel').setAttribute('aria-label',`${song.title} 멜로디 연습`);
            el('start-listen-btn').disabled = phase === 'complete';
            el('start-listen-btn').style.display = phase === 'complete' ? 'none' : 'block';
            el('start-listen-btn').innerText = '🎧 따라 치기 시작';
            el('mic-reconnect-btn').disabled = phase !== 'ready' && phase !== 'practice';
            if (phase === 'complete') {
                hooks.feedback(completed.size === sections.length ? `${song.title} 끝까지 완성했어요! 🎉` : '이 구간을 모두 연주했어요! 🎉', 'status-success');
            } else hooks.feedback(phase === 'idle' ? '시범을 듣거나 악보를 보고 바로 연주해요.' : phase === 'demo' ?
                '기타 시범을 듣고 있어요.' : phase === 'ready' ? '준비되면 따라 치기를 시작하세요.' :
                '표시된 음을 천천히 연주해요.', phase === 'practice' ? 'status-listen' : 'status-wait');
            render();
        }
        function selectSection(index) {
            if (!Number.isInteger(index) || index < 0 || index >= sections.length) return;
            cancelAudio(); hooks.stopInput();
            sectionIndex = index; noteIndex = 0; scoreStart = null; phase = 'idle'; canRepeat = false;
            clearGate(); hooks.selectNotes(section().notes); hooks.prepareTarget(0, false);
        }
        function prepareListening() {
            if (phase === 'complete') return false;
            if (phase === 'demo') {
                cancelAudio(); phase = 'ready'; decorateTarget();
            }
            return true;
        }
        function listeningStarted() {
            phase = 'practice'; canRepeat = true; stableSince = quietSince = null;
            el('mic-reconnect-btn').disabled = false;
            render();
        }
        function suspend() {
            cancelAudio();
            if (phase === 'demo') phase = 'idle';
            if (phase === 'practice') phase = 'ready';
            decorateTarget();
        }
        async function playDemo() {
            cancelAudio(); hooks.stopInput();
            const token = generation;
            noteIndex = 0; canRepeat = false; phase = 'demo'; clearGate(); scoreStart = null;
            hooks.prepareTarget(0, false);
            let ctx;
            try {
                const Audio = window.AudioContext || window.webkitAudioContext;
                if (!Audio) throw new Error('audio-unavailable');
                ctx = new Audio(); context = ctx;
                const resume = ctx.resume(); // Keep resume in the originating button gesture on WebKit.
                await Promise.race([resume, new Promise((_, reject) => {
                    resumeTimer = setTimeout(() => reject(new Error('audio-timeout')), 4000);
                    cancelResume = () => reject(new Error('demo-cancelled'));
                })]);
                if (token !== generation) return false;
                clearTimeout(resumeTimer);
                resumeTimer = cancelResume = null;
                if (document.hidden) return false;
                if (ctx.state !== 'running') throw new Error('audio-suspended');
                const s = section(), seconds = 60 / song.tempo;
                const cache = new Map();
                const buffers = s.notes.map(n => {
                    const key = `${n.pitch}:${n.beats}`;
                    if (!cache.has(key)) cache.set(key, guitarBuffer(ctx, n.freq, n.beats * seconds));
                    return cache.get(key);
                });
                const start = ctx.currentTime + .12;
                for (const [i, n] of s.notes.entries()) {
                    const source = ctx.createBufferSource();
                    source.buffer = buffers[i];
                    source.connect(ctx.destination); source.start(start + n.beat * seconds); sources.push(source);
                }
                ctx.addEventListener('statechange', () => {
                    if (token === generation && phase === 'demo' && ctx.state !== 'running') {
                        suspend(); hooks.feedback('소리가 멈췄어요. 시범 듣기를 다시 눌러주세요.', 'status-wait');
                    }
                });
                let highlighted = -2, highlightedRest = false;
                const update = () => {
                    if (token !== generation) return;
                    const elapsed = (ctx.currentTime - start) / seconds;
                    if (elapsed >= s.beats + .15) {
                        cancelAudio(); canRepeat = true; phase = 'ready'; hooks.prepareTarget(0, false);
                        return;
                    }
                    const event = s.events.find(n => elapsed >= n.beat && elapsed < n.beat + n.beats);
                    const next = event && !event.rest ? event.index : -1;
                    const rest = Boolean(event?.rest);
                    if (next !== highlighted || rest !== highlightedRest) {
                        highlighted = next; highlightedRest = rest; render(next, true, rest ? event.measure : null);
                    }
                    frame = requestAnimationFrame(update);
                };
                update(); return true;
            } catch (_) {
                if (token !== generation) return false;
                cancelAudio(); phase = 'idle'; decorateTarget();
                hooks.feedback('시범 소리를 시작하지 못했어요. 다시 눌러주세요.', 'status-wait');
                return false;
            }
        }
        function acceptPitch(pitch, rms, now, releasePitch = pitch) {
            if (phase !== 'practice' || !hooks.isListening()) return;
            const note = section().notes[noteIndex];
            const quiet = releasePitch < 0 || rms < .003 / Math.max(hooks.sensitivity(), acceptedSensitivity);
            if (quiet) {
                stableSince = null;
                if (quietSince === null) quietSince = now;
                if (now - quietSince >= 80) { fresh = true; acceptedSensitivity = 0; }
                return;
            }
            quietSince = null;
            const matches = Number.isFinite(pitch) && Math.abs(pitch - note.freq) < 4;
            // A changed pitch is a new melody note. Equal consecutive notes require a fresh quiet gap.
            if (!fresh && previousFreq !== null && Math.abs(note.freq - previousFreq) > 4 && matches) fresh = true;
            if (!fresh || !matches) { stableSince = null; return; }
            if (stableSince === null) stableSince = now;
            if (now - stableSince < 90) return;
            previousFreq = note.freq; fresh = false; acceptedSensitivity = hooks.sensitivity(); stableSince = null; noteIndex++;
            hooks.noteAccepted(notesPlayed(), totalNotes);
            if (noteIndex === section().notes.length) {
                phase = 'complete'; completed.add(sectionIndex); hooks.stopInput(); render(-1);
                el('start-listen-btn').style.display = 'none'; el('mic-reconnect-btn').disabled = true;
                hooks.feedback(completed.size === sections.length ? `${song.title} 끝까지 완성했어요! 🎉` : '이 구간을 모두 연주했어요! 🎉', 'status-success');
            } else {
                hooks.prepareTarget(noteIndex, true);
                hooks.feedback(section().notes[noteIndex].freq === previousFreq ?
                    '같은 음은 울림을 멈춘 뒤 다시 튕겨요.' : '좋아요! 다음 음을 연주해요.', 'status-listen');
            }
        }
        function repeat() {
            cancelAudio(); hooks.stopInput(); noteIndex = 0; clearGate(); phase = canRepeat ? 'ready' : 'idle';
            hooks.prepareTarget(0, false);
        }
        function enter(nextSong = defaultSong) {
            cancelAudio(); song = nextSong; sections = song.sections;
            totalNotes = sections.reduce((sum, part) => sum + part.notes.length, 0);
            if (!songProgress.has(song.id)) songProgress.set(song.id, new Set());
            completed = songProgress.get(song.id);
            const next = sections.findIndex((_, index) => !completed.has(index));
            if (next !== -1) selectSection(next);
            else {
                sectionIndex = sections.length - 1; scoreStart = null; phase = 'complete'; canRepeat = false;
                noteIndex = section().notes.length;
                clearGate(); hooks.selectNotes(section().notes); hooks.prepareTarget(0, false);
            }
        }
        el('clem-demo-btn').addEventListener('click', playDemo);
        el('clem-stop-btn').addEventListener('click', suspend);
        el('clem-reset-btn').addEventListener('click', repeat);
        el('clem-next-btn').addEventListener('click', () => {
            if (completed.size === sections.length) { completed.clear(); hooks.resetSongEffects(); selectSection(0); return; }
            for (let step = 1; step <= sections.length; step++) {
                const next = (sectionIndex + step) % sections.length;
                if (!completed.has(next)) { selectSection(next); return; }
            }
        });
        return { enter, selectSection, playDemo, repeat, prepareListening, listeningStarted,
            decorateTarget, acceptPitch, stop: cancelAudio, suspend,
            get phase() { return phase; }, get sectionIndex() { return sectionIndex; },
            get releaseSensitivity() { return Math.max(hooks.sensitivity(), acceptedSensitivity); } };
    }
    window.Clementine = { sections, littleStar, createLesson };
})();
