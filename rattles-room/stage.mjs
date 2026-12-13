export function createStage(canvas) {
  const context = canvas.getContext('2d');
  const art = new Image();
  const sleevePatch = new Image();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const last = [-Infinity, -Infinity, -Infinity, -Infinity];
  let countIn = null;
  let wasMoving = false;

  // Player pivots and illustration masks follow the ver.4 stage coordinates.
  const heads = [
    [212, 288, .105, [[102,63],[346,63],[346,303],[256,303],[235,290],[181,285],[102,285]]],
    [563, 404, -.125, [[495,270],[629,270],[629,399],[580,405],[546,405],[495,398]]],
    [896, 235, .15, [[851,113],[978,113],[978,239],[908,240],[875,233],[851,231]]],
    [1437, 345, -.105, [[1308,135],[1538,135],[1538,344],[1467,344],[1410,353],[1393,368],[1309,368]]],
  ].map(([x, y, tilt, points]) => ({ x, y, tilt, outline: pathFor(points) }));
  const stickArms = [
    [[111,112],[120,111],[147,176],[153,178],[159,199],[153,208],[161,225],[155,230],[147,213],[136,222],
      [126,251],[115,257],[107,245],[118,217],[123,197],[121,187],[135,178]],
    [[353,132],[364,132],[363,142],[331,204],[338,205],[339,224],[327,241],[314,245],[301,263],[296,232],
      [286,262],[280,253],[296,232],[301,212],[309,203],[320,199]],
  ].map(points => pathFor(points, 680, 75));

  function pathFor(points, left = 0, top = 0) {
    const path = new Path2D();
    for (const [x, y] of points) path.lineTo(left + x, top + y);
    path.closePath();
    return path;
  }

  function stickProgress(time) {
    if (!countIn || !sleevePatch.naturalWidth) return 0;
    const beat = (time - countIn.at) / countIn.beatSeconds;
    const offset = beat - Math.max(0, Math.min(2, Math.round(beat)));
    if (offset < -.28 || offset > .42) return 0;
    return reduceMotion.matches ? Number(Math.abs(offset) < .12)
      : Math.cos(Math.PI / 2 * offset / (offset < 0 ? .28 : .42)) ** 2;
  }

  function draw(time, force = false) {
    if (!art.naturalWidth) return;
    const stick = stickProgress(time);
    const moving = stick > 0 || (!reduceMotion.matches && last.some(at => time >= at && time - at < .48));
    if (!force && !moving && !wasMoving) return;
    wasMoving = moving;
    context.drawImage(art, 0, 0, canvas.width, canvas.height);
    if (!reduceMotion.matches) {
      heads.forEach(({ x, y, tilt, outline }, id) => {
        const age = time - last[id];
        if (age < 0 || age > .48) return;
        const amount = Math.sin(Math.PI * Math.min(age / .32, 1)) * Math.exp(-age * 2);
        context.save();
        context.fillStyle = 'white';
        context.fill(outline);
        context.translate(x, y + 3 * amount);
        context.rotate(tilt * amount);
        context.translate(-x, -y);
        context.clip(outline);
        context.drawImage(art, 0, 0, canvas.width, canvas.height);
        context.restore();
      });
    }
    if (!stick) return;
    context.drawImage(sleevePatch, 780, 175);
    const elbows = [[790, 325, .69107], [969, 332, -1.22755]];
    elbows.forEach(([x, y, angle], id) => {
      context.save();
      context.translate(x, y);
      context.rotate(angle * stick);
      context.translate(-x, -y);
      context.clip(stickArms[id]);
      context.drawImage(art, 0, 0, canvas.width, canvas.height);
      context.restore();
    });
  }

  art.onload = () => draw(0, true);
  reduceMotion.addEventListener('change', () => { wasMoving = true });
  return {
    load: image => { art.src = image; sleevePatch.src = COUNT_IN_ILLUSTRATION },
    hit: (id, at) => { last[id] = at },
    countIn: (at, beatSeconds) => { countIn = { at, beatSeconds } },
    reset: () => { last.fill(-Infinity); countIn = null; draw(0, true) },
    draw,
  };
}

const COUNT_IN_ILLUSTRATION = 'data:image/webp;base64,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';
