import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const script = await readFile(new URL('../projects/fluctlight/audio-reactive.js', import.meta.url), 'utf8');

test('audio analysis distinguishes silence and frequency bands', () => {
  const root = {};
  runInNewContext(script, root);
  const wave = new Float32Array(1024).fill(0.1);
  const spectrum = new Uint8Array(512);
  assert.equal(root.FluctlightAudio.measure(new Float32Array(1024), spectrum, 48000, 1024).rms, 0);
  spectrum.fill(220, 10, 45);
  const levels = root.FluctlightAudio.measure(wave, spectrum, 48000, 1024);
  assert.ok(levels.rms > 0.4);
  assert.ok(levels.mid > levels.bass);
  assert.ok(levels.mid > levels.treble);
});

test('audio analysis disconnects and clears levels on stop', () => {
  let tick, cancelled = false, disconnected = false, output;
  const root = { requestAnimationFrame(fn) { tick = fn; return 1; }, cancelAnimationFrame() { cancelled = true; } };
  runInNewContext(script, root);
  const analyser = {
    fftSize: 0, frequencyBinCount: 512,
    connect() {}, disconnect() { disconnected = true; },
    getFloatTimeDomainData(data) { data.fill(0.1); },
    getByteFrequencyData(data) { data.fill(100); },
  };
  const source = { connect(node) { assert.equal(node, analyser); }, disconnect(node) { assert.equal(node, analyser); } };
  const handle = root.FluctlightAudio.connect({ createAnalyser: () => analyser, destination: {}, sampleRate: 48000 }, source, levels => { output = levels; });
  tick();
  assert.ok(output.rms > 0);
  handle.stop();
  assert.equal(output.rms, 0);
  assert.ok(cancelled && disconnected);
});
