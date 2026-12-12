// YIN's cumulative mean normalized difference on a short mono window.
export function detectPitch(samples, rate, difference = new Float32Array(Math.floor(rate / 70) + 1)) {
  let energy = 0;
  for (const sample of samples) energy += sample * sample;
  const level = Math.sqrt(energy / samples.length);
  if (level < .003) return { midi: null, level };

  const minLag = Math.max(2, Math.floor(rate / 1450));
  const maxLag = Math.min(difference.length - 1, Math.floor(rate / 70));
  const comparisonSize = samples.length - maxLag;
  let sum = 0;
  difference[0] = 1;
  for (let lag = 1; lag <= maxLag; lag++) {
    let square = 0;
    for (let i = 0; i < comparisonSize; i++) {
      const delta = samples[i] - samples[i + lag];
      square += delta * delta;
    }
    sum += square;
    difference[lag] = sum ? square * lag / sum : 1;
  }

  let lag = minLag;
  while (lag < maxLag && difference[lag] >= .17) lag++;
  if (lag === maxLag) return { midi: null, level };
  while (lag + 1 < maxLag && difference[lag + 1] < difference[lag]) lag++;
  const left = difference[lag - 1], center = difference[lag], right = difference[lag + 1];
  const curve = 2 * (2 * center - right - left);
  const period = lag + (curve ? (right - left) / curve : 0);
  const midi = Math.round(69 + 12 * Math.log2(rate / period / 440));
  return { midi: midi >= 38 && midi <= 89 ? midi : null, level };
}
