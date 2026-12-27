import test from 'node:test';
import assert from 'node:assert/strict';
import { SpeechGate, resampleMono, rms } from '../projects/fluctlight/voice/audio-utils.js';
import { VoiceMode } from '../projects/fluctlight/voice/voice-mode.js';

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

function recordingMode() {
  const states = [], sent = [];
  const mode = new VoiceMode({
    onState: (phase, detail) => states.push({ phase, detail }),
    getLanguage: () => 'ru',
  });
  Object.assign(mode, {
    generation: 1, active: true, modelReady: false, pending: [],
    context: { sampleRate: 16000 }, gate: new SpeechGate(16000),
    worker: { postMessage: message => sent.push(message) },
  });
  mode.listen(undefined, true);
  return { mode, states, sent };
}

function finishRecording(mode) {
  for (let i = 0; i < 5; i++) mode.frame(frame(0.05), 1);
  for (let i = 0; i < 10; i++) mode.frame(frame(0), 1);
}

test('speech is recorded before the model is ready and sent when it becomes ready', () => {
  const { mode, states, sent } = recordingMode();
  assert.equal(mode.phase, 'listening');
  assert.equal(states.at(-1).detail.preparing, true);
  finishRecording(mode);
  assert.equal(mode.pending.length, 1);
  assert.equal(sent.length, 0);
  mode.onModelReady();
  assert.equal(mode.phase, 'transcribing');
  assert.equal(sent[0].type, 'transcribe');
  assert.equal(sent[0].language, 'ru');
  assert.ok(sent[0].audio.length > 16000);
});

test('model readiness does not cut off speech currently being recorded', () => {
  const { mode, sent } = recordingMode();
  finishRecording(mode);
  mode.frame(frame(0.05), 1);
  mode.onModelReady();
  assert.equal(mode.phase, 'hearing');
  assert.equal(sent.length, 0);
  finishRecording(mode);
  assert.equal(sent.length, 1);
  assert.equal(mode.pending.length, 1);
});

test('recording is bounded while a slow model downloads', () => {
  const { mode, sent } = recordingMode();
  for (let i = 0; i < 4; i++) finishRecording(mode);
  assert.equal(mode.phase, 'queued');
  assert.equal(mode.pending.length, 4);
  mode.onModelReady();
  assert.equal(sent.length, 1);
  assert.equal(mode.pending.length, 3);
});
