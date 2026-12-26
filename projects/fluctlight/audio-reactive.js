/* Audio analysis shared by the portfolio and the standalone experience. */
(function (root) {
  'use strict';
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const silence = () => ({ rms: 0, bass: 0, mid: 0, treble: 0 });

  function measure(wave, spectrum, sampleRate, fftSize) {
    if (!wave.length || !spectrum.length || !sampleRate || !fftSize) return silence();
    let sum = 0;
    for (const sample of wave) sum += sample * sample;
    const rms = Math.sqrt(sum / wave.length);
    const gate = clamp(rms * 35);
    const band = (low, high) => {
      const start = Math.max(1, Math.floor(low * fftSize / sampleRate));
      const end = Math.min(spectrum.length, Math.ceil(high * fftSize / sampleRate));
      let energy = 0;
      for (let i = start; i < end; i++) energy += (spectrum[i] / 255) ** 2;
      return end > start ? clamp(Math.sqrt(energy / (end - start)) * 1.5) * gate : 0;
    };
    return { rms: clamp(rms * 4.5), bass: band(80, 350), mid: band(350, 2500), treble: band(2500, 8000) };
  }

  function connect(context, source, onLevels) {
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.45;
    const wave = new Float32Array(analyser.fftSize);
    const spectrum = new Uint8Array(analyser.frequencyBinCount);
    source.connect(analyser);
    analyser.connect(context.destination);
    let frame = 0;
    let stopped = false;
    const sample = () => {
      if (stopped) return;
      analyser.getFloatTimeDomainData(wave);
      analyser.getByteFrequencyData(spectrum);
      onLevels(measure(wave, spectrum, context.sampleRate, analyser.fftSize));
      frame = root.requestAnimationFrame(sample);
    };
    frame = root.requestAnimationFrame(sample);
    return { stop() {
      if (stopped) return;
      stopped = true;
      root.cancelAnimationFrame(frame);
      try { source.disconnect(analyser); } catch {}
      analyser.disconnect();
      onLevels(silence());
    } };
  }

  root.FluctlightAudio = { measure, connect, silence };
})(globalThis);
