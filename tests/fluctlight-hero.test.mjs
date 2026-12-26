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

test('the conversation dialog keeps the scene and chat in separate regions', async () => {
  const html = await read('index.html');
  const assistant = await read('ai-assistant.js');
  const css = await read('fluctlight-hero.css');
  assert.match(html, /aria-controls="fluctlight-dialog"/);
  assert.match(html, /<dialog id="fluctlight-dialog"/);
  assert.match(assistant, /stageSlot\.appendChild\(stage\)/);
  assert.match(assistant, /chatSlot\.appendChild\(els\.panel\)/);
  assert.match(assistant, /stagePlaceholder\.replaceWith\(stage\)/);
  assert.match(assistant, /trigger\.setAttribute\('aria-expanded', 'true'\)/);
  assert.match(css, /height:min\(570px, calc\(100dvh - 48px\)\)/);
  assert.match(css, /height:100dvh/);
});

test('particle motion is independent of the scene scale', async () => {
  const scene = await read('projects/fluctlight/main.js');
  assert.match(scene, /fract\(aSeed\*37\.71\)/);
  assert.match(scene, /uTime\*speed \+ phase/);
  assert.doesNotMatch(scene, /group\.scale\.setScalar/);
});
