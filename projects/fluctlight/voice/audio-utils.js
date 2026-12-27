export function resampleMono(input, sourceRate, targetRate = 16000) {
  if (!input.length || sourceRate === targetRate) return input.slice();
  const ratio = sourceRate / targetRate;
  const output = new Float32Array(Math.floor(input.length / ratio));
  // Average each source interval, including fractional sample boundaries.
  for (let i = 0; i < output.length; i++) {
    const start = i * ratio, end = (i + 1) * ratio;
    let sum = 0;
    for (let j = Math.floor(start); j < Math.ceil(end); j++) {
      sum += (input[j] || 0) * Math.max(0, Math.min(end, j + 1) - Math.max(start, j));
    }
    output[i] = sum / ratio;
  }
  return output;
}

export function rms(samples) {
  if (!samples.length) return 0;
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.sqrt(sum / samples.length);
}

export class SpeechGate {
  constructor(sampleRate) { this.rate = sampleRate; this.reset(); }
  reset() {
    this.noise = 0.004;
    this.preroll = [];
    this.prerollSize = 0;
    this.frames = [];
    this.size = 0;
    this.voiced = 0;
    this.silence = 0;
    this.active = false;
  }
  push(frame) {
    const level = rms(frame);
    const threshold = Math.max(0.009, Math.min(0.055, this.noise * 3.1));
    const speech = level > threshold * (this.active ? 0.72 : 1);
    if (!this.active) {
      if (!speech) this.noise = this.noise * 0.96 + Math.min(level, threshold) * 0.04;
      this.preroll.push(frame);
      this.prerollSize += frame.length;
      while (this.preroll.length > 1 && this.prerollSize - this.preroll[0].length >= this.rate * 0.3) {
        this.prerollSize -= this.preroll.shift().length;
      }
      if (!speech) return null;
      this.active = true;
      this.frames = this.preroll;
      this.size = this.prerollSize;
      this.preroll = [];
      this.prerollSize = 0;
      this.voiced = frame.length;
      return { type: 'start' };
    }
    this.frames.push(frame);
    this.size += frame.length;
    if (speech) { this.voiced += frame.length; this.silence = 0; }
    else this.silence += frame.length;
    if (this.silence < this.rate * 0.85 && this.size < this.rate * 18) return null;
    const valid = this.voiced >= this.rate * 0.28;
    const audio = valid ? new Float32Array(this.size) : null;
    if (audio) {
      let offset = 0;
      for (const part of this.frames) { audio.set(part, offset); offset += part.length; }
    }
    this.reset();
    return audio ? { type: 'utterance', audio } : { type: 'discard' };
  }
}
