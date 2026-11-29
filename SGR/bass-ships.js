(function () {
    'use strict';

    const fleetSizes = { easy: 15, normal: 20, hard: 25 };
    const launchWindow = 36000;
    const travelTime = 9000;
    const maxPitchError = 38;
    const shipGap = 5;

    function freePositions(ship, placed, width) {
        const margin = ship.width / 2 + shipGap;
        let ranges = [[margin, width - margin]];
        for (const other of placed) {
            const verticallyClear = ship.offset + ship.height + shipGap <= other.ship.offset ||
                other.ship.offset + other.ship.height + shipGap <= ship.offset;
            if (verticallyClear) continue;
            const gap = (ship.width + other.ship.width) / 2 + shipGap;
            const start = other.x - gap;
            const end = other.x + gap;
            ranges = ranges.flatMap(([left, right]) => {
                if (end <= left || start >= right) return [[left, right]];
                const remaining = [];
                if (left < start) remaining.push([left, start]);
                if (end < right) remaining.push([end, right]);
                return remaining;
            });
        }
        return ranges.filter(([left, right]) => left <= right);
    }

    function choosePosition(ranges, preferred) {
        if (preferred !== null) {
            const candidates = ranges.map(([left, right]) => Math.max(left, Math.min(right, preferred)));
            return candidates.reduce((best, x) => Math.abs(x - preferred) < Math.abs(best - preferred) ? x : best);
        }
        const room = ranges.reduce((total, [left, right]) => total + right - left, 0);
        let offset = Math.random() * room;
        for (const [left, right] of ranges) {
            if (offset <= right - left) return left + offset;
            offset -= right - left;
        }
        return ranges.at(-1)[1];
    }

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
        let previousWidth = 0, previousHeight = 0;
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
            ship.setAttribute('aria-label', note.label);
            const label = document.createElement('span');
            label.innerText = note.label;
            ship.appendChild(label);
            targets.appendChild(ship);
            fleet.push({ pitch: note.pitch, x: null, launchedAt: elapsed, node: ship, offset: 0 });
            launched++;
        }

        function placeFleet(width, compact = false) {
            const placed = [];
            for (const ship of fleet) {
                const ranges = freePositions(ship, placed, width);
                if (!ranges.length) return null;
                const preferred = ship.x === null ? null : ship.x * width;
                const x = compact ? ranges[0][0] : choosePosition(ranges, preferred);
                placed.push({ ship, x });
            }
            return placed;
        }

        function positionFleet() {
            const width = field.clientWidth;
            const height = field.clientHeight;
            if (!width || !height) return;
            const resized = width !== previousWidth || height !== previousHeight;
            const place = resized || fleet.some(ship => ship.x === null);
            previousWidth = width;
            previousHeight = height;
            for (const ship of fleet) {
                if (place) {
                    ship.width = ship.node.offsetWidth;
                    ship.height = ship.node.offsetHeight;
                }
                const progress = (elapsed - ship.launchedAt) / travelTime;
                ship.offset = progress * Math.max(0, height - ship.height - 38);
            }
            if (place) {
                let placed = placeFleet(width);
                let shift = 0;
                if (!placed) {
                    placed = placeFleet(width, true);
                    if (placed) {
                        const edge = Math.max(...placed.map(({ ship, x }) => x + ship.width / 2));
                        shift = Math.random() * Math.max(0, width - edge - shipGap);
                    }
                }
                // For extreme zoom levels where the full fleet physically cannot fit, keep every label within the board.
                for (const { ship, x } of placed ?? fleet.map(ship => ({ ship, x: (ship.x ?? Math.random()) * width }))) {
                    const half = Math.min(width, ship.width) / 2;
                    ship.x = Math.max(half, Math.min(width - half, x + shift)) / width;
                    ship.node.style.left = `${ship.x * 100}%`;
                }
            }
            for (const ship of fleet) ship.node.style.transform = `translate(-50%, ${ship.offset}px)`;
        }

        function start(now) {
            if (phase === 'over') reset();
            if (phase === 'ready') {
                interval = launchWindow / (fleetSize - 1);
                launch();
                positionFleet();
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
            const dx = ((ship.x ?? .5) - .5) * width;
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
            for (const ship of [...fleet]) {
                const progress = (elapsed - ship.launchedAt) / travelTime;
                if (progress >= 1) {
                    removeShip(ship);
                    missed++;
                    showScore();
                    finishIfResolved();
                    if (phase === 'over') return;
                }
            }
            if (elapsed >= nextLaunch && launched < fleetSize) {
                launch();
                nextLaunch = launched * interval;
            }
            positionFleet();
            acceptPitch(pitch, rms, now, sensitivity);
        }

        return { reset, start, pause, update, get phase() { return phase; } };
    }

    window.BassShips = { createGame };
})();
