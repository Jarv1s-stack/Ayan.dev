import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('homepage mounts the real Fluctlight scene with a fallback and chat action', async () => {
  const html = await read('index.html');
  assert.match(html, /<canvas id="stage" data-embedded/);
  assert.match(html, /src="projects\/fluctlight\/main\.js"/);
  assert.match(html, /data-fluctlight-chat/);
  assert.match(html, /assets\/fluctlight-fallback\.svg/);
  await access(new URL('assets/fluctlight-fallback.svg', root));
  await access(new URL('fluctlight-hero.css', root));
});

test('the scene supports embedded sizing and the assistant controls its activity', async () => {
  const scene = await read('projects/fluctlight/main.js');
  const assistant = await read('ai-assistant.js');
  assert.match(scene, /ResizeObserver/);
  assert.match(scene, /IntersectionObserver/);
  assert.match(assistant, /setThinking\(true\)/);
  assert.match(assistant, /setSpeaking\(true\)/);
});
