import { detectPitch } from './pitch.mjs';

class GuitarInput extends AudioWorkletProcessor {
  samples = new Float32Array(1024);
  window = new Float32Array(this.samples.length);
  decimation = Math.max(1, Math.round(sampleRate / 12000));
  rate = sampleRate / this.decimation;
  difference = new Float32Array(Math.floor(this.rate / 70) + 1);
  index = 0;
  filled = 0;
  sinceAnalysis = 0;
  sum = 0;
  count = 0;

  process(inputs) {
    const channels = inputs[0];
    if (!channels?.length) return true;
    for (let i = 0; i < channels[0].length; i++) {
      let mono = 0;
      for (const channel of channels) mono += channel[i];
      this.sum += mono / channels.length;
      if (++this.count !== this.decimation) continue;
      this.samples[this.index] = this.sum / this.count;
      this.sum = this.count = 0;
      this.index = (this.index + 1) % this.samples.length;
      this.filled = Math.min(this.filled + 1, this.samples.length);
      this.sinceAnalysis++;
      if (this.filled !== this.samples.length || this.sinceAnalysis < 256) continue;
      this.sinceAnalysis = 0;
      this.window.set(this.samples.subarray(this.index));
      this.window.set(this.samples.subarray(0, this.index), this.samples.length - this.index);
      const observation = detectPitch(this.window, this.rate, this.difference);
      const at = (currentFrame + i + 1) / sampleRate - this.window.length / (2 * this.rate);
      this.port.postMessage({ ...observation, at });
    }
    // The output stays silent. Guitar monitoring is handled by the interface.
    return true;
  }
}

registerProcessor('rattles-guitar-input', GuitarInput);
