import test from 'node:test';
import assert from 'node:assert/strict';
import { SpeechGate, resampleMono, rms } from '../projects/fluctlight/voice/audio-utils.js';

const frame = (value, size = 1600) => new Float32Array(size).fill(value);

test('resampling preserves duration and steady signal at common device rates', () => {
  for (const rate of [44100, 48000]) {
    const result = resampleMono(frame(0.2, rate), rate);
    assert.equal(result.length, 16000);
    assert.ok(Math.abs(rms(result) - 0.2) < 0.001);
  }
});

test('speech gate keeps preroll and emits only after a pause', () => {
  const gate = new SpeechGate(16000);
  for (let i = 0; i < 5; i++) assert.equal(gate.push(frame(0)), null);
  assert.equal(gate.push(frame(0.05)).type, 'start');
  for (let i = 0; i < 5; i++) assert.equal(gate.push(frame(0.05)), null);
  let result;
  for (let i = 0; i < 10 && !result; i++) result = gate.push(frame(0));
  assert.equal(result.type, 'utterance');
  assert.ok(result.audio.length >= 16000);
  assert.equal(gate.active, false);
});

test('speech gate discards short clicks and caps long recordings', () => {
  const gate = new SpeechGate(16000);
  gate.push(frame(0.1));
  let result;
  for (let i = 0; i < 10 && !result; i++) result = gate.push(frame(0));
  assert.equal(result.type, 'discard');
  gate.push(frame(0.05));
  for (let i = 0; i < 200 && !result?.audio; i++) {
    const event = gate.push(frame(0.05));
    if (event?.type === 'utterance') result = event;
  }
  assert.ok(result.audio.length <= 16000 * 18 + 1600);
});
