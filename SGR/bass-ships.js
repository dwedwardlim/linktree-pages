(function () {
    'use strict';

    const fleetSizes = { easy: 15, normal: 20, hard: 25 };
    const launchWindow = 36000;
    const travelTime = 9000;
    const maxPitchError = 38;

    function createGame(notes, finishRound) {
        const difficulty = document.getElementById('ship-difficulty');
        const score = document.getElementById('ship-score');
        const missedOutput = document.getElementById('ship-missed');
        const field = document.getElementById('ship-sea');
        const targets = document.getElementById('ship-targets');
        const effects = document.getElementById('ship-effects');
        const repertoire = notes.map(note => {
            const [name, string] = note.name.split(' - ');
            return { pitch: note.freq, label: `${string.replace('번줄', '번 줄')} ${name.replace('높은 ', '').split('/')[0].replace('#', '♯')}` };
        });
        let fleet, pool, hits, missed, launched, elapsed, nextLaunch, interval, fleetSize;
        let phase = 'ready', lastFrame, lastPitch, heldPitch, heldSensitivity, quietSince, playedNote, stableSince;

        function showScore() {
            score.innerText = `${hits} / ${fleetSize}`;
            missedOutput.innerText = String(missed);
        }

        function clearField() {
            targets.replaceChildren();
            effects.replaceChildren();
            fleet = [];
        }

        function reset() {
            clearField();
            pool = [...repertoire];
            hits = missed = launched = elapsed = nextLaunch = 0;
            fleetSize = fleetSizes[difficulty.value] ?? fleetSizes.normal;
            phase = 'ready';
            difficulty.disabled = false;
            lastPitch = heldPitch = quietSince = playedNote = stableSince = null;
            showScore();
        }

        function launch() {
            const free = note => note.pitch !== lastPitch && !fleet.some(ship => ship.pitch === note.pitch);
            const unused = pool.filter(free);
            const available = unused.length ? unused : repertoire.filter(free);
            const note = available[Math.floor(Math.random() * available.length)];
            if (unused.length) pool.splice(pool.indexOf(note), 1);
            lastPitch = note.pitch;

            const ship = document.createElement('div');
            ship.className = 'ship-target';
            const lane = launched % 3;
            ship.setAttribute('data-lane', String(lane));
            ship.setAttribute('aria-label', note.label);
            const label = document.createElement('span');
            label.innerText = note.label;
            ship.appendChild(label);
            const x = (lane + .5) / 3;
            ship.style.left = `${x * 100}%`;
            targets.appendChild(ship);
            fleet.push({ pitch: note.pitch, x, launchedAt: elapsed, node: ship, offset: 0 });
            launched++;
        }

        function start(now) {
            if (phase === 'over') reset();
            if (phase === 'ready') {
                interval = launchWindow / (fleetSize - 1);
                launch();
                nextLaunch = interval;
            }
            phase = 'playing';
            difficulty.disabled = true;
            lastFrame = now;
        }

        function pause() {
            if (phase !== 'playing') return;
            phase = 'paused';
            stableSince = playedNote = quietSince = null;
        }

        function removeShip(ship) {
            ship.node.remove();
            fleet.splice(fleet.indexOf(ship), 1);
        }

        function finishIfResolved() {
            if (launched < fleetSize || fleet.length) return;
            phase = 'over';
            difficulty.disabled = false;
            finishRound(hits, missed);
        }

        function fireWave(ship) {
            const width = field.clientWidth;
            const height = field.clientHeight;
            const origin = height - 17;
            const dx = (ship.x - .5) * width;
            const dy = ship.offset + ship.node.offsetHeight / 2 - origin;
            const wave = document.createElement('div');
            wave.className = 'ship-wave';
            wave.setAttribute('aria-hidden', 'true');
            wave.style.top = `${origin}px`;
            wave.style.width = `${Math.hypot(dx, dy)}px`;
            wave.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
            wave.addEventListener('animationend', event => {
                if (event.animationName === 'ship-wave-fade') wave.remove();
            });
            effects.appendChild(wave);
        }

        function acceptPitch(pitch, rms, now, sensitivity) {
            if (!Number.isFinite(pitch) || pitch <= 0) {
                stableSince = playedNote = null;
                // Lowering sensitivity does not release a sustained note.
                if (heldPitch !== null && rms < .01 / Math.max(sensitivity, heldSensitivity)) {
                    quietSince ??= now;
                    if (now - quietSince >= 85) heldPitch = null;
                } else quietSince = null;
                return;
            }
            quietSince = null;
            const measuredNote = 69 + 12 * Math.log2(pitch / 440);
            const note = Math.round(measuredNote);
            if (Math.abs(100 * (measuredNote - note)) > maxPitchError) {
                stableSince = playedNote = null;
                return;
            }
            if (playedNote !== note) {
                playedNote = note;
                stableSince = now;
            }
            if (now - stableSince < 75 || note === heldPitch) return;

            heldPitch = note;
            heldSensitivity = sensitivity;
            const ship = fleet.find(target => Math.abs(1200 * Math.log2(pitch / target.pitch)) <= maxPitchError);
            if (!ship) return;
            fireWave(ship);
            removeShip(ship);
            hits++;
            showScore();
            finishIfResolved();
        }

        function update(now, pitch, rms, sensitivity) {
            if (phase !== 'playing') return;
            elapsed += Math.min(100, Math.max(0, now - lastFrame));
            lastFrame = now;
            const height = field.clientHeight;
            for (const ship of [...fleet]) {
                const progress = (elapsed - ship.launchedAt) / travelTime;
                if (progress >= 1) {
                    removeShip(ship);
                    missed++;
                    showScore();
                    finishIfResolved();
                    if (phase === 'over') return;
                } else {
                    ship.offset = progress * Math.max(0, height - ship.node.offsetHeight - 38);
                    ship.node.style.transform = `translate(-50%, ${ship.offset}px)`;
                }
            }
            if (elapsed >= nextLaunch && launched < fleetSize) {
                launch();
                nextLaunch = launched * interval;
            }
            acceptPitch(pitch, rms, now, sensitivity);
        }

        return { reset, start, pause, update, get phase() { return phase; } };
    }

    window.BassShips = { createGame };
})();
