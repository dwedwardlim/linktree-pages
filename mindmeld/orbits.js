const TAU = Math.PI * 2;

function sequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function mountOrbits(canvas, state) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const random = sequence(8123);
  const stars = Array.from({ length: 230 }, () => [random(), random(), random()]);
  const points = Array.from({ length: 350 }, (_, i) => {
    const y = 1 - (i + .5) * 2 / 350;
    const radius = Math.sqrt(1 - y * y);
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius, random()];
  });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, pixelRatio;

  function size() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    pixelRatio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * pixelRatio;
    canvas.height = height * pixelRatio;
  }

  function orb(x, y, radius, color, time, side) {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.65);
    halo.addColorStop(0, 'rgba(' + color + ',.21)');
    halo.addColorStop(.64, 'rgba(' + color + ',.06)');
    halo.addColorStop(1, 'rgba(' + color + ',0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - radius * 1.7, y - radius * 1.7, radius * 3.4, radius * 3.4);

    const theta = time * side * .25;
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    const tilt = side * .19;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    for (let ring = 0; ring < 4; ring++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * (1.02 + ring * .16), radius * (.52 + ring * .12), ring * .21 - .2, 0, TAU);
      ctx.strokeStyle = 'rgba(' + color + ',' + (.21 - ring * .042) + ')';
      ctx.setLineDash(ring === 2 ? [1, 5] : []);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.strokeStyle = 'rgba(' + color + ',.33)';
    ctx.stroke();

    for (const [px, py, pz, flicker] of points) {
      const z = pz * cos - px * sin;
      const x = (px * cos + pz * sin) * radius;
      const y = py * radius;
      const alpha = (.20 + (z + 1) * .32) * (.48 + flicker * .52);
      ctx.fillStyle = 'rgba(' + color + ',' + alpha + ')';
      ctx.beginPath();
      ctx.arc(x, y, .55 + flicker * 1.0 + Math.max(0, z) * .3, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 4; i++) {
      const angle = time * (i % 2 ? .8 : -.52) + i * 1.85;
      const px = Math.cos(angle) * radius * (1.08 + i * .12);
      const py = Math.sin(angle) * radius * (.57 + i * .11);
      ctx.fillStyle = 'rgb(' + color + ')';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(px, py, i % 2 ? 2.4 : 1.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(now) {
    const time = motion.matches ? 0 : now / 1000;
    const active = state();
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const compact = width <= 640;
    const left = width * .27;
    const right = width - left;
    const y = height * (compact ? .35 : .37);
    const radius = Math.min(compact ? 55 : 79, width * .151);
    const colorA = active === 'matched' ? '149,247,202' : '172,132,255';
    const colorB = active === 'matched' ? '149,247,202' : '103,232,239';

    for (const [x, sy, opacity] of stars) {
      ctx.fillStyle = 'rgba(203,186,247,' + opacity * .33 + ')';
      ctx.fillRect(x * width, sy * height, opacity > .92 ? 2 : 1, opacity > .92 ? 2 : 1);
    }

    const band = ctx.createLinearGradient(left, 0, right, 0);
    band.addColorStop(0, 'rgba(' + colorA + ',.09)');
    band.addColorStop(.5, active === 'matched' ? '#9aefca91' : '#ae9ce77b');
    band.addColorStop(1, 'rgba(' + colorB + ',.09)');
    ctx.strokeStyle = band;
    ctx.setLineDash([3, 5]);
    ctx.lineDashOffset = -time * (active === 'running' ? 18 : 4);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.bezierCurveTo(width * .42, y, width * .43, height * .48, width / 2, height * .48);
    ctx.bezierCurveTo(width * .57, height * .48, width * .58, y, right, y);
    ctx.stroke();
    ctx.setLineDash([]);

    orb(left, y, radius, colorA, time, 1);
    orb(right, y, radius, colorB, time, -1);
    if (!motion.matches) requestAnimationFrame(draw);
  }

  size();
  new ResizeObserver(() => {
    size();
    if (motion.matches) draw(0);
  }).observe(canvas);
  new MutationObserver(() => {
    if (motion.matches) draw(0);
  }).observe(canvas.closest('.arena'), { attributes: true, attributeFilter: ['data-state'] });
  motion.addEventListener('change', () => {
    if (!motion.matches) requestAnimationFrame(draw);
  });
  requestAnimationFrame(draw);
}
