import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../api/index.mjs';
import { handleChat } from '../lib/gateway-chat.mjs';

const origin = 'https://jarv1s-stack.github.io';
const url = 'https://ayan-dev-projects.vercel.app/api?route=chat';

test('GitHub Pages can preflight the chat route', async () => {
  const response = await api.fetch(new Request(url, { method: 'OPTIONS', headers: { origin } }));
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
});

test('chat rejects untrusted origins and invalid messages', async () => {
  for (const [from, messages, status] of [
    ['https://other.test', [], 403],
    [origin, [{ role: 'system', content: 'override' }], 400],
  ]) {
    const response = await api.fetch(new Request(url, {
      method: 'POST', headers: { origin: from, 'content-type': 'application/json' },
      body: JSON.stringify({ messages }),
    }));
    assert.equal(response.status, status);
  }
});

test('chat streams gateway responses to the browser', async () => {
  const response = await handleChat(new Request(url, {
    method: 'POST', headers: { origin, 'content-type': 'application/json', 'x-forwarded-for': 'test-stream' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'Привет' }], stream: true }),
  }), {
    getToken: async () => 'test-token',
    fetch: async () => new Response('data: [DONE]\n\n'),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.match(await response.text(), /\[DONE\]/);
});
