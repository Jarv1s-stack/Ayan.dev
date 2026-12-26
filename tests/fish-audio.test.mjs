import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../api/index.mjs';

const origin = 'https://jarv1s-stack.github.io';
const url = 'https://ayan-dev-projects.vercel.app/api?route=tts';

test('Fish Audio permits GitHub Pages preflight', async () => {
  const response = await api.fetch(new Request(url, { method: 'OPTIONS', headers: { origin } }));
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
});

test('Fish Audio returns MP3 and keeps credentials on the server', async (t) => {
  const oldKey = process.env.FISH_AUDIO_API_KEY;
  const oldModel = process.env.FISH_AUDIO_MODEL_ID;
  process.env.FISH_AUDIO_API_KEY = 'test-key';
  process.env.FISH_AUDIO_MODEL_ID = 'test-voice';
  t.after(() => {
    if (oldKey === undefined) delete process.env.FISH_AUDIO_API_KEY;
    else process.env.FISH_AUDIO_API_KEY = oldKey;
    if (oldModel === undefined) delete process.env.FISH_AUDIO_MODEL_ID;
    else process.env.FISH_AUDIO_MODEL_ID = oldModel;
  });
  t.mock.method(globalThis, 'fetch', async (endpoint, options) => {
    assert.equal(endpoint, 'https://api.fish.audio/v1/tts');
    assert.equal(options.headers.authorization, 'Bearer test-key');
    assert.equal(JSON.parse(options.body).reference_id, 'test-voice');
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'audio/mpeg' } });
  });
  const response = await api.fetch(new Request(url, {
    method: 'POST', headers: { origin, 'content-type': 'application/json', 'x-forwarded-for': 'fish-test' },
    body: JSON.stringify({ text: 'Привет' }),
  }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'audio/mpeg');
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1, 2, 3]);
});
